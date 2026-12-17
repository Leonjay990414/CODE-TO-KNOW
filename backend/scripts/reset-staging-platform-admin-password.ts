/**
 * One-time, Staging-only recovery for the existing CODE TO KNOW platform admin.
 *
 * The password is read from stdin (never from argv or an environment variable),
 * hashed before persistence, and is never printed. The transaction preserves the
 * user's identity, status, verification state, and role assignments.
 */
import { stdin, stdout } from 'node:process';
import { hashPassword } from '../src/utils/password.js';
import { prisma } from '../src/config/database.js';
import {
  APPROVED_PROD_PROJECT_REF,
  getApprovedStagingProjectRef,
  validateCloudRuntimeDatabaseUrl,
} from '../src/config/db-validation.js';

const TARGET_EMAIL = 'ak990414@apps.ntpc.edu.tw';
const EXPECTED_CONFIRMATION = 'CODE-TO-KNOW-STAGING-ADMIN-PASSWORD-RESET';

function assertStagingTarget(): void {
  const stagingRef = getApprovedStagingProjectRef();
  if (!stagingRef || stagingRef === APPROVED_PROD_PROJECT_REF) {
    throw new Error('Staging project reference is missing or invalid.');
  }
  if (process.env.STAGING_ADMIN_RESET_CONFIRM !== EXPECTED_CONFIRMATION) {
    throw new Error('Explicit Staging reset confirmation is missing.');
  }

  // The shared runtime validator ensures the URL's project ref/host/role/database
  // agree with the Staging ref, and rejects Production and privileged DB roles.
  validateCloudRuntimeDatabaseUrl(process.env.DATABASE_URL);
}

async function readPassword(): Promise<string> {
  stdout.write('Temporary password (input hidden): ');
  stdin.setRawMode?.(true);
  stdin.resume();
  return new Promise((resolve, reject) => {
    let value = '';
    const onData = (chunk: Buffer) => {
      for (const char of chunk.toString('utf8')) {
        if (char === '\u0003') {
          stdin.removeListener('data', onData);
          stdin.setRawMode?.(false);
          reject(new Error('Password input cancelled.'));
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

/**
 * Convert failures into a small allow-listed diagnostic code.
 * Never print raw exception messages, URLs, hostnames, usernames, or credentials.
 */
export function classifyResetFailure(error: unknown): string {
  const message = error instanceof Error ? error.message : '';
  const prismaCode =
    typeof error === 'object' && error !== null && 'code' in error &&
    typeof (error as { code?: unknown }).code === 'string'
      ? (error as { code: string }).code
      : '';

  if (message.includes('Staging project reference is missing or invalid')) {
    return 'STAGING_PROJECT_REF_MISSING_OR_INVALID';
  }
  if (message.includes('Explicit Staging reset confirmation is missing')) {
    return 'STAGING_CONFIRMATION_MISSING';
  }
  if (message.includes('Password must be at least')) {
    return 'TEMPORARY_PASSWORD_POLICY_FAILED';
  }
  if (message.includes('Target account is missing or deleted')) {
    return 'TARGET_ADMIN_NOT_FOUND_OR_DELETED';
  }
  if (message.includes('does not have PLATFORM_ADMIN')) {
    return 'TARGET_ADMIN_ROLE_MISMATCH';
  }
  if (message.startsWith('[RUNTIME CONFIG ERROR]') ||
      message.startsWith('[STAGING CONFIG ERROR]')) {
    return 'STAGING_DATABASE_TARGET_VALIDATION_FAILED';
  }

  switch (prismaCode) {
    case 'P1000':
      return 'STAGING_DATABASE_AUTHENTICATION_FAILED';
    case 'P1001':
    case 'P1002':
      return 'STAGING_DATABASE_UNREACHABLE';
    case 'P2025':
      return 'STAGING_DATABASE_RECORD_NOT_FOUND';
    default:
      return prismaCode ? `DATABASE_OPERATION_FAILED_${prismaCode}` : 'UNEXPECTED_FAILURE';
  }
}

async function main(): Promise<void> {
  assertStagingTarget();
  const password = await readPassword();
  if (password.length < 8) throw new Error('Password must be at least 8 characters.');
  const passwordHash = await hashPassword(password);

  const result = await prisma.$transaction(async (tx) => {
    const user = await tx.user.findUnique({
      where: { email: TARGET_EMAIL },
      include: { roles: { include: { role: true } } },
    });
    if (!user || user.deletedAt !== null) throw new Error('Target account is missing or deleted.');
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

  // Password material is intentionally excluded from all output and audit data.
  stdout.write(`Staging admin password reset completed; revoked sessions: ${result.revokedSessionCount}.\n`);
}

main()
  .catch((error: unknown) => {
    const failureCode = classifyResetFailure(error);
    const prismaCode =
      typeof error === 'object' && error !== null && 'code' in error &&
      typeof (error as { code?: unknown }).code === 'string'
        ? (error as { code: string }).code
        : undefined;
    // Only allow-listed failure categories and Prisma codes are emitted.
    // Raw error messages and stack traces may contain connection details.
    console.error(
      `Staging admin password reset failed. failureCode=${failureCode}${prismaCode ? ` prismaCode=${prismaCode}` : ''}. No password or connection details were logged.`
    );
    process.exitCode = 1;
  })
  .finally(async () => prisma.$disconnect());
