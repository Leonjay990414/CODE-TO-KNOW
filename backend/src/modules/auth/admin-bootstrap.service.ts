import { prisma } from '../../config/database.js';
import { APPROVED_PROD_PROJECT_REF } from '../../config/db-validation.js';
import { env, resolveEnvironmentIdentitySummary, type EnvironmentIdentitySummary } from '../../config/env.js';
import { hashPassword } from '../../utils/password.js';
import { logSafeError } from '../../utils/redaction.js';
import { logAuditEvent } from '../../utils/audit.js';

export const DEFAULT_TEST_ADMIN_EMAIL = 'test.admin@codetoknow.edu';
export const DEFAULT_TEST_ADMIN_DISPLAY_NAME = '平台測試管理員';
export const TEST_ADMIN_ROLE_NAMES = ['PLATFORM_ADMIN', 'ADMIN', 'STUDENT'] as const;

export const RESERVED_EXISTING_ADMIN_EMAILS = new Set([
  'ak990414@apps.ntpc.edu.tw',
  'local.admin@codetoknow.edu',
  'admin.audit@codetoknow.edu',
]);

const ROLE_DESCRIPTIONS: Record<string, string> = {
  PLATFORM_ADMIN: '平台總管理員：最高權限角色治理與教師資格終審',
  ADMIN: '管理員：平台全系統管理、審核教師身分及安全稽核',
  STUDENT: '學生：可參與課程、題庫練習、模擬測驗及 AI 學習助教',
};

const PRODUCTION_ORIGINS = new Set([
  'code-to-know-web.onrender.com',
  'code-to-know-api.onrender.com',
  'codetoknow.tw',
  'www.codetoknow.tw',
]);

export interface BootstrapTestAdminInput {
  email?: string;
  password?: string;
  displayName?: string;
  allowExistingTestAdminUpdate?: boolean;
  mustChangePassword?: boolean;
  mechanism?: 'startup-bootstrap' | 'cli-provision';
}

export interface BootstrapTestAdminResult {
  action: 'created' | 'updated' | 'skipped_existing';
  email: string;
  displayName: string;
  roles: string[];
  status: string;
  mustChangePassword: boolean;
  environmentProfile: EnvironmentIdentitySummary['environmentProfile'];
  dbTarget: EnvironmentIdentitySummary['dbTarget'];
  warning?: string;
}

/**
 * Blocks any test-admin bootstrap or provisioning operation against Production.
 */
export function assertNonProductionBootstrapAllowed(
  runtimeEnv: typeof env = env
): EnvironmentIdentitySummary {
  const identity = resolveEnvironmentIdentitySummary(runtimeEnv);
  const dbLower = runtimeEnv.DATABASE_URL.toLowerCase();

  if (
    identity.environmentProfile === 'production' ||
    identity.dbTarget === 'supabase-production' ||
    identity.supabaseProjectRef === APPROVED_PROD_PROJECT_REF ||
    dbLower.includes(APPROVED_PROD_PROJECT_REF)
  ) {
    throw new Error(
      '[ADMIN BOOTSTRAP BLOCKED] Dedicated test admin provisioning is strictly forbidden in Production.'
    );
  }

  for (const originList of [runtimeEnv.FRONTEND_URL, runtimeEnv.CORS_ORIGIN]) {
    for (const rawEntry of originList.split(',').map((s) => s.trim()).filter(Boolean)) {
      try {
        const parsed = new URL(rawEntry);
        if (PRODUCTION_ORIGINS.has(parsed.hostname.toLowerCase())) {
          throw new Error(
            `[ADMIN BOOTSTRAP BLOCKED] Origin '${parsed.hostname}' resolves to Production.`
          );
        }
      } catch (err) {
        if (err instanceof Error && err.message.startsWith('[ADMIN BOOTSTRAP BLOCKED]')) {
          throw err;
        }
      }
    }
  }

  if (
    identity.environmentProfile !== 'local-development' &&
    identity.environmentProfile !== 'staging' &&
    identity.environmentProfile !== 'test'
  ) {
    throw new Error(
      `[ADMIN BOOTSTRAP BLOCKED] Unsupported environment profile '${identity.environmentProfile}'.`
    );
  }

  return identity;
}

export interface TargetEmailAssessment {
  ok: boolean;
  email: string;
  reason?: 'reserved_admin' | 'invalid_format';
  suggestedEmail: string;
  message?: string;
}

/**
 * Evaluates a candidate test-admin email before collecting credentials so reserved
 * existing admin accounts are caught immediately with clear guidance.
 */
