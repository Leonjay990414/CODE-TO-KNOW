import crypto from 'node:crypto';
import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { app } from '../src/app.js';
import { prisma } from '../src/config/database.js';
import { CSRF_COOKIE_NAME, CSRF_HEADER_NAME } from '../src/middleware/csrf.js';
import { SESSION_COOKIE_NAME } from '../src/middleware/authenticate.js';
import {
  aiImageStudioService,
  NanoBanana3ProviderAdapter,
} from '../src/modules/ai-image/ai-image.provider.js';
import { hashToken } from '../src/utils/tokens.js';

const mockedSessions = new Map<string, any>();

function mockAuthUser(opts: { userId: string; email: string; roles: string[] }) {
  const rawToken = `tok-${opts.userId}-${crypto.randomUUID()}`;
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + 60 * 60 * 1000);

  mockedSessions.set(tokenHash, {
    id: `sess-${opts.userId}`,
    userId: opts.userId,
    tokenHash,
    expiresAt,
    revokedAt: null,
    user: {
      id: opts.userId,
      email: opts.email,
      displayName: opts.email,
      status: 'ACTIVE',
      deletedAt: null,
      emailVerified: true,
      mustChangePassword: false,
      roles: opts.roles.map((roleName) => ({ role: { name: roleName } })),
    },
  });

  vi.spyOn(prisma.session, 'findUnique').mockImplementation(async (args: any) => {
    return mockedSessions.get(args?.where?.tokenHash) ?? null;
  });

  return rawToken;
}

describe('ZHIQ AI Image Studio & Nano Banana 3 Provider Adapter', () => {
  const csrf = 'ai-image-csrf';

  afterEach(() => {
    mockedSessions.clear();
    vi.restoreAllMocks();
    aiImageStudioService.setProviderForTests(new NanoBanana3ProviderAdapter());
  });

  it('reports honest unconfigured/disabled status and fails closed without fake images', async () => {
    const statusRes = await request(app).get('/api/ai-image/status');
    expect(statusRes.status).toBe(200);
    expect(statusRes.body.data.modelId).toBe('gemini-nano-banana-3');
    expect(['DISABLED', 'NOT_CONFIGURED']).toContain(statusRes.body.data.status);
    expect(statusRes.body.data.configured).toBe(false);

    const token = mockAuthUser({ userId: 'u-stu-1', email: 's1@test.local', roles: ['STUDENT'] });
    const genRes = await request(app)
      .post('/api/ai-image/generate')
      .set('Cookie', [`${SESSION_COOKIE_NAME}=${token}`, `${CSRF_COOKIE_NAME}=${csrf}`])
      .set(CSRF_HEADER_NAME, csrf)
      .send({
        taskType: 'TEXT_TO_IMAGE',
        prompt: 'ZHIQ learning mascot studying math',
        aspectRatio: '16:9',
      });

    expect(genRes.status).toBe(503);
    expect(genRes.body.success).toBe(false);
    expect(genRes.body.data?.artwork).toBeUndefined();
  });

  it('supports Nano Banana 3 global endpoint generation, transparency, IDOR isolation, and Admin RBAC', async () => {
    let capturedEndpoint = '';
    const mockAdapter = new NanoBanana3ProviderAdapter({
      getConfig: () => ({
        enabled: true,
        apiKey: 'mock-test-key-never-leaked',
        maxOutputSize: '2K',
        timeoutMs: 15000,
      }),
      transport: async ({ endpoint }) => {
        capturedEndpoint = endpoint;
        return {
          ok: true,
          status: 200,
          data: {
            candidates: [
              {
                content: {
                  parts: [
                    {
                      inlineData: {
                        mimeType: 'image/png',
                        data: Buffer.from('mock-png-bytes').toString('base64'),
                      },
                    },
                  ],
                },
              },
            ],
            usageMetadata: { promptTokenCount: 18, candidatesTokenCount: 120 },
          },
        };
      },
    });
    aiImageStudioService.setProviderForTests(mockAdapter);

    // 1. User A generates transparent PNG artwork
    const tokenA = mockAuthUser({ userId: 'u-a', email: 'a@test.local', roles: ['STUDENT'] });
    const genRes = await request(app)
      .post('/api/ai-image/generate')
      .set('Cookie', [`${SESSION_COOKIE_NAME}=${tokenA}`, `${CSRF_COOKIE_NAME}=${csrf}`])
      .set(CSRF_HEADER_NAME, csrf)
      .send({
        taskType: 'TEXT_TO_IMAGE',
        title: '向量幾何圖解',
        prompt: 'Clean geometry diagram with warm ivory palette',
        aspectRatio: '1:1',
        resolution: '2K',
        transparency: true,
        brandStyleId: 'zhiq-editorial-warmth',
      });

    expect(genRes.status).toBe(201);
    expect(capturedEndpoint).toContain('/locations/global/models/gemini-nano-banana-3:generateContent');
    expect(genRes.body.data.result.transparencyApplied).toBe(true);
    const artworkId = genRes.body.data.artwork.id;

    // 2. Resolution above maxOutputSize (4K > 2K) is rejected cleanly
    const overRes = await request(app)
      .post('/api/ai-image/generate')
      .set('Cookie', [`${SESSION_COOKIE_NAME}=${tokenA}`, `${CSRF_COOKIE_NAME}=${csrf}`])
      .set(CSRF_HEADER_NAME, csrf)
      .send({
        taskType: 'UPSCALE',
        prompt: 'Upscale to 4K',
        resolution: '4K',
      });
    expect(overRes.status).toBe(502);
    expect(overRes.body.error.code).toBe('RESOLUTION_LIMIT_EXCEEDED');

    // 3. User B cannot delete User A's artwork (IDOR 403)
    const tokenB = mockAuthUser({ userId: 'u-b', email: 'b@test.local', roles: ['STUDENT'] });
    const delOther = await request(app)
      .delete(`/api/ai-image/artworks/${artworkId}`)
      .set('Cookie', [`${SESSION_COOKIE_NAME}=${tokenB}`, `${CSRF_COOKIE_NAME}=${csrf}`])
      .set(CSRF_HEADER_NAME, csrf);
    expect(delOther.status).toBe(403);

    // 4. Admin status RBAC: 401 unauth, 403 student, 200 admin without leaking apiKey
    const unauthAdmin = await request(app).get('/api/ai-image/admin/status');
    expect(unauthAdmin.status).toBe(401);

    const studentAdmin = await request(app)
      .get('/api/ai-image/admin/status')
      .set('Cookie', [`${SESSION_COOKIE_NAME}=${tokenB}`]);
    expect(studentAdmin.status).toBe(403);

    const tokenAdmin = mockAuthUser({ userId: 'u-adm', email: 'adm@test.local', roles: ['ADMIN'] });
    const adminRes = await request(app)
      .get('/api/ai-image/admin/status')
      .set('Cookie', [`${SESSION_COOKIE_NAME}=${tokenAdmin}`]);
    expect(adminRes.status).toBe(200);
    expect(adminRes.body.data.status).toBe('READY');
    expect(JSON.stringify(adminRes.body)).not.toContain('mock-test-key-never-leaked');
  });
});
