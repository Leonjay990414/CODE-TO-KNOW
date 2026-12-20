import { prisma } from '../../config/database.js';
import { env } from '../../config/env.js';
import { buildSupabaseStorageAuthHeaders } from '../../utils/supabase-storage-auth.js';
import { GasEmailProvider } from '../../services/gas-email.provider.js';
import { BadRequestError, ForbiddenError, NotFoundError } from '../../utils/errors.js';
import { logAuditEvent } from '../../utils/audit.js';
import { recordSecurityEventSafely, resolveRequestId } from '../../utils/security-events.js';
import { invalidateMaintenanceCache } from '../../middleware/maintenance.js';
import { getApmSnapshot } from '../../utils/apm-metrics.js';
import type { Request } from 'express';
import {
  AiRuntimeTelemetrySnapshot,
  AiUsageLimits,
  getAiGovernanceConfig,
  getAiTelemetrySnapshot,
  invalidateAiGovernanceConfigCache,
} from '../ai/ai.telemetry.js';
import {
  probeOllamaStatus,
  resolveActiveQwenModel,
} from '../ai/providers/ollama-qwen.provider.js';
import { getLangflowStatus } from '../ai/providers/langflow.client.js';
import { ragService } from '../ai/rag.service.js';
import type { UpdateAdminAiConfigInput } from '../ai/ai.schema.js';

export interface AiServiceGovernanceSnapshot {
  generatedAt: string;
  providerMode: string;
  externalProviderConnected: boolean;
  usage: {
    aiCoachSessions: number;
    aiCoachMessages: number;
    weaknessDiagnosesCount: number;
    tokenUsage: number | null;
    estimatedCostUsd: number | null;
    averageLatencyMs: number | null;
  };
  localLlm?: {
    ollamaReachable: boolean;
    qwenModelReady: boolean;
    activeModel: string;
    langflowConfigured: boolean;
    ragCorpusCount: number;
    aiEnabled: boolean;
    usageLimits: AiUsageLimits;
    runtimeStats: AiRuntimeTelemetrySnapshot;
  };
  transparencyNotice: string;
}

const PROD_SUPABASE_REF = 'ypibmyfxfhsyfdwxprpi';
const SECRET_KEY_PATTERN = /(secret|password|token|service_key|hmac|credential|private_key)/i;

function buildDailyDateKeys(days: number): string[] {
  const keys: string[] = [];
  const now = new Date();
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - i));
    keys.push(d.toISOString().slice(0, 10));
  }
  return keys;
}

function toDayKey(dt: Date | string): string {
  return new Date(dt).toISOString().slice(0, 10);
}

