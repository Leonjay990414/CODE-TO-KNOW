import crypto from 'node:crypto';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/config/database.js';
import { env } from '../src/config/env.js';
import { SESSION_COOKIE_NAME } from '../src/middleware/authenticate.js';
import { hashPassword } from '../src/utils/password.js';
import {
  googleOAuthService,
  GOOGLE_OAUTH_TX_COOKIE_NAME,
  type GoogleJwk,
} from '../src/modules/auth/google-oauth.service.js';
import { verificationCodeService } from '../src/modules/auth/verification-code.service.js';
import { standaloneEmailServiceClient } from '../src/services/email-service-client.js';
import { adminService } from '../src/modules/admin/admin.service.js';
import { adminGovernanceService } from '../src/modules/admin/admin-governance.service.js';
import { persistentEmailService } from '../src/services/persistent-email.service.js';
import { bidirectionalSyncService } from '../src/modules/sync/bidirectional-sync.service.js';

function b64u(input: Buffer | string): string {
  const buf = Buffer.isBuffer(input) ? input : Buffer.from(input, 'utf8');
  return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function createRsaKeyMaterial(kid = 'test-google-kid-1') {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', {
    modulusLength: 2048,
  });
  const jwk = {
    ...(publicKey.export({ format: 'jwk' }) as Record<string, string>),
    kid,
    use: 'sig',
    alg: 'RS256',
  } as GoogleJwk;

  const signIdToken = (payload: Record<string, unknown>, overrideHeader?: Record<string, unknown>) => {
    const header = { alg: 'RS256', typ: 'JWT', kid, ...(overrideHeader || {}) };
    const encodedHeader = b64u(JSON.stringify(header));
    const encodedPayload = b64u(JSON.stringify(payload));
    const signingInput = `${encodedHeader}.${encodedPayload}`;
    const signature = crypto.sign('RSA-SHA256', Buffer.from(signingInput, 'ascii'), privateKey);
    return `${signingInput}.${b64u(signature)}`;
  };

  return { jwk, signIdToken };
}

function extractCookieValue(setCookies: string[] | undefined, name: string): string | null {
  if (!setCookies) return null;
  const match = setCookies.find((c) => c.startsWith(`${name}=`));
  if (!match) return null;
  return match.split(';')[0].slice(name.length + 1);
}

