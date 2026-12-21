import crypto from 'node:crypto';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { app } from '../src/app.js';
import { prisma } from '../src/config/database.js';
import { SESSION_COOKIE_NAME } from '../src/middleware/authenticate.js';
import { CSRF_COOKIE_NAME, CSRF_HEADER_NAME } from '../src/middleware/csrf.js';
import { genericQuestionBankStore } from '../src/modules/generic-banks/generic-bank.service.js';

function buildStoredZip(files: Array<{ name: string; content: string }>): Buffer {
  const localParts: Buffer[] = [];
  const cdParts: Buffer[] = [];
  let offset = 0;

  for (const f of files) {
    const nameBuf = Buffer.from(f.name, 'utf8');
    const dataBuf = Buffer.from(f.content, 'utf8');
    const lh = Buffer.alloc(30);
    lh.writeUInt32LE(0x04034b50, 0);
    lh.writeUInt16LE(20, 4);
    lh.writeUInt32LE(dataBuf.length, 18);
    lh.writeUInt32LE(dataBuf.length, 22);
    lh.writeUInt16LE(nameBuf.length, 26);
    localParts.push(lh, nameBuf, dataBuf);

    const cd = Buffer.alloc(46);
    cd.writeUInt32LE(0x02014b50, 0);
    cd.writeUInt16LE(20, 4);
    cd.writeUInt16LE(20, 6);
    cd.writeUInt32LE(dataBuf.length, 20);
    cd.writeUInt32LE(dataBuf.length, 24);
    cd.writeUInt16LE(nameBuf.length, 28);
    cd.writeUInt32LE(offset, 42);
    cdParts.push(cd, nameBuf);
    offset += lh.length + nameBuf.length + dataBuf.length;
  }

  const cdBuf = Buffer.concat(cdParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(files.length, 8);
  eocd.writeUInt16LE(files.length, 10);
  eocd.writeUInt32LE(cdBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  return Buffer.concat([...localParts, cdBuf, eocd]);
}

function hashToken(raw: string): string {
  return crypto.createHash('sha256').update(raw).digest('hex');
}

describe('Phase 15 Full-Chain Audit: DOCX -> Parser -> AI Analysis Engine -> PENDING_REVIEW -> Approve -> Re-Query & Isolation', () => {
  const tokenA = 'p15-member-a';
  const tokenB = 'p15-member-b';
  const csrf = 'p15-csrf-token';

  beforeEach(() => {
    vi.restoreAllMocks();
    delete process.env.USE_POSTGRES_BANK_REPO;
    genericQuestionBankStore.resetForTests();

    vi.spyOn(prisma.session, 'findUnique').mockImplementation(async (args: any) => {
      const th = args?.where?.tokenHash;
      const map: Record<string, { id: string; userId: string }> = {
        [hashToken(tokenA)]: { id: 'p15-sa', userId: 'user-a' },
        [hashToken(tokenB)]: { id: 'p15-sb', userId: 'user-b' },
      };
      const hit = map[th];
      if (!hit) return null;
      return {
        id: hit.id,
        userId: hit.userId,
        tokenHash: th,
        expiresAt: new Date(Date.now() + 3600_000),
        revokedAt: null,
        lastActiveAt: new Date(),
        user: {
          id: hit.userId,
          email: `${hit.userId}@example.test`,
          status: 'ACTIVE',
          mustChangePassword: false,
          deletedAt: null,
          profile: { displayName: hit.userId },
          roles: [{ role: { name: 'STUDENT' } }],
        },
      } as any;
    });
    vi.spyOn(prisma.session, 'update').mockResolvedValue({} as any);
  });

  it('executes DOCX upload -> parser tables -> AI Analysis Engine -> PENDING_REVIEW -> Approve -> Re-Query + 403 Isolation', async () => {
    const bankRes = await request(app)
      .post('/api/question-banks')
      .set('Cookie', [`${SESSION_COOKIE_NAME}=${tokenA}`, `${CSRF_COOKIE_NAME}=${csrf}`])
      .set(CSRF_HEADER_NAME, csrf)
      .send({ title: 'Phase 15 全鏈路測試', subject: '資訊安全' });
    expect(bankRes.status).toBe(201);
    const bankId = bankRes.body.data.bank.id;

    const docx = buildStoredZip([
      {
        name: 'word/document.xml',
        content:
          '<w:document><w:body>' +
          '<w:p><w:r><w:t>[第 5 頁] 對稱式加密使用同一把金鑰進行加解密，適合大量資料傳輸。</w:t></w:r></w:p>' +
          '<w:tbl><w:tr><w:tc><w:p><w:r><w:t>演算法</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>金鑰數</w:t></w:r></w:p></w:tc></w:tr>' +
          '<w:tr><w:tc><w:p><w:r><w:t>AES</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>1</w:t></w:r></w:p></w:tc></w:tr></w:tbl>' +
          '</w:body></w:document>',
      },
    ]);

    const uploadRes = await request(app)
      .post(`/api/question-banks/${bankId}/upload-material`)
      .set('Cookie', [`${SESSION_COOKIE_NAME}=${tokenA}`, `${CSRF_COOKIE_NAME}=${csrf}`])
      .set(CSRF_HEADER_NAME, csrf)
      .send({ fileName: 'crypto-handout.docx', contentBase64: docx.toString('base64'), count: 1 });

    expect(uploadRes.status).toBe(201);
    expect(uploadRes.body.data.detectedFormat).toBe('DOCX');
    expect(uploadRes.body.data.tables.length).toBe(2);
    const cand = uploadRes.body.data.candidates[0];
    expect(cand.status).toBe('PENDING_REVIEW');
    expect(cand.sourcePage).toBe(5);
    expect(cand.sourceSegment).toContain('對稱式加密');
    expect(cand.providerCategory).toBe('LOCAL_RAG_FALLBACK');
    expect(cand.category).toBe('資訊安全');

    // Approve candidate -> formally enters bank
    const approveRes = await request(app)
      .post(`/api/question-banks/${bankId}/candidates/${cand.id}/approve`)
      .set('Cookie', [`${SESSION_COOKIE_NAME}=${tokenA}`, `${CSRF_COOKIE_NAME}=${csrf}`])
      .set(CSRF_HEADER_NAME, csrf);
    expect(approveRes.status).toBe(201);

    // Re-query bank as Member A -> formal question & parsed DOCX material present
    const requeryA = await request(app)
      .get(`/api/question-banks/${bankId}`)
      .set('Cookie', [`${SESSION_COOKIE_NAME}=${tokenA}`]);
    expect(requeryA.status).toBe(200);
    expect(requeryA.body.data.questions.length).toBe(1);
    expect(requeryA.body.data.materials[0].tables.length).toBe(2);

    // Member B CANNOT access Member A's private bank
    const requeryB = await request(app)
      .get(`/api/question-banks/${bankId}`)
      .set('Cookie', [`${SESSION_COOKIE_NAME}=${tokenB}`]);
    expect(requeryB.status).toBe(403);
  });

  it('refuses silent LocalFile fallback when USE_POSTGRES_BANK_REPO=true without DB readiness', async () => {
    process.env.USE_POSTGRES_BANK_REPO = 'true';
    const res = await request(app)
      .get('/api/question-banks')
      .set('Cookie', [`${SESSION_COOKIE_NAME}=${tokenA}`]);
    expect(res.status).toBe(503);
  });
});
