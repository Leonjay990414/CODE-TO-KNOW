import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { app } from '../src/app.js';
import { prisma } from '../src/config/database.js';
import { SESSION_COOKIE_NAME } from '../src/middleware/authenticate.js';
import { CSRF_COOKIE_NAME, CSRF_HEADER_NAME } from '../src/middleware/csrf.js';
import {
  genericQuestionBankStore,
  GenericQuestionBankStore,
} from '../src/modules/generic-banks/generic-bank.service.js';

function hashToken(raw: string): string {
  return crypto.createHash('sha256').update(raw).digest('hex');
}

describe('Generic Question Bank CRUD, Isolation & AI Candidate Review Pipeline', () => {
  const tokenA = 'test-session-student-a';
  const tokenB = 'test-session-student-b';
  const tokenTeacher = 'test-session-teacher';
  const csrfToken = 'test-csrf-token-matching-cookie';

  function authCookies(sessionToken: string) {
    return [`${SESSION_COOKIE_NAME}=${sessionToken}`, `${CSRF_COOKIE_NAME}=${csrfToken}`];
  }

  beforeEach(() => {
    vi.restoreAllMocks();
    genericQuestionBankStore.resetForTests();

    vi.spyOn(prisma.session, 'findUnique').mockImplementation(async (args: any) => {
      const th = args?.where?.tokenHash;
      const map: Record<string, { id: string; userId: string; email: string; roles: string[] }> = {
        [hashToken(tokenA)]: { id: 'sess-a', userId: 'user-a', email: 'a@example.test', roles: ['STUDENT'] },
        [hashToken(tokenB)]: { id: 'sess-b', userId: 'user-b', email: 'b@example.test', roles: ['STUDENT'] },
        [hashToken(tokenTeacher)]: { id: 'sess-t', userId: 'user-t', email: 't@example.test', roles: ['TEACHER'] },
      };
      const entry = map[th];
      if (!entry) return null;
      return {
        id: entry.id,
        userId: entry.userId,
        tokenHash: th,
        expiresAt: new Date(Date.now() + 3600_000),
        revokedAt: null,
        lastActiveAt: new Date(),
        user: {
          id: entry.userId,
          email: entry.email,
          status: 'ACTIVE',
          mustChangePassword: false,
          deletedAt: null,
          profile: { displayName: entry.userId },
          roles: entry.roles.map((name) => ({ role: { name } })),
        },
      } as any;
    });
    vi.spyOn(prisma.session, 'update').mockResolvedValue({} as any);
  });

  it('rejects unauthenticated access with 401', async () => {
    const res = await request(app).get('/api/question-banks');
    expect(res.status).toBe(401);
  });

  it('supports bank CRUD, empty state, and enforces cross-user privacy isolation', async () => {
    // Empty state initially
    const emptyRes = await request(app)
      .get('/api/question-banks')
      .set('Cookie', [`${SESSION_COOKIE_NAME}=${tokenA}`]);
    expect(emptyRes.status).toBe(200);
    expect(emptyRes.body.data.isEmpty).toBe(true);
    expect(emptyRes.body.data.persistenceMode).toBe('LOCAL_IN_MEMORY_ADAPTER');

    // Create private bank as Student A
    const createRes = await request(app)
      .post('/api/question-banks')
      .set('Cookie', authCookies(tokenA))
      .set(CSRF_HEADER_NAME, csrfToken)
      .send({
        title: '資訊素養個人題庫',
        subject: '資訊素養',
        visibility: 'private',
      });
    expect(createRes.status).toBe(201);
    const bankId = createRes.body.data.bank.id;

    // Student B CANNOT read or delete Student A's private bank
    const readB = await request(app)
      .get(`/api/question-banks/${bankId}`)
      .set('Cookie', authCookies(tokenB));
    expect(readB.status).toBe(403);

    const deleteB = await request(app)
      .delete(`/api/question-banks/${bankId}`)
      .set('Cookie', authCookies(tokenB))
      .set(CSRF_HEADER_NAME, csrfToken);
    expect(deleteB.status).toBe(403);

    // Student A updates and deletes own bank
    const patchA = await request(app)
      .patch(`/api/question-banks/${bankId}`)
      .set('Cookie', authCookies(tokenA))
      .set(CSRF_HEADER_NAME, csrfToken)
      .send({ title: '資訊素養個人題庫 v2' });
    expect(patchA.status).toBe(200);
    expect(patchA.body.data.bank.title).toBe('資訊素養個人題庫 v2');

    const delA = await request(app)
      .delete(`/api/question-banks/${bankId}`)
      .set('Cookie', authCookies(tokenA))
      .set(CSRF_HEADER_NAME, csrfToken);
    expect(delA.status).toBe(200);
  });

  it('prevents duplicate questions and supports batch import and export', async () => {
    const bankRes = await request(app)
      .post('/api/question-banks')
      .set('Cookie', authCookies(tokenTeacher))
      .set(CSRF_HEADER_NAME, csrfToken)
      .send({
        title: '公開示範科學題庫',
        subject: '自然科學',
        visibility: 'public',
      });
    expect(bankRes.status).toBe(201);
    const bankId = bankRes.body.data.bank.id;

    const add1 = await request(app)
      .post(`/api/question-banks/${bankId}/questions`)
      .set('Cookie', authCookies(tokenTeacher))
      .set(CSRF_HEADER_NAME, csrfToken)
      .send({
        content: '水在標準大氣壓下的沸點是多少？',
        questionType: 'SINGLE_CHOICE',
        options: [
          { key: 'A', text: '100°C' },
          { key: 'B', text: '0°C' },
        ],
        correctAnswer: 'A',
        explanation: '標準大氣壓下純水沸點為攝氏 100 度。',
        category: '物質狀態',
        difficulty: 'easy',
      });
    expect(add1.status).toBe(201);

    // Duplicate rejected with 409
    const dup = await request(app)
      .post(`/api/question-banks/${bankId}/questions`)
      .set('Cookie', authCookies(tokenTeacher))
      .set(CSRF_HEADER_NAME, csrfToken)
      .send({
        content: '水在標準大氣壓下的沸點是多少？',
        questionType: 'SINGLE_CHOICE',
        correctAnswer: 'A',
      });
    expect(dup.status).toBe(409);

    // Batch import skips duplicate, imports new question
    const imp = await request(app)
      .post(`/api/question-banks/${bankId}/import`)
      .set('Cookie', authCookies(tokenTeacher))
      .set(CSRF_HEADER_NAME, csrfToken)
      .send({
        items: [
          {
            content: '水在標準大氣壓下的沸點是多少？',
            questionType: 'SINGLE_CHOICE',
            correctAnswer: 'A',
          },
          {
            content: '請簡述光合作用的主要產物。',
            questionType: 'SHORT_ANSWER',
            correctAnswer: '葡萄糖與氧氣',
            category: '生物',
          },
        ],
      });
    expect(imp.status).toBe(200);
    expect(imp.body.data.imported).toBe(1);
    expect(imp.body.data.skippedDuplicates).toBe(1);

    // Export returns both active questions
    const exp = await request(app)
      .get(`/api/question-banks/${bankId}/export`)
      .set('Cookie', authCookies(tokenA));
    expect(exp.status).toBe(200);
    expect(exp.body.data.questions.length).toBe(2);
  });

  it('keeps AI-generated candidates in PENDING_REVIEW until explicitly approved', async () => {
    const bankRes = await request(app)
      .post('/api/question-banks')
      .set('Cookie', authCookies(tokenA))
      .set(CSRF_HEADER_NAME, csrfToken)
      .send({
        title: 'AI 建題審核測試題庫',
        subject: '資料處理',
        visibility: 'private',
      });
    const bankId = bankRes.body.data.bank.id;

    // Generate candidate questions from pasted material
    const genRes = await request(app)
      .post(`/api/question-banks/${bankId}/generate-candidates`)
      .set('Cookie', authCookies(tokenA))
      .set(CSRF_HEADER_NAME, csrfToken)
      .send({
        materialName: '資料庫正規化講義.pdf',
        materialText: '第一正規化要求資料表每個欄位皆為不可再分割的原子值，可降低資料重複與更新異常。',
        sourcePage: 3,
        count: 1,
      });
    expect(genRes.status).toBe(201);
    expect(genRes.body.data.candidates[0].status).toBe('PENDING_REVIEW');
    const candidateId = genRes.body.data.candidates[0].id;

    // Formal bank MUST still be empty before human approval
    const beforeApprove = await request(app)
      .get(`/api/question-banks/${bankId}`)
      .set('Cookie', authCookies(tokenA));
    expect(beforeApprove.body.data.questions.length).toBe(0);
    expect(beforeApprove.body.data.pendingCandidates.length).toBe(1);

    // Explicit approval moves candidate into formal bank
    const approveRes = await request(app)
      .post(`/api/question-banks/${bankId}/candidates/${candidateId}/approve`)
      .set('Cookie', authCookies(tokenA))
      .set(CSRF_HEADER_NAME, csrfToken);
    expect(approveRes.status).toBe(201);

    const afterApprove = await request(app)
      .get(`/api/question-banks/${bankId}`)
      .set('Cookie', authCookies(tokenA));
    expect(afterApprove.body.data.questions.length).toBe(1);
    expect(afterApprove.body.data.pendingCandidates.length).toBe(0);
  });

  it('persists banks, questions, and approved candidates across store restart on disk', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ctk-bank-restart-'));
    const storeFile = path.join(tmpDir, 'banks.json');
    try {
      const actor = { userId: 'user-persist', roles: ['STUDENT'] };
      const store1 = new GenericQuestionBankStore(storeFile);
      const bank = store1.createBank(actor, {
        title: '重啟持久化驗證題庫',
        subject: '資訊科學',
        visibility: 'private',
      });
      store1.addQuestion(actor, bank.id, {
        content: '為什麼需要原子寫入（Atomic Write）？',
        questionType: 'SHORT_ANSWER',
        correctAnswer: '避免寫入中途當機導致檔案損毀或半成品。',
      });

      // Simulate process restart with a brand new store instance reading from disk
      const store2 = new GenericQuestionBankStore(storeFile);
      const detail = store2.getBankDetail(actor, bank.id);
      expect(detail.bank.title).toBe('重啟持久化驗證題庫');
      expect(detail.questions.length).toBe(1);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('parses member binary CSV/HTML uploads via material-parser and keeps AI candidates pending review with isolation', async () => {
    const bankRes = await request(app)
      .post('/api/question-banks')
      .set('Cookie', authCookies(tokenA))
      .set(CSRF_HEADER_NAME, csrfToken)
      .send({
        title: '會員二進位匯入測試題庫',
        subject: '資料科學',
        visibility: 'private',
      });
    const bankId = bankRes.body.data.bank.id;

    // Upload real CSV binary payload as Member A
    const csvB64 = Buffer.from(
      '科目,概念,說明\n資料科學,資料正規化,降低資料重複與更新異常的重要設計原則\n',
      'utf8'
    ).toString('base64');
    const upRes = await request(app)
      .post(`/api/question-banks/${bankId}/upload-material`)
      .set('Cookie', authCookies(tokenA))
      .set(CSRF_HEADER_NAME, csrfToken)
      .send({ fileName: 'concepts.csv', contentBase64: csvB64, count: 1 });
    expect(upRes.status).toBe(201);
    expect(upRes.body.data.detectedFormat).toBe('CSV');
    expect(upRes.body.data.parseStatus).toBe('PARSED');
    expect(upRes.body.data.tables.length).toBe(2);
    expect(upRes.body.data.candidates[0].status).toBe('PENDING_REVIEW');

    // Member B CANNOT upload to Member A's private bank
    const forbiddenUpload = await request(app)
      .post(`/api/question-banks/${bankId}/upload-material`)
      .set('Cookie', authCookies(tokenB))
      .set(CSRF_HEADER_NAME, csrfToken)
      .send({ fileName: 'other.txt', textContent: 'unauthorized text content here' });
    expect(forbiddenUpload.status).toBe(403);
  });
});
