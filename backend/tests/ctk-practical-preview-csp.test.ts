import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';

const app = createApp();

describe('CTK-FULLSITE-MOTION-PRACTICAL-REPAIR-01: Practical T1–T5 Preview & CSP Sandbox', () => {
  const cases = [
    { task: 1, files: ['index.html', 'guitar_history.html', 'guitar_event.html', 'guitar_learning.html'] },
    { task: 2, files: ['index.html', 'results/main.html', 'results/baseball.html', 'results/health.html', 'results/msgboard.html'] },
    { task: 3, files: ['index.html', 'park/yangmingshan.html', 'park/sheipa.html', 'others/main.html', 'others/park.mp3'] },
    { task: 4, files: ['index.html', 'main.html', 'results/purchase.html', 'results/leather1.html', 'results/message.html'] },
    { task: 5, files: ['index.html', 'main.html', 'album5/album5.html', 'jquery-2.1.4.min.js', 'music/0501.mp3'] },
  ];

  it('streams all T1–T5 answer and teaching entry/subpages with strict null-origin CSP allowing downloads', async () => {
    for (const edition of ['answer', 'teaching'] as const) {
      for (const tc of cases) {
        for (const rel of tc.files) {
          const res = await request(app).get(`/api/resources/preview/${edition}/${tc.task}/${rel}`);
          expect(res.status, `GET preview/${edition}/${tc.task}/${rel}`).toBe(200);
          const csp = String(res.headers['content-security-policy'] || '');
          expect(csp).toContain('sandbox');
          expect(csp).toContain('allow-scripts');
          expect(csp).toContain('allow-downloads');
          expect(csp).not.toContain('allow-same-origin');
          expect(csp).not.toContain('allow-top-navigation');
          expect(res.headers['cross-origin-resource-policy']).toBe('cross-origin');
          expect(res.headers['x-content-type-options']).toBe('nosniff');
          if (rel.endsWith('.html') || rel.endsWith('.htm')) {
            expect(res.text).toContain('data-ctk-preview-scroll="1"');
          }
        }
      }
    }
  });

  it('serves public code bundles for all 5 practical tasks without auth errors', async () => {
    for (let task = 1; task <= 5; task++) {
      const res = await request(app).get(`/api/resources/practicals/${task}/public-code?edition=answer`);
      expect(res.status, `public-code task ${task}`).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.fileCount).toBeGreaterThan(0);
      expect(res.body.data.files.some((f: any) => f.path === 'index.html' && typeof f.content === 'string')).toBe(true);
    }
  });

  it('rejects path traversal attempts on practical preview endpoint', async () => {
    const res = await request(app).get('/api/resources/preview/answer/1/..%2F..%2Fpackage.json');
    expect([400, 403, 404]).toContain(res.status);
  });
});
