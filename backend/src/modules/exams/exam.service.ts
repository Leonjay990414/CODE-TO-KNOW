import { prisma } from '../../config/database.js';
import { BadRequestError, ForbiddenError, NotFoundError } from '../../utils/errors.js';
import { assertResourceOwnership, hasAdminOverrideRole, OwnershipActor } from '../../utils/ownership.js';
import {
  buildRandomizedQuestionOptions,
  evaluateAnswerByOriginalOptionIds,
  generateExamRandomSeed,
  PersistedOptionOrderEntry,
  seededShuffle,
} from './exam-randomizer.js';
import { GenerateExamInput, SaveExamDraftInput, SubmitExamInput } from './exam.schema.js';

function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function deriveQuestionKey(sectionCode: string | undefined, officialNumber: number | null | undefined): string | null {
  if (!sectionCode || !officialNumber) return null;
  const parts = sectionCode.split('-');
  const cert = parts[0] || 'GENERAL';
  const sec = (parts[1] || parts[0] || '01').padStart(2, '0');
  return `q${cert}-${sec}-${String(officialNumber).padStart(3, '0')}`;
}

export class ExamService {
  private async loadStructuredExplanationMap(questions: any[]): Promise<Map<string, any>> {
    const map = new Map<string, any>();
    const repo = (prisma as any)?.questionExplanationRecord;
    if (!repo || typeof repo.findMany !== 'function') {
      return map;
    }

    const keys = questions
      .map((q) => deriveQuestionKey(q?.subject?.code, q?.officialNumber))
      .filter((k): k is string => Boolean(k));
    if (keys.length === 0) {
      return map;
    }

    try {
      const records = await repo.findMany({
        where: { questionKey: { in: Array.from(new Set(keys)) } },
      });
      for (const rec of records || []) {
        map.set(rec.questionKey, {
          questionId: rec.questionKey,
          officialNumber: rec.officialNumber ?? undefined,
          officialSection: rec.officialSection ?? undefined,
          officialSource: rec.officialSource ?? undefined,
          conceptTag: rec.conceptTag,
          examPoint: rec.examPoint,
          correctAnalysis: rec.correctAnalysis,
          distractorAnalysis: Array.isArray(rec.distractorAnalysisJson)
            ? rec.distractorAnalysisJson
            : safeJsonParse(rec.distractorAnalysisJson, []),
          practicalApplication: rec.practicalApplication,
          memoryTip: rec.memoryTip,
          relatedConcepts: Array.isArray(rec.relatedConceptsJson)
            ? rec.relatedConceptsJson
            : safeJsonParse(rec.relatedConceptsJson, []),
          status: rec.status || 'VERIFIED',
          reviewReason: rec.reviewReason ?? null,
          source: rec.source || 'CURATED_KNOWLEDGE_BASE',
        });
      }
    } catch {
      // Optional enrichment: do not fail grading/report if explanation table lookup is unavailable
    }
    return map;
  }
  /**
   * Generates a randomized (or fixed teacher paper version) exam attempt.
   * Assigns an independent attemptId and randomSeed, shuffles BOTH question order
   * and option order independently, retains canonical Option IDs server-side,
   * and strips canonical keys / answers / explanations before returning to client.
   */
  async generateExam(actor: OwnershipActor, input: GenerateExamInput) {
    const randomSeed = generateExamRandomSeed();

    let resolvedPaper: any = null;
    let resolvedVersion: any = null;
    let resolvedAssignment: any = null;
    let selectedQuestions: any[] = [];
    let questionOrderMode: 'OFFICIAL_ORDER' | 'NUMBER_ASC' | 'NUMBER_DESC' | 'RANDOM' | 'CUSTOM' = 'RANDOM';
    let optionOrderMode: 'ORIGINAL_ORDER' | 'RANDOM' = 'RANDOM';
    let presetOptionOrderMap: Record<string, string[]> | null = null;
    let timeLimitMinutes = input.mode === 'practice_60' ? 60 : 100;

    // Path A: Teacher Classroom Assignment or Teacher Custom Paper / Specific PaperVersion
    if (input.assignmentId || input.paperVersionId || input.examPaperId) {
      if (input.assignmentId && typeof (prisma as any).classAssignment?.findUnique === 'function') {
        resolvedAssignment = await (prisma as any).classAssignment.findUnique({
          where: { id: input.assignmentId },
          include: {
            class: {
              include: {
                enrollments: {
                  where: { studentId: actor.id, status: 'JOINED' },
                  select: { id: true },
                },
              },
            },
            examPaper: {
              include: {
                items: {
                  orderBy: { displayOrder: 'asc' },
                  include: {
                    question: {
                      include: { options: { orderBy: { displayOrder: 'asc' } }, subject: true },
                    },
                  },
                },
              },
            },
            examPaperVersion: true,
          },
        });

        if (!resolvedAssignment || !resolvedAssignment.examPaper) {
          throw new NotFoundError('找不到指定的班級測驗派發紀錄');
        }

        const isTeacherOwner = resolvedAssignment.class?.creatorId === actor.id;
        const isEnrolledStudent = (resolvedAssignment.class?.enrollments?.length || 0) > 0;
        const isAdmin = hasAdminOverrideRole(actor.roles);
        if (!isTeacherOwner && !isEnrolledStudent && !isAdmin) {
          throw new ForbiddenError('權限不足：您尚未加入該班級，無法參與此指派測驗');
        }

        resolvedPaper = resolvedAssignment.examPaper;
        resolvedVersion = resolvedAssignment.examPaperVersion || null;
      }

      if (!resolvedVersion && input.paperVersionId && typeof (prisma as any).examPaperVersion?.findUnique === 'function') {
        resolvedVersion = await (prisma as any).examPaperVersion.findUnique({
          where: { id: input.paperVersionId },
          include: {
            examPaper: {
              include: {
                items: {
                  orderBy: { displayOrder: 'asc' },
                  include: {
                    question: {
                      include: { options: { orderBy: { displayOrder: 'asc' } }, subject: true },
                    },
                  },
                },
              },
            },
          },
        });
        if (!resolvedVersion) {
          throw new NotFoundError('找不到指定的試卷版本');
        }
        resolvedPaper = resolvedVersion.examPaper;
      }

      if (!resolvedPaper && input.examPaperId) {
        resolvedPaper = await prisma.examPaper.findUnique({
          where: { id: input.examPaperId },
          include: {
            items: {
              orderBy: { displayOrder: 'asc' },
              include: {
                question: {
                  include: { options: { orderBy: { displayOrder: 'asc' } }, subject: true },
                },
              },
            },
          },
        });
        if (!resolvedPaper) {
          throw new NotFoundError('找不到指定的教師組卷試卷');
        }
      }

      // Check availability window & retry rules
      const now = new Date();
      if (resolvedPaper.availableFrom && now < new Date(resolvedPaper.availableFrom)) {
        throw new BadRequestError('此試卷尚未開放作答', 'EXAM_NOT_OPEN_YET');
      }
      if (resolvedPaper.availableUntil && now > new Date(resolvedPaper.availableUntil)) {
        throw new BadRequestError('此試卷作答期限已截止', 'EXAM_CLOSED');
      }
      if (resolvedPaper.allowRetry === false) {
        const prevSubmitted = await prisma.examAttempt.findFirst({
          where: {
            userId: actor.id,
            examPaperId: resolvedPaper.id,
            ...(resolvedAssignment ? { assignmentId: resolvedAssignment.id } : {}),
            status: 'SUBMITTED',
          },
          select: { id: true },
        });
        if (prevSubmitted) {
          throw new BadRequestError('此測驗不允許重複作答，您已完成繳卷', 'EXAM_RETRY_DISABLED');
        }
      }

      timeLimitMinutes = resolvedPaper.timeLimitMinutes || 100;

      // Resolve ordered question pool from ExamPaperVersion OR ExamPaperItem
      if (resolvedVersion) {
        const versionQuestionIds = Array.isArray(resolvedVersion.questionOrderJson)
          ? (resolvedVersion.questionOrderJson as string[])
          : [];
        const fetchedQuestions = await prisma.question.findMany({
          where: { id: { in: versionQuestionIds }, status: 'ACTIVE' },
          include: { options: { orderBy: { displayOrder: 'asc' } }, subject: true },
        });
        const qById = new Map(fetchedQuestions.map((q) => [q.id, q]));
        const ordered = versionQuestionIds.map((qid) => qById.get(qid)).filter(Boolean);

        if (resolvedVersion.versionType === 'RANDOM_QUESTION_ORDER') {
          questionOrderMode = 'RANDOM';
          selectedQuestions = seededShuffle(ordered, randomSeed, 'questions');
        } else {
          questionOrderMode = 'CUSTOM';
          selectedQuestions = ordered;
        }

        if (resolvedVersion.versionType === 'FIXED_ORDER') {
          optionOrderMode = 'ORIGINAL_ORDER';
        } else if (resolvedVersion.versionType === 'RANDOM_OPTION_ORDER') {
          optionOrderMode = 'RANDOM';
        } else {
          optionOrderMode = (resolvedPaper.optionOrderMode as 'ORIGINAL_ORDER' | 'RANDOM') || 'RANDOM';
          if (resolvedVersion.optionOrderMapJson && typeof resolvedVersion.optionOrderMapJson === 'object') {
            presetOptionOrderMap = resolvedVersion.optionOrderMapJson as Record<string, string[]>;
          }
        }
      } else {
        const baseQuestions = (resolvedPaper.items || [])
          .map((it: any) => it.question)
          .filter((q: any) => Boolean(q && q.status === 'ACTIVE'));

        if (baseQuestions.length === 0) {
          throw new BadRequestError('此教師組卷尚未包含任何有效題目，請先向教師反映');
        }

        questionOrderMode = (resolvedPaper.questionOrderMode as any) || (resolvedPaper.randomizeQuestions ? 'RANDOM' : 'CUSTOM');
        optionOrderMode = (resolvedPaper.optionOrderMode as any) || (resolvedPaper.randomizeOptions ? 'RANDOM' : 'ORIGINAL_ORDER');

        selectedQuestions =
          resolvedPaper.randomizeQuestions || questionOrderMode === 'RANDOM'
            ? seededShuffle(baseQuestions, randomSeed, 'questions')
            : baseQuestions;
      }
    } else {
      // Path B: Standard Official Mock Exam (80 questions)
      const certCode = input.certificationCode || 'GENERAL';
      const certification =
        certCode === 'GENERAL'
          ? await prisma.certification.findFirst({ include: { subjects: true } })
          : await prisma.certification.findUnique({
              where: { code: certCode },
              include: { subjects: true },
            });

      if (!certification) {
        throw new NotFoundError(`找不到證照代碼為 ${certCode} 的資料`);
      }

      resolvedPaper = await prisma.examPaper.findFirst({
        where: { certificationId: certification.id, paperMode: 'OFFICIAL_MOCK', status: 'ACTIVE' },
      });
      if (!resolvedPaper) {
        resolvedPaper = await prisma.examPaper.findFirst({
          where: { certificationId: certification.id, status: 'ACTIVE' },
        });
      }

      if (!resolvedPaper) {
        resolvedPaper = await prisma.examPaper.create({
          data: {
            title: `${certification.name} 學科全真模擬試卷`,
            certificationId: certification.id,
            paperMode: 'OFFICIAL_MOCK',
            drawStrategy: 'STRATIFIED',
            questionOrderMode: 'RANDOM',
            optionOrderMode: 'RANDOM',
            pointsPerQuestion: 1.25,
            timeLimitMinutes: input.mode === 'practice_60' ? 60 : 100,
            totalQuestions: 80,
            passingScore: 60,
            version: certification.officialVersion || '113/114年版',
            status: 'ACTIVE',
          },
        });
      }

      timeLimitMinutes = input.mode === 'practice_60' ? 60 : resolvedPaper.timeLimitMinutes || 100;
      questionOrderMode = 'RANDOM';
      optionOrderMode = 'RANDOM';

      if (input.strategy === 'stratified') {
        const sec01Subject = certification.subjects.find((s) => s.code.endsWith('-01'));
        const sec02Subject = certification.subjects.find((s) => s.code.endsWith('-02'));
        const sec03Subject = certification.subjects.find((s) => s.code.endsWith('-03'));
        const sec04Subject = certification.subjects.find((s) => s.code.endsWith('-04'));

        const [q01, q02, q03, q04] = await Promise.all([
          sec01Subject
            ? prisma.question.findMany({
                where: { subjectId: sec01Subject.id, status: 'ACTIVE' },
                include: { options: { orderBy: { displayOrder: 'asc' } }, subject: true },
              })
            : [],
          sec02Subject
            ? prisma.question.findMany({
                where: { subjectId: sec02Subject.id, status: 'ACTIVE' },
                include: { options: { orderBy: { displayOrder: 'asc' } }, subject: true },
              })
            : [],
          sec03Subject
            ? prisma.question.findMany({
                where: { subjectId: sec03Subject.id, status: 'ACTIVE' },
                include: { options: { orderBy: { displayOrder: 'asc' } }, subject: true },
              })
            : [],
          sec04Subject
            ? prisma.question.findMany({
                where: { subjectId: sec04Subject.id, status: 'ACTIVE' },
                include: { options: { orderBy: { displayOrder: 'asc' } }, subject: true },
              })
            : [],
        ]);

        if (q01.length >= 31 && q02.length >= 31 && q03.length >= 9 && q04.length >= 9) {
          const picked01 = seededShuffle(q01, randomSeed, 'sec01').slice(0, 31);
          const picked02 = seededShuffle(q02, randomSeed, 'sec02').slice(0, 31);
          const picked03 = seededShuffle(q03, randomSeed, 'sec03').slice(0, 9);
          const picked04 = seededShuffle(q04, randomSeed, 'sec04').slice(0, 9);
          selectedQuestions = seededShuffle([...picked01, ...picked02, ...picked03, ...picked04], randomSeed, 'questions');
        }
      }

      if (selectedQuestions.length !== 80) {
        const allActive = await prisma.question.findMany({
          where: { subject: { certificationId: certification.id }, status: 'ACTIVE' },
          include: { options: { orderBy: { displayOrder: 'asc' } }, subject: true },
        });

        if (allActive.length < 80) {
          throw new BadRequestError(`題庫總題數不足 80 題 (目前僅 ${allActive.length} 題)，無法以不重複題目建立正式模擬試卷`);
        }

        selectedQuestions = seededShuffle(allActive, randomSeed, 'questions').slice(0, 80);
      }

      // Avoid repeating the previous attempt's very first question when reloading/restarting
      let avoidedFirstId = input.excludeFirstQuestionId || '';
      if (!avoidedFirstId && typeof (prisma.examAttempt as any).findFirst === 'function') {
        try {
          const prevAttempt = await prisma.examAttempt.findFirst({
            where: { userId: actor.id, examPaperId: resolvedPaper.id },
            orderBy: { startedAt: 'desc' },
            select: { assignedQuestionIds: true },
          });
          const prevIds = safeJsonParse<string[]>(prevAttempt?.assignedQuestionIds, []);
          if (prevIds.length > 0) avoidedFirstId = prevIds[0];
        } catch {
          // Ignore optional lookup error in constrained/mocked environments
        }
      }

      if (avoidedFirstId && selectedQuestions.length > 1 && selectedQuestions[0].id === avoidedFirstId) {
        const swapSeedHash = randomSeed.split('').reduce((acc, ch) => (acc * 31 + ch.charCodeAt(0)) >>> 0, 7);
        const swapIdx = 1 + (swapSeedHash % (selectedQuestions.length - 1));
        const firstItem = selectedQuestions[0];
        selectedQuestions[0] = selectedQuestions[swapIdx];
        selectedQuestions[swapIdx] = firstItem;
      }
    }

    const assignedIds = selectedQuestions.map((q) => q.id);
    const optionOrderMap: Record<string, PersistedOptionOrderEntry[]> = {};
    const sanitizedQuestions = selectedQuestions.map((q, idx) => {
      const preset = presetOptionOrderMap ? presetOptionOrderMap[q.id] : undefined;
      const built = buildRandomizedQuestionOptions(q.id, q.options || [], randomSeed, optionOrderMode, preset);
      optionOrderMap[q.id] = built.serverEntries;

      return {
        order: idx + 1,
        id: q.id,
        officialNumber: q.officialNumber,
        questionText: q.questionText,
        codeSnippet: q.codeSnippet,
        questionType: q.questionType,
        difficulty: q.difficulty,
        subject: {
          code: q.subject?.code || '17300-01',
          title: q.subject?.title || '作業準備',
        },
        options: built.clientOptions,
      };
    });

    // Archive any stale previous IN_PROGRESS attempts for this user only when starting a fresh official mock
    if (typeof (prisma.examAttempt as any).updateMany === 'function') {
      await (prisma.examAttempt as any).updateMany({
        where: {
          userId: actor.id,
          status: 'IN_PROGRESS',
          examPaperId: resolvedPaper.id,
        },
        data: { status: 'ABANDONED' },
      });
    }

    const attempt = await prisma.examAttempt.create({
      data: {
        userId: actor.id,
        examPaperId: resolvedPaper.id,
        paperVersionId: resolvedVersion?.id ?? null,
        assignmentId: resolvedAssignment?.id ?? null,
        randomSeed,
        questionOrderMode,
        optionOrderMode,
        assignedQuestionIds: JSON.stringify(assignedIds),
        optionOrderMapJson: JSON.stringify(optionOrderMap),
        draftAnswersJson: JSON.stringify({}),
        draftMarkedJson: JSON.stringify({}),
        status: 'IN_PROGRESS',
        startedAt: new Date(),
      },
    });

    const expiresAt = new Date(attempt.startedAt.getTime() + timeLimitMinutes * 60 * 1000).toISOString();

    return {
      attemptId: attempt.id,
      examPaperId: resolvedPaper.id,
      paperVersionId: resolvedVersion?.id ?? null,
      sourceVersionLabel: resolvedVersion?.versionLabel ?? resolvedPaper.version ?? '113/114年版',
      assignmentId: resolvedAssignment?.id ?? null,
      paperTitle: resolvedPaper.title,
      randomSeed,
      questionOrderMode,
      optionOrderMode,
      pointsPerQuestion: resolvedPaper.pointsPerQuestion ?? 1.25,
      passingScore: resolvedPaper.passingScore ?? 60,
      showCorrectAnswer: resolvedPaper.showCorrectAnswer ?? true,
      showExplanation: resolvedPaper.showExplanation ?? true,
      timeLimitMinutes,
      totalQuestions: sanitizedQuestions.length,
      startedAt: attempt.startedAt.toISOString(),
      expiresAt,
      draftAnswers: {},
      draftMarked: {},
      questions: sanitizedQuestions,
    };
  }

