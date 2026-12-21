import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { app } from '../src/app.js';
import { CSRF_COOKIE_NAME, CSRF_HEADER_NAME } from '../src/middleware/csrf.js';
import { anonymousWorkspaceStore } from '../src/modules/anonymous-workspace/anonymous-workspace.routes.js';

describe('Anonymous Ephemeral Workspace (Upload, Security, AI Analysis & TTL Cleanup)', () => {
  const csrf = 'anon-test-csrf-token';
  const cookies = [`${CSRF_COOKIE_NAME}=${csrf}`];

  it('creates an ephemeral session, accepts safe text, runs AI analysis with fallback notice, and clears data', async () => {
    const createRes = await request(app)
      .post('/api/anonymous-workspace/sessions')
      .set('Cookie', cookies)
      .set(CSRF_HEADER_NAME, csrf);
    expect(createRes.status).toBe(201);
    expect(createRes.body.data.persistence).toBe('EPHEMERAL_MEMORY_ONLY');
    const sessionId = createRes.body.data.sessionId;

    // Upload safe text material
    const matRes = await request(app)
      .post(`/api/anonymous-workspace/sessions/${sessionId}/materials`)
      .set('Cookie', cookies)
      .set(CSRF_HEADER_NAME, csrf)
      .send({
        fileName: 'biology-notes.md',
        textContent: '光合作用是植物利用光能將二氧化碳與水轉換成葡萄糖與氧氣的過程。',
      });
    expect(matRes.status).toBe(201);
    expect(matRes.body.data.material.parseStatus).toBe('PARSED');
    expect(matRes.body.data.material.detectedFormat).toBe('MD');
    const materialId = matRes.body.data.material.id;

    // Run AI analysis (returns honest fallback notice when GEMINI_API_KEY is absent)
    const aiRes = await request(app)
      .post(`/api/anonymous-workspace/sessions/${sessionId}/analyze`)
      .set('Cookie', cookies)
      .set(CSRF_HEADER_NAME, csrf)
      .send({ materialId });
    expect(aiRes.status).toBe(201);
    expect(aiRes.body.data.persistence).toBe('EPHEMERAL_MEMORY_ONLY');
    expect(aiRes.body.data.candidate.materialId).toBe(materialId);

    // Clear session explicitly
    const delRes = await request(app)
      .delete(`/api/anonymous-workspace/sessions/${sessionId}`)
      .set('Cookie', cookies)
      .set(CSRF_HEADER_NAME, csrf);
    expect(delRes.status).toBe(200);
    expect(delRes.body.data.deleted).toBe(true);

    // Confirm data is completely gone
    const afterRes = await request(app).get(`/api/anonymous-workspace/sessions/${sessionId}`);
    expect(afterRes.status).toBe(404);
  });

  it('blocks executable uploads and path traversal attempts', async () => {
    const createRes = await request(app)
      .post('/api/anonymous-workspace/sessions')
      .set('Cookie', cookies)
      .set(CSRF_HEADER_NAME, csrf);
    const sessionId = createRes.body.data.sessionId;

    const exeRes = await request(app)
      .post(`/api/anonymous-workspace/sessions/${sessionId}/materials`)
      .set('Cookie', cookies)
      .set(CSRF_HEADER_NAME, csrf)
      .send({ fileName: 'malware.exe', textContent: '' });
    expect(exeRes.status).toBe(400);

    const traversalRes = await request(app)
      .post(`/api/anonymous-workspace/sessions/${sessionId}/materials`)
      .set('Cookie', cookies)
      .set(CSRF_HEADER_NAME, csrf)
      .send({ fileName: '../../secret.txt', textContent: 'nope' });
    expect(traversalRes.status).toBe(400);

    await request(app)
      .delete(`/api/anonymous-workspace/sessions/${sessionId}`)
      .set('Cookie', cookies)
      .set(CSRF_HEADER_NAME, csrf);
  });

  it('retains unsupported binary file metadata with honest REQUIRES_PARSER_OR_OCR status and sweeps expired TTL sessions', async () => {
    const createRes = await request(app)
      .post('/api/anonymous-workspace/sessions')
      .set('Cookie', cookies)
      .set(CSRF_HEADER_NAME, csrf);
    const sessionId = createRes.body.data.sessionId;

    const binRes = await request(app)
      .post(`/api/anonymous-workspace/sessions/${sessionId}/materials`)
      .set('Cookie', cookies)
      .set(CSRF_HEADER_NAME, csrf)
      .send({
        fileName: 'lecture.pdf',
        mimeType: 'application/pdf',
        contentBase64: Buffer.from('%PDF-1.7\n%test\n', 'utf8').toString('base64'),
      });
    expect(binRes.status).toBe(201);
    expect(binRes.body.data.material.detectedFormat).toBe('PDF');
    expect(binRes.body.data.material.parseStatus).toBe('REQUIRES_PARSER_OR_OCR');

    // Spoofed executable renamed to .pdf must be rejected by magic bytes
    const spoofed = await request(app)
      .post(`/api/anonymous-workspace/sessions/${sessionId}/materials`)
      .set('Cookie', cookies)
      .set(CSRF_HEADER_NAME, csrf)
      .send({
        fileName: 'fake.pdf',
        contentBase64: Buffer.from([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00]).toString('base64'),
      });
    expect(spoofed.status).toBe(400);
    expect(spoofed.body.error.code).toBe('REJECTED_UNSAFE');

    // Simulate TTL expiry without relying on beforeunload
    anonymousWorkspaceStore.forceExpireForTests(sessionId);
    const expiredRes = await request(app).get(`/api/anonymous-workspace/sessions/${sessionId}`);
    expect(expiredRes.status).toBe(404);
  });

  it('isolates anonymous sessions, rejects invalid IDs, and enforces 10 MB upload limit', async () => {
    const s1 = (
      await request(app)
        .post('/api/anonymous-workspace/sessions')
        .set('Cookie', cookies)
        .set(CSRF_HEADER_NAME, csrf)
    ).body.data.sessionId;
    const s2 = (
      await request(app)
        .post('/api/anonymous-workspace/sessions')
        .set('Cookie', cookies)
        .set(CSRF_HEADER_NAME, csrf)
    ).body.data.sessionId;

    await request(app)
      .post(`/api/anonymous-workspace/sessions/${s1}/materials`)
      .set('Cookie', cookies)
      .set(CSRF_HEADER_NAME, csrf)
      .send({ fileName: 'private-note.txt', textContent: 'session-1-secret-note' });

    const s2View = await request(app).get(`/api/anonymous-workspace/sessions/${s2}`);
    expect(s2View.status).toBe(200);
    expect(s2View.body.data.materials.length).toBe(0);

    const invalid = await request(app).get('/api/anonymous-workspace/sessions/non-existent-id-123');
    expect(invalid.status).toBe(404);

    const tooLarge = await request(app)
      .post(`/api/anonymous-workspace/sessions/${s1}/materials`)
      .set('Cookie', cookies)
      .set(CSRF_HEADER_NAME, csrf)
      .send({ fileName: 'huge.pdf', sizeBytes: 11 * 1024 * 1024 });
    expect(tooLarge.status).toBe(400);
    expect(tooLarge.body.error.code).toBe('FILE_TOO_LARGE');

    await request(app).delete(`/api/anonymous-workspace/sessions/${s1}`).set('Cookie', cookies).set(CSRF_HEADER_NAME, csrf);
    await request(app).delete(`/api/anonymous-workspace/sessions/${s2}`).set('Cookie', cookies).set(CSRF_HEADER_NAME, csrf);
  });
});
