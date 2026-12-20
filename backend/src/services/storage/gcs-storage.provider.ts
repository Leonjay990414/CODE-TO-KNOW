import crypto from 'node:crypto';
import {
  classifyHttpStatus,
  expectedMimeForObjectKey,
  StorageFailure,
  StorageMetadataResult,
  StorageProvider,
  StorageReadOptions,
  StorageReadResult,
  StorageUploadResult,
} from './storage-provider.types.js';

export type GcpAccessTokenProvider = () => Promise<string>;

export interface GoogleCloudStorageProviderOptions {
  enabled?: boolean;
  projectId?: string;
  bucket?: string;
  accessTokenProvider?: GcpAccessTokenProvider;
  fetchImpl?: typeof fetch;
  defaultTimeoutMs?: number;
}

const GCS_API_BASE = 'https://storage.googleapis.com';

/**
 * Private Google Cloud Storage Backup Provider (JSON API v1).
 *
 * Authentication is strictly injected via Workload Identity Federation / ADC token
 * provider — never via committed or hardcoded Service Account JSON private keys.
 * Bucket must remain private (uniform bucket-level access, no allUsers/allAuthenticatedUsers).
 */
export class GoogleCloudStorageProvider implements StorageProvider {
  readonly name = 'gcs' as const;
  private readonly enabled: boolean;
  private readonly projectId: string;
  private readonly bucket: string;
  private readonly accessTokenProvider?: GcpAccessTokenProvider;
  private readonly fetchImpl: typeof fetch;
  private readonly defaultTimeoutMs: number;

  constructor(options: GoogleCloudStorageProviderOptions = {}) {
    this.enabled = Boolean(options.enabled);
    this.projectId = (options.projectId || '').trim();
    this.bucket = (options.bucket || '').trim();
    this.accessTokenProvider = options.accessTokenProvider;
    this.fetchImpl = options.fetchImpl || fetch;
    this.defaultTimeoutMs = options.defaultTimeoutMs ?? 12_000;
  }

  isConfigured(): boolean {
    return Boolean(this.enabled && this.projectId && this.bucket && this.accessTokenProvider);
  }

  private async getAuthHeaders(): Promise<Record<string, string> | StorageFailure> {
    if (!this.isConfigured()) {
      return {
        ok: false,
        provider: this.name,
        code: 'UNCONFIGURED',
        message: 'Google Cloud Storage backup provider is disabled or not yet configured.',
      };
    }

    try {
      const token = (await this.accessTokenProvider!()).trim();
      if (!token) {
        return {
          ok: false,
          provider: this.name,
          code: 'AUTH_ERROR',
          message: 'GCP access token provider returned an empty token.',
        };
      }
      return { Authorization: `Bearer ${token}` };
    } catch {
      return {
        ok: false,
        provider: this.name,
        code: 'AUTH_ERROR',
        message: 'Failed to obtain short-lived GCP access token (WIF/ADC unavailable).',
      };
    }
  }

  private mapNetworkError(err: unknown): StorageFailure {
    const isAbort =
      err instanceof Error &&
      (err.name === 'AbortError' || err.name === 'TimeoutError' || /timeout/i.test(err.message));
    return {
      ok: false,
      provider: this.name,
      code: isAbort ? 'TIMEOUT' : 'NETWORK_ERROR',
      message: isAbort
        ? 'Google Cloud Storage request timed out.'
        : 'Google Cloud Storage network request failed.',
    };
  }

  private objectMetadataUrl(objectKey: string): string {
    const cleanKey = objectKey.replace(/^\/+/, '');
    return `${GCS_API_BASE}/storage/v1/b/${encodeURIComponent(this.bucket)}/o/${encodeURIComponent(cleanKey)}`;
  }

  private objectMediaUrl(objectKey: string): string {
    return `${this.objectMetadataUrl(objectKey)}?alt=media`;
  }

  async exists(objectKey: string): Promise<boolean | StorageFailure> {
    const meta = await this.getMetadata(objectKey);
    if (meta.ok) return true;
    if (meta.code === 'NOT_FOUND') return false;
    return meta;
  }

