import { beforeEach, describe, expect, it, vi } from 'vitest';

const {
  mockFindUnique,
  mockFindFirst,
  mockRoleUpsert,
  mockUserCreate,
  mockUserUpdate,
  mockSessionUpdateMany,
  mockUserRoleUpsert,
  mockUserRoleFindMany,
  mockAuditLogCreate,
  mockTransaction,
} = vi.hoisted(() => {
  const mockFindUnique = vi.fn();
  const mockFindFirst = vi.fn();
  const mockRoleUpsert = vi.fn();
  const mockUserCreate = vi.fn();
  const mockUserUpdate = vi.fn();
  const mockSessionUpdateMany = vi.fn();
  const mockUserRoleUpsert = vi.fn();
  const mockUserRoleFindMany = vi.fn();
  const mockAuditLogCreate = vi.fn();

  const txClient = {
    role: { upsert: mockRoleUpsert },
    user: { findUnique: mockFindUnique, findFirst: mockFindFirst, create: mockUserCreate, update: mockUserUpdate },
    session: { updateMany: mockSessionUpdateMany },
    userRole: { upsert: mockUserRoleUpsert, findMany: mockUserRoleFindMany },
    auditLog: { create: mockAuditLogCreate },
  };

  const mockTransaction = vi.fn(async (cb: (tx: typeof txClient) => Promise<unknown>) => cb(txClient));

  return {
    mockFindUnique,
    mockFindFirst,
    mockRoleUpsert,
    mockUserCreate,
    mockUserUpdate,
    mockSessionUpdateMany,
    mockUserRoleUpsert,
    mockUserRoleFindMany,
    mockAuditLogCreate,
    mockTransaction,
  };
});

vi.mock('../src/config/database.js', () => ({
  prisma: {
    user: {
      findUnique: mockFindUnique,
      findFirst: mockFindFirst,
    },
    $transaction: mockTransaction,
  },
}));

import { env } from '../src/config/env.js';
import {
  assertNonProductionBootstrapAllowed,
  assessTargetTestAdminEmail,
  DEFAULT_TEST_ADMIN_EMAIL,
  getAdminBootstrapStatus,
  initializeFirstAdminWithToken,
  provisionDedicatedTestAdmin,
  runStartupAdminBootstrapIfEnabled,
  validateBootstrapAdminInput,
} from '../src/modules/auth/admin-bootstrap.service.js';

function makeRuntimeEnv(overrides: Partial<typeof env>): typeof env {
  return {
    ...env,
    ...overrides,
  };
}

