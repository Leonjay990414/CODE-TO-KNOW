import crypto from 'crypto';
import path from 'path';
import { prisma } from '../../config/database.js';
import { env } from '../../config/env.js';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '../../utils/errors.js';
import { logAuditEvent } from '../../utils/audit.js';
import { recordSecurityEventSafely } from '../../utils/security-events.js';
import { generateSecureJoinCode } from '../../utils/joinCode.js';

// =============================================================================
// Shared Validation & Safety Helpers
// =============================================================================

const ALLOWED_HTML_PACKAGE_EXTENSIONS = new Set([
  '.html',
  '.htm',
  '.css',
  '.js',
  '.json',
  '.svg',
  '.png',
  '.jpg',
  '.jpeg',
  '.gif',
  '.webp',
  '.woff',
  '.woff2',
  '.txt',
  '.md',
]);

const MAX_HTML_SINGLE_FILE_BYTES = 2 * 1024 * 1024; // 2 MB
const MAX_HTML_PACKAGE_TOTAL_BYTES = 8 * 1024 * 1024; // 8 MB
const MAX_HTML_PACKAGE_FILES = 100;

const RESERVED_HTML_SLUGS = new Set([
  'admin',
  'api',
  'login',
  'logout',
  'register',
  'assets',
  'preview',
  'system',
  'ops',
]);

export interface HtmlMaterialFileInput {
  relativePath: string;
  contentText: string;
  encoding?: 'utf8' | 'base64';
  mimeType?: string;
}

const MIME_BY_EXT: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.htm': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
};

export function sanitizeHtmlPackageRelativePath(rawPath: string): string {
  if (!rawPath || typeof rawPath !== 'string') {
    throw new BadRequestError('檔案相對路徑不得為空');
  }
  if (rawPath.includes('\0') || rawPath.includes('\\')) {
    throw new BadRequestError('資安攔截：禁止使用反斜線或空字元路徑');
  }
  const normalized = path.posix.normalize(rawPath.trim().replace(/^\/+/, ''));
  if (
    !normalized ||
    normalized === '.' ||
    normalized.startsWith('../') ||
    normalized.includes('/../') ||
    normalized.startsWith('/') ||
    normalized.split('/').some((seg) => seg.startsWith('.'))
  ) {
    throw new BadRequestError(`資安攔截：無效或不安全的相對路徑 (${rawPath})`);
  }
  const ext = path.posix.extname(normalized).toLowerCase();
  if (!ALLOWED_HTML_PACKAGE_EXTENSIONS.has(ext)) {
    throw new BadRequestError(
      `不支援的檔案副檔名 (${ext || '無'})，僅允許 HTML / CSS / JS / JSON / SVG / PNG / JPG / GIF / WebP / 字型`
    );
  }
  return normalized;
}

function resolveFileContentBuffer(input: HtmlMaterialFileInput, safePath: string) {
  const ext = path.posix.extname(safePath).toLowerCase();
  const encoding: 'utf8' | 'base64' = input.encoding === 'base64' ? 'base64' : 'utf8';
  const buf =
    encoding === 'base64'
      ? Buffer.from(input.contentText, 'base64')
      : Buffer.from(input.contentText, 'utf8');

  if (buf.byteLength > MAX_HTML_SINGLE_FILE_BYTES) {
    throw new BadRequestError(
      `檔案 ${safePath} 大小 (${buf.byteLength} bytes) 超過單檔上限 2 MB`
    );
  }

  const mimeType = input.mimeType || MIME_BY_EXT[ext] || 'application/octet-stream';
  const sha256Hash = crypto.createHash('sha256').update(buf).digest('hex');

  return {
    relativePath: safePath,
    mimeType,
    encoding,
    contentText: encoding === 'base64' ? buf.toString('base64') : input.contentText,
    sizeBytes: buf.byteLength,
    sha256Hash,
  };
}

export const DEFAULT_GAME_CONFIGS = [
  {
    gameType: 'puzzle',
    gameName: 'Code Puzzle 程式邏輯拼圖',
    isEnabled: true,
    timeLimitSeconds: 0,
    tolerancePercentage: 0,
    scoreMultiplier: 1.0,
    levelCount: 4,
    questionCount: 10,
    paramsJson: { hintPenalty: 5 },
  },
  {
    gameType: 'css',
    gameName: 'CSS Designer 樣式調校大師',
    isEnabled: true,
    timeLimitSeconds: 0,
    tolerancePercentage: 5,
    scoreMultiplier: 1.0,
    levelCount: 4,
    questionCount: 10,
    paramsJson: { previewGrid: true },
  },
  {
    gameType: 'bug-hunter',
    gameName: 'Bug Hunter 除錯特工隊',
    isEnabled: true,
    timeLimitSeconds: 0,
    tolerancePercentage: 0,
    scoreMultiplier: 1.0,
    levelCount: 4,
    questionCount: 10,
    paramsJson: { showLineNumbers: true },
  },
  {
    gameType: 'quiz-rush',
    gameName: 'Quiz Rush 證照競速快問快答',
    isEnabled: true,
    timeLimitSeconds: 10,
    tolerancePercentage: 0,
    scoreMultiplier: 1.0,
    levelCount: 4,
    questionCount: 15,
    paramsJson: { streakBonus: true },
  },
  {
    gameType: 'web-builder',
    gameName: 'Web Builder 網頁架構拼裝',
    isEnabled: true,
    timeLimitSeconds: 0,
    tolerancePercentage: 5,
    scoreMultiplier: 1.0,
    levelCount: 4,
    questionCount: 8,
    paramsJson: { strictSemanticCheck: true },
  },
] as const;

export function isOfficialProtectedQuestion(question: {
  officialNumber?: number | null;
  sourceName?: string | null;
  sourceOrigin?: string | null;
}): boolean {
  if (question.sourceOrigin === 'PLATFORM_SUPPLEMENT') return false;
  if (question.sourceOrigin === 'OFFICIAL_SOURCE') return true;
  if (question.officialNumber !== null && question.officialNumber !== undefined) return true;
  return /勞動部|17300/.test(question.sourceName || '');
}

// =============================================================================
// Admin Extended Service
// =============================================================================

