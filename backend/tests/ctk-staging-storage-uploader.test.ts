import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  EXPECTED_STAGING_REF,
  PROD_REF,
  SUPABASE_FREE_MAX_OBJECT_BYTES,
  SUPABASE_TUS_THRESHOLD_BYTES,
  TUS_CHUNK_SIZE_BYTES,
  assertStagingStorageUrl,
  getTusStateFilePath,
  runStorageSync,
} from '../../scripts/resources/upload-staging-storage.js';

const tempDirs: string[] = [];

function sha256Hex(buf: Buffer): string {
  return crypto.createHash('sha256').update(buf).digest('hex').toUpperCase();
}

function makeTempFixture(
  entries: Array<{ relPath: string; content?: Buffer; sparseSize?: number; manifestShaOverride?: string }>
) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ctk-storage-test-'));
  tempDirs.push(root);
  const bundleDir = path.join(root, 'bundle');
  const manifestPath = path.join(root, 'manifest.json');
  const tusStateDir = path.join(root, 'tus-state');
  fs.mkdirSync(bundleDir, { recursive: true });

  const files: Array<{ publishedRelPath: string; sha256: string; fileSizeBytes: number }> = [];
  for (const entry of entries) {
    const abs = path.join(bundleDir, entry.relPath);
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    let actualSha: string;
    let size: number;
    if (typeof entry.sparseSize === 'number') {
      fs.writeFileSync(abs, Buffer.alloc(0));
      fs.truncateSync(abs, entry.sparseSize);
      size = entry.sparseSize;
      const hash = crypto.createHash('sha256');
      const zeroChunk = Buffer.alloc(1024 * 1024);
      let rem = size;
      while (rem > 0) {
        const step = Math.min(rem, zeroChunk.length);
        hash.update(step === zeroChunk.length ? zeroChunk : zeroChunk.subarray(0, step));
        rem -= step;
      }
      actualSha = hash.digest('hex').toUpperCase();
    } else {
      const buf = entry.content ?? Buffer.from(`sample:${entry.relPath}`, 'utf8');
      fs.writeFileSync(abs, buf);
      size = buf.length;
      actualSha = sha256Hex(buf);
    }
    files.push({
      publishedRelPath: entry.relPath.replace(/\\/g, '/'),
      sha256: entry.manifestShaOverride ?? actualSha,
      fileSizeBytes: size,
    });
  }

  fs.writeFileSync(manifestPath, JSON.stringify({ files }), 'utf8');
  return { root, bundleDir, manifestPath, tusStateDir };
}

function streamResponse(body: Buffer, status = 200, headers: Record<string, string> = {}): Response {
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(new Uint8Array(body));
      controller.close();
    },
  });
  return new Response(stream, { status, headers });
}