export class AdminGovernanceService {
  async getDashboardMetrics(rangeDays: 7 | 30 = 7) {
    const now = new Date();
    const startOfToday = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    const sinceDate = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - (rangeDays - 1))
    );

    const dbStart = Date.now();
    let dbConnected = false;
    let dbLatencyMs: number | null = null;
    try {
      await prisma.$queryRaw`SELECT 1`;
      dbLatencyMs = Date.now() - dbStart;
      dbConnected = true;
    } catch {
      dbConnected = false;
    }

    const [
      studentCount,
      teacherCount,
      adminCount,
      platformAdminCount,
      opsCount,
      pendingTeacherApps,
      approvedTeacherApps,
      rejectedTeacherApps,
      newUsersToday,
      activeSessionsToday,
      examAttemptsToday,
      practicalUpdatesToday,
      totalExamCompleted,
      totalPracticalProgresses,
      totalWrongRecords,
      totalUnitProgresses,
      openAlertsCount,
      recentUsers,
      recentExams,
      recentPracticals,
      recentTeacherApps,
      recentSecurityErrors,
      recentEmailStats,
    ] = await Promise.all([
      prisma.userRole.count({ where: { role: { name: 'STUDENT' } } }),
      prisma.userRole.count({ where: { role: { name: 'TEACHER' } } }),
      prisma.userRole.count({ where: { role: { name: 'ADMIN' } } }),
      prisma.userRole.count({ where: { role: { name: 'PLATFORM_ADMIN' } } }),
      prisma.userRole.count({ where: { role: { name: 'SYSTEM_OPERATOR' } } }),
      prisma.teacherApplication.count({ where: { status: { in: ['PENDING', 'RESUBMITTED', 'NEEDS_REVISION'] } } }),
      prisma.teacherApplication.count({ where: { status: 'APPROVED' } }),
      prisma.teacherApplication.count({ where: { status: 'REJECTED' } }),
      prisma.user.count({ where: { deletedAt: null, createdAt: { gte: startOfToday } } }),
      prisma.session.findMany({
        where: { createdAt: { gte: startOfToday } },
        select: { userId: true },
        distinct: ['userId'],
      }),
      prisma.examAttempt.count({ where: { startedAt: { gte: startOfToday } } }),
      prisma.practicalProgress.count({ where: { updatedAt: { gte: startOfToday } } }),
      prisma.examAttempt.count({ where: { submittedAt: { not: null } } }),
      prisma.practicalProgress.count(),
      prisma.wrongQuestionRecord.count(),
      prisma.unitProgress.count(),
      (prisma as any).systemAlert?.count
        ? (prisma as any).systemAlert.count({ where: { status: { in: ['OPEN', 'ACKNOWLEDGED'] } } }).catch(() => 0)
        : Promise.resolve(0),
      prisma.user.findMany({
        where: { deletedAt: null, createdAt: { gte: sinceDate } },
        select: { createdAt: true },
      }),
      prisma.examAttempt.findMany({
        where: { startedAt: { gte: sinceDate } },
        select: { startedAt: true },
      }),
      prisma.practicalProgress.findMany({
        where: { updatedAt: { gte: sinceDate } },
        select: { updatedAt: true },
      }),
      prisma.teacherApplication.findMany({
        where: { createdAt: { gte: sinceDate } },
        select: { createdAt: true, status: true },
      }),
      (prisma as any).securityEvent?.findMany
        ? (prisma as any).securityEvent
            .findMany({
              where: {
                createdAt: { gte: sinceDate },
                severity: { in: ['HIGH', 'CRITICAL', 'WARNING'] },
              },
              select: { createdAt: true },
            })
            .catch(() => [])
        : Promise.resolve([]),
      prisma.emailDeliveryLog
        .groupBy({
          by: ['status'],
          where: { createdAt: { gte: sinceDate } },
          _count: { _all: true },
        })
        .catch(() => []),
    ]);

    const dayKeys = buildDailyDateKeys(rangeDays);
    const userGrowthMap = new Map<string, number>();
    const learningTrendMap = new Map<string, { exams: number; practicals: number }>();
    const teacherTrendMap = new Map<string, { submitted: number; approved: number; rejected: number }>();
    const errorTrendMap = new Map<string, number>();

    for (const k of dayKeys) {
      userGrowthMap.set(k, 0);
      learningTrendMap.set(k, { exams: 0, practicals: 0 });
      teacherTrendMap.set(k, { submitted: 0, approved: 0, rejected: 0 });
      errorTrendMap.set(k, 0);
    }

    for (const u of recentUsers) {
      const k = toDayKey(u.createdAt);
      if (userGrowthMap.has(k)) userGrowthMap.set(k, (userGrowthMap.get(k) || 0) + 1);
    }
    for (const ex of recentExams) {
      const k = toDayKey(ex.startedAt);
      const bucket = learningTrendMap.get(k);
      if (bucket) bucket.exams += 1;
    }
    for (const pr of recentPracticals) {
      const k = toDayKey(pr.updatedAt);
      const bucket = learningTrendMap.get(k);
      if (bucket) bucket.practicals += 1;
    }
    for (const ta of recentTeacherApps) {
      const k = toDayKey(ta.createdAt);
      const bucket = teacherTrendMap.get(k);
      if (bucket) {
        bucket.submitted += 1;
        if (ta.status === 'APPROVED') bucket.approved += 1;
        if (ta.status === 'REJECTED') bucket.rejected += 1;
      }
    }
    for (const se of recentSecurityErrors as Array<{ createdAt: Date }>) {
      const k = toDayKey(se.createdAt);
      if (errorTrendMap.has(k)) errorTrendMap.set(k, (errorTrendMap.get(k) || 0) + 1);
    }

    const gasConfigured = Boolean(
      env.EMAIL_PROVIDER === 'gas' && env.GAS_WEBHOOK_URL && env.GAS_HMAC_SECRET && env.GAS_ENVIRONMENT
    );
    const failedEmailDeliveries = (recentEmailStats as Array<{ status: string; _count?: { _all?: number } }>)
      .filter((s) => s.status === 'FAILED')
      .reduce((acc, s) => acc + Number(s._count?._all || 0), 0);
    const successEmailDeliveries = (recentEmailStats as Array<{ status: string; _count?: { _all?: number } }>)
      .filter((s) => s.status === 'SUCCESS')
      .reduce((acc, s) => acc + Number(s._count?._all || 0), 0);

    return {
      generatedAt: now.toISOString(),
      rangeDays,
      summary: {
        studentsTotal: studentCount,
        teachersTotal: teacherCount,
        adminsTotal: adminCount + platformAdminCount,
        systemOperatorsTotal: opsCount,
        pendingTeacherApplications: pendingTeacherApps,
        approvedTeacherApplications: approvedTeacherApps,
        rejectedTeacherApplications: rejectedTeacherApps,
        newUsersToday,
        dailyLoginsToday: activeSessionsToday.length,
        learningActivitiesToday: examAttemptsToday + practicalUpdatesToday,
        theoryPracticeEventsCount: totalWrongRecords + totalUnitProgresses,
        mockExamsCompletedCount: totalExamCompleted,
        practicalPracticesCount: totalPracticalProgresses,
        apiHealthStatus: dbConnected ? 'healthy' : 'degraded',
        databaseStatus: dbConnected ? 'connected' : 'disconnected',
        databaseLatencyMs: dbLatencyMs,
        gasServiceState: gasConfigured
          ? failedEmailDeliveries > 0 && successEmailDeliveries === 0
            ? 'DEGRADED'
            : 'CONFIGURED_UNPROBED'
          : 'NOT_CONFIGURED',
        pendingSystemAlertsCount: openAlertsCount,
      },
      trends: {
        hasUserGrowthData: recentUsers.length > 0,
        hasLearningTrendData: recentExams.length + recentPracticals.length > 0,
        hasTeacherTrendData: recentTeacherApps.length > 0,
        hasErrorTrendData: (recentSecurityErrors as unknown[]).length > 0,
        userGrowth: dayKeys.map((date) => ({ date, count: userGrowthMap.get(date) || 0 })),
        learningActivity: dayKeys.map((date) => ({
          date,
          exams: learningTrendMap.get(date)?.exams || 0,
          practicals: learningTrendMap.get(date)?.practicals || 0,
        })),
        teacherApplications: dayKeys.map((date) => ({
          date,
          submitted: teacherTrendMap.get(date)?.submitted || 0,
          approved: teacherTrendMap.get(date)?.approved || 0,
          rejected: teacherTrendMap.get(date)?.rejected || 0,
        })),
        systemErrors: dayKeys.map((date) => ({ date, count: errorTrendMap.get(date) || 0 })),
      },
    };
  }

  async getUserDetail(targetUserId: string) {
    const baseSelect = {
      id: true,
      email: true,
      displayName: true,
      avatarUrl: true,
      status: true,
      emailVerifiedAt: true,
      passwordHash: true,
      createdAt: true,
      updatedAt: true,
      deletedAt: true,
      profile: true,
      roles: { select: { role: { select: { name: true, description: true } }, createdAt: true } },
      teacherProfile: true,
      teacherApplications: {
        orderBy: { createdAt: 'desc' as const },
        take: 5,
        select: {
          id: true,
          schoolName: true,
          subject: true,
          status: true,
          createdAt: true,
          updatedAt: true,
        },
      },
      createdClasses: {
        select: { id: true, name: true, status: true, joinCode: true, _count: { select: { enrollments: true } } },
      },
      classEnrollments: {
        include: {
          class: {
            select: { id: true, name: true, status: true, creator: { select: { displayName: true } } },
          },
        },
      },
      sessions: {
        orderBy: { createdAt: 'desc' as const },
        take: 5,
        select: { id: true, createdAt: true, expiresAt: true, revokedAt: true, ipAddress: true },
      },
      examAttempts: {
        orderBy: { startedAt: 'desc' as const },
        take: 10,
        select: { id: true, score: true, submittedAt: true, startedAt: true },
      },
      practicalProgresses: {
        orderBy: { updatedAt: 'desc' as const },
        select: { id: true, taskId: true, status: true, practiceCount: true, completedAt: true, updatedAt: true },
      },
      _count: {
        select: {
          wrongQuestions: true,
          questionBookmarks: true,
          studyTimeLogs: true,
          aiChatSessions: true,
        },
      },
    };

    let user: any;
    try {
      user = await prisma.user.findUnique({
        where: { id: targetUserId },
        select: {
          ...baseSelect,
          identities: {
            orderBy: { linkedAt: 'asc' },
            select: {
              id: true,
              provider: true,
              providerEmail: true,
              providerEmailVerified: true,
              displayName: true,
              linkedAt: true,
              lastLoginAt: true,
            },
          },
        },
      });
    } catch (err: any) {
      const code = err?.code || err?.meta?.code;
      if (code !== 'P2021' && code !== 'P2022' && !String(err?.message || '').includes('user_identities')) {
        throw err;
      }
      user = await prisma.user.findUnique({
        where: { id: targetUserId },
        select: baseSelect,
      });
    }

    if (!user || user.deletedAt !== null) {
      throw new NotFoundError('找不到指定的使用者帳號');
    }

    const recentAuditLogs = await prisma.auditLog.findMany({
      where: { userId: targetUserId },
      orderBy: { createdAt: 'desc' },
      take: 15,
      select: { id: true, action: true, details: true, ipAddress: true, createdAt: true },
    });

    // Explicitly omit passwordHash from returned payload
    const { passwordHash, identities: rawIdentities, ...safeUser } = user;
    const identities = Array.isArray(rawIdentities)
      ? rawIdentities.map((item: any) => ({
          id: item.id,
          provider: item.provider,
          providerEmail: item.providerEmail ?? null,
          providerEmailVerified: Boolean(item.providerEmailVerified),
          displayName: item.displayName ?? null,
          linkedAt: item.linkedAt ? new Date(item.linkedAt).toISOString() : null,
          lastLoginAt: item.lastLoginAt ? new Date(item.lastLoginAt).toISOString() : null,
        }))
      : [];
    const hasLocalPassword = passwordHash === undefined ? true : Boolean(passwordHash);
    const googleIdentity = identities.find((i: any) => i.provider === 'GOOGLE');
    const authProviders: Array<'EMAIL' | 'GOOGLE'> = [];
    if (hasLocalPassword) authProviders.push('EMAIL');
    if (googleIdentity) authProviders.push('GOOGLE');
    if (authProviders.length === 0) authProviders.push('EMAIL');

    return {
      ...safeUser,
      roles: user.roles.map((r: any) => r.role.name),
      emailVerified: Boolean(user.emailVerifiedAt),
      hasLocalPassword,
      authProviders,
      googleLinked: Boolean(googleIdentity),
      googleEmailVerified: Boolean(googleIdentity?.providerEmailVerified),
      identities,
      lastLoginAt: user.sessions[0]?.createdAt ? user.sessions[0].createdAt.toISOString() : null,
      recentAuditLogs,
    };
  }

  /**
   * Explicitly audited admin lookup for isolated legal identity (UserPrivateIdentity).
   */
  async getUserLegalIdentity(
    adminId: string,
    targetUserId: string,
    ipAddress?: string,
    userAgent?: string
  ) {
    const user = await prisma.user.findUnique({
      where: { id: targetUserId },
      select: {
        id: true,
        displayName: true,
        deletedAt: true,
        privateIdentity: {
          select: {
            legalName: true,
            legalNameVerifiedAt: true,
            legalNameSource: true,
            updatedAt: true,
          },
        },
      },
    });

    if (!user || user.deletedAt !== null) {
      throw new NotFoundError('找不到指定的使用者帳號');
    }

    await logAuditEvent({
      userId: adminId,
      action: 'ADMIN_LEGAL_IDENTITY_VIEWED',
      details: {
        targetUserId,
        hasLegalName: Boolean(user.privateIdentity?.legalName),
      },
      ipAddress,
      userAgent,
    });

    return {
      userId: user.id,
      displayName: user.displayName,
      legalName: user.privateIdentity?.legalName ?? null,
      legalNameVerifiedAt: user.privateIdentity?.legalNameVerifiedAt
        ? user.privateIdentity.legalNameVerifiedAt.toISOString()
        : null,
      legalNameSource: user.privateIdentity?.legalNameSource ?? null,
      updatedAt: user.privateIdentity?.updatedAt ? user.privateIdentity.updatedAt.toISOString() : null,
    };
  }

  async listStudents(query: { search?: string; page: number; limit: number }) {
    const skip = (query.page - 1) * query.limit;
    const where: any = {
      deletedAt: null,
      roles: { some: { role: { name: 'STUDENT' } } },
    };

    if (query.search && query.search.trim()) {
      const q = query.search.trim();
      where.OR = [
        { email: { contains: q, mode: 'insensitive' } },
        { displayName: { contains: q, mode: 'insensitive' } },
      ];
    }

    const [students, total] = await Promise.all([
      prisma.user.findMany({
        where,
        skip,
        take: query.limit,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          email: true,
          displayName: true,
          status: true,
          createdAt: true,
          sessions: { orderBy: { createdAt: 'desc' }, take: 1, select: { createdAt: true } },
          examAttempts: { where: { submittedAt: { not: null } }, select: { score: true } },
          practicalProgresses: { select: { status: true } },
          _count: {
            select: {
              classEnrollments: true,
              wrongQuestions: true,
            },
          },
        },
      }),
      prisma.user.count({ where }),
    ]);

    return {
      students: students.map((s) => {
        const scores = s.examAttempts.map((e) => Number(e.score || 0));
        const avgScore =
          scores.length > 0 ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : null;
        return {
          id: s.id,
          email: s.email,
          displayName: s.displayName,
          status: s.status,
          createdAt: s.createdAt.toISOString(),
          lastLoginAt: s.sessions[0]?.createdAt ? s.sessions[0].createdAt.toISOString() : null,
          enrolledClassCount: s._count.classEnrollments,
          wrongQuestionsCount: s._count.wrongQuestions,
          completedExamsCount: scores.length,
          averageExamScore: avgScore,
          practicalStartedCount: s.practicalProgresses.length,
          practicalCompletedCount: s.practicalProgresses.filter((p) => p.status === 'COMPLETED').length,
        };
      }),
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.ceil(total / query.limit) || 1,
      },
    };
  }

  async listClassrooms(query: { search?: string; status?: string; page: number; limit: number }) {
    const skip = (query.page - 1) * query.limit;
    const where: any = {};
    if (query.status) where.status = query.status;
    if (query.search && query.search.trim()) {
      const q = query.search.trim();
      where.OR = [
        { name: { contains: q, mode: 'insensitive' } },
        { joinCode: { contains: q, mode: 'insensitive' } },
        { creator: { displayName: { contains: q, mode: 'insensitive' } } },
      ];
    }

    const [classes, total] = await Promise.all([
      prisma.class.findMany({
        where,
        skip,
        take: query.limit,
        orderBy: { createdAt: 'desc' },
        include: {
          creator: { select: { id: true, displayName: true, email: true } },
          certification: { select: { code: true, name: true } },
          _count: { select: { enrollments: true, assignments: true } },
        },
      }),
      prisma.class.count({ where }),
    ]);

    return {
      classrooms: classes.map((c) => ({
        id: c.id,
        name: c.name,
        description: c.description,
        joinCode: c.joinCode,
        status: c.status,
        createdAt: c.createdAt.toISOString(),
        teacher: c.creator,
        certification: c.certification,
        studentCount: c._count.enrollments,
        assignmentCount: c._count.assignments,
      })),
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.ceil(total / query.limit) || 1,
      },
    };
  }

  async getClassroomDetail(classId: string) {
    const cls = await prisma.class.findUnique({
      where: { id: classId },
      include: {
        creator: { select: { id: true, displayName: true, email: true } },
        certification: { select: { code: true, name: true } },
        enrollments: {
          include: {
            student: {
              select: {
                id: true,
                displayName: true,
                email: true,
                status: true,
                examAttempts: { where: { submittedAt: { not: null } }, select: { score: true } },
                practicalProgresses: { select: { status: true } },
                _count: { select: { wrongQuestions: true } },
              },
            },
          },
        },
        assignments: {
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!cls) {
      throw new NotFoundError('找不到指定的班級');
    }

    const studentIds = cls.enrollments.map((e) => e.student.id);
    const classWrongHotspots =
      studentIds.length > 0
        ? await prisma.wrongQuestionRecord.groupBy({
            by: ['questionId'],
            where: { userId: { in: studentIds }, masteryStatus: { in: ['UNRESOLVED', 'REVIEWING'] } },
            _count: { _all: true },
            orderBy: { _count: { questionId: 'desc' } },
            take: 8,
          })
        : [];

    const hotspotQIds = classWrongHotspots.map((h) => h.questionId);
    const hotspotQuestions =
      hotspotQIds.length > 0
        ? await prisma.question.findMany({
            where: { id: { in: hotspotQIds } },
            select: {
              id: true,
              officialNumber: true,
              questionText: true,
              subject: { select: { code: true, title: true } },
            },
          })
        : [];
    const qMap = new Map(hotspotQuestions.map((q) => [q.id, q]));

    return {
      id: cls.id,
      name: cls.name,
      description: cls.description,
      joinCode: cls.joinCode,
      status: cls.status,
      teacher: cls.creator,
      certification: cls.certification,
      assignments: cls.assignments,
      students: cls.enrollments.map((e) => {
        const scores = e.student.examAttempts.map((a) => Number(a.score || 0));
        const completedPracticals = e.student.practicalProgresses.filter((p) => p.status === 'COMPLETED').length;
        return {
          id: e.student.id,
          displayName: e.student.displayName,
          email: e.student.email,
          status: e.student.status,
          joinedAt: e.joinedAt.toISOString(),
          examsCompleted: scores.length,
          averageScore: scores.length > 0 ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : null,
          practicalCompletedCount: completedPracticals,
          wrongQuestionsCount: e.student._count.wrongQuestions,
        };
      }),
      hotspots: classWrongHotspots.map((h) => ({
        questionId: h.questionId,
        wrongCount: Number(h._count?._all || 0),
        question: qMap.get(h.questionId) || null,
      })),
    };
  }

  async getLearningAnalytics() {
    const [
      wrongBySubjectRows,
      topWrongQuestionsRaw,
      examAttemptsAll,
      practicalTasks,
      practicalProgressRows,
      incompleteStepsRaw,
      studyTimeAgg,
    ] = await Promise.all([
      prisma.subject.findMany({
        select: {
          id: true,
          code: true,
          title: true,
          _count: { select: { questions: true } },
          unitProgresses: { select: { accuracyRate: true, completedQuestions: true } },
        },
        orderBy: { displayOrder: 'asc' },
      }),
      prisma.wrongQuestionRecord.groupBy({
        by: ['questionId'],
        _count: { _all: true },
        orderBy: { _count: { questionId: 'desc' } },
        take: 10,
      }),
      prisma.examAttempt.findMany({
        select: { id: true, score: true, correctCount: true, submittedAt: true },
      }),
      prisma.practicalTask.findMany({
        orderBy: { taskNumber: 'asc' },
        select: { id: true, taskNumber: true, taskCode: true, title: true },
      }),
      prisma.practicalProgress.findMany({
        select: { taskId: true, status: true, practiceCount: true, updatedAt: true },
      }),
      prisma.practicalStepProgress.groupBy({
        by: ['stepId'],
        where: { isCompleted: false },
        _count: { _all: true },
        orderBy: { _count: { stepId: 'desc' } },
        take: 10,
      }),
      prisma.studyTimeLog.aggregate({
        _sum: { durationSeconds: true },
        _count: { _all: true },
      }),
    ]);

    const topQIds = topWrongQuestionsRaw.map((r) => r.questionId);
    const topQs =
      topQIds.length > 0
        ? await prisma.question.findMany({
            where: { id: { in: topQIds } },
            select: {
              id: true,
              officialNumber: true,
              questionText: true,
              subject: { select: { code: true, title: true } },
            },
          })
        : [];
    const topQMap = new Map(topQs.map((q) => [q.id, q]));

    const stepIds = incompleteStepsRaw.map((s) => s.stepId);
    const stepsMeta =
      stepIds.length > 0
        ? await prisma.practicalStep.findMany({
            where: { id: { in: stepIds } },
            select: {
              id: true,
              stepNumber: true,
              title: true,
              task: { select: { taskNumber: true, title: true } },
            },
          })
        : [];
    const stepMap = new Map(stepsMeta.map((s) => [s.id, s]));

    const completedExams = examAttemptsAll.filter((e) => e.submittedAt !== null);
    const examScores = completedExams.map((e) => Number(e.score || 0));
    const avgExamScore =
      examScores.length > 0
        ? Math.round((examScores.reduce((a, b) => a + b, 0) / examScores.length) * 10) / 10
        : null;

    const scoreBands = {
      under60: examScores.filter((s) => s < 60).length,
      s60to69: examScores.filter((s) => s >= 60 && s < 70).length,
      s70to79: examScores.filter((s) => s >= 70 && s < 80).length,
      s80to89: examScores.filter((s) => s >= 80 && s < 90).length,
      s90to100: examScores.filter((s) => s >= 90).length,
    };

    const taskById = new Map(practicalTasks.map((t) => [t.id, t]));
    const practicalStatsMap = new Map<number, { started: number; completed: number }>();
    for (let n = 1; n <= 5; n++) {
      practicalStatsMap.set(n, { started: 0, completed: 0 });
    }
    for (const p of practicalProgressRows) {
      const task = taskById.get(p.taskId);
      const tnum = task?.taskNumber || 0;
      const bucket = practicalStatsMap.get(tnum);
      if (bucket) {
        bucket.started += 1;
        if (p.status === 'COMPLETED') bucket.completed += 1;
      }
    }

    const GROUP_NAMES = ['', '題組一', '題組二', '題組三', '題組四', '題組五'];

    return {
      generatedAt: new Date().toISOString(),
      theory: {
        subjects: wrongBySubjectRows.map((sub) => {
          const totalPracticed = sub.unitProgresses.reduce((a, u) => a + u.completedQuestions, 0);
          const avgAccuracy =
            sub.unitProgresses.length > 0
              ? Math.round(
                  (sub.unitProgresses.reduce((a, u) => a + u.accuracyRate, 0) / sub.unitProgresses.length) * 100
                )
              : null;
          return {
            code: sub.code,
            title: sub.title,
            questionCount: sub._count.questions,
            practicedEvents: totalPracticed,
            averageAccuracy: avgAccuracy,
          };
        }),
        topWrongHotspots: topWrongQuestionsRaw.map((r) => ({
          questionId: r.questionId,
          wrongCount: Number(r._count?._all || 0),
          question: topQMap.get(r.questionId) || null,
        })),
      },
      mockExam: {
        totalAttemptsStarted: examAttemptsAll.length,
        totalCompleted: completedExams.length,
        completionRatePct:
          examAttemptsAll.length > 0
            ? Math.round((completedExams.length / examAttemptsAll.length) * 100)
            : null,
        averageScore: avgExamScore,
        scoreBands,
      },
      practical: {
        totalStudySeconds: Number(studyTimeAgg._sum.durationSeconds || 0),
        studySessionCount: studyTimeAgg._count._all,
        groups: [1, 2, 3, 4, 5].map((n) => {
          const st = practicalStatsMap.get(n)!;
          return {
            taskNumber: n,
            groupLabel: GROUP_NAMES[n],
            startedCount: st.started,
            completedCount: st.completed,
            averageCompletionPct:
              st.started > 0 ? Math.round((st.completed / st.started) * 100) : null,
          };
        }),
        bottleneckSteps: incompleteStepsRaw.map((s) => ({
          stepId: s.stepId,
          incompleteUsersCount: Number(s._count?._all || 0),
          step: stepMap.get(s.stepId) || null,
        })),
      },
    };
  }

  async getAiServiceGovernance(): Promise<AiServiceGovernanceSnapshot> {
    const [sessionCount, messageCount, weaknessCount, govConfig, ollama, langflow] =
      await Promise.all([
        prisma.aIChatSession.count().catch(() => 0),
        prisma.aIChatMessage.count().catch(() => 0),
        prisma.studentWeaknessAnalysis.count().catch(() => 0),
        getAiGovernanceConfig({ bypassCache: true }),
        probeOllamaStatus(),
        Promise.resolve(getLangflowStatus()),
      ]);

    const ragCorpusCount = ragService.getCorpusCount();
    const telemetry = getAiTelemetrySnapshot();
    const llmConnected =
      govConfig.aiEnabled &&
      govConfig.modeSetting !== 'OFFLINE_RULES' &&
      ollama.ollamaReachable &&
      ollama.qwenModelReady;

    const providerMode = !govConfig.aiEnabled
      ? 'DISABLED'
      : llmConnected
        ? 'OLLAMA_QWEN_RAG'
        : 'OFFLINE_RULES';

    const activeModel =
      ollama.ollamaReachable && ollama.qwenModelReady
        ? resolveActiveQwenModel(ollama.availableModels, ollama.ollamaModel)
        : ollama.ollamaModel;

    const transparencyNotice = !govConfig.aiEnabled
      ? 'AI 互動服務目前已由平台總管理員暫停使用（DISABLED）。'
      : llmConnected
        ? `目前平台 AI 教練採「本地 Ollama (${activeModel}) ＋ 本地知識庫 RAG (${ragCorpusCount} 筆) ＋ 四層鷹架引擎 (OLLAMA_QWEN_RAG)」，未串接任何付費外部雲端 LLM API。`
        : '目前平台 AI 教練採「離線四層鷹架規則引擎 (OFFLINE_RULES)」，尚未串接任何付費外部雲端 LLM API，故不統計且不顯示模擬 Token 用量或 API 費用。';

    return {
      generatedAt: new Date().toISOString(),
      providerMode,
      externalProviderConnected: false,
      usage: {
        aiCoachSessions: sessionCount,
        aiCoachMessages: messageCount,
        weaknessDiagnosesCount: weaknessCount,
        tokenUsage: null,
        estimatedCostUsd: null,
        averageLatencyMs: telemetry.averageLatencyMs,
      },
      localLlm: {
        ollamaReachable: ollama.ollamaReachable,
        qwenModelReady: ollama.qwenModelReady,
        activeModel,
        langflowConfigured: langflow.langflowConfigured,
        ragCorpusCount,
        aiEnabled: govConfig.aiEnabled,
        usageLimits: govConfig.usageLimits,
        runtimeStats: telemetry,
      },
      transparencyNotice,
    };
  }

  async updateAiConfig(
    actorId: string,
    actorRoles: string[],
    input: UpdateAdminAiConfigInput,
    req?: Request
  ) {
    if (!actorRoles.includes('PLATFORM_ADMIN')) {
      throw new ForbiddenError('權限不足：僅平台總管理員可修改 AI 服務治理設定', 'INSUFFICIENT_PERMISSIONS');
    }

    if (
      input.aiEnabled === undefined &&
      input.rateLimitPerMinute === undefined &&
      input.maxPromptLength === undefined
    ) {
      throw new BadRequestError('請至少提供一項要更新的 AI 治理設定（aiEnabled、rateLimitPerMinute 或 maxPromptLength）');
    }

    const currentConfig = await getAiGovernanceConfig({ bypassCache: true });
    let nextMode = currentConfig.modeSetting;
    let nextAiEnabled = currentConfig.aiEnabled;
    const nextUsageLimits: AiUsageLimits = {
      maxPromptLength: input.maxPromptLength ?? currentConfig.usageLimits.maxPromptLength,
      rateLimitPerMinute: input.rateLimitPerMinute ?? currentConfig.usageLimits.rateLimitPerMinute,
    };

    if (input.aiEnabled !== undefined) {
      nextAiEnabled = input.aiEnabled;
      nextMode = input.aiEnabled ? 'ENABLED' : 'DISABLED';
      await (prisma as any).systemSetting.upsert({
        where: { key: 'ai_service_mode' },
        create: {
          key: 'ai_service_mode',
          category: 'AI',
          valueJson: { mode: nextMode },
          description: 'AI 服務啟用與引擎模式設定',
          isPublic: false,
          updatedById: actorId,
        },
        update: {
          valueJson: { mode: nextMode },
          updatedById: actorId,
        },
      });
    }

    if (input.rateLimitPerMinute !== undefined || input.maxPromptLength !== undefined) {
      await (prisma as any).systemSetting.upsert({
        where: { key: 'ai_usage_limits' },
        create: {
          key: 'ai_usage_limits',
          category: 'AI',
          valueJson: nextUsageLimits,
          description: 'AI 提問長度與每分鐘請求上限設定',
          isPublic: false,
          updatedById: actorId,
        },
        update: {
          valueJson: nextUsageLimits,
          updatedById: actorId,
        },
      });
    }

    invalidateAiGovernanceConfigCache();

    await logAuditEvent({
      userId: actorId,
      action: 'ADMIN_AI_CONFIG_UPDATED',
      details: {
        previous: {
          aiEnabled: currentConfig.aiEnabled,
          mode: currentConfig.modeSetting,
          usageLimits: currentConfig.usageLimits,
        },
        updated: {
          aiEnabled: nextAiEnabled,
          mode: nextMode,
          usageLimits: nextUsageLimits,
        },
        requestId: req ? resolveRequestId(req) : null,
      },
      req,
    });

    await recordSecurityEventSafely({
      eventType: 'SENSITIVE_ADMIN_ACTION',
      severity: 'INFO',
      userId: actorId,
      req,
      details: {
        action: 'ADMIN_AI_CONFIG_UPDATED',
        aiEnabled: nextAiEnabled,
        usageLimits: nextUsageLimits,
      },
    });

    return {
      aiEnabled: nextAiEnabled,
      mode: nextMode,
      usageLimits: nextUsageLimits,
      updatedAt: new Date().toISOString(),
    };
  }

  async getSystemHealthAndTelemetry() {
    const start = Date.now();
    let dbStatus: 'connected' | 'disconnected' = 'disconnected';
    let dbLatencyMs: number | null = null;
    let migrations: Array<{ migration_name: string; finished_at: string | null }> = [];
    let existingTables: string[] = [];

    try {
      await prisma.$queryRaw`SELECT 1`;
      dbLatencyMs = Date.now() - start;
      dbStatus = 'connected';

      migrations = await prisma
        .$queryRawUnsafe<Array<{ migration_name: string; finished_at: Date | null }>>(
          `SELECT migration_name, finished_at FROM "_prisma_migrations" ORDER BY finished_at DESC LIMIT 20`
        )
        .then((rows) =>
          rows.map((r) => ({
            migration_name: r.migration_name,
            finished_at: r.finished_at ? new Date(r.finished_at).toISOString() : null,
          }))
        );

      const tblRows = await prisma.$queryRawUnsafe<Array<{ tablename: string }>>(
        `SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename ASC`
      );
      existingTables = tblRows.map((t) => t.tablename);
    } catch {
      dbStatus = 'disconnected';
    }

    const requiredTables = [
      'User',
      'TeacherApplication',
      'TeacherVerificationDocument',
      'LearningResourceAsset',
      'SystemAlert',
      'SecurityEvent',
      'SystemSetting',
      'AuditLog',
      'EmailQueue',
      'HtmlMaterial',
      'GameConfigSetting',
      'BackupRecord',
      'DeploymentLog',
    ];
    const tableStatus = requiredTables.map((name) => ({
      tableName: name,
      exists: existingTables.includes(name),
    }));

    const storageUrl = (env.SUPABASE_STORAGE_URL || '').trim().replace(/\/+$/, '');
    const storageKey = (env.SUPABASE_STORAGE_SERVICE_KEY || '').trim();
    const storageCheck: {
      configured: boolean;
      status: 'AVAILABLE' | 'DEGRADED' | 'NOT_CONFIGURED' | 'BLOCKED_PROD';
      buckets: Array<{ name: string; exists: boolean | null; public: boolean | null }>;
      note: string;
    } = {
      configured: false,
      status: 'NOT_CONFIGURED',
      buckets: [
        { name: env.TEACHER_DOCS_BUCKET, exists: null, public: null },
        { name: env.LEARNING_RESOURCES_BUCKET, exists: null, public: null },
      ],
      note: '尚未設定 SUPABASE_STORAGE_URL / SUPABASE_STORAGE_SERVICE_KEY，本機環境暫以離線路徑驗證。',
    };

    if (storageUrl && storageKey) {
      if (storageUrl.includes(PROD_SUPABASE_REF)) {
        storageCheck.status = 'BLOCKED_PROD';
        storageCheck.note = '安全攔截：偵測到 Production Supabase Ref，已禁止後端連線。';
      } else {
        storageCheck.configured = true;
        try {
          const resp = await fetch(`${storageUrl}/storage/v1/bucket`, {
            method: 'GET',
            headers: buildSupabaseStorageAuthHeaders(storageKey),
          });
          if (resp.ok) {
            const allBuckets = (await resp.json()) as Array<{ name: string; public: boolean }>;
            storageCheck.status = 'AVAILABLE';
            storageCheck.buckets = [env.TEACHER_DOCS_BUCKET, env.LEARNING_RESOURCES_BUCKET].map((bName) => {
              const found = allBuckets.find((b) => b.name === bName);
              return { name: bName, exists: Boolean(found), public: found ? found.public : null };
            });
            storageCheck.note = '已即時查詢 Supabase Staging Storage Bucket 設定狀態。';
          } else {
            storageCheck.status = 'DEGRADED';
            storageCheck.note = `Storage API 回應 HTTP ${resp.status}`;
          }
        } catch (e) {
          storageCheck.status = 'DEGRADED';
          storageCheck.note = `Storage API 連線失敗：${e instanceof Error ? e.message : 'unknown'}`;
        }
      }
    }

    const gasHealth: {
      configured: boolean;
      environment: string | null;
      status: 'HEALTHY' | 'UNCONFIGURED' | 'ERROR';
      detail: string;
    } = {
      configured: false,
      environment: env.GAS_ENVIRONMENT || null,
      status: 'UNCONFIGURED',
      detail: '未完整設定 Staging GAS Webhook 與 HMAC 環境變數。',
    };
    if (env.EMAIL_PROVIDER === 'gas' && env.GAS_WEBHOOK_URL && env.GAS_HMAC_SECRET && env.GAS_ENVIRONMENT) {
      gasHealth.configured = true;
      try {
        const provider = new GasEmailProvider({
          webhookUrl: env.GAS_WEBHOOK_URL,
          hmacSecret: env.GAS_HMAC_SECRET,
          environment: env.GAS_ENVIRONMENT,
        });
        const res = await provider.checkHealth();
        gasHealth.status = res.ok ? 'HEALTHY' : 'ERROR';
        gasHealth.detail = res.ok
          ? `GAS 健康探測成功 (env=${res.environment}, quota=${res.remainingDailyQuota ?? '--'})`
          : `GAS 健康探測失敗 (${res.errorCode || 'ERROR'})`;
      } catch {
        gasHealth.status = 'ERROR';
        gasHealth.detail = 'GAS 健康探測連線逾時或失敗';
      }
    }

    let dbSizeBytes: number | null = null;
    let activeConnections: number | null = null;
    if (dbStatus === 'connected') {
      try {
        const sizeRows = await prisma.$queryRawUnsafe<Array<{ size_bytes: bigint | number | string }>>(
          `SELECT pg_database_size(current_database())::bigint AS size_bytes`
        );
        if (sizeRows?.[0]?.size_bytes !== undefined) {
          dbSizeBytes = Number(sizeRows[0].size_bytes);
        }
        const connRows = await prisma.$queryRawUnsafe<Array<{ active_conns: bigint | number | string }>>(
          `SELECT COUNT(*)::int AS active_conns FROM pg_stat_activity WHERE datname = current_database()`
        );
        if (connRows?.[0]?.active_conns !== undefined) {
          activeConnections = Number(connRows[0].active_conns);
        }
      } catch {
        // Non-fatal: limited DB role may not expose pg_stat_activity
      }
    }

    const recentSecurityErrors = (prisma as any).securityEvent?.count
      ? await (prisma as any).securityEvent
          .count({
            where: {
              createdAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
              severity: { in: ['HIGH', 'CRITICAL'] },
            },
          })
          .catch(() => 0)
      : 0;

    const rateLimited24h = (prisma as any).securityEvent?.count
      ? await (prisma as any).securityEvent
          .count({
            where: {
              createdAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
              eventType: 'RATE_LIMITED',
            },
          })
          .catch(() => 0)
      : 0;

    const apm = getApmSnapshot();

    return {
      checkedAt: new Date().toISOString(),
      api: {
        status: dbStatus === 'connected' ? 'healthy' : 'degraded',
        environment: env.NODE_ENV,
        uptimeSeconds: Math.round(process.uptime()),
        highSeveritySecurityEvents24h: recentSecurityErrors,
        rateLimited24h,
      },
      apm,
      database: {
        status: dbStatus,
        latencyMs: dbLatencyMs,
        sizeBytes: dbSizeBytes,
        activeConnections,
        totalTablesCount: existingTables.length,
        requiredTablesStatus: tableStatus,
        migrationsApplied: migrations,
      },
      render: {
        source: process.env.RENDER_GIT_COMMIT ? 'RENDER_ENV' : 'UNAVAILABLE_WITHOUT_RENDER_API',
        serviceName: process.env.RENDER_SERVICE_NAME || null,
        deployedGitSha: process.env.RENDER_GIT_COMMIT || null,
        frontendUrl: env.FRONTEND_URL,
        note: process.env.RENDER_GIT_COMMIT
          ? 'Commit SHA 由 Render Runtime 環境變數提供'
          : '本機／無 Render 管理 API Token 環境無法取得 Render 內部佈署日誌，於 Render Runtime 會自動讀入 RENDER_GIT_COMMIT。',
      },
      storage: storageCheck,
      gas: gasHealth,
    };
  }

  async listSystemAlerts(query: { status?: string; category?: string; page: number; limit: number }) {
    const skip = (query.page - 1) * query.limit;
    const where: any = {};
    if (query.status) where.status = query.status;
    if (query.category) where.category = query.category;

    const [alerts, total] = await Promise.all([
      (prisma as any).systemAlert.findMany({
        where,
        skip,
        take: query.limit,
        orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
        include: {
          acknowledgedBy: { select: { id: true, displayName: true, email: true } },
          resolvedBy: { select: { id: true, displayName: true, email: true } },
        },
      }),
      (prisma as any).systemAlert.count({ where }),
    ]);

    return {
      alerts,
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.ceil(total / query.limit) || 1,
      },
    };
  }

  async updateSystemAlertStatus(
    alertId: string,
    actorId: string,
    status: 'OPEN' | 'ACKNOWLEDGED' | 'RESOLVED',
    resolutionNote?: string,
    req?: Request
  ) {
    const existing = await (prisma as any).systemAlert.findUnique({ where: { id: alertId } });
    if (!existing) {
      throw new NotFoundError('找不到指定的系統警示');
    }

    const now = new Date();
    const updated = await (prisma as any).systemAlert.update({
      where: { id: alertId },
      data: {
        status,
        ...(status === 'ACKNOWLEDGED' ? { acknowledgedById: actorId, acknowledgedAt: now } : {}),
        ...(status === 'RESOLVED' ? { resolvedById: actorId, resolvedAt: now } : {}),
        ...(resolutionNote !== undefined ? { resolutionNote } : {}),
      },
    });

    await logAuditEvent({
      userId: actorId,
      action: 'SYSTEM_ALERT_STATUS_UPDATED',
      details: {
        alertId,
        previousStatus: existing.status,
        newStatus: status,
        resolutionNote: resolutionNote || null,
        requestId: req ? resolveRequestId(req) : null,
      },
      req,
    });

    return updated;
  }

  async listSecurityEvents(query: {
    eventType?: string;
    severity?: string;
    search?: string;
    from?: string;
    to?: string;
    page: number;
    limit: number;
  }) {
    const skip = (query.page - 1) * query.limit;
    const where: any = {};
    if (query.eventType) where.eventType = query.eventType;
    if (query.severity) where.severity = query.severity;
    if (query.from || query.to) {
      where.createdAt = {};
      if (query.from) where.createdAt.gte = new Date(query.from);
      if (query.to) where.createdAt.lte = new Date(query.to);
    }
    if (query.search && query.search.trim()) {
      const q = query.search.trim();
      where.OR = [
        { actorEmailMasked: { contains: q, mode: 'insensitive' } },
        { requestPath: { contains: q, mode: 'insensitive' } },
        { ipAddress: { contains: q, mode: 'insensitive' } },
      ];
    }

    const [events, total] = await Promise.all([
      (prisma as any).securityEvent.findMany({
        where,
        skip,
        take: query.limit,
        orderBy: { createdAt: 'desc' },
      }),
      (prisma as any).securityEvent.count({ where }),
    ]);

    return {
      events,
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.ceil(total / query.limit) || 1,
      },
    };
  }

  async listFilteredAuditLogs(query: {
    action?: string;
    search?: string;
    from?: string;
    to?: string;
    page: number;
    limit: number;
  }) {
    const skip = (query.page - 1) * query.limit;
    const where: any = {};
    if (query.action) where.action = { contains: query.action, mode: 'insensitive' };
    if (query.from || query.to) {
      where.createdAt = {};
      if (query.from) where.createdAt.gte = new Date(query.from);
      if (query.to) where.createdAt.lte = new Date(query.to);
    }
    if (query.search && query.search.trim()) {
      const q = query.search.trim();
      where.OR = [
        { action: { contains: q, mode: 'insensitive' } },
        { details: { contains: q, mode: 'insensitive' } },
        { user: { email: { contains: q, mode: 'insensitive' } } },
        { user: { displayName: { contains: q, mode: 'insensitive' } } },
      ];
    }

    const [logs, total] = await Promise.all([
      prisma.auditLog.findMany({
        where,
        skip,
        take: query.limit,
        orderBy: { createdAt: 'desc' },
        include: {
          user: { select: { id: true, email: true, displayName: true } },
        },
      }),
      prisma.auditLog.count({ where }),
    ]);

    return {
      logs: logs.map((l) => {
        let parsedDetails: unknown = l.details;
        if (typeof l.details === 'string') {
          try {
            parsedDetails = JSON.parse(l.details);
          } catch {
            parsedDetails = l.details;
          }
        }
        return {
          id: l.id,
          userId: l.userId,
          action: l.action,
          details: parsedDetails,
          ipAddress: l.ipAddress,
          userAgent: l.userAgent,
          createdAt: l.createdAt.toISOString(),
          user: l.user,
        };
      }),
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.ceil(total / query.limit) || 1,
      },
    };
  }

  async listRolesMatrix() {
    const counts = await prisma.userRole.groupBy({
      by: ['roleId'],
      _count: { userId: true },
    });
    const roles = await prisma.role.findMany();
    const countMap = new Map<string, number>();
    for (const r of roles) {
      const c = counts.find((x) => x.roleId === r.id)?._count?.userId || 0;
      countMap.set(r.name, c);
    }

    return {
      roles: [
        {
          role: 'STUDENT',
          label: '一般學員',
          memberCount: countMap.get('STUDENT') || 0,
          permissions: ['前台學科練習與模擬考', '術科教學與程式碼沙盒', '查看個人班級作業與成績'],
          restrictions: ['嚴禁存取 /admin/* 管理系統', '嚴禁檢視他人資料或教師證件'],
        },
        {
          role: 'TEACHER',
          label: '認證教師',
          memberCount: countMap.get('TEACHER') || 0,
          permissions: ['建立及管理個人班級', '指派作業與檢視班級學習歷程', '複核音訊／PDF 配對'],
          restrictions: ['嚴禁存取 /admin/* 全域管理中心', '僅可檢視自己授課班級學員'],
        },
        {
          role: 'ADMIN',
          label: '一般管理員',
          memberCount: countMap.get('ADMIN') || 0,
          permissions: ['教師資格審核與私有文件檢視', '日常使用者停權/復權、學生與班級檢視', '題庫、術科教材與郵件通知檢視'],
          restrictions: ['禁止自行提升權限 (Self-Escalation Blocked)', '不可賦予 SYSTEM_OPERATOR 管理身分'],
        },
        {
          role: 'PLATFORM_ADMIN',
          label: '平台總管理員',
          memberCount: countMap.get('PLATFORM_ADMIN') || 0,
          permissions: ['全域使用者與角色分配授權', '修改平台安全設定與系統規則', '檢視完整 Audit Log 稽核紀錄'],
          restrictions: ['禁止自我提權、禁止撤銷最後一位管理員', '不具備刪除或修改 Audit Log / SecurityEvent 權限'],
        },
        {
          role: 'SYSTEM_OPERATOR',
          label: '系統維運操作員',
          memberCount: countMap.get('SYSTEM_OPERATOR') || 0,
          permissions: ['API / Database / Storage / GAS 健康監控', '系統警示 (SystemAlert) 確認與排除', '資安事件監控檢視'],
          restrictions: ['職責分離 (SoD)：嚴禁存取教師審核證明、學生個資與帳號角色調整'],
        },
      ],
    };
  }

  async getSystemSettings() {
    const dbSettings = (prisma as any).systemSetting?.findMany
      ? await (prisma as any).systemSetting.findMany({ orderBy: { key: 'asc' } }).catch(() => [])
      : [];

    const defaults = [
      {
        key: 'ai_service_mode',
        category: 'AI',
        valueJson: { mode: 'ENABLED' },
        description: 'AI 教練引擎模式（支援 ENABLED / OFFLINE_RULES / DISABLED）',
        isPublic: false,
      },
      {
        key: 'ai_usage_limits',
        category: 'AI',
        valueJson: { maxPromptLength: 2000, rateLimitPerMinute: 20 },
        description: 'AI 服務字元上限與每分鐘流量控制設定',
        isPublic: false,
      },
      {
        key: 'security_retention_days',
        category: 'SECURITY',
        valueJson: { days: 90 },
        description: '資安監控事件建議保留天數政策（90~365 天）',
        isPublic: false,
      },
      {
        key: 'teacher_doc_retention_days',
        category: 'SECURITY',
        valueJson: { days: 30 },
        description: '教師資格申請結案後私有證明文件自動清理寬限天數',
        isPublic: false,
      },
      {
        key: 'maintenance_notice',
        category: 'MAINTENANCE',
        valueJson: { enabled: false, message: '' },
        description: '平台維護公告訊息開關（不包含任何敏感配置）',
        isPublic: true,
      },
    ];

    const byKey = new Map<string, any>(defaults.map((d) => [d.key, { ...d, updatedAt: null }]));
    for (const s of dbSettings) {
      byKey.set(s.key, {
        key: s.key,
        category: s.category,
        valueJson: s.valueJson,
        description: s.description,
        isPublic: s.isPublic,
        updatedAt: s.updatedAt,
      });
    }

    return { settings: Array.from(byKey.values()) };
  }

  async updateSystemSetting(
    actorId: string,
    actorRoles: string[],
    key: string,
    valueJson: unknown,
    description?: string,
    req?: Request
  ) {
    if (SECRET_KEY_PATTERN.test(key) || SECRET_KEY_PATTERN.test(JSON.stringify(valueJson))) {
      throw new BadRequestError('資安規範：禁止將 Secret、Token 或密碼寫入平台設定表');
    }

    const isPlatformAdmin = actorRoles.includes('PLATFORM_ADMIN');
    if (!isPlatformAdmin) {
      throw new ForbiddenError('權限不足：僅平台總管理員可修改系統設定', 'INSUFFICIENT_PERMISSIONS');
    }

    const allowedKeys = new Set([
      'ai_service_mode',
      'ai_usage_limits',
      'security_retention_days',
      'teacher_doc_retention_days',
      'maintenance_notice',
      'game_configs',
    ]);
    if (!allowedKeys.has(key)) {
      throw new BadRequestError(`不支援的設定鍵值：${key}`);
    }

    const categoryMap: Record<string, string> = {
      ai_service_mode: 'AI',
      ai_usage_limits: 'AI',
      security_retention_days: 'SECURITY',
      teacher_doc_retention_days: 'SECURITY',
      maintenance_notice: 'MAINTENANCE',
      game_configs: 'LEARNING',
    };

    const existing = await (prisma as any).systemSetting.findUnique({ where: { key } });

    const saved = await (prisma as any).systemSetting.upsert({
      where: { key },
      create: {
        key,
        category: categoryMap[key] || 'GENERAL',
        valueJson: valueJson as any,
        description: description ?? null,
        isPublic: key === 'maintenance_notice',
        updatedById: actorId,
      },
      update: {
        valueJson: valueJson as any,
        ...(description !== undefined ? { description } : {}),
        updatedById: actorId,
      },
    });

    await logAuditEvent({
      userId: actorId,
      action: 'SYSTEM_SETTING_UPDATED',
      details: {
        settingKey: key,
        previousValue: existing?.valueJson ?? null,
        newValue: valueJson,
        requestId: req ? resolveRequestId(req) : null,
      },
      req,
    });

    await recordSecurityEventSafely({
      eventType: 'SENSITIVE_ADMIN_ACTION',
      severity: 'INFO',
      userId: actorId,
      req,
      details: { action: 'SYSTEM_SETTING_UPDATED', settingKey: key },
    });

    if (key === 'maintenance_notice') {
      invalidateMaintenanceCache();
    }
    if (key === 'ai_service_mode' || key === 'ai_usage_limits') {
      invalidateAiGovernanceConfigCache();
    }

    return saved;
  }
}

export const adminGovernanceService = new AdminGovernanceService();
