import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/config/database.js';
import { SESSION_COOKIE_NAME } from '../src/middleware/authenticate.js';
import { CSRF_COOKIE_NAME, CSRF_HEADER_NAME } from '../src/middleware/csrf.js';
import { adminGovernanceService } from '../src/modules/admin/admin-governance.service.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '../..');
const app = createApp();

function mockSession(roleName: 'STUDENT' | 'TEACHER' | 'ADMIN' | 'PLATFORM_ADMIN' | 'SYSTEM_OPERATOR') {
  const userId = `user-ctk-admin-${roleName.toLowerCase()}`;
  vi.spyOn(prisma.session, 'findUnique').mockResolvedValue({
    id: `sess-${userId}`,
    userId,
    tokenHash: 'mock-hash',
    expiresAt: new Date(Date.now() + 3600_000),
    revokedAt: null,
    user: {
      id: userId,
      email: `${roleName.toLowerCase()}@codetoknow.local`,
      displayName: `測試${roleName}`,
      status: 'ACTIVE',
      deletedAt: null,
      emailVerifiedAt: new Date(),
      roles: [{ role: { name: roleName } }],
    },
  } as any);
  return userId;
}

describe('CTK-ADMIN-01: Centralized Admin Console, RBAC Separation, Isolation & Governance Suite', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(prisma, '$queryRaw').mockResolvedValue([{ '?column?': 1 }] as any);
    if ((prisma as any).securityEvent?.create) {
      vi.spyOn((prisma as any).securityEvent, 'create').mockResolvedValue({ id: 'sec-1' });
    }
  });

  it('rejects unauthenticated requests (401) across all CTK-ADMIN-01 endpoints', async () => {
    const endpoints = [
      '/api/admin/dashboard',
      '/api/admin/users/u1',
      '/api/admin/students',
      '/api/admin/classes',
      '/api/admin/learning-analytics',
      '/api/admin/ai-status',
      '/api/admin/system/health',
      '/api/admin/system/alerts',
      '/api/admin/security-events',
      '/api/admin/roles',
      '/api/admin/settings',
    ];
    for (const ep of endpoints) {
      const r = await request(app).get(ep);
      expect(r.status).toBe(401);
    }
  });

  it('strictly blocks STUDENT and TEACHER (403) from entering any Admin or Ops endpoints', async () => {
    for (const role of ['STUDENT', 'TEACHER'] as const) {
      mockSession(role);
      for (const ep of [
        '/api/admin/dashboard',
        '/api/admin/teacher-applications',
        '/api/admin/students',
        '/api/admin/classes',
        '/api/admin/system/health',
        '/api/admin/security-events',
        '/api/admin/roles',
      ]) {
        const r = await request(app)
          .get(ep)
          .set('Cookie', [`${SESSION_COOKIE_NAME}=tok-${role}`]);
        expect(r.status).toBe(403);
      }
    }
  });

  it('enforces Separation of Duties (SoD): SYSTEM_OPERATOR can access Ops health/alerts/security/ai ONLY, and gets 403 on educational/PII admin endpoints', async () => {
    mockSession('SYSTEM_OPERATOR');

    const forbiddenForOps = [
      '/api/admin/dashboard',
      '/api/admin/teacher-applications',
      '/api/admin/users',
      '/api/admin/students',
      '/api/admin/classes',
      '/api/admin/learning-analytics',
      '/api/admin/audit-logs',
      '/api/admin/roles',
      '/api/admin/settings',
    ];
    for (const ep of forbiddenForOps) {
      const r = await request(app)
        .get(ep)
        .set('Cookie', [`${SESSION_COOKIE_NAME}=tok-ops`]);
      expect(r.status).toBe(403);
    }

    vi.spyOn(adminGovernanceService, 'getSystemHealthAndTelemetry').mockResolvedValue({
      checkedAt: new Date().toISOString(),
      api: { status: 'healthy', environment: 'test', uptimeSeconds: 10, highSeveritySecurityEvents24h: 0 },
      database: { status: 'connected', latencyMs: 5, totalTablesCount: 50, requiredTablesStatus: [], migrationsApplied: [] },
      render: { source: 'UNAVAILABLE_WITHOUT_RENDER_API', serviceName: null, deployedGitSha: null, frontendUrl: '', note: 'n/a' },
      storage: { configured: false, status: 'NOT_CONFIGURED', buckets: [], note: 'n/a' },
      gas: { configured: false, environment: null, status: 'UNCONFIGURED', detail: 'n/a' },
    });
    vi.spyOn(adminGovernanceService, 'getAiServiceGovernance').mockResolvedValue({
      generatedAt: new Date().toISOString(),
      providerMode: 'OFFLINE_RULES',
      externalProviderConnected: false,
      usage: { aiCoachSessions: 0, aiCoachMessages: 0, weaknessDiagnosesCount: 0, tokenUsage: null, estimatedCostUsd: null, averageLatencyMs: null },
      transparencyNotice: 'Offline rule engine only.',
    });

    const rHealth = await request(app)
      .get('/api/admin/system/health')
      .set('Cookie', [`${SESSION_COOKIE_NAME}=tok-ops`]);
    expect(rHealth.status).toBe(200);

    const rAi = await request(app)
      .get('/api/admin/ai-status')
      .set('Cookie', [`${SESSION_COOKIE_NAME}=tok-ops`]);
    expect(rAi.status).toBe(200);
    expect(rAi.body.data.providerMode).toBe('OFFLINE_RULES');
    expect(rAi.body.data.externalProviderConnected).toBe(false);
    expect(rAi.body.data.usage.tokenUsage).toBeNull();
  });

  it('prevents self-privilege escalation and SoD conflict when adjusting user roles', async () => {
    const adminId = mockSession('PLATFORM_ADMIN');
    const csrf = 'csrf-admin-1';

    const rSelfGrant = await request(app)
      .patch(`/api/admin/users/${adminId}/role`)
      .set('Cookie', [`${SESSION_COOKIE_NAME}=tok-pa`, `${CSRF_COOKIE_NAME}=${csrf}`])
      .set(CSRF_HEADER_NAME, csrf)
      .send({ role: 'SYSTEM_OPERATOR', action: 'grant', reason: 'Self grant test' });

    expect(rSelfGrant.status).toBe(400);
    expect(rSelfGrant.body.error.code).toBe('SELF_PRIVILEGE_ESCALATION_FORBIDDEN');

    vi.spyOn(prisma.user, 'findUnique').mockResolvedValue({
      id: 'target-ops-1',
      email: 'ops@codetoknow.local',
      status: 'ACTIVE',
      roles: [{ role: { name: 'ADMIN' } }],
    } as any);

    const rSodConflict = await request(app)
      .patch('/api/admin/users/target-ops-1/role')
      .set('Cookie', [`${SESSION_COOKIE_NAME}=tok-pa`, `${CSRF_COOKIE_NAME}=${csrf}`])
      .set(CSRF_HEADER_NAME, csrf)
      .send({ role: 'SYSTEM_OPERATOR', action: 'grant', reason: 'SoD conflict test' });

    expect(rSodConflict.status).toBe(400);
    expect(rSodConflict.body.error.code).toBe('SOD_ROLE_CONFLICT');
  });

  it('rejects secrets in SystemSettings and writes AuditLog on valid setting update', async () => {
    mockSession('PLATFORM_ADMIN');
    const csrf = 'csrf-set-1';

    const rSecretReject = await request(app)
      .patch('/api/admin/settings/ai_service_mode')
      .set('Cookie', [`${SESSION_COOKIE_NAME}=tok-pa`, `${CSRF_COOKIE_NAME}=${csrf}`])
      .set(CSRF_HEADER_NAME, csrf)
      .send({ valueJson: { api_secret_key: 'sk-should-never-save' } });
    expect(rSecretReject.status).toBe(400);

    vi.spyOn((prisma as any).systemSetting, 'findUnique').mockResolvedValue(null);
    vi.spyOn((prisma as any).systemSetting, 'upsert').mockResolvedValue({
      key: 'ai_service_mode',
      valueJson: { mode: 'DISABLED' },
    });
    const auditSpy = vi.spyOn(prisma.auditLog, 'create').mockResolvedValue({ id: 'aud-1' } as any);

    const rValid = await request(app)
      .patch('/api/admin/settings/ai_service_mode')
      .set('Cookie', [`${SESSION_COOKIE_NAME}=tok-pa`, `${CSRF_COOKIE_NAME}=${csrf}`])
      .set(CSRF_HEADER_NAME, csrf)
      .send({ valueJson: { mode: 'DISABLED' } });
    expect(rValid.status).toBe(200);
    expect(auditSpy).toHaveBeenCalledTimes(1);
  });

  it('verifies complete UI & architectural isolation between Index HomePage and Admin Console, plus Migration #7 & RLS SQL', () => {
    const homeTsx = fs.readFileSync(path.join(ROOT, 'frontend', 'src', 'pages', 'public', 'HomePage.tsx'), 'utf8');
    const adminTsx = fs.readFileSync(path.join(ROOT, 'frontend', 'src', 'pages', 'public', 'AdminDashboardPage.tsx'), 'utf8');
    const migSql = fs.readFileSync(
      path.join(ROOT, 'backend', 'prisma', 'migrations', '20261206120000_add_ctk_admin_01_governance_telemetry', 'migration.sql'),
      'utf8'
    );
    const rlsSql = fs.readFileSync(
      path.join(ROOT, 'scripts', 'database', 'supabase_staging_least_privilege_rls.sql'),
      'utf8'
    );

    // HomePage (Index) must NEVER import or contain Admin components
    expect(homeTsx).not.toContain('AdminDashboard');
    expect(homeTsx).not.toContain('AdminLayout');
    expect(homeTsx).not.toContain('SystemAlert');

    // AdminDashboardPage MUST use isolated AdminLayout and NOT use frontend Navbar/Footer
    expect(adminTsx).toContain('<AdminLayout');
    expect(adminTsx).not.toContain('<Navbar');
    expect(adminTsx).not.toContain('<Footer');

    // Additive Migration #7 & Append-Only RLS check
    expect(migSql).toContain('CREATE TABLE IF NOT EXISTS "SystemAlert"');
    expect(migSql).toContain('CREATE TABLE IF NOT EXISTS "SecurityEvent"');
    expect(migSql).toContain('CREATE TABLE IF NOT EXISTS "SystemSetting"');
    expect(migSql).not.toMatch(/\bDROP\s+TABLE\b/i);
    expect(rlsSql).toContain("'SecurityEvent'");
  });
});
