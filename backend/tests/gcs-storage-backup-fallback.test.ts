import crypto from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import { SupabaseStorageProvider } from '../src/services/storage/supabase-storage.provider.js';
import { GoogleCloudStorageProvider } from '../src/services/storage/gcs-storage.provider.js';
import { StorageFallbackService } from '../src/services/storage/storage-fallback.service.js';
import { isBackupEligibleAssetKey } from '../src/services/storage/storage-provider.types.js';
import { runReplicaSync } from '../scripts/sync-storage-replicas.js';

function sha256(buf: Uint8Array): string {
  return crypto.createHash('sha256').update(buf).digest('hex').toUpperCase();
}

describe('GCS Backup Storage Provider & Fallback Architecture', () => {
  const samplePdf = new Uint8Array(Buffer.from('%PDF-1.4\nCTK TEST PDF'));
  const samplePdfSha = sha256(samplePdf);
  const sampleMp3 = new Uint8Array(Buffer.from('ID3\x03\x00\x00\x00CTK MP3'));
  const sampleMp3Sha = sha256(sampleMp3);

  it('scopes backup eligibility strictly to PDF and MP3 learning assets', () => {
    expect(isBackupEligibleAssetKey('audio/theory/900060A19-web.mp3', 'THEORY_AUDIO')).toBe(true);
    expect(isBackupEligibleAssetKey('pdfs/handouts/task-1-part-1.pdf', 'HANDOUT_PDF')).toBe(true);
    expect(isBackupEligibleAssetKey('archives/173003B13-official.7z')).toBe(false);
    expect(isBackupEligibleAssetKey('starter-kits/unpacked/17300-104305/demo.gif')).toBe(false);
    expect(isBackupEligibleAssetKey('audio/raw/source.m4a')).toBe(false);
    expect(isBackupEligibleAssetKey('teacher-verification-docs/private.pdf')).toBe(false);
    expect(isBackupEligibleAssetKey('pages/lesson.html')).toBe(false);
  });

  it('blocks Production Supabase project ref', async () => {
    const provider = new SupabaseStorageProvider({
      storageUrl: 'https://ypibmyfxfhsyfdwxprpi.supabase.co',
      serviceKey: 'sb_secret_test',
      bucket: 'learning-resources',
      fetchImpl: vi.fn(),
    });
    const res = await provider.read('pdfs/theory/173003A17.pdf');
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.code).toBe('PRODUCTION_BLOCKED');
  });

  it('serves from Supabase Primary when healthy without calling GCS backup', async () => {
    const supaFetch = vi.fn(async () =>
      new Response(samplePdf, {
        status: 200,
        headers: { 'content-type': 'application/pdf' },
      })
    );
    const gcsFetch = vi.fn();

    const service = new StorageFallbackService({
      primary: new SupabaseStorageProvider({
        storageUrl: 'https://jgtmtlrckujfkcyoheqy.supabase.co/storage/v1',
        serviceKey: 'sb_secret_test',
        fetchImpl: supaFetch as unknown as typeof fetch,
      }),
      backup: new GoogleCloudStorageProvider({
        enabled: true,
        projectId: 'ctk-staging',
        bucket: 'ctk-backup',
        accessTokenProvider: async () => 'short-lived-token',
        fetchImpl: gcsFetch as unknown as typeof fetch,
      }),
      readFallbackEnabled: true,
    });

    const res = await service.readAsset('pdfs/theory/173003A17.pdf', { expectedSha256: samplePdfSha });
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.provider).toBe('supabase');
      expect(res.contentType).toBe('application/pdf');
      expect(res.sha256).toBe(samplePdfSha);
    }
    expect(gcsFetch).not.toHaveBeenCalled();
    expect(service.getHealthSummary().primaryStatus).toBe('healthy');
  });

  it('falls back to GCS on Supabase 404, 5xx, and Timeout, with SHA-256 verification', async () => {
    for (const scenario of ['404', '503', 'timeout'] as const) {
      const supaFetch = vi.fn(async () => {
        if (scenario === 'timeout') {
          const err = new Error('timeout');
          err.name = 'TimeoutError';
          throw err;
        }
        return new Response('err', { status: Number(scenario) });
      });
      const gcsFetch = vi.fn(async (url: string) => {
        if (!String(url).includes('alt=media')) {
          return new Response(
            JSON.stringify({
              size: String(sampleMp3.byteLength),
              contentType: 'audio/mpeg',
              metadata: { sha256: sampleMp3Sha },
            }),
            { status: 200 }
          );
        }
        return new Response(sampleMp3, {
          status: 200,
          headers: { 'content-type': 'audio/mpeg' },
        });
      });

      const service = new StorageFallbackService({
        primary: new SupabaseStorageProvider({
          storageUrl: 'https://jgtmtlrckujfkcyoheqy.supabase.co',
          serviceKey: 'sb_secret_test',
          fetchImpl: supaFetch as unknown as typeof fetch,
        }),
        backup: new GoogleCloudStorageProvider({
          enabled: true,
          projectId: 'ctk-staging',
          bucket: 'ctk-backup',
          accessTokenProvider: async () => 'short-lived-token',
          fetchImpl: gcsFetch as unknown as typeof fetch,
        }),
        readFallbackEnabled: true,
      });

      const res = await service.readAsset('audio/theory/900060A19-web.mp3', {
        expectedSha256: sampleMp3Sha,
      });
      expect(res.ok).toBe(true);
      if (res.ok) {
        expect(res.provider).toBe('gcs');
        expect(res.contentType).toBe('audio/mpeg');
        expect(res.sha256).toBe(sampleMp3Sha);
      }
    }
  });

  it('does NOT fall back silently on Supabase 401 or 403 AUTH_ERROR', async () => {
    for (const status of [401, 403]) {
      const gcsFetch = vi.fn();
      const service = new StorageFallbackService({
        primary: new SupabaseStorageProvider({
          storageUrl: 'https://jgtmtlrckujfkcyoheqy.supabase.co',
          serviceKey: 'sb_secret_bad',
          fetchImpl: vi.fn(async () => new Response('denied', { status })) as unknown as typeof fetch,
        }),
        backup: new GoogleCloudStorageProvider({
          enabled: true,
          projectId: 'ctk-staging',
          bucket: 'ctk-backup',
          accessTokenProvider: async () => 'short-lived-token',
          fetchImpl: gcsFetch as unknown as typeof fetch,
        }),
        readFallbackEnabled: true,
      });

      const res = await service.readAsset('pdfs/handouts/task-1-part-1.pdf');
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.code).toBe('AUTH_ERROR');
        expect(res.status).toBe(status);
      }
      expect(gcsFetch).not.toHaveBeenCalled();
    }
  });

  it('rejects GCS VERSION_MISMATCH and HASH_MISMATCH', async () => {
    const staleSha = '0'.repeat(64);
    const service = new StorageFallbackService({
      primary: new SupabaseStorageProvider({
        storageUrl: 'https://jgtmtlrckujfkcyoheqy.supabase.co',
        serviceKey: 'sb_secret_test',
        fetchImpl: vi.fn(async () => new Response('', { status: 404 })) as unknown as typeof fetch,
      }),
      backup: new GoogleCloudStorageProvider({
        enabled: true,
        projectId: 'ctk-staging',
        bucket: 'ctk-backup',
        accessTokenProvider: async () => 'short-lived-token',
        fetchImpl: vi.fn(async () =>
          new Response(JSON.stringify({ size: '10', metadata: { sha256: staleSha } }), { status: 200 })
        ) as unknown as typeof fetch,
      }),
      readFallbackEnabled: true,
    });

    const mismatch = await service.readAsset('pdfs/theory/173003A17.pdf', {
      expectedSha256: samplePdfSha,
    });
    expect(mismatch.ok).toBe(false);
    if (!mismatch.ok) expect(mismatch.code).toBe('VERSION_MISMATCH');

    const gcsDirect = new GoogleCloudStorageProvider({
      enabled: true,
      projectId: 'ctk-staging',
      bucket: 'ctk-backup',
      accessTokenProvider: async () => 'short-lived-token',
      fetchImpl: vi.fn(async () =>
        new Response(Buffer.from('corrupted'), { status: 200, headers: { 'content-type': 'application/pdf' } })
      ) as unknown as typeof fetch,
    });
    const hashFail = await gcsDirect.read('pdfs/theory/173003A17.pdf', {
      expectedSha256: samplePdfSha,
    });
    expect(hashFail.ok).toBe(false);
    if (!hashFail.ok) expect(hashFail.code).toBe('HASH_MISMATCH');
  });

  it('supports Range 206, 416, and HEAD properly on GCS provider', async () => {
    const partial = sampleMp3.slice(0, 4);
    const provider = new GoogleCloudStorageProvider({
      enabled: true,
      projectId: 'ctk-staging',
      bucket: 'ctk-backup',
      accessTokenProvider: async () => 'short-lived-token',
      fetchImpl: vi.fn(async (_url, init) => {
        if (init?.method === 'HEAD') {
          return new Response(null, {
            status: 200,
            headers: {
              'content-type': 'audio/mpeg',
              'content-length': String(sampleMp3.byteLength),
            },
          });
        }
        const range = (init?.headers as Record<string, string>)?.Range;
        if (range === 'bytes=9999-10000') {
          return new Response('', { status: 416 });
        }
        return new Response(partial, {
          status: 206,
          headers: {
            'content-type': 'audio/mpeg',
            'content-range': `bytes 0-3/${sampleMp3.byteLength}`,
          },
        });
      }) as unknown as typeof fetch,
    });

    const headRes = await provider.read('audio/practical/park-web.mp3', { method: 'HEAD' });
    expect(headRes.ok).toBe(true);
    if (headRes.ok) expect(headRes.contentLength).toBe(sampleMp3.byteLength);

    const rangeOk = await provider.read('audio/practical/park-web.mp3', { rangeHeader: 'bytes=0-3' });
    expect(rangeOk.ok).toBe(true);
    if (rangeOk.ok) {
      expect(rangeOk.status).toBe(206);
      expect(rangeOk.contentLength).toBe(4);
      expect(rangeOk.contentRange).toBe(`bytes 0-3/${sampleMp3.byteLength}`);
    }

    const range416 = await provider.read('audio/practical/park-web.mp3', { rangeHeader: 'bytes=9999-10000' });
    expect(range416.ok).toBe(false);
    if (!range416.ok) expect(range416.code).toBe('RANGE_NOT_SATISFIABLE');
  });

  it('sync-storage-replicas skips identical, flags CONFLICT without overwriting, and verifies missing uploads', async () => {
    const store = new Map<string, { body: Uint8Array; sha: string }>();
    store.set('pdfs/handouts/task-1-part-1.pdf', { body: samplePdf, sha: samplePdfSha });
    store.set('pdfs/theory/173003A17.pdf', { body: new Uint8Array(Buffer.from('OLD')), sha: 'F'.repeat(64) });

    const primary = new SupabaseStorageProvider({
      storageUrl: 'https://jgtmtlrckujfkcyoheqy.supabase.co',
      serviceKey: 'sb_secret_test',
      fetchImpl: vi.fn(async () => new Response(sampleMp3, { status: 200, headers: { 'content-type': 'audio/mpeg' } })) as unknown as typeof fetch,
    });

    const backupUploadSpy = vi.fn();
    const backup = new GoogleCloudStorageProvider({
      enabled: true,
      projectId: 'ctk-staging',
      bucket: 'ctk-backup',
      accessTokenProvider: async () => 'short-lived-token',
      fetchImpl: vi.fn(async (rawUrl, init) => {
        const url = String(rawUrl);
        if (init?.method === 'POST') {
          backupUploadSpy(url);
          const body = new Uint8Array(init.body as Buffer);
          const sha = sha256(body);
          store.set('audio/theory/900060A19-web.mp3', { body, sha });
          return new Response('{}', { status: 200 });
        }
        const keyMatch = decodeURIComponent(url.split('/o/')[1].split('?')[0]);
        const hit = store.get(keyMatch);
        if (!hit) return new Response('', { status: 404 });
        if (url.includes('alt=media')) {
          return new Response(hit.body, { status: 200, headers: { 'content-type': 'audio/mpeg' } });
        }
        return new Response(
          JSON.stringify({ size: String(hit.body.byteLength), metadata: { sha256: hit.sha } }),
          { status: 200 }
        );
      }) as unknown as typeof fetch,
    });

    const report = await runReplicaSync({
      mode: 'APPLY',
      primary,
      backup,
      items: [
        { objectKey: 'pdfs/handouts/task-1-part-1.pdf', expectedSha256: samplePdfSha, bytes: samplePdf.byteLength },
        { objectKey: 'pdfs/theory/173003A17.pdf', expectedSha256: samplePdfSha, bytes: samplePdf.byteLength },
        { objectKey: 'audio/theory/900060A19-web.mp3', expectedSha256: sampleMp3Sha, bytes: sampleMp3.byteLength },
        { objectKey: 'archives/173003B13-official.7z', expectedSha256: 'A'.repeat(64), bytes: 91092137 },
      ],
    });

    expect(report.totalEligible).toBe(3); // .7z excluded
    expect(report.skippedIdentical).toBe(1);
    expect(report.conflicts).toBe(1);
    expect(report.uploaded).toBe(1);
    expect(report.verified).toBe(1);
    expect(backupUploadSpy).toHaveBeenCalledTimes(1); // NEVER overwrote conflict!
  });

  it('wires GCS backup fallback into ResourceService.resolveAssetForStream on Supabase 404, but NOT on 403 AUTH_ERROR', async () => {
    const { env } = await import('../src/config/env.js');
    const { resourceService } = await import('../src/modules/resources/resource.service.js');

    const prevUrl = env.SUPABASE_STORAGE_URL;
    const prevKey = env.SUPABASE_STORAGE_SERVICE_KEY;
    const prevFallback = env.RESOURCE_LOCAL_FALLBACK;
    const prevGcsFallback = env.GCS_READ_FALLBACK_ENABLED;
    const prevFetch = globalThis.fetch;

    const gcsReadSpy = vi.fn(async () => ({
      ok: true as const,
      provider: 'gcs' as const,
      status: 200 as const,
      contentType: 'audio/mpeg',
      contentLength: sampleMp3.byteLength,
      acceptRanges: 'bytes' as const,
      sha256: sampleMp3Sha,
      body: sampleMp3,
    }));
    const mockBackup = {
      name: 'gcs' as const,
      isConfigured: () => true,
      exists: async () => true,
      getMetadata: async () => ({
        ok: true as const,
        provider: 'gcs' as const,
        metadata: { objectKey: 'k', size: sampleMp3.byteLength, contentType: 'audio/mpeg', sha256: sampleMp3Sha },
      }),
      read: gcsReadSpy,
      upload: async () => ({ ok: false as const, provider: 'gcs' as const, code: 'UNCONFIGURED' as const, message: 'n/a' }),
    };

    env.SUPABASE_STORAGE_URL = 'https://jgtmtlrckujfkcyoheqy.supabase.co';
    env.SUPABASE_STORAGE_SERVICE_KEY = 'sb_secret_staging_mock';
    env.RESOURCE_LOCAL_FALLBACK = false;
    env.GCS_READ_FALLBACK_ENABLED = true;
    resourceService.setGcsBackupProviderForTesting(mockBackup);

    try {
      // 1. Supabase 404 -> executes GCS backup!
      globalThis.fetch = vi.fn(async () =>
        new Response(JSON.stringify({ statusCode: '404', message: 'Object not found' }), {
          status: 404,
          headers: { 'content-type': 'application/json' },
        })
      ) as unknown as typeof fetch;

      // Override tryReadGcsBackup expectedSha256 only via direct spy check
      const res404 = await resourceService.resolveAssetForStream(
        'audio-theory-900060a19-web.mp3',
        undefined,
        'VIEW'
      ) as { backupProvider?: string; backupContentType?: string };
      expect(gcsReadSpy).toHaveBeenCalledTimes(1);
      expect(res404.backupProvider).toBe('gcs');
      expect(res404.backupContentType).toBe('audio/mpeg');

      // 2. Supabase 403 AUTH_ERROR -> NEVER falls back silently to GCS!
      gcsReadSpy.mockClear();
      globalThis.fetch = vi.fn(async () =>
        new Response(JSON.stringify({ statusCode: '403', error: 'Unauthorized', message: 'Invalid Compact JWS' }), {
          status: 400,
          headers: { 'content-type': 'application/json' },
        })
      ) as unknown as typeof fetch;

      await expect(
        resourceService.resolveAssetForStream('audio-theory-900060a19-web.mp3', undefined, 'VIEW')
      ).rejects.toMatchObject({ statusCode: 403, code: 'RESOURCE_STORAGE_AUTH_ERROR' });
      expect(gcsReadSpy).not.toHaveBeenCalled();

      // 3. Supabase 401 -> NEVER falls back silently to GCS!
      gcsReadSpy.mockClear();
      globalThis.fetch = vi.fn(async () =>
        new Response(JSON.stringify({ statusCode: '401', message: 'Unauthorized' }), {
          status: 401,
          headers: { 'content-type': 'application/json' },
        })
      ) as unknown as typeof fetch;

      await expect(
        resourceService.resolveAssetForStream('audio-theory-900060a19-web.mp3', undefined, 'VIEW')
      ).rejects.toMatchObject({ statusCode: 403, code: 'RESOURCE_STORAGE_AUTH_ERROR' });
      expect(gcsReadSpy).not.toHaveBeenCalled();

      // 4. Supabase 500 (5xx) -> executes GCS backup!
      gcsReadSpy.mockClear();
      globalThis.fetch = vi.fn(async () =>
        new Response(JSON.stringify({ message: 'Internal Server Error' }), {
          status: 500,
          headers: { 'content-type': 'application/json' },
        })
      ) as unknown as typeof fetch;

      const res500 = await resourceService.resolveAssetForStream(
        'audio-theory-900060a19-web.mp3',
        undefined,
        'VIEW'
      ) as { backupProvider?: string; backupContentType?: string };
      expect(gcsReadSpy).toHaveBeenCalledTimes(1);
      expect(res500.backupProvider).toBe('gcs');
      expect(res500.backupContentType).toBe('audio/mpeg');

      // 5. Supabase 503 (5xx) -> executes GCS backup!
      gcsReadSpy.mockClear();
      globalThis.fetch = vi.fn(async () =>
        new Response(JSON.stringify({ message: 'Service Unavailable' }), {
          status: 503,
          headers: { 'content-type': 'application/json' },
        })
      ) as unknown as typeof fetch;

      const res503 = await resourceService.resolveAssetForStream(
        'audio-theory-900060a19-web.mp3',
        undefined,
        'VIEW'
      ) as { backupProvider?: string; backupContentType?: string };
      expect(gcsReadSpy).toHaveBeenCalledTimes(1);
      expect(res503.backupProvider).toBe('gcs');
      expect(res503.backupContentType).toBe('audio/mpeg');

      // 6. Supabase network timeout / abort -> executes GCS backup!
      gcsReadSpy.mockClear();
      globalThis.fetch = vi.fn(async () => {
        throw new DOMException('The operation was aborted due to timeout', 'TimeoutError');
      }) as unknown as typeof fetch;

      const resTimeout = await resourceService.resolveAssetForStream(
        'audio-theory-900060a19-web.mp3',
        undefined,
        'VIEW'
      ) as { backupProvider?: string; backupContentType?: string };
      expect(gcsReadSpy).toHaveBeenCalledTimes(1);
      expect(resTimeout.backupProvider).toBe('gcs');
      expect(resTimeout.backupContentType).toBe('audio/mpeg');

      // 7. Supabase network error -> executes GCS backup!
      gcsReadSpy.mockClear();
      globalThis.fetch = vi.fn(async () => {
        throw new TypeError('fetch failed');
      }) as unknown as typeof fetch;

      const resNetErr = await resourceService.resolveAssetForStream(
        'audio-theory-900060a19-web.mp3',
        undefined,
        'VIEW'
      ) as { backupProvider?: string; backupContentType?: string };
      expect(gcsReadSpy).toHaveBeenCalledTimes(1);
      expect(resNetErr.backupProvider).toBe('gcs');
      expect(resNetErr.backupContentType).toBe('audio/mpeg');

      // 8. Supabase 502 + GCS backup unavailable -> returns explicit 503 RESOURCE_STORAGE_UNREACHABLE (no secrets leaked)
      resourceService.setGcsBackupProviderForTesting({
        ...mockBackup,
        read: vi.fn(async () => ({
          ok: false as const,
          provider: 'gcs' as const,
          code: 'UNAVAILABLE' as const,
          message: 'gcs unavailable',
        })),
      });
      globalThis.fetch = vi.fn(async () =>
        new Response(JSON.stringify({ message: 'Bad Gateway' }), {
          status: 502,
          headers: { 'content-type': 'application/json' },
        })
      ) as unknown as typeof fetch;

      await expect(
        resourceService.resolveAssetForStream('audio-theory-900060a19-web.mp3', undefined, 'VIEW')
      ).rejects.toMatchObject({ statusCode: 503, code: 'RESOURCE_STORAGE_UNREACHABLE' });

      // 9. GCS backup disabled -> does not affect Supabase 200 primary storage path
      env.GCS_READ_FALLBACK_ENABLED = false;
      resourceService.setGcsBackupProviderForTesting(null);
      globalThis.fetch = vi.fn(async () =>
        new Response(JSON.stringify({ signedURL: '/object/sign/learning-resources/audio/theory/900060A19-web.mp3?token=ok' }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        })
      ) as unknown as typeof fetch;

      const resPrimary = await resourceService.resolveAssetForStream(
        'audio-theory-900060a19-web.mp3',
        undefined,
        'VIEW'
      );
      expect(resPrimary.signedUrl).toContain('/object/sign/learning-resources/audio/theory/900060A19-web.mp3');
    } finally {
      resourceService.setGcsBackupProviderForTesting(null);
      env.SUPABASE_STORAGE_URL = prevUrl;
      env.SUPABASE_STORAGE_SERVICE_KEY = prevKey;
      env.RESOURCE_LOCAL_FALLBACK = prevFallback;
      env.GCS_READ_FALLBACK_ENABLED = prevGcsFallback;
      globalThis.fetch = prevFetch;
    }
  });
});
