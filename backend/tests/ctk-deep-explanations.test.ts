import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';

describe('ZHIQ Deep Explanations & RBAC Governance', () => {
  it('blocks unauthenticated requests to admin explanation governance and personalized wrong-question diagnosis', async () => {
    const adminRes = await request(app).get('/api/admin/question-explanations?limit=5');
    expect(adminRes.status).toBe(401);

    const wrongRes = await request(app).post('/api/wrong-questions/non-existent/ai-diagnosis').send({});
    expect([401, 403, 404]).toContain(wrongRes.status);
  });
});
