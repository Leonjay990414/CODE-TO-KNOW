import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';

const { prismaMock } = vi.hoisted(() => ({
  prismaMock: {
    systemSetting: { findUnique: vi.fn() },
    session: { findUnique: vi.fn(), findMany: vi.fn() },
    auditLog: {
      findFirst: vi.fn(),
      findMany: vi.fn(),
      count: vi.fn(),
      create: vi.fn(),
    },
    user: { count: vi.fn(), findMany: vi.fn() },
    unitProgress: { count: vi.fn(), findMany: vi.fn() },
    examAttempt: { count: vi.fn(), findMany: vi.fn() },
    practicalProgress: { count: vi.fn(), findMany: vi.fn() },
    aIChatSession: { count: vi.fn(), findMany: vi.fn() },
    resourceAccessLog: { count: vi.fn(), findMany: vi.fn() },
    $queryRaw: vi.fn(),
  },
}));

vi.mock('../src/config/database.js', () => ({
  prisma: prismaMock,
  resolveProductionSslConfig: vi.fn(),
}));

import { app } from '../src/app.js';
import { publicStatsService } from '../src/modules/stats/stats.service.js';
import { hashToken } from '../src/utils/tokens.js';

const CSRF_HEADER = { 'x-skip-csrf': 'true' };

