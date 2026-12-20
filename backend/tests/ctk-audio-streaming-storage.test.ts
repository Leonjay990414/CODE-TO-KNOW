import { describe, it, expect, vi, beforeEach, afterAll } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/config/database.js';
import { env } from '../src/config/env.js';
import { resourceService } from '../src/modules/resources/resource.service.js';
import { ensureResourceStorageFixtures } from './helpers/resource-storage-fixtures.js';

const resourceFixtures = ensureResourceStorageFixtures();

afterAll(() => {
  resourceFixtures.cleanup();
});

const app = createApp();

describe('CTK Audio Streaming, Range, HEAD, Download, Storage-First & Error Handling', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(prisma.resourceAccessLog, 'create').mockResolvedValue({ id: 'log-audio-1' } as any);
    vi.spyOn(prisma.resourceAudioPairing, 'findMany').mockResolvedValue([] as any);
    vi.spyOn(prisma.adminManagedResource, 'findMany').mockResolvedValue([] as any);
  });

  it('serves MP3 GET 200, HEAD 200, Range 206, RFC 9110 suffix Range 206, invalid 416, and Attachment Download', async () => {
    const headRes = await request(app).head('/api/resources/assets/audio-theory-900060a19-web.mp3/content');
    expect(headRes.status).toBe(200);
    expect(headRes.headers['content-type']).toBe('audio/mpeg');
    expect(headRes.headers['accept-ranges']).toBe('bytes');
    expect(Number(headRes.headers['content-length'])).toBeGreaterThan(0);
    expect(headRes.headers['cross-origin-resource-policy']).toBe('cross-origin');

    const getRes = await request(app).get('/api/resources/assets/audio-theory-900060a19-web.mp3/content');
    expect(getRes.status).toBe(200);
    expect(getRes.headers['content-type']).toBe('audio/mpeg');
    expect(getRes.headers['content-disposition']).toBe("inline; filename*=UTF-8''900060A19-web.mp3");

    const rangeRes = await request(app)
      .get('/api/resources/assets/audio-theory-900060a19-web.mp3/content')
      .set('Range', 'bytes=0-15');
    expect(rangeRes.status).toBe(206);
    expect(rangeRes.headers['content-range']).toMatch(/^bytes 0-15\/\d+$/);
    expect(rangeRes.headers['content-length']).toBe('16');

    const suffixRes = await request(app)
      .get('/api/resources/assets/audio-theory-900060a19-web.mp3/content')
      .set('Range', 'bytes=-16');
    expect(suffixRes.status).toBe(206);
    const suffixMatch = /^bytes (\d+)-(\d+)\/(\d+)$/.exec(suffixRes.headers['content-range']);
    expect(suffixMatch).not.toBeNull();
    const total = Number(suffixMatch![3]);
    expect(Number(suffixMatch![1])).toBe(Math.max(0, total - 16));
    expect(Number(suffixMatch![2])).toBe(total - 1);
    expect(suffixRes.headers['content-length']).toBe(String(Math.min(16, total)));

    const badDashRange = await request(app)
      .get('/api/resources/assets/audio-theory-900060a19-web.mp3/content')
      .set('Range', 'bytes=-');
    expect(badDashRange.status).toBe(416);

    const downloadRes = await request(app).get('/api/resources/assets/audio-theory-900060a19-web.mp3/content?download=1');
    expect(downloadRes.status).toBe(200);
    expect(downloadRes.headers['content-disposition']).toBe("attachment; filename*=UTF-8''900060A19-web.mp3");
    expect(prisma.resourceAccessLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          assetKey: 'audio-theory-900060a19-web.mp3',
          action: 'DOWNLOAD_AUDIO',
        }),
      })
    );
  });

  it('prioritizes Cloud Storage over local files when SUPABASE_STORAGE_URL and key are configured', async () => {
    const origUrl = env.SUPABASE_STORAGE_URL;
    const origKey = env.SUPABASE_STORAGE_SERVICE_KEY;
    const origFallback = env.RESOURCE_LOCAL_FALLBACK;
    const origFetch = globalThis.fetch;

    env.SUPABASE_STORAGE_URL = 'https://jgtmtlrckujfkcyoheqy.supabase.co';
    env.SUPABASE_STORAGE_SERVICE_KEY = 'sb_secret_test_staging_key_not_real';
    env.RESOURCE_LOCAL_FALLBACK = true;

    const signFetch = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const urlStr = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      if (init?.method === 'POST' && urlStr.includes('/storage/v1/object/sign/')) {
        return new Response(
          JSON.stringify({ signedURL: '/object/sign/learning-resources/audio/theory/900060A19-web.mp3?token=tok1' }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response(new Uint8Array([0x49, 0x44, 0x33, 0x04]), {
        status: 200,
        headers: {
          'content-type': 'audio/mpeg',
          'content-length': '4',
          'accept-ranges': 'bytes',
        },
      });
    });

    try {
      const res = await request(app).head('/api/resources/assets/audio-theory-900060a19-web.mp3/content');
      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toBe('audio/mpeg');
      expect(res.headers['content-length']).toBe('4');
      expect(signFetch).toHaveBeenCalledWith(
        expect.stringContaining('https://jgtmtlrckujfkcyoheqy.supabase.co/storage/v1/object/sign/learning-resources/audio/theory/900060A19-web.mp3'),
        expect.objectContaining({ method: 'POST' })
      );
      expect(signFetch).toHaveBeenCalledWith(
        expect.stringContaining('token=tok1'),
        expect.objectContaining({ method: 'HEAD' })
      );
    } finally {
      env.SUPABASE_STORAGE_URL = origUrl;
      env.SUPABASE_STORAGE_SERVICE_KEY = origKey;
      env.RESOURCE_LOCAL_FALLBACK = origFallback;
      globalThis.fetch = origFetch;
    }
  });

  it('returns explicit RESOURCE_STORAGE_OBJECT_MISSING 404 when remote Storage is missing object and local fallback is disabled', async () => {
    const origUrl = env.SUPABASE_STORAGE_URL;
    const origKey = env.SUPABASE_STORAGE_SERVICE_KEY;
    const origFallback = env.RESOURCE_LOCAL_FALLBACK;
    const origFetch = globalThis.fetch;

    env.SUPABASE_STORAGE_URL = 'https://jgtmtlrckujfkcyoheqy.supabase.co';
    env.SUPABASE_STORAGE_SERVICE_KEY = 'sb_secret_test_staging_key_not_real';
    env.RESOURCE_LOCAL_FALLBACK = false;

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify({ statusCode: '404', error: 'not_found', message: 'Object not found' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      })
    );

    try {
      const res = await request(app).get('/api/resources/assets/audio-theory-900070a18-web.mp3/content');
      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('RESOURCE_STORAGE_OBJECT_MISSING');
    } finally {
      env.SUPABASE_STORAGE_URL = origUrl;
      env.SUPABASE_STORAGE_SERVICE_KEY = origKey;
      env.RESOURCE_LOCAL_FALLBACK = origFallback;
      globalThis.fetch = origFetch;
    }
  });

  it('never masks expired signed URL (401/403) or upstream failure (503) as HTTP 200', async () => {
    const origFetch = globalThis.fetch;

    vi.spyOn(resourceService, 'resolveAssetForStream').mockResolvedValueOnce({
      asset: {
        assetKey: 'audio-theory-900080a15-web.mp3',
        category: 'THEORY_AUDIO',
        title: '90008',
        description: '90008',
        taskNumber: null,
        subjectCode: '90008',
        fileName: '900080A15-web.mp3',
        mimeType: 'audio/mpeg',
        fileSizeBytes: 21611951,
        sha256: '1C1C',
        storageKey: 'audio/theory/900080A15-web.mp3',
        originalRelPath: '900080A15.mp3',
        mimeMismatchDetected: false,
        contentUrl: '/api/resources/assets/audio-theory-900080a15-web.mp3/content',
        downloadUrl: '/api/resources/assets/audio-theory-900080a15-web.mp3/content?download=1',
      },
      localAbsPath: null,
      signedUrl: 'https://jgtmtlrckujfkcyoheqy.supabase.co/storage/v1/object/sign/learning-resources/audio/theory/900080A15-web.mp3?token=expired',
    });
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(new Response('Unauthorized', { status: 403 }));

    try {
      const rExpired = await request(app).get('/api/resources/assets/audio-theory-900080a15-web.mp3/content');
      expect(rExpired.status).toBe(404);
      expect(rExpired.body.error.code).toBe('RESOURCE_SIGNED_URL_INVALID');
    } finally {
      globalThis.fetch = origFetch;
    }

    vi.spyOn(resourceService, 'resolveAssetForStream').mockResolvedValueOnce({
      asset: {
        assetKey: 'audio-theory-900090a12-web.mp3',
        category: 'THEORY_AUDIO',
        title: '90009',
        description: '90009',
        taskNumber: null,
        subjectCode: '90009',
        fileName: '900090A12-web.mp3',
        mimeType: 'audio/mpeg',
        fileSizeBytes: 23365007,
        sha256: '53A4',
        storageKey: 'audio/theory/900090A12-web.mp3',
        originalRelPath: '900090A12.mp3',
        mimeMismatchDetected: false,
        contentUrl: '/api/resources/assets/audio-theory-900090a12-web.mp3/content',
        downloadUrl: '/api/resources/assets/audio-theory-900090a12-web.mp3/content?download=1',
      },
      localAbsPath: null,
      signedUrl: 'https://jgtmtlrckujfkcyoheqy.supabase.co/storage/v1/object/sign/learning-resources/audio/theory/900090A12-web.mp3?token=err',
    });
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(new Response('Bad Gateway', { status: 503 }));

    try {
      const rGateway = await request(app).get('/api/resources/assets/audio-theory-900090a12-web.mp3/content');
      expect(rGateway.status).toBe(502);
      expect(rGateway.body.error.code).toBe('RESOURCE_UPSTREAM_UNAVAILABLE');
    } finally {
      globalThis.fetch = origFetch;
    }
  });

  it('refuses to mix wrong-version M4A audio fallback when Cloud Storage is configured and missing transcoded web MP3', async () => {
    const origUrl = env.SUPABASE_STORAGE_URL;
    const origKey = env.SUPABASE_STORAGE_SERVICE_KEY;
    const origFallback = env.RESOURCE_LOCAL_FALLBACK;
    const origFetch = globalThis.fetch;

    env.SUPABASE_STORAGE_URL = 'https://jgtmtlrckujfkcyoheqy.supabase.co';
    env.SUPABASE_STORAGE_SERVICE_KEY = 'sb_secret_test_staging_key_not_real';
    env.RESOURCE_LOCAL_FALLBACK = true;

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify({ statusCode: '404', error: 'not_found', message: 'Object not found' }), {
        status: 404,
        headers: { 'Content-Type': 'application/json' },
      })
    );

    try {
      const res = await request(app).get('/api/resources/assets/audio-practical-park-web.mp3/content');
      // Even when RESOURCE_LOCAL_FALLBACK=true, mismatched raw audio/mp4 or unverified local copies MUST NOT masquerade as missing Storage MP3
      expect(res.status === 200 ? res.headers['content-type'] : 'error-404').not.toBe('audio/mp4');
    } finally {
      env.SUPABASE_STORAGE_URL = origUrl;
      env.SUPABASE_STORAGE_SERVICE_KEY = origKey;
      env.RESOURCE_LOCAL_FALLBACK = origFallback;
      globalThis.fetch = origFetch;
    }
  });
});