  private async reconstructInProgressAttempt(attempt: any) {
    const assignedIds = safeJsonParse<string[]>(attempt.assignedQuestionIds, []);
    const optionOrderMap = safeJsonParse<Record<string, PersistedOptionOrderEntry[]>>(attempt.optionOrderMapJson, {});
    const draftAnswers = safeJsonParse<Record<string, string>>(attempt.draftAnswersJson, {});
    const draftMarked = safeJsonParse<Record<string, boolean>>(attempt.draftMarkedJson, {});

    if (!assignedIds.length) {
      throw new BadRequestError('測驗題目順序記錄遺失');
    }

    const questions = await prisma.question.findMany({
      where: { id: { in: assignedIds } },
      include: { options: { orderBy: { displayOrder: 'asc' } }, subject: true },
    });
    const qById = new Map(questions.map((q) => [q.id, q]));

    const timeLimitMinutes = attempt.examPaper?.timeLimitMinutes ?? 100;
    const expiresAtMs = attempt.startedAt.getTime() + timeLimitMinutes * 60 * 1000;
    const remainingSeconds = Math.max(0, Math.floor((expiresAtMs - Date.now()) / 1000));

    const reconstructedQuestions = assignedIds
      .map((qId, idx) => {
        const q = qById.get(qId);
        if (!q) return null;
        const savedEntries = optionOrderMap[qId];
        const presetOrderIds = Array.isArray(savedEntries) ? savedEntries.map((e) => e.optionId) : undefined;
        const seed = attempt.randomSeed || attempt.id;
        const optMode = (attempt.optionOrderMode as 'ORIGINAL_ORDER' | 'RANDOM') || 'RANDOM';
        const built = buildRandomizedQuestionOptions(q.id, q.options || [], seed, optMode, presetOrderIds);

        return {
          order: idx + 1,
          id: q.id,
          officialNumber: q.officialNumber,
          questionText: q.questionText,
          codeSnippet: q.codeSnippet,
          questionType: q.questionType,
          difficulty: q.difficulty,
          subject: {
            code: q.subject?.code || '17300-01',
            title: q.subject?.title || '作業準備',
          },
          options: built.clientOptions,
        };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));

    return {
      attemptId: attempt.id,
      examPaperId: attempt.examPaperId,
      paperVersionId: attempt.paperVersionId ?? null,
      sourceVersionLabel: attempt.paperVersion?.versionLabel ?? attempt.examPaper?.version ?? '113/114年版',
      assignmentId: attempt.assignmentId ?? null,
      paperTitle: attempt.examPaper?.title || '學科模擬試卷',
      randomSeed: attempt.randomSeed || attempt.id,
      questionOrderMode: attempt.questionOrderMode || 'RANDOM',
      optionOrderMode: attempt.optionOrderMode || 'RANDOM',
      pointsPerQuestion: attempt.examPaper?.pointsPerQuestion ?? 1.25,
      passingScore: attempt.examPaper?.passingScore ?? 60,
      showCorrectAnswer: attempt.examPaper?.showCorrectAnswer ?? true,
      showExplanation: attempt.examPaper?.showExplanation ?? true,
      timeLimitMinutes,
      totalQuestions: reconstructedQuestions.length,
      startedAt: attempt.startedAt.toISOString(),
      expiresAt: new Date(expiresAtMs).toISOString(),
      remainingSeconds,
      draftAnswers,
      draftMarked,
      questions: reconstructedQuestions,
    };
  }