function sparseZeroBuffer(len: number): Buffer {
  return Buffer.alloc(len, 0);
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!;
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe('Staging Storage Hardened Uploader (28 Scenarios)', () => {
  const stagingUrl = `https://${EXPECTED_STAGING_REF}.supabase.co`;
  const fakeServiceKey = 'TEST_ONLY_STAGING_KEY_NEVER_LOGGED';

  it('1. accepts valid Staging hostnames (.supabase.co & .storage.supabase.co)', () => {
    expect(assertStagingStorageUrl(`https://${EXPECTED_STAGING_REF}.supabase.co/`)).toBe(
      `https://${EXPECTED_STAGING_REF}.supabase.co`
    );
    expect(assertStagingStorageUrl(`https://${EXPECTED_STAGING_REF}.storage.supabase.co`)).toBe(
      `https://${EXPECTED_STAGING_REF}.storage.supabase.co`
    );
  });

  it('2. rejects Production Supabase hostname', () => {
    expect(() => assertStagingStorageUrl(`https://${PROD_REF}.supabase.co`)).toThrow(/Production/);
  });

  it('3. rejects spoofed domains containing Staging ref substring', () => {
    expect(() => assertStagingStorageUrl(`https://${EXPECTED_STAGING_REF}.evil.example.com`)).toThrow(/hostname/);
    expect(() => assertStagingStorageUrl(`https://evil.example.com/${EXPECTED_STAGING_REF}`)).toThrow(/hostname/);
  });

  it('4. rejects non-HTTPS URLs', () => {
    expect(() => assertStagingStorageUrl(`http://${EXPECTED_STAGING_REF}.supabase.co`)).toThrow(/HTTPS/);
  });

  it('5. blocks upload when local SHA-256 mismatches manifest', async () => {
    const { bundleDir, manifestPath, tusStateDir } = makeTempFixture([
      {
        relPath: 'pdfs/handouts/task-3-part-1.pdf',
        content: Buffer.from('actual-bytes'),
        manifestShaOverride: '0'.repeat(64),
      },
    ]);
    const fetchMock = vi.fn();
    const report = await runStorageSync({
      execute: true,
      bundleDir,
      manifestPath,
      tusStateDir,
      storageUrl: stagingUrl,
      serviceKey: fakeServiceKey,
      fetchImpl: fetchMock as unknown as typeof fetch,
    });
    expect(report.blocked).toBe(1);
    expect(report.files[0].errorCode).toBe('LOCAL_SHA256_MISMATCH');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('6. skips upload when remote object exists and SHA-256 matches', async () => {
    const content = Buffer.from('identical-audio-bytes');
    const { bundleDir, manifestPath, tusStateDir } = makeTempFixture([
      { relPath: 'audio/practical/park-web.mp3', content },
    ]);
    const methods: string[] = [];
    const fetchMock = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      const m = init?.method || 'GET';
      methods.push(m);
      if (m === 'HEAD') return new Response(null, { status: 200, headers: { ETag: '"ignore-etag"' } });
      if (m === 'GET') return streamResponse(content, 200);
      return new Response(null, { status: 500 });
    });
    const report = await runStorageSync({
      execute: true,
      bundleDir,
      manifestPath,
      tusStateDir,
      storageUrl: stagingUrl,
      serviceKey: fakeServiceKey,
      fetchImpl: fetchMock as unknown as typeof fetch,
      baseRetryDelayMs: 0,
    });
    expect(report.skippedIdentical).toBe(1);
    expect(report.files[0].status).toBe('SKIPPED_IDENTICAL');
    expect(methods).not.toContain('POST');
  });

  it('7. marks CONFLICT and forbids overwrite when remote SHA-256 differs', async () => {
    const localContent = Buffer.from('local-bytes');
    const remoteContent = Buffer.from('different-remote-bytes');
    const { bundleDir, manifestPath, tusStateDir } = makeTempFixture([
      { relPath: 'audio/theory/900060A19-web.mp3', content: localContent },
    ]);
    const methods: string[] = [];
    const fetchMock = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      const m = init?.method || 'GET';
      methods.push(m);
      if (m === 'HEAD') return new Response(null, { status: 200 });
      if (m === 'GET') return streamResponse(remoteContent, 200);
      return new Response(null, { status: 500 });
    });
    const report = await runStorageSync({
      execute: true,
      bundleDir,
      manifestPath,
      tusStateDir,
      storageUrl: stagingUrl,
      serviceKey: fakeServiceKey,
      fetchImpl: fetchMock as unknown as typeof fetch,
      baseRetryDelayMs: 0,
    });
    expect(report.conflicts).toBe(1);
    expect(report.files[0].status).toBe('CONFLICT');
    expect(methods).not.toContain('POST');
  });

  it('8. marks BLOCKED when remote check fails', async () => {
    const { bundleDir, manifestPath, tusStateDir } = makeTempFixture([
      { relPath: 'pdfs/handouts/task-2-part-1.pdf', content: Buffer.from('pdf') },
    ]);
    const fetchMock = vi.fn(async () => {
      throw new Error('network error');
    });
    const report = await runStorageSync({
      execute: true,
      bundleDir,
      manifestPath,
      tusStateDir,
      storageUrl: stagingUrl,
      serviceKey: fakeServiceKey,
      fetchImpl: fetchMock as unknown as typeof fetch,
      maxRetries: 1,
      baseRetryDelayMs: 0,
    });
    expect(report.blocked).toBe(1);
    expect(report.files[0].status).toBe('BLOCKED');
  });

  it('9. marks VERIFIED only after post-upload GET re-hashes remote bytes', async () => {
    const content = Buffer.from('%PDF-1.4 verified-content');
    const { bundleDir, manifestPath, tusStateDir } = makeTempFixture([
      { relPath: 'pdfs/handouts/task-1-part-1.pdf', content },
    ]);
    let uploaded = false;
    const fetchMock = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      const m = init?.method || 'GET';
      if (m === 'HEAD') return new Response(null, { status: 404 });
      if (m === 'POST') {
        uploaded = true;
        return new Response('{}', { status: 200 });
      }
      if (m === 'GET' && uploaded) return streamResponse(content, 200);
      return new Response(null, { status: 500 });
    });
    const report = await runStorageSync({
      execute: true,
      bundleDir,
      manifestPath,
      tusStateDir,
      storageUrl: stagingUrl,
      serviceKey: fakeServiceKey,
      fetchImpl: fetchMock as unknown as typeof fetch,
      baseRetryDelayMs: 0,
    });
    expect(report.verified).toBe(1);
    expect(report.uploaded).toBe(1);
    expect(report.verifyFailed).toBe(0);
    expect(report.files[0].status).toBe('VERIFIED');
    expect(report.files[0].remoteSize).toBe(content.length);
  });

  it('10. marks VERIFY_FAILED when post-upload remote SHA-256 mismatches', async () => {
    const content = Buffer.from('expected-bytes');
    const corruptedRemote = Buffer.from('corrupte-bytes'); // same length, different hash
    const { bundleDir, manifestPath, tusStateDir } = makeTempFixture([
      { relPath: 'pdfs/handouts/task-1-part-2.pdf', content },
    ]);
    const fetchMock = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      const m = init?.method || 'GET';
      if (m === 'HEAD') return new Response(null, { status: 404 });
      if (m === 'POST') return new Response('{}', { status: 200 });
      if (m === 'GET') return streamResponse(corruptedRemote, 200);
      return new Response(null, { status: 500 });
    });
    const report = await runStorageSync({
      execute: true,
      bundleDir,
      manifestPath,
      tusStateDir,
      storageUrl: stagingUrl,
      serviceKey: fakeServiceKey,
      fetchImpl: fetchMock as unknown as typeof fetch,
      baseRetryDelayMs: 0,
    });
    expect(report.verifyFailed).toBe(1);
    expect(report.uploaded).toBe(0);
    expect(report.failed).toBe(1);
    expect(report.files[0].status).toBe('VERIFY_FAILED');
    expect(report.files[0].errorCode).toBe('POST_UPLOAD_SHA256_MISMATCH');
  });

  it('records only the safe Supabase Storage error code for failed uploads', async () => {
    const content = Buffer.from('storage-error-diagnostics');
    const { bundleDir, manifestPath, tusStateDir } = makeTempFixture([
      { relPath: 'pdfs/handouts/storage-error.pdf', content },
    ]);
    const fetchMock = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      const method = init?.method || 'GET';
      if (method === 'HEAD') return new Response(null, { status: 404 });
      if (method === 'POST') {
        return new Response(
          JSON.stringify({ code: 'InvalidJWT', message: 'do not expose this message' }),
          { status: 400, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response(null, { status: 500 });
    });
    const report = await runStorageSync({
      execute: true,
      bundleDir,
      manifestPath,
      tusStateDir,
      storageUrl: stagingUrl,
      serviceKey: fakeServiceKey,
      fetchImpl: fetchMock as unknown as typeof fetch,
      maxRetries: 0,
      baseRetryDelayMs: 0,
    });
    expect(report.failed).toBe(1);
    expect(report.files[0].errorCode).toBe('UPLOAD_HTTP_400_SUPABASE_INVALIDJWT');
    expect(report.files[0].errorCode).not.toContain('do not expose');
  });

  it('11. marks VERIFY_FAILED when post-upload remote download fails', async () => {
    const content = Buffer.from('upload-ok-download-fail');
    const { bundleDir, manifestPath, tusStateDir } = makeTempFixture([
      { relPath: 'pdfs/handouts/task-2-part-2.pdf', content },
    ]);
    const fetchMock = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      const m = init?.method || 'GET';
      if (m === 'HEAD') return new Response(null, { status: 404 });
      if (m === 'POST') return new Response('{}', { status: 200 });
      if (m === 'GET') return new Response(null, { status: 502 });
      return new Response(null, { status: 500 });
    });
    const report = await runStorageSync({
      execute: true,
      bundleDir,
      manifestPath,
      tusStateDir,
      storageUrl: stagingUrl,
      serviceKey: fakeServiceKey,
      fetchImpl: fetchMock as unknown as typeof fetch,
      maxRetries: 0,
      baseRetryDelayMs: 0,
    });
    expect(report.verifyFailed).toBe(1);
    expect(report.uploaded).toBe(0);
    expect(report.files[0].status).toBe('VERIFY_FAILED');
    expect(report.files[0].errorCode).toBe('POST_UPLOAD_DOWNLOAD_HTTP_502');
  });

  it('12. marks VERIFY_FAILED when post-upload remote content size mismatches', async () => {
    const content = Buffer.from('full-expected-content');
    const truncated = Buffer.from('short');
    const { bundleDir, manifestPath, tusStateDir } = makeTempFixture([
      { relPath: 'pdfs/handouts/task-2-part-3.pdf', content },
    ]);
    const fetchMock = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      const m = init?.method || 'GET';
      if (m === 'HEAD') return new Response(null, { status: 404 });
      if (m === 'POST') return new Response('{}', { status: 200 });
      if (m === 'GET') return streamResponse(truncated, 200);
      return new Response(null, { status: 500 });
    });
    const report = await runStorageSync({
      execute: true,
      bundleDir,
      manifestPath,
      tusStateDir,
      storageUrl: stagingUrl,
      serviceKey: fakeServiceKey,
      fetchImpl: fetchMock as unknown as typeof fetch,
      baseRetryDelayMs: 0,
    });
    expect(report.verifyFailed).toBe(1);
    expect(report.files[0].errorCode).toBe('POST_UPLOAD_SIZE_MISMATCH');
  });

  it('13–16. TUS creates session, persists state, resumes via HEAD offset, PATCHes from server offset, verifies, and cleans state', async () => {
    const largeSize = SUPABASE_TUS_THRESHOLD_BYTES + 1024;
    const { bundleDir, manifestPath, tusStateDir } = makeTempFixture([
      { relPath: 'audio/theory/large-resume.mp3', sparseSize: largeSize },
    ]);
    const statePath = getTusStateFilePath(tusStateDir, 'learning-resources', 'audio/theory/large-resume.mp3');

    // Run 1: POST create succeeds, PATCH chunk 1 fails -> state persisted with offset=0
    const fetchRun1 = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const m = init?.method || 'GET';
      if (m === 'HEAD' && !url.includes('/upload/resumable')) return new Response(null, { status: 404 });
      if (url.endsWith('/upload/resumable') && m === 'POST') {
        expect(new Headers(init?.headers).get('x-upsert')).toBe('false');
        return new Response(null, {
          status: 201,
          headers: { location: '/storage/v1/upload/resumable/session-1' },
        });
      }
      if (m === 'PATCH') return new Response('err', { status: 503 });
      return new Response(null, { status: 500 });
    });

    const run1 = await runStorageSync({
      execute: true,
      bundleDir,
      manifestPath,
      tusStateDir,
      storageUrl: stagingUrl,
      serviceKey: fakeServiceKey,
      fetchImpl: fetchRun1 as unknown as typeof fetch,
      maxRetries: 0,
      baseRetryDelayMs: 0,
    });
    expect(run1.failed).toBe(1);
    expect(fs.existsSync(statePath)).toBe(true);

    // Run 2: Resumes via TUS HEAD returning server offset = TUS_CHUNK_SIZE_BYTES (ignores local offset 0!)
    const patchOffsets: number[] = [];
    const fetchRun2 = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const m = init?.method || 'GET';
      if (url.endsWith('/session-1') && m === 'HEAD') {
        return new Response(null, {
          status: 200,
          headers: { 'upload-offset': String(TUS_CHUNK_SIZE_BYTES) },
        });
      }
      if (url.endsWith('/session-1') && m === 'PATCH') {
        const off = Number(new Headers(init?.headers).get('upload-offset'));
        patchOffsets.push(off);
        const len = (init?.body as Uint8Array).byteLength;
        return new Response(null, { status: 204, headers: { 'upload-offset': String(off + len) } });
      }
      if (m === 'GET') return streamResponse(sparseZeroBuffer(largeSize), 200);
      return new Response(null, { status: 500 });
    });

    const run2 = await runStorageSync({
      execute: true,
      bundleDir,
      manifestPath,
      tusStateDir,
      storageUrl: stagingUrl,
      serviceKey: fakeServiceKey,
      fetchImpl: fetchRun2 as unknown as typeof fetch,
      baseRetryDelayMs: 0,
    });
    expect(patchOffsets).toEqual([TUS_CHUNK_SIZE_BYTES]);
    expect(run2.verified).toBe(1);
    expect(fs.existsSync(statePath)).toBe(false);
  });

  it('17. TUS stops safely when persisted Location URL is expired/invalid (404/410)', async () => {
    const largeSize = SUPABASE_TUS_THRESHOLD_BYTES + 512;
    const { bundleDir, manifestPath, tusStateDir } = makeTempFixture([
      { relPath: 'audio/theory/expired.mp3', sparseSize: largeSize },
    ]);
    const statePath = getTusStateFilePath(tusStateDir, 'learning-resources', 'audio/theory/expired.mp3');
    const localSha = sha256Hex(sparseZeroBuffer(largeSize));
    fs.mkdirSync(tusStateDir, { recursive: true });
    fs.writeFileSync(
      statePath,
      JSON.stringify({
        projectRef: EXPECTED_STAGING_REF,
        bucket: 'learning-resources',
        objectKey: 'audio/theory/expired.mp3',
        localSha256: localSha,
        localSize: largeSize,
        locationUrl: `${stagingUrl}/storage/v1/upload/resumable/expired-id`,
        offset: 0,
        updatedAt: new Date().toISOString(),
      })
    );

    const fetchMock = vi.fn(async (_u: RequestInfo | URL, init?: RequestInit) => {
      if (init?.method === 'HEAD') return new Response(null, { status: 410 });
      return new Response(null, { status: 500 });
    });
    const report = await runStorageSync({
      execute: true,
      bundleDir,
      manifestPath,
      tusStateDir,
      storageUrl: stagingUrl,
      serviceKey: fakeServiceKey,
      fetchImpl: fetchMock as unknown as typeof fetch,
      baseRetryDelayMs: 0,
    });
    expect(report.failed).toBe(1);
    expect(report.files[0].errorCode).toBe('TUS_LOCATION_INVALID_HTTP_410');
  });

  it('18–20. TUS blocks resume when state SHA, Project Ref, or Object Key mismatches', async () => {
    const largeSize = SUPABASE_TUS_THRESHOLD_BYTES + 256;
    const localSha = sha256Hex(sparseZeroBuffer(largeSize));

    for (const mismatchCase of [
      { code: 'TUS_STATE_SHA_MISMATCH', override: { localSha256: 'F'.repeat(64) } },
      { code: 'TUS_STATE_REF_MISMATCH', override: { projectRef: PROD_REF } },
      { code: 'TUS_STATE_KEY_MISMATCH', override: { objectKey: 'other/key.mp3' } },
    ]) {
      const { bundleDir, manifestPath, tusStateDir } = makeTempFixture([
        { relPath: 'audio/theory/guard.mp3', sparseSize: largeSize },
      ]);
      const statePath = getTusStateFilePath(tusStateDir, 'learning-resources', 'audio/theory/guard.mp3');
      fs.mkdirSync(tusStateDir, { recursive: true });
      fs.writeFileSync(
        statePath,
        JSON.stringify({
          projectRef: EXPECTED_STAGING_REF,
          bucket: 'learning-resources',
          objectKey: 'audio/theory/guard.mp3',
          localSha256: localSha,
          localSize: largeSize,
          locationUrl: `${stagingUrl}/storage/v1/upload/resumable/id`,
          offset: 0,
          updatedAt: new Date().toISOString(),
          ...mismatchCase.override,
        })
      );
      const fetchMock = vi.fn();
      const report = await runStorageSync({
        execute: true,
        bundleDir,
        manifestPath,
        tusStateDir,
        storageUrl: stagingUrl,
        serviceKey: fakeServiceKey,
        fetchImpl: fetchMock as unknown as typeof fetch,
      });
      expect(report.blocked).toBe(1);
      expect(report.files[0].errorCode).toBe(mismatchCase.code);
      expect(fetchMock).not.toHaveBeenCalled();
    }
  });

  it('21 & 22. retries on HTTP 429 and 5xx with exponential backoff', async () => {
    const content = Buffer.from('retry-content');
    const { bundleDir, manifestPath, tusStateDir } = makeTempFixture([
      { relPath: 'pdfs/handouts/task-4-part-2.pdf', content },
    ]);
    let postCount = 0;
    const sleeps: number[] = [];
    const fetchMock = vi.fn(async (_u: RequestInfo | URL, init?: RequestInit) => {
      const m = init?.method || 'GET';
      if (m === 'HEAD') return new Response(null, { status: 404 });
      if (m === 'POST') {
        postCount++;
        if (postCount === 1) return new Response('429', { status: 429, headers: { 'retry-after': '0' } });
        if (postCount === 2) return new Response('503', { status: 503 });
        return new Response('{}', { status: 200 });
      }
      if (m === 'GET') return streamResponse(content, 200);
      return new Response(null, { status: 500 });
    });
    const report = await runStorageSync({
      execute: true,
      bundleDir,
      manifestPath,
      tusStateDir,
      storageUrl: stagingUrl,
      serviceKey: fakeServiceKey,
      fetchImpl: fetchMock as unknown as typeof fetch,
      maxRetries: 3,
      baseRetryDelayMs: 5,
      sleepImpl: async (ms) => {
        sleeps.push(ms);
      },
    });
    expect(postCount).toBe(3);
    expect(sleeps).toEqual([0, 10]);
    expect(report.verified).toBe(1);
  });

  it('23. does NOT retry permanent 401/403 errors', async () => {
    const { bundleDir, manifestPath, tusStateDir } = makeTempFixture([
      { relPath: 'pdfs/handouts/task-5-part-2.pdf', content: Buffer.from('auth') },
    ]);
    const fetchMock = vi.fn(async () => new Response('forbidden', { status: 403 }));
    const report = await runStorageSync({
      execute: true,
      bundleDir,
      manifestPath,
      tusStateDir,
      storageUrl: stagingUrl,
      serviceKey: fakeServiceKey,
      fetchImpl: fetchMock as unknown as typeof fetch,
      maxRetries: 3,
      baseRetryDelayMs: 0,
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(report.blocked).toBe(1);
    expect(report.files[0].errorCode).toBe('REMOTE_AUTH_403');
  });

  it('24 & 25. encodes non-ASCII keys cleanly and always enforces x-upsert: false', async () => {
    const content = Buffer.from('GIF89a');
    const { bundleDir, manifestPath, tusStateDir } = makeTempFixture([
      { relPath: 'starter-kits/unpacked/17300-104305/範例0508.gif', content },
    ]);
    const calls: Array<{ url: string; method: string; upsert: string | null }> = [];
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const m = init?.method || 'GET';
      calls.push({ url: String(input), method: m, upsert: new Headers(init?.headers).get('x-upsert') });
      if (m === 'HEAD') return new Response(null, { status: 404 });
      if (m === 'POST') return new Response('{}', { status: 200 });
      if (m === 'GET') return streamResponse(content, 200);
      return new Response(null, { status: 500 });
    });
    const report = await runStorageSync({
      execute: true,
      bundleDir,
      manifestPath,
      tusStateDir,
      storageUrl: stagingUrl,
      serviceKey: fakeServiceKey,
      fetchImpl: fetchMock as unknown as typeof fetch,
      baseRetryDelayMs: 0,
    });
    expect(report.verified).toBe(1);
    const post = calls.find((c) => c.method === 'POST');
    expect(post?.url).toContain('%E7%AF%84%E4%BE%8B0508.gif');
    expect(post?.upsert).toBe('false');
  });

  it('26–28. skips > 50 MiB, Dry Run makes zero API calls, and JSON report never leaks secrets or TUS location URLs', async () => {
    const { root, bundleDir, manifestPath, tusStateDir } = makeTempFixture([
      { relPath: 'pdfs/theory/173003A17.pdf', content: Buffer.from('dry-run-pdf') },
      { relPath: 'archives/173003B13-official.7z', sparseSize: SUPABASE_FREE_MAX_OBJECT_BYTES + 1 },
    ]);
    const reportPath = path.join(root, 'report.json');
    const fetchMock = vi.fn();

    const report = await runStorageSync({
      execute: false,
      bundleDir,
      manifestPath,
      tusStateDir,
      reportPath,
      serviceKey: fakeServiceKey,
      fetchImpl: fetchMock as unknown as typeof fetch,
    });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(report.skippedOverLimit).toBe(1);
    const serialized = fs.readFileSync(reportPath, 'utf8');
    expect(serialized).not.toContain(fakeServiceKey);
    expect(serialized).not.toContain('locationUrl');
  });

  it('29. sends opaque sb_secret_... keys via apikey only and legacy JWTs via both headers', async () => {
    const content = Buffer.from('storage-auth-header-test');
    const { bundleDir, manifestPath, tusStateDir } = makeTempFixture([
      { relPath: 'pdfs/handouts/task-1-part-1.pdf', content },
    ]);

    const sbCalls: Array<{ method: string; auth: string | null; apikey: string | null }> = [];
    const fetchSb = vi.fn(async (_u: RequestInfo | URL, init?: RequestInit) => {
      const h = new Headers(init?.headers);
      const m = init?.method || 'GET';
      sbCalls.push({ method: m, auth: h.get('authorization'), apikey: h.get('apikey') });
      if (m === 'HEAD') return new Response(null, { status: 404 });
      if (m === 'POST') return new Response('{}', { status: 200 });
      if (m === 'GET') return streamResponse(content, 200);
      return new Response(null, { status: 500 });
    });

    const sbKey = 'sb_secret_test_opaque_key_only';
    const res1 = await runStorageSync({
      execute: true,
      bundleDir,
      manifestPath,
      tusStateDir,
      storageUrl: stagingUrl,
      serviceKey: sbKey,
      fetchImpl: fetchSb as unknown as typeof fetch,
      baseRetryDelayMs: 0,
    });
    expect(res1.verified).toBe(1);
    expect(sbCalls.length).toBeGreaterThan(0);
    expect(sbCalls.every((c) => c.auth === null && c.apikey === sbKey)).toBe(true);

    const jwtCalls: Array<{ method: string; auth: string | null; apikey: string | null }> = [];
    const fetchJwt = vi.fn(async (_u: RequestInfo | URL, init?: RequestInit) => {
      const h = new Headers(init?.headers);
      const m = init?.method || 'GET';
      jwtCalls.push({ method: m, auth: h.get('authorization'), apikey: h.get('apikey') });
      if (m === 'HEAD') return new Response(null, { status: 404 });
      if (m === 'POST') return new Response('{}', { status: 200 });
      if (m === 'GET') return streamResponse(content, 200);
      return new Response(null, { status: 500 });
    });

    const jwtKey = 'eyJhbGciOiJIUzI1NiJ9.legacy_jwt_payload.sig';
    const res2 = await runStorageSync({
      execute: true,
      bundleDir,
      manifestPath,
      tusStateDir,
      storageUrl: stagingUrl,
      serviceKey: jwtKey,
      fetchImpl: fetchJwt as unknown as typeof fetch,
      baseRetryDelayMs: 0,
    });
    expect(res2.verified).toBe(1);
    expect(jwtCalls.length).toBeGreaterThan(0);
    expect(jwtCalls.every((c) => c.auth === `Bearer ${jwtKey}` && c.apikey === jwtKey)).toBe(true);
  });

  it('30. normalizes quoted/Bearer-prefixed keys and never sends non-JWT opaque keys in Authorization Bearer', async () => {
    const {
      buildSupabaseStorageAuthHeaders,
      classifySupabaseStorageKey,
    } = await import('../src/utils/supabase-storage-auth.js');

    // Quoted sb_secret_ key
    expect(buildSupabaseStorageAuthHeaders('"sb_secret_test_value_123"')).toEqual({
      apikey: 'sb_secret_test_value_123',
    });
    expect(classifySupabaseStorageKey('"sb_secret_test_value_123"')).toBe('sb_secret');

    // Bearer-prefixed opaque key
    expect(buildSupabaseStorageAuthHeaders('Bearer sb_secret_test_value_456')).toEqual({
      apikey: 'sb_secret_test_value_456',
    });

    // Non-JWT opaque key must NEVER be placed in Authorization Bearer (prevents Invalid Compact JWS)
    expect(buildSupabaseStorageAuthHeaders('opaque_non_jwt_value')).toEqual({
      apikey: 'opaque_non_jwt_value',
    });
    expect(classifySupabaseStorageKey('opaque_non_jwt_value')).toBe('opaque');

    // Publishable key is classified distinctly and never placed in Bearer
    expect(classifySupabaseStorageKey('sb_publishable_abc')).toBe('sb_publishable');
    expect(buildSupabaseStorageAuthHeaders('sb_publishable_abc')).toEqual({
      apikey: 'sb_publishable_abc',
    });

    // Legacy 3-segment Compact JWS JWT gets both headers
    const legacyJwt = 'eyJhbGciOiJIUzI1NiJ9.payload_part.sig_part';
    expect(classifySupabaseStorageKey(legacyJwt)).toBe('legacy_jwt');
    expect(buildSupabaseStorageAuthHeaders(`"${legacyJwt}"`)).toEqual({
      Authorization: `Bearer ${legacyJwt}`,
      apikey: legacyJwt,
    });

    // Dual-header mode: sb_secret_ in apikey + validated Staging legacy service_role JWT in Authorization
    const stagingPayload = Buffer.from(
      JSON.stringify({ ref: 'jgtmtlrckujfkcyoheqy', role: 'service_role' })
    ).toString('base64url');
    const stagingJwt = `eyJhbGciOiJIUzI1NiJ9.${stagingPayload}.sig_part`;
    expect(
      buildSupabaseStorageAuthHeaders('sb_secret_staging_value', {
        authorizationJwt: stagingJwt,
        expectedProjectRef: 'jgtmtlrckujfkcyoheqy',
        strict: true,
      })
    ).toEqual({
      apikey: 'sb_secret_staging_value',
      Authorization: `Bearer ${stagingJwt}`,
    });

    // Reject unknown opaque key in strict mode (without authorizationJwt)
    expect(() =>
      buildSupabaseStorageAuthHeaders('opaque_unknown_value', { strict: true })
    ).toThrow(/opaque/i);

    // Reject sb_publishable_ key in strict mode
    expect(() =>
      buildSupabaseStorageAuthHeaders('sb_publishable_bad', { strict: true })
    ).toThrow(/sb_publishable_/);

    // Reject Production JWT even if passed alongside sb_secret_
    const prodPayload = Buffer.from(
      JSON.stringify({ ref: 'ypibmyfxfhsyfdwxprpi', role: 'service_role' })
    ).toString('base64url');
    const prodJwt = `eyJhbGciOiJIUzI1NiJ9.${prodPayload}.sig_part`;
    expect(() =>
      buildSupabaseStorageAuthHeaders('sb_secret_staging_value', {
        authorizationJwt: prodJwt,
        expectedProjectRef: 'jgtmtlrckujfkcyoheqy',
        strict: true,
      })
    ).toThrow(/Production/);

    // Reject anon JWT
    const anonPayload = Buffer.from(
      JSON.stringify({ ref: 'jgtmtlrckujfkcyoheqy', role: 'anon' })
    ).toString('base64url');
    const anonJwt = `eyJhbGciOiJIUzI1NiJ9.${anonPayload}.sig_part`;
    expect(() =>
      buildSupabaseStorageAuthHeaders('sb_secret_staging_value', {
        authorizationJwt: anonJwt,
        expectedProjectRef: 'jgtmtlrckujfkcyoheqy',
        strict: true,
      })
    ).toThrow(/anon/);

    // Reject mismatched project ref JWT
    const otherPayload = Buffer.from(
      JSON.stringify({ ref: 'otherproject12345', role: 'service_role' })
    ).toString('base64url');
    const otherJwt = `eyJhbGciOiJIUzI1NiJ9.${otherPayload}.sig_part`;
    expect(() =>
      buildSupabaseStorageAuthHeaders('sb_secret_staging_value', {
        authorizationJwt: otherJwt,
        expectedProjectRef: 'jgtmtlrckujfkcyoheqy',
        strict: true,
      })
    ).toThrow(/project ref/i);
  });

  it('31. classifies Supabase HTTP 400 with body 403 Invalid Compact JWS as RESOURCE_STORAGE_AUTH_ERROR (never 404)', async () => {
    const { env } = await import('../src/config/env.js');
    const { resourceService } = await import('../src/modules/resources/resource.service.js');

    const prevUrl = env.SUPABASE_STORAGE_URL;
    const prevKey = env.SUPABASE_STORAGE_SERVICE_KEY;
    const prevFallback = env.RESOURCE_LOCAL_FALLBACK;
    const prevFetch = globalThis.fetch;

    env.SUPABASE_STORAGE_URL = 'https://jgtmtlrckujfkcyoheqy.supabase.co';
    env.SUPABASE_STORAGE_SERVICE_KEY = 'sb_secret_mock_invalid';
    env.RESOURCE_LOCAL_FALLBACK = false;
    globalThis.fetch = vi.fn(async () =>
      new Response(
        JSON.stringify({ statusCode: '403', error: 'Unauthorized', message: 'Invalid Compact JWS' }),
        { status: 400, headers: { 'content-type': 'application/json' } }
      )
    ) as unknown as typeof fetch;

    try {
      await expect(
        resourceService.resolveAssetForStream('audio-theory-900060a19-web.mp3', undefined, 'VIEW')
      ).rejects.toMatchObject({
        statusCode: 403,
        code: 'RESOURCE_STORAGE_AUTH_ERROR',
      });
    } finally {
      env.SUPABASE_STORAGE_URL = prevUrl;
      env.SUPABASE_STORAGE_SERVICE_KEY = prevKey;
      env.RESOURCE_LOCAL_FALLBACK = prevFallback;
      globalThis.fetch = prevFetch;
    }
  });
});
