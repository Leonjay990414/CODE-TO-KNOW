import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect, vi, beforeEach, afterAll } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/config/database.js';
import { SESSION_COOKIE_NAME } from '../src/middleware/authenticate.js';
import { CSRF_COOKIE_NAME, CSRF_HEADER_NAME } from '../src/middleware/csrf.js';
import { runResourceSeedPipeline } from '../prisma/seed-resources.js';
import { ensureResourceStorageFixtures } from './helpers/resource-storage-fixtures.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '../..');
const resourceFixtures = ensureResourceStorageFixtures();

afterAll(() => {
  resourceFixtures.cleanup();
});

const app = createApp();

function mockAuthenticatedSession(roleName: 'STUDENT' | 'TEACHER' | 'PLATFORM_ADMIN') {
  const userId = `user-${roleName.toLowerCase()}-res-1`;
  vi.spyOn(prisma.session, 'findUnique').mockResolvedValue({
    id: `sess-${userId}`,
    userId,
    tokenHash: 'mock-hash',
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    revokedAt: null,
    user: {
      id: userId,
      email: `${roleName.toLowerCase()}@example.com`,
      displayName: `測試${roleName}`,
      status: 'ACTIVE',
      deletedAt: null,
      emailVerifiedAt: new Date(),
      roles: [{ role: { name: roleName } }],
    },
  } as any);
  return userId;
}