  /**
   * Restores the user's latest IN_PROGRESS attempt (exact questions, option order, draft answers & remaining time).
   */
  async getActiveAttempt(actor: OwnershipActor) {
    const attempt = await prisma.examAttempt.findFirst({
      where: { userId: actor.id, status: 'IN_PROGRESS' },
      orderBy: { startedAt: 'desc' },
      include: { examPaper: true, paperVersion: true },
    });

    if (!attempt) {
      return null;
    }

    return this.reconstructInProgressAttempt(attempt);
  }

  async getAttemptById(actor: OwnershipActor, attemptId: string) {
    const attempt = await prisma.examAttempt.findUnique({
      where: { id: attemptId },
      include: { examPaper: true, paperVersion: true },
    });

    if (!attempt) {
      throw new NotFoundError('找不到指定的模擬測驗紀錄');
    }

    assertResourceOwnership(actor, attempt.userId, { resourceName: '模擬測驗紀錄' });

    if (attempt.status === 'SUBMITTED') {
      return this.getScoreReport(actor, attemptId);
    }

    return this.reconstructInProgressAttempt(attempt);
  }

  async saveDraftProgress(actor: OwnershipActor, attemptId: string, input: SaveExamDraftInput) {
    const attempt = await prisma.examAttempt.findUnique({
      where: { id: attemptId },
      select: { id: true, userId: true, status: true, draftAnswersJson: true, draftMarkedJson: true },
    });

    if (!attempt) {
      throw new NotFoundError('找不到指定的模擬測驗紀錄');
    }

    assertResourceOwnership(actor, attempt.userId, { resourceName: '模擬測驗紀錄' });

    if (attempt.status !== 'IN_PROGRESS') {
      throw new BadRequestError('此測驗已交卷或結束，無法更新作答暫存', 'EXAM_NOT_IN_PROGRESS');
    }

    const existingAnswers = safeJsonParse<Record<string, string>>(attempt.draftAnswersJson, {});
    const existingMarked = safeJsonParse<Record<string, boolean>>(attempt.draftMarkedJson, {});

    const nextAnswers = input.answers ? { ...existingAnswers, ...input.answers } : existingAnswers;
    const nextMarked = input.markedForReview ? { ...existingMarked, ...input.markedForReview } : existingMarked;

    await prisma.examAttempt.update({
      where: { id: attemptId },
      data: {
        draftAnswersJson: JSON.stringify(nextAnswers),
        draftMarkedJson: JSON.stringify(nextMarked),
      },
    });

    return {
      attemptId,
      answeredCount: Object.values(nextAnswers).filter((v) => String(v || '').trim() !== '').length,
    };
  }