describe('CTK Dedicated Test Admin Bootstrap Security & Idempotency', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('strictly blocks Production Supabase project ref and Production origins', () => {
    expect(() =>
      assertNonProductionBootstrapAllowed(
        makeRuntimeEnv({
          NODE_ENV: 'production',
          DATABASE_URL:
            'postgresql://app_runtime:secret@aws-0-ap-southeast-2.pooler.supabase.com:6543/postgres',
          STAGING_SUPABASE_PROJECT_REF: undefined,
          GAS_ENVIRONMENT: 'production',
          FRONTEND_URL: 'https://code-to-know-web.onrender.com',
          CORS_ORIGIN: 'https://code-to-know-web.onrender.com',
        })
      )
    ).toThrow(/ADMIN BOOTSTRAP BLOCKED/);

    expect(() =>
      assertNonProductionBootstrapAllowed(
        makeRuntimeEnv({
          NODE_ENV: 'production',
          DATABASE_URL: 'postgresql://postgres.ypibmyfxfhsyfdwxprpi:pw@aws-0-ap-southeast-2.pooler.supabase.com:6543/postgres',
          STAGING_SUPABASE_PROJECT_REF: 'jgtmtlrckujfkcyoheqy',
        })
      )
    ).toThrow(/ADMIN BOOTSTRAP BLOCKED/);
  });

  it('allows Local development and Staging environments', () => {
    const localIdentity = assertNonProductionBootstrapAllowed(
      makeRuntimeEnv({
        NODE_ENV: 'development',
        DATABASE_URL: 'postgresql://codetoknow:pw@127.0.0.1:5432/code_to_know?schema=public',
        FRONTEND_URL: 'http://localhost:3000',
        CORS_ORIGIN: 'http://localhost:3000',
      })
    );
    expect(localIdentity.environmentProfile).toBe('local-development');

    const stagingIdentity = assertNonProductionBootstrapAllowed(
      makeRuntimeEnv({
        NODE_ENV: 'production',
        DATABASE_URL:
          'postgresql://postgres.jgtmtlrckujfkcyoheqy:pw@aws-0-ap-southeast-2.pooler.supabase.com:6543/postgres?sslmode=require',
        STAGING_SUPABASE_PROJECT_REF: 'jgtmtlrckujfkcyoheqy',
        GAS_ENVIRONMENT: 'staging',
        FRONTEND_URL: 'https://code-to-know-staging-web.onrender.com',
        CORS_ORIGIN: 'https://code-to-know-staging-web.onrender.com',
      })
    );
    expect(stagingIdentity.environmentProfile).toBe('staging');
  });

  it('rejects reserved existing admin emails and weak passwords', () => {
    const reservedAssessment = assessTargetTestAdminEmail('local.admin@codetoknow.edu');
    expect(reservedAssessment.ok).toBe(false);
    expect(reservedAssessment.reason).toBe('reserved_admin');
    expect(reservedAssessment.suggestedEmail).toBe(DEFAULT_TEST_ADMIN_EMAIL);

    expect(assessTargetTestAdminEmail('').email).toBe(DEFAULT_TEST_ADMIN_EMAIL);
    expect(assessTargetTestAdminEmail('').ok).toBe(true);

    expect(() =>
      validateBootstrapAdminInput({
        email: 'local.admin@codetoknow.edu',
        password: 'StrongPassword123',
      })
    ).toThrow(/禁止使用既有保留管理員帳號/);

    expect(() =>
      validateBootstrapAdminInput({
        email: 'ak990414@apps.ntpc.edu.tw',
        password: 'StrongPassword123',
      })
    ).toThrow(/禁止使用既有保留管理員帳號/);

    expect(() =>
      validateBootstrapAdminInput({
        email: DEFAULT_TEST_ADMIN_EMAIL,
        password: 'short',
      })
    ).toThrow(/至少 12 個字元/);
  });

  it('hashes password before persistence, grants PLATFORM_ADMIN + ADMIN + STUDENT, and never returns secrets', async () => {
    mockFindUnique.mockResolvedValue(null);
    mockRoleUpsert.mockImplementation(async ({ where }: { where: { name: string } }) => ({
      id: `role-${where.name}`,
      name: where.name,
    }));
    mockUserCreate.mockImplementation(async ({ data }: { data: Record<string, unknown> }) => ({
      id: 'user-test-admin-1',
      email: data.email,
      displayName: data.displayName,
      status: data.status,
      mustChangePassword: data.mustChangePassword,
    }));
    mockUserRoleUpsert.mockResolvedValue({});
    mockUserRoleFindMany.mockResolvedValue([
      { role: { name: 'PLATFORM_ADMIN' } },
      { role: { name: 'ADMIN' } },
      { role: { name: 'STUDENT' } },
    ]);
    mockAuditLogCreate.mockResolvedValue({});

    const rawSecret = ['Ctk', 'Test', 'Admin', '9001'].join('');
    const result = await provisionDedicatedTestAdmin(
      {
        email: DEFAULT_TEST_ADMIN_EMAIL,
        password: rawSecret,
        displayName: '平台測試管理員',
        mechanism: 'startup-bootstrap',
      },
      makeRuntimeEnv({
        NODE_ENV: 'development',
        DATABASE_URL: 'postgresql://codetoknow:pw@127.0.0.1:5432/code_to_know?schema=public',
      })
    );

    expect(result.action).toBe('created');
    expect(result.email).toBe(DEFAULT_TEST_ADMIN_EMAIL);
    expect(result.roles).toEqual(['PLATFORM_ADMIN', 'ADMIN', 'STUDENT']);
    expect(result.mustChangePassword).toBe(false);
    expect(JSON.stringify(result)).not.toContain(rawSecret);

    const createCall = mockUserCreate.mock.calls[0][0].data;
    expect(createCall.passwordHash).not.toBe(rawSecret);
    expect(String(createCall.passwordHash)).toMatch(/^\$(argon2id|2[aby])\$/);

    const auditDetails = String(mockAuditLogCreate.mock.calls[0][0].data.details);
    expect(auditDetails).not.toContain(rawSecret);
    expect(auditDetails).not.toContain(String(createCall.passwordHash));
  });

  it('skips overwriting credentials on repeated startup bootstrap runs (idempotent one-time creation)', async () => {
    mockFindUnique.mockResolvedValue({
      id: 'existing-test-admin',
      email: DEFAULT_TEST_ADMIN_EMAIL,
      displayName: '平台測試管理員',
      status: 'ACTIVE',
      mustChangePassword: false,
      deletedAt: null,
      roles: [{ role: { name: 'PLATFORM_ADMIN' } }, { role: { name: 'ADMIN' } }],
    });

    const result = await runStartupAdminBootstrapIfEnabled(
      makeRuntimeEnv({
        ADMIN_BOOTSTRAP_ENABLED: true,
        ADMIN_BOOTSTRAP_EMAIL: DEFAULT_TEST_ADMIN_EMAIL,
        ADMIN_BOOTSTRAP_PASSWORD: ['Ctk', 'Test', 'Admin', '9001'].join(''),
        NODE_ENV: 'development',
        DATABASE_URL: 'postgresql://codetoknow:pw@127.0.0.1:5432/code_to_know?schema=public',
      })
    );

    expect(result?.action).toBe('skipped_existing');
    expect(mockUserUpdate).not.toHaveBeenCalled();
    expect(mockUserCreate).not.toHaveBeenCalled();
  });

  it('refuses escalating an existing student or SYSTEM_OPERATOR account even with allowExistingTestAdminUpdate', async () => {
    mockFindUnique.mockResolvedValue({
      id: 'student-1',
      email: 'student.user@codetoknow.edu',
      displayName: 'Existing Student',
      status: 'ACTIVE',
      mustChangePassword: false,
      deletedAt: null,
      roles: [{ role: { name: 'STUDENT' } }],
    });

    await expect(
      provisionDedicatedTestAdmin(
        {
          email: 'student.user@codetoknow.edu',
          password: ['Ctk', 'Test', 'Admin', '9001'].join(''),
          allowExistingTestAdminUpdate: true,
        },
        makeRuntimeEnv({
          NODE_ENV: 'development',
          DATABASE_URL: 'postgresql://codetoknow:pw@127.0.0.1:5432/code_to_know?schema=public',
        })
      )
    ).rejects.toThrow(/拒絕直接提權或覆寫/);
  });

  it('supports one-time token-gated first admin initialization with mustChangePassword=true and blocks repeats/unauthorized/Production', async () => {
    const validToken = 'a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2';
    const devEnv = makeRuntimeEnv({
      NODE_ENV: 'development',
      DATABASE_URL: 'postgresql://codetoknow:pw@127.0.0.1:5432/code_to_know?schema=public',
      ADMIN_BOOTSTRAP_TOKEN: validToken,
    });

    // Disabled when token unset
    await expect(
      initializeFirstAdminWithToken(
        { token: validToken, email: 'init.admin@codetoknow.edu' },
        makeRuntimeEnv({ NODE_ENV: 'development', ADMIN_BOOTSTRAP_TOKEN: undefined })
      )
    ).rejects.toThrow(/尚未啟用/);

    // Invalid token rejected
    await expect(
      initializeFirstAdminWithToken(
        { token: 'wrong-token-value-12345678901234567890', email: 'init.admin@codetoknow.edu' },
        devEnv
      )
    ).rejects.toThrow(/無效的管理員初始化憑證/);

    // Production blocked even with valid token
    await expect(
      initializeFirstAdminWithToken(
        { token: validToken, email: 'init.admin@codetoknow.edu' },
        makeRuntimeEnv({
          NODE_ENV: 'production',
          DATABASE_URL: `postgresql://u:${'placeholder'}@db.ypibmyfxfhsyfdwxprpi.supabase.co:5432/postgres`,
          ADMIN_BOOTSTRAP_TOKEN: validToken,
        })
      )
    ).rejects.toThrow(/ADMIN BOOTSTRAP BLOCKED/);

    // Status when uninitialized
    mockFindFirst.mockResolvedValueOnce(null);
    expect(await getAdminBootstrapStatus()).toEqual({ initialized: false });

    // First initialization succeeds
    mockFindFirst.mockResolvedValueOnce(null);
    mockFindUnique.mockResolvedValueOnce(null);
    mockRoleUpsert.mockImplementation(async ({ create }) => ({ id: `role-${create.name}`, name: create.name }));
    mockUserCreate.mockImplementation(async ({ data }) => ({
      id: 'first-admin-1',
      email: data.email,
      displayName: data.displayName,
      status: data.status,
      mustChangePassword: data.mustChangePassword,
    }));

    const initResult = await initializeFirstAdminWithToken(
      { token: validToken, email: 'init.admin@codetoknow.edu', displayName: '初始系統管理員' },
      devEnv
    );
    expect(initResult.action).toBe('created');
    expect(initResult.mustChangePassword).toBe(true);
    expect(initResult.temporaryPassword.length).toBeGreaterThanOrEqual(20);
    expect(JSON.stringify(mockAuditLogCreate.mock.calls)).not.toContain(initResult.temporaryPassword);

    // Status when initialized
    mockFindFirst.mockResolvedValueOnce({ id: 'first-admin-1' });
    expect(await getAdminBootstrapStatus()).toEqual({ initialized: true });

    // Second initialization rejected
    mockFindFirst.mockResolvedValueOnce({ id: 'first-admin-1' });
    await expect(
      initializeFirstAdminWithToken(
        { token: validToken, email: 'second.admin@codetoknow.edu' },
        devEnv
      )
    ).rejects.toThrow(/已完成初始化/);
  });
});
