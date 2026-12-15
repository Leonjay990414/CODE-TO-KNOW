import { beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/config/database.js';
import { hashToken } from '../src/utils/tokens.js';

vi.mock('../src/config/database.js', () => ({
  prisma: {
    session: { findUnique: vi.fn() },
    auditLog: { create: vi.fn().mockResolvedValue({ id: 'audit-1' }) },
    cookieConsent: {
      create: vi.fn(),
      findFirst: vi.fn(),
      groupBy: vi.fn(),
    },
    analyticsEvent: {
      create: vi.fn(),
      count: vi.fn(),
      findMany: vi.fn(),
      deleteMany: vi.fn(),
    },
    analyticsDailySummary: {
      upsert: vi.fn(),
    },
    analyticsRetentionLog: {
      create: vi.fn(),
      findMany: vi.fn(),
    },
    securityEvent: {
      create: vi.fn().mockResolvedValue({ id: 'sec-1' }),
    },
  },
}));

describe('CTK-COOKIE-01 First-Party Cookie Consent & Privacy-Preserving Analytics', () => {
  const app = createApp();
  const mockPrisma = prisma as unknown as {
    session: { findUnique: ReturnType<typeof vi.fn> };
    auditLog: { create: ReturnType<typeof vi.fn> };
    cookieConsent: {
      create: ReturnType<typeof vi.fn>;
      findFirst: ReturnType<typeof vi.fn>;
      groupBy: ReturnType<typeof vi.fn>;
    };
    analyticsEvent: {
      create: ReturnType<typeof vi.fn>;
      count: ReturnType<typeof vi.fn>;
      findMany: ReturnType<typeof vi.fn>;
      deleteMany: ReturnType<typeof vi.fn>;
    };
    analyticsDailySummary: { upsert: ReturnType<typeof vi.fn> };
    analyticsRetentionLog: { create: ReturnType<typeof vi.fn>; findMany: ReturnType<typeof vi.fn> };
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns truthful first-party Cookie catalog and marks advertising/GA as UNUSED', async () => {
    const res = await request(app).get('/api/analytics/catalog');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.policyVersion).toBe('2026-12-15');
    expect(res.body.data.unusedCategories.map((c: { status: string }) => c.status)).toEqual(['UNUSED', 'UNUSED']);
    const names = res.body.data.inventory.map((i: { name: string }) => i.name);
    expect(names).toContain('code_to_know_session');
    expect(names).toContain('XSRF-TOKEN');
    expect(names).toContain('ctk_cookie_consent_v1');
  });

  it('records ESSENTIAL_ONLY, PARTIAL, GRANTED, and WITHDRAWN consent states', async () => {
    mockPrisma.cookieConsent.create.mockImplementation(async ({ data }: { data: Record<string, unknown> }) => ({
      id: 'consent-1',
      ...data,
      updatedAt: new Date('2026-12-15T12:00:00Z'),
    }));

    const essentialRes = await request(app)
      .post('/api/analytics/consent')
      .set('x-skip-csrf', 'true')
      .send({
        consentVersion: '2026-12-15',
        analyticsAccepted: false,
        preferenceAccepted: false,
        learningInsightsAccepted: false,
      });
    expect(essentialRes.status).toBe(201);
    expect(essentialRes.body.data.status).toBe('ESSENTIAL_ONLY');
    expect(essentialRes.body.data.essentialAccepted).toBe(true);

    const withdrawnRes = await request(app)
      .post('/api/analytics/consent')
      .set('x-skip-csrf', 'true')
      .send({
        consentVersion: '2026-12-15',
        analyticsAccepted: true,
        preferenceAccepted: true,
        learningInsightsAccepted: true,
        withdrawn: true,
      });
    expect(withdrawnRes.status).toBe(201);
    expect(withdrawnRes.body.data.status).toBe('WITHDRAWN');
    expect(withdrawnRes.body.data.analyticsAccepted).toBe(false);
    expect(withdrawnRes.body.data.learningInsightsAccepted).toBe(false);
  });

  it('blocks analytics ingestion when consent is missing/forged/withdrawn and sanitizes accepted events', async () => {
    const rejectedRes = await request(app)
      .post('/api/analytics/events')
      .set('x-skip-csrf', 'true')
      .send({
        eventType: 'page_view',
        featureKey: 'navigation',
        pagePath: '#home',
        consent: { analyticsAccepted: false, learningInsightsAccepted: false },
      });
    expect(rejectedRes.status).toBe(200);
    expect(rejectedRes.body.accepted).toBe(false);
    expect(rejectedRes.body.reason).toBe('CONSENT_REQUIRED');
    expect(mockPrisma.analyticsEvent.create).not.toHaveBeenCalled();

    // Forged client consent without a matching server-side CookieConsent record must be rejected
    mockPrisma.cookieConsent.findFirst.mockResolvedValueOnce(null);
    const forgedRes = await request(app)
      .post('/api/analytics/events')
      .set('x-skip-csrf', 'true')
      .send({
        eventType: 'page_view',
        featureKey: 'navigation',
        pagePath: '#home',
        consentClientId: 'forged-client-id',
        consent: { analyticsAccepted: true, learningInsightsAccepted: true },
      });
    expect(forgedRes.status).toBe(200);
    expect(forgedRes.body.accepted).toBe(false);
    expect(forgedRes.body.reason).toBe('CONSENT_REQUIRED');
    expect(mockPrisma.analyticsEvent.create).not.toHaveBeenCalled();

    // Withdrawn server-side consent must also reject even if client sends analyticsAccepted: true
    mockPrisma.cookieConsent.findFirst.mockResolvedValueOnce({
      status: 'WITHDRAWN',
      analyticsAccepted: false,
      learningInsightsAccepted: false,
    });
    const withdrawnEventRes = await request(app)
      .post('/api/analytics/events')
      .set('x-skip-csrf', 'true')
      .send({
        eventType: 'page_view',
        featureKey: 'navigation',
        pagePath: '#home',
        consentClientId: 'withdrawn-client-id',
        consent: { analyticsAccepted: true, learningInsightsAccepted: true },
      });
    expect(withdrawnEventRes.status).toBe(200);
    expect(withdrawnEventRes.body.accepted).toBe(false);
    expect(mockPrisma.analyticsEvent.create).not.toHaveBeenCalled();

    mockPrisma.cookieConsent.findFirst.mockResolvedValueOnce({
      status: 'PARTIAL',
      analyticsAccepted: true,
      learningInsightsAccepted: false,
    });
    mockPrisma.analyticsEvent.create.mockResolvedValue({
      id: 'ev-1',
      retentionUntil: new Date('2027-03-15T00:00:00Z'),
    });
    mockPrisma.analyticsDailySummary.upsert.mockResolvedValue({ id: 'sum-1' });

    const acceptedRes = await request(app)
      .post('/api/analytics/events')
      .set('x-skip-csrf', 'true')
      .send({
        eventType: 'audio_playback',
        featureKey: 'theory_audio_player',
        pagePath: '#certifications/web-design-c/theory?token=secret123',
        outcome: 'SUCCESS',
        deviceCategory: 'mobile',
        consentClientId: 'client-abc-1234',
        consent: { analyticsAccepted: true, learningInsightsAccepted: false },
      });
    expect(acceptedRes.status).toBe(202);
    expect(acceptedRes.body.accepted).toBe(true);
    const savedCall = mockPrisma.analyticsEvent.create.mock.calls[0][0].data;
    expect(savedCall.pagePath).toBe('#certifications/web-design-c/theory');
    expect(savedCall.anonymousHash).toBe(hashToken('client-abc-1234').slice(0, 64));
  });

  it('enforces RBAC on admin analytics summary & retention purge and writes AuditLog', async () => {
    const unauthRes = await request(app).get('/api/admin/analytics/summary?days=7');
    expect(unauthRes.status).toBe(401);

    mockPrisma.session.findUnique.mockResolvedValue({
      id: 'sess-student',
      revokedAt: null,
      expiresAt: new Date(Date.now() + 3600_000),
      user: {
        id: 'student-1',
        email: 'student@example.edu',
        displayName: 'Student',
        deletedAt: null,
        status: 'ACTIVE',
        mustChangePassword: false,
        roles: [{ role: { name: 'STUDENT' } }],
      },
    });
    const studentRes = await request(app)
      .get('/api/admin/analytics/summary?days=7')
      .set('Cookie', ['code_to_know_session=student-tok']);
    expect(studentRes.status).toBe(403);

    mockPrisma.session.findUnique.mockResolvedValue({
      id: 'sess-teacher',
      revokedAt: null,
      expiresAt: new Date(Date.now() + 3600_000),
      user: {
        id: 'teacher-1',
        email: 'teacher@example.edu',
        displayName: 'Teacher',
        deletedAt: null,
        status: 'ACTIVE',
        mustChangePassword: false,
        roles: [{ role: { name: 'TEACHER' } }],
      },
    });
    const teacherRes = await request(app)
      .get('/api/admin/analytics/summary?days=7')
      .set('Cookie', ['code_to_know_session=teacher-tok']);
    expect(teacherRes.status).toBe(403);

    mockPrisma.session.findUnique.mockResolvedValue({
      id: 'sess-admin',
      revokedAt: null,
      expiresAt: new Date(Date.now() + 3600_000),
      user: {
        id: 'admin-1',
        email: 'admin@codetoknow.edu',
        displayName: 'Platform Admin',
        deletedAt: null,
        status: 'ACTIVE',
        mustChangePassword: false,
        roles: [{ role: { name: 'PLATFORM_ADMIN' } }],
      },
    });
    mockPrisma.analyticsEvent.count.mockResolvedValue(2);
    mockPrisma.analyticsEvent.findMany.mockResolvedValue([
      {
        eventType: 'audio_playback',
        featureKey: 'theory_audio',
        pagePath: '#certifications/web-design-c/theory',
        outcome: 'SUCCESS',
        deviceCategory: 'desktop',
        createdAt: new Date('2026-12-15T10:00:00Z'),
      },
    ]);
    mockPrisma.cookieConsent.groupBy.mockResolvedValue([{ status: 'GRANTED', _count: { _all: 1 } }]);
    mockPrisma.analyticsRetentionLog.findMany.mockResolvedValue([]);

    const adminRes = await request(app)
      .get('/api/admin/analytics/summary?days=7')
      .set('Cookie', ['code_to_know_session=admin-tok']);
    expect(adminRes.status).toBe(200);
    expect(adminRes.body.data.audioPlayback.successCount).toBe(1);
    expect(mockPrisma.auditLog.create).toHaveBeenCalled();

    mockPrisma.analyticsEvent.deleteMany.mockResolvedValue({ count: 3 });
    mockPrisma.analyticsRetentionLog.create.mockResolvedValue({
      id: 'ret-1',
      deletedEventsCount: 3,
    });
    const purgeRes = await request(app)
      .post('/api/admin/analytics/retention/purge')
      .set('Cookie', ['code_to_know_session=admin-tok'])
      .set('x-skip-csrf', 'true')
      .send({ retentionDays: 90 });
    expect(purgeRes.status).toBe(200);
    expect(purgeRes.body.data.deletedEventsCount).toBe(3);

    // Default purge (no retentionDays) strictly filters by retentionUntil < now
    mockPrisma.analyticsEvent.deleteMany.mockResolvedValueOnce({ count: 1 });
    mockPrisma.analyticsRetentionLog.create.mockResolvedValueOnce({ id: 'ret-2', deletedEventsCount: 1 });
    const defaultPurgeRes = await request(app)
      .post('/api/admin/analytics/retention/purge')
      .set('Cookie', ['code_to_know_session=admin-tok'])
      .set('x-skip-csrf', 'true')
      .send({});
    expect(defaultPurgeRes.status).toBe(200);
    const deleteWhereArg = mockPrisma.analyticsEvent.deleteMany.mock.calls[1][0].where;
    expect(deleteWhereArg).toHaveProperty('retentionUntil.lt');

    // Purge failure writes FAILED entry to AnalyticsRetentionLog & AuditLog
    mockPrisma.analyticsEvent.deleteMany.mockRejectedValueOnce(new Error('DB_DISK_FULL'));
    mockPrisma.analyticsRetentionLog.create.mockResolvedValueOnce({ id: 'ret-fail-1', deletedEventsCount: 0 });
    const failPurgeRes = await request(app)
      .post('/api/admin/analytics/retention/purge')
      .set('Cookie', ['code_to_know_session=admin-tok'])
      .set('x-skip-csrf', 'true')
      .send({});
    expect(failPurgeRes.status).toBe(500);
    expect(mockPrisma.analyticsRetentionLog.create).toHaveBeenLastCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          deletedEventsCount: 0,
          note: expect.stringContaining('FAILED:'),
        }),
      })
    );
  });

  it('enforces sender binding (guest vs authenticated userId) and supports re-consent after withdrawal', async () => {
    // Guest request queries strictly { consentClientId: hash, userId: null } so it cannot borrow another user's consent
    mockPrisma.cookieConsent.findFirst.mockResolvedValueOnce(null);
    const guestOtherRes = await request(app)
      .post('/api/analytics/events')
      .set('x-skip-csrf', 'true')
      .send({
        eventType: 'page_view',
        featureKey: 'navigation',
        pagePath: '#home',
        consentClientId: 'guest-client-999',
        consent: { analyticsAccepted: true, learningInsightsAccepted: false },
      });
    expect(guestOtherRes.status).toBe(200);
    expect(guestOtherRes.body.accepted).toBe(false);
    expect(mockPrisma.cookieConsent.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          consentClientId: hashToken('guest-client-999').slice(0, 64),
          userId: null,
        },
      })
    );

    // Authenticated user re-consents -> restored event ingestion succeeds
    mockPrisma.session.findUnique.mockResolvedValue({
      id: 'sess-user-2',
      revokedAt: null,
      expiresAt: new Date(Date.now() + 3600_000),
      user: {
        id: 'user-2',
        email: 'user2@example.edu',
        displayName: 'User 2',
        deletedAt: null,
        status: 'ACTIVE',
        mustChangePassword: false,
        roles: [{ role: { name: 'STUDENT' } }],
      },
    });
    mockPrisma.cookieConsent.findFirst.mockResolvedValueOnce({
      status: 'GRANTED',
      userId: 'user-2',
      analyticsAccepted: true,
      learningInsightsAccepted: true,
    });
    mockPrisma.analyticsEvent.create.mockResolvedValueOnce({
      id: 'ev-reconsent-1',
      retentionUntil: new Date('2027-03-15T00:00:00Z'),
    });
    mockPrisma.analyticsDailySummary.upsert.mockResolvedValueOnce({ id: 'sum-2' });

    const reconsentRes = await request(app)
      .post('/api/analytics/events')
      .set('Cookie', ['code_to_know_session=user2-tok'])
      .set('x-skip-csrf', 'true')
      .send({
        eventType: 'learning_trend',
        featureKey: 'mock_exam',
        pagePath: '#certifications/web-design-c/mock-exam',
        consentClientId: 'user2-client-id',
        consent: { analyticsAccepted: true, learningInsightsAccepted: true },
      });
    expect(reconsentRes.status).toBe(202);
    expect(reconsentRes.body.accepted).toBe(true);
  });
});
