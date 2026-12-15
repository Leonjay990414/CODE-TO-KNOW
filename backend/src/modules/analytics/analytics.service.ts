import { z } from 'zod';
import { prisma } from '../../config/database.js';
import { hashToken } from '../../utils/tokens.js';
import { logAuditEvent } from '../../utils/audit.js';

export const COOKIE_POLICY_VERSION = '2026-12-15';
export const DEFAULT_ANALYTICS_RETENTION_DAYS = 90;

export const ALLOWED_EVENT_TYPES = [
  'page_view',
  'feature_use',
  'navigation_flow',
  'operation_outcome',
  'audio_playback',
  'system_error',
  'learning_trend',
] as const;

export type AnalyticsEventType = (typeof ALLOWED_EVENT_TYPES)[number];

export const consentSchema = z.object({
  consentVersion: z.string().min(1).max(32).default(COOKIE_POLICY_VERSION),
  consentClientId: z.string().min(4).max(128).optional(),
  analyticsAccepted: z.boolean().default(false),
  preferenceAccepted: z.boolean().default(false),
  learningInsightsAccepted: z.boolean().default(false),
  withdrawn: z.boolean().optional().default(false),
});

export const analyticsEventSchema = z.object({
  eventType: z.enum(ALLOWED_EVENT_TYPES),
  featureKey: z.string().min(1).max(96),
  pagePath: z.string().min(1).max(160),
  outcome: z.enum(['SUCCESS', 'FAILURE']).default('SUCCESS'),
  deviceCategory: z.enum(['desktop', 'mobile', 'tablet']).default('desktop'),
  durationMs: z.number().int().min(0).max(3_600_000).optional(),
  errorCode: z.string().min(1).max(64).optional(),
  consentClientId: z.string().min(4).max(128).optional(),
  consent: z.object({
    analyticsAccepted: z.boolean().default(false),
    learningInsightsAccepted: z.boolean().default(false),
  }),
});

export interface CookieInventoryItem {
  name: string;
  category: 'CTK Essential' | 'CTK Preference' | 'CTK Analytics' | 'CTK Learning Insights';
  classification: 'Functionality & Security' | 'Personalization' | 'Analytics';
  party: 'First-Party';
  storageType: 'HTTP Cookie' | 'LocalStorage' | 'SessionStorage';
  purpose: string;
  essential: boolean;
  requiresConsent: boolean;
  lifespan: string;
  httpOnly: boolean | 'N/A';
  secure: string;
  sameSite: string;
  canReject: boolean;
}

