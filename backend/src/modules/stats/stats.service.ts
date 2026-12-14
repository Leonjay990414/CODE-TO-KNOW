import crypto from 'crypto';
import { prisma } from '../../config/database.js';
import { logAuditEvent } from '../../utils/audit.js';

export type StatsRange = 'day' | 'week' | 'month';

export interface StatsTimelinePoint {
  key: string;
  label: string;
  visits: number;
  logins: number;
  learning: number;
  newMembers: number;
}

export interface LearningBreakdown {
  theoryUnits: number;
  mockExams: number;
  practicalTasks: number;
  aiSessions: number;
  resourceViews: number;
}

export interface PublicUsageStats {
  range: StatsRange;
  onlineUsersCount: number;
  onlineMembersCount: number;
  uniqueVisitorsCount: number;
  totalVisitsCount: number;
  registeredMembersCount: number;
  totalSuccessfulLoginsCount: number;
  uniqueLearningUsersCount: number;
  totalLearningActionsCount: number;
  learningBreakdown: LearningBreakdown;
  timeline: StatsTimelinePoint[];
  windowMinutes: number;
  visitDedupeMinutes: number;
  updatedAt: string;
}

export interface VisitRecordInput {
  userId?: string;
  visitorId?: string;
  path?: string;
  ipAddress?: string;
  userAgent?: string;
}

export interface VisitRecordResult {
  recorded: boolean;
  deduplicated?: boolean;
  throttled?: boolean;
  ignoredReason?: 'bot';
}

const ONLINE_WINDOW_MS = 5 * 60 * 1000;
const VISIT_DEDUPE_WINDOW_MS = 30 * 60 * 1000;
const HEARTBEAT_THROTTLE_MS = 75 * 1000;
const STATS_CACHE_TTL_MS = 10 * 1000;
const TAIPEI_OFFSET_MS = 8 * 60 * 60 * 1000;

const CRAWLER_UA_PATTERN =
  /bot\b|crawl|spider|slurp|googlebot|bingbot|yandex|baiduspider|duckduckbot|facebookexternalhit|linkedinbot|twitterbot|whatsapp|telegrambot|lighthouse|pagespeed|headlesschrome|phantomjs|uptimerobot|pingdom|render-health-check|curl\/|wget\/|python-requests/i;

export function isLikelyCrawler(userAgent?: string | null): boolean {
  if (!userAgent) return false;
  return CRAWLER_UA_PATTERN.test(userAgent);
}

export function normalizeStatsRange(value: unknown): StatsRange {
  if (value === 'week' || value === 'month') return value;
  return 'day';
}

function sanitizeTelemetryPath(rawPath?: string): string {
  if (!rawPath || typeof rawPath !== 'string') return '/';
  const clean = rawPath.split('?')[0].trim();
  if (!clean.startsWith('/')) return '/';
  return clean.slice(0, 80);
}

function deriveVisitorRef(input: {
  visitorId?: string;
  ipAddress?: string;
  userAgent?: string;
}): string {
  const cleanVisitorId =
    typeof input.visitorId === 'string' ? input.visitorId.trim().slice(0, 128) : '';
  const seed =
    cleanVisitorId.length >= 6
      ? `vid:${cleanVisitorId}`
      : `net:${input.ipAddress || 'unknown'}|${input.userAgent || 'unknown'}`;
  return crypto.createHash('sha256').update(seed).digest('hex').slice(0, 24);
}

function parseDetailsVisitorRef(details: string | null): string | null {
  if (!details) return null;
  try {
    const parsed = JSON.parse(details) as { visitorRef?: unknown; visitorHash?: unknown };
    const candidate = parsed?.visitorRef ?? parsed?.visitorHash;
    if (typeof candidate === 'string' && candidate.length > 0) {
      return candidate;
    }
  } catch {
    // Legacy or plain string details
  }
  return null;
}

function toTaipeiClock(date: Date): Date {
  return new Date(date.getTime() + TAIPEI_OFFSET_MS);
}

function startOfTaipeiDayUtc(date: Date): Date {
  const t = toTaipeiClock(date);
  const utcDayMidnight = Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate());
  return new Date(utcDayMidnight - TAIPEI_OFFSET_MS);
}