describe('CTK-RESOURCE-01: Full Resource Integration, Security, Audio/PDF & Common Bank Verification', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(prisma.resourceAccessLog, 'create').mockResolvedValue({ id: 'log-1' } as any);
  });

  it('verifies generated resource manifest accuracy, zero 3D fabrication, and non-duplication of 17300 vs 519 common questions', () => {
    const manifestPath = path.join(ROOT, 'backend', 'data', 'ctk-resource-manifest.json');
    const commonBankPath = path.join(ROOT, 'frontend', 'src', 'data', 'commonTheoryQuestionBank.json');
    const officialBankPath = path.join(ROOT, 'frontend', 'src', 'data', 'officialTheoryQuestionBank.json');

    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    const commonBank = JSON.parse(fs.readFileSync(commonBankPath, 'utf8'));
    const officialBank = JSON.parse(fs.readFileSync(officialBankPath, 'utf8'));

    expect(manifest.directoryDiscovery.b13AliasPresent).toBe(false);
    expect(manifest.directoryDiscovery.b13ExactDirPresent).toBe(true);
    expect(manifest.directoryDiscovery.b13ArchiveFileCount).toBe(95);
    expect(manifest.directoryDiscovery.b13ArchiveVsDiskDiffCount).toBe(0);
    expect(manifest.directoryDiscovery.threeDFolderFound).toBe(false);
    expect(manifest.taskGroups).toHaveLength(5);
    expect(manifest.taskGroups.map((g: any) => g.groupLabel)).toEqual([
      '題組一',
      '題組二',
      '題組三',
      '題組四',
      '題組五',
    ]);
    expect(manifest.files.length).toBeGreaterThanOrEqual(240);

    // Non-duplication check between 605 professional 17300 Qs and 519 common Qs
    expect(officialBank.questions).toHaveLength(605);
    expect(commonBank.questions).toHaveLength(519);

    const officialIds = new Set(officialBank.questions.map((q: any) => q.id));
    for (const cq of commonBank.questions) {
      expect(officialIds.has(cq.id)).toBe(false);
      expect(['A', 'B', 'C', 'D']).toContain(cq.correctAnswer);
      expect(cq.pdfPage).toBeGreaterThanOrEqual(1);
    }
  });

  it('verifies transcoded published web MP3 files have valid MPEG/ID3 headers while preserving originals untouched', () => {
    const expectedAudio = [
      'audio/theory/900060A19-web.mp3',
      'audio/theory/900070A18-web.mp3',
      'audio/theory/900080A15-web.mp3',
      'audio/theory/900090A12-web.mp3',
      'audio/practical/park-web.mp3',
      'audio/practical/0401-web.mp3',
      'audio/practical/0501-web.mp3',
    ];
    for (const rel of expectedAudio) {
      const p = path.join(ROOT, 'tmp', 'ctk-storage-bundle', rel);
      expect(fs.existsSync(p)).toBe(true);
      const fd = fs.openSync(p, 'r');
      const hdr = Buffer.alloc(4);
      fs.readSync(fd, hdr, 0, 4, 0);
      fs.closeSync(fd);
      const isId3OrMpeg =
        hdr.subarray(0, 3).toString('ascii') === 'ID3' ||
        (hdr[0] === 0xff && (hdr[1] & 0xe0) === 0xe0);
      expect(isId3OrMpeg).toBe(true);
    }

    // Confirm original 900060A19.mp3 RIFF header and park.mp3 ftyp header were NEVER modified
    // Raw source audio is intentionally excluded from Git (.gitignore). When it is
    // available in a developer's local workspace, verify its original container
    // header; CI validates the generated published fixture above without requiring
    // proprietary source media to be committed.
    const originalTheoryPath = path.join(ROOT, '900060A19.mp3');
    if (fs.existsSync(originalTheoryPath)) {
      const origTheoryFd = fs.openSync(originalTheoryPath, 'r');
      const origHdr = Buffer.alloc(12);
      fs.readSync(origTheoryFd, origHdr, 0, 12, 0);
      fs.closeSync(origTheoryFd);
      expect(origHdr.subarray(0, 4).toString('ascii')).toBe('RIFF');
    }
  });

  it('returns public sanitized catalog with zero host OS absolute paths', async () => {
    vi.spyOn(prisma.resourceAudioPairing, 'findMany').mockResolvedValue([]);
    const res = await request(app).get('/api/resources/catalog');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.taskGroups).toHaveLength(5);
    expect(res.body.data.handouts.length).toBeGreaterThanOrEqual(10);
    expect(res.body.data.officialPdfs.some((p: any) => p.fileName === '173003B12.pdf')).toBe(true);
    const jsonDump = JSON.stringify(res.body);
    expect(jsonDump).not.toMatch(/C:\\Users\\/i);
  });

  it('requires authentication for protected code inspection, PDF/Audio/Zip streams, and forbids STUDENT from pairing review', async () => {
    const rCode = await request(app).get('/api/resources/practicals/1/code');
    expect(rCode.status).toBe(401);

    const rAsset = await request(app).get('/api/resources/assets/starter-zip-task-1/content');
    expect(rAsset.status).toBe(401);

    // Student authenticated can fetch code & download assets, but CANNOT PATCH pairings
    mockAuthenticatedSession('STUDENT');
    const rStudentCode = await request(app)
      .get('/api/resources/practicals/3/code?edition=teaching')
      .set('Cookie', [`${SESSION_COOKIE_NAME}=valid-student-token`]);
    expect(rStudentCode.status).toBe(200);
    expect(rStudentCode.body.data.edition).toBe('teaching');
    expect(rStudentCode.body.data.files.some((f: any) => f.path === 'park/sheipa.html' && f.isOverriddenInTeaching)).toBe(true);

    const rStudentPatch = await request(app)
      .patch('/api/resources/pairings/P-01')
      .set('Cookie', [`${SESSION_COOKIE_NAME}=valid-student-token`, `${CSRF_COOKIE_NAME}=csrf-1`])
      .set(CSRF_HEADER_NAME, 'csrf-1')
      .send({ status: 'CONFIRMED', reviewNote: 'Unauthorized student attempt' });
    expect(rStudentPatch.status).toBe(403);
  });

  it('streams PDF & MP3 Range requests cleanly for authenticated students and blocks path traversal', async () => {
    mockAuthenticatedSession('STUDENT');

    const rPdf = await request(app)
      .get('/api/resources/assets/pdfs-handouts-task-1-part-1.pdf/content')
      .set('Cookie', [`${SESSION_COOKIE_NAME}=valid-student-token`]);
    expect(rPdf.status).toBe(200);
    expect(rPdf.headers['content-type']).toContain('application/pdf');
    expect(rPdf.headers['x-content-type-options']).toBe('nosniff');

    const rAudioRange = await request(app)
      .get('/api/resources/assets/audio-theory-900060a19-web.mp3/content')
      .set('Cookie', [`${SESSION_COOKIE_NAME}=valid-student-token`])
      .set('Range', 'bytes=0-1023');
    expect(rAudioRange.status).toBe(206);
    expect(rAudioRange.headers['content-type']).toBe('audio/mpeg');
    expect(rAudioRange.headers['content-range']).toMatch(/^bytes 0-1023\//);

    // Preview routes MUST enforce CSP sandbox WITHOUT allow-same-origin and reject traversal/psd
    const rPreview = await request(app).get('/api/resources/preview/teaching/3/park/sheipa.html');
    expect(rPreview.status).toBe(200);
    expect(rPreview.headers['content-security-policy']).toContain('sandbox allow-scripts allow-forms allow-modals allow-popups');
    expect(rPreview.headers['content-security-policy']).not.toContain('allow-same-origin');
    expect(rPreview.text).not.toContain('[345]');
    expect(rPreview.text).toContain('font-style: italic');

    const rOrigPreview = await request(app).get('/api/resources/preview/original/3/park/sheipa.html');
    expect(rOrigPreview.status).toBe(200);
    expect(rOrigPreview.text).toContain('[345]');

    // Verify mislabeled park.mp3 in original/set3/others/park.mp3 gets accurate audio/mp4 MIME
    const rOrigM4a = await request(app).get('/api/resources/preview/original/3/others/park.mp3');
    expect(rOrigM4a.status).toBe(200);
    expect(rOrigM4a.headers['content-type']).toBe('audio/mp4');

    const rTrav = await request(app).get('/api/resources/preview/original/1/..%2f..%2fpackage.json');
    expect(rTrav.status).toBe(400);

    const rPsd = await request(app).get('/api/resources/preview/original/1/images/0101.psd');
    expect(rPsd.status).toBe(400);
  });

  it('allows TEACHER to review pairing via CSRF + updates audit logs & verifies Migration/RLS/Storage SQL', async () => {
    mockAuthenticatedSession('TEACHER');
    const mockTx = {
      resourceAudioPairing: {
        upsert: vi.fn().mockResolvedValue({ id: 'pair-db-1', pairingKey: 'P-02', status: 'CONFIRMED' }),
      },
      auditLog: { create: vi.fn().mockResolvedValue({ id: 'audit-1' }) },
      resourceAccessLog: { create: vi.fn().mockResolvedValue({ id: 'access-1' }) },
    };
    vi.spyOn(prisma, '$transaction').mockImplementation(async (fn: any) => fn(mockTx));

    const rPatch = await request(app)
      .patch('/api/resources/pairings/P-02')
      .set('Cookie', [`${SESSION_COOKIE_NAME}=valid-teacher-token`, `${CSRF_COOKIE_NAME}=csrf-t1`])
      .set(CSRF_HEADER_NAME, 'csrf-t1')
      .send({ status: 'CONFIRMED', reviewNote: '抽聽第1至第20題與 A19 PDF 吻合' });

    expect(rPatch.status).toBe(200);
    expect(mockTx.auditLog.create).toHaveBeenCalledTimes(1);
    expect(mockTx.resourceAccessLog.create).toHaveBeenCalledTimes(1);

    // Dry-run seed check
    const seedRes = await runResourceSeedPipeline({ dryRun: true });
    expect(seedRes.isDryRun).toBe(true);
    expect(seedRes.commonQuestionCount).toBe(519);
    expect(seedRes.assetCount).toBeGreaterThanOrEqual(240);

    // Verify Migration #6 & Storage SQL + Staging RLS SQL
    const migSql = fs.readFileSync(
      path.join(ROOT, 'backend', 'prisma', 'migrations', '20261206000000_add_ctk_resource_01_learning_resources', 'migration.sql'),
      'utf8'
    );
    expect(migSql).toContain('LearningResourceAsset');
    expect(migSql).toContain('ResourceAccessLog');

    const storageSql = fs.readFileSync(
      path.join(ROOT, 'scripts', 'database', 'supabase_staging_resource_storage_bucket.sql'),
      'utf8'
    );
    expect(storageSql).toContain("'learning-resources'");
    expect(storageSql).toContain('false');
    expect(storageSql).not.toContain('FOR SELECT TO anon');

    const rlsSql = fs.readFileSync(
      path.join(ROOT, 'scripts', 'database', 'supabase_staging_least_privilege_rls.sql'),
      'utf8'
    );
    expect(rlsSql).toContain("'ResourceAccessLog'");
  });

  it('serves MP3 HTTP 200/206 Range, Attachment Download, CORP cross-origin, 404 missing asset, and proxies remote Storage signed URLs cleanly', async () => {
    const rFull = await request(app).get('/api/resources/assets/audio-theory-900060a19-web.mp3/content');
    expect(rFull.status).toBe(200);
    expect(rFull.headers['content-type']).toBe('audio/mpeg');
    expect(rFull.headers['accept-ranges']).toBe('bytes');
    expect(rFull.headers['cross-origin-resource-policy']).toBe('cross-origin');
    expect(rFull.headers['access-control-expose-headers']).toContain('Content-Disposition');

    const rDownload = await request(app).get('/api/resources/assets/audio-theory-900060a19-web.mp3/content?download=1');
    expect(rDownload.status).toBe(200);
    expect(rDownload.headers['content-type']).toBe('audio/mpeg');
    expect(rDownload.headers['content-disposition']).toBe("attachment; filename*=UTF-8''900060A19-web.mp3");
    expect(rDownload.headers['cross-origin-resource-policy']).toBe('cross-origin');

    const rInvalidRange = await request(app)
      .get('/api/resources/assets/audio-theory-900060a19-web.mp3/content')
      .set('Range', 'bytes=invalid-syntax');
    expect(rInvalidRange.status).toBe(416);

    const rMissing = await request(app).get('/api/resources/assets/non-existent-track.mp3/content');
    expect(rMissing.status).toBe(404);
    expect(rMissing.body.error.code).toBe('RESOURCE_ASSET_NOT_FOUND');

    // Verify remote Supabase Signed URL proxy streaming (avoids 302 cross-origin CORS failure & forces download header)
    const { resourceService } = await import('../src/modules/resources/resource.service.js');
    vi.spyOn(resourceService, 'resolveAssetForStream').mockResolvedValueOnce({
      asset: {
        assetKey: 'audio-theory-900060a19-web.mp3',
        category: 'THEORY_AUDIO',
        title: '90006',
        description: '90006',
        taskNumber: null,
        subjectCode: '90006',
        fileName: '900060A19-web.mp3',
        mimeType: 'audio/mpeg',
        fileSizeBytes: 16,
        sha256: '00',
        storageKey: 'audio/theory/900060A19-web.mp3',
        originalRelPath: '900060A19.mp3',
        mimeMismatchDetected: false,
        contentUrl: '/api/resources/assets/audio-theory-900060a19-web.mp3/content',
        downloadUrl: '/api/resources/assets/audio-theory-900060a19-web.mp3/content?download=1',
      },
      localAbsPath: null,
      signedUrl: 'https://jgtmtlrckujfkcyoheqy.supabase.co/storage/v1/object/sign/learning-resources/audio/theory/900060A19-web.mp3?token=demo',
    });

    const originalFetch = globalThis.fetch;
    const mockBytes = new Uint8Array([0x49, 0x44, 0x33, 0x03, 0x00, 0x00, 0x00, 0x00]);
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(mockBytes, {
        status: 206,
        headers: {
          'content-type': 'audio/mpeg',
          'content-range': 'bytes 0-7/16',
          'content-length': '8',
          'accept-ranges': 'bytes',
        },
      })
    );

    try {
      const rProxy = await request(app)
        .get('/api/resources/assets/audio-theory-900060a19-web.mp3/content?download=1')
        .set('Range', 'bytes=0-7');
      expect(rProxy.status).toBe(206);
      expect(rProxy.headers['content-type']).toBe('audio/mpeg');
      expect(rProxy.headers['content-range']).toBe('bytes 0-7/16');
      expect(rProxy.headers['cross-origin-resource-policy']).toBe('cross-origin');
      expect(rProxy.headers['content-disposition']).toBe("attachment; filename*=UTF-8''900060A19-web.mp3");
      expect(fetchSpy).toHaveBeenCalledWith(
        expect.stringContaining('https://jgtmtlrckujfkcyoheqy.supabase.co/storage/v1/object/sign/'),
        expect.objectContaining({ headers: { Range: 'bytes=0-7' } })
      );
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});
