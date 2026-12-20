import { describe, expect, it, vi } from 'vitest';
import { GcpSecretManagerProvider } from '../src/services/secrets/gcp-secret-manager.provider.js';

describe('GCP Secret Manager Provider (Mocked, Safe Fallback)', () => {
  it('preserves existing env variables when disabled', async () => {
    const provider = new GcpSecretManagerProvider({
      enabled: false,
      fallbackEnv: { SESSION_SECRET: 'local-env-session-secret-value' },
    });

    const res = await provider.getSecret('SESSION_SECRET');
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.source).toBe('env');
      expect(res.version).toBe('env');
    }
  });

  it('rejects non-allowlisted secret names', async () => {
    const provider = new GcpSecretManagerProvider({ enabled: true });
    const res = await provider.getSecret('ARBITRARY_UNAUTHORIZED_KEY');
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.code).toBe('NOT_ALLOWLISTED');
  });

  it('reads secret from mock Secret Manager and handles version updates via cache bypass', async () => {
    let versionNum = 1;
    const fetchMock = vi.fn(async () => {
      const payload = Buffer.from(`secret-value-v${versionNum}`, 'utf8').toString('base64');
      return new Response(
        JSON.stringify({
          name: `projects/ctk-staging/secrets/GOOGLE_CLIENT_SECRET/versions/${versionNum}`,
          payload: { data: payload },
        }),
        { status: 200 }
      );
    });

    const provider = new GcpSecretManagerProvider({
      enabled: true,
      projectId: 'ctk-staging',
      accessTokenProvider: async () => 'short-lived-wif-token',
      fetchImpl: fetchMock as unknown as typeof fetch,
      cacheTtlMs: 60_000,
    });

    const first = await provider.getSecret('GOOGLE_CLIENT_SECRET');
    expect(first.ok).toBe(true);
    if (first.ok) {
      expect(first.version).toBe('1');
      expect(first.source).toBe('gcp-secret-manager');
    }

    // Cached read avoids duplicate network call
    await provider.getSecret('GOOGLE_CLIENT_SECRET');
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // Rotation bypasses cache and reads new version
    versionNum = 2;
    const rotated = await provider.getSecret('GOOGLE_CLIENT_SECRET', { bypassCache: true });
    expect(rotated.ok).toBe(true);
    if (rotated.ok) {
      expect(rotated.version).toBe('2');
      expect(rotated.value).toBe('secret-value-v2');
    }
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('rejects empty secrets, maps 403/404 cleanly, and never leaks secret text in error messages', async () => {
    const emptyProvider = new GcpSecretManagerProvider({
      enabled: true,
      projectId: 'ctk-staging',
      accessTokenProvider: async () => 'tok',
      fetchImpl: vi.fn(async () =>
        new Response(JSON.stringify({ payload: { data: Buffer.from('   ').toString('base64') } }), {
          status: 200,
        })
      ) as unknown as typeof fetch,
    });
    const emptyRes = await emptyProvider.getSecret('GAS_HMAC_SECRET');
    expect(emptyRes.ok).toBe(false);
    if (!emptyRes.ok) expect(emptyRes.code).toBe('EMPTY_SECRET');

    const deniedProvider = new GcpSecretManagerProvider({
      enabled: true,
      projectId: 'ctk-staging',
      accessTokenProvider: async () => 'super-sensitive-token-never-echo',
      fetchImpl: vi.fn(async () => new Response('denied', { status: 403 })) as unknown as typeof fetch,
    });
    const deniedRes = await deniedProvider.getSecret('GAS_HMAC_SECRET');
    expect(deniedRes.ok).toBe(false);
    if (!deniedRes.ok) {
      expect(deniedRes.code).toBe('PERMISSION_DENIED');
      expect(deniedRes.message).not.toContain('super-sensitive-token-never-echo');
    }

    const notFoundProvider = new GcpSecretManagerProvider({
      enabled: true,
      projectId: 'ctk-staging',
      accessTokenProvider: async () => 'tok',
      fetchImpl: vi.fn(async () => new Response('missing', { status: 404 })) as unknown as typeof fetch,
    });
    const nfRes = await notFoundProvider.getSecret('EMAIL_SERVICE_API_KEY');
    expect(nfRes.ok).toBe(false);
    if (!nfRes.ok) expect(nfRes.code).toBe('NOT_FOUND');
  });
});