  async getMetadata(objectKey: string): Promise<StorageMetadataResult> {
    const authHeaders = await this.getAuthHeaders();
    if ('ok' in authHeaders) return authHeaders as StorageFailure;

    try {
      const resp = await this.fetchImpl(this.objectMetadataUrl(objectKey), {
        method: 'GET',
        headers: authHeaders as Record<string, string>,
        signal: AbortSignal.timeout(this.defaultTimeoutMs),
      });

      if (!resp.ok) {
        return {
          ok: false,
          provider: this.name,
          code: classifyHttpStatus(resp.status),
          status: resp.status,
          message: `GCS metadata request failed (HTTP ${resp.status}).`,
        };
      }

      const data = (await resp.json()) as {
        size?: string | number;
        contentType?: string;
        etag?: string;
        updated?: string;
        metadata?: { sha256?: string };
      };

      const parsedSize = Number(data.size ?? 0);
      return {
        ok: true,
        provider: this.name,
        metadata: {
          objectKey,
          size: Number.isFinite(parsedSize) ? parsedSize : 0,
          contentType: data.contentType || expectedMimeForObjectKey(objectKey),
          sha256: data.metadata?.sha256 ? data.metadata.sha256.toUpperCase() : null,
          etag: data.etag ?? null,
          updatedAt: data.updated ?? null,
        },
      };
    } catch (err) {
      return this.mapNetworkError(err);
    }
  }

  async read(objectKey: string, options: StorageReadOptions = {}): Promise<StorageReadResult> {
    const authHeaders = await this.getAuthHeaders();
    if ('ok' in authHeaders) return authHeaders as StorageFailure;

    const method = options.method === 'HEAD' ? 'HEAD' : 'GET';
    const headers: Record<string, string> = { ...(authHeaders as Record<string, string>) };
    if (options.rangeHeader) {
      headers.Range = options.rangeHeader;
    }

    try {
      const resp = await this.fetchImpl(this.objectMediaUrl(objectKey), {
        method,
        headers,
        signal: AbortSignal.timeout(options.timeoutMs ?? this.defaultTimeoutMs),
      });

      if (!resp.ok) {
        return {
          ok: false,
          provider: this.name,
          code: classifyHttpStatus(resp.status),
          status: resp.status,
          message: `GCS ${method} failed (HTTP ${resp.status}).`,
        };
      }

      const contentType = resp.headers.get('content-type') || expectedMimeForObjectKey(objectKey);
      const contentRange = resp.headers.get('content-range');
      const status: 200 | 206 = resp.status === 206 ? 206 : 200;

      if (method === 'HEAD') {
        const len = Number(resp.headers.get('content-length') || '0');
        return {
          ok: true,
          provider: this.name,
          status,
          contentType,
          contentLength: Number.isFinite(len) ? len : 0,
          contentRange,
          acceptRanges: 'bytes',
          etag: resp.headers.get('etag'),
        };
      }

      const buf = new Uint8Array(await resp.arrayBuffer());
      let sha256: string | null = null;
      if (status === 200) {
        sha256 = crypto.createHash('sha256').update(buf).digest('hex').toUpperCase();
        if (options.expectedSha256 && sha256 !== options.expectedSha256.toUpperCase()) {
          return {
            ok: false,
            provider: this.name,
            code: 'HASH_MISMATCH',
            message: 'GCS backup object SHA-256 verification failed.',
          };
        }
      }

      return {
        ok: true,
        provider: this.name,
        status,
        contentType,
        contentLength: buf.byteLength,
        contentRange,
        acceptRanges: 'bytes',
        etag: resp.headers.get('etag'),
        sha256,
        body: buf,
      };
    } catch (err) {
      return this.mapNetworkError(err);
    }
  }

  async upload(params: {
    objectKey: string;
    content: Uint8Array;
    contentType: string;
    sha256: string;
    allowOverwrite?: false;
  }): Promise<StorageUploadResult> {
    const authHeaders = await this.getAuthHeaders();
    if ('ok' in authHeaders) return authHeaders as StorageFailure;

    const cleanKey = params.objectKey.replace(/^\/+/, '');
    const normalizedSha = params.sha256.toUpperCase();
    // Precondition ifGenerationMatch=0 prevents overwriting any existing GCS object
    const uploadUrl =
      `${GCS_API_BASE}/upload/storage/v1/b/${encodeURIComponent(this.bucket)}/o` +
      `?uploadType=media&name=${encodeURIComponent(cleanKey)}&ifGenerationMatch=0`;

    try {
      const resp = await this.fetchImpl(uploadUrl, {
        method: 'POST',
        headers: {
          ...(authHeaders as Record<string, string>),
          'Content-Type': params.contentType,
          'x-goog-meta-sha256': normalizedSha,
        },
        body: Buffer.from(params.content),
        signal: AbortSignal.timeout(this.defaultTimeoutMs),
      });

      if (!resp.ok) {
        return {
          ok: false,
          provider: this.name,
          code: resp.status === 412 ? 'CONFLICT' : classifyHttpStatus(resp.status),
          status: resp.status,
          message: `GCS upload failed (HTTP ${resp.status}).`,
        };
      }

      return {
        ok: true,
        provider: this.name,
        objectKey: cleanKey,
        size: params.content.byteLength,
        sha256: normalizedSha,
      };
    } catch (err) {
      return this.mapNetworkError(err);
    }
  }
}
