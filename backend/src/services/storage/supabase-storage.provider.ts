import crypto from 'node:crypto';
import { buildSupabaseStorageAuthHeaders } from '../../utils/supabase-storage-auth.js';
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

const PROD_SUPABASE_REF = 'ypibmyfxfhsyfdwxprpi';

export interface SupabaseStorageProviderOptions {
  storageUrl?: string;
  serviceKey?: string;
  authorizationJwt?: string;
  expectedProjectRef?: string;
  bucket?: string;
  fetchImpl?: typeof fetch;
  defaultTimeoutMs?: number;
}

function encodeStoragePath(objectKey: string): string {
  return objectKey
    .replace(/^\/+/, '')
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/');
}

function normalizeSupabaseBaseUrl(rawUrl?: string): string {
  return (rawUrl || '')
    .trim()
    .replace(/\/+$/, '')
    .replace(/\/storage\/v1$/i, '');
}

export class SupabaseStorageProvider implements StorageProvider {
  readonly name = 'supabase' as const;
  private readonly baseUrl: string;
  private readonly serviceKey: string;
  private readonly authorizationJwt?: string;
  private readonly expectedProjectRef?: string;
  private readonly bucket: string;
  private readonly fetchImpl: typeof fetch;
  private readonly defaultTimeoutMs: number;

  constructor(options: SupabaseStorageProviderOptions = {}) {
    this.baseUrl = normalizeSupabaseBaseUrl(options.storageUrl);
    this.serviceKey = (options.serviceKey || '').trim();
    this.authorizationJwt = options.authorizationJwt?.trim();
    this.expectedProjectRef = options.expectedProjectRef?.trim();
    this.bucket = (options.bucket || 'learning-resources').trim();
    this.fetchImpl = options.fetchImpl || fetch;
    this.defaultTimeoutMs = options.defaultTimeoutMs ?? 12_000;
  }

  private getAuthHeaders(): Record<string, string> {
    return buildSupabaseStorageAuthHeaders(this.serviceKey, {
      authorizationJwt: this.authorizationJwt,
      expectedProjectRef: this.expectedProjectRef,
    });
  }

  isConfigured(): boolean {
    return Boolean(this.baseUrl && this.serviceKey && this.bucket);
  }

  private assertAllowedTarget(): StorageFailure | null {
    if (!this.isConfigured()) {
      return {
        ok: false,
        provider: this.name,
        code: 'UNCONFIGURED',
        message: 'Supabase Storage provider is not configured.',
      };
    }
    if (this.baseUrl.toLowerCase().includes(PROD_SUPABASE_REF)) {
      return {
        ok: false,
        provider: this.name,
        code: 'PRODUCTION_BLOCKED',
        message: 'Refusing to access Production Supabase Storage project.',
      };
    }
    return null;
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
        ? 'Supabase Storage request timed out.'
        : 'Supabase Storage network request failed.',
    };
  }

  private objectUrl(objectKey: string): string {
    return `${this.baseUrl}/storage/v1/object/${encodeURIComponent(this.bucket)}/${encodeStoragePath(objectKey)}`;
  }

  async exists(objectKey: string): Promise<boolean | StorageFailure> {
    const meta = await this.getMetadata(objectKey);
    if (meta.ok) return true;
    if (meta.code === 'NOT_FOUND') return false;
    return meta;
  }

  async getMetadata(objectKey: string): Promise<StorageMetadataResult> {
    const guard = this.assertAllowedTarget();
    if (guard) return guard;

    try {
      const resp = await this.fetchImpl(this.objectUrl(objectKey), {
        method: 'HEAD',
        headers: this.getAuthHeaders(),
        signal: AbortSignal.timeout(this.defaultTimeoutMs),
      });

      if (!resp.ok) {
        return {
          ok: false,
          provider: this.name,
          code: classifyHttpStatus(resp.status),
          status: resp.status,
          message: `Supabase Storage metadata check failed (HTTP ${resp.status}).`,
        };
      }

      const contentLength = Number(resp.headers.get('content-length') || '0');
      const contentType = resp.headers.get('content-type') || expectedMimeForObjectKey(objectKey);
      return {
        ok: true,
        provider: this.name,
        metadata: {
          objectKey,
          size: Number.isFinite(contentLength) ? contentLength : 0,
          contentType,
          etag: resp.headers.get('etag'),
          updatedAt: resp.headers.get('last-modified'),
        },
      };
    } catch (err) {
      return this.mapNetworkError(err);
    }
  }

  async read(objectKey: string, options: StorageReadOptions = {}): Promise<StorageReadResult> {
    const guard = this.assertAllowedTarget();
    if (guard) return guard;

    const method = options.method === 'HEAD' ? 'HEAD' : 'GET';
    const headers: Record<string, string> = {
      ...this.getAuthHeaders(),
    };
    if (options.rangeHeader) {
      headers.Range = options.rangeHeader;
    }

    try {
      const resp = await this.fetchImpl(this.objectUrl(objectKey), {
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
          message: `Supabase Storage ${method} failed (HTTP ${resp.status}).`,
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
            message: 'Supabase Storage object SHA-256 verification failed.',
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
    const guard = this.assertAllowedTarget();
    if (guard) return guard;

    try {
      const resp = await this.fetchImpl(this.objectUrl(params.objectKey), {
        method: 'POST',
        headers: {
          ...this.getAuthHeaders(),
          'Content-Type': params.contentType,
          'x-upsert': 'false',
        },
        body: Buffer.from(params.content),
        signal: AbortSignal.timeout(this.defaultTimeoutMs),
      });

      if (!resp.ok) {
        return {
          ok: false,
          provider: this.name,
          code: resp.status === 409 ? 'CONFLICT' : classifyHttpStatus(resp.status),
          status: resp.status,
          message: `Supabase Storage upload failed (HTTP ${resp.status}).`,
        };
      }

      return {
        ok: true,
        provider: this.name,
        objectKey: params.objectKey,
        size: params.content.byteLength,
        sha256: params.sha256.toUpperCase(),
      };
    } catch (err) {
      return this.mapNetworkError(err);
    }
  }
}
