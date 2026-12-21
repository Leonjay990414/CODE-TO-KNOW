import crypto from 'node:crypto';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { app } from '../src/app.js';
import { prisma } from '../src/config/database.js';
import { SESSION_COOKIE_NAME } from '../src/middleware/authenticate.js';
import { CSRF_COOKIE_NAME, CSRF_HEADER_NAME } from '../src/middleware/csrf.js';
import { parseMaterialBuffer } from '../src/modules/materials/material-parser.js';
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

describe('Phase 13: Office Deep Parsing (DOCX/PPTX/XLSX) & Member Logout/Re-Login Material Persistence', () => {
  const session1 = 'member-a-session-1';
  const session2 = 'member-a-session-2-relogin';
  const sessionB = 'member-b-session';
  const csrf = 'phase13-csrf-token';

  beforeEach(() => {
    vi.restoreAllMocks();
    genericQuestionBankStore.resetForTests();

    vi.spyOn(prisma.session, 'findUnique').mockImplementation(async (args: any) => {
      const th = args?.where?.tokenHash;
      const map: Record<string, { id: string; userId: string; email: string }> = {
        [hashToken(session1)]: { id: 's1', userId: 'member-a', email: 'a@example.test' },
        [hashToken(session2)]: { id: 's2', userId: 'member-a', email: 'a@example.test' },
        [hashToken(sessionB)]: { id: 'sb', userId: 'member-b', email: 'b@example.test' },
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
          email: hit.email,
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

  it('extracts DOCX paragraphs and tables cleanly', () => {
    const docx = buildStoredZip([
      {
        name: 'word/document.xml',
        content:
          '<w:document><w:body>' +
          '<w:p><w:r><w:t>第一章 網路安全基礎</w:t></w:r></w:p>' +
          '<w:tbl><w:tr><w:tc><w:p><w:r><w:t>協定</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>用途</w:t></w:r></w:p></w:tc></w:tr>' +
          '<w:tr><w:tc><w:p><w:r><w:t>HTTPS</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>加密傳輸</w:t></w:r></w:p></w:tc></w:tr></w:tbl>' +
          '</w:body></w:document>',
      },
    ]);

    const res = parseMaterialBuffer(docx, 'security.docx');
    expect(res.detectedFormat).toBe('DOCX');
    expect(res.parseStatus).toBe('PARSED');
    expect(res.extractedText).toContain('第一章 網路安全基礎');
    expect(res.tables.length).toBe(2);
    expect(res.tables[1]).toEqual(['HTTPS', '加密傳輸']);
  });

  it('extracts multi-slide PPTX text in slide order', () => {
    const pptx = buildStoredZip([
      { name: 'ppt/slides/slide2.xml', content: '<p:sld><a:t>第二頁：加密演算法</a:t></p:sld>' },
      { name: 'ppt/slides/slide1.xml', content: '<p:sld><a:t>第一頁：課程簡介</a:t></p:sld>' },
    ]);

    const res = parseMaterialBuffer(pptx, 'deck.pptx');
    expect(res.detectedFormat).toBe('PPTX');
    expect(res.parseStatus).toBe('PARSED');
    expect(res.segments[0]?.location).toBe('ppt/slides/slide1.xml');
    expect(res.segments[1]?.location).toBe('ppt/slides/slide2.xml');
  });

  it('extracts multi-sheet XLSX shared strings and cell tables', () => {
    const xlsx = buildStoredZip([
      {
        name: 'xl/sharedStrings.xml',
        content: '<sst><si><t>科目</t></si><si><t>分數</t></si><si><t>資訊科技</t></si></sst>',
      },
      {
        name: 'xl/worksheets/sheet1.xml',
        content:
          '<worksheet><sheetData>' +
          '<row><c t="s"><v>0</v></c><c t="s"><v>1</v></c></row>' +
          '<row><c t="s"><v>2</v></c><c><v>95</v></c></row>' +
          '</sheetData></worksheet>',
      },
    ]);

    const res = parseMaterialBuffer(xlsx, 'grades.xlsx');
    expect(res.detectedFormat).toBe('XLSX');
    expect(res.parseStatus).toBe('PARSED');
    expect(res.tables[0]).toEqual(['科目', '分數']);
    expect(res.tables[1]).toEqual(['資訊科技', '95']);
  });

  it('persists member uploaded DOCX & materials across logout/re-login while isolating Member B', async () => {
    const bankRes = await request(app)
      .post('/api/question-banks')
      .set('Cookie', [`${SESSION_COOKIE_NAME}=${session1}`, `${CSRF_COOKIE_NAME}=${csrf}`])
      .set(CSRF_HEADER_NAME, csrf)
      .send({ title: '會員跨登入教材題庫', subject: '資安' });
    const bankId = bankRes.body.data.bank.id;

    const docx = buildStoredZip([
      {
        name: 'word/document.xml',
        content: '<w:document><w:body><w:p><w:r><w:t>多因素驗證能有效降低帳號遭盜用風險。</w:t></w:r></w:p></w:body></w:document>',
      },
    ]);

    const upRes = await request(app)
      .post(`/api/question-banks/${bankId}/upload-material`)
      .set('Cookie', [`${SESSION_COOKIE_NAME}=${session1}`, `${CSRF_COOKIE_NAME}=${csrf}`])
      .set(CSRF_HEADER_NAME, csrf)
      .send({ fileName: 'mfa.docx', contentBase64: docx.toString('base64'), count: 1 });
    expect(upRes.status).toBe(201);
    expect(upRes.body.data.detectedFormat).toBe('DOCX');
    expect(upRes.body.data.parseStatus).toBe('PARSED');

    // Member A re-logs in with a NEW session (simulating logout + re-login)
    const reloginView = await request(app)
      .get(`/api/question-banks/${bankId}`)
      .set('Cookie', [`${SESSION_COOKIE_NAME}=${session2}`]);
    expect(reloginView.status).toBe(200);
    expect(reloginView.body.data.materials.length).toBe(1);
    expect(reloginView.body.data.materials[0].fileName).toBe('mfa.docx');
    expect(reloginView.body.data.pendingCandidates.length).toBe(1);

    // Member B CANNOT read Member A's bank or saved materials
    const memberBView = await request(app)
      .get(`/api/question-banks/${bankId}`)
      .set('Cookie', [`${SESSION_COOKIE_NAME}=${sessionB}`]);
    expect(memberBView.status).toBe(403);
  });

  it('infers sourcePage from PDF page markers and attaches honest providerCategory & qualityReport', async () => {
    const bankRes = await request(app)
      .post('/api/question-banks')
      .set('Cookie', [`${SESSION_COOKIE_NAME}=${session1}`, `${CSRF_COOKIE_NAME}=${csrf}`])
      .set(CSRF_HEADER_NAME, csrf)
      .send({ title: 'PDF 頁碼與品質稽核測試', subject: '系統安全' });
    const bankId = bankRes.body.data.bank.id;

    const upRes = await request(app)
      .post(`/api/question-banks/${bankId}/upload-material`)
      .set('Cookie', [`${SESSION_COOKIE_NAME}=${session1}`, `${CSRF_COOKIE_NAME}=${csrf}`])
      .set(CSRF_HEADER_NAME, csrf)
      .send({
        fileName: 'lecture.pdf',
        contentBase64: Buffer.from('%PDF-1.7\n1 0 obj\n<</Type /Page>>\nendobj\n2 0 obj\n<</Type /Page>>\nendobj\n%%EOF', 'utf8').toString('base64'),
        pdfMeta: {
          pageCount: 2,
          hasTextLayer: true,
          textContent: '[第 2 頁] 最小權限原則要求系統元件僅取得完成任務所需的最低權限。',
        },
        count: 1,
      });
    expect(upRes.status).toBe(201);
    const cand = upRes.body.data.candidates[0];
    expect(cand.sourcePage).toBe(2);
    expect(cand.providerCategory).toBe('LOCAL_RAG_FALLBACK');
    expect(cand.qualityReport.hasSourceCitation).toBe(true);
    expect(cand.qualityReport.needsManualVerification).toBe(true);
  });
});