export function assessTargetTestAdminEmail(rawEmail?: string): TargetEmailAssessment {
  const email = (rawEmail?.trim() || DEFAULT_TEST_ADMIN_EMAIL).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$/.test(email) || email.length > 255) {
    return {
      ok: false,
      email,
      reason: 'invalid_format',
      suggestedEmail: DEFAULT_TEST_ADMIN_EMAIL,
      message: `請提供有效的電子郵件格式（建議直接使用專用測試信箱：${DEFAULT_TEST_ADMIN_EMAIL}）。`,
    };
  }
  if (RESERVED_EXISTING_ADMIN_EMAILS.has(email)) {
    return {
      ok: false,
      email,
      reason: 'reserved_admin',
      suggestedEmail: DEFAULT_TEST_ADMIN_EMAIL,
      message: `禁止使用既有保留管理員帳號 (${email})，請改用專用測試信箱 ${DEFAULT_TEST_ADMIN_EMAIL}。`,
    };
  }
  return {
    ok: true,
    email,
    suggestedEmail: DEFAULT_TEST_ADMIN_EMAIL,
  };
}

/**
 * Validates test-admin email, strong password complexity, and display name without returning secrets.
 */
export function validateBootstrapAdminInput(input: {
  email?: string;
  password?: string;
  displayName?: string;
}): { email: string; password: string; displayName: string } {
  const emailAssessment = assessTargetTestAdminEmail(input.email);
  if (!emailAssessment.ok) {
    throw new Error(emailAssessment.message);
  }
  const { email } = emailAssessment;

  const password = input.password ?? '';
  if (
    password.length < 12 ||
    password.length > 100 ||
    !/[A-Z]/.test(password) ||
    !/[a-z]/.test(password) ||
    !/[0-9]/.test(password)
  ) {
    throw new Error(
      '測試管理員密碼必須至少 12 個字元，且包含英文大寫、英文小寫與數字。'
    );
  }

  const displayName = (input.displayName?.trim() || DEFAULT_TEST_ADMIN_DISPLAY_NAME).trim();
  if (
    displayName.length < 2 ||
    displayName.length > 50 ||
    /[\x00-\x1f\x7f<>]/.test(displayName)
  ) {
    throw new Error('顯示名稱長度須為 2 至 50 字元，且不得包含控制字元或 <>。');
  }

  return { email, password, displayName };
}

/**
 * Creates (or in explicit CLI mode updates) a dedicated non-Production test admin account.
 * Never returns password hashes or plaintext secrets, and never modifies existing non-test accounts.
 */
