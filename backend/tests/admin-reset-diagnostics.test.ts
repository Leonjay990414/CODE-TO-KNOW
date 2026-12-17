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