function buildBuckets(
  range: StatsRange,
  now: Date
): Array<StatsTimelinePoint & { startMs: number; endMs: number }> {
  const todayStart = startOfTaipeiDayUtc(now);
  const dayMs = 24 * 60 * 60 * 1000;

  if (range === 'day') {
    const buckets: Array<StatsTimelinePoint & { startMs: number; endMs: number }> = [];
    for (let i = 6; i >= 0; i -= 1) {
      const startMs = todayStart.getTime() - i * dayMs;
      const endMs = startMs + dayMs;
      const clock = toTaipeiClock(new Date(startMs));
      const m = String(clock.getUTCMonth() + 1).padStart(2, '0');
      const d = String(clock.getUTCDate()).padStart(2, '0');
      buckets.push({
        key: `${clock.getUTCFullYear()}-${m}-${d}`,
        label: `${m}/${d}`,
        visits: 0,
        logins: 0,
        learning: 0,
        newMembers: 0,
        startMs,
        endMs,
      });
    }
    return buckets;
  }

  if (range === 'week') {
    const buckets: Array<StatsTimelinePoint & { startMs: number; endMs: number }> = [];
    for (let i = 5; i >= 0; i -= 1) {
      const endMs = todayStart.getTime() + dayMs - i * 7 * dayMs;
      const startMs = endMs - 7 * dayMs;
      const clock = toTaipeiClock(new Date(startMs));
      const m = String(clock.getUTCMonth() + 1).padStart(2, '0');
      const d = String(clock.getUTCDate()).padStart(2, '0');
      buckets.push({
        key: `w-${i}-${m}${d}`,
        label: `${m}/${d}週`,
        visits: 0,
        logins: 0,
        learning: 0,
        newMembers: 0,
        startMs,
        endMs,
      });
    }
    return buckets;
  }

  // Month range: last 6 calendar months in Asia/Taipei
  const taipeiNow = toTaipeiClock(now);
  const baseYear = taipeiNow.getUTCFullYear();
  const baseMonth = taipeiNow.getUTCMonth();
  const buckets: Array<StatsTimelinePoint & { startMs: number; endMs: number }> = [];
  for (let i = 5; i >= 0; i -= 1) {
    const monthStartClock = Date.UTC(baseYear, baseMonth - i, 1);
    const nextMonthClock = Date.UTC(baseYear, baseMonth - i + 1, 1);
    const clock = new Date(monthStartClock);
    const y = clock.getUTCFullYear();
    const m = String(clock.getUTCMonth() + 1).padStart(2, '0');
    buckets.push({
      key: `${y}-${m}`,
      label: `${y}/${m}`,
      visits: 0,
      logins: 0,
      learning: 0,
      newMembers: 0,
      startMs: monthStartClock - TAIPEI_OFFSET_MS,
      endMs: nextMonthClock - TAIPEI_OFFSET_MS,
    });
  }
  return buckets;
}

class PublicStatsService {
  private statsCache = new Map<StatsRange, { expiresAt: number; payload: PublicUsageStats }>();
  private lastHeartbeatWriteMs = new Map<string, number>();

  clearCache(): void {
    this.statsCache.clear();
    this.lastHeartbeatWriteMs.clear();
  }

  async recordVisit(input: VisitRecordInput): Promise<VisitRecordResult> {
    if (isLikelyCrawler(input.userAgent)) {
      return { recorded: false, ignoredReason: 'bot' };
    }

    const now = new Date();
    const dedupeSince = new Date(now.getTime() - VISIT_DEDUPE_WINDOW_MS);
    const visitorRef = deriveVisitorRef(input);
    const safePath = sanitizeTelemetryPath(input.path);

    const existing = await prisma.auditLog.findFirst({
      where: {
        action: 'SITE_VISIT',
        createdAt: { gte: dedupeSince },
        details: { contains: visitorRef },
      },
      select: { id: true },
    });

    if (existing) {
      return { recorded: false, deduplicated: true };
    }

    await logAuditEvent({
      userId: input.userId ?? null,
      action: 'SITE_VISIT',
      details: { visitorRef, path: safePath },
      ipAddress: null,
      userAgent: null,
    });

    this.statsCache.clear();
    return { recorded: true, deduplicated: false };
  }

  async recordHeartbeat(input: VisitRecordInput): Promise<VisitRecordResult> {
    if (isLikelyCrawler(input.userAgent)) {
      return { recorded: false, ignoredReason: 'bot' };
    }

    const visitorRef = deriveVisitorRef(input);
    const actorKey = input.userId ? `u:${input.userId}` : `v:${visitorRef}`;
    const nowMs = Date.now();
    const prevMs = this.lastHeartbeatWriteMs.get(actorKey);

    if (prevMs !== undefined && nowMs - prevMs < HEARTBEAT_THROTTLE_MS) {
      return { recorded: false, throttled: true };
    }

    if (this.lastHeartbeatWriteMs.size > 5000) {
      this.lastHeartbeatWriteMs.clear();
    }
    this.lastHeartbeatWriteMs.set(actorKey, nowMs);

    const safePath = sanitizeTelemetryPath(input.path);
    await logAuditEvent({
      userId: input.userId ?? null,
      action: 'SITE_HEARTBEAT',
      details: { visitorRef, path: safePath },
      ipAddress: null,
      userAgent: null,
    });

    this.statsCache.clear();
    return { recorded: true, throttled: false };
  }

