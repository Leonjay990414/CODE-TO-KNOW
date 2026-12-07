import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';

async function obtainCsrfHeaders() {
  const res = await request(app).get('/api/auth/csrf-token');
  const csrfToken = res.body?.data?.csrfToken as string;
  const setCookie = res.headers['set-cookie'];
  const cookieHeader = Array.isArray(setCookie)
    ? setCookie.map((c) => c.split(';')[0]).join('; ')
    : String(setCookie || '').split(';')[0];
  return { csrfToken, cookieHeader };
}

describe('CTK-HTML-ADMIN-EMAIL-02: Isolated HTML Preview & Sandbox Security (A5 Full Suite)', () => {
  it('1. serves simple index.html with strict null-origin CSP sandbox (no allow-same-origin)', async () => {
    const { csrfToken, cookieHeader } = await obtainCsrfHeaders();
    const res = await request(app)
      .post('/api/resources/sandbox-preview')
      .set('Cookie', cookieHeader)
      .set('x-csrf-token', csrfToken)
      .send({
        entryFile: 'index.html',
        files: [
          {
            path: 'index.html',
            encoding: 'utf8',
            content: '<!DOCTYPE html><html><head><title>Simple</title></head><body><h1>Hello HTML</h1></body></html>',
          },
        ],
      });

    expect(res.status).toBe(201);
    expect(res.body.data.entryPath).toBe('index.html');

    const getRes = await request(app).get(res.body.data.entryUrl);
    expect(getRes.status).toBe(200);
    expect(getRes.headers['content-type']).toContain('text/html');
    expect(getRes.headers['content-security-policy']).toBe(
      'sandbox allow-scripts allow-forms allow-modals allow-popups'
    );
    expect(getRes.headers['content-security-policy']).not.toContain('allow-same-origin');
    expect(getRes.text).toContain('<h1>Hello HTML</h1>');
  });

  it('2. recognizes index.htm as entry HTML and renders it as text/html webpage', async () => {
    const { csrfToken, cookieHeader } = await obtainCsrfHeaders();
    const res = await request(app)
      .post('/api/resources/sandbox-preview')
      .set('Cookie', cookieHeader)
      .set('x-csrf-token', csrfToken)
      .send({
        files: [
          {
            path: 'index.htm',
            encoding: 'utf8',
            content: '<!DOCTYPE html><html><head><title>HTM Entry</title></head><body><h2>HTM Rendered</h2></body></html>',
          },
        ],
      });

    expect(res.status).toBe(201);
    expect(res.body.data.entryPath).toBe('index.htm');

    const redir = await request(app).get(`/api/resources/sandbox-preview/${res.body.data.previewId}`);
    expect(redir.status).toBe(302);
    expect(redir.headers.location).toContain('/index.htm');

    const htmRes = await request(app).get(res.body.data.entryUrl);
    expect(htmRes.status).toBe(200);
    expect(htmRes.headers['content-type']).toContain('text/html');
    expect(htmRes.text).toContain('<h2>HTM Rendered</h2>');
  });

  it('3–6. preserves multi-folder relative paths for external CSS, JS, and multiple images', async () => {
    const { csrfToken, cookieHeader } = await obtainCsrfHeaders();
    const tinyPngBase64 =
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
    const res = await request(app)
      .post('/api/resources/sandbox-preview')
      .set('Cookie', cookieHeader)
      .set('x-csrf-token', csrfToken)
      .send({
        files: [
          {
            path: 'pages/home.htm',
            encoding: 'utf8',
            content:
              '<!DOCTYPE html><html><head><link rel="stylesheet" href="../assets/css/main.css"></head><body><img src="../assets/images/logo.png"><img src="../assets/images/icon.svg"><script src="../assets/js/app.js"></script></body></html>',
          },
          {
            path: 'assets/css/main.css',
            encoding: 'utf8',
            content: 'body { background: #F5F2EA; color: #26343D; }',
          },
          {
            path: 'assets/js/app.js',
            encoding: 'utf8',
            content: 'window.__CTK_LOADED__ = true;',
          },
          {
            path: 'assets/images/logo.png',
            encoding: 'base64',
            content: tinyPngBase64,
          },
          {
            path: 'assets/images/icon.svg',
            encoding: 'utf8',
            content: '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"></svg>',
          },
        ],
      });

    expect(res.status).toBe(201);
    const id = res.body.data.previewId as string;

    const cssRes = await request(app).get(`/api/resources/sandbox-preview/${id}/assets/css/main.css`);
    expect(cssRes.status).toBe(200);
    expect(cssRes.headers['content-type']).toContain('text/css');

    const jsRes = await request(app).get(`/api/resources/sandbox-preview/${id}/assets/js/app.js`);
    expect(jsRes.status).toBe(200);
    expect(jsRes.headers['content-type']).toContain('javascript');

    const pngRes = await request(app).get(`/api/resources/sandbox-preview/${id}/assets/images/logo.png`);
    expect(pngRes.status).toBe(200);
    expect(pngRes.headers['content-type']).toBe('image/png');

    const svgRes = await request(app).get(`/api/resources/sandbox-preview/${id}/assets/images/icon.svg`);
    expect(svgRes.status).toBe(200);
    expect(svgRes.headers['content-type']).toContain('image/svg+xml');
  });

  it('7–10. enforces CSRF, blocks path traversal, and serves untrusted HTML under null-origin CSP isolation', async () => {
    // Without CSRF fails closed
    const noCsrf = await request(app)
      .post('/api/resources/sandbox-preview')
      .send({ files: [{ path: 'index.html', content: '<h1>hi</h1>', encoding: 'utf8' }] });
    expect(noCsrf.status).toBe(403);

    const { csrfToken, cookieHeader } = await obtainCsrfHeaders();
    const badPathRes = await request(app)
      .post('/api/resources/sandbox-preview')
      .set('Cookie', cookieHeader)
      .set('x-csrf-token', csrfToken)
      .send({
        files: [{ path: '../../etc/passwd', content: 'x', encoding: 'utf8' }],
      });
    expect(badPathRes.status).toBe(400);

    // Long + RWD + interactive form + untrusted cookie-probe HTML remains strictly sandboxed
    const longBody = Array.from({ length: 120 }, (_, i) => `<section><p>Section ${i + 1}</p></section>`).join('');
    const untrustedRes = await request(app)
      .post('/api/resources/sandbox-preview')
      .set('Cookie', cookieHeader)
      .set('x-csrf-token', csrfToken)
      .send({
        files: [
          {
            path: 'index.htm',
            encoding: 'utf8',
            content: `<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body>${longBody}<form id="f"><input name="q"><button type="submit">Go</button></form><script>try{window.localStorage.setItem('x','1')}catch(e){window.__blocked=e.name}</script></body></html>`,
          },
        ],
      });
    expect(untrustedRes.status).toBe(201);

    const untrustedGet = await request(app).get(untrustedRes.body.data.entryUrl);
    expect(untrustedGet.status).toBe(200);
    expect(untrustedGet.headers['content-security-policy']).toBe(
      'sandbox allow-scripts allow-forms allow-modals allow-popups'
    );
    expect(untrustedGet.headers['content-security-policy']).not.toContain('allow-same-origin');
    expect(untrustedGet.headers['x-content-type-options']).toBe('nosniff');
    expect(untrustedGet.headers['referrer-policy']).toBe('no-referrer');

    const previewEntry = await request(app).get('/api/resources/preview/answer/1');
    expect(previewEntry.status).toBe(302);
    expect(previewEntry.headers.location).toContain('/api/resources/preview/answer/1/index.html');
  });
});
