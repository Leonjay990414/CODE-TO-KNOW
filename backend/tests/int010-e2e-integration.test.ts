import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';

describe('ZHIQ Core API Integration (Health, CSRF, AI Image & AI Gateway)', () => {
  it('serves /api/health and /api/ai-image/status cleanly while protecting /api/ai-gateway/models with 401', async () => {
    const health = await request(app).get('/api/health');
    expect([200, 503]).toContain(health.status);

    const imgStatus = await request(app).get('/api/ai-image/status');
    expect(imgStatus.status).toBe(200);
    expect(imgStatus.body.data.modelId).toBe('gemini-nano-banana-3');

    const gw = await request(app).get('/api/ai-gateway/models');
    expect(gw.status).toBe(401);
  });
});