  async getPublicStats(rangeInput?: unknown): Promise<PublicUsageStats> {
    const range = normalizeStatsRange(rangeInput);
    const nowMs = Date.now();
    const cached = this.statsCache.get(range);
    if (cached && cached.expiresAt > nowMs) {
      return cached.payload;
    }

    const now = new Date(nowMs);
    const fiveMinAgo = new Date(nowMs - ONLINE_WINDOW_MS);
    const buckets = buildBuckets(range, now);
    const earliestStart = new Date(buckets[0].startMs);

    const [
      recentPresenceLogs,
      recentActiveSessions,
      totalVisitsCount,
      registeredMembersCount,
      totalSuccessfulLoginsCount,
      theoryUnits,
      mockExams,
      practicalTasks,
      aiSessions,
      resourceViews,
      timelineAuditLogs,
      timelineUsers,
      timelineUnitProgress,
      timelineExamAttempts,
      timelinePracticalProgress,
      timelineAiSessions,
      timelineResourceLogs,
    ] = await Promise.all([
      prisma.auditLog.findMany({
        where: {
          action: { in: ['SITE_VISIT', 'SITE_HEARTBEAT', 'USER_LOGIN', 'USER_LOGOUT'] },
          createdAt: { gte: fiveMinAgo },
        },
        orderBy: { createdAt: 'desc' },
        select: { userId: true, action: true, details: true, createdAt: true },
      }),
      prisma.session.findMany({
        where: {
          revokedAt: null,
          expiresAt: { gt: now },
          createdAt: { gte: fiveMinAgo },
        },
        select: { userId: true },
        distinct: ['userId'],
      }),
      prisma.auditLog.count({ where: { action: 'SITE_VISIT' } }),
      prisma.user.count({ where: { deletedAt: null, status: 'ACTIVE' } }),
      prisma.auditLog.count({ where: { action: 'USER_LOGIN' } }),
      prisma.unitProgress.count(),
      prisma.examAttempt.count(),
      prisma.practicalProgress.count(),
      prisma.aIChatSession.count(),
      prisma.resourceAccessLog.count(),
      prisma.auditLog.findMany({
        where: {
          action: { in: ['SITE_VISIT', 'USER_LOGIN'] },
          createdAt: { gte: earliestStart },
        },
        select: { action: true, createdAt: true },
      }),
      prisma.user.findMany({
        where: {
          deletedAt: null,
          status: 'ACTIVE',
          createdAt: { gte: earliestStart },
        },
        select: { createdAt: true },
      }),
      prisma.unitProgress.findMany({
        where: { createdAt: { gte: earliestStart } },
        select: { createdAt: true },
      }),
      prisma.examAttempt.findMany({
        where: { createdAt: { gte: earliestStart } },
        select: { createdAt: true },
      }),
      prisma.practicalProgress.findMany({
        where: { createdAt: { gte: earliestStart } },
        select: { createdAt: true },
      }),
      prisma.aIChatSession.findMany({
        where: { createdAt: { gte: earliestStart } },
        select: { createdAt: true },
      }),
      prisma.resourceAccessLog.findMany({
        where: { createdAt: { gte: earliestStart } },
        select: { createdAt: true },
      }),
    ]);

    const latestUserAction = new Map<string, string>();
    const loggedInVisitorRefs = new Set<string>();

    for (const log of recentPresenceLogs) {
      const vRef = parseDetailsVisitorRef(log.details);
      if (log.userId) {
        if (!latestUserAction.has(log.userId)) {
          latestUserAction.set(log.userId, log.action);
        }
        if (vRef) {
          loggedInVisitorRefs.add(vRef);
        }
      }
    }

    const loggedOutUsers = Array.from(latestUserAction.entries())
      .filter(([, action]) => action === 'USER_LOGOUT')
      .map(([userId]) => userId);

    const activeSessionsForLoggedOut =
      loggedOutUsers.length > 0
        ? await prisma.session.findMany({
            where: {
              userId: { in: loggedOutUsers },
              revokedAt: null,
              expiresAt: { gt: now },
            },
            select: { userId: true },
            distinct: ['userId'],
          })
        : [];
    const stillActiveUserIds = new Set(activeSessionsForLoggedOut.map((s) => s.userId));

    const onlineActorKeys = new Set<string>();
    for (const [userId, action] of latestUserAction.entries()) {
      if (action !== 'USER_LOGOUT' || stillActiveUserIds.has(userId)) {
        onlineActorKeys.add(`u:${userId}`);
      }
    }
    for (const sess of recentActiveSessions) {
      if (latestUserAction.get(sess.userId) !== 'USER_LOGOUT' || stillActiveUserIds.has(sess.userId)) {
        onlineActorKeys.add(`u:${sess.userId}`);
      }
    }
    for (const log of recentPresenceLogs) {
      if (log.userId) continue;
      if (log.action !== 'SITE_VISIT' && log.action !== 'SITE_HEARTBEAT') continue;
      const vRef = parseDetailsVisitorRef(log.details);
      if (vRef) {
        if (!loggedInVisitorRefs.has(vRef)) {
          onlineActorKeys.add(`v:${vRef}`);
        }
      } else {
        onlineActorKeys.add(`anon:${log.createdAt.getTime()}`);
      }
    }

    const incrementBucket = (date: Date, field: 'visits' | 'logins' | 'learning' | 'newMembers') => {
      const ts = date.getTime();
      for (const bucket of buckets) {
        if (ts >= bucket.startMs && ts < bucket.endMs) {
          bucket[field] += 1;
          break;
        }
      }
    };

    for (const log of timelineAuditLogs) {
      if (log.action === 'SITE_VISIT') incrementBucket(log.createdAt, 'visits');
      else if (log.action === 'USER_LOGIN') incrementBucket(log.createdAt, 'logins');
    }
    for (const user of timelineUsers) {
      incrementBucket(user.createdAt, 'newMembers');
    }
    for (const row of [
      ...timelineUnitProgress,
      ...timelineExamAttempts,
      ...timelinePracticalProgress,
      ...timelineAiSessions,
      ...timelineResourceLogs,
    ]) {
      incrementBucket(row.createdAt, 'learning');
    }

    const totalLearningActionsCount =
      theoryUnits + mockExams + practicalTasks + aiSessions + resourceViews;

    const onlineMembersCount = Array.from(onlineActorKeys).filter((key) =>
      key.startsWith('u:')
    ).length;

    const [
      allVisitLogs,
      unitLearners,
      examLearners,
      practicalLearners,
      aiLearners,
      resourceLearners,
    ] = await Promise.all([
      prisma.auditLog.findMany({
        where: { action: 'SITE_VISIT' },
        select: { details: true, userId: true },
      }),
      prisma.unitProgress.findMany({
        distinct: ['userId'],
        select: { userId: true },
      }),
      prisma.examAttempt.findMany({
        distinct: ['userId'],
        select: { userId: true },
      }),
      prisma.practicalProgress.findMany({
        distinct: ['userId'],
        select: { userId: true },
      }),
      prisma.aIChatSession.findMany({
        distinct: ['userId'],
        select: { userId: true },
      }),
      prisma.resourceAccessLog.findMany({
        distinct: ['userId'],
        select: { userId: true },
      }),
    ]);

    const uniqueVisitorKeys = new Set<string>();
    for (const row of allVisitLogs) {
      const ref = parseDetailsVisitorRef(row.details);
      if (ref) {
        uniqueVisitorKeys.add(`v:${ref}`);
      } else if (row.userId) {
        uniqueVisitorKeys.add(`u:${row.userId}`);
      }
    }

    const uniqueLearningUserIds = new Set<string>();
    for (const row of [
      ...unitLearners,
      ...examLearners,
      ...practicalLearners,
      ...aiLearners,
      ...resourceLearners,
    ]) {
      if (row.userId) {
        uniqueLearningUserIds.add(row.userId);
      }
    }

    const payload: PublicUsageStats = {
      range,
      onlineUsersCount: onlineActorKeys.size,
      onlineMembersCount,
      uniqueVisitorsCount: uniqueVisitorKeys.size,
      totalVisitsCount,
      registeredMembersCount,
      totalSuccessfulLoginsCount,
      uniqueLearningUsersCount: uniqueLearningUserIds.size,
      totalLearningActionsCount,
      learningBreakdown: {
        theoryUnits,
        mockExams,
        practicalTasks,
        aiSessions,
        resourceViews,
      },
      timeline: buckets.map(({ key, label, visits, logins, learning, newMembers }) => ({
        key,
        label,
        visits,
        logins,
        learning,
        newMembers,
      })),
      windowMinutes: Math.round(ONLINE_WINDOW_MS / 60000),
      visitDedupeMinutes: Math.round(VISIT_DEDUPE_WINDOW_MS / 60000),
      updatedAt: now.toISOString(),
    };

    this.statsCache.set(range, {
      expiresAt: nowMs + STATS_CACHE_TTL_MS,
      payload,
    });

    return payload;
  }
}

export const publicStatsService = new PublicStatsService();