export function getCookieCatalog(): {
  policyVersion: string;
  retentionDays: number;
  unusedCategories: Array<{ category: string; status: string; note: string }>;
  inventory: CookieInventoryItem[];
} {
  return {
    policyVersion: COOKIE_POLICY_VERSION,
    retentionDays: DEFAULT_ANALYTICS_RETENTION_DAYS,
    unusedCategories: [
      {
        category: 'Advertising / Marketing Cookies',
        status: 'UNUSED',
        note: 'CODE TO KNOW 未使用任何廣告、再行銷（Retargeting）或跨站追蹤 Cookie。',
      },
      {
        category: 'Third-Party Analytics (Google Analytics / Meta Pixel)',
        status: 'UNUSED',
        note: '本平台未串接 Google Analytics、Meta Pixel 或任何第三方商業追蹤腳本。',
      },
    ],
    inventory: [
      {
        name: 'code_to_know_session',
        category: 'CTK Essential',
        classification: 'Functionality & Security',
        party: 'First-Party',
        storageType: 'HTTP Cookie',
        purpose: '維持使用者登入狀態與伺服器端 Session 驗證',
        essential: true,
        requiresConsent: false,
        lifespan: '7 天（剩餘不足 50% 時自動滑動續期）',
        httpOnly: true,
        secure: '正式環境為 true（Secure）；本機 HTTP 開發環境依連線協定調整',
        sameSite: '依環境設定為 Lax 或 None（跨子網域部署時搭配 Secure）',
        canReject: false,
      },
      {
        name: 'XSRF-TOKEN',
        category: 'CTK Essential',
        classification: 'Functionality & Security',
        party: 'First-Party',
        storageType: 'HTTP Cookie',
        purpose: '跨站請求偽造（CSRF）雙重驗證防護權杖',
        essential: true,
        requiresConsent: false,
        lifespan: 'Session（瀏覽器關閉後清除或於請求時更新）',
        httpOnly: false,
        secure: '正式環境為 true（Secure）',
        sameSite: '依環境設定為 Lax 或 None',
        canReject: false,
      },
      {
        name: 'ctk_cookie_consent_v1',
        category: 'CTK Essential',
        classification: 'Functionality & Security',
        party: 'First-Party',
        storageType: 'LocalStorage',
        purpose: '儲存您的 Cookie 同意版本、四類同意選項與決定時間',
        essential: true,
        requiresConsent: false,
        lifespan: '永久保存於本機瀏覽器，直到使用者清除或撤回變更',
        httpOnly: 'N/A',
        secure: '僅存於使用者瀏覽器本機，不隨跨站請求傳送',
        sameSite: 'N/A（受瀏覽器同源政策保護）',
        canReject: false,
      },
      {
        name: 'ctk_intended_route',
        category: 'CTK Essential',
        classification: 'Functionality & Security',
        party: 'First-Party',
        storageType: 'SessionStorage',
        purpose: '暫存登入前欲前往的頁面路徑，登入後自動導回',
        essential: true,
        requiresConsent: false,
        lifespan: '單次瀏覽器分頁工作階段（關閉分頁即清除）',
        httpOnly: 'N/A',
        secure: '僅存於本機瀏覽器 SessionStorage',
        sameSite: 'N/A',
        canReject: false,
      },
      {
        name: 'ctk_demo_user',
        category: 'CTK Preference',
        classification: 'Personalization',
        party: 'First-Party',
        storageType: 'LocalStorage',
        purpose: '靜態展示模式下的角色體驗切換與介面顯示偏好',
        essential: false,
        requiresConsent: true,
        lifespan: '保存於本機瀏覽器，關閉偏好同意或清除瀏覽資料即停止寫入',
        httpOnly: 'N/A',
        secure: '僅存於本機瀏覽器',
        sameSite: 'N/A',
        canReject: true,
      },
      {
        name: 'ctk_analytics_client_id',
        category: 'CTK Analytics',
        classification: 'Analytics',
        party: 'First-Party',
        storageType: 'LocalStorage',
        purpose: '僅於同意 CTK Analytics 時產生去識別化瀏覽器代碼，用於統計頁面瀏覽、音訊播放成功率與系統錯誤趨勢（後端再經單向雜湊，不識別個人身分）',
        essential: false,
        requiresConsent: true,
        lifespan: '最長 90 天（事件原始資料於資料庫保留 90 天後可自動／排程清除；撤回同意即刪除本機代碼）',
        httpOnly: 'N/A',
        secure: '僅存於本機瀏覽器，後端另以 SHA-256 雜湊處理',
        sameSite: 'N/A',
        canReject: true,
      },
    ],
  };
}

function sanitizePathOrKey(value: string, maxLen: number): string {
  // Strip query parameters or anything resembling email/tokens
  const withoutQuery = value.split('?')[0].trim();
  const scrubbed = withoutQuery
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[redacted-email]')
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, '[redacted-token]');
  return scrubbed.slice(0, maxLen) || 'unknown';
}

