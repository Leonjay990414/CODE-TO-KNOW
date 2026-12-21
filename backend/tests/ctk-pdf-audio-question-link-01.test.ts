import { describe, it, expect, vi, beforeEach, afterAll } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/config/database.js';
import { SESSION_COOKIE_NAME } from '../src/middleware/authenticate.js';
import { CSRF_COOKIE_NAME, CSRF_HEADER_NAME } from '../src/middleware/csrf.js';
import { pdfIntelligenceService } from '../src/modules/resources/pdf-intelligence.service.js';
import { ensureResourceStorageFixtures } from './helpers/resource-storage-fixtures.js';

const resourceFixtures = ensureResourceStorageFixtures();

afterAll(() => {
  resourceFixtures.cleanup();
});

const app = createApp();

function mockSession(roleName: 'STUDENT' | 'TEACHER' | 'PLATFORM_ADMIN', userIdOverride?: string) {
  const userId = userIdOverride || `user-${roleName.toLowerCase()}-pdf-1`;
  vi.spyOn(prisma.session, 'findUnique').mockResolvedValue({
    id: `sess-${userId}`,
    userId,
    tokenHash: 'mock-hash',
    expiresAt: new Date(Date.now() + 3600_000),
    revokedAt: null,
    user: {
      id: userId,
      email: `${roleName.toLowerCase()}@codetoknow.edu`,
      displayName: `測試 ${roleName}`,
      status: 'ACTIVE',
      deletedAt: null,
      emailVerifiedAt: new Date(),
      roles: [{ role: { name: roleName } }],
    },
  } as any);
  vi.spyOn(prisma.session, 'update').mockResolvedValue({ id: `sess-${userId}` } as any);
  return userId;
}

