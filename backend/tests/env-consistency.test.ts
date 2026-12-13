import { describe, it, expect } from 'vitest';
import {
  resolveEnvironmentIdentitySummary,
  validateDevelopmentEnvironmentConsistency,
  env,
} from '../src/config/env.js';

describe('Environment Identity Summary & Startup Consistency Checks', () => {
  it('identifies local-development profile accurately without exposing credentials', () => {
    const summary = resolveEnvironmentIdentitySummary({
      ...env,
      NODE_ENV: 'development',
      DATABASE_URL: 'postgresql://codetoknow:secret@127.0.0.1:5432/code_to_know?schema=public',
      STAGING_SUPABASE_PROJECT_REF: undefined,
      GAS_ENVIRONMENT: undefined,
      EMAIL_PROVIDER: undefined,
    });

    expect(summary.environmentProfile).toBe('local-development');
    expect(summary.dbTarget).toBe('local-docker');
    expect(summary.dbHost).toBe('127.0.0.1');
    expect(summary.dbPort).toBe('5432');
    expect(summary.dbName).toBe('code_to_know');
    expect(summary.supabaseProjectRef).toBeNull();
    expect(summary.emailProvider).toBe('console');
  });

  it('distinguishes Supabase Staging from Supabase Production cleanly', () => {
    const stagingSummary = resolveEnvironmentIdentitySummary({
      ...env,
      NODE_ENV: 'production',
      DATABASE_URL:
        'postgresql://app_runtime.jgtmtlrckujfkcyoheqy:pw@aws-0-ap-southeast-2.pooler.supabase.com:6543/postgres?sslmode=require',
      STAGING_SUPABASE_PROJECT_REF: 'jgtmtlrckujfkcyoheqy',
      GAS_ENVIRONMENT: 'staging',
      EMAIL_PROVIDER: 'gas',
    });

    expect(stagingSummary.environmentProfile).toBe('staging');
    expect(stagingSummary.dbTarget).toBe('supabase-staging');
    expect(stagingSummary.supabaseProjectRef).toBe('jgtmtlrckujfkcyoheqy');

    const prodSummary = resolveEnvironmentIdentitySummary({
      ...env,
      NODE_ENV: 'production',
      DATABASE_URL:
        'postgresql://app_runtime.ypibmyfxfhsyfdwxprpi:pw@aws-0-ap-southeast-2.pooler.supabase.com:6543/postgres?sslmode=require',
      STAGING_SUPABASE_PROJECT_REF: undefined,
      GAS_ENVIRONMENT: 'production',
      EMAIL_PROVIDER: 'gas',
    });

    expect(prodSummary.environmentProfile).toBe('production');
    expect(prodSummary.dbTarget).toBe('supabase-production');
    expect(prodSummary.supabaseProjectRef).toBe('ypibmyfxfhsyfdwxprpi');
  });

  it('rejects cross-environment leaks in development mode fail-closed', () => {
    expect(() =>
      validateDevelopmentEnvironmentConsistency({
        ...env,
        NODE_ENV: 'development',
        STAGING_SUPABASE_PROJECT_REF: 'jgtmtlrckujfkcyoheqy',
      })
    ).toThrow(/STAGING_SUPABASE_PROJECT_REF/);

    expect(() =>
      validateDevelopmentEnvironmentConsistency({
        ...env,
        NODE_ENV: 'development',
        DATABASE_URL: 'postgresql://postgres:pw@db.ypibmyfxfhsyfdwxprpi.supabase.co:5432/postgres',
      })
    ).toThrow(/Supabase/);

    expect(() =>
      validateDevelopmentEnvironmentConsistency({
        ...env,
        NODE_ENV: 'development',
        FRONTEND_URL: 'https://code-to-know-web.onrender.com',
      })
    ).toThrow(/FRONTEND_URL/);

    expect(() =>
      validateDevelopmentEnvironmentConsistency({
        ...env,
        NODE_ENV: 'development',
        GAS_ENVIRONMENT: 'production',
      })
    ).toThrow(/GAS_ENVIRONMENT=production/);
  });
});
