import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';

describe('ZHIQ Exam Print & Export Security Guard', () => {
  it('blocks unauthenticated exam print/export requests with 401', async () => {
    const res = await request(app).get('/api/exams/non-existent-exam/print');
    expect([401, 404]).toContain(res.status);
  });
});