describe('Public Usage Stats API & Telemetry Engine (CTK-REAL-STATS)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    publicStatsService.clearCache();

    prismaMock.systemSetting.findUnique.mockResolvedValue(null);
    prismaMock.session.findUnique.mockResolvedValue(null);
    prismaMock.session.findMany.mockResolvedValue([]);
    prismaMock.auditLog.findFirst.mockResolvedValue(null);
    prismaMock.auditLog.findMany.mockResolvedValue([]);
    prismaMock.auditLog.count.mockResolvedValue(0);
    prismaMock.auditLog.create.mockResolvedValue({ id: 'log-1' });
    prismaMock.user.count.mockResolvedValue(0);
    prismaMock.user.findMany.mockResolvedValue([]);
    prismaMock.unitProgress.count.mockResolvedValue(0);
    prismaMock.unitProgress.findMany.mockResolvedValue([]);
    prismaMock.examAttempt.count.mockResolvedValue(0);
    prismaMock.examAttempt.findMany.mockResolvedValue([]);
    prismaMock.practicalProgress.count.mockResolvedValue(0);
    prismaMock.practicalProgress.findMany.mockResolvedValue([]);
    prismaMock.aIChatSession.count.mockResolvedValue(0);
    prismaMock.aIChatSession.findMany.mockResolvedValue([]);
    prismaMock.resourceAccessLog.count.mockResolvedValue(0);
    prismaMock.resourceAccessLog.findMany.mockResolvedValue([]);
  });

  it('ignores crawlers and bots cleanly on POST /api/public/stats/visit', async () => {
    const res = await request(app)
      .post('/api/public/stats/visit')
      .set(CSRF_HEADER)
      .set('User-Agent', 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)')
      .send({ visitorId: 'bot-visitor-1234', path: '/' });

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({ recorded: false, ignoredReason: 'bot' });
    expect(prismaMock.auditLog.create).not.toHaveBeenCalled();
  });

  it('records unique visitor once and deduplicates repeat visits within 30 minutes', async () => {
    const res1 = await request(app)
      .post('/api/public/stats/visit')
      .set(CSRF_HEADER)
      .set('User-Agent', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/130.0.0.0')
      .send({ visitorId: 'visitor-abc-123456', path: '/' });

    expect(res1.status).toBe(200);
    expect(res1.body.data.recorded).toBe(true);
    expect(prismaMock.auditLog.create).toHaveBeenCalledTimes(1);

    const createPayload = prismaMock.auditLog.create.mock.calls[0][0].data;
    expect(createPayload.action).toBe('SITE_VISIT');
    expect(createPayload.ipAddress).toBeNull();
    expect(createPayload.userAgent).toBeNull();
    expect(createPayload.details).toContain('"visitorRef"');
    expect(createPayload.details).not.toContain('REDACTED');
    expect(createPayload.details).not.toContain('visitor-abc-123456');

    prismaMock.auditLog.findFirst.mockResolvedValueOnce({ id: 'existing-visit-1' });
    const res2 = await request(app)
      .post('/api/public/stats/visit')
      .set(CSRF_HEADER)
      .set('User-Agent', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/130.0.0.0')
      .send({ visitorId: 'visitor-abc-123456', path: '/' });

    expect(res2.status).toBe(200);
    expect(res2.body.data).toEqual({ recorded: false, deduplicated: true });
    expect(prismaMock.auditLog.create).toHaveBeenCalledTimes(1);
  });

  it('throttles rapid heartbeat bursts within 75s per visitor/account', async () => {
    const first = await request(app)
      .post('/api/public/stats/heartbeat')
      .set(CSRF_HEADER)
      .set('User-Agent', 'Mozilla/5.0 Chrome/130.0')
      .send({ visitorId: 'hb-browser-9999', path: '/theory' });

    expect(first.status).toBe(200);
    expect(first.body.data.recorded).toBe(true);
    expect(prismaMock.auditLog.create).toHaveBeenCalledTimes(1);

    const second = await request(app)
      .post('/api/public/stats/heartbeat')
      .set(CSRF_HEADER)
      .set('User-Agent', 'Mozilla/5.0 Chrome/130.0')
      .send({ visitorId: 'hb-browser-9999', path: '/theory' });

    expect(second.status).toBe(200);
    expect(second.body.data).toEqual({ recorded: false, throttled: true });
    expect(prismaMock.auditLog.create).toHaveBeenCalledTimes(1);
  });

  it('enforces CSRF protection on unauthenticated telemetry POST when header/cookie absent', async () => {
    const res = await request(app)
      .post('/api/public/stats/visit')
      .send({ visitorId: 'no-csrf-visitor-1' });

    expect(res.status).toBe(403);
  });

  it('deduplicates multi-tab/multi-device logged-in user and removes logged-out user immediately', async () => {
    const now = new Date();
    const recent = new Date(now.getTime() - 20_000);
    const earlier = new Date(now.getTime() - 60_000);

    prismaMock.auditLog.findMany
      // recentPresenceLogs (5 min)
      .mockResolvedValueOnce([
        // User 2 logged out latest -> should be excluded if 0 active sessions
        { userId: 'user-2', action: 'USER_LOGOUT', details: null, createdAt: now },
        // User 1 active across two tabs sharing/having logins -> counted ONCE
        { userId: 'user-1', action: 'SITE_HEARTBEAT', details: JSON.stringify({ visitorRef: 'ref-u1' }), createdAt: recent },
        { userId: 'user-1', action: 'USER_LOGIN', details: null, createdAt: earlier },
        // Anonymous event before user-1 logged in with same browser visitorRef -> NOT double counted
        { userId: null, action: 'SITE_VISIT', details: JSON.stringify({ visitorRef: 'ref-u1' }), createdAt: earlier },
        // Distinct anonymous visitor across 2 tabs -> counted ONCE
        { userId: null, action: 'SITE_HEARTBEAT', details: JSON.stringify({ visitorRef: 'ref-anon-a' }), createdAt: recent },
        { userId: null, action: 'SITE_VISIT', details: JSON.stringify({ visitorRef: 'ref-anon-a' }), createdAt: earlier },
      ])
      // timelineAuditLogs
      .mockResolvedValueOnce([
        { action: 'SITE_VISIT', createdAt: now },
        { action: 'USER_LOGIN', createdAt: now },
      ]);

    // First session.findMany: recentActiveSessions -> user-1; Second: activeSessionsForLoggedOut -> empty
    prismaMock.session.findMany
      .mockResolvedValueOnce([{ userId: 'user-1' }])
      .mockResolvedValueOnce([]);

    prismaMock.auditLog.count
      .mockResolvedValueOnce(142) // SITE_VISIT
      .mockResolvedValueOnce(38); // USER_LOGIN
    prismaMock.user.count.mockResolvedValueOnce(19);
    prismaMock.unitProgress.count.mockResolvedValueOnce(12);
    prismaMock.examAttempt.count.mockResolvedValueOnce(9);
    prismaMock.practicalProgress.count.mockResolvedValueOnce(5);
    prismaMock.aIChatSession.count.mockResolvedValueOnce(4);
    prismaMock.resourceAccessLog.count.mockResolvedValueOnce(11);

    prismaMock.examAttempt.findMany.mockResolvedValueOnce([{ createdAt: now }]);

    const res = await request(app).get('/api/public/stats?range=day');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);

    const data = res.body.data;
    // user-1 (1) + hash-anon-a (1) = 2 (user-2 excluded after logout, hash-u1 merged into user-1)
    expect(data.onlineUsersCount).toBe(2);
    expect(data.totalVisitsCount).toBe(142);
    expect(data.registeredMembersCount).toBe(19);
    expect(data.totalSuccessfulLoginsCount).toBe(38);
    expect(data.totalLearningActionsCount).toBe(41); // 12+9+5+4+11
    expect(data.timeline).toHaveLength(7);

    // Zero PII leak verification
    const serialized = JSON.stringify(data);
    expect(serialized).not.toContain('user-1');
    expect(serialized).not.toContain('user-2');
    expect(serialized).not.toContain('ref-anon-a');
    expect(serialized).not.toContain('@');
  });

  it('supports day (7), week (6), and month (6) real database time-series ranges', async () => {
    const weekRes = await request(app).get('/api/public/stats?range=week');
    expect(weekRes.status).toBe(200);
    expect(weekRes.body.data.range).toBe('week');
    expect(weekRes.body.data.timeline).toHaveLength(6);

    const monthRes = await request(app).get('/api/public/stats?range=month');
    expect(monthRes.status).toBe(200);
    expect(monthRes.body.data.range).toBe('month');
    expect(monthRes.body.data.timeline).toHaveLength(6);
  });

  it('associates authenticated userId cleanly when valid session cookie is sent on visit', async () => {
    const token = 'valid-user-session-token';
    prismaMock.session.findUnique.mockResolvedValueOnce({
      id: 'sess-99',
      userId: 'user-99',
      tokenHash: hashToken(token),
      expiresAt: new Date(Date.now() + 60_000),
      revokedAt: null,
      user: {
        id: 'user-99',
        email: 'learner@codetoknow.edu',
        displayName: 'Learner',
        deletedAt: null,
        roles: [{ role: { name: 'STUDENT' } }],
      },
    });

    const res = await request(app)
      .post('/api/public/stats/visit')
      .set(CSRF_HEADER)
      .set('Cookie', [`code_to_know_session=${token}`])
      .set('User-Agent', 'Mozilla/5.0 Chrome/130.0')
      .send({ visitorId: 'user-99-browser', path: '/' });

    expect(res.status).toBe(200);
    expect(res.body.data.recorded).toBe(true);
    expect(prismaMock.auditLog.create.mock.calls[0][0].data.userId).toBe('user-99');
  });

  it('distinguishes onlineMembersCount, uniqueVisitorsCount, and uniqueLearningUsersCount with zero PII', async () => {
    const now = new Date();
    prismaMock.auditLog.findMany
      .mockResolvedValueOnce([
        { userId: 'member-1', action: 'SITE_HEARTBEAT', details: JSON.stringify({ visitorRef: 'v1' }), createdAt: now },
        { userId: null, action: 'SITE_VISIT', details: JSON.stringify({ visitorRef: 'v-guest' }), createdAt: now },
      ])
      .mockResolvedValueOnce([{ action: 'SITE_VISIT', createdAt: now }])
      // 3rd auditLog.findMany call: all SITE_VISIT rows for uniqueVisitorsCount
      .mockResolvedValueOnce([
        { userId: 'member-1', details: JSON.stringify({ visitorRef: 'v1' }) },
        { userId: 'member-1', details: JSON.stringify({ visitorRef: 'v1' }) },
        { userId: null, details: JSON.stringify({ visitorRef: 'v-guest' }) },
        { userId: null, details: JSON.stringify({ visitorRef: 'v-guest-2' }) },
      ]);

    prismaMock.session.findMany
      .mockResolvedValueOnce([{ userId: 'member-1' }])
      .mockResolvedValueOnce([]);
    prismaMock.auditLog.count.mockResolvedValueOnce(4).mockResolvedValueOnce(2);
    prismaMock.user.count.mockResolvedValueOnce(10);

    // First Promise.all timeline rows (use empty) -> second Promise.all distinct learner userIds
    prismaMock.unitProgress.findMany
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ userId: 'member-1' }, { userId: 'member-2' }]);
    prismaMock.examAttempt.findMany
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ userId: 'member-2' }, { userId: 'member-3' }]);
    prismaMock.practicalProgress.findMany
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ userId: 'member-1' }]);
    prismaMock.aIChatSession.findMany
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ userId: 'member-4' }]);
    prismaMock.resourceAccessLog.findMany
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ userId: 'member-3' }, { userId: null }]);

    const res = await request(app).get('/api/public/stats?range=day');
    expect(res.status).toBe(200);
    const data = res.body.data;
    expect(data.onlineUsersCount).toBe(2);
    expect(data.onlineMembersCount).toBe(1);
    expect(data.uniqueVisitorsCount).toBe(3); // v1 + v-guest + v-guest-2
    expect(data.totalVisitsCount).toBe(4);
    expect(data.uniqueLearningUsersCount).toBe(4); // member-1..4 deduplicated
  });
});
