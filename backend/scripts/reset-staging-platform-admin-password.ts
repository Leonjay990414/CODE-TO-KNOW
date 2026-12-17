/**
 * One-time, Staging-only recovery for the existing CODE TO KNOW platform admin.
 *
 * This script deliberately asks for the Staging database URL and temporary
 * password through hidden terminal input. It never reads the local DATABASE_URL
 * from .env, persists credentials, or prints raw connection errors.
 */
import { randomBytes } from 'node:crypto';
import { stdin, stdout } from 'node:process';
import dotenv from 'dotenv';
import {
  APPROVED_PROD_PROJECT_REF,
  getApprovedStagingProjectRef,
  validateCloudRuntimeDatabaseUrl,
} from '../src/config/db-validation.js';
import { classifyResetFailure } from '../src/utils/admin-reset-diagnostics.js';

const TARGET_EMAIL = 'ak990414@apps.ntpc.edu.tw';
const EXPECTED_CONFIRMATION = 'CODE-TO-KNOW-STAGING-ADMIN-PASSWORD-RESET';
const EXPECTED_STAGING_PROJECT_REF = 'jgtmtlrckujfkcyoheqy';
const STAGING_WEB_ORIGIN = 'https://code-to-know-staging-web.onrender.com';

async function readHiddenInput(prompt: string): Promise<string> {
  stdout.write(prompt);
  stdin.setRawMode?.(true);
  stdin.resume();

  return new Promise((resolve, reject) => {
    let value = '';
    const onData = (chunk: Buffer) => {
      for (const char of chunk.toString('utf8')) {
        if (char === '\u0003') {
          stdin.removeListener('data', onData);
          stdin.setRawMode?.(false);
          stdout.write('\n');
          reject(new Error('Interactive input cancelled.'));
          return;
        }
        if (char === '\r' || char === '\n') {
          stdin.removeListener('data', onData);
          stdin.setRawMode?.(false);
          stdout.write('\n');
          resolve(value);
          return;
        }
        if (char === '\u007f' || char === '\b') value = value.slice(0, -1);
        else if (char >= ' ') value += char;
      }
    };
    stdin.on('data', onData);
  });
}

function prepareIsolatedStagingRuntime(databaseUrl: string): void {
  // These values exist only in this short-lived Node process. The user's .env
  // remains untouched and is never used as the reset target.
  process.env.NODE_ENV = 'production';
  process.env.DATABASE_URL = databaseUrl;
  process.env.STAGING_SUPABASE_PROJECT_REF = EXPECTED_STAGING_PROJECT_REF;
  process.env.SESSION_SECRET = randomBytes(32).toString('hex');
  process.env.CORS_ORIGIN = STAGING_WEB_ORIGIN;
  process.env.FRONTEND_URL = STAGING_WEB_ORIGIN;
  process.env.EMAIL_APP_BASE_URL = STAGING_WEB_ORIGIN;
  process.env.EMAIL_PROVIDER = 'disabled';
  process.env.GAS_ENVIRONMENT = 'staging';
  process.env.SUPABASE_STORAGE_URL = 'https://jgtmtlrckujfkcyoheqy.supabase.co';
}

function assertStagingTarget(): void {
  const stagingRef = getApprovedStagingProjectRef();
  if (stagingRef !== EXPECTED_STAGING_PROJECT_REF || stagingRef === APPROVED_PROD_PROJECT_REF) {
    throw new Error('Staging project reference is missing or invalid.');
  }
  if (process.env.STAGING_ADMIN_RESET_CONFIRM !== EXPECTED_CONFIRMATION) {
    throw new Error('Explicit Staging reset confirmation is missing.');
  }

  // This validator checks project ref, approved Supabase host, runtime role,
  // database name, port, and SSL mode. Production is explicitly rejected.
  validateCloudRuntimeDatabaseUrl(process.env.DATABASE_URL);
}

async function main(): Promise<void> {
  dotenv.config();

  if (process.env.STAGING_ADMIN_RESET_CONFIRM !== EXPECTED_CONFIRMATION) {
    throw new Error('Explicit Staging reset confirmation is missing.');
  }

  // Never inherit backend/.env DATABASE_URL (which is the local database).
  const stagingDatabaseUrl = await readHiddenInput(
    'Staging Supabase Session Pooler DATABASE_URL (hidden input): '
  );
  if (!stagingDatabaseUrl.trim()) {
    throw new Error('Staging project reference is missing or invalid.');
  }

  prepareIsolatedStagingRuntime(stagingDatabaseUrl.trim());
  assertStagingTarget();

  // Import only after the isolated Staging process environment is ready.
  const [{ hashPassword }, { prisma }] = await Promise.all([
    import('../src/utils/password.js'),
    import('../src/config/database.js'),
  ]);

  try {
    const identity = await prisma.$queryRaw<
      Array<{ database_name: string; current_role: string }>
    >`SELECT current_database() AS database_name, current_user AS current_role`;

    if (
      identity.length !== 1 ||
      identity[0].database_name !== 'postgres' ||
      identity[0].current_role !== 'app_runtime'
    ) {
      throw new Error('Staging database identity check failed.');
    }

    const password = await readHiddenInput('Temporary admin password (hidden input): ');
    if (password.length < 8) {
      throw new Error('Password must be at least 8 characters.');
    }
    const passwordHash = await hashPassword(password);

    const result = await prisma.$transaction(async (tx) => {
      const user = await tx.user.findUnique({
        where: { email: TARGET_EMAIL },
        include: { roles: { include: { role: true } } },
      });
      if (!user || user.deletedAt !== null) {
        throw new Error('Target account is missing or deleted.');
      }
      if (!user.roles.some(({ role }) => role.name === 'PLATFORM_ADMIN')) {
        throw new Error('Target account does not have PLATFORM_ADMIN; refusing reset.');
      }

      // Deliberately update only passwordHash + mustChangePassword.
      await tx.user.update({
        where: { id: user.id },
        data: { passwordHash, mustChangePassword: true },
      });
      const revoked = await tx.session.updateMany({
        where: { userId: user.id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      await tx.auditLog.create({
        data: {
          userId: user.id,
          action: 'STAGING_PLATFORM_ADMIN_PASSWORD_RESET',
          details: JSON.stringify({
            email: TARGET_EMAIL,
            environment: 'staging',
            mustChangePassword: true,
            revokedSessionCount: revoked.count,
            script: 'reset-staging-platform-admin-password',
          }),
        },
      });
      return { revokedSessionCount: revoked.count };
    });

    stdout.write(
      `Staging admin password reset completed; revoked sessions: ${result.revokedSessionCount}.\n`
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  const failureCode = classifyResetFailure(error);
  const prismaCode =
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    typeof (error as { code?: unknown }).code === 'string'
      ? (error as { code: string }).code
      : undefined;

  // Never print raw errors, stack traces, URLs, hostnames, usernames, or secrets.
  console.error(
    `Staging admin password reset failed. failureCode=${failureCode}${prismaCode ? ` prismaCode=${prismaCode}` : ''}. No password or connection details were logged.`
  );
  process.exitCode = 1;
});
