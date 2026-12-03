import type pg from 'pg';
import {
  APPROVED_PROD_PROJECT_REF,
  getApprovedStagingProjectRef,
  validateCloudRuntimeDatabaseUrl,
} from './db-validation.js';
import { loadSupabaseCaCertificate } from './supabase-ca.js';

export interface StagingVerifyClientResult {
  stagingRef: string;
  host: string;
  port: number;
  authSource: 'in-memory STAGING_APP_RUNTIME_PASSWORD' | 'DATABASE_URL';
  clientConfig: pg.ClientConfig;
}

/**
 * Builds a strict-TLS, discrete-field pg.ClientConfig for Supabase Staging DB verification.
 *
 * Security & correctness guarantees (STAGING-DB-VERIFY-04):
 * 1. Enforces STAGING_SUPABASE_PROJECT_REF !== Production Ref (AUTH-03).
 * 2. Validates DATABASE_URL via validateCloudRuntimeDatabaseUrl() (host, role=app_runtime, db=postgres, sslmode).
 * 3. Uses discrete `{ host, port, user, database, password, ssl }` so neither `pg-connection-string`
 *    can overwrite `ssl.ca` nor URL percent-encoding edge cases can distort special-character passwords.
 * 4. Prefers ephemeral in-memory `STAGING_APP_RUNTIME_PASSWORD` (same-session handoff from bootstrapper)
 *    without writing secrets to disk, CLI args, or logs.
 */
export function buildStagingVerifyClientConfig(
  envMap: NodeJS.ProcessEnv = process.env
): StagingVerifyClientResult {
  const stagingRef = getApprovedStagingProjectRef();
  if (!stagingRef) {
    throw new Error(
      '[VERIFY STAGING DB ERROR] 必須先設定 STAGING_SUPABASE_PROJECT_REF 環境變數（且嚴禁等於 Production Ref）。'
    );
  }
  if (stagingRef === APPROVED_PROD_PROJECT_REF) {
    throw new Error('[AUTH-03 BLOCK] 嚴禁針對 Production Supabase 執行驗證！');
  }

  const validatedUrl = validateCloudRuntimeDatabaseUrl(envMap.DATABASE_URL);
  const parsed = new URL(validatedUrl);
  const caCert = loadSupabaseCaCertificate(envMap.SUPABASE_CA_CERT_PATH);

  const ephemeralPassword = envMap.STAGING_APP_RUNTIME_PASSWORD;
  const hasEphemeralPassword = typeof ephemeralPassword === 'string' && ephemeralPassword.length > 0;
  const effectivePassword = hasEphemeralPassword
    ? ephemeralPassword
    : decodeURIComponent(parsed.password || '');

  const host = parsed.hostname;
  const port = Number(parsed.port || '5432');
  const user = decodeURIComponent(parsed.username);
  const database = decodeURIComponent(parsed.pathname.replace(/^\//, ''));

  return {
    stagingRef,
    host,
    port,
    authSource: hasEphemeralPassword ? 'in-memory STAGING_APP_RUNTIME_PASSWORD' : 'DATABASE_URL',
    clientConfig: {
      host,
      port,
      user,
      database,
      password: effectivePassword,
      ssl: {
        rejectUnauthorized: true,
        ca: caCert,
        servername: host,
      },
    },
  };
}

export function isPasswordAuthError(err: unknown): boolean {
  const code = (err as any)?.code;
  const msg = err instanceof Error ? err.message : String(err ?? '');
  return code === '28P01' || /password authentication failed/i.test(msg);
}

/**
 * Connects with bounded retry ONLY on 28P01 right after a confirmed password rotation,
 * handling Supabase Supavisor's brief in-memory auth cache propagation window.
 */
export async function connectWithSupavisorRetry<TClient extends { connect: () => Promise<void>; end: () => Promise<void> }>(
  createClient: () => TClient,
  options: {
    afterPasswordReset: boolean;
    backoffMs?: number[];
    sleep?: (ms: number) => Promise<void>;
    onRetry?: (attempt: number, maxAttempts: number, waitMs: number) => void;
  }
): Promise<TClient> {
  const backoff = options.afterPasswordReset
    ? (options.backoffMs ?? [5000, 10000, 15000, 20000, 25000])
    : [];
  const maxAttempts = 1 + backoff.length;
  const sleep = options.sleep ?? ((ms: number) => new Promise((resolve) => setTimeout(resolve, ms)));

  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const client = createClient();
    try {
      await client.connect();
      return client;
    } catch (err) {
      await client.end().catch(() => {});
      lastError = err;
      const canRetry = options.afterPasswordReset && isPasswordAuthError(err) && attempt < maxAttempts;
      if (!canRetry) {
        throw err;
      }
      const waitMs = backoff[attempt - 1];
      options.onRetry?.(attempt + 1, maxAttempts, waitMs);
      await sleep(waitMs);
    }
  }
  throw lastError;
}