describe('CTK-PDF-AUDIO-01 & CTK-PDF-QUESTION-LINK-01: Streaming, Uploads, RBAC & Bidirectional Links', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(prisma.resourceAccessLog, 'create').mockResolvedValue({ id: 'log-1' } as any);
    vi.spyOn(prisma.auditLog, 'create').mockResolvedValue({ id: 'audit-1' } as any);
    vi.spyOn(prisma.user, 'findUnique').mockResolvedValue({ id: 'user-teacher-pdf-1' } as any);
    vi.spyOn(pdfIntelligenceService as any, 'ensureCuratedPdfResourcesSynced').mockResolvedValue(undefined);
    vi.spyOn(prisma.question, 'findMany').mockResolvedValue([]);
    vi.spyOn(prisma.question, 'findUnique').mockResolvedValue(null);
    vi.spyOn(prisma.questionExplanationRecord, 'findMany').mockResolvedValue([]);
  });

  it('streams curated PDF & theory/practical MP3 tracks with 206 Byte-Range for guests, while keeping starter-zip 401', async () => {
    const rZip = await request(app).get('/api/resources/assets/starter-zip-task-1/content');
    expect(rZip.status).toBe(401);

    const rCat = await request(app).get('/api/resources/catalog');
    expect(rCat.status).toBe(200);
    const pdf173003 = rCat.body.data.officialPdfs.find((p: any) => p.fileName === '173003A17.pdf');
    expect(pdf173003).toBeTruthy();

    const rPdf = await request(app).get(pdf173003.contentUrl);
    expect(rPdf.status).toBe(200);
    expect(rPdf.headers['content-type']).toContain('application/pdf');
    expect(rPdf.headers['accept-ranges']).toBe('bytes');

    const rTheoryAudio = await request(app)
      .get('/api/resources/assets/audio-theory-900060a19-web.mp3/content')
      .set('Range', 'bytes=0-1023');
    expect(rTheoryAudio.status).toBe(206);
    expect(rTheoryAudio.headers['content-type']).toBe('audio/mpeg');
    expect(rTheoryAudio.headers['content-range']).toMatch(/^bytes 0-1023\//);

    const rPracticalAudio = await request(app)
      .get('/api/resources/assets/audio-practical-park-web.mp3/content')
      .set('Range', 'bytes=0-1023');
    expect(rPracticalAudio.status).toBe(206);
    expect(rPracticalAudio.headers['content-type']).toBe('audio/mpeg');
    expect(rPracticalAudio.headers['content-range']).toMatch(/^bytes 0-1023\//);
  });

  it('lists visible PDF resources and supports bidirectional PDF -> Question & Question -> PDF queries', async () => {
    const mockRes = {
      id: 'pdf-res-173003',
      resourceKey: 'pdfs-official-173003a17.pdf',
      title: '專業學科 173003 官方試題',
      domain: 'THEORY',
      certificationCode: '17300',
      subjectCode: '173003',
      taskNumber: null,
      fileName: '173003A17.pdf',
      mimeType: 'application/pdf',
      fileSizeBytes: 500000,
      sha256: 'ABC',
      versionNumber: 1,
      versionTag: 'A17',
      pageCount: 62,
      hasTextLayer: true,
      isScanned: false,
      ocrStatus: 'NOT_NEEDED',
      visibility: 'PUBLIC',
      storageType: 'BUNDLE',
      storageKey: 'pdfs/official/173003A17.pdf',
      ownerUserId: null,
      isActive: true,
      _count: { questionLinks: 1 },
    };

    vi.spyOn(prisma.pdfResource, 'findMany').mockResolvedValue([mockRes as any]);
    vi.spyOn(prisma.pdfResource, 'findUnique').mockResolvedValue(mockRes as any);
    vi.spyOn(prisma.pdfQuestionLink, 'findMany').mockResolvedValue([
      {
        id: 'lnk-1',
        pdfResourceId: 'pdf-res-173003',
        questionId: null,
        questionKey: 'q17300-01-001',
        officialNumber: 1,
        pageNumber: 1,
        x: 0.05,
        y: 0.12,
        width: 0.85,
        height: 0.09,
        coordinateSystem: 'NORMALIZED_TOP_LEFT_V1',
        pdfVersion: 1,
        textExcerpt: '第1題 HTML 文件基本結構',
        linkType: 'QUESTION_REGION',
        matchMethod: 'TEXT_LAYER_AUTO',
        confidence: 0.96,
        verificationStatus: 'VERIFIED',
        sourceLabel: '173003A17.pdf',
        pdfResource: mockRes,
      } as any,
    ]);

    const rList = await request(app).get('/api/pdf-resources');
    expect(rList.status).toBe(200);
    expect(rList.body.data).toHaveLength(1);
    expect(rList.body.data[0].fileName).toBe('173003A17.pdf');

    const rForward = await request(app).get('/api/pdf-resources/pdfs-official-173003a17.pdf/questions');
    expect(rForward.status).toBe(200);
    expect(rForward.body.data.links).toHaveLength(1);
    expect(rForward.body.data.links[0].questionKey).toBe('q17300-01-001');
    expect(rForward.body.data.links[0]).toHaveProperty('question');

    const rReverse = await request(app).get('/api/questions/q17300-01-001/pdf-links');
    expect(rReverse.status).toBe(200);
    expect(rReverse.body.data.links).toHaveLength(1);
    expect(rReverse.body.data.links[0].resourceKey).toBe('pdfs-official-173003a17.pdf');
    expect(rReverse.body.data.links[0].pageNumber).toBe(1);
  });

  it('rejects spoofed non-PDF upload and enforces PRIVATE PDF RBAC / IDOR protection', async () => {
    const ownerId = mockSession('STUDENT', 'student-owner-1');

    const rBad = await request(app)
      .post('/api/pdfs/upload?fileName=evil.pdf&visibility=PRIVATE')
      .set('Cookie', [`${SESSION_COOKIE_NAME}=tok-owner`, `${CSRF_COOKIE_NAME}=csrf-o`])
      .set(CSRF_HEADER_NAME, 'csrf-o')
      .set('Content-Type', 'application/pdf')
      .send(Buffer.from('<html><script>alert(1)</script></html>'));
    expect(rBad.status).toBe(400);

    const minimalEmptyPdf = Buffer.from(
      '%PDF-1.4\n1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 200 200] >> endobj\ntrailer << /Root 1 0 R >>\n%%EOF\n',
      'ascii'
    );

    const createdRes = {
      id: 'priv-pdf-1',
      resourceKey: 'user-pdf-1',
      title: '我的筆記',
      domain: 'USER_UPLOAD',
      fileName: 'my-notes.pdf',
      mimeType: 'application/pdf',
      fileSizeBytes: minimalEmptyPdf.byteLength,
      sha256: 'DEADBEEF',
      versionNumber: 1,
      versionTag: 'v1',
      pageCount: 1,
      hasTextLayer: false,
      isScanned: true,
      ocrStatus: 'NEEDS_OCR_OR_MANUAL',
      visibility: 'PRIVATE',
      storageType: 'UPLOAD_LOCAL',
      storageKey: `${ownerId}/priv-pdf-1.pdf`,
      ownerUserId: ownerId,
      isActive: true,
    };

    const mockTx = {
      pdfResource: { create: vi.fn().mockResolvedValue(createdRes) },
      pdfUploadRecord: {
        create: vi.fn().mockResolvedValue({
          id: 'upload-rec-1',
          userId: ownerId,
          pdfResourceId: 'priv-pdf-1',
          assetKey: 'user-pdf-1',
          originalFileName: 'my-notes.pdf',
          fileSizeBytes: minimalEmptyPdf.byteLength,
          visibility: 'PRIVATE',
          createdAt: new Date(),
        }),
      },
    };
    vi.spyOn(prisma, '$transaction').mockImplementation(async (fn: any) => fn(mockTx));

    const rOk = await request(app)
      .post('/api/pdfs/upload?fileName=my-notes.pdf&title=%E6%88%91%E7%9A%84%E7%AD%86%E8%A8%98&visibility=PRIVATE')
      .set('Cookie', [`${SESSION_COOKIE_NAME}=tok-owner`, `${CSRF_COOKIE_NAME}=csrf-o`])
      .set(CSRF_HEADER_NAME, 'csrf-o')
      .set('Content-Type', 'application/pdf')
      .send(minimalEmptyPdf);
    expect(rOk.status).toBe(201);
    expect(rOk.body.data.resource.isScanned).toBe(true);
    expect(rOk.body.data.resource.ocrStatus).toBe('NEEDS_OCR_OR_MANUAL');

    // Other student attempting to read private PDF gets 403 IDOR block!
    mockSession('STUDENT', 'other-student-999');
    vi.spyOn(prisma.pdfResource, 'findFirst').mockResolvedValue(createdRes as any);
    const rIdor = await request(app)
      .get('/api/pdfs/uploads/priv-pdf-1/content')
      .set('Cookie', [`${SESSION_COOKIE_NAME}=tok-other`]);
    expect(rIdor.status).toBe(403);
  });

  it('forbids STUDENT from mutating question links while allowing TEACHER CRUD, batchConfirm & delete', async () => {
    mockSession('STUDENT', 'student-no-write');
    const rForbidden = await request(app)
      .post('/api/pdf-question-links')
      .set('Cookie', [`${SESSION_COOKIE_NAME}=tok-stu`, `${CSRF_COOKIE_NAME}=csrf-s`])
      .set(CSRF_HEADER_NAME, 'csrf-s')
      .send({
        pdfResourceId: 'pdf-res-1',
        questionKey: 'q17300-01-001',
        pageNumber: 1,
        x: 0.1,
        y: 0.1,
        width: 0.5,
        height: 0.1,
      });
    expect(rForbidden.status).toBe(403);

    const teacherId = mockSession('TEACHER', 'teacher-editor-1');
    const sampleRes = {
      id: 'pdf-res-1',
      resourceKey: 'pdfs-official-173003a17.pdf',
      title: '173003',
      domain: 'THEORY',
      fileName: '173003A17.pdf',
      mimeType: 'application/pdf',
      fileSizeBytes: 500000,
      sha256: 'ABC',
      versionNumber: 1,
      versionTag: 'A17',
      pageCount: 62,
      hasTextLayer: true,
      isScanned: false,
      ocrStatus: 'NOT_NEEDED',
      visibility: 'PUBLIC',
      storageType: 'BUNDLE',
      storageKey: 'pdfs/official/173003A17.pdf',
      ownerUserId: null,
      isActive: true,
    };

    vi.spyOn(prisma.pdfResource, 'findUnique').mockResolvedValue(sampleRes as any);
    vi.spyOn(prisma.question, 'findFirst').mockResolvedValue({ id: 'q-uuid-1' } as any);
    vi.spyOn(prisma.pdfQuestionLink, 'create').mockResolvedValue({
      id: 'lnk-created-1',
      pdfResourceId: 'pdf-res-1',
      questionId: 'q-uuid-1',
      questionKey: 'q17300-01-001',
      officialNumber: 1,
      pageNumber: 2,
      x: 0.1,
      y: 0.2,
      width: 0.6,
      height: 0.12,
      pdfVersion: 1,
      verificationStatus: 'VERIFIED',
      createdById: teacherId,
    } as any);

    const rCreate = await request(app)
      .post('/api/pdf-question-links')
      .set('Cookie', [`${SESSION_COOKIE_NAME}=tok-tea`, `${CSRF_COOKIE_NAME}=csrf-t`])
      .set(CSRF_HEADER_NAME, 'csrf-t')
      .send({
        pdfResourceId: 'pdf-res-1',
        questionKey: 'q17300-01-001',
        pageNumber: 2,
        x: 0.1,
        y: 0.2,
        width: 0.6,
        height: 0.12,
      });
    expect(rCreate.status).toBe(201);
    expect(rCreate.body.data.pageNumber).toBe(2);

    vi.spyOn(prisma.pdfQuestionLink, 'findUnique').mockResolvedValue({
      id: 'lnk-created-1',
      pdfResourceId: 'pdf-res-1',
      questionKey: 'q17300-01-001',
      pdfResource: sampleRes,
    } as any);
    vi.spyOn(prisma.pdfQuestionLink, 'update').mockResolvedValue({
      id: 'lnk-created-1',
      x: 0.15,
      y: 0.25,
      width: 0.6,
      height: 0.12,
      verificationStatus: 'VERIFIED',
    } as any);

    const rPatch = await request(app)
      .patch('/api/pdf-question-links/lnk-created-1')
      .set('Cookie', [`${SESSION_COOKIE_NAME}=tok-tea`, `${CSRF_COOKIE_NAME}=csrf-t`])
      .set(CSRF_HEADER_NAME, 'csrf-t')
      .send({ x: 0.15, y: 0.25 });
    expect(rPatch.status).toBe(200);
    expect(rPatch.body.data.x).toBe(0.15);

    vi.spyOn(prisma.pdfQuestionLink, 'updateMany').mockResolvedValue({ count: 3 } as any);
    const rBatch = await request(app)
      .post('/api/pdf-resources/pdf-res-1/batch-confirm')
      .set('Cookie', [`${SESSION_COOKIE_NAME}=tok-tea`, `${CSRF_COOKIE_NAME}=csrf-t`])
      .set(CSRF_HEADER_NAME, 'csrf-t')
      .send({ linkIds: ['00000000-0000-4000-8000-000000000001'], action: 'VERIFY' });
    expect(rBatch.status).toBe(200);
    expect(rBatch.body.data.updatedCount).toBe(3);

    vi.spyOn(prisma.pdfQuestionLink, 'delete').mockResolvedValue({ id: 'lnk-created-1' } as any);
    const rDelete = await request(app)
      .delete('/api/pdf-question-links/lnk-created-1')
      .set('Cookie', [`${SESSION_COOKIE_NAME}=tok-tea`, `${CSRF_COOKIE_NAME}=csrf-t`])
      .set(CSRF_HEADER_NAME, 'csrf-t');
    expect(rDelete.status).toBe(200);
    expect(rDelete.body.data.deleted).toBe(true);
  });

  it('persists authenticated PDF bookmarks and reading progress', async () => {
    const uid = mockSession('STUDENT', 'student-bm-1');
    vi.spyOn(prisma.pdfResource, 'findUnique').mockResolvedValue(null);
    vi.spyOn(prisma.pdfBookmark, 'upsert').mockResolvedValue({
      id: 'bm-1',
      userId: uid,
      assetKey: 'pdfs-official-173003a17.pdf',
      pageNumber: 7,
      label: '常錯題型',
    } as any);
    vi.spyOn(prisma.pdfBookmark, 'findMany').mockResolvedValue([
      { id: 'bm-1', assetKey: 'pdfs-official-173003a17.pdf', pageNumber: 7, label: '常錯題型' } as any,
    ]);
    vi.spyOn(prisma.pdfReadingProgress, 'upsert').mockResolvedValue({
      assetKey: 'pdfs-official-173003a17.pdf',
      lastPage: 7,
      totalPages: 62,
      zoomScale: 1.2,
      fitMode: 'FIT_WIDTH',
    } as any);

    const rPutBm = await request(app)
      .put('/api/pdfs/bookmarks')
      .set('Cookie', [`${SESSION_COOKIE_NAME}=tok-bm`, `${CSRF_COOKIE_NAME}=csrf-bm`])
      .set(CSRF_HEADER_NAME, 'csrf-bm')
      .send({ assetKey: 'pdfs-official-173003a17.pdf', pageNumber: 7, label: '常錯題型' });
    expect(rPutBm.status).toBe(200);

    const rListBm = await request(app)
      .get('/api/pdfs/bookmarks')
      .set('Cookie', [`${SESSION_COOKIE_NAME}=tok-bm`]);
    expect(rListBm.status).toBe(200);
    expect(rListBm.body.data[0].pageNumber).toBe(7);

    const rProg = await request(app)
      .put('/api/pdfs/progress')
      .set('Cookie', [`${SESSION_COOKIE_NAME}=tok-bm`, `${CSRF_COOKIE_NAME}=csrf-bm`])
      .set(CSRF_HEADER_NAME, 'csrf-bm')
      .send({
        assetKey: 'pdfs-official-173003a17.pdf',
        lastPage: 7,
        totalPages: 62,
        zoomScale: 1.2,
        fitMode: 'FIT_WIDTH',
      });
    expect(rProg.status).toBe(200);
    expect(rProg.body.data.lastPage).toBe(7);
  });
});
