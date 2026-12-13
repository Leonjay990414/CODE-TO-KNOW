import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import pg from 'pg';
import { env } from './env.js';
import {
  validateTestDatabaseUrl,
  validateDevelopmentDatabaseUrl,
  validateCloudRuntimeDatabaseUrl,
  isRenderDatabaseDomain,
} from './db-validation.js';
import { loadSupabaseCaCertificate, stripSslQueryParamsForPg } from './supabase-ca.js';
import { logSafeError } from '../utils/redaction.js';

declare global {
  // eslint-disable-next-line no-var
  var __prisma: PrismaClient | undefined;
}

export function resolveProductionSslConfig(rawConnectionString?: string): pg.ConnectionConfig['ssl'] {
  const targetUrl = rawConnectionString || process.env.DATABASE_URL;
  if (targetUrl) {
    try {
      const parsed = new URL(targetUrl);
      if (isRenderDatabaseDomain(parsed.hostname)) {
        // Render PostgreSQL 使用公開信任 CA 憑證（Let's Encrypt / ZeroSSL），
        // 透過 Node.js 系統根憑證庫進行嚴格 TLS 驗證。
        // rejectUnauthorized: true 杜絕中間人攻擊，嚴禁使用 false。
        return {
          rejectUnauthorized: true,
        };
      }
    } catch {
      // 忽略 URL 解析錯誤，後續交由 Supabase CA 檢查邏輯
    }
  }

  const caCert = loadSupabaseCaCertificate(env.SUPABASE_CA_CERT_PATH);

  return {
    rejectUnauthorized: true,
    ca: caCert,
  };
}

function resolveDatabaseConnectionString(): string {
  if (env.NODE_ENV === 'test') {
    if (process.env.TEST_DATABASE_URL && process.env.TEST_DATABASE_URL.trim()) {
      return validateTestDatabaseUrl(process.env.TEST_DATABASE_URL);
    }
    // In unit/smoke test mode without TEST_DATABASE_URL, route to test connection dummy URL
    return 'postgresql://codetoknow:secret@127.0.0.1:5432/code_to_know_test';
  }

  if (env.NODE_ENV === 'production') {
    return validateCloudRuntimeDatabaseUrl(env.DATABASE_URL);
  }

  // Development mode
  return validateDevelopmentDatabaseUrl(env.DATABASE_URL);
}

export function createDatabasePool(): pg.Pool {
  const connectionString = resolveDatabaseConnectionString();
  const isProduction = env.NODE_ENV === 'production';

  const poolConfig: pg.PoolConfig = {
    // In production, strip sslmode query param ONLY AFTER validateCloudRuntimeDatabaseUrl()
    // enforced sslmode=require|verify-ca|verify-full, so node-postgres does not overwrite
    // our explicit ssl: { rejectUnauthorized: true, ca } object with `{}` (TLS-001).
    connectionString: isProduction ? stripSslQueryParamsForPg(connectionString) : connectionString,
    connectionTimeoutMillis: isProduction ? 8000 : 5000,
    idleTimeoutMillis: 20000,
    max: isProduction ? 10 : 15,
    query_timeout: 15000,
    statement_timeout: 15000,
    ...(isProduction ? { ssl: resolveProductionSslConfig(connectionString) } : {}),
  };

  const createdPool = new pg.Pool(poolConfig);

  // Prevent unhandled error events from idle Supavisor / network disconnects crashing Node.js.
  createdPool.on('error', (err) => {
    logSafeError('[DATABASE POOL] Unexpected idle client error (pool will recover):', err);
  });

  return createdPool;
}

const pool = createDatabasePool();
const adapter = new PrismaPg(pool);

export const prisma =
  global.__prisma ||
  new PrismaClient({
    adapter,
    log: env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
  });

if (env.NODE_ENV !== 'production') {
  global.__prisma = prisma;
}

export interface DatabaseRetryOptions {
  maxAttempts?: number;
  baseDelayMs?: number;
  checkFn?: () => Promise<unknown>;
  delayFn?: (ms: number) => Promise<void>;
}

/**
 * Verifies database reachability with bounded exponential backoff retries (never infinite).
 */
export async function verifyDatabaseConnectionWithRetry(
  options: DatabaseRetryOptions = {}
): Promise<{ connected: boolean; attempts: number; lastErrorMessage?: string }> {
  const maxAttempts = Math.max(1, Math.min(options.maxAttempts ?? 3, 5));
  const baseDelayMs = Math.max(0, options.baseDelayMs ?? 300);
  const checkFn = options.checkFn ?? (() => prisma.$queryRaw`SELECT 1`);
  const delayFn =
    options.delayFn ?? ((ms: number) => new Promise((resolve) => setTimeout(resolve, ms)));

  let lastErrorMessage: string | undefined;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      await checkFn();
      return { connected: true, attempts: attempt };
    } catch (err) {
      lastErrorMessage = err instanceof Error ? err.message : 'Database connectivity check failed';
      logSafeError(`[DATABASE] Connectivity attempt ${attempt}/${maxAttempts} failed:`, err);
      if (attempt < maxAttempts && baseDelayMs > 0) {
        const backoffMs = baseDelayMs * Math.pow(2, attempt - 1);
        await delayFn(backoffMs);
      }
    }
  }

  return { connected: false, attempts: maxAttempts, lastErrorMessage };
}

let poolClosed = false;

/**
 * Drains the underlying pg.Pool cleanly (safe to invoke multiple times).
 */
export async function drainDatabasePool(): Promise<void> {
  if (!poolClosed) {
    poolClosed = true;
    await pool.end();
  }
}

/**
 * Cleanly disconnects Prisma and drains the underlying pg.Pool on shutdown.
 */
export async function shutdownDatabasePool(): Promise<void> {
  await prisma.$disconnect();
  await drainDatabasePool();
}

if (env.NODE_ENV !== 'production') {
  global.__prisma = prisma;
}
