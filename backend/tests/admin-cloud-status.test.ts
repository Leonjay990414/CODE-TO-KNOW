import crypto from 'node:crypto';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { app } from '../src/app.js';
import { prisma } from '../src/config/database.js';
import { env } from '../src/config/env.js';
import { SESSION_COOKIE_NAME } from '../src/middleware/authenticate.js';

function hashToken(raw: string): string {
  return crypto.createHash('sha256').update(raw).digest('hex');
}

describe('GET /api/admin/cloud-status RBAC & zero-secret contract', () => {
  const rawToken = 'test-cloud-status-session-token-not-real';
  const hashedToken = hashToken(rawToken);

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  function mockSession(roles: string[]) {
    vi.spyOn(prisma.session, 'findUnique').mockImplementation(async (args: any) => {
      if (args?.where?.tokenHash !== hashedToken) return null;
      return {
        id: 'sess-cloud-status',
        userId: 'user-cloud-status',
        tokenHash: hashedToken,
        expiresAt: new Date(Date.now() + 3600_000),
        revokedAt: null,
        lastActiveAt: new Date(),
        user: {
          id: 'user-cloud-status',
          email: 'rbac.test@example.test',
          status: 'ACTIVE',
          mustChangePassword: false,
          deletedAt: null,
          profile: { displayName: 'RBAC Tester' },
          roles: roles.map((name) => ({ role: { name } })),
        },
      } as any;
    });
    vi.spyOn(prisma.session, 'update').mockResolvedValue({} as any);
  }

  it('rejects unauthenticated requests with 401 UNAUTHENTICATED', async () => {
    const res = await request(app).get('/api/admin/cloud-status');
    expect(res.status).toBe(401);
    expect(res.body.error?.code).toBe('UNAUTHENTICATED');
  });

  it('rejects authenticated STUDENT role with 403 INSUFFICIENT_PERMISSIONS', async () => {
    mockSession(['STUDENT']);
    const res = await request(app)
      .get('/api/admin/cloud-status')
      .set('Cookie', [`${SESSION_COOKIE_NAME}=${rawToken}`]);
    expect(res.status).toBe(403);
    expect(res.body.error?.code).toBe('INSUFFICIENT_PERMISSIONS');
  });

  it.each(['ADMIN', 'SYSTEM_OPERATOR'])(
    'allows %s with 200 and exposes only non-secret flags even when optional GCP config is absent',
    async (roleName) => {
      mockSession([roleName]);
      const prevKey = env.SUPABASE_STORAGE_SERVICE_KEY;
      const prevJwt = env.SUPABASE_STORAGE_AUTHORIZATION_JWT;
      const prevGcsProj = env.GCS_PROJECT_ID;
      const prevGcsBucket = env.GCS_BUCKET;
      const prevGmailSecret = env.GMAIL_OAUTH_CLIENT_SECRET;

      env.SUPABASE_STORAGE_SERVICE_KEY = 'sb_secret_dummy_never_returned';
      env.SUPABASE_STORAGE_AUTHORIZATION_JWT = undefined;
      env.GCS_PROJECT_ID = undefined;
      env.GCS_BUCKET = undefined;
      env.GMAIL_OAUTH_CLIENT_SECRET = 'GOCSPX-dummy-never-returned';

      try {
        const res = await request(app)
          .get('/api/admin/cloud-status')
          .set('Cookie', [`${SESSION_COOKIE_NAME}=${rawToken}`]);
        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);

        const rawJson = JSON.stringify(res.body);
        expect(rawJson).not.toContain('sb_secret_dummy_never_returned');
        expect(rawJson).not.toContain('GOCSPX-dummy-never-returned');
        expect(rawJson).not.toContain('DATABASE_URL');

        expect(res.body.data.supabaseStorage).toMatchObject({
          serviceKeyConfigured: true,
          serviceKeyKind: 'sb_secret',
          authorizationJwtConfigured: false,
        });
        expect(res.body.data.gcs).toMatchObject({
          projectIdConfigured: false,
          bucketConfigured: false,
        });
      } finally {
        env.SUPABASE_STORAGE_SERVICE_KEY = prevKey;
        env.SUPABASE_STORAGE_AUTHORIZATION_JWT = prevJwt;
        env.GCS_PROJECT_ID = prevGcsProj;
        env.GCS_BUCKET = prevGcsBucket;
        env.GMAIL_OAUTH_CLIENT_SECRET = prevGmailSecret;
      }
    }
  );
});