export class AdminExtendedService {
  // ---------------------------------------------------------------------------
  // Module C: Student Learning Detail Drilldown
  // ---------------------------------------------------------------------------
  async getStudentLearningDetail(
    studentId: string,
    adminId: string,
    ipAddress?: string,
    userAgent?: string
  ) {
    const user = await prisma.user.findUnique({
      where: { id: studentId },
      select: {
        id: true,
        email: true,
        displayName: true,
        status: true,
        createdAt: true,
        deletedAt: true,
        roles: { select: { role: { select: { name: true } } } },
        profile: {
          select: {
            nickname: true,
            educationLevel: true,
            bio: true,
            timezone: true,
          },
        },
        classEnrollments: {
          where: { status: 'JOINED' },
          include: {
            class: {
              select: {
                id: true,
                name: true,
                joinCode: true,
                creator: { select: { displayName: true } },
              },
            },
          },
        },
        unitProgresses: {
          orderBy: { lastStudiedAt: 'desc' },
          include: {
            subject: { select: { id: true, code: true, title: true } },
          },
        },
        wrongQuestions: {
          orderBy: { lastAttemptAt: 'desc' },
          take: 25,
          include: {
            question: {
              select: {
                id: true,
                officialNumber: true,
                questionText: true,
                subject: { select: { code: true, title: true } },
              },
            },
          },
        },
        questionBookmarks: {
          orderBy: { createdAt: 'desc' },
          take: 20,
          include: {
            question: {
              select: {
                id: true,
                officialNumber: true,
                questionText: true,
                subject: { select: { code: true, title: true } },
              },
            },
          },
        },
        resourceAnnotations: {
          orderBy: { updatedAt: 'desc' },
          take: 30,
          select: {
            id: true,
            assetKey: true,
            pageNumber: true,
            personalNote: true,
            readingPage: true,
            bookmarked: true,
            annotationsJson: true,
            updatedAt: true,
          },
        },
        practicalProgresses: {
          orderBy: { updatedAt: 'desc' },
          include: {
            task: { select: { id: true, taskNumber: true, taskCode: true, title: true } },
          },
        },
        examAttempts: {
          orderBy: { startedAt: 'desc' },
          take: 15,
          select: {
            id: true,
            score: true,
            correctCount: true,
            wrongCount: true,
            status: true,
            startedAt: true,
            submittedAt: true,
            examPaper: { select: { title: true, totalQuestions: true } },
          },
        },
        studyTimeLogs: {
          orderBy: { studyDate: 'desc' },
          take: 15,
          select: {
            id: true,
            studyDate: true,
            moduleType: true,
            durationSeconds: true,
          },
        },
        gamePlaySessions: {
          orderBy: { createdAt: 'desc' },
          take: 15,
          select: {
            id: true,
            gameType: true,
            level: true,
            score: true,
            accuracyPct: true,
            createdAt: true,
          },
        },
      },
    });

    if (!user || user.deletedAt !== null) {
      throw new NotFoundError('找不到指定的學生帳號');
    }

    await logAuditEvent({
      userId: adminId,
      action: 'ADMIN_STUDENT_DETAIL_VIEWED',
      details: { targetStudentId: studentId, targetEmail: user.email },
      ipAddress,
      userAgent,
    });

    const totalStudySec = user.studyTimeLogs.reduce((acc, log) => acc + log.durationSeconds, 0);

    return {
      student: {
        id: user.id,
        email: user.email,
        displayName: user.displayName,
        status: user.status,
        createdAt: user.createdAt.toISOString(),
        roles: user.roles.map((r) => r.role.name),
        profile: user.profile,
      },
      enrolledClasses: user.classEnrollments.map((e) => ({
        classId: e.class.id,
        name: e.class.name,
        joinCode: e.class.joinCode,
        teacherName: e.class.creator.displayName,
        joinedAt: e.joinedAt.toISOString(),
      })),
      unitProgresses: user.unitProgresses.map((u) => ({
        subjectCode: u.subject.code,
        subjectTitle: u.subject.title,
        completedQuestions: u.completedQuestions,
        accuracyRate: u.accuracyRate,
        status: u.status,
        lastStudiedAt: u.lastStudiedAt.toISOString(),
      })),
      wrongQuestions: user.wrongQuestions.map((w) => ({
        id: w.id,
        questionId: w.questionId,
        officialNumber: w.question.officialNumber,
        subjectTitle: w.question.subject.title,
        questionText: w.question.questionText,
        wrongCount: w.wrongCount,
        masteryStatus: w.masteryStatus,
        lastWrongAt: w.lastAttemptAt.toISOString(),
      })),
      bookmarks: user.questionBookmarks.map((b) => ({
        id: b.id,
        questionId: b.questionId,
        officialNumber: b.question.officialNumber,
        subjectTitle: b.question.subject.title,
        questionText: b.question.questionText,
        note: b.note,
        createdAt: b.createdAt.toISOString(),
      })),
      resourceAnnotations: user.resourceAnnotations.map((a) => ({
        id: a.id,
        assetKey: a.assetKey,
        pageNumber: a.pageNumber,
        readingPage: a.readingPage,
        bookmarked: a.bookmarked,
        personalNote: a.personalNote,
        highlightCount: Array.isArray(a.annotationsJson) ? a.annotationsJson.length : 0,
        updatedAt: a.updatedAt.toISOString(),
      })),
      practicalProgresses: user.practicalProgresses.map((p) => ({
        id: p.id,
        taskNumber: p.task.taskNumber,
        taskCode: p.task.taskCode,
        taskTitle: p.task.title,
        status: p.status,
        practiceCount: p.practiceCount,
        completedAt: p.completedAt ? p.completedAt.toISOString() : null,
        updatedAt: p.updatedAt.toISOString(),
      })),
      examAttempts: user.examAttempts.map((e) => ({
        id: e.id,
        paperTitle: e.examPaper?.title || '模擬測驗',
        score: e.score !== null ? Number(e.score) : null,
        correctCount: e.correctCount,
        totalQuestions: e.examPaper?.totalQuestions ?? null,
        status: e.status,
        startedAt: e.startedAt.toISOString(),
        submittedAt: e.submittedAt ? e.submittedAt.toISOString() : null,
      })),
      studySummary: {
        recentLoggedMinutes: Math.round(totalStudySec / 60),
        recentLogsCount: user.studyTimeLogs.length,
        recentActivity: user.studyTimeLogs.map((l) => ({
          studyDate: l.studyDate,
          activityType: l.moduleType,
          durationSec: l.durationSeconds,
        })),
      },
      gamePlaySessions: user.gamePlaySessions.map((g) => ({
        id: g.id,
        gameType: g.gameType,
        level: g.level,
        score: g.score,
        accuracyPct: g.accuracyPct,
        createdAt: g.createdAt.toISOString(),
      })),
    };
  }

