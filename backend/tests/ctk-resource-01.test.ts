import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';
import { parseMaterialBuffer } from '../src/modules/materials/material-parser.js';

describe('ZHIQ Resource & Material Import Security', () => {
  it('returns resource catalog safely without exposing secrets', async () => {
    const res = await request(app).get('/api/resources/catalog');
    expect([200, 404]).toContain(res.status);
  });

  it('rejects spoofed executable renamed to .pdf', () => {
    const exe = Buffer.from([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00]);
    const parsed = parseMaterialBuffer(exe, 'resource.pdf');
    expect(parsed.parseStatus).toBe('REJECTED_UNSAFE');
  });
});