export async function provisionDedicatedTestAdmin(
  input: BootstrapTestAdminInput,
  runtimeEnv: typeof env = env
): Promise<BootstrapTestAdminResult> {
  const identity = assertNonProductionBootstrapAllowed(runtimeEnv);
  const { email, password, displayName } = validateBootstrapAdminInput(input);
  const mustChangePassword = Boolean(input.mustChangePassword ?? false);
  const mechanism = input.mechanism ?? 'cli-provision';

  const existing = await prisma.user.findUnique({
    where: { email },
    include: { roles: { include: { role: true } } },
  });

  if (existing && existing.deletedAt !== null) {
    throw new Error(
      `帳號 ${email} 目前處於軟刪除狀態，為保護資料完整性拒絕覆蓋建立。`
    );
  }

  if (existing) {
    const existingRoles = existing.roles.map((r) => r.role.name);

    if (!input.allowExistingTestAdminUpdate) {
      return {
        action: 'skipped_existing',
        email,
        displayName: existing.displayName,
        roles: existingRoles,
        status: existing.status,
        mustChangePassword: Boolean(existing.mustChangePassword),
        environmentProfile: identity.environmentProfile,
        dbTarget: identity.dbTarget,
        warning:
          'Test admin already exists; one-time startup bootstrap skipped overwriting credentials. Please disable ADMIN_BOOTSTRAP_ENABLED and clear ADMIN_BOOTSTRAP_PASSWORD.',
      };
    }

    if (existingRoles.includes('SYSTEM_OPERATOR')) {
      throw new Error(
        `帳號 ${email} 具有 SYSTEM_OPERATOR 職責分離角色，拒絕變更或賦予 ADMIN/PLATFORM_ADMIN 權限。`
      );
    }

    const isAlreadyAdmin =
      existingRoles.includes('PLATFORM_ADMIN') || existingRoles.includes('ADMIN');
    if (!isAlreadyAdmin) {
      throw new Error(
        `帳號 ${email} 為既有非管理員帳號（${existingRoles.join(', ') || '無角色'}），拒絕直接提權或覆寫。請改用全新的專用測試管理員 Email。`
      );
    }
  }

  const passwordHash = await hashPassword(password);

  const txResult = await prisma.$transaction(async (tx) => {
    const syncedRoles = await Promise.all(
      TEST_ADMIN_ROLE_NAMES.map((roleName) =>
        tx.role.upsert({
          where: { name: roleName },
          update: {},
          create: {
            name: roleName,
            description: ROLE_DESCRIPTIONS[roleName],
          },
        })
      )
    );

    const now = new Date();
    let userRecord;
    let action: 'created' | 'updated';

    if (!existing) {
      action = 'created';
      userRecord = await tx.user.create({
        data: {
          email,
          passwordHash,
          displayName,
          status: 'ACTIVE',
          emailVerifiedAt: now,
          mustChangePassword,
          profile: {
            create: {
              timezone: 'Asia/Taipei',
              language: 'zh-TW',
            },
          },
        },
      });
    } else {
      action = 'updated';
      userRecord = await tx.user.update({
        where: { id: existing.id },
        data: {
          passwordHash,
          displayName,
          status: 'ACTIVE',
          emailVerifiedAt: existing.emailVerifiedAt ?? now,
          mustChangePassword,
        },
      });
      await tx.session.updateMany({
        where: { userId: existing.id, revokedAt: null },
        data: { revokedAt: now },
      });
    }

    for (const role of syncedRoles) {
      await tx.userRole.upsert({
        where: {
          userId_roleId: {
            userId: userRecord.id,
            roleId: role.id,
          },
        },
        update: {},
        create: {
          userId: userRecord.id,
          roleId: role.id,
        },
      });
    }

    const updatedRoles = await tx.userRole.findMany({
      where: { userId: userRecord.id },
      include: { role: true },
    });
    const roleNames = updatedRoles.map((r) => r.role.name);

    await logAuditEvent(
      {
        userId: userRecord.id,
        action:
          action === 'created'
            ? 'TEST_ADMIN_PROVISIONED'
            : 'TEST_ADMIN_CREDENTIALS_ROTATED',
        details: {
          email,
          roles: roleNames,
          environmentProfile: identity.environmentProfile,
          dbTarget: identity.dbTarget,
          mustChangePassword,
          mechanism,
        },
      },
      tx
    );

    return {
      action,
      email: userRecord.email,
      displayName: userRecord.displayName,
      roles: roleNames,
      status: userRecord.status,
      mustChangePassword: Boolean(userRecord.mustChangePassword),
    };
  });

  return {
    ...txResult,
    environmentProfile: identity.environmentProfile,
    dbTarget: identity.dbTarget,
    ...(mechanism === 'startup-bootstrap'
      ? {
          warning:
            'One-time test admin bootstrap completed. Please disable ADMIN_BOOTSTRAP_ENABLED and remove ADMIN_BOOTSTRAP_PASSWORD from environment variables.',
        }
      : {}),
  };
}

/**
 * Startup hook executed after DB connectivity succeeds when ADMIN_BOOTSTRAP_ENABLED=true.
 */
export async function runStartupAdminBootstrapIfEnabled(
  runtimeEnv: typeof env = env
): Promise<BootstrapTestAdminResult | null> {
  if (!runtimeEnv.ADMIN_BOOTSTRAP_ENABLED) {
    return null;
  }

  try {
    const result = await provisionDedicatedTestAdmin(
      {
        email: runtimeEnv.ADMIN_BOOTSTRAP_EMAIL,
        password: runtimeEnv.ADMIN_BOOTSTRAP_PASSWORD,
        displayName: runtimeEnv.ADMIN_BOOTSTRAP_DISPLAY_NAME,
        allowExistingTestAdminUpdate: false,
        mustChangePassword: false,
        mechanism: 'startup-bootstrap',
      },
      runtimeEnv
    );

    console.log(
      `[ADMIN BOOTSTRAP] action=${result.action} email=${result.email} env=${result.environmentProfile} roles=${result.roles.join(',')}`
    );
    if (result.warning) {
      console.warn(`[ADMIN BOOTSTRAP SECURITY] ${result.warning}`);
    }
    return result;
  } catch (error) {
    logSafeError('[ADMIN BOOTSTRAP] Startup bootstrap refused or failed:', error);
    return null;
  }
}