  // ---------------------------------------------------------------------------
  // Module D: Teacher Governance List & Profile Update
  // ---------------------------------------------------------------------------
  async listTeachers(search?: string) {
    const where: any = {
      deletedAt: null,
      roles: { some: { role: { name: 'TEACHER' } } },
    };
    if (search && search.trim()) {
      const q = search.trim();
      where.OR = [
        { email: { contains: q, mode: 'insensitive' } },
        { displayName: { contains: q, mode: 'insensitive' } },
        { teacherProfile: { schoolName: { contains: q, mode: 'insensitive' } } },
      ];
    }

    const teachers = await prisma.user.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        email: true,
        displayName: true,
        status: true,
        createdAt: true,
        teacherProfile: true,
        createdClasses: {
          select: {
            id: true,
            name: true,
            status: true,
            _count: { select: { enrollments: true } },
          },
        },
        teacherApplications: {
          orderBy: { createdAt: 'desc' },
          take: 1,
          select: {
            id: true,
            status: true,
            schoolName: true,
            reviewedAt: true,
          },
        },
      },
    });

    return {
      teachers: teachers.map((t) => ({
        id: t.id,
        email: t.email,
        displayName: t.displayName,
        status: t.status,
        createdAt: t.createdAt.toISOString(),
        teacherProfile: t.teacherProfile,
        classCount: t.createdClasses.length,
        classes: t.createdClasses.map((c) => ({
          id: c.id,
          name: c.name,
          status: c.status,
          studentCount: c._count.enrollments,
        })),
        latestApplication: t.teacherApplications[0] || null,
      })),
    };
  }

  async updateTeacherProfile(
    teacherId: string,
    adminId: string,
    input: {
      schoolName?: string;
      department?: string;
      title?: string | null;
      isVerified?: boolean;
    },
    ipAddress?: string,
    userAgent?: string
  ) {
    const target = await prisma.user.findUnique({
      where: { id: teacherId },
      include: { roles: { select: { role: { select: { name: true } } } }, teacherProfile: true },
    });
    if (!target || target.deletedAt !== null) {
      throw new NotFoundError('找不到指定的教師帳號');
    }
    const isTeacher = target.roles.some((r) => r.role.name === 'TEACHER');
    if (!isTeacher) {
      throw new BadRequestError('此帳號目前尚未具備 TEACHER 角色');
    }

    const profile = await prisma.teacherProfile.upsert({
      where: { userId: teacherId },
      create: {
        userId: teacherId,
        schoolName: input.schoolName || target.teacherProfile?.schoolName || '未填寫學校',
        department: input.department || target.teacherProfile?.department || '資訊相關科系',
        title: input.title ?? null,
        isVerified: input.isVerified ?? true,
      },
      update: {
        ...(input.schoolName !== undefined ? { schoolName: input.schoolName } : {}),
        ...(input.department !== undefined ? { department: input.department } : {}),
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(input.isVerified !== undefined ? { isVerified: input.isVerified } : {}),
      },
    });

    await logAuditEvent({
      userId: adminId,
      action: 'ADMIN_TEACHER_PROFILE_UPDATED',
      details: { teacherId, updatedFields: Object.keys(input) },
      ipAddress,
      userAgent,
    });

    return { teacherProfile: profile };
  }

  // ---------------------------------------------------------------------------
  // Module E: Admin Classroom Creation, Editing, Member & Announcement Control
  // ---------------------------------------------------------------------------
  async createAdminClassroom(
    adminId: string,
    input: {
      name: string;
      description?: string | null;
      teacherId: string;
      certificationCode?: string;
    },
    ipAddress?: string,
    userAgent?: string
  ) {
    const teacher = await prisma.user.findUnique({
      where: { id: input.teacherId },
      include: { roles: { select: { role: { select: { name: true } } } } },
    });
    if (!teacher || teacher.deletedAt !== null) {
      throw new NotFoundError('找不到指定的授課教師帳號');
    }
    const hasTeachingRole = teacher.roles.some((r) =>
      ['TEACHER', 'ADMIN', 'PLATFORM_ADMIN'].includes(r.role.name)
    );
    if (!hasTeachingRole) {
      throw new BadRequestError('指派的授課教師必須具備 TEACHER 或管理員角色');
    }

    const cert = await prisma.certification.findFirst({
      where: input.certificationCode ? { code: input.certificationCode } : { status: 'ACTIVE' },
      orderBy: { createdAt: 'asc' },
    });
    if (!cert) {
      throw new NotFoundError('找不到指定的證照科別');
    }

    let joinCode = '';
    for (let i = 0; i < 6; i++) {
      const candidate = generateSecureJoinCode();
      const exists = await prisma.class.findUnique({ where: { joinCode: candidate } });
      if (!exists) {
        joinCode = candidate;
        break;
      }
    }
    if (!joinCode) {
      throw new BadRequestError('無法產生唯一班級加入碼，請稍後再試');
    }

    const classroom = await prisma.class.create({
      data: {
        name: input.name,
        description: input.description ?? null,
        creatorId: teacher.id,
        certificationId: cert.id,
        joinCode,
        status: 'ACTIVE',
      },
      include: {
        creator: { select: { id: true, displayName: true, email: true } },
        certification: { select: { code: true, name: true } },
      },
    });

    await logAuditEvent({
      userId: adminId,
      action: 'ADMIN_CLASSROOM_CREATED',
      details: { classId: classroom.id, name: classroom.name, teacherId: teacher.id },
      ipAddress,
      userAgent,
    });

    return classroom;
  }

  async updateAdminClassroom(
    classId: string,
    adminId: string,
    input: {
      name?: string;
      description?: string | null;
      status?: 'ACTIVE' | 'ARCHIVED';
      teacherId?: string;
    },
    ipAddress?: string,
    userAgent?: string
  ) {
    const existing = await prisma.class.findUnique({ where: { id: classId } });
    if (!existing) {
      throw new NotFoundError('找不到指定的班級');
    }

    if (input.teacherId) {
      const teacher = await prisma.user.findUnique({
        where: { id: input.teacherId },
        include: { roles: { select: { role: { select: { name: true } } } } },
      });
      if (!teacher || teacher.deletedAt !== null) {
        throw new NotFoundError('找不到指定的新授課教師帳號');
      }
      const canTeach = teacher.roles.some((r) =>
        ['TEACHER', 'ADMIN', 'PLATFORM_ADMIN'].includes(r.role.name)
      );
      if (!canTeach) {
        throw new BadRequestError('指派教師必須具備 TEACHER 角色');
      }
    }

    const updated = await prisma.class.update({
      where: { id: classId },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.status !== undefined ? { status: input.status } : {}),
        ...(input.teacherId !== undefined ? { creatorId: input.teacherId } : {}),
      },
      include: {
        creator: { select: { id: true, displayName: true, email: true } },
        certification: { select: { code: true, name: true } },
      },
    });

    await logAuditEvent({
      userId: adminId,
      action: 'ADMIN_CLASSROOM_UPDATED',
      details: { classId, updatedFields: Object.keys(input) },
      ipAddress,
      userAgent,
    });

    return updated;
  }

  async addClassroomMember(
    classId: string,
    adminId: string,
    input: { studentId?: string; studentEmail?: string; seatNumber?: string | null },
    ipAddress?: string,
    userAgent?: string
  ) {
    if (!input.studentId && !input.studentEmail) {
      throw new BadRequestError('請提供學生識別碼或 Email');
    }
    const cls = await prisma.class.findUnique({ where: { id: classId } });
    if (!cls) throw new NotFoundError('找不到指定的班級');

    const student = input.studentId
      ? await prisma.user.findUnique({ where: { id: input.studentId } })
      : await prisma.user.findUnique({
          where: { email: (input.studentEmail || '').trim().toLowerCase() },
        });

    if (!student || student.deletedAt !== null) {
      throw new NotFoundError('找不到指定的學生帳號');
    }

    const enrollment = await prisma.classEnrollment.upsert({
      where: { classId_studentId: { classId, studentId: student.id } },
      create: {
        classId,
        studentId: student.id,
        seatNumber: input.seatNumber ?? null,
        status: 'JOINED',
      },
      update: {
        status: 'JOINED',
        ...(input.seatNumber !== undefined ? { seatNumber: input.seatNumber } : {}),
      },
      include: {
        student: { select: { id: true, displayName: true, email: true, status: true } },
      },
    });

    await logAuditEvent({
      userId: adminId,
      action: 'ADMIN_CLASS_MEMBER_ADDED',
      details: { classId, studentId: student.id, studentEmail: student.email },
      ipAddress,
      userAgent,
    });

    return enrollment;
  }

  async removeClassroomMember(
    classId: string,
    studentId: string,
    adminId: string,
    ipAddress?: string,
    userAgent?: string
  ) {
    const enrollment = await prisma.classEnrollment.findUnique({
      where: { classId_studentId: { classId, studentId } },
    });
    if (!enrollment) {
      throw new NotFoundError('該學生不在本班級成員清單中');
    }

    await prisma.classEnrollment.delete({
      where: { classId_studentId: { classId, studentId } },
    });

    await logAuditEvent({
      userId: adminId,
      action: 'ADMIN_CLASS_MEMBER_REMOVED',
      details: { classId, studentId },
      ipAddress,
      userAgent,
    });

    return { classId, studentId };
  }

  async listClassroomAnnouncements(classId: string) {
    const cls = await prisma.class.findUnique({ where: { id: classId }, select: { id: true } });
    if (!cls) throw new NotFoundError('找不到指定的班級');

    const announcements = await prisma.announcement.findMany({
      where: { classId },
      orderBy: [{ isPinned: 'desc' }, { createdAt: 'desc' }],
      include: { author: { select: { id: true, displayName: true } } },
    });
    return { announcements };
  }

  async createClassroomAnnouncement(
    classId: string,
    adminId: string,
    input: { title: string; content: string; isPinned?: boolean },
    ipAddress?: string,
    userAgent?: string
  ) {
    const cls = await prisma.class.findUnique({ where: { id: classId } });
    if (!cls) throw new NotFoundError('找不到指定的班級');

    const created = await prisma.announcement.create({
      data: {
        title: input.title,
        content: input.content,
        category: 'GENERAL',
        targetRole: 'STUDENT',
        status: 'PUBLISHED',
        isPinned: Boolean(input.isPinned),
        publishedAt: new Date(),
        classId,
        authorId: adminId,
      },
      include: { author: { select: { id: true, displayName: true } } },
    });

    await logAuditEvent({
      userId: adminId,
      action: 'ADMIN_CLASS_ANNOUNCEMENT_CREATED',
      details: { classId, announcementId: created.id },
      ipAddress,
      userAgent,
    });

    return created;
  }

  async createClassroomAssignment(
    classId: string,
    adminId: string,
    input: {
      title: string;
      type: 'MOCK_EXAM' | 'PRACTICAL_TASK';
      practicalTaskId?: string | null;
      examPaperId?: string | null;
      deadline: string;
      passingScore?: number;
    },
    ipAddress?: string,
    userAgent?: string
  ) {
    const cls = await prisma.class.findUnique({ where: { id: classId } });
    if (!cls) throw new NotFoundError('找不到指定的班級');

    let resolvedPracticalTaskId: string | null = null;
    let resolvedExamPaperId: string | null = null;

    if (input.type === 'PRACTICAL_TASK') {
      if (input.practicalTaskId) {
        const pt = await prisma.practicalTask.findUnique({ where: { id: input.practicalTaskId }, select: { id: true } });
        if (!pt) throw new NotFoundError('找不到指定的術科題組');
        resolvedPracticalTaskId = pt.id;
      } else {
        const firstTask = await prisma.practicalTask.findFirst({ orderBy: { taskNumber: 'asc' }, select: { id: true } });
        if (!firstTask) throw new BadRequestError('目前系統尚無可用術科題組');
        resolvedPracticalTaskId = firstTask.id;
      }
    } else {
      if (input.examPaperId) {
        const ep = await prisma.examPaper.findUnique({ where: { id: input.examPaperId }, select: { id: true } });
        if (!ep) throw new NotFoundError('找不到指定的模擬考卷');
        resolvedExamPaperId = ep.id;
      } else {
        const firstPaper = await prisma.examPaper.findFirst({ orderBy: { createdAt: 'asc' }, select: { id: true } });
        if (!firstPaper) throw new BadRequestError('目前系統尚無可用模擬考卷');
        resolvedExamPaperId = firstPaper.id;
      }
    }

    const created = await prisma.classAssignment.create({
      data: {
        classId,
        title: input.title,
        type: input.type,
        practicalTaskId: resolvedPracticalTaskId,
        examPaperId: resolvedExamPaperId,
        deadline: new Date(input.deadline),
        passingScore: input.passingScore ?? 60,
      },
    });

    await logAuditEvent({
      userId: adminId,
      action: 'ADMIN_CLASS_ASSIGNMENT_CREATED',
      details: { classId, assignmentId: created.id, title: created.title },
      ipAddress,
      userAgent,
    });

    return created;
  }

  async deleteClassroomAssignment(
    classId: string,
    assignmentId: string,
    adminId: string,
    ipAddress?: string,
    userAgent?: string
  ) {
    const existing = await prisma.classAssignment.findFirst({
      where: { id: assignmentId, classId },
    });
    if (!existing) throw new NotFoundError('找不到指定的班級作業');

    await prisma.classAssignment.delete({ where: { id: assignmentId } });

    await logAuditEvent({
      userId: adminId,
      action: 'ADMIN_CLASS_ASSIGNMENT_DELETED',
      details: { classId, assignmentId, title: existing.title },
      ipAddress,
      userAgent,
    });

    return { id: assignmentId };
  }

  // ---------------------------------------------------------------------------
  // Module F: Question Bank Batch Import / Export & Version History
  // ---------------------------------------------------------------------------
  async getQuestionRevisions(questionId: string) {
    const q = await prisma.question.findUnique({
      where: { id: questionId },
      select: {
        id: true,
        officialNumber: true,
        sourceName: true,
        sourceOrigin: true,
        reviewStatus: true,
        version: true,
        updatedAt: true,
      },
    });
    if (!q) throw new NotFoundError('找不到指定的題目紀錄');

    const revisions = await prisma.questionRevision.findMany({
      where: { questionId },
      orderBy: { version: 'desc' },
      take: 30,
      include: {
        editedBy: { select: { id: true, displayName: true, email: true } },
      },
    });

    return {
      question: {
        ...q,
        isOfficialProtected: isOfficialProtectedQuestion(q),
      },
      revisions,
    };
  }

  async importQuestionsBatch(
    adminId: string,
    items: Array<{
      subjectCode: string;
      officialNumber?: number | null;
      questionText: string;
      codeSnippet?: string | null;
      imageUrl?: string | null;
      questionType?: 'SINGLE_CHOICE' | 'MULTIPLE_CHOICE' | 'TRUE_FALSE';
      difficulty?: 'EASY' | 'MEDIUM' | 'HARD';
      correctAnswer: string;
      explanation: string;
      sourceName?: string;
      sourceVersion?: string;
      sourceOrigin?: 'OFFICIAL_SOURCE' | 'PLATFORM_SUPPLEMENT';
      options: Array<{ key: 'A' | 'B' | 'C' | 'D'; text: string }>;
    }>,
    ipAddress?: string,
    userAgent?: string
  ) {
    const subjectCodes = Array.from(new Set(items.map((it) => it.subjectCode.trim())));
    const subjects = await prisma.subject.findMany({
      where: { code: { in: subjectCodes } },
      select: { id: true, code: true },
    });
    const subjectMap = new Map(subjects.map((s) => [s.code, s.id]));

    for (const code of subjectCodes) {
      if (!subjectMap.has(code)) {
        throw new NotFoundError(`找不到工作項目代碼 ${code}，請先確認科目設定`);
      }
    }

    const createdIds = await prisma.$transaction(async (tx) => {
      const ids: string[] = [];
      for (const item of items) {
        const subjectId = subjectMap.get(item.subjectCode.trim())!;
        const q = await tx.question.create({
          data: {
            subjectId,
            officialNumber: item.officialNumber ?? null,
            questionText: item.questionText,
            codeSnippet: item.codeSnippet ?? null,
            imageUrl: item.imageUrl ?? null,
            questionType: item.questionType || 'SINGLE_CHOICE',
            difficulty: item.difficulty || 'MEDIUM',
            correctAnswer: item.correctAnswer.toUpperCase().replace(/\s+/g, ''),
            explanation: item.explanation,
            sourceName: item.sourceName || '管理員批次匯入補編題庫 (admin_batch)',
            sourceVersion: item.sourceVersion || 'admin_batch_import',
            sourceOrigin: item.sourceOrigin || 'PLATFORM_SUPPLEMENT',
            reviewStatus: 'APPROVED',
            version: 1,
            status: 'ACTIVE',
            options: {
              create: item.options.map((o, idx) => ({
                key: o.key,
                text: o.text,
                displayOrder: idx + 1,
              })),
            },
          },
          select: { id: true },
        });
        ids.push(q.id);
      }

      await logAuditEvent({
        userId: adminId,
        action: 'ADMIN_QUESTION_BATCH_IMPORTED',
        details: { importedCount: ids.length, subjectCodes },
        ipAddress,
        userAgent,
      });

      return ids;
    });

    return { importedCount: createdIds.length, questionIds: createdIds };
  }

  async exportQuestions(
    adminId: string,
    query: { subjectCode?: string; status?: string },
    ipAddress?: string,
    userAgent?: string
  ) {
    const where: any = {};
    if (query.status && query.status !== 'ALL') {
      where.status = query.status;
    }
    if (query.subjectCode && query.subjectCode.trim()) {
      where.subject = { code: query.subjectCode.trim() };
    }

    const rows = await prisma.question.findMany({
      where,
      orderBy: [{ subject: { displayOrder: 'asc' } }, { officialNumber: 'asc' }],
      include: {
        subject: { select: { code: true, title: true } },
        options: { orderBy: { displayOrder: 'asc' }, select: { key: true, text: true } },
      },
    });

    await logAuditEvent({
      userId: adminId,
      action: 'ADMIN_QUESTION_BANK_EXPORTED',
      details: { count: rows.length, filters: query },
      ipAddress,
      userAgent,
    });

    return {
      exportedAt: new Date().toISOString(),
      total: rows.length,
      questions: rows.map((q) => ({
        id: q.id,
        subjectCode: q.subject.code,
        subjectTitle: q.subject.title,
        officialNumber: q.officialNumber,
        questionType: q.questionType,
        difficulty: q.difficulty,
        questionText: q.questionText,
        codeSnippet: q.codeSnippet,
        imageUrl: q.imageUrl,
        correctAnswer: q.correctAnswer,
        explanation: q.explanation,
        sourceName: q.sourceName,
        sourceVersion: q.sourceVersion,
        sourceOrigin: q.sourceOrigin,
        reviewStatus: q.reviewStatus,
        version: q.version,
        status: q.status,
        options: q.options,
      })),
    };
  }

  // ---------------------------------------------------------------------------
  // Module H: HTML File Management & Direct Isolated Links
  // ---------------------------------------------------------------------------
  async listHtmlMaterials(query: { status?: string; category?: string; search?: string }) {
    const where: any = {};
    if (query.status && query.status !== 'ALL') where.status = query.status;
    if (query.category && query.category !== 'ALL') where.category = query.category;
    if (query.search && query.search.trim()) {
      const kw = query.search.trim();
      where.OR = [
        { title: { contains: kw, mode: 'insensitive' } },
        { slug: { contains: kw, mode: 'insensitive' } },
        { description: { contains: kw, mode: 'insensitive' } },
      ];
    }

    const materials = await prisma.htmlMaterial.findMany({
      where,
      orderBy: { updatedAt: 'desc' },
      include: {
        createdBy: { select: { id: true, displayName: true } },
        updatedBy: { select: { id: true, displayName: true } },
      },
    });

    return {
      materials: materials.map((m) => ({
        ...m,
        directSiteHash: `#html/${m.slug}`,
        isolatedRenderUrl: `/api/resources/html/${encodeURIComponent(m.slug)}/${m.entryFile}`,
      })),
    };
  }

  async getHtmlMaterialDetail(materialId: string) {
    const material = await prisma.htmlMaterial.findUnique({
      where: { id: materialId },
      include: {
        createdBy: { select: { id: true, displayName: true, email: true } },
        updatedBy: { select: { id: true, displayName: true, email: true } },
        files: { orderBy: { relativePath: 'asc' } },
        revisions: {
          orderBy: { version: 'desc' },
          take: 20,
          include: { createdBy: { select: { id: true, displayName: true } } },
        },
      },
    });
    if (!material) {
      throw new NotFoundError('找不到指定的 HTML 教材專案');
    }
    return {
      material: {
        ...material,
        directSiteHash: `#html/${material.slug}`,
        isolatedRenderUrl: `/api/resources/html/${encodeURIComponent(material.slug)}/${material.entryFile}`,
      },
    };
  }

  private normalizeAndValidateFiles(
    files: HtmlMaterialFileInput[],
    requestedEntryFile: string
  ) {
    if (!Array.isArray(files) || files.length === 0) {
      throw new BadRequestError('至少需包含 1 個 HTML 主頁或教材檔案');
    }
    if (files.length > MAX_HTML_PACKAGE_FILES) {
      throw new BadRequestError(`單一 HTML 教材套件最多僅允許 ${MAX_HTML_PACKAGE_FILES} 個檔案`);
    }

    const safeEntryFile = sanitizeHtmlPackageRelativePath(requestedEntryFile || 'index.html');
    const seenPaths = new Set<string>();
    const normalizedFiles: Array<ReturnType<typeof resolveFileContentBuffer>> = [];
    let totalBytes = 0;

    for (const file of files) {
      const safePath = sanitizeHtmlPackageRelativePath(file.relativePath);
      if (seenPaths.has(safePath)) {
        throw new BadRequestError(`檔案路徑重複：${safePath}`);
      }
      seenPaths.add(safePath);
      const resolved = resolveFileContentBuffer(file, safePath);
      totalBytes += resolved.sizeBytes;
      if (totalBytes > MAX_HTML_PACKAGE_TOTAL_BYTES) {
        throw new BadRequestError('HTML 教材套件總容量不得超過 8 MB');
      }
      normalizedFiles.push(resolved);
    }

    if (!seenPaths.has(safeEntryFile)) {
      throw new BadRequestError(`指定的入口頁面 (${safeEntryFile}) 必須存在於上傳檔案清單中`);
    }

    const manifest = normalizedFiles.map((f) => ({
      relativePath: f.relativePath,
      mimeType: f.mimeType,
      encoding: f.encoding,
      sizeBytes: f.sizeBytes,
      sha256Hash: f.sha256Hash,
    }));

    return {
      entryFile: safeEntryFile,
      totalBytes,
      fileCount: normalizedFiles.length,
      manifest,
      normalizedFiles,
    };
  }

  async createHtmlMaterial(
    adminId: string,
    input: {
      slug: string;
      title: string;
      category?: string;
      description?: string | null;
      entryFile?: string;
      status?: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
      accessLevel?: 'PUBLIC' | 'AUTHENTICATED';
      summaryNote?: string;
      files: HtmlMaterialFileInput[];
    },
    ipAddress?: string,
    userAgent?: string
  ) {
    const cleanSlug = input.slug.trim().toLowerCase();
    if (!/^[a-z0-9][a-z0-9-]{1,78}$/.test(cleanSlug) || RESERVED_HTML_SLUGS.has(cleanSlug)) {
      throw new BadRequestError('Slug 僅允許小寫英數與連字號 (-)，長度 2~79 且不得使用保留字');
    }

    const existing = await prisma.htmlMaterial.findUnique({ where: { slug: cleanSlug } });
    if (existing) {
      throw new ConflictError(`Slug「${cleanSlug}」已被其他 HTML 教材使用，請更換識別碼`);
    }

    const validated = this.normalizeAndValidateFiles(input.files, input.entryFile || 'index.html');

    const created = await prisma.$transaction(async (tx) => {
      const mat = await tx.htmlMaterial.create({
        data: {
          slug: cleanSlug,
          title: input.title.trim(),
          category: input.category || 'PRACTICAL_REF',
          description: input.description ?? null,
          entryFile: validated.entryFile,
          status: input.status || 'DRAFT',
          accessLevel: input.accessLevel || 'PUBLIC',
          version: 1,
          totalBytes: validated.totalBytes,
          fileCount: validated.fileCount,
          filesManifestJson: validated.manifest,
          createdById: adminId,
          updatedById: adminId,
          files: {
            create: validated.normalizedFiles,
          },
          revisions: {
            create: {
              version: 1,
              title: input.title.trim(),
              entryFile: validated.entryFile,
              status: input.status || 'DRAFT',
              summaryNote: input.summaryNote || '初始建立 HTML 教材套件',
              filesSnapshotJson: validated.manifest,
              createdById: adminId,
            },
          },
        },
      });

      await logAuditEvent({
        userId: adminId,
        action: 'ADMIN_HTML_MATERIAL_CREATED',
        details: {
          materialId: mat.id,
          slug: mat.slug,
          title: mat.title,
          fileCount: mat.fileCount,
          status: mat.status,
        },
        ipAddress,
        userAgent,
      });

      return mat;
    });

    return {
      ...created,
      directSiteHash: `#html/${created.slug}`,
      isolatedRenderUrl: `/api/resources/html/${encodeURIComponent(created.slug)}/${created.entryFile}`,
    };
  }

  async updateHtmlMaterial(
    materialId: string,
    adminId: string,
    input: {
      title?: string;
      category?: string;
      description?: string | null;
      entryFile?: string;
      status?: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
      accessLevel?: 'PUBLIC' | 'AUTHENTICATED';
      summaryNote?: string;
      files?: HtmlMaterialFileInput[];
    },
    ipAddress?: string,
    userAgent?: string
  ) {
    const existing = await prisma.htmlMaterial.findUnique({
      where: { id: materialId },
      include: { files: true },
    });
    if (!existing) {
      throw new NotFoundError('找不到指定的 HTML 教材專案');
    }

    const nextEntryFile = input.entryFile || existing.entryFile;
    let fileBundle: ReturnType<AdminExtendedService['normalizeAndValidateFiles']> | null = null;
    if (input.files) {
      fileBundle = this.normalizeAndValidateFiles(input.files, nextEntryFile);
    } else if (input.entryFile) {
      const safeEntry = sanitizeHtmlPackageRelativePath(nextEntryFile);
      const hasEntry = existing.files.some((f) => f.relativePath === safeEntry);
      if (!hasEntry) {
        throw new BadRequestError(`找不到指定的入口檔案 ${safeEntry}`);
      }
    }

    const nextVersion = existing.version + 1;
    const nextTitle = input.title ? input.title.trim() : existing.title;
    const nextStatus = input.status || existing.status;
    const nextManifest = fileBundle ? fileBundle.manifest : existing.filesManifestJson;

    const updated = await prisma.$transaction(async (tx) => {
      if (fileBundle) {
        await tx.htmlMaterialFile.deleteMany({ where: { materialId } });
        await tx.htmlMaterialFile.createMany({
          data: fileBundle.normalizedFiles.map((f) => ({
            ...f,
            materialId,
          })),
        });
      }

      const mat = await tx.htmlMaterial.update({
        where: { id: materialId },
        data: {
          title: nextTitle,
          ...(input.category !== undefined ? { category: input.category } : {}),
          ...(input.description !== undefined ? { description: input.description } : {}),
          entryFile: fileBundle ? fileBundle.entryFile : nextEntryFile,
          status: nextStatus,
          ...(input.accessLevel !== undefined ? { accessLevel: input.accessLevel } : {}),
          version: nextVersion,
          updatedById: adminId,
          ...(fileBundle
            ? {
                totalBytes: fileBundle.totalBytes,
                fileCount: fileBundle.fileCount,
                filesManifestJson: fileBundle.manifest,
              }
            : {}),
        },
      });

      await tx.htmlMaterialRevision.create({
        data: {
          materialId,
          version: nextVersion,
          title: nextTitle,
          entryFile: mat.entryFile,
          status: nextStatus,
          summaryNote: input.summaryNote || `更新為第 ${nextVersion} 版`,
          filesSnapshotJson: nextManifest as any,
          createdById: adminId,
        },
      });

      await logAuditEvent({
        userId: adminId,
        action: 'ADMIN_HTML_MATERIAL_UPDATED',
        details: {
          materialId,
          slug: mat.slug,
          version: nextVersion,
          status: nextStatus,
          filesReplaced: Boolean(fileBundle),
        },
        ipAddress,
        userAgent,
      });

      return mat;
    });

    return {
      ...updated,
      directSiteHash: `#html/${updated.slug}`,
      isolatedRenderUrl: `/api/resources/html/${encodeURIComponent(updated.slug)}/${updated.entryFile}`,
    };
  }

  async deleteHtmlMaterial(
    materialId: string,
    adminId: string,
    ipAddress?: string,
    userAgent?: string
  ) {
    const existing = await prisma.htmlMaterial.findUnique({ where: { id: materialId } });
    if (!existing) throw new NotFoundError('找不到指定的 HTML 教材專案');

    await prisma.htmlMaterial.delete({ where: { id: materialId } });

    await logAuditEvent({
      userId: adminId,
      action: 'ADMIN_HTML_MATERIAL_DELETED',
      details: { materialId, slug: existing.slug, title: existing.title },
      ipAddress,
      userAgent,
    });

    return { id: materialId, slug: existing.slug };
  }

  async getPublicHtmlMaterialMeta(slug: string, caller?: { id: string; roles: string[] } | null, previewMode = false) {
    const material = await prisma.htmlMaterial.findUnique({
      where: { slug: slug.toLowerCase() },
      select: {
        id: true,
        slug: true,
        title: true,
        category: true,
        description: true,
        entryFile: true,
        status: true,
        accessLevel: true,
        version: true,
        fileCount: true,
        totalBytes: true,
        filesManifestJson: true,
        updatedAt: true,
      },
    });
    if (!material) {
      throw new NotFoundError('找不到指定的 HTML 互動教材');
    }

    const isAdmin = Boolean(
      caller?.roles?.some((r) => ['ADMIN', 'PLATFORM_ADMIN'].includes(r))
    );

    if (material.status !== 'PUBLISHED' && !(previewMode && isAdmin)) {
      throw new NotFoundError('此 HTML 教材尚未發布或已下架');
    }
    if (material.accessLevel === 'AUTHENTICATED' && !caller) {
      throw new ForbiddenError('此 HTML 教材僅限登入學員與教師檢視', 'AUTHENTICATION_REQUIRED');
    }

    return {
      ...material,
      directSiteHash: `#html/${material.slug}`,
      isolatedRenderUrl: `/api/resources/html/${encodeURIComponent(material.slug)}/${material.entryFile}${previewMode && isAdmin ? '?preview=1' : ''}`,
    };
  }

  async resolvePublicHtmlFile(
    slug: string,
    requestedRelPath: string,
    caller?: { id: string; roles: string[] } | null,
    previewMode = false
  ) {
    const cleanRel = sanitizeHtmlPackageRelativePath(requestedRelPath || 'index.html');
    const material = await prisma.htmlMaterial.findUnique({
      where: { slug: slug.toLowerCase() },
      select: {
        id: true,
        slug: true,
        status: true,
        accessLevel: true,
        entryFile: true,
      },
    });

    if (!material) {
      throw new NotFoundError('找不到指定的 HTML 互動教材');
    }
    const isAdmin = Boolean(
      caller?.roles?.some((r) => ['ADMIN', 'PLATFORM_ADMIN'].includes(r))
    );
    if (material.status !== 'PUBLISHED' && !(previewMode && isAdmin)) {
      throw new NotFoundError('此 HTML 教材尚未發布或已封存');
    }
    if (material.accessLevel === 'AUTHENTICATED' && !caller) {
      throw new ForbiddenError('此 HTML 教材僅限登入使用者瀏覽', 'AUTHENTICATION_REQUIRED');
    }

    const file = await prisma.htmlMaterialFile.findUnique({
      where: {
        materialId_relativePath: {
          materialId: material.id,
          relativePath: cleanRel,
        },
      },
    });

    if (!file) {
      throw new NotFoundError(`在 HTML 教材中找不到檔案：${cleanRel}`);
    }

    const buffer =
      file.encoding === 'base64'
        ? Buffer.from(file.contentText, 'base64')
        : Buffer.from(file.contentText, 'utf8');

    return {
      mimeType: file.mimeType,
      buffer,
      sizeBytes: buffer.byteLength,
    };
  }

  // ---------------------------------------------------------------------------
  // Module K: PostgreSQL-Backed Game Configs & Participation Analytics
  // ---------------------------------------------------------------------------
  private async ensureDefaultGameSettingsSeeded() {
    const existing = await prisma.gameConfigSetting.findMany({
      select: { gameType: true },
    });
    const existingTypes = new Set(existing.map((row) => row.gameType));

    for (const def of DEFAULT_GAME_CONFIGS) {
      if (existingTypes.has(def.gameType)) continue;

      await prisma.gameConfigSetting.upsert({
        where: { gameType: def.gameType },
        create: {
          gameType: def.gameType,
          gameName: def.gameName,
          isEnabled: def.isEnabled,
          timeLimitSeconds: def.timeLimitSeconds,
          tolerancePercentage: def.tolerancePercentage,
          scoreMultiplier: def.scoreMultiplier,
          levelCount: def.levelCount,
          questionCount: def.questionCount,
          paramsJson: def.paramsJson as any,
        },
        update: {},
      });
    }
  }

  async listGameConfigsWithStats() {
    await this.ensureDefaultGameSettingsSeeded();
    const [configs, sessionAggs, recentSessions] = await Promise.all([
      prisma.gameConfigSetting.findMany({ orderBy: { createdAt: 'asc' } }),
      prisma.gamePlaySession.groupBy({
        by: ['gameType'],
        _count: { _all: true },
        _avg: { score: true, accuracyPct: true },
      }),
      prisma.gamePlaySession.findMany({
        orderBy: { createdAt: 'desc' },
        take: 25,
        include: {
          user: { select: { id: true, displayName: true, email: true } },
        },
      }),
    ]);

    const aggMap = new Map(sessionAggs.map((a) => [a.gameType, a]));

    return {
      configs: configs.map((c) => {
        const agg = aggMap.get(c.gameType);
        return {
          ...c,
          stats: {
            totalPlays: Number(agg?._count?._all || 0),
            averageScore: agg?._avg?.score !== null && agg?._avg?.score !== undefined ? Math.round(agg._avg.score) : null,
            averageAccuracyPct:
              agg?._avg?.accuracyPct !== null && agg?._avg?.accuracyPct !== undefined
                ? Math.round(agg._avg.accuracyPct)
                : null,
          },
        };
      }),
      recentSessions: recentSessions.map((s) => ({
        id: s.id,
        gameType: s.gameType,
        level: s.level,
        score: s.score,
        accuracyPct: s.accuracyPct,
        durationSeconds: s.durationSeconds,
        completed: s.completed,
        createdAt: s.createdAt.toISOString(),
        player: s.user,
      })),
    };
  }

  async getPublicGameConfigs() {
    await this.ensureDefaultGameSettingsSeeded();
    const rows = await prisma.gameConfigSetting.findMany({
      orderBy: { createdAt: 'asc' },
      select: {
        gameType: true,
        gameName: true,
        isEnabled: true,
        timeLimitSeconds: true,
        tolerancePercentage: true,
        scoreMultiplier: true,
        levelCount: true,
        questionCount: true,
        updatedAt: true,
      },
    });
    const byType: Record<string, (typeof rows)[number]> = {};
    for (const r of rows) {
      byType[r.gameType] = r;
    }
    return {
      configs: byType,
      list: rows,
    };
  }

  async updateGameConfig(
    gameType: string,
    adminId: string,
    input: {
      isEnabled?: boolean;
      timeLimitSeconds?: number;
      tolerancePercentage?: number;
      scoreMultiplier?: number;
      levelCount?: number;
      questionCount?: number;
    },
    ipAddress?: string,
    userAgent?: string
  ) {
    await this.ensureDefaultGameSettingsSeeded();
    const existing = await prisma.gameConfigSetting.findUnique({ where: { gameType } });
    if (!existing) {
      throw new NotFoundError(`找不到指定的教育遊戲類型：${gameType}`);
    }

    const updated = await prisma.gameConfigSetting.update({
      where: { gameType },
      data: {
        ...(input.isEnabled !== undefined ? { isEnabled: input.isEnabled } : {}),
        ...(input.timeLimitSeconds !== undefined ? { timeLimitSeconds: input.timeLimitSeconds } : {}),
        ...(input.tolerancePercentage !== undefined
          ? { tolerancePercentage: input.tolerancePercentage }
          : {}),
        ...(input.scoreMultiplier !== undefined ? { scoreMultiplier: input.scoreMultiplier } : {}),
        ...(input.levelCount !== undefined ? { levelCount: input.levelCount } : {}),
        ...(input.questionCount !== undefined ? { questionCount: input.questionCount } : {}),
        updatedById: adminId,
      },
    });

    await logAuditEvent({
      userId: adminId,
      action: 'ADMIN_GAME_CONFIG_UPDATED',
      details: { gameType, updatedFields: Object.keys(input) },
      ipAddress,
      userAgent,
    });

    return updated;
  }

  async resetAllGameConfigs(adminId: string, ipAddress?: string, userAgent?: string) {
    for (const def of DEFAULT_GAME_CONFIGS) {
      await prisma.gameConfigSetting.upsert({
        where: { gameType: def.gameType },
        create: {
          ...def,
          paramsJson: def.paramsJson as any,
          updatedById: adminId,
        },
        update: {
          isEnabled: def.isEnabled,
          timeLimitSeconds: def.timeLimitSeconds,
          tolerancePercentage: def.tolerancePercentage,
          scoreMultiplier: def.scoreMultiplier,
          levelCount: def.levelCount,
          questionCount: def.questionCount,
          updatedById: adminId,
        },
      });
    }

    await logAuditEvent({
      userId: adminId,
      action: 'ADMIN_GAME_CONFIGS_RESET',
      details: { resetCount: DEFAULT_GAME_CONFIGS.length },
      ipAddress,
      userAgent,
    });

    return this.listGameConfigsWithStats();
  }

  // ---------------------------------------------------------------------------
  // Module M: Backups (Metadata-Only Governance) & Deployment Logs
  // ---------------------------------------------------------------------------
  async listBackupRecords() {
    const records = await prisma.backupRecord.findMany({
      orderBy: { createdAt: 'desc' },
      take: 30,
      include: { createdBy: { select: { id: true, displayName: true, email: true } } },
    });
    return { backups: records };
  }

  async createBackupRecord(
    adminId: string,
    input: {
      backupType: 'CURRICULUM_SNAPSHOT' | 'QUESTION_BANK_SNAPSHOT' | 'CONFIG_SNAPSHOT';
      notes?: string;
    },
    ipAddress?: string,
    userAgent?: string
  ) {
    let payloadToHash: unknown = {};
    let summaryJson: Record<string, number | string> = {};

    if (input.backupType === 'QUESTION_BANK_SNAPSHOT') {
      const [qCount, optCount, expCount] = await Promise.all([
        prisma.question.count(),
        prisma.questionOption.count(),
        prisma.questionExplanationRecord.count(),
      ]);
      const sampleIds = await prisma.question.findMany({
        select: { id: true, updatedAt: true },
        orderBy: { id: 'asc' },
      });
      payloadToHash = sampleIds;
      summaryJson = { questions: qCount, options: optCount, deepExplanations: expCount };
    } else if (input.backupType === 'CURRICULUM_SNAPSHOT') {
      const [tasksCount, stepsCount, htmlCount] = await Promise.all([
        prisma.practicalTask.count(),
        prisma.practicalStep.count(),
        prisma.htmlMaterial.count(),
      ]);
      const tasks = await prisma.practicalTask.findMany({
        select: { id: true, taskCode: true, updatedAt: true },
        orderBy: { taskNumber: 'asc' },
      });
      payloadToHash = tasks;
      summaryJson = { practicalTasks: tasksCount, practicalSteps: stepsCount, htmlMaterials: htmlCount };
    } else {
      const [settingsCount, gameCount, annCount] = await Promise.all([
        prisma.systemSetting.count(),
        prisma.gameConfigSetting.count(),
        prisma.announcement.count(),
      ]);
      payloadToHash = { settingsCount, gameCount, annCount, note: input.notes || '' };
      summaryJson = { systemSettings: settingsCount, gameConfigs: gameCount, announcements: annCount };
    }

    const serialized = JSON.stringify(payloadToHash);
    const sizeBytes = Buffer.byteLength(serialized, 'utf8');
    const checksumSha256 = crypto.createHash('sha256').update(serialized).digest('hex');

    const record = await prisma.backupRecord.create({
      data: {
        backupType: input.backupType,
        scope: env.NODE_ENV === 'production' ? 'STAGING_RUNTIME' : 'LOCAL_DEV',
        status: 'COMPLETED',
        targetLabel: `pg-snapshot://${input.backupType.toLowerCase()}`,
        sizeBytes,
        checksumSha256,
        summaryJson: {
          ...summaryJson,
          ...(input.notes ? { notes: input.notes } : {}),
        },
        createdById: adminId,
      },
      include: { createdBy: { select: { id: true, displayName: true, email: true } } },
    });

    await logAuditEvent({
      userId: adminId,
      action: 'ADMIN_BACKUP_RECORD_CREATED',
      details: {
        backupId: record.id,
        backupType: record.backupType,
        checksumSha256,
        sizeBytes,
      },
      ipAddress,
      userAgent,
    });

    await recordSecurityEventSafely({
      eventType: 'SENSITIVE_ADMIN_ACTION',
      severity: 'INFO',
      userId: adminId,
      ipAddress,
      userAgent,
      details: { action: 'BACKUP_SNAPSHOT_VERIFIED', backupType: record.backupType },
    });

    return record;
  }

  async listDeploymentLogs() {
    const logs = await prisma.deploymentLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: 30,
      include: { recordedBy: { select: { id: true, displayName: true } } },
    });

    return {
      runtime: {
        nodeEnv: env.NODE_ENV,
        frontendUrl: env.FRONTEND_URL,
        renderServiceName: process.env.RENDER_SERVICE_NAME || null,
        renderGitCommit: process.env.RENDER_GIT_COMMIT || null,
        gasEnvironment: env.GAS_ENVIRONMENT || null,
        emailProvider: env.EMAIL_PROVIDER || 'console',
        senderEmail: env.EMAIL_FROM,
      },
      logs,
    };
  }

  async createDeploymentLog(
    adminId: string,
    input: {
      environment: 'local' | 'staging' | 'production';
      serviceName: string;
      gitBranch?: string;
      gitSha?: string;
      status: 'SUCCESS' | 'FAILED' | 'PENDING' | 'RECORDED';
      notes?: string;
    },
    ipAddress?: string,
    userAgent?: string
  ) {
    const log = await prisma.deploymentLog.create({
      data: {
        environment: input.environment,
        serviceName: input.serviceName.trim(),
        gitBranch: input.gitBranch?.trim() || null,
        gitSha: input.gitSha?.trim() || null,
        status: input.status,
        notes: input.notes?.trim() || null,
        recordedById: adminId,
      },
      include: { recordedBy: { select: { id: true, displayName: true } } },
    });

    await logAuditEvent({
      userId: adminId,
      action: 'ADMIN_DEPLOYMENT_LOG_RECORDED',
      details: {
        deploymentId: log.id,
        environment: log.environment,
        serviceName: log.serviceName,
        status: log.status,
        gitSha: log.gitSha,
      },
      ipAddress,
      userAgent,
    });

    return log;
  }
}

export const adminExtendedService = new AdminExtendedService();
