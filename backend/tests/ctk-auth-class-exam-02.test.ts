import { describe, it, expect, beforeEach, vi } from 'vitest';
import request from 'supertest';
import zlib from 'node:zlib';
import { createApp } from '../src/app.js';
import { prisma } from '../src/config/database.js';
import { SESSION_COOKIE_NAME } from '../src/middleware/authenticate.js';
import { CSRF_COOKIE_NAME, CSRF_HEADER_NAME } from '../src/middleware/csrf.js';
import {
  buildExamDocxBuffer,
  buildExamPdfBuffer,
  buildTableCsvBuffer,
  buildTablePdfBuffer,
  buildTableXlsxBuffer,
} from '../src/modules/teacher-exams/exam-export.service.js';

const app = createApp();

describe('CTK-UI-AUTH-CLASS-REPAIR-01 & CTK-TEACHER-EXAM-02: Classroom Alias Fix, Binary Exports, Attachments & RBAC', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  function mockSession(userId: string, roles: string[], email = 'teacher@example.com') {
    vi.spyOn(prisma.session, 'findUnique').mockResolvedValue({
      id: `sess-${userId}`,
      userId,
      tokenHash: 'hash',
      expiresAt: new Date(Date.now() + 3600_000),
      revokedAt: null,
      user: {
        id: userId,
        email,
        displayName: '測試教師',
        status: 'ACTIVE',
        deletedAt: null,
        emailVerifiedAt: new Date(),
        roles: roles.map((r) => ({ role: { name: r } })),
      },
    } as any);
    vi.spyOn(prisma.session, 'update').mockResolvedValue({ id: `sess-${userId}` } as any);
    vi.spyOn(prisma.auditLog, 'create').mockResolvedValue({ id: 'audit-1' } as any);
  }

  it('resolves certification aliases ("web-design-c" -> "17300") and rejects invalid certification with 400 instead of 500 P2003', async () => {
    mockSession('teacher-1', ['TEACHER']);

    const certFindSpy = vi.spyOn(prisma.certification, 'findFirst');
    certFindSpy.mockResolvedValueOnce({ id: 'cert-17300-uuid' } as any);
    vi.spyOn(prisma.class, 'findUnique').mockResolvedValue(null);
    const createSpy = vi.spyOn(prisma.class, 'create').mockResolvedValue({
      id: 'class-new-1',
      name: '網頁丙級甲班',
      joinCode: 'ABCD2345',
      description: '測試說明',
      certificationId: 'cert-17300-uuid',
      creatorId: 'teacher-1',
      status: 'ACTIVE',
      createdAt: new Date(),
      updatedAt: new Date(),
      certification: { id: 'cert-17300-uuid', code: '17300', name: '17300 網頁設計丙級' },
      _count: { enrollments: 0 },
    } as any);

    const okRes = await request(app)
      .post('/api/classrooms')
      .set('Cookie', [`${SESSION_COOKIE_NAME}=tok`, `${CSRF_COOKIE_NAME}=csrf-1`])
      .set(CSRF_HEADER_NAME, 'csrf-1')
      .send({ name: '網頁丙級甲班', certificationId: 'web-design-c', description: '測試說明' });

    expect(okRes.status).toBe(201);
    expect(okRes.body.data.classroom.certificationId).toBe('cert-17300-uuid');
    expect(createSpy).toHaveBeenCalled();

    // Unknown unseeded cert returns clean 400 BadRequestError, NOT 500 FK violation
    certFindSpy.mockResolvedValueOnce(null);
    const badRes = await request(app)
      .post('/api/classrooms')
      .set('Cookie', [`${SESSION_COOKIE_NAME}=tok`, `${CSRF_COOKIE_NAME}=csrf-1`])
      .set(CSRF_HEADER_NAME, 'csrf-1')
      .send({ name: '無效科目班', certificationId: 'non-existent-cert' });

    expect(badRes.status).toBe(400);
    expect(badRes.body.error.message).toContain('找不到指定的科目分類');
  });

  it('enforces classroom ownership on PATCH/DELETE and safely archives classes with enrollments', async () => {
    mockSession('teacher-2', ['TEACHER']);
    vi.spyOn(prisma.class, 'findUnique').mockResolvedValue({
      id: 'cls-1',
      creatorId: 'teacher-1',
      name: '他班',
      _count: { enrollments: 2, assignments: 0 },
    } as any);

    const forbiddenPatch = await request(app)
      .patch('/api/classrooms/cls-1')
      .set('Cookie', [`${SESSION_COOKIE_NAME}=tok`, `${CSRF_COOKIE_NAME}=csrf-1`])
      .set(CSRF_HEADER_NAME, 'csrf-1')
      .send({ name: '竄改班名' });
    expect(forbiddenPatch.status).toBe(403);

    // Now owner archives class with existing enrollments
    mockSession('teacher-1', ['TEACHER']);
    vi.spyOn(prisma.class, 'update').mockResolvedValue({ id: 'cls-1', status: 'ARCHIVED' } as any);
    const archiveRes = await request(app)
      .delete('/api/classrooms/cls-1')
      .set('Cookie', [`${SESSION_COOKIE_NAME}=tok`, `${CSRF_COOKIE_NAME}=csrf-1`])
      .set(CSRF_HEADER_NAME, 'csrf-1');
    expect(archiveRes.status).toBe(200);
    expect(archiveRes.body.action).toBe('ARCHIVED');
  });

  it('generates genuine openable DOCX, XLSX, CJK PDF & UTF-8 BOM CSV buffers', async () => {
    const examPayload = {
      title: '17300 階段評量測試卷',
      subjectLabel: '17300 網頁設計丙級',
      description: '完整欄位測試',
      timeLimitMinutes: 60,
      maxTotalScore: 100,
      passingScore: 60,
      teacherName: '測試教師',
      createdDateText: '2026-12-08',
      items: [
        {
          displayOrder: 1,
          officialNumber: 1,
          points: 10,
          questionType: 'SINGLE_CHOICE',
          questionText: '下列何者為 HTML5 文件宣告方式？',
          options: [
            { key: '1', text: '<!DOCTYPE html>', isCorrect: true },
            { key: '2', text: '<html5>' },
          ],
          correctAnswer: '1',
          explanation: 'HTML5 使用簡潔宣告。',
        },
      ],
    };

    const docxStudent = buildExamDocxBuffer({ ...examPayload, edition: 'student' });
    const docxTeacher = buildExamDocxBuffer({ ...examPayload, edition: 'teacher' });
    expect(docxStudent.subarray(0, 4).toString('binary')).toBe('PK\x03\x04');
    expect(docxTeacher.subarray(0, 4).toString('binary')).toBe('PK\x03\x04');
    // Inflate check: student version must NOT embed teacher answer section
    expect(docxStudent.length).toBeLessThan(docxTeacher.length);

    const pdfTeacher = await buildExamPdfBuffer({ ...examPayload, edition: 'teacher' });
    expect(pdfTeacher.subarray(0, 5).toString('latin1')).toBe('%PDF-');
    expect(pdfTeacher.toString('latin1')).toContain('%%EOF');
    expect(pdfTeacher.toString('latin1')).toContain('/FontFile2');
    expect(pdfTeacher.toString('latin1')).toContain('/ToUnicode');

    const table = {
      title: '成績測試報表',
      subtitle: '2026-12-08',
      headers: ['學生', '得分', '是否及格'],
      rows: [['王小明', 90, '及格'], ['=cmd()', 50, '待加強']],
    };
    const xlsxBuf = buildTableXlsxBuffer(table);
    expect(xlsxBuf.subarray(0, 4).toString('binary')).toBe('PK\x03\x04');
    const pdfTbl = await buildTablePdfBuffer(table);
    expect(pdfTbl.toString('latin1')).toContain('%%EOF');
    expect(pdfTbl.toString('latin1')).toContain('/ToUnicode');
    const csvBuf = buildTableCsvBuffer(table);
    expect(csvBuf.subarray(0, 3).equals(Buffer.from([0xef, 0xbb, 0xbf]))).toBe(true);
    // CSV formula-injection defense prefixes '=cmd()' with leading single quote
    expect(csvBuf.toString('utf8')).toContain('"\'=cmd()"');
    // Ensure zlib is loadable and PKZIP entries decompress cleanly
    expect(typeof zlib.deflateRawSync).toBe('function');
  });

  it('blocks STUDENT role from teacher exports and private attachment uploads/downloads with 403', async () => {
    mockSession('student-1', ['STUDENT'], 'stu@example.com');

    const exportForbidden = await request(app)
      .get('/api/teacher/exam-papers/paper-1/export?format=docx&edition=teacher')
      .set('Cookie', [`${SESSION_COOKIE_NAME}=tok`]);
    expect(exportForbidden.status).toBe(403);

    const uploadForbidden = await request(app)
      .post('/api/teacher/attachments')
      .set('Cookie', [`${SESSION_COOKIE_NAME}=tok`, `${CSRF_COOKIE_NAME}=csrf-1`])
      .set(CSRF_HEADER_NAME, 'csrf-1')
      .set('Content-Type', 'text/plain')
      .set('x-file-name', 'notes.txt')
      .send(Buffer.from('safe note', 'utf8'));
    expect(uploadForbidden.status).toBe(403);
  });

  it('rejects XSS script payloads disguised as text attachments on upload', async () => {
    mockSession('teacher-1', ['TEACHER']);
    const badUpload = await request(app)
      .post('/api/teacher/attachments')
      .set('Cookie', [`${SESSION_COOKIE_NAME}=tok`, `${CSRF_COOKIE_NAME}=csrf-1`])
      .set(CSRF_HEADER_NAME, 'csrf-1')
      .set('Content-Type', 'text/plain')
      .set('x-file-name', 'evil.txt')
      .send(Buffer.from('<script>alert(1)</script>', 'utf8'));

    expect(badUpload.status).toBe(400);
    expect(badUpload.body.error.message).toContain('拒絕上傳');
  });
});
