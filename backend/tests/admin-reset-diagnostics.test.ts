import { describe, expect, it } from 'vitest';
import { classifyResetFailure } from '../src/utils/admin-reset-diagnostics.js';

describe('classifyResetFailure', () => {
  it('identifies missing Staging project configuration', () => {
    expect(
      classifyResetFailure(new Error('Staging project reference is missing or invalid.'))
    ).toBe('STAGING_PROJECT_REF_MISSING_OR_INVALID');
  });

  it('identifies missing explicit confirmation', () => {
    expect(
      classifyResetFailure(new Error('Explicit Staging reset confirmation is missing.'))
    ).toBe('STAGING_CONFIRMATION_MISSING');
  });

  it('classifies Staging database URL validation without leaking its details', () => {
    const result = classifyResetFailure(
      new Error('[RUNTIME CONFIG ERROR] rejected host secret-host.example')
    );
    expect(result).toBe('STAGING_DATABASE_TARGET_VALIDATION_FAILED');
    expect(result).not.toContain('secret-host');
  });

  it('returns precise allow-listed codes for common connection URL validation failures', () => {
    const cases: Array<[string, string]> = [
      ['[RUNTIME CONFIG ERROR] Invalid cloud runtime connection URL format.', 'STAGING_DATABASE_URL_FORMAT_INVALID'],
      ['[RUNTIME CONFIG ERROR] Cloud runtime connection URL must use postgresql: or postgres: protocol.', 'STAGING_DATABASE_URL_PROTOCOL_INVALID'],
      ['[RUNTIME CONFIG ERROR] Host is missing in cloud runtime connection URL.', 'STAGING_DATABASE_HOST_MISSING'],
      ['[RUNTIME CONFIG ERROR] Cloud runtime cannot target local hostnames.', 'STAGING_DATABASE_LOCAL_HOST_BLOCKED'],
      ['[RUNTIME CONFIG ERROR] Cloud runtime host private.invalid is not an approved Supabase domain (*.supabase.co, *.supabase.com).', 'STAGING_DATABASE_HOST_DOMAIN_INVALID'],
      ['[RUNTIME CONFIG ERROR] Cloud runtime host aws-1-region.pooler.supabase.com is not the approved pooler (approved) or direct host.', 'STAGING_DATABASE_POOLER_HOST_NOT_APPROVED'],
      ["[RUNTIME CONFIG ERROR] Cloud runtime pooler username 'bad' must be in '<role>.<project_ref>' format.", 'STAGING_DATABASE_POOLER_USERNAME_FORMAT_INVALID'],
      ["[RUNTIME CONFIG ERROR] Cloud runtime pooler username project ref 'wrong' does not match expected project ref.", 'STAGING_DATABASE_POOLER_PROJECT_REF_MISMATCH'],
      ["[RUNTIME CONFIG ERROR] Cloud runtime pooler role 'wrong' is not an approved runtime role (allowed: app_runtime).", 'STAGING_DATABASE_RUNTIME_ROLE_NOT_ALLOWED'],
      ['[RUNTIME CONFIG ERROR] Database name is missing in cloud runtime connection URL.', 'STAGING_DATABASE_NAME_MISSING'],
      ['[RUNTIME CONFIG ERROR] Invalid URL-encoded database name.', 'STAGING_DATABASE_NAME_ENCODING_INVALID'],
      ["[RUNTIME CONFIG ERROR] Cloud database name 'wrong' is not an approved database (allowed: postgres).", 'STAGING_DATABASE_NAME_NOT_ALLOWED'],
      ["[RUNTIME CONFIG ERROR] Cloud runtime port '1234' is not an approved port.", 'STAGING_DATABASE_PORT_NOT_ALLOWED'],
      ['[RUNTIME CONFIG ERROR] Cloud runtime connection must explicitly enable SSL (sslmode=require).', 'STAGING_DATABASE_SSL_REQUIRED'],
    ];

    for (const [message, expected] of cases) {
      expect(classifyResetFailure(new Error(message))).toBe(expected);
    }
  });

  it('classifies missing Staging database URL and identity mismatch', () => {
    expect(classifyResetFailure(new Error('Staging database URL is missing.'))).toBe(
      'STAGING_DATABASE_URL_MISSING'
    );
    expect(classifyResetFailure(new Error('Staging database identity check failed.'))).toBe(
      'STAGING_DATABASE_IDENTITY_MISMATCH'
    );
  });

  it('maps safe Prisma connectivity and authentication codes', () => {
    expect(classifyResetFailure({ code: 'P1000' })).toBe(
      'STAGING_DATABASE_AUTHENTICATION_FAILED'
    );
    expect(classifyResetFailure({ code: 'P1001' })).toBe(
      'STAGING_DATABASE_UNREACHABLE'
    );
    expect(classifyResetFailure({ code: 'P2025' })).toBe(
      'STAGING_DATABASE_RECORD_NOT_FOUND'
    );
  });

  it('does not expose arbitrary exception messages', () => {
    expect(
      classifyResetFailure(new Error('postgresql://user:secret@host.example/db'))
    ).toBe('UNEXPECTED_FAILURE');
  });
});
