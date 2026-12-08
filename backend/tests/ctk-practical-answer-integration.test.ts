import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '../..');
const app = createApp();

function collectFiles(dir: string): string[] {
  const out: string[] = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...collectFiles(full));
    else out.push(full);
  }
  return out;
}

describe('CTK-PRACTICAL-ANSWER-INTEGRATION-01: 5-Group Answer Mirror, Isolation & Route Verification', () => {
  it('verifies all 5 static answer mirrors exist with complete relative assets and zero broken links', () => {
    const expectedCounts: Record<number, number> = {
      1: 11,
      2: 30,
      3: 22,
      4: 16,
      5: 35,
    };

    for (let task = 1; task <= 5; task++) {
      const mirrorDir = path.join(ROOT, 'frontend', 'public', 'practical', `10430${task}`, 'answer');
      expect(fs.existsSync(mirrorDir)).toBe(true);
      expect(fs.existsSync(path.join(mirrorDir, 'index.html'))).toBe(true);

      const relFiles = collectFiles(mirrorDir).map((f) =>
        path.relative(mirrorDir, f).replace(/\\/g, '/')
      );
      expect(relFiles.length).toBe(expectedCounts[task]);

      // Confirm zero forbidden source-only artifacts (.psd, Thumbs.db, .DS_Store) leaked into web mirror
      for (const rel of relFiles) {
        expect(rel.toLowerCase()).not.toMatch(/\.(psd|db)$/);
        expect(path.basename(rel)).not.toBe('.DS_Store');
      }

      // Check every HTML relative href/src/background and CSS url(...) resolves to a real mirrored file
      for (const rel of relFiles.filter((f) => f.toLowerCase().endsWith('.html'))) {
        const html = fs.readFileSync(path.join(mirrorDir, rel), 'utf8');
        const dir = path.dirname(rel).replace(/\\/g, '/');
        const attrs = [...html.matchAll(/(?:href|src|background)\s*=\s*["']([^"'#?]+)["']/gi)].map(
          (m) => m[1]
        );
        const cssUrls = [...html.matchAll(/url\(["']?([^"')]+)["']?\)/gi)].map((m) => m[1]);
        for (const r of [...attrs, ...cssUrls]) {
          if (/^(https?:|mailto:|javascript:|data:)/i.test(r)) continue;
          const resolved = path.posix.normalize(dir === '.' ? r : path.posix.join(dir, r));
          if (resolved === '.' || resolved === './') continue;
          expect(relFiles).toContain(resolved);
        }
      }

      for (const rel of relFiles.filter((f) => f.toLowerCase().endsWith('.css'))) {
        const css = fs.readFileSync(path.join(mirrorDir, rel), 'utf8');
        const dir = path.dirname(rel).replace(/\\/g, '/');
        const cssUrls = [...css.matchAll(/url\(["']?([^"')]+)["']?\)/gi)].map((m) => m[1]);
        for (const r of cssUrls) {
          const resolved = path.posix.normalize(dir === '.' ? r : path.posix.join(dir, r));
          expect(relFiles).toContain(resolved);
        }
      }
    }
  });

  it('serves all 5 answer homepages & sub-pages under strict null-origin CSP sandbox isolation', async () => {
    const sampleSubPages: Record<number, string[]> = {
      1: ['index.html', 'main.html', 'guitar_history.html', 'guitar_event.html', 'guitar_learning.html', 'css/style.css'],
      2: ['index.html', 'results/main.html', 'results/basketball.html', 'results/msgboard.html'],
      3: ['index.html', 'others/main.html', 'park/yangmingshan.html', 'park/sheipa.html', 'images/park0307.gif'],
      4: ['index.html', 'main.html', 'results/purchase.html', 'results/leather1.html', 'results/message.html'],
      5: ['index.html', 'main.html', 'album5/album5.html', 'album5/0510a.gif', 'images/0508.gif'],
    };

    for (let task = 1; task <= 5; task++) {
      const rootRedirect = await request(app).get(`/api/resources/preview/answer/${task}`);
      expect(rootRedirect.status).toBe(302);
      expect(rootRedirect.headers.location).toBe(`/api/resources/preview/answer/${task}/index.html`);

      for (const subPath of sampleSubPages[task]) {
        const res = await request(app).get(`/api/resources/preview/answer/${task}/${subPath}`);
        expect(res.status).toBe(200);
        expect(res.headers['content-security-policy']).toBe(
          'sandbox allow-scripts allow-forms allow-modals allow-popups allow-downloads'
        );
        expect(res.headers['content-security-policy']).not.toContain('allow-same-origin');
        expect(res.headers['cross-origin-resource-policy']).toBe('cross-origin');
        expect(res.headers['x-frame-options']).toBeUndefined();
        expect(res.headers['referrer-policy']).toBe('no-referrer');
        expect(res.headers['x-content-type-options']).toBe('nosniff');
      }
    }
  });

  it('blocks path traversal and forbidden source files (.psd/.db) on answer preview endpoint', async () => {
    const traversal = await request(app).get('/api/resources/preview/answer/5/..%2F..%2Fpackage.json');
    expect([400, 404]).toContain(traversal.status);

    const psdBlocked = await request(app).get('/api/resources/preview/answer/5/images/0508.psd');
    expect(psdBlocked.status).toBe(400);
  });

  it('exposes read-only public-code reference bundles for all 5 groups without opening authenticated code route to guests', async () => {
    const protectedRes = await request(app).get('/api/resources/practicals/1/code');
    expect(protectedRes.status).toBe(401);

    for (let task = 1; task <= 5; task++) {
      const pubRes = await request(app).get(`/api/resources/practicals/${task}/public-code?edition=answer`);
      expect(pubRes.status).toBe(200);
      expect(pubRes.body?.success).toBe(true);
      expect(pubRes.body?.data?.taskNumber).toBe(task);
      const files: Array<{ path: string; isCode: boolean; content: string | null }> = pubRes.body?.data?.files || [];
      const indexFile = files.find((f) => f.path === 'index.html');
      expect(indexFile?.isCode).toBe(true);
      expect(indexFile?.content).toContain('<html');
    }
  });
});
