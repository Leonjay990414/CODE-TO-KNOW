import { app } from './app.js';
import { env, resolveEnvironmentIdentitySummary } from './config/env.js';
import { prisma, drainDatabasePool, verifyDatabaseConnectionWithRetry } from './config/database.js';
import { persistentEmailService } from './services/persistent-email.service.js';
import { runStartupAdminBootstrapIfEnabled } from './modules/auth/admin-bootstrap.service.js';
import { purgeExpiredAnalytics } from './modules/analytics/analytics.service.js';
import { logSafeError } from './utils/redaction.js';

let emailQueueSweepTimer: ReturnType<typeof setInterval> | null = null;
let analyticsRetentionTimer: ReturnType<typeof setInterval> | null = null;

export function startEmailQueueWorker(intervalMs: number = env.EMAIL_QUEUE_SWEEP_INTERVAL_MS): void {
  if (emailQueueSweepTimer || env.NODE_ENV === 'test' || intervalMs <= 0) {
    return;
  }
  const safeInterval = Math.max(intervalMs, 30_000);
  emailQueueSweepTimer = setInterval(async () => {
    try {
      await persistentEmailService.processDueQueue(10);
    } catch (err) {
      logSafeError('[CTK-EMAIL-01] Background queue sweep error:', err);
    }
  }, safeInterval);
  emailQueueSweepTimer.unref();
}

export function stopEmailQueueWorker(): void {
  if (emailQueueSweepTimer) {
    clearInterval(emailQueueSweepTimer);
    emailQueueSweepTimer = null;
  }
}

export function startAnalyticsRetentionWorker(intervalMs: number = 12 * 60 * 60 * 1000): void {
  if (analyticsRetentionTimer || env.NODE_ENV === 'test' || intervalMs <= 0) {
    return;
  }
  const safeInterval = Math.max(intervalMs, 60_000);
  analyticsRetentionTimer = setInterval(async () => {
    try {
      await purgeExpiredAnalytics(undefined, 'SYSTEM_RETENTION_WORKER');
    } catch (err) {
      logSafeError('[CTK-ANALYTICS-RETENTION] Scheduled purge error:', err);
    }
  }, safeInterval);
  analyticsRetentionTimer.unref();
}

export function stopAnalyticsRetentionWorker(): void {
  if (analyticsRetentionTimer) {
    clearInterval(analyticsRetentionTimer);
    analyticsRetentionTimer = null;
  }
}

export const server = app.listen(env.PORT, () => {
  const identity = resolveEnvironmentIdentitySummary(env);
  console.log(`===============================================`);
  console.log(`🚀 CODE TO KNOW (碼上學) 後端 API 服務啟動`);
  console.log(`📡 監聽通訊埠: http://localhost:${env.PORT}`);
  console.log(`🌍 環境模式: ${env.NODE_ENV} (${identity.environmentProfile})`);
  console.log(
    `🗄️ 資料庫目標: ${identity.dbTarget} (${identity.dbHost || 'unknown'}:${identity.dbPort || '5432'}/${identity.dbName || 'unknown'}${identity.supabaseProjectRef ? `, ref=${identity.supabaseProjectRef}` : ''})`
  );
  console.log(
    `✉️ 郵件通道: ${identity.emailProvider}${identity.gasEnvironment ? ` (GAS_ENV=${identity.gasEnvironment})` : ''}`
  );
  console.log(`🔒 CORS 來源允許: ${env.CORS_ORIGIN}`);
  console.log(`===============================================`);
  startEmailQueueWorker();
  startAnalyticsRetentionWorker();
  if (env.NODE_ENV !== 'test') {
    void verifyDatabaseConnectionWithRetry({ maxAttempts: 3, baseDelayMs: 500 }).then(async (probe) => {
      if (probe.connected) {
        console.log(`[DATABASE] PostgreSQL connectivity verified (attempts=${probe.attempts}).`);
        await runStartupAdminBootstrapIfEnabled(env);
      } else {
        console.error(
          `[DATABASE] Initial connectivity probe failed after ${probe.attempts} attempts; continuing with degraded/recovery mode.`
        );
      }
    });
  }
});

/**
 * Disconnects Prisma and drains pg.Pool safely without exposing raw credentials.
 */
export async function disconnectDatabaseOnShutdown(): Promise<boolean> {
  stopEmailQueueWorker();
  stopAnalyticsRetentionWorker();
  try {
    await prisma.$disconnect();
    await drainDatabasePool?.();
    console.log('PostgreSQL 資料庫連線已安全斷開。');
    return true;
  } catch (err) {
    logSafeError('關閉資料庫連線時發生錯誤:', err);
    return false;
  }
}

// Graceful shutdown handlers
export async function gracefulShutdown(signal: string) {
  console.log(`\n收到 ${signal} 訊號，正在優雅關閉伺服器...`);
  server.close(async () => {
    const ok = await disconnectDatabaseOnShutdown();
    process.exit(ok ? 0 : 1);
  });

  // Force shutdown after timeout
  setTimeout(() => {
    console.error('強制終止逾時，伺服器緊急結束。');
    process.exit(1);
  }, 10000);
}

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));
