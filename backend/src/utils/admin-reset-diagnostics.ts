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
  // Map validator failures to allow-listed reason codes. Never return the raw
  // message because it can contain a hostname, role, project ref, or URL part.
  if (message.includes('Invalid cloud runtime connection URL format')) {
    return 'STAGING_DATABASE_URL_FORMAT_INVALID';
  }
  if (message.includes('must use postgresql: or postgres: protocol')) {
    return 'STAGING_DATABASE_URL_PROTOCOL_INVALID';
  }
  if (message.includes('Host is missing')) {
    return 'STAGING_DATABASE_HOST_MISSING';
  }
  if (message.includes('cannot target local hostnames')) {
    return 'STAGING_DATABASE_LOCAL_HOST_BLOCKED';
  }
  if (message.includes('not an approved Supabase domain')) {
    return 'STAGING_DATABASE_HOST_DOMAIN_INVALID';
  }
  if (message.includes('not the approved pooler') || message.includes('not the approved pooler')) {
    return 'STAGING_DATABASE_POOLER_HOST_NOT_APPROVED';
  }
  if (message.includes('pooler username') && message.includes('format')) {
    return 'STAGING_DATABASE_POOLER_USERNAME_FORMAT_INVALID';
  }
  if (message.includes('project ref') && message.includes('does not match expected')) {
    return 'STAGING_DATABASE_POOLER_PROJECT_REF_MISMATCH';
  }
  if (message.includes('not an approved runtime role') || message.includes('strictly prohibited in runtime') || message.includes('strictly reserved for schema migrations')) {
    return 'STAGING_DATABASE_RUNTIME_ROLE_NOT_ALLOWED';
  }
  if (message.includes('Database name is missing')) {
    return 'STAGING_DATABASE_NAME_MISSING';
  }
  if (message.includes('Invalid URL-encoded database name')) {
    return 'STAGING_DATABASE_NAME_ENCODING_INVALID';
  }
  if (message.includes('not an approved database')) {
    return 'STAGING_DATABASE_NAME_NOT_ALLOWED';
  }
  if (message.includes('port') && message.includes('not an approved port')) {
    return 'STAGING_DATABASE_PORT_NOT_ALLOWED';
  }
  if (message.includes('must explicitly enable SSL')) {
    return 'STAGING_DATABASE_SSL_REQUIRED';
  }
  if (message.startsWith('[RUNTIME CONFIG ERROR]') || message.startsWith('[STAGING CONFIG ERROR]')) {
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