  /**
   * Evaluates submitted answers on the server using canonical Option IDs,
   * persists snapshots in the presented option order, and updates WrongQuestionRecord.
   */
  async submitExam(actor: OwnershipActor, attemptId: string, input: SubmitExamInput) {
    const attempt = await prisma.examAttempt.findUnique({
      where: { id: attemptId },
      include: {
        examPaper: {
          include: {
            items: true,
          },
        },
        paperVersion: true,
      },
    });

    if (!attempt) {
      throw new NotFoundError('找不到該模擬測驗作答紀錄');
    }

    assertResourceOwnership(actor, attempt.userId, { resourceName: '模擬測驗紀錄' });

    if (attempt.status === 'SUBMITTED') {
      throw new BadRequestError('此測驗已完成交卷核分，不得重複提交或更動答案', 'EXAM_ALREADY_SUBMITTED');
    }

    const assignedIds = safeJsonParse<string[]>(attempt.assignedQuestionIds, []);
    if (!assignedIds.length) {
      throw new BadRequestError('測驗題目資訊異常，找不到已抽取的題目記錄');
    }

    const optionOrderMap = safeJsonParse<Record<string, PersistedOptionOrderEntry[]>>(attempt.optionOrderMapJson, {});
    const itemPointsMap = new Map<string, number>();
    for (const it of attempt.examPaper?.items || []) {
      if (typeof it.points === 'number' && it.points > 0) {
        itemPointsMap.set(it.questionId, it.points);
      }
    }

    const questions = await prisma.question.findMany({
      where: { id: { in: assignedIds } },
      include: {
        options: { orderBy: { displayOrder: 'asc' } },
        subject: true,
      },
    });

    const questionMap = new Map(questions.map((q) => [q.id, q]));
    const structuredExplanationMap = await this.loadStructuredExplanationMap(questions);
    const defaultWeight = attempt.examPaper?.pointsPerQuestion ?? 1.25;
    const passingThreshold = attempt.examPaper?.passingScore ?? 60;
    const showCorrect = attempt.examPaper?.showCorrectAnswer ?? true;
    const showExpl = attempt.examPaper?.showExplanation ?? true;

    let correctCount = 0;
    let wrongCount = 0;
    let unansweredCount = 0;
    let rawTotalScore = 0;

    const sectionStatsMap: Record<
      string,
      { sectionCode: string; sectionTitle: string; total: number; correct: number; percentage: number }
    > = {};

    const snapshotsToCreate: any[] = [];
    const wrongQuestionUpserts: any[] = [];

    assignedIds.forEach((qId, index) => {
      const q = questionMap.get(qId);
      if (!q) return;

      const order = index + 1;
      const rawUserAns = input.answers[q.id];
      const evalResult = evaluateAnswerByOriginalOptionIds(
        q.id,
        q.options || [],
        q.correctAnswer,
        rawUserAns,
      );

      const savedOrder = optionOrderMap[q.id];
      const presetOrderIds = Array.isArray(savedOrder) ? savedOrder.map((e) => e.optionId) : undefined;
      const seed = attempt.randomSeed || attempt.id;
      const optMode = (attempt.optionOrderMode as 'ORIGINAL_ORDER' | 'RANDOM') || 'RANDOM';
      const builtOpts = buildRandomizedQuestionOptions(q.id, q.options || [], seed, optMode, presetOrderIds);

      const scoreWeight = itemPointsMap.get(q.id) ?? defaultWeight;
      const scoreObtained = evalResult.isCorrect ? scoreWeight : 0.0;
      rawTotalScore += scoreObtained;

      const normalizedUserAns = evalResult.isAnswered
        ? evalResult.resolvedUserCanonicalKeys.join(',')
        : null;

      if (evalResult.isCorrect) {
        correctCount++;
      } else {
        wrongCount++;
        if (!evalResult.isAnswered) {
          unansweredCount++;
        }
        wrongQuestionUpserts.push({
          questionId: q.id,
          userAnswer: normalizedUserAns || '未作答',
        });
      }

      const secCode = q.subject?.code?.split('-')?.[1] || '01';
      const secTitle = q.subject?.title || '作業準備';
      if (!sectionStatsMap[secCode]) {
        sectionStatsMap[secCode] = {
          sectionCode: secCode,
          sectionTitle: secTitle,
          total: 0,
          correct: 0,
          percentage: 0,
        };
      }
      sectionStatsMap[secCode].total++;
      if (evalResult.isCorrect) {
        sectionStatsMap[secCode].correct++;
      }

      snapshotsToCreate.push({
        attemptId: attempt.id,
        questionId: q.id,
        questionOrder: order,
        questionTypeSnapshot: q.questionType,
        questionTextSnapshot: q.questionText,
        optionsSnapshot: JSON.stringify(builtOpts.snapshotOptions),
        correctAnswerSnapshot: q.correctAnswer,
        correctOptionIds: evalResult.correctOptionIds.join(','),
        explanationSnapshot: q.explanation,
        userAnswer: normalizedUserAns,
        selectedOptionIds: evalResult.selectedOptionIds.join(',') || null,
        isCorrect: evalResult.isCorrect,
        scoreWeight,
        scoreObtained,
        timeSpentSeconds: 0,
      });
    });

    Object.values(sectionStatsMap).forEach((sec) => {
      sec.percentage = sec.total > 0 ? Number(((sec.correct / sec.total) * 100).toFixed(1)) : 0;
    });

    const totalScore = Number(rawTotalScore.toFixed(2));
    const isPassed = totalScore >= passingThreshold;
    const durationSeconds =
      input.durationSeconds ?? Math.max(0, Math.floor((Date.now() - attempt.startedAt.getTime()) / 1000));
    const submittedAt = new Date();

    await prisma.$transaction(async (tx) => {
      await tx.examAttempt.update({
        where: { id: attempt.id },
        data: {
          score: totalScore,
          isPassed,
          correctCount,
          wrongCount,
          durationSeconds,
          status: 'SUBMITTED',
          submittedAt,
        },
      });

      await tx.examAnswerSnapshot.createMany({
        data: snapshotsToCreate,
      });

      for (const w of wrongQuestionUpserts) {
        await tx.wrongQuestionRecord.upsert({
          where: {
            userId_questionId: {
              userId: actor.id,
              questionId: w.questionId,
            },
          },
          update: {
            wrongCount: { increment: 1 },
            consecutiveCorrectCount: 0,
            masteryStatus: 'UNRESOLVED',
            isResolved: false,
            resolvedAt: null,
            lastUserAnswer: w.userAnswer,
            lastAttemptAt: submittedAt,
          },
          create: {
            userId: actor.id,
            questionId: w.questionId,
            wrongCount: 1,
            consecutiveCorrectCount: 0,
            masteryStatus: 'UNRESOLVED',
            isResolved: false,
            lastUserAnswer: w.userAnswer,
            firstWrongAt: submittedAt,
            lastAttemptAt: submittedAt,
          },
        });
      }
    });

    const isPrivileged = hasAdminOverrideRole(actor.roles) || actor.roles.includes('TEACHER');

    return {
      attemptId: attempt.id,
      status: 'SUBMITTED',
      randomSeed: attempt.randomSeed ?? null,
      paperVersionId: attempt.paperVersionId ?? null,
      sourceVersionLabel: attempt.paperVersion?.versionLabel ?? attempt.examPaper?.version ?? null,
      score: totalScore,
      passingScore: passingThreshold,
      isPassed,
      correctCount,
      wrongCount,
      unansweredCount,
      durationSeconds,
      submittedAt: submittedAt.toISOString(),
      sectionBreakdown: Object.values(sectionStatsMap),
      snapshots: snapshotsToCreate.map((s) => {
        const q = questionMap.get(s.questionId);
        const expKey = q ? deriveQuestionKey(q.subject?.code, q.officialNumber) : null;
        const structured = expKey ? structuredExplanationMap.get(expKey) || null : null;
        return {
          order: s.questionOrder,
          questionId: s.questionId,
          officialNumber: q?.officialNumber ?? null,
          subjectCode: q?.subject?.code ?? null,
          subjectTitle: q?.subject?.title ?? null,
          chapter: q?.chapter ?? null,
          categoryTag: q?.categoryTag ?? null,
          sourceName: q?.sourceName ?? null,
          explanationStatus: q?.explanationStatus ?? structured?.status ?? null,
          questionType: s.questionTypeSnapshot,
          questionText: s.questionTextSnapshot,
          options: safeJsonParse(s.optionsSnapshot, []),
          correctAnswer: showCorrect || isPrivileged ? s.correctAnswerSnapshot : null,
          correctOptionIds: showCorrect || isPrivileged ? (s.correctOptionIds ? String(s.correctOptionIds).split(',').filter(Boolean) : []) : [],
          userAnswer: s.userAnswer,
          selectedOptionIds: s.selectedOptionIds ? String(s.selectedOptionIds).split(',').filter(Boolean) : [],
          isCorrect: s.isCorrect,
          explanation: showExpl || isPrivileged ? s.explanationSnapshot : '教師設定本試卷於繳卷後不公開詳解。',
          structuredExplanation: showExpl || isPrivileged ? structured : null,
          scoreObtained: s.scoreObtained,
        };
      }),
    };
  }