export async function recordCookieConsent(
  rawInput: z.infer<typeof consentSchema>,
  userId?: string | null
) {
  const input = consentSchema.parse(rawInput);

  const analyticsAccepted = input.withdrawn ? false : input.analyticsAccepted;
  const preferenceAccepted = input.withdrawn ? false : input.preferenceAccepted;
  const learningInsightsAccepted = input.withdrawn ? false : input.learningInsightsAccepted;

  let status: 'GRANTED' | 'PARTIAL' | 'ESSENTIAL_ONLY' | 'WITHDRAWN' = 'ESSENTIAL_ONLY';
  if (input.withdrawn) {
    status = 'WITHDRAWN';
  } else if (analyticsAccepted && preferenceAccepted && learningInsightsAccepted) {
    status = 'GRANTED';
  } else if (analyticsAccepted || preferenceAccepted || learningInsightsAccepted) {
    status = 'PARTIAL';
  }

  const consentClientIdHash = input.consentClientId ? hashToken(input.consentClientId).slice(0, 64) : null;

  const created = await prisma.cookieConsent.create({
    data: {
      consentClientId: consentClientIdHash,
      userId: userId || null,
      consentVersion: input.consentVersion,
      essentialAccepted: true,
      analyticsAccepted,
      preferenceAccepted,
      learningInsightsAccepted,
      status,
    },
  });

  return created;
}

export async function ingestAnalyticsEvent(
  rawInput: z.infer<typeof analyticsEventSchema>,
  userId?: string | null
) {
  const input = analyticsEventSchema.parse(rawInput);
  const consentCategory =
    input.eventType === 'learning_trend' ? 'CTK_LEARNING_INSIGHTS' : 'CTK_ANALYTICS';

  const hasClientConsent =
    consentCategory === 'CTK_LEARNING_INSIGHTS'
      ? input.consent.learningInsightsAccepted
      : input.consent.analyticsAccepted;

  const anonymousHash = input.consentClientId ? hashToken(input.consentClientId).slice(0, 64) : null;

  if (!hasClientConsent || (!anonymousHash && !userId)) {
    return {
      accepted: false as const,
      reason: 'CONSENT_REQUIRED' as const,
      consentCategory,
    };
  }

  // Server-side verification with strict sender binding:
  // - Authenticated user: matches their own userId OR their own pre-login anonymous consentClientId (userId: null).
  //   Never allows borrowing another authenticated user's consentClientId.
  // - Guest user: strictly matches anonymous consent (consentClientId + userId: null).
  const consentWhere = userId
    ? anonymousHash
      ? { OR: [{ userId }, { consentClientId: anonymousHash, userId: null }] }
      : { userId }
    : { consentClientId: anonymousHash!, userId: null };

  const latestConsent = await prisma.cookieConsent.findFirst({
    where: consentWhere,
    orderBy: { createdAt: 'desc' },
  });

  if (latestConsent && latestConsent.userId && userId && latestConsent.userId !== userId) {
    return {
      accepted: false as const,
      reason: 'CONSENT_REQUIRED' as const,
      consentCategory,
    };
  }

  const serverHasConsent =
    Boolean(latestConsent) &&
    latestConsent!.status !== 'WITHDRAWN' &&
    (consentCategory === 'CTK_LEARNING_INSIGHTS'
      ? Boolean(latestConsent!.learningInsightsAccepted)
      : Boolean(latestConsent!.analyticsAccepted));

  if (!serverHasConsent) {
    return {
      accepted: false as const,
      reason: 'CONSENT_REQUIRED' as const,
      consentCategory,
    };
  }

  const featureKey = sanitizePathOrKey(input.featureKey, 96);
  const pagePath = sanitizePathOrKey(input.pagePath, 160);
  const errorCode = input.errorCode ? sanitizePathOrKey(input.errorCode, 64) : null;

  const now = new Date();
  const retentionUntil = new Date(now.getTime() + DEFAULT_ANALYTICS_RETENTION_DAYS * 86_400_000);
  const summaryDate = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));

  const created = await prisma.analyticsEvent.create({
    data: {
      eventType: input.eventType,
      consentCategory,
      featureKey,
      pagePath,
      outcome: input.outcome,
      deviceCategory: input.deviceCategory,
      durationMs: input.durationMs ?? null,
      errorCode,
      anonymousHash,
      retentionUntil,
    },
  });

  await prisma.analyticsDailySummary.upsert({
    where: {
      summaryDate_eventType_featureKey_pagePath_deviceCategory: {
        summaryDate,
        eventType: input.eventType,
        featureKey,
        pagePath,
        deviceCategory: input.deviceCategory,
      },
    },
    update: {
      successCount: { increment: input.outcome === 'SUCCESS' ? 1 : 0 },
      failureCount: { increment: input.outcome === 'FAILURE' ? 1 : 0 },
      totalCount: { increment: 1 },
    },
    create: {
      summaryDate,
      eventType: input.eventType,
      featureKey,
      pagePath,
      deviceCategory: input.deviceCategory,
      successCount: input.outcome === 'SUCCESS' ? 1 : 0,
      failureCount: input.outcome === 'FAILURE' ? 1 : 0,
      totalCount: 1,
    },
  });

  return {
    accepted: true as const,
    id: created.id,
    consentCategory,
    retentionUntil: created.retentionUntil,
  };
}