function createUnifiedAuthStatefulMock() {
  const users = new Map<string, any>(); // id -> user
  const identities = new Map<string, any>(); // id -> identity
  const sessions = new Map<string, any>(); // tokenHash -> session
  const challenges = new Map<string, any>(); // id -> challenge
  const auditLogs: any[] = [];
  const securityEvents: any[] = [];
  const roles = new Map<string, any>([
    ['STUDENT', { id: 'role-student', name: 'STUDENT', description: '一般學習會員' }],
    ['ADMIN', { id: 'role-admin', name: 'ADMIN', description: '管理員' }],
  ]);

  const attachUserRelations = (u: any) => ({
    ...u,
    roles: u.roles || [{ role: roles.get('STUDENT') }],
    profile: u.profile || { id: `prof-${u.id}`, userId: u.id, nickname: u.displayName },
    identities: Array.from(identities.values()).filter((i) => i.userId === u.id),
    sessions: Array.from(sessions.values()).filter((s) => s.userId === u.id && !s.revokedAt),
    teacherApplications: [],
    teacherProfile: null,
    createdClasses: [],
    classEnrollments: [],
    examAttempts: [],
    practicalProgresses: [],
    _count: {
      examAttempts: 0,
      practicalProgresses: 0,
      classEnrollments: 0,
      wrongQuestions: 0,
      questionBookmarks: 0,
      studyTimeLogs: 0,
      aiChatSessions: 0,
    },
  });

  vi.spyOn(prisma, '$transaction').mockImplementation(async (fn: any) => fn(prisma));

  vi.spyOn(prisma.role, 'findUnique').mockImplementation(async ({ where }: any) => {
    return roles.get(where.name) || null;
  });
  vi.spyOn(prisma.role, 'create').mockImplementation(async ({ data }: any) => {
    const r = { id: `role-${data.name.toLowerCase()}`, ...data };
    roles.set(data.name, r);
    return r;
  });

  vi.spyOn(prisma.user, 'findUnique').mockImplementation(async ({ where }: any) => {
    let found: any = null;
    if (where.id) {
      found = users.get(where.id) || null;
    } else if (where.email) {
      found = Array.from(users.values()).find((u) => u.email === where.email) || null;
    }
    return found ? attachUserRelations(found) : null;
  });

  vi.spyOn(prisma.user, 'findMany').mockImplementation(async () => {
    return Array.from(users.values())
      .filter((u) => u.deletedAt === null)
      .map((u) => attachUserRelations(u));
  });

  vi.spyOn(prisma.user, 'count').mockImplementation(async () => {
    return Array.from(users.values()).filter((u) => u.deletedAt === null).length;
  });

  vi.spyOn(prisma.user, 'create').mockImplementation(async ({ data }: any) => {
    const dup = Array.from(users.values()).find((u) => u.email === data.email);
    if (dup) {
      const err: any = new Error('Unique constraint failed');
      err.code = 'P2002';
      throw err;
    }
    const id = `user-${users.size + 1}`;
    const roleName =
      data.roles?.create?.roleId === 'role-admin' ? 'ADMIN' : 'STUDENT';
    const created = {
      id,
      email: data.email,
      passwordHash: data.passwordHash ?? null,
      displayName: data.displayName,
      gender: data.gender ?? 'UNDISCLOSED',
      birthday: data.birthday ?? null,
      avatarUrl: data.avatarUrl ?? null,
      avatarType: data.avatarType ?? 'PRESET',
      avatarPresetId: data.avatarPresetId ?? 'preset-scholar',
      status: data.status ?? 'ACTIVE',
      emailVerifiedAt: data.emailVerifiedAt ?? null,
      mustChangePassword: Boolean(data.mustChangePassword),
      syncVersion: 1,
      createdAt: new Date(),
      updatedAt: new Date(),
      deletedAt: null,
      roles: [{ role: roles.get(roleName) }],
      profile: {
        id: `prof-${id}`,
        userId: id,
        nickname: data.profile?.create?.nickname ?? data.displayName,
        timezone: data.profile?.create?.timezone ?? 'Asia/Taipei',
        language: data.profile?.create?.language ?? 'zh-TW',
      },
    };
    users.set(id, created);
    return attachUserRelations(created);
  });

  vi.spyOn(prisma.user, 'update').mockImplementation(async ({ where, data }: any) => {
    const u = users.get(where.id);
    if (!u) throw new Error('User not found');
    Object.assign(u, data, { updatedAt: new Date() });
    return attachUserRelations(u);
  });

  vi.spyOn((prisma as any).userIdentity, 'findUnique').mockImplementation(async ({ where }: any) => {
    let found: any = null;
    if (where.provider_providerSubject) {
      found =
        Array.from(identities.values()).find(
          (i) =>
            i.provider === where.provider_providerSubject.provider &&
            i.providerSubject === where.provider_providerSubject.providerSubject
        ) || null;
    } else if (where.id) {
      found = identities.get(where.id) || null;
    }
    if (!found) return null;
    const owner = users.get(found.userId);
    return {
      ...found,
      user: owner ? attachUserRelations(owner) : null,
    };
  });

  vi.spyOn((prisma as any).userIdentity, 'create').mockImplementation(async ({ data }: any) => {
    const dupSub = Array.from(identities.values()).find(
      (i) => i.provider === data.provider && i.providerSubject === data.providerSubject
    );
    const dupUser = Array.from(identities.values()).find(
      (i) => i.userId === data.userId && i.provider === data.provider
    );
    if (dupSub || dupUser) {
      const err: any = new Error('Unique constraint failed');
      err.code = 'P2002';
      throw err;
    }
    const id = `ident-${identities.size + 1}`;
    const created = {
      id,
      ...data,
      linkedAt: data.linkedAt ?? new Date(),
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    identities.set(id, created);
    return created;
  });

  vi.spyOn((prisma as any).userIdentity, 'update').mockImplementation(async ({ where, data }: any) => {
    const item = identities.get(where.id);
    if (!item) throw new Error('Identity not found');
    Object.assign(item, data, { updatedAt: new Date() });
    return item;
  });

  vi.spyOn((prisma as any).userIdentity, 'delete').mockImplementation(async ({ where }: any) => {
    const item = identities.get(where.id);
    identities.delete(where.id);
    return item;
  });

  vi.spyOn(prisma.session, 'create').mockImplementation(async ({ data }: any) => {
    const sess = {
      id: `sess-${sessions.size + 1}`,
      ...data,
      revokedAt: null,
      createdAt: new Date(),
    };
    sessions.set(sess.tokenHash, sess);
    return sess;
  });

  vi.spyOn(prisma.session, 'findUnique').mockImplementation(async ({ where }: any) => {
    const sess = sessions.get(where.tokenHash);
    if (!sess) return null;
    const owner = users.get(sess.userId);
    return {
      ...sess,
      user: owner ? attachUserRelations(owner) : null,
    };
  });

  vi.spyOn(prisma.session, 'updateMany').mockImplementation(async ({ where, data }: any) => {
    let count = 0;
    for (const s of sessions.values()) {
      if (where.userId && s.userId !== where.userId) continue;
      if (where.id?.not && s.id === where.id.not) continue;
      if (where.revokedAt === null && s.revokedAt !== null) continue;
      Object.assign(s, data);
      count += 1;
    }
    return { count };
  });

  vi.spyOn((prisma as any).verificationChallenge, 'findFirst').mockImplementation(async ({ where }: any) => {
    const list = Array.from(challenges.values())
      .filter((c) => {
        if (where.targetEmail && c.targetEmail !== where.targetEmail) return false;
        if (where.purpose && c.purpose !== where.purpose) return false;
        if (where.userId && c.userId !== where.userId) return false;
        if (where.usedAt === null && c.usedAt !== null) return false;
        if (where.createdAt?.gte && c.createdAt < where.createdAt.gte) return false;
        return true;
      })
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    return list[0] || null;
  });

  vi.spyOn((prisma as any).verificationChallenge, 'count').mockImplementation(async ({ where }: any) => {
    return Array.from(challenges.values()).filter((c) => {
      if (where.targetEmail && c.targetEmail !== where.targetEmail) return false;
      if (where.purpose && c.purpose !== where.purpose) return false;
      if (where.ipAddress && c.ipAddress !== where.ipAddress) return false;
      if (where.createdAt?.gte && c.createdAt < where.createdAt.gte) return false;
      return true;
    }).length;
  });

  vi.spyOn((prisma as any).verificationChallenge, 'create').mockImplementation(async ({ data }: any) => {
    const rec = {
      id: `chal-${challenges.size + 1}`,
      ...data,
      usedAt: null,
      createdAt: new Date(),
    };
    challenges.set(rec.id, rec);
    return rec;
  });

  vi.spyOn((prisma as any).verificationChallenge, 'update').mockImplementation(async ({ where, data }: any) => {
    const rec = challenges.get(where.id);
    if (!rec) return null;
    if (data.attempts?.increment) rec.attempts += data.attempts.increment;
    if (data.usedAt !== undefined) rec.usedAt = data.usedAt;
    return rec;
  });

  vi.spyOn((prisma as any).verificationChallenge, 'updateMany').mockImplementation(async ({ where, data }: any) => {
    let count = 0;
    for (const c of challenges.values()) {
      if (where.id && c.id !== where.id) continue;
      if (where.targetEmail && c.targetEmail !== where.targetEmail) continue;
      if (where.purpose && c.purpose !== where.purpose) continue;
      if (where.usedAt === null && c.usedAt !== null) continue;
      Object.assign(c, data);
      count += 1;
    }
    return { count };
  });

  vi.spyOn((prisma as any).verificationChallenge, 'delete').mockImplementation(async ({ where }: any) => {
    const rec = challenges.get(where.id);
    challenges.delete(where.id);
    return rec;
  });

  vi.spyOn(prisma.auditLog, 'create').mockImplementation(async ({ data }: any) => {
    const entry = { id: `audit-${auditLogs.length + 1}`, ...data, createdAt: new Date() };
    auditLogs.push(entry);
    return entry;
  });

  vi.spyOn(prisma.auditLog, 'findMany').mockImplementation(async ({ where }: any) => {
    return auditLogs.filter((a) => !where?.userId || a.userId === where.userId);
  });

  vi.spyOn((prisma as any).securityEvent, 'create').mockImplementation(async ({ data }: any) => {
    const entry = { id: `sec-${securityEvents.length + 1}`, ...data, createdAt: new Date() };
    securityEvents.push(entry);
    return entry;
  });

  vi.spyOn(persistentEmailService, 'notifySafely').mockResolvedValue(null as any);
  vi.spyOn(bidirectionalSyncService, 'enqueueOutboxEvent').mockResolvedValue(undefined as any);

  return { users, identities, sessions, challenges, auditLogs, securityEvents, roles };
}

describe('CODE TO KNOW Unified Authentication System (Google OAuth 2.0 / OIDC + Email OTP + Safe Linking + Admin RBAC)', () => {
  const origGoogleId = env.GOOGLE_CLIENT_ID;
  const origGoogleSecret = env.GOOGLE_CLIENT_SECRET;
  const origGoogleCallback = env.GOOGLE_CALLBACK_URL;
  const origOtpMinutes = env.OTP_EXPIRES_MINUTES;
  const origIpCap = env.OTP_IP_HOURLY_CAP;

  const primaryKey = createRsaKeyMaterial('google-key-primary');
  const rogueKey = createRsaKeyMaterial('google-key-rogue');

  beforeEach(() => {
    vi.restoreAllMocks();
    googleOAuthService.resetRuntimeCaches();
    googleOAuthService.setHttpAdapters();
    (env as any).GOOGLE_CLIENT_ID = 'ctk-test-client-id.apps.googleusercontent.com';
    (env as any).GOOGLE_CLIENT_SECRET = 'ctk-test-client-secret-never-leaked';
    (env as any).GOOGLE_CALLBACK_URL = 'http://localhost:4001/api/auth/google/callback';
    (env as any).OTP_EXPIRES_MINUTES = 15;
    (env as any).OTP_IP_HOURLY_CAP = 25;
  });

  afterEach(() => {
    vi.restoreAllMocks();
    googleOAuthService.resetRuntimeCaches();
    googleOAuthService.setHttpAdapters();
    (env as any).GOOGLE_CLIENT_ID = origGoogleId;
    (env as any).GOOGLE_CLIENT_SECRET = origGoogleSecret;
    (env as any).GOOGLE_CALLBACK_URL = origGoogleCallback;
    (env as any).OTP_EXPIRES_MINUTES = origOtpMinutes;
    (env as any).OTP_IP_HOURLY_CAP = origIpCap;
  });

  it('starts Google OAuth with strictly openid/email/profile scopes, PKCE S256, state, nonce, and HttpOnly cookie; fails closed when unconfigured', async () => {
    const app = createApp();

    // Configured flow
    const startRes = await request(app).get('/api/auth/google?returnTo=%23student-dashboard');
    expect(startRes.status).toBe(302);
    const redirectLocation = startRes.headers.location;
    const parsedUrl = new URL(redirectLocation);
    expect(parsedUrl.origin + parsedUrl.pathname).toBe('https://accounts.google.com/o/oauth2/v2/auth');
    expect(parsedUrl.searchParams.get('scope')).toBe('openid email profile');
    expect(parsedUrl.searchParams.get('scope')).not.toContain('gmail');
    expect(parsedUrl.searchParams.get('scope')).not.toContain('drive');
    expect(parsedUrl.searchParams.get('response_type')).toBe('code');
    expect(parsedUrl.searchParams.get('code_challenge_method')).toBe('S256');
    expect(parsedUrl.searchParams.get('code_challenge')).toBeTruthy();
    expect(parsedUrl.searchParams.get('state')).toBeTruthy();
    expect(parsedUrl.searchParams.get('nonce')).toBeTruthy();
    expect(redirectLocation).not.toContain('ctk-test-client-secret-never-leaked');

    const cookies = startRes.headers['set-cookie'] as unknown as string[];
    expect(
      cookies.some((c) => c.startsWith(`${GOOGLE_OAUTH_TX_COOKIE_NAME}=`) && c.includes('HttpOnly'))
    ).toBe(true);

    // Public status never leaks secrets
    const statusRes = await request(app).get('/api/auth/google/status');
    expect(statusRes.status).toBe(200);
    expect(statusRes.body.data.configured).toBe(true);
    expect(JSON.stringify(statusRes.body)).not.toContain('ctk-test-client-secret-never-leaked');

    // Unconfigured fail-closed
    (env as any).GOOGLE_CLIENT_ID = undefined;
    const unconfJson = await request(app)
      .get('/api/auth/google?format=json')
      .set('Accept', 'application/json');
    expect(unconfJson.status).toBe(503);
    expect(unconfJson.body.error.code).toBe('GOOGLE_OAUTH_NOT_CONFIGURED');
  });

  it('completes Google first-time registration (STUDENT role, UserProfile, Session, AuditLog) and returning Google login without creating duplicates', async () => {
    const state = createUnifiedAuthStatefulMock();
    const app = createApp();

    const startRes = await request(app).get('/api/auth/google?returnTo=%23student-dashboard');
    const authUrl = new URL(startRes.headers.location);
    const oauthState = authUrl.searchParams.get('state')!;
    const oauthNonce = authUrl.searchParams.get('nonce')!;
    const oauthChallenge = authUrl.searchParams.get('code_challenge')!;
    const txCookie = extractCookieValue(
      startRes.headers['set-cookie'] as unknown as string[],
      GOOGLE_OAUTH_TX_COOKIE_NAME
    )!;

    let capturedVerifier = '';
    const nowSec = Math.floor(Date.now() / 1000);
    googleOAuthService.setHttpAdapters({
      fetchGoogleJwks: async () => ({ keys: [primaryKey.jwk] }),
      exchangeCodeForTokens: async (params) => {
        capturedVerifier = params.codeVerifier;
        return {
          id_token: primaryKey.signIdToken({
            iss: 'https://accounts.google.com',
            aud: env.GOOGLE_CLIENT_ID,
            sub: 'google-sub-10001',
            email: 'new.learner@gmail.com',
            email_verified: true,
            name: '王小明',
            picture: 'https://lh3.googleusercontent.com/a/example-avatar',
            nonce: oauthNonce,
            iat: nowSec,
            exp: nowSec + 3600,
          }),
        };
      },
    });

    // 1. First-time Google registration callback
    const cbRes = await request(app)
      .get(`/api/auth/google/callback?code=auth-code-1&state=${encodeURIComponent(oauthState)}`)
      .set('Cookie', `${GOOGLE_OAUTH_TX_COOKIE_NAME}=${txCookie}`);

    expect(cbRes.status).toBe(302);
    expect(cbRes.headers.location).toContain('#auth-callback?google=success&newUser=1');
    // Verify PKCE verifier hashes to code_challenge
    const expectedChallenge = b64u(
      crypto.createHash('sha256').update(capturedVerifier, 'ascii').digest()
    );
    expect(expectedChallenge).toBe(oauthChallenge);

    // Verify User, UserProfile, STUDENT role, UserIdentity, Session Cookie, AuditLog
    expect(state.users.size).toBe(1);
    const createdUser = Array.from(state.users.values())[0];
    expect(createdUser.email).toBe('new.learner@gmail.com');
    expect(createdUser.passwordHash).toBeNull();
    expect(createdUser.status).toBe('ACTIVE');
    expect(createdUser.emailVerifiedAt).toBeTruthy();
    expect(createdUser.roles.map((r: any) => r.role.name)).toEqual(['STUDENT']);
    expect(createdUser.profile.nickname).toBe('王小明');
    expect(state.identities.size).toBe(1);
    expect(state.auditLogs.some((a) => a.action === 'USER_REGISTER_GOOGLE')).toBe(true);

    const sessionCookie = extractCookieValue(
      cbRes.headers['set-cookie'] as unknown as string[],
      SESSION_COOKIE_NAME
    );
    expect(sessionCookie).toBeTruthy();

    // 2. Replay same callback state + cookie MUST be rejected
    const replayRes = await request(app)
      .get(`/api/auth/google/callback?code=auth-code-1&state=${encodeURIComponent(oauthState)}&format=json`)
      .set('Cookie', `${GOOGLE_OAUTH_TX_COOKIE_NAME}=${txCookie}`);
    expect(replayRes.status).toBe(400);
    expect(replayRes.body.error.code).toBe('OAUTH_STATE_REPLAYED');

    // 3. Returning Google login (same sub) reuses existing user & does NOT create duplicate
    const startRes2 = await request(app).get('/api/auth/google');
    const authUrl2 = new URL(startRes2.headers.location);
    const state2 = authUrl2.searchParams.get('state')!;
    const nonce2 = authUrl2.searchParams.get('nonce')!;
    const txCookie2 = extractCookieValue(
      startRes2.headers['set-cookie'] as unknown as string[],
      GOOGLE_OAUTH_TX_COOKIE_NAME
    )!;

    googleOAuthService.setHttpAdapters({
      fetchGoogleJwks: async () => ({ keys: [primaryKey.jwk] }),
      exchangeCodeForTokens: async () => ({
        id_token: primaryKey.signIdToken({
          iss: 'https://accounts.google.com',
          aud: env.GOOGLE_CLIENT_ID,
          sub: 'google-sub-10001',
          email: 'new.learner@gmail.com',
          email_verified: true,
          name: '王小明',
          nonce: nonce2,
          iat: nowSec,
          exp: nowSec + 3600,
        }),
      }),
    });

    const cbRes2 = await request(app)
      .get(`/api/auth/google/callback?code=auth-code-2&state=${encodeURIComponent(state2)}&format=json`)
      .set('Cookie', `${GOOGLE_OAUTH_TX_COOKIE_NAME}=${txCookie2}`);
    expect(cbRes2.status).toBe(200);
    expect(cbRes2.body.data.isNewUser).toBe(false);
    expect(cbRes2.body.data.user.id).toBe(createdUser.id);
    expect(state.users.size).toBe(1);
    expect(state.auditLogs.some((a) => a.action === 'USER_LOGIN_GOOGLE')).toBe(true);

    // 4. Google-only user cannot log in via password and cannot unlink Google before setting a local password
    const pwLoginAttempt = await request(app)
      .post('/api/auth/login')
      .set('x-skip-csrf', 'true')
      .send({ email: 'new.learner@gmail.com', password: 'SomePassword9!' });
    expect(pwLoginAttempt.status).toBe(401);
    expect(pwLoginAttempt.body.error.code).toBe('GOOGLE_LOGIN_ONLY');

    const unlinkBlocked = await request(app)
      .delete('/api/auth/google/link')
      .set('x-skip-csrf', 'true')
      .set('Cookie', `${SESSION_COOKIE_NAME}=${sessionCookie}`);
    expect(unlinkBlocked.status).toBe(400);
    expect(unlinkBlocked.body.error.code).toBe('CANNOT_UNLINK_LAST_LOGIN_METHOD');
    expect(state.identities.size).toBe(1);
  });

  it('blocks auto-merging existing Email accounts, supports authenticated CSRF-protected Google link & unlink, and rejects duplicate sub', async () => {
    const state = createUnifiedAuthStatefulMock();
    const app = createApp();

    // Pre-existing local Email/Password member
    const existingPasswordHash = await hashPassword('ExistingPass9!');
    const existingUser = {
      id: 'user-existing-1',
      email: 'existing.member@example.com',
      passwordHash: existingPasswordHash,
      displayName: '陳學員',
      status: 'ACTIVE',
      emailVerifiedAt: new Date(),
      mustChangePassword: false,
      createdAt: new Date(),
      updatedAt: new Date(),
      deletedAt: null,
      roles: [{ role: state.roles.get('STUDENT') }],
      profile: { id: 'prof-1', userId: 'user-existing-1', nickname: '陳學員' },
    };
    state.users.set(existingUser.id, existingUser);

    const nowSec = Math.floor(Date.now() / 1000);

    // 1. Unauthenticated Google login with same email MUST NOT auto-merge
    const startUnauth = await request(app).get('/api/auth/google');
    const urlUnauth = new URL(startUnauth.headers.location);
    const txUnauth = extractCookieValue(
      startUnauth.headers['set-cookie'] as unknown as string[],
      GOOGLE_OAUTH_TX_COOKIE_NAME
    )!;
    googleOAuthService.setHttpAdapters({
      fetchGoogleJwks: async () => ({ keys: [primaryKey.jwk] }),
      exchangeCodeForTokens: async () => ({
        id_token: primaryKey.signIdToken({
          iss: 'https://accounts.google.com',
          aud: env.GOOGLE_CLIENT_ID,
          sub: 'google-sub-existing-match',
          email: 'existing.member@example.com',
          email_verified: true,
          name: '陳學員 Google',
          nonce: urlUnauth.searchParams.get('nonce')!,
          iat: nowSec,
          exp: nowSec + 3600,
        }),
      }),
    });

    const autoMergeAttempt = await request(app)
      .get(`/api/auth/google/callback?code=c1&state=${encodeURIComponent(urlUnauth.searchParams.get('state')!)}&format=json`)
      .set('Cookie', `${GOOGLE_OAUTH_TX_COOKIE_NAME}=${txUnauth}`);
    expect(autoMergeAttempt.status).toBe(409);
    expect(autoMergeAttempt.body.error.code).toBe('GOOGLE_ACCOUNT_LINK_REQUIRED');
    expect(state.identities.size).toBe(0);

    // 2. Existing member logs in with Email/Password (regression check)
    const loginRes = await request(app)
      .post('/api/auth/login')
      .set('x-skip-csrf', 'true')
      .send({ email: 'existing.member@example.com', password: 'ExistingPass9!' });
    expect(loginRes.status).toBe(200);
    const sessionCookie = extractCookieValue(
      loginRes.headers['set-cookie'] as unknown as string[],
      SESSION_COOKIE_NAME
    )!;
    const csrfToken = loginRes.body.data.csrfToken;

    // 3. CSRF enforcement on POST /api/auth/google/link (without x-skip-csrf or XSRF header -> 403)
    const csrfBlocked = await request(app)
      .post('/api/auth/google/link')
      .set('Cookie', `${SESSION_COOKIE_NAME}=${sessionCookie}`)
      .send({ currentPassword: 'ExistingPass9!' });
    expect(csrfBlocked.status).toBe(403);

    // 4. Authenticated link with valid CSRF + currentPassword
    const linkStart = await request(app)
      .post('/api/auth/google/link')
      .set('Cookie', [`${SESSION_COOKIE_NAME}=${sessionCookie}`, `XSRF-TOKEN=${csrfToken}`])
      .set('x-csrf-token', csrfToken)
      .send({ currentPassword: 'ExistingPass9!' });
    expect(linkStart.status).toBe(200);
    const linkAuthUrl = new URL(linkStart.body.data.authorizationUrl);
    const linkTxCookie = extractCookieValue(
      linkStart.headers['set-cookie'] as unknown as string[],
      GOOGLE_OAUTH_TX_COOKIE_NAME
    )!;

    googleOAuthService.setHttpAdapters({
      fetchGoogleJwks: async () => ({ keys: [primaryKey.jwk] }),
      exchangeCodeForTokens: async () => ({
        id_token: primaryKey.signIdToken({
          iss: 'https://accounts.google.com',
          aud: env.GOOGLE_CLIENT_ID,
          sub: 'google-sub-linked-777',
          email: 'existing.member@example.com',
          email_verified: true,
          name: '陳學員 Google',
          nonce: linkAuthUrl.searchParams.get('nonce')!,
          iat: nowSec,
          exp: nowSec + 3600,
        }),
      }),
    });

    const linkCb = await request(app)
      .get(`/api/auth/google/callback?code=c2&state=${encodeURIComponent(linkAuthUrl.searchParams.get('state')!)}&format=json`)
      .set('Cookie', [`${SESSION_COOKIE_NAME}=${sessionCookie}`, `${GOOGLE_OAUTH_TX_COOKIE_NAME}=${linkTxCookie}`]);
    expect(linkCb.status).toBe(200);
    expect(linkCb.body.data.mode).toBe('link');
    expect(state.identities.size).toBe(1);
    // Original password hash & role completely preserved
    expect(state.users.get(existingUser.id).passwordHash).toBe(existingPasswordHash);
    expect(state.auditLogs.some((a) => a.action === 'GOOGLE_IDENTITY_LINKED')).toBe(true);

    // 5. GET /api/auth/identities returns safe connected providers
    const identRes = await request(app)
      .get('/api/auth/identities')
      .set('Cookie', `${SESSION_COOKIE_NAME}=${sessionCookie}`);
    expect(identRes.status).toBe(200);
    expect(identRes.body.data.authProviders).toEqual(['EMAIL', 'GOOGLE']);
    expect(identRes.body.data.googleLinked).toBe(true);
    expect(identRes.body.data.canUnlinkGoogle).toBe(true);
    expect(JSON.stringify(identRes.body)).not.toContain('passwordHash');
    expect(JSON.stringify(identRes.body)).not.toContain('google-sub-linked-777');

    // 6. Another user trying to link the same Google sub is rejected (409 GOOGLE_SUBJECT_ALREADY_LINKED)
    const user2Hash = await hashPassword('SecondPass9!');
    const user2 = {
      id: 'user-second-2',
      email: 'second@example.com',
      passwordHash: user2Hash,
      displayName: '林同學',
      status: 'ACTIVE',
      emailVerifiedAt: new Date(),
      createdAt: new Date(),
      updatedAt: new Date(),
      deletedAt: null,
      roles: [{ role: state.roles.get('STUDENT') }],
      profile: { id: 'prof-2', userId: 'user-second-2', nickname: '林同學' },
    };
    state.users.set(user2.id, user2);
    const login2 = await request(app)
      .post('/api/auth/login')
      .set('x-skip-csrf', 'true')
      .send({ email: 'second@example.com', password: 'SecondPass9!' });
    const sess2 = extractCookieValue(login2.headers['set-cookie'] as unknown as string[], SESSION_COOKIE_NAME)!;
    const link2Start = await request(app)
      .post('/api/auth/google/link')
      .set('x-skip-csrf', 'true')
      .set('Cookie', `${SESSION_COOKIE_NAME}=${sess2}`)
      .send({ currentPassword: 'SecondPass9!' });
    const link2Url = new URL(link2Start.body.data.authorizationUrl);
    const link2Tx = extractCookieValue(
      link2Start.headers['set-cookie'] as unknown as string[],
      GOOGLE_OAUTH_TX_COOKIE_NAME
    )!;
    googleOAuthService.setHttpAdapters({
      fetchGoogleJwks: async () => ({ keys: [primaryKey.jwk] }),
      exchangeCodeForTokens: async () => ({
        id_token: primaryKey.signIdToken({
          iss: 'https://accounts.google.com',
          aud: env.GOOGLE_CLIENT_ID,
          sub: 'google-sub-linked-777',
          email: 'existing.member@example.com',
          email_verified: true,
          nonce: link2Url.searchParams.get('nonce')!,
          iat: nowSec,
          exp: nowSec + 3600,
        }),
      }),
    });
    const dupSubRes = await request(app)
      .get(`/api/auth/google/callback?code=c3&state=${encodeURIComponent(link2Url.searchParams.get('state')!)}&format=json`)
      .set('Cookie', [`${SESSION_COOKIE_NAME}=${sess2}`, `${GOOGLE_OAUTH_TX_COOKIE_NAME}=${link2Tx}`]);
    expect(dupSubRes.status).toBe(409);
    expect(dupSubRes.body.error.code).toBe('GOOGLE_SUBJECT_ALREADY_LINKED');

    // 7. Unlink Google succeeds for user1 (has local password) with CSRF
    const unlinkNoCsrf = await request(app)
      .delete('/api/auth/google/link')
      .set('Cookie', `${SESSION_COOKIE_NAME}=${sessionCookie}`);
    expect(unlinkNoCsrf.status).toBe(403);

    const unlinkOk = await request(app)
      .delete('/api/auth/google/link')
      .set('Cookie', [`${SESSION_COOKIE_NAME}=${sessionCookie}`, `XSRF-TOKEN=${csrfToken}`])
      .set('x-csrf-token', csrfToken);
    expect(unlinkOk.status).toBe(200);
    expect(unlinkOk.body.data.unlinked).toBe(true);
    expect(state.identities.size).toBe(0);
    expect(state.auditLogs.some((a) => a.action === 'GOOGLE_IDENTITY_UNLINKED')).toBe(true);
  });

  it('rejects invalid OIDC claims (email_verified=false, bad signature, wrong aud, wrong iss, expired token, nonce mismatch, state mismatch) and handles user cancellation safely', async () => {
    createUnifiedAuthStatefulMock();
    const app = createApp();
    const nowSec = Math.floor(Date.now() / 1000);

    const runCallbackWithToken = async (
      tokenBuilder: (nonce: string) => string,
      opts?: { overrideState?: string }
    ) => {
      const startRes = await request(app).get('/api/auth/google');
      const authUrl = new URL(startRes.headers.location);
      const txCookie = extractCookieValue(
        startRes.headers['set-cookie'] as unknown as string[],
        GOOGLE_OAUTH_TX_COOKIE_NAME
      )!;
      const nonce = authUrl.searchParams.get('nonce')!;
      const stateVal = opts?.overrideState ?? authUrl.searchParams.get('state')!;

      googleOAuthService.setHttpAdapters({
        fetchGoogleJwks: async () => ({ keys: [primaryKey.jwk] }),
        exchangeCodeForTokens: async () => ({ id_token: tokenBuilder(nonce) }),
      });

      return request(app)
        .get(`/api/auth/google/callback?code=code-test&state=${encodeURIComponent(stateVal)}&format=json`)
        .set('Cookie', `${GOOGLE_OAUTH_TX_COOKIE_NAME}=${txCookie}`);
    };

    // email_verified = false
    const unverifiedRes = await runCallbackWithToken((nonce) =>
      primaryKey.signIdToken({
        iss: 'https://accounts.google.com',
        aud: env.GOOGLE_CLIENT_ID,
        sub: 'sub-unverified',
        email: 'unverified@gmail.com',
        email_verified: false,
        nonce,
        iat: nowSec,
        exp: nowSec + 3600,
      })
    );
    expect(unverifiedRes.status).toBe(403);
    expect(unverifiedRes.body.error.code).toBe('GOOGLE_EMAIL_NOT_VERIFIED');

    // Invalid ID Token signature (signed with rogue RSA key claiming primary kid)
    const badSigRes = await runCallbackWithToken((nonce) =>
      rogueKey.signIdToken(
        {
          iss: 'https://accounts.google.com',
          aud: env.GOOGLE_CLIENT_ID,
          sub: 'sub-badsig',
          email: 'badsig@gmail.com',
          email_verified: true,
          nonce,
          iat: nowSec,
          exp: nowSec + 3600,
        },
        { kid: primaryKey.jwk.kid }
      )
    );
    expect(badSigRes.status).toBe(401);
    expect(badSigRes.body.error.code).toBe('INVALID_ID_TOKEN_SIGNATURE');

    // Wrong audience (aud)
    const badAudRes = await runCallbackWithToken((nonce) =>
      primaryKey.signIdToken({
        iss: 'https://accounts.google.com',
        aud: 'wrong-client-id.apps.googleusercontent.com',
        sub: 'sub-badaud',
        email: 'badaud@gmail.com',
        email_verified: true,
        nonce,
        iat: nowSec,
        exp: nowSec + 3600,
      })
    );
    expect(badAudRes.status).toBe(401);
    expect(badAudRes.body.error.code).toBe('INVALID_ID_TOKEN_AUDIENCE');

    // Wrong issuer (iss)
    const badIssRes = await runCallbackWithToken((nonce) =>
      primaryKey.signIdToken({
        iss: 'https://evil-issuer.example.com',
        aud: env.GOOGLE_CLIENT_ID,
        sub: 'sub-badiss',
        email: 'badiss@gmail.com',
        email_verified: true,
        nonce,
        iat: nowSec,
        exp: nowSec + 3600,
      })
    );
    expect(badIssRes.status).toBe(401);
    expect(badIssRes.body.error.code).toBe('INVALID_ID_TOKEN_ISSUER');

    // Expired ID Token
    const expiredRes = await runCallbackWithToken((nonce) =>
      primaryKey.signIdToken({
        iss: 'https://accounts.google.com',
        aud: env.GOOGLE_CLIENT_ID,
        sub: 'sub-exp',
        email: 'exp@gmail.com',
        email_verified: true,
        nonce,
        iat: nowSec - 7200,
        exp: nowSec - 300,
      })
    );
    expect(expiredRes.status).toBe(401);
    expect(expiredRes.body.error.code).toBe('ID_TOKEN_EXPIRED');

    // Nonce mismatch
    const badNonceRes = await runCallbackWithToken(() =>
      primaryKey.signIdToken({
        iss: 'https://accounts.google.com',
        aud: env.GOOGLE_CLIENT_ID,
        sub: 'sub-nonce',
        email: 'nonce@gmail.com',
        email_verified: true,
        nonce: 'forged-nonce-value',
        iat: nowSec,
        exp: nowSec + 3600,
      })
    );
    expect(badNonceRes.status).toBe(401);
    expect(badNonceRes.body.error.code).toBe('INVALID_OAUTH_NONCE');

    // State mismatch
    const badStateRes = await runCallbackWithToken(
      (nonce) =>
        primaryKey.signIdToken({
          iss: 'https://accounts.google.com',
          aud: env.GOOGLE_CLIENT_ID,
          sub: 'sub-state',
          email: 'state@gmail.com',
          email_verified: true,
          nonce,
          iat: nowSec,
          exp: nowSec + 3600,
        }),
      { overrideState: 'forged-state-param' }
    );
    expect(badStateRes.status).toBe(400);
    expect(badStateRes.body.error.code).toBe('OAUTH_STATE_MISMATCH');

    // User cancels authorization on Google consent screen
    const cancelRes = await request(app).get('/api/auth/google/callback?error=access_denied');
    expect(cancelRes.status).toBe(302);
    expect(cancelRes.headers.location).toContain('#auth-callback?google=cancelled&code=OAUTH_ACCESS_DENIED');
  });

  it('enforces Email OTP hardening (custom TTL, IP hourly cap, max attempts, expiry, no plaintext OTP in audit logs) and Admin RBAC safe auth metadata', async () => {
    const state = createUnifiedAuthStatefulMock();
    (env as any).OTP_EXPIRES_MINUTES = 5;
    (env as any).OTP_IP_HOURLY_CAP = 2;

    let lastSentOtp = '';
    let lastExpiresMinutes = 0;
    vi.spyOn(standaloneEmailServiceClient, 'isConfigured').mockReturnValue(true);
    vi.spyOn(standaloneEmailServiceClient, 'dispatchTemplate').mockImplementation(async (input) => {
      lastSentOtp = String(input.variables.verificationCode);
      lastExpiresMinutes = Number(input.variables.expiresMinutes);
      return { ok: true, status: 'ACCEPTED_BY_GAS', attempts: 1 };
    });

    // Issue OTP with 5-minute TTL
    const issued = await verificationCodeService.issueChallenge({
      targetEmail: 'otp.hardened@example.com',
      purpose: 'GOOGLE_LINK',
      ipAddress: '203.0.113.10',
    });
    expect(issued.dispatched).toBe(true);
    expect(lastExpiresMinutes).toBe(5);
    expect(lastSentOtp).toMatch(/^\d{6}$/);

    // Plaintext OTP MUST NEVER appear in AuditLog or SecurityEvent
    expect(JSON.stringify(state.auditLogs)).not.toContain(lastSentOtp);
    expect(JSON.stringify(state.securityEvents)).not.toContain(lastSentOtp);

    // 2nd challenge from same IP (different email) succeeds; 3rd exceeds IP cap (2) -> 429 OTP_IP_RATE_LIMIT_EXCEEDED
    await verificationCodeService.issueChallenge({
      targetEmail: 'otp.second@example.com',
      purpose: 'REGISTER',
      ipAddress: '203.0.113.10',
    });
    await expect(
      verificationCodeService.issueChallenge({
        targetEmail: 'otp.third@example.com',
        purpose: 'REGISTER',
        ipAddress: '203.0.113.10',
      })
    ).rejects.toMatchObject({ statusCode: 429, code: 'OTP_IP_RATE_LIMIT_EXCEEDED' });

    // 5 wrong attempts lock out challenge -> 429 CODE_MAX_ATTEMPTS_EXCEEDED
    const wrongCode = lastSentOtp === '000000' ? '111111' : '000000';
    for (let i = 0; i < 5; i += 1) {
      await expect(
        verificationCodeService.verifyAndConsumeChallenge({
          targetEmail: 'otp.hardened@example.com',
          purpose: 'GOOGLE_LINK',
          code: wrongCode,
        })
      ).rejects.toMatchObject({ statusCode: 400, code: 'INVALID_CODE' });
    }
    await expect(
      verificationCodeService.verifyAndConsumeChallenge({
        targetEmail: 'otp.hardened@example.com',
        purpose: 'GOOGLE_LINK',
        code: lastSentOtp,
      })
    ).rejects.toMatchObject({ statusCode: 429, code: 'CODE_MAX_ATTEMPTS_EXCEEDED' });

    // Admin listUsers & getUserDetail expose safe Google/Email provider metadata and NEVER leak passwordHash or providerSubject
    const pwHash = await hashPassword('AdminCheck9!');
    const googleLinkedUser = {
      id: 'user-admin-view-1',
      email: 'hybrid@example.com',
      passwordHash: pwHash,
      displayName: '雙重登入學員',
      status: 'ACTIVE',
      emailVerifiedAt: new Date(),
      createdAt: new Date(),
      updatedAt: new Date(),
      deletedAt: null,
      roles: [{ role: state.roles.get('STUDENT') }],
    };
    state.users.set(googleLinkedUser.id, googleLinkedUser);
    state.identities.set('ident-admin-1', {
      id: 'ident-admin-1',
      userId: googleLinkedUser.id,
      provider: 'GOOGLE',
      providerSubject: 'secret-sub-never-exposed-in-admin',
      providerEmail: 'hybrid@gmail.com',
      providerEmailVerified: true,
      displayName: '雙重登入學員',
      linkedAt: new Date(),
      lastLoginAt: new Date(),
    });

    const listed = await adminService.listUsers({ page: 1, limit: 20 });
    expect(listed.users).toHaveLength(1);
    expect(listed.users[0].authProviders).toEqual(['EMAIL', 'GOOGLE']);
    expect(listed.users[0].googleLinked).toBe(true);
    expect(listed.users[0].googleEmailVerified).toBe(true);
    expect(listed.users[0].emailVerified).toBe(true);
    expect(JSON.stringify(listed)).not.toContain(pwHash);
    expect(JSON.stringify(listed)).not.toContain('secret-sub-never-exposed-in-admin');

    const detail = await adminGovernanceService.getUserDetail(googleLinkedUser.id);
    expect(detail.authProviders).toEqual(['EMAIL', 'GOOGLE']);
    expect(detail.googleLinked).toBe(true);
    expect(detail.googleEmailVerified).toBe(true);
    expect(detail.identities).toHaveLength(1);
    expect(JSON.stringify(detail)).not.toContain(pwHash);
    expect(JSON.stringify(detail)).not.toContain('secret-sub-never-exposed-in-admin');

    // RBAC check: STUDENT cannot access /api/admin/users
    const app = createApp();
    const studentLogin = await request(app)
      .post('/api/auth/login')
      .set('x-skip-csrf', 'true')
      .send({ email: 'hybrid@example.com', password: 'AdminCheck9!' });
    const studentCookie = extractCookieValue(
      studentLogin.headers['set-cookie'] as unknown as string[],
      SESSION_COOKIE_NAME
    )!;
    const forbiddenAdmin = await request(app)
      .get('/api/admin/users')
      .set('Cookie', `${SESSION_COOKIE_NAME}=${studentCookie}`);
    expect(forbiddenAdmin.status).toBe(403);
  });

  it('G-02 & G-04: validates Google OAuth env completeness/callback format and exempts /auth/google/status from maintenance mode', async () => {
    const { validateGoogleOAuthConfig } = await import('../src/config/env.js');
    const { invalidateMaintenanceCache } = await import('../src/middleware/maintenance.js');

    // All empty is valid (unconfigured mode)
    expect(() =>
      validateGoogleOAuthConfig(
        { GOOGLE_CLIENT_ID: undefined, GOOGLE_CLIENT_SECRET: undefined, GOOGLE_CALLBACK_URL: undefined },
        { requireHttps: true }
      )
    ).not.toThrow();

    // Valid production HTTPS config
    expect(() =>
      validateGoogleOAuthConfig(
        {
          GOOGLE_CLIENT_ID: '12345.apps.googleusercontent.com',
          GOOGLE_CLIENT_SECRET: 'placeholder-secret-value',
          GOOGLE_CALLBACK_URL: 'https://code-to-know-staging-api.onrender.com/api/auth/google/callback',
        },
        { requireHttps: true }
      )
    ).not.toThrow();

    // Partial config rejected
    expect(() =>
      validateGoogleOAuthConfig(
        {
          GOOGLE_CLIENT_ID: '12345.apps.googleusercontent.com',
          GOOGLE_CLIENT_SECRET: undefined,
          GOOGLE_CALLBACK_URL: undefined,
        },
        { requireHttps: false }
      )
    ).toThrow(/Incomplete Google OAuth configuration/);

    // HTTP rejected when HTTPS required
    expect(() =>
      validateGoogleOAuthConfig(
        {
          GOOGLE_CLIENT_ID: '12345.apps.googleusercontent.com',
          GOOGLE_CLIENT_SECRET: 'placeholder-secret-value',
          GOOGLE_CALLBACK_URL: 'http://localhost:4001/api/auth/google/callback',
        },
        { requireHttps: true }
      )
    ).toThrow(/HTTPS/);

    // Wrong callback path rejected
    expect(() =>
      validateGoogleOAuthConfig(
        {
          GOOGLE_CLIENT_ID: '12345.apps.googleusercontent.com',
          GOOGLE_CLIENT_SECRET: 'placeholder-secret-value',
          GOOGLE_CALLBACK_URL: 'https://code-to-know-staging-api.onrender.com/wrong/callback',
        },
        { requireHttps: true }
      )
    ).toThrow(/\/api\/auth\/google\/callback/);

    // G-04: Maintenance mode exempts /api/auth/google/status
    const origSystemSetting = (prisma as any).systemSetting;
    (prisma as any).systemSetting = {
      findUnique: vi.fn(async () => ({
        key: 'maintenance_notice',
        valueJson: { enabled: true, message: '系統維護中' },
      })),
    };
    invalidateMaintenanceCache();
    try {
      const app = createApp();
      const res = await request(app).get('/api/auth/google/status');
      expect(res.status).toBe(200);
      expect(res.body?.success).toBe(true);
    } finally {
      (prisma as any).systemSetting = origSystemSetting;
      invalidateMaintenanceCache();
    }
  });
});