  /**
   * Retrieves score report for a submitted attempt with shuffled option snapshots and section breakdown.
   */
  async getScoreReport(actor: OwnershipActor, attemptId: string) {
    const attempt = await prisma.examAttempt.findUnique({
      where: { id: attemptId },
      include: {
        examPaper: true,
        paperVersion: true,
        answerSnapshots: {
          orderBy: { questionOrder: 'asc' },
          include: {
            question: {
              include: { subject: true },
            },
          },
        },
      },
    });

    if (!attempt) {
      throw new NotFoundError('找不到該模擬測驗紀錄');
    }

    assertResourceOwnership(actor, attempt.userId, { resourceName: '模擬測驗紀錄' });

    if (attempt.status !== 'SUBMITTED') {
      throw new BadRequestError('此測驗尚未交卷，無法查看核分報告');
    }

    const sectionStatsMap: Record<
      string,
      { sectionCode: string; sectionTitle: string; total: number; correct: number; percentage: number }
    > = {};

    let unansweredCount = 0;
    attempt.answerSnapshots.forEach((snap) => {
      if (!snap.userAnswer) unansweredCount++;
      const secCode = snap.question?.subject?.code?.split('-')?.[1] || '01';
      const secTitle = snap.question?.subject?.title || '作業準備';
      if (!sectionStatsMap[secCode]) {
        sectionStatsMap[secCode] = {
          sectionCode: secCode,
          sectionTitle: secTitle,
          total: 0,
          correct: 0,
          percentage: 0,
        };
      }
      sectionStatsMap[secCode].total++;
      if (snap.isCorrect) {
        sectionStatsMap[secCode].correct++;
      }
    });

    Object.values(sectionStatsMap).forEach((sec) => {
      sec.percentage = sec.total > 0 ? Number(((sec.correct / sec.total) * 100).toFixed(1)) : 0;
    });

    const isPrivileged = hasAdminOverrideRole(actor.roles) || actor.roles.includes('TEACHER');
    const showCorrect = attempt.examPaper?.showCorrectAnswer ?? true;
    const showExpl = attempt.examPaper?.showExplanation ?? true;
    const reportQuestions = attempt.answerSnapshots.map((s) => s.question).filter(Boolean);
    const structuredExplanationMap =
      showExpl || isPrivileged ? await this.loadStructuredExplanationMap(reportQuestions) : new Map();

    return {
      attemptId: attempt.id,
      paperTitle: attempt.examPaper.title,
      paperVersionId: attempt.paperVersionId ?? null,
      sourceVersionLabel: attempt.paperVersion?.versionLabel ?? attempt.examPaper?.version ?? null,
      randomSeed: attempt.randomSeed ?? null,
      score: attempt.score,
      passingScore: attempt.examPaper?.passingScore ?? 60,
      isPassed: attempt.isPassed,
      correctCount: attempt.correctCount,
      wrongCount: attempt.wrongCount,
      unansweredCount,
      durationSeconds: attempt.durationSeconds,
      submittedAt: attempt.submittedAt?.toISOString(),
      sectionBreakdown: Object.values(sectionStatsMap),
      snapshots: attempt.answerSnapshots.map((s) => {
        const expKey = s.question ? deriveQuestionKey(s.question.subject?.code, s.question.officialNumber) : null;
        const structured = expKey ? structuredExplanationMap.get(expKey) || null : null;
        return {
          order: s.questionOrder,
          questionId: s.questionId,
          officialNumber: s.question?.officialNumber ?? null,
          subjectCode: s.question?.subject?.code ?? null,
          subjectTitle: s.question?.subject?.title ?? null,
          chapter: s.question?.chapter ?? null,
          categoryTag: s.question?.categoryTag ?? null,
          sourceName: s.question?.sourceName ?? null,
          explanationStatus: s.question?.explanationStatus ?? structured?.status ?? null,
          questionType: s.questionTypeSnapshot,
          questionText: s.questionTextSnapshot,
          options: safeJsonParse(s.optionsSnapshot, []),
          correctAnswer: showCorrect || isPrivileged ? s.correctAnswerSnapshot : null,
          correctOptionIds:
            showCorrect || isPrivileged
              ? s.correctOptionIds
                ? String(s.correctOptionIds).split(',').filter(Boolean)
                : []
              : [],
          userAnswer: s.userAnswer,
          selectedOptionIds: s.selectedOptionIds ? String(s.selectedOptionIds).split(',').filter(Boolean) : [],
          isCorrect: s.isCorrect,
          explanation: showExpl || isPrivileged ? s.explanationSnapshot : '教師設定本試卷於繳卷後不公開詳解。',
          structuredExplanation: showExpl || isPrivileged ? structured : null,
          scoreObtained: s.scoreObtained,
        };
      }),
    };
  }

  /**
   * Retrieves past submitted attempts for the current user with traceable paper version metadata.
   */
  async getExamHistory(actor: OwnershipActor) {
    const attempts = await prisma.examAttempt.findMany({
      where: {
        userId: actor.id,
        status: 'SUBMITTED',
      },
      orderBy: { submittedAt: 'desc' },
      take: 30,
      include: {
        examPaper: {
          select: { title: true, version: true },
        },
        paperVersion: {
          select: { id: true, versionLabel: true, versionType: true },
        },
        assignment: {
          select: { id: true, title: true },
        },
      },
    });

    return attempts.map((a: any) => ({
      id: a.id,
      paperTitle: a.examPaper?.title || '學科模擬試卷',
      paperVersionId: a.paperVersion?.id ?? null,
      paperVersionLabel: a.paperVersion?.versionLabel ?? a.examPaper?.version ?? null,
      assignmentId: a.assignment?.id ?? null,
      assignmentTitle: a.assignment?.title ?? null,
      score: a.score,
      isPassed: a.isPassed,
      correctCount: a.correctCount,
      wrongCount: a.wrongCount,
      durationSeconds: a.durationSeconds,
      submittedAt: a.submittedAt?.toISOString(),
    }));
  }
}

export const examService = new ExamService();
