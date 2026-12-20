import { GcpAccessTokenProvider } from '../storage/gcs-storage.provider.js';
import {
  ALLOWED_SECRET_NAMES,
  SecretProvider,
  SecretReadResult,
} from './secret-provider.types.js';

export interface GcpSecretManagerProviderOptions {
  enabled?: boolean;
  projectId?: string;
  accessTokenProvider?: GcpAccessTokenProvider;
  fetchImpl?: typeof fetch;
  cacheTtlMs?: number;
  fallbackEnv?: Record<string, string | undefined>;
  defaultTimeoutMs?: number;
}

interface CacheEntry {
  version: string;
  value: string;
  fetchedAt: string;
  expiresAtMs: number;
}

const SECRET_MANAGER_API_BASE = 'https://secretmanager.googleapis.com/v1';

/**
 * GCP Secret Manager Provider (REST v1) with explicit allowlist, TTL caching,
 * version rotation support, and safe env fallback when disabled.
 *
 * Authentication uses Workload Identity Federation / ADC token providers only.
 * Never logs, caches across disallowed keys, or returns secret values in error text.
 */
export class GcpSecretManagerProvider implements SecretProvider {
  readonly name = 'gcp-secret-manager' as const;
  private readonly enabled: boolean;
  private readonly projectId: string;
  private readonly accessTokenProvider?: GcpAccessTokenProvider;
  private readonly fetchImpl: typeof fetch;
  private readonly cacheTtlMs: number;
  private readonly fallbackEnv: Record<string, string | undefined>;
  private readonly defaultTimeoutMs: number;
  private readonly cache = new Map<string, CacheEntry>();

  constructor(options: GcpSecretManagerProviderOptions = {}) {
    this.enabled = Boolean(options.enabled);
    this.projectId = (options.projectId || '').trim();
    this.accessTokenProvider = options.accessTokenProvider;
    this.fetchImpl = options.fetchImpl || fetch;
    this.cacheTtlMs = options.cacheTtlMs ?? 5 * 60 * 1000;
    this.fallbackEnv = options.fallbackEnv ?? process.env;
    this.defaultTimeoutMs = options.defaultTimeoutMs ?? 8_000;
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  clearCache(secretName?: string): void {
    if (!secretName) {
      this.cache.clear();
      return;
    }
    for (const key of this.cache.keys()) {
      if (key.startsWith(`${secretName}@`)) {
        this.cache.delete(key);
      }
    }
  }

  async getSecret(
    secretName: string,
    options: { version?: string; bypassCache?: boolean } = {}
  ): Promise<SecretReadResult> {
    const cleanName = secretName.trim();
    if (!ALLOWED_SECRET_NAMES.has(cleanName)) {
      return {
        ok: false,
        name: cleanName,
        code: 'NOT_ALLOWLISTED',
        message: `Secret '${cleanName}' is not on the backend access allowlist.`,
      };
    }

    // When disabled, preserve existing Render environment variable mechanism cleanly
    if (!this.enabled) {
      const envVal = this.fallbackEnv[cleanName];
      if (!envVal || !envVal.trim()) {
        return {
          ok: false,
          name: cleanName,
          code: 'NOT_FOUND',
          message: `Secret '${cleanName}' is not set in environment variables (Secret Manager disabled).`,
        };
      }
      return {
        ok: true,
        name: cleanName,
        version: 'env',
        value: envVal,
        source: 'env',
        fetchedAt: new Date().toISOString(),
      };
    }

    if (!this.projectId || !this.accessTokenProvider) {
      return {
        ok: false,
        name: cleanName,
        code: 'UNCONFIGURED',
        message: 'GCP Secret Manager is enabled but project ID or WIF/ADC token provider is missing.',
      };
    }

    const version = (options.version || 'latest').trim();
    const cacheKey = `${cleanName}@${version}`;
    const nowMs = Date.now();
    if (!options.bypassCache) {
      const hit = this.cache.get(cacheKey);
      if (hit && hit.expiresAtMs > nowMs) {
        return {
          ok: true,
          name: cleanName,
          version: hit.version,
          value: hit.value,
          source: 'gcp-secret-manager',
          fetchedAt: hit.fetchedAt,
        };
      }
    }

    let token: string;
    try {
      token = (await this.accessTokenProvider()).trim();
    } catch {
      return {
        ok: false,
        name: cleanName,
        code: 'AUTH_ERROR',
        message: 'Failed to obtain short-lived GCP access token for Secret Manager.',
      };
    }

    if (!token) {
      return {
        ok: false,
        name: cleanName,
        code: 'AUTH_ERROR',
        message: 'GCP access token provider returned an empty token.',
      };
    }

    const url =
      `${SECRET_MANAGER_API_BASE}/projects/${encodeURIComponent(this.projectId)}` +
      `/secrets/${encodeURIComponent(cleanName)}/versions/${encodeURIComponent(version)}:access`;

    try {
      const resp = await this.fetchImpl(url, {
        method: 'GET',
        headers: { Authorization: `Bearer ${token}` },
        signal: AbortSignal.timeout(this.defaultTimeoutMs),
      });

      if (!resp.ok) {
        const code =
          resp.status === 404
            ? 'NOT_FOUND'
            : resp.status === 401 || resp.status === 403
              ? 'PERMISSION_DENIED'
              : resp.status >= 500
                ? 'SERVICE_UNAVAILABLE'
                : 'UNKNOWN_ERROR';
        return {
          ok: false,
          name: cleanName,
          code,
          status: resp.status,
          message: `Secret Manager access failed for '${cleanName}' (HTTP ${resp.status}).`,
        };
      }

      const json = (await resp.json()) as {
        name?: string;
        payload?: { data?: string };
      };
      const base64Data = json?.payload?.data;
      if (!base64Data || typeof base64Data !== 'string') {
        return {
          ok: false,
          name: cleanName,
          code: 'EMPTY_SECRET',
          message: `Secret '${cleanName}' payload is missing or empty.`,
        };
      }

      const decoded = Buffer.from(base64Data, 'base64').toString('utf8');
      if (!decoded.trim()) {
        return {
          ok: false,
          name: cleanName,
          code: 'EMPTY_SECRET',
          message: `Secret '${cleanName}' decoded value is empty.`,
        };
      }

      const resolvedVersionMatch = json.name?.match(/\/versions\/([^/]+)$/);
      const resolvedVersion = resolvedVersionMatch ? resolvedVersionMatch[1] : version;
      const fetchedAt = new Date().toISOString();

      this.cache.set(cacheKey, {
        version: resolvedVersion,
        value: decoded,
        fetchedAt,
        expiresAtMs: nowMs + this.cacheTtlMs,
      });

      return {
        ok: true,
        name: cleanName,
        version: resolvedVersion,
        value: decoded,
        source: 'gcp-secret-manager',
        fetchedAt,
      };
    } catch {
      return {
        ok: false,
        name: cleanName,
        code: 'SERVICE_UNAVAILABLE',
        message: `Secret Manager request failed for '${cleanName}'.`,
      };
    }
  }
}
