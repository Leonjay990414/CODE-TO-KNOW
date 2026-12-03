import { prisma } from '../../config/database.js';
import { BadRequestError, NotFoundError } from '../../utils/errors.js';
import { logAuditEvent, sanitizeAuditDetails } from '../../utils/audit.js';
import { persistentEmailService } from '../../services/persistent-email.service.js';
import {
  MAX_ADMIN_PAGE_LIMIT,
  ReviewApplicationInput,
  ListUsersQuery,
  UpdateUserStatusInput,
  UpdateUserRoleInput,
  ListAdminQuestionsQuery,
  CreateAdminQuestionInput,
  UpdateAdminQuestionInput,
  UpdateAdminPracticalTaskInput,
  UpdateAdminPracticalStepInput,
} from './admin.schema.js';

function normalizePagination(page: number, limit: number, defaultLimit: number) {
  const safePage = Number.isInteger(page) && page >= 1 ? page : 1;
  const safeLimit =
    Number.isInteger(limit) && limit >= 1
      ? Math.min(limit, MAX_ADMIN_PAGE_LIMIT)
      : defaultLimit;
  return {
    page: safePage,
    limit: safeLimit,
    skip: (safePage - 1) * safeLimit,
  };
}

export class AdminService {
  /**
   * List teacher applications with pagination and status filter.
   */
  async listTeacherApplications(status?: 'PENDING' | 'APPROVED' | 'REJECTED', page = 1, limit = 20) {
    const pagination = normalizePagination(page, limit, 20);
    const skip = pagination.skip;

    const where = status ? { status } : {};

    const [applications, total] = await Promise.all([
      prisma.teacherApplication.findMany({
        where,
        skip,
        take: pagination.limit,
        orderBy: { createdAt: 'desc' },
        include: {
          user: {
            select: {
              id: true,
              email: true,
              displayName: true,
              status: true,
              createdAt: true,
            },
          },
        },
      }),
      prisma.teacherApplication.count({ where }),
    ]);

    return {
      applications,
      pagination: {
        page: pagination.page,
        limit: pagination.limit,
        total,
        totalPages: Math.ceil(total / pagination.limit),
      },
    };
  }

  /**
   * Approve teacher application and grant TEACHER role.
   */
  async approveTeacherApplication(
    applicationId: string,
    adminId: string,
    input: ReviewApplicationInput,
    ipAddress?: string,
    userAgent?: string
  ) {
    const application = await prisma.teacherApplication.findUnique({
      where: { id: applicationId },
      include: { user: true },
    });

    if (!application) {
      throw new NotFoundError('找不到指定的教師身分申請記錄');
    }

    if (application.status !== 'PENDING') {
      throw new BadRequestError(`該申請目前狀態為 ${application.status}，無法重複審核`);
    }

    if (
      !application.user ||
      application.user.deletedAt != null ||
      application.user.status === 'SUSPENDED' ||
      application.user.status === 'DISABLED'
    ) {
      throw new BadRequestError('申請人帳號已停用、凍結或刪除，無法處理教師資格申請');
    }

    // Ensure TEACHER role exists
    let teacherRole = await prisma.role.findUnique({
      where: { name: 'TEACHER' },
    });

    if (!teacherRole) {
      teacherRole = await prisma.role.create({
        data: {
          name: 'TEACHER',
          description: '教師：可管理班級、建立作業、發布測驗與檢視學習分析',
        },
      });
    }

    // Run in transaction: update application status & grant TEACHER role to applicant
    const [updatedApp] = await prisma.$transaction([
      prisma.teacherApplication.update({
        where: { id: applicationId },
        data: {
          status: 'APPROVED',
          reviewedBy: adminId,
          reviewedAt: new Date(),
          reviewNote: input.reviewNote || '審核通過，已開通教師權限',
        },
      }),
      prisma.userRole.upsert({
        where: {
          userId_roleId: {
            userId: application.userId,
            roleId: teacherRole.id,
          },
        },
        create: {
          userId: application.userId,
          roleId: teacherRole.id,
        },
        update: {},
      }),
      logAuditEvent({
        userId: adminId,
        action: 'TEACHER_APPLICATION_APPROVED',
        details: {
          applicationId,
          applicantUserId: application.userId,
          applicantEmail: application.user.email,
          note: input.reviewNote,
        },
        ipAddress,
        userAgent,
      }),
    ]);

    await persistentEmailService.notifySafely({
      userId: application.userId,
      recipientEmail: application.user.email,
      templateCode: 'TEACHER_REVIEW_RESULT',
      subject: '[碼上學 CODE TO KNOW] 恭喜！您的教師資格申請已通過審核',
      persistedPayload: {
        displayName: application.user.displayName,
        decision: 'APPROVED',
        decisionLabel: '審核通過',
        reviewNote: (input.reviewNote || '審核通過，已開通教師權限').slice(0, 500),
      },
      referenceType: 'TEACHER_APPLICATION',
      referenceId: applicationId,
      dedupeKey: `tapp_rev:${applicationId}:APPROVED`,
    });

    return updatedApp;
  }

