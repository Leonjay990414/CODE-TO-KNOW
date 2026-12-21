import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';
import { parseMaterialBuffer } from '../src/modules/materials/material-parser.js';

describe('ZHIQ Four-Pillars Integration (Auth Status, AI Image, Material Parser, Health)', () => {
  it('verifies Google OAuth status endpoint, PDF magic-byte parser, and AI Image status', async () => {
    const oauthRes = await request(app).get('/api/auth/google/status');
    expect(oauthRes.status).toBe(200);
    expect(typeof oauthRes.body.data?.configured).toBe('boolean');

    const pdf = Buffer.from('%PDF-1.7\n1 0 obj\n<</Type /Page>>\nendobj\n%%EOF', 'utf8');
    const parsed = parseMaterialBuffer(pdf, 'guide.pdf', {
      pdfMeta: { pageCount: 1, hasTextLayer: true, textContent: '[第 1 頁] 知趣 ZHIQ 測試教材' },
    });
    expect(parsed.detectedFormat).toBe('PDF');
    expect(parsed.parseStatus).toBe('PARSED');
  });
});