export async function getAdminAnalyticsSummary(days: 1 | 7 | 30, actorUserId: string) {
  const now = new Date();
  const startOfTodayUtc = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const since7d = new Date(now.getTime() - 7 * 86_400_000);
  const since30d = new Date(now.getTime() - 30 * 86_400_000);
  const windowStart =
    days === 1 ? startOfTodayUtc : days === 7 ? since7d : since30d;

  // Record admin access audit log via unified sanitized entry point
  await logAuditEvent(null, 'ADMIN_ANALYTICS_VIEWED', actorUserId, { days });

  const [todayCount, last7DaysCount, last30DaysCount, windowEvents, consentRecords, retentionLogs] =
    await Promise.all([
      prisma.analyticsEvent.count({ where: { createdAt: { gte: startOfTodayUtc } } }),
      prisma.analyticsEvent.count({ where: { createdAt: { gte: since7d } } }),
      prisma.analyticsEvent.count({ where: { createdAt: { gte: since30d } } }),
      prisma.analyticsEvent.findMany({
        where: { createdAt: { gte: windowStart } },
        select: {
          eventType: true,
          featureKey: true,
          pagePath: true,
          outcome: true,
          deviceCategory: true,
          createdAt: true,
        },
        orderBy: { createdAt: 'desc' },
        take: 5000,
      }),
      prisma.cookieConsent.groupBy({
        by: ['status'],
        _count: { _all: true },
      }),
      prisma.analyticsRetentionLog.findMany({
        orderBy: { createdAt: 'desc' },
        take: 10,
      }),
    ]);

  const pageMap = new Map<string, number>();
  const featureMap = new Map<string, { total: number; success: number; failure: number }>();
  const learningMap = new Map<string, number>();
  const errorDailyMap = new Map<string, number>();
  const deviceBreakdown = { desktop: 0, mobile: 0, tablet: 0 };
  let audioSuccess = 0;
  let audioFailure = 0;

  for (const ev of windowEvents) {
    if (ev.deviceCategory === 'mobile') deviceBreakdown.mobile += 1;
    else if (ev.deviceCategory === 'tablet') deviceBreakdown.tablet += 1;
    else deviceBreakdown.desktop += 1;

    if (ev.eventType === 'page_view') {
      pageMap.set(ev.pagePath, (pageMap.get(ev.pagePath) ?? 0) + 1);
    }

    const feat = featureMap.get(ev.featureKey) ?? { total: 0, success: 0, failure: 0 };
    feat.total += 1;
    if (ev.outcome === 'FAILURE') feat.failure += 1;
    else feat.success += 1;
    featureMap.set(ev.featureKey, feat);

    if (ev.eventType === 'audio_playback') {
      if (ev.outcome === 'FAILURE') audioFailure += 1;
      else audioSuccess += 1;
    }

    if (ev.eventType === 'learning_trend') {
      learningMap.set(ev.featureKey, (learningMap.get(ev.featureKey) ?? 0) + 1);
    }

    if (ev.eventType === 'system_error' || ev.outcome === 'FAILURE') {
      const dayKey = ev.createdAt.toISOString().slice(0, 10);
      errorDailyMap.set(dayKey, (errorDailyMap.get(dayKey) ?? 0) + 1);
    }
  }

  const topPages = Array.from(pageMap.entries())
    .map(([pagePath, count]) => ({ pagePath, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 10);

  const topFeatures = Array.from(featureMap.entries())
    .map(([featureKey, stats]) => ({ featureKey, ...stats }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 10);

  const learningTrends = Array.from(learningMap.entries())
    .map(([featureKey, count]) => ({ featureKey, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 10);

  const errorTrends = Array.from(errorDailyMap.entries())
    .map(([date, count]) => ({ date, count }))
    .sort((a, b) => a.date.localeCompare(b.date));

  const audioTotal = audioSuccess + audioFailure;

  return {
    days,
    policyVersion: COOKIE_POLICY_VERSION,
    retentionDays: DEFAULT_ANALYTICS_RETENTION_DAYS,
    windowTotals: {
      today: todayCount,
      last7Days: last7DaysCount,
      last30Days: last30DaysCount,
      selectedWindowEvents: windowEvents.length,
    },
    topPages,
    topFeatures,
    audioPlayback: {
      total: audioTotal,
      successCount: audioSuccess,
      failureCount: audioFailure,
      successRate: audioTotal > 0 ? Math.round((audioSuccess / audioTotal) * 1000) / 10 : null,
    },
    errorTrends,
    deviceBreakdown,
    learningTrends,
    consentStats: consentRecords.map((item) => ({
      status: item.status,
      count: item._count._all,
    })),
    retentionLogs,
  };
}

let retentionPurgeInFlight = false;

export async function purgeExpiredAnalytics(
  retentionDays: number | undefined,
  actorUserId: string
) {
  const now = new Date();
  const cutoffDate =
    typeof retentionDays === 'number'
      ? new Date(now.getTime() - retentionDays * 86_400_000)
      : now;

  if (retentionPurgeInFlight) {
    return {
      skipped: true as const,
      reason: 'CONCURRENT_PURGE_IN_PROGRESS' as const,
      deletedEventsCount: 0,
      cutoffDate,
    };
  }

  retentionPurgeInFlight = true;
  try {
    const deleteWhere =
      typeof retentionDays === 'number'
        ? { createdAt: { lt: cutoffDate } }
        : { retentionUntil: { lt: now } };

    const deleted = await prisma.analyticsEvent.deleteMany({
      where: deleteWhere,
    });

    const log = await prisma.analyticsRetentionLog.create({
      data: {
        deletedEventsCount: deleted.count,
        cutoffDate,
        executedBy: actorUserId,
        note:
          typeof retentionDays === 'number'
            ? `管理員手動清理超過 ${retentionDays} 天之分析事件`
            : '依預設保存期限（retentionUntil）清理到期分析事件',
      },
    });

    await logAuditEvent(null, 'ADMIN_ANALYTICS_RETENTION_PURGE', actorUserId, {
      deletedEventsCount: deleted.count,
      cutoffDate: cutoffDate.toISOString(),
    });

    return {
      skipped: false as const,
      deletedEventsCount: deleted.count,
      cutoffDate,
      log,
    };
  } catch (err) {
    const safeMsg = err instanceof Error ? err.message.slice(0, 180) : 'UNKNOWN_PURGE_ERROR';
    try {
      await prisma.analyticsRetentionLog.create({
        data: {
          deletedEventsCount: 0,
          cutoffDate,
          executedBy: actorUserId,
          note: `FAILED: ${safeMsg}`,
        },
      });
      await logAuditEvent(null, 'ADMIN_ANALYTICS_RETENTION_PURGE_FAILED', actorUserId, {
        cutoffDate: cutoffDate.toISOString(),
        error: safeMsg,
      });
    } catch {
      // Preserve original purge error
    }
    throw err;
  } finally {
    retentionPurgeInFlight = false;
  }
}