  /**
   * Reject teacher application.
   */
  async rejectTeacherApplication(
    applicationId: string,
    adminId: string,
    input: ReviewApplicationInput,
    ipAddress?: string,
    userAgent?: string
  ) {
    const application = await prisma.teacherApplication.findUnique({
      where: { id: applicationId },
      include: { user: true },
    });

    if (!application) {
      throw new NotFoundError('找不到指定的教師身分申請記錄');
    }

    if (application.status !== 'PENDING') {
      throw new BadRequestError(`該申請目前狀態為 ${application.status}，無法重複審核`);
    }

    if (
      !application.user ||
      application.user.deletedAt != null ||
      application.user.status === 'SUSPENDED' ||
      application.user.status === 'DISABLED'
    ) {
      throw new BadRequestError('申請人帳號已停用、凍結或刪除，無法處理教師資格申請');
    }

    const [updatedApp] = await prisma.$transaction([
      prisma.teacherApplication.update({
        where: { id: applicationId },
        data: {
          status: 'REJECTED',
          reviewedBy: adminId,
          reviewedAt: new Date(),
          reviewNote: input.reviewNote || '審核未通過',
        },
      }),
      logAuditEvent({
        userId: adminId,
        action: 'TEACHER_APPLICATION_REJECTED',
        details: {
          applicationId,
          applicantUserId: application.userId,
          applicantEmail: application.user.email,
          note: input.reviewNote,
        },
        ipAddress,
        userAgent,
      }),
    ]);

    await persistentEmailService.notifySafely({
      userId: application.userId,
      recipientEmail: application.user.email,
      templateCode: 'TEACHER_REVIEW_RESULT',
      subject: '[碼上學 CODE TO KNOW] 教師資格申請審核結果通知',
      persistedPayload: {
        displayName: application.user.displayName,
        decision: 'REJECTED',
        decisionLabel: '審核未通過',
        reviewNote: (input.reviewNote || '審核未通過，請補齊相關證明後重新申請').slice(0, 500),
      },
      referenceType: 'TEACHER_APPLICATION',
      referenceId: applicationId,
      dedupeKey: `tapp_rev:${applicationId}:REJECTED`,
    });

    return updatedApp;
  }

  /**
   * List platform audit logs.
   */
  async listAuditLogs(page = 1, limit = 50) {
    const pagination = normalizePagination(page, limit, 50);

    const [rawLogs, total] = await Promise.all([
      prisma.auditLog.findMany({
        skip: pagination.skip,
        take: pagination.limit,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          userId: true,
          action: true,
          details: true,
          ipAddress: true,
          userAgent: true,
          createdAt: true,
          user: {
            select: { id: true, email: true, displayName: true },
          },
        },
      }),
      prisma.auditLog.count(),
    ]);

    const logs = rawLogs.map((entry) => ({
      ...entry,
      details: sanitizeAuditDetails(entry.details),
    }));

