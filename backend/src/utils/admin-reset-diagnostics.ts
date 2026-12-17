/**
 * Safe, allow-listed diagnostics for the one-time Staging admin recovery script.
 * Raw errors are intentionally never returned or logged because drivers may
 * include connection strings, hostnames, usernames, or other sensitive context.
 */
export function classifyResetFailure(error: unknown): string {
  const message = error instanceof Error ? error.message : '';
  const prismaCode =
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    typeof (error as { code?: unknown }).code === 'string'
      ? (error as { code: string }).code
      : '';

  if (message.includes('Staging project reference is missing or invalid')) {
    return 'STAGING_PROJECT_REF_MISSING_OR_INVALID';
  }
  if (message.includes('Explicit Staging reset confirmation is missing')) {
    return 'STAGING_CONFIRMATION_MISSING';
  }
  if (message.includes('Staging database URL is missing')) {
    return 'STAGING_DATABASE_URL_MISSING';
  }
  if (message.includes('Staging database identity check failed')) {
    return 'STAGING_DATABASE_IDENTITY_MISMATCH';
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
  if (
    message.startsWith('[RUNTIME CONFIG ERROR]') ||
    message.startsWith('[STAGING CONFIG ERROR]')
  ) {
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
