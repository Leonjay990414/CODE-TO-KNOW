import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import crypto from 'node:crypto';
import {
  buildStagingVerifyClientConfig,
  connectWithSupavisorRetry,
} from '../src/config/staging-verify-config.js';
import { APPROVED_PROD_PROJECT_REF } from '../src/config/db-validation.js';

describe('STAGING-DB-VERIFY-04: Same-Session Credential Handoff & Supavisor Cache Retry', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    process.env = { ...originalEnv };
    process.env.STAGING_SUPABASE_PROJECT_REF = 'jgtmtlrckujfkcyoheqy';
    process.env.STAGING_SUPABASE_POOLER_HOST = 'aws-1-ap-northeast-1.pooler.supabase.com';
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  it('[V04-01] prefers in-memory STAGING_APP_RUNTIME_PASSWORD verbatim (preserving all special chars) over stale URL password', () => {
    const freshSpecialPassword = `Fresh!@#%$^&*()' +~2026`;
    const envMap: NodeJS.ProcessEnv = {
      ...process.env,
      DATABASE_URL:
        'postgresql://app_runtime.jgtmtlrckujfkcyoheqy:STALE_OLD_PASSWORD@aws-1-ap-northeast-1.pooler.supabase.com:5432/postgres?sslmode=verify-full',
      STAGING_APP_RUNTIME_PASSWORD: freshSpecialPassword,
    };

    const result = buildStagingVerifyClientConfig(envMap);
    expect(result.authSource).toBe('in-memory STAGING_APP_RUNTIME_PASSWORD');
    expect(result.clientConfig.host).toBe('aws-1-ap-northeast-1.pooler.supabase.com');
    expect(result.clientConfig.port).toBe(5432);
    expect(result.clientConfig.user).toBe('app_runtime.jgtmtlrckujfkcyoheqy');
    expect(result.clientConfig.database).toBe('postgres');
    expect(result.clientConfig.password).toBe(freshSpecialPassword);
    expect((result.clientConfig as any).connectionString).toBeUndefined();

    const ssl = result.clientConfig.ssl as any;
    expect(ssl.rejectUnauthorized).toBe(true);
    expect(ssl.servername).toBe('aws-1-ap-northeast-1.pooler.supabase.com');
    expect(ssl.checkServerIdentity).toBeUndefined();
    const x509 = new crypto.X509Certificate(ssl.ca);
    expect(x509.subject).toContain('CN=Supabase Root 2021 CA');
  });

  it('[V04-02] falls back to decoded DATABASE_URL password when STAGING_APP_RUNTIME_PASSWORD is absent', () => {
    const rawPw = 'Fallback@Pass#2026!';
    const envMap: NodeJS.ProcessEnv = {
      ...process.env,
      DATABASE_URL: `postgresql://app_runtime.jgtmtlrckujfkcyoheqy:${encodeURIComponent(rawPw)}@aws-1-ap-northeast-1.pooler.supabase.com:5432/postgres?sslmode=verify-full`,
    };
    delete envMap.STAGING_APP_RUNTIME_PASSWORD;

    const result = buildStagingVerifyClientConfig(envMap);
    expect(result.authSource).toBe('DATABASE_URL');
    expect(result.clientConfig.password).toBe(rawPw);
  });

  it('[V04-03] permanently blocks Production Supabase Ref even when STAGING_APP_RUNTIME_PASSWORD is set', () => {
    process.env.STAGING_SUPABASE_PROJECT_REF = APPROVED_PROD_PROJECT_REF;
    const envMap: NodeJS.ProcessEnv = {
      ...process.env,
      DATABASE_URL: `postgresql://app_runtime.${APPROVED_PROD_PROJECT_REF}:secret@aws-0-ap-southeast-2.pooler.supabase.com:5432/postgres?sslmode=verify-full`,
      STAGING_APP_RUNTIME_PASSWORD: 'any-password',
    };

    expect(() => buildStagingVerifyClientConfig(envMap)).toThrowError(/AUTH-03|Production/i);
  });

  it('[V04-04] retries on 28P01 right after password reset and succeeds once Supavisor cache syncs', async () => {
    let calls = 0;
    const sleeps: number[] = [];
    const retryLogs: number[] = [];

    const client = await connectWithSupavisorRetry(
      () => {
        const idx = ++calls;
        return {
          connect: vi.fn(async () => {
            if (idx <= 2) {
              const err: any = new Error('password authentication failed for user "app_runtime"');
              err.code = '28P01';
              throw err;
            }
          }),
          end: vi.fn(async () => {}),
        };
      },
      {
        afterPasswordReset: true,
        backoffMs: [5000, 10000, 15000],
        sleep: async (ms) => {
          sleeps.push(ms);
        },
        onRetry: (attempt) => {
          retryLogs.push(attempt);
        },
      }
    );

    expect(client).toBeDefined();
    expect(calls).toBe(3);
    expect(sleeps).toEqual([5000, 10000]);
    expect(retryLogs).toEqual([2, 3]);
  });

  it('[V04-05] does NOT retry non-28P01 errors (e.g. TLS failure) and does NOT retry when afterPasswordReset is false', async () => {
    let tlsCalls = 0;
    await expect(
      connectWithSupavisorRetry(
        () => {
          tlsCalls++;
          return {
            connect: vi.fn(async () => {
              throw new Error('self-signed certificate in certificate chain');
            }),
            end: vi.fn(async () => {}),
          };
        },
        {
          afterPasswordReset: true,
          backoffMs: [5000, 10000],
          sleep: async () => {},
        }
      )
    ).rejects.toThrowError(/self-signed certificate/);
    expect(tlsCalls).toBe(1);

    let noResetCalls = 0;
    await expect(
      connectWithSupavisorRetry(
        () => {
          noResetCalls++;
          return {
            connect: vi.fn(async () => {
              const err: any = new Error('password authentication failed for user "app_runtime"');
              err.code = '28P01';
              throw err;
            }),
            end: vi.fn(async () => {}),
          };
        },
        {
          afterPasswordReset: false,
          backoffMs: [5000, 10000],
          sleep: async () => {},
        }
      )
    ).rejects.toThrowError(/password authentication failed/);
    expect(noResetCalls).toBe(1);
  });
});