    return {
      logs,
      pagination: {
        page: pagination.page,
        limit: pagination.limit,
        total,
        totalPages: Math.ceil(total / pagination.limit),
      },
    };
  }

  /**
   * Retrieves real database platform metrics (users, roles, questions, attempts, practicals, apps).
   * All metrics are computed dynamically from actual DB records (strictly NO hardcoded numbers).
   */
  async getPlatformOverview() {
    const [
      totalUsers,
      activeUsers,
      studentCount,
      teacherCount,
      adminCount,
      totalClassrooms,
      activeClassrooms,
      totalQuestions,
      totalExamsTaken,
      totalPracticalPractices,
      pendingTeacherApplications,
      totalAuditLogs,
    ] = await Promise.all([
      prisma.user.count({ where: { deletedAt: null } }),
      prisma.user.count({ where: { status: 'ACTIVE', deletedAt: null } }),
      prisma.userRole.count({ where: { role: { name: 'STUDENT' } } }),
      prisma.userRole.count({ where: { role: { name: 'TEACHER' } } }),
      prisma.userRole.count({ where: { role: { name: 'ADMIN' } } }),
      prisma.class.count(),
      prisma.class.count({ where: { status: 'ACTIVE' } }),
      prisma.question.count(),
      prisma.examAttempt.count({ where: { submittedAt: { not: null } } }),
      prisma.practicalProgress.count(),
      prisma.teacherApplication.count({ where: { status: 'PENDING' } }),
      prisma.auditLog.count(),
    ]);

    return {
      users: {
        total: totalUsers,
        active: activeUsers,
        students: studentCount,
        teachers: teacherCount,
        admins: adminCount,
      },
      classrooms: {
        total: totalClassrooms,
        active: activeClassrooms,
      },
      content: {
        officialQuestionsCount: totalQuestions,
        examAttemptsTaken: totalExamsTaken,
        practicalPracticesCount: totalPracticalPractices,
      },
      governance: {
        pendingTeacherApplications,
        totalAuditLogs,
      },
    };
  }

  /**
   * Lists users with search (email/displayName), role filter, status filter, and pagination.
   */
  async listUsers(query: ListUsersQuery) {
    const pagination = normalizePagination(query.page || 1, query.limit || 20, 20);
    const skip = pagination.skip;

    const where: any = {
      deletedAt: null,
    };

    if (query.search && query.search.trim() !== '') {
      const q = query.search.trim();
      where.OR = [
        { email: { contains: q, mode: 'insensitive' } },
        { displayName: { contains: q, mode: 'insensitive' } },
      ];
    }

    if (query.role) {
      where.roles = {
        some: {
          role: { name: query.role },
        },
      };
    }

    if (query.status) {
      where.status = query.status;
    }

    const [users, total] = await Promise.all([
      prisma.user.findMany({
        where,
        skip,
        take: pagination.limit,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          email: true,
          displayName: true,
          avatarUrl: true,
          status: true,
          createdAt: true,
          roles: {
            select: {
              role: { select: { name: true } },
            },
          },
          _count: {
            select: {
              examAttempts: true,
              practicalProgresses: true,
              classEnrollments: true,
            },
          },
        },
      }),
      prisma.user.count({ where }),
    ]);

    return {
      users: users.map((u) => ({
        id: u.id,
        email: u.email,
        displayName: u.displayName,
        avatarUrl: u.avatarUrl,
        status: u.status,
        createdAt: u.createdAt.toISOString(),
        roles: u.roles.map((r) => r.role.name),
        activityCounts: {
          exams: u._count.examAttempts,
          practicals: u._count.practicalProgresses,
          enrolledClasses: u._count.classEnrollments,
        },
      })),
      pagination: {
        page: pagination.page,
        limit: pagination.limit,
        total,
        totalPages: Math.ceil(total / pagination.limit),
      },
    };
  }

  /**
   * Updates user status (ACTIVE, SUSPENDED, DISABLED).
   * Prevents admin from locking themselves out.
   */
  async updateUserStatus(
    adminId: string,
    targetUserId: string,
    input: UpdateUserStatusInput,
    ipAddress?: string,
    userAgent?: string
  ) {
    if (adminId === targetUserId) {
      throw new BadRequestError('安全防護：管理員無法修改自己的帳號狀態');
    }

    const targetUser = await prisma.user.findUnique({
      where: { id: targetUserId },
    });

    if (!targetUser) {
      throw new NotFoundError('找不到指定的使用者帳號');
    }

    const updated = await prisma.$transaction(async (tx) => {
      const u = await tx.user.update({
        where: { id: targetUserId },
        data: { status: input.status },
        select: { id: true, email: true, displayName: true, status: true },
      });

      await logAuditEvent({
        userId: adminId,
        action: 'USER_STATUS_UPDATED',
        details: {
          targetUserId,
          targetUserEmail: u.email,
          previousStatus: targetUser.status,
          newStatus: input.status,
        },
        ipAddress,
        userAgent,
      });

      return u;
    });

    return updated;
  }

  /**
   * Grants or revokes user roles (STUDENT, TEACHER, ADMIN).
   * Prevents admin from revoking their own ADMIN role.
   */
  async updateUserRole(
    adminId: string,
    targetUserId: string,
    input: UpdateUserRoleInput,
    ipAddress?: string,
    userAgent?: string
  ) {
    if (adminId === targetUserId && input.role === 'ADMIN' && input.action === 'revoke') {
      throw new BadRequestError('安全防護：管理員無法撤銷自己的管理員權限');
    }

    const targetUser = await prisma.user.findUnique({
      where: { id: targetUserId },
    });

    if (!targetUser) {
      throw new NotFoundError('找不到指定的使用者帳號');
    }

    let role = await prisma.role.findUnique({
      where: { name: input.role },
    });

    if (!role) {
      role = await prisma.role.create({
        data: {
          name: input.role,
          description: input.role === 'ADMIN' ? '平台管理員' : input.role === 'TEACHER' ? '教師' : '一般學員',
        },
      });
    }

    await prisma.$transaction(async (tx) => {
      if (input.action === 'grant') {
        await tx.userRole.upsert({
          where: {
            userId_roleId: {
              userId: targetUserId,
              roleId: role.id,
            },
          },
          create: {
            userId: targetUserId,
            roleId: role.id,
          },
          update: {},
        });
      } else {
        await tx.userRole.deleteMany({
          where: {
            userId: targetUserId,
            roleId: role.id,
          },
        });
      }

      await logAuditEvent({
        userId: adminId,
        action: input.action === 'grant' ? 'USER_ROLE_GRANTED' : 'USER_ROLE_REVOKED',
        details: {
          targetUserId,
          targetUserEmail: targetUser.email,
          role: input.role,
        },
        ipAddress,
        userAgent,
      });
    });

    const refreshedUser = await prisma.user.findUnique({
      where: { id: targetUserId },
      select: {
        id: true,
        email: true,
        displayName: true,
        status: true,
        roles: {
          select: { role: { select: { name: true } } },
        },
      },
    });

    return {
      id: refreshedUser?.id,
      email: refreshedUser?.email,
      displayName: refreshedUser?.displayName,
      status: refreshedUser?.status,
      roles: refreshedUser?.roles.map((r) => r.role.name) || [],
    };
  }

  /**
   * List theory questions for Admin Question Bank management (supports ACTIVE / DEPRECATED / ALL).
   */
  async listQuestions(query: ListAdminQuestionsQuery) {
    const pagination = normalizePagination(
      Number(query.page) || 1,
      Number(query.limit) || 20,
      20
    );

    const where: any = {};
    if (query.status && query.status !== 'ALL') {
      where.status = query.status;
    }
    if (query.questionType) {
      where.questionType = query.questionType;
    }
    if (query.subjectCode && query.subjectCode.trim()) {
      where.subject = {
        code: query.subjectCode.trim(),
      };
    }
    if (query.search && query.search.trim()) {
      const keyword = query.search.trim();
      where.OR = [
        { questionText: { contains: keyword, mode: 'insensitive' } },
        { explanation: { contains: keyword, mode: 'insensitive' } },
        { sourceName: { contains: keyword, mode: 'insensitive' } },
      ];
    }

    const [questions, total, subjects] = await Promise.all([
      prisma.question.findMany({
        where,
        skip: pagination.skip,
        take: pagination.limit,
        orderBy: [{ subject: { displayOrder: 'asc' } }, { officialNumber: 'asc' }, { createdAt: 'desc' }],
        include: {
          subject: {
            select: {
              id: true,
              code: true,
              title: true,
              certification: {
                select: { code: true, name: true },
              },
            },
          },
          options: {
            orderBy: { displayOrder: 'asc' },
            select: {
              id: true,
              key: true,
              text: true,
              displayOrder: true,
            },
          },
        },
      }),
      prisma.question.count({ where }),
      prisma.subject.findMany({
        where: { examType: 'THEORY' },
        orderBy: { displayOrder: 'asc' },
        select: {
          id: true,
          code: true,
          title: true,
          _count: { select: { questions: true } },
        },
      }),
    ]);

    return {
      questions,
      subjects: subjects.map((s) => ({
        id: s.id,
        code: s.code,
        title: s.title,
        questionCount: s._count.questions,
      })),
      pagination: {
        page: pagination.page,
        limit: pagination.limit,
        total,
        totalPages: Math.ceil(total / pagination.limit) || 1,
      },
    };
  }

  private validateQuestionOptionsAndAnswer(
    options: Array<{ key: string; text: string }>,
    correctAnswer: string,
    questionType: string
  ) {
    const keys = options.map((o) => o.key);
    const uniqueKeys = new Set(keys);
    if (uniqueKeys.size !== keys.length) {
      throw new BadRequestError('選項代號 (A/B/C/D) 不得重複');
    }

    const answerKeys = correctAnswer.split(',').filter(Boolean);
    const uniqueAnswers = new Set(answerKeys);
    if (uniqueAnswers.size !== answerKeys.length) {
      throw new BadRequestError('正確答案包含重複選項代號');
    }
    if (questionType !== 'MULTIPLE_CHOICE' && answerKeys.length > 1) {
      throw new BadRequestError('單選題或是非題僅能指定單一正確答案');
    }
    for (const ansKey of answerKeys) {
      if (!uniqueKeys.has(ansKey)) {
        throw new BadRequestError(`正確答案 ${ansKey} 不存在於所提供的選項中`);
      }
    }
  }

  /**
   * Create a new question + options atomically (ADMIN only) and log AuditLog.
   */
  async createQuestion(
    adminId: string,
    input: CreateAdminQuestionInput,
    ipAddress?: string,
    userAgent?: string
  ) {
    this.validateQuestionOptionsAndAnswer(input.options, input.correctAnswer, input.questionType);

    const subject = await prisma.subject.findFirst({
      where: { code: input.subjectCode },
    });

    if (!subject) {
      throw new NotFoundError(`找不到指定的科目代碼：${input.subjectCode}`);
    }

    const created = await prisma.$transaction(async (tx) => {
      const question = await tx.question.create({
        data: {
          subjectId: subject.id,
          officialNumber: input.officialNumber ?? null,
          questionText: input.questionText,
          codeSnippet: input.codeSnippet ?? null,
          questionType: input.questionType,
          difficulty: input.difficulty,
          correctAnswer: input.correctAnswer,
          explanation: input.explanation,
          sourceName: input.sourceName,
          sourceVersion: input.sourceVersion,
          status: 'ACTIVE',
          options: {
            create: input.options.map((opt, idx) => ({
              key: opt.key,
              text: opt.text,
              displayOrder: idx + 1,
            })),
          },
        },
        include: {
          subject: {
            select: {
              id: true,
              code: true,
              title: true,
            },
          },
          options: {
            orderBy: { displayOrder: 'asc' },
          },
        },
      });

      await logAuditEvent({
        userId: adminId,
        action: 'ADMIN_QUESTION_CREATED',
        details: {
          questionId: question.id,
          subjectCode: subject.code,
          questionType: question.questionType,
          sourceVersion: question.sourceVersion,
        },
        ipAddress,
        userAgent,
      });

      return question;
    });

    return created;
  }

  /**
   * Update question content, options, or ACTIVE/DEPRECATED status (ADMIN only).
   */
  async updateQuestion(
    adminId: string,
    questionId: string,
    input: UpdateAdminQuestionInput,
    ipAddress?: string,
    userAgent?: string
  ) {
    if (Object.keys(input).length === 0) {
      throw new BadRequestError('請至少提供一個需要更新的題目欄位');
    }

    const existing = await prisma.question.findUnique({
      where: { id: questionId },
      include: { options: { orderBy: { displayOrder: 'asc' } } },
    });

    if (!existing) {
      throw new NotFoundError('找不到指定的題目紀錄');
    }

    const effectiveOptions = input.options ?? existing.options.map((o) => ({ key: o.key, text: o.text }));
    const effectiveAnswer = input.correctAnswer ?? existing.correctAnswer;
    const effectiveType = input.questionType ?? existing.questionType;

    this.validateQuestionOptionsAndAnswer(effectiveOptions, effectiveAnswer, effectiveType);

    const updated = await prisma.$transaction(async (tx) => {
      if (input.options) {
        await tx.questionOption.deleteMany({
          where: { questionId },
        });
        await tx.questionOption.createMany({
          data: input.options.map((opt, idx) => ({
            questionId,
            key: opt.key,
            text: opt.text,
            displayOrder: idx + 1,
          })),
        });
      }

      const question = await tx.question.update({
        where: { id: questionId },
        data: {
          ...(input.questionText !== undefined ? { questionText: input.questionText } : {}),
          ...(input.codeSnippet !== undefined ? { codeSnippet: input.codeSnippet } : {}),
          ...(input.questionType !== undefined ? { questionType: input.questionType } : {}),
          ...(input.difficulty !== undefined ? { difficulty: input.difficulty } : {}),
          ...(input.correctAnswer !== undefined ? { correctAnswer: input.correctAnswer } : {}),
          ...(input.explanation !== undefined ? { explanation: input.explanation } : {}),
          ...(input.sourceName !== undefined ? { sourceName: input.sourceName } : {}),
          ...(input.sourceVersion !== undefined ? { sourceVersion: input.sourceVersion } : {}),
          ...(input.status !== undefined ? { status: input.status } : {}),
        },
        include: {
          subject: {
            select: {
              id: true,
              code: true,
              title: true,
            },
          },
          options: {
            orderBy: { displayOrder: 'asc' },
          },
        },
      });

      await logAuditEvent({
        userId: adminId,
        action: 'ADMIN_QUESTION_UPDATED',
        details: {
          questionId: question.id,
          updatedFields: Object.keys(input),
          status: question.status,
        },
        ipAddress,
        userAgent,
      });

      return question;
    });

    return updated;
  }

  /**
   * Soft-archive (DEPRECATE) a question so historical exam snapshots & wrong-question records remain intact.
   */
  async archiveQuestion(
    adminId: string,
    questionId: string,
    ipAddress?: string,
    userAgent?: string
  ) {
    const existing = await prisma.question.findUnique({
      where: { id: questionId },
    });

    if (!existing) {
      throw new NotFoundError('找不到指定的題目紀錄');
    }

    const archived = await prisma.$transaction(async (tx) => {
      const question = await tx.question.update({
        where: { id: questionId },
        data: { status: 'DEPRECATED' },
        select: {
          id: true,
          status: true,
          questionText: true,
          updatedAt: true,
        },
      });

      await logAuditEvent({
        userId: adminId,
        action: 'ADMIN_QUESTION_ARCHIVED',
        details: {
          questionId: question.id,
          previousStatus: existing.status,
          newStatus: 'DEPRECATED',
        },
        ipAddress,
        userAgent,
      });

      return question;
    });

    return archived;
  }

  /**
   * List all official practical tasks and their ordered steps for Admin management.
   */
  async listPracticals() {
    const tasks = await prisma.practicalTask.findMany({
      orderBy: { taskNumber: 'asc' },
      include: {
        steps: {
          orderBy: [{ version: 'asc' }, { stepNumber: 'asc' }],
          select: {
            id: true,
            version: true,
            stepNumber: true,
            title: true,
            description: true,
            pitfallWarning: true,
            updatedAt: true,
          },
        },
        _count: {
          select: {
            progresses: true,
            steps: true,
          },
        },
      },
    });

    return {
      tasks: tasks.map((t) => ({
        id: t.id,
        taskCode: t.taskCode,
        taskNumber: t.taskNumber,
        title: t.title,
        theme: t.theme,
        canvasWidth: t.canvasWidth,
        estimatedMinutes: t.estimatedMinutes,
        materialPath: t.materialPath,
        status: t.status,
        stepCount: t._count.steps,
        practiceCount: t._count.progresses,
        updatedAt: t.updatedAt,
        steps: t.steps,
      })),
    };
  }

  /**
   * Update practical task metadata / status (AVAILABLE | MAINTENANCE) and log AuditLog.
   */
  async updatePracticalTask(
    adminId: string,
    taskId: string,
    input: UpdateAdminPracticalTaskInput,
    ipAddress?: string,
    userAgent?: string
  ) {
    if (Object.keys(input).length === 0) {
      throw new BadRequestError('請至少提供一個要更新的術科題組欄位');
    }

    const existing = await prisma.practicalTask.findUnique({ where: { id: taskId } });
    if (!existing) {
      throw new NotFoundError('找不到指定的術科題組');
    }

    const updated = await prisma.$transaction(async (tx) => {
      const task = await tx.practicalTask.update({
        where: { id: taskId },
        data: {
          ...(input.title !== undefined ? { title: input.title } : {}),
          ...(input.theme !== undefined ? { theme: input.theme } : {}),
          ...(input.estimatedMinutes !== undefined ? { estimatedMinutes: input.estimatedMinutes } : {}),
          ...(input.status !== undefined ? { status: input.status } : {}),
          ...(input.defaultHtmlCode !== undefined ? { defaultHtmlCode: input.defaultHtmlCode } : {}),
          ...(input.defaultCssCode !== undefined ? { defaultCssCode: input.defaultCssCode } : {}),
          ...(input.defaultJsCode !== undefined ? { defaultJsCode: input.defaultJsCode } : {}),
        },
      });

      await logAuditEvent({
        userId: adminId,
        action: 'ADMIN_PRACTICAL_TASK_UPDATED',
        details: {
          taskId: task.id,
          taskCode: task.taskCode,
          updatedFields: Object.keys(input),
          status: task.status,
        },
        ipAddress,
        userAgent,
      });

      return task;
    });

    return updated;
  }

  /**
   * Update practical step title / description / pitfallWarning and log AuditLog.
   */
  async updatePracticalStep(
    adminId: string,
    stepId: string,
    input: UpdateAdminPracticalStepInput,
    ipAddress?: string,
    userAgent?: string
  ) {
    if (Object.keys(input).length === 0) {
      throw new BadRequestError('請至少提供一個要更新的術科步驟欄位');
    }

    const existing = await prisma.practicalStep.findUnique({ where: { id: stepId } });
    if (!existing) {
      throw new NotFoundError('找不到指定的術科操作步驟');
    }

    const updated = await prisma.$transaction(async (tx) => {
      const step = await tx.practicalStep.update({
        where: { id: stepId },
        data: {
          ...(input.title !== undefined ? { title: input.title } : {}),
          ...(input.description !== undefined ? { description: input.description } : {}),
          ...(input.pitfallWarning !== undefined ? { pitfallWarning: input.pitfallWarning } : {}),
        },
      });

      await logAuditEvent({
        userId: adminId,
        action: 'ADMIN_PRACTICAL_STEP_UPDATED',
        details: {
          stepId: step.id,
          taskId: step.taskId,
          version: step.version,
          stepNumber: step.stepNumber,
          updatedFields: Object.keys(input),
        },
        ipAddress,
        userAgent,
      });

      return step;
    });

    return updated;
  }
}

export const adminService = new AdminService();
