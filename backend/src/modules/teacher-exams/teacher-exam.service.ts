import { Prisma } from '@prisma/client';
import { prisma } from '../../config/database.js';
import { BadRequestError, ForbiddenError, NotFoundError } from '../../utils/errors.js';
import { logAuditEvent } from '../../utils/audit.js';
import { hasAdminOverrideRole, OwnershipActor } from '../../utils/ownership.js';
import {
  buildRandomizedQuestionOptions,
  generateExamRandomSeed,
  seededShuffle,
} from '../exams/exam-randomizer.js';
import { auditExplanationSet } from '../questions/explanation-quality.js';
import {
  buildExamDocxBuffer,
  buildExamPdfBuffer,
  buildTableCsvBuffer,
  buildTablePdfBuffer,
  buildTableXlsxBuffer,
} from './exam-export.service.js';
import {
  BatchQuestionActionInput,
  CreatePaperVersionInput,
  CreateTeacherExamPaperInput,
  DispatchPaperToClassesInput,
  TeacherQuestionBankQuery,
  UpdateTeacherExamPaperInput,
} from './teacher-exam.schema.js';

function sanitizePaperTitle(title: string | null | undefined, paperMode?: string): string {
  const raw = (title || '').trim();
  if (!raw || /\uFFFD|\?\?|蝬|摮貊|閰血|\?/.test(raw)) {
    return paperMode === 'OFFICIAL_MOCK'
      ? '公開題庫綜合模擬試卷'
      : '教師自訂測驗試卷';
  }
  return raw;
}

function assertPaperOwnership(
  actor: OwnershipActor,
  paper: { creatorId: string | null; paperMode?: string },
  options: { allowOfficialRead?: boolean } = {},
) {
  if (hasAdminOverrideRole(actor.roles)) return;
  if (options.allowOfficialRead && paper.paperMode === 'OFFICIAL_MOCK') return;
  if (!paper.creatorId || paper.creatorId !== actor.id) {
    throw new ForbiddenError('權限不足：您僅能管理與編修自己建立的試卷與題庫配置');
  }
}

export class TeacherExamService {
  /**
   * 1. Complete Teacher Question Bank Browser (12 Filters + Separate Question & Option Sorting)
   */
  async getQuestionBank(actor: OwnershipActor, query: TeacherQuestionBankQuery) {
    const certCode = query.certificationCode || 'GENERAL';
    const seed = query.randomSeed || `teacher-${actor.id}`;
    const certCodesFilter =
      certCode === 'GENERAL' || certCode === 'ALL'
        ? undefined
        : certCode === 'COMMON_ALL'
          ? ['90006', '90007', '90008', '90009', '90011']
          : [certCode];

    const questions = await prisma.question.findMany({
      where: {
        status: 'ACTIVE',
        ...(certCodesFilter
          ? {
              subject: {
                certification: { code: { in: certCodesFilter } },
              },
            }
          : {}),
      },
      include: {
        subject: { select: { id: true, code: true, title: true, displayOrder: true } },
        options: { orderBy: { displayOrder: 'asc' } },
        teacherCurations: {
          where: { teacherId: actor.id },
          take: 1,
        },
        paperItems: {
          where: { examPaper: { creatorId: actor.id, status: 'ACTIVE' } },
          select: { examPaperId: true },
        },
      },
      orderBy: [{ subject: { displayOrder: 'asc' } }, { officialNumber: 'asc' }, { id: 'asc' }],
    });

    // Fetch DB explanation records in one batch
    const expRecords = await prisma.questionExplanationRecord.findMany({
      select: {
        questionKey: true,
        conceptTag: true,
        examPoint: true,
        status: true,
        reviewReason: true,
        officialSource: true,
        version: true,
      },
    });
    const expByKey = new Map(expRecords.map((r) => [r.questionKey, r]));

    // Parse number / range filter (e.g. "24" or "10-20")
    let numExact: number | null = null;
    let numMin: number | null = null;
    let numMax: number | null = null;
    if (query.questionNumber && query.questionNumber.trim()) {
      const cleaned = query.questionNumber.trim();
      const rangeMatch = cleaned.match(/^(\d+)\s*[-~]\s*(\d+)$/);
      if (rangeMatch) {
        numMin = Number(rangeMatch[1]);
        numMax = Number(rangeMatch[2]);
      } else if (/^\d+$/.test(cleaned)) {
        numExact = Number(cleaned);
      }
    }

    const categoriesSet = new Set<string>();
    const chaptersSet = new Set<string>();

    const enriched = questions.map((q) => {
      const [certPrefix, secCode = '01'] = q.subject.code.split('-');
      const knownPrefixes = new Set(['17300', '90006', '90007', '90008', '90009', '90011']);
      const qKey =
        q.officialNumber && knownPrefixes.has(certPrefix)
          ? `q${certPrefix}-${secCode}-${String(q.officialNumber).padStart(3, '0')}`
          : q.id;
      const expRec = expByKey.get(qKey);
      const curation = q.teacherCurations[0] || null;
      const effectiveCategory = curation?.customCategory || q.categoryTag || expRec?.conceptTag || q.subject.title;
      const effectiveDifficulty = curation?.customDifficulty || q.difficulty;
      const effectiveChapter = q.chapter || q.subject.title;
      const effectiveExpStatus = expRec?.status || q.explanationStatus || 'VERIFIED';

      if (effectiveCategory) categoriesSet.add(effectiveCategory);
      if (effectiveChapter) chaptersSet.add(effectiveChapter);

      // Independent option sorting preview (never alters original options in DB!)
      const builtOpts = buildRandomizedQuestionOptions(
        q.id,
        q.options,
        seed,
        query.optionSortMode === 'RANDOM' ? 'RANDOM' : 'ORIGINAL_ORDER',
      );
      const origById = new Map(q.options.map((o) => [o.id, o]));

      return {
        id: q.id,
        questionKey: qKey,
        officialNumber: q.officialNumber,
        officialSection: secCode,
        subjectCode: q.subject.code,
        subjectTitle: q.subject.title,
        chapter: effectiveChapter,
        categoryTag: effectiveCategory,
        officialCategoryTag: q.categoryTag || expRec?.conceptTag || null,
        customCategory: curation?.customCategory || null,
        questionType: q.questionType,
        difficulty: effectiveDifficulty,
        questionText: q.questionText,
        codeSnippet: q.codeSnippet,
        correctAnswer: q.correctAnswer,
        explanation: q.explanation,
        explanationStatus: effectiveExpStatus,
        reviewReason: expRec?.reviewReason || null,
        officialSource: expRec?.officialSource || q.sourceName,
        isExcluded: Boolean(curation?.isExcluded),
        usedInPapersCount: q.paperItems.length,
        sourceOrigin: q.sourceOrigin,
        options: builtOpts.clientOptions.map((opt) => ({
          optionId: opt.optionId,
          displayLabel: opt.displayLabel,
          originalKey: origById.get(opt.optionId)?.key || opt.key,
          text: opt.text,
        })),
      };
    });

    const kw = (query.keyword || '').trim().toLowerCase();

    const filtered = enriched.filter((q) => {
      if (query.questionType !== 'ALL' && q.questionType !== query.questionType) return false;
      if (query.subjectCode && q.subjectCode !== query.subjectCode) return false;
      if (
        query.unit &&
        query.unit !== 'ALL' &&
        q.officialSection !== query.unit &&
        !q.subjectCode.startsWith(`${query.unit}-`) &&
        q.subjectCode !== query.unit
      ) {
        return false;
      }
      if (query.chapter && query.chapter !== 'ALL' && q.chapter !== query.chapter) return false;
      if (query.categoryTag && query.categoryTag !== 'ALL' && q.categoryTag !== query.categoryTag) return false;
      if (query.difficulty !== 'ALL' && q.difficulty !== query.difficulty) return false;
      if (query.explanationStatus !== 'ALL' && q.explanationStatus !== query.explanationStatus) return false;

      if (query.usageState === 'EXCLUDED' && !q.isExcluded) return false;
      if (query.usageState === 'INCLUDED' && q.isExcluded) return false;
      if (query.usageState === 'USED_IN_PAPERS' && q.usedInPapersCount === 0) return false;
      if (query.usageState === 'UNUSED' && q.usedInPapersCount > 0) return false;

      if (numExact !== null && q.officialNumber !== numExact) return false;
      if (numMin !== null && numMax !== null) {
        if (!q.officialNumber || q.officialNumber < numMin || q.officialNumber > numMax) return false;
      }

      if (kw) {
        const hay = `${q.questionText} ${q.categoryTag} ${q.explanation} ${q.options.map((o) => o.text).join(' ')}`.toLowerCase();
        if (!hay.includes(kw)) return false;
      }
      return true;
    });

    // Independent Question Ordering
    let sorted = [...filtered];
    if (query.sortMode === 'NUMBER_ASC') {
      sorted.sort((a, b) => (a.officialNumber ?? 99999) - (b.officialNumber ?? 99999));
    } else if (query.sortMode === 'NUMBER_DESC') {
      sorted.sort((a, b) => (b.officialNumber ?? 0) - (a.officialNumber ?? 0));
    } else if (query.sortMode === 'RANDOM') {
      sorted = seededShuffle(sorted, seed, 'teacher-bank-questions');
    } else if (query.sortMode === 'CUSTOM' && query.customOrderIds) {
      const customOrder = query.customOrderIds
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const posMap = new Map(customOrder.map((id, idx) => [id, idx]));
      sorted.sort((a, b) => (posMap.get(a.id) ?? 999999) - (posMap.get(b.id) ?? 999999));
    }

    const stats = {
      totalInBank: enriched.length,
      filteredCount: sorted.length,
      byType: {
        SINGLE_CHOICE: sorted.filter((q) => q.questionType === 'SINGLE_CHOICE').length,
        MULTIPLE_CHOICE: sorted.filter((q) => q.questionType === 'MULTIPLE_CHOICE').length,
        TRUE_FALSE: sorted.filter((q) => q.questionType === 'TRUE_FALSE').length,
      },
      byExplanationStatus: {
        VERIFIED: sorted.filter((q) => q.explanationStatus === 'VERIFIED').length,
        NEEDS_REVIEW: sorted.filter((q) => q.explanationStatus === 'NEEDS_REVIEW').length,
        MISSING: sorted.filter((q) => q.explanationStatus === 'MISSING' || !q.explanation).length,
      },
      excludedCount: sorted.filter((q) => q.isExcluded).length,
      usedInPapersCount: sorted.filter((q) => q.usedInPapersCount > 0).length,
    };

    const page = query.page || 1;
    const limit = query.limit || 25;
    const totalPages = Math.max(1, Math.ceil(sorted.length / limit));
    const paged = sorted.slice((page - 1) * limit, page * limit);

    return {
      total: sorted.length,
      page,
      limit,
      totalPages,
      sortMode: query.sortMode,
      optionSortMode: query.optionSortMode,
      randomSeed: seed,
      stats,
      facets: {
        categories: Array.from(categoriesSet).sort(),
        chapters: Array.from(chaptersSet).sort(),
      },
      items: paged,
    };
  }

  /**
   * 2. Batch Operations (non-destructive teacher curation + quality check; never alters official questions)
   */
  async batchOperateQuestions(
    actor: OwnershipActor,
    input: BatchQuestionActionInput,
    ipAddress?: string,
    userAgent?: string,
  ) {
    const existingQuestions = await prisma.question.findMany({
      where: { id: { in: input.questionIds }, status: 'ACTIVE' },
      include: {
        subject: { select: { code: true, title: true } },
        options: { orderBy: { displayOrder: 'asc' } },
      },
    });

    if (existingQuestions.length === 0) {
      throw new NotFoundError('找不到選取的有效題目');
    }

    if (input.action === 'CHECK_EXPLANATION_STATUS') {
      const keys = existingQuestions.map((q) => {
        const [certPrefix, secCode = '01'] = q.subject.code.split('-');
        const knownPrefixes = new Set(['17300', '90006', '90007', '90008', '90009', '90011']);
        return q.officialNumber && knownPrefixes.has(certPrefix)
          ? `q${certPrefix}-${secCode}-${String(q.officialNumber).padStart(3, '0')}`
          : q.id;
      });
      const expRecs = await prisma.questionExplanationRecord.findMany({
        where: { questionKey: { in: keys } },
      });
      const recMap = new Map(expRecs.map((r) => [r.questionKey, r]));

      const auditInputs = existingQuestions.map((q, idx) => {
        const key = keys[idx];
        const r = recMap.get(key);
        const optRecord: Record<string, string> = {};
        for (const o of q.options) optRecord[o.key] = o.text;
        return {
          question: {
            id: q.id,
            question: q.questionText,
            options: optRecord,
            correctAnswer: q.correctAnswer,
          },
          explanation: r
            ? {
                questionId: q.id,
                officialNumber: q.officialNumber ?? undefined,
                conceptTag: r.conceptTag,
                examPoint: r.examPoint,
                correctAnalysis: r.correctAnalysis,
                distractorAnalysis: Array.isArray(r.distractorAnalysisJson) ? (r.distractorAnalysisJson as any[]) : [],
                practicalApplication: r.practicalApplication,
                memoryTip: r.memoryTip,
                officialSource: r.officialSource || q.sourceName,
                status: r.status,
              }
            : {
                questionId: q.id,
                examPoint: q.categoryTag || q.subject.title,
                correctAnalysis: q.explanation,
                distractorAnalysis: q.options
                  .filter((o) => !q.correctAnswer.split(',').includes(o.key))
                  .map((o) => ({ key: o.key, text: o.text, reason: q.explanation })),
                practicalApplication: q.explanation,
                memoryTip: q.explanation.slice(0, 40),
                officialSource: q.sourceName,
                status: q.explanationStatus,
              },
        };
      });

      const auditReport = auditExplanationSet(
        auditInputs.map((x) => x.question),
        auditInputs.map((x) => x.explanation),
      );

      await logAuditEvent({
        userId: actor.id,
        action: 'TEACHER_BATCH_EXPLANATION_AUDIT',
        details: {
          checkedCount: existingQuestions.length,
          verifiedCount: auditReport.completeVerifiedCount,
          needsReviewCount: auditReport.needsReviewCount,
          duplicateOrTemplateCount: auditReport.duplicateOrTemplateCount,
        },
        ipAddress,
        userAgent,
      });

      return {
        action: input.action,
        affectedCount: existingQuestions.length,
        auditReport,
      };
    }

    // Mutate only TeacherQuestionCuration (never official Question core!)
    if (input.action === 'SET_CATEGORY' && (!input.customCategory || !input.customCategory.trim())) {
      throw new BadRequestError('請提供要套用的題目分類名稱');
    }

    await prisma.$transaction(async (tx) => {
      for (const q of existingQuestions) {
        const updateData: Prisma.TeacherQuestionCurationUpdateInput = {};
        const createData: Prisma.TeacherQuestionCurationUncheckedCreateInput = {
          teacherId: actor.id,
          questionId: q.id,
        };

        if (input.action === 'EXCLUDE') {
          updateData.isExcluded = true;
          createData.isExcluded = true;
        } else if (input.action === 'INCLUDE') {
          updateData.isExcluded = false;
          createData.isExcluded = false;
        } else if (input.action === 'SET_CATEGORY') {
          const cat = input.customCategory!.trim();
          updateData.customCategory = cat;
          createData.customCategory = cat;
        } else if (input.action === 'SET_DIFFICULTY') {
          updateData.customDifficulty = input.customDifficulty ?? null;
          createData.customDifficulty = input.customDifficulty ?? null;
        }

        await tx.teacherQuestionCuration.upsert({
          where: {
            teacherId_questionId: {
              teacherId: actor.id,
              questionId: q.id,
            },
          },
          update: updateData,
          create: createData,
        });
      }
    });

    await logAuditEvent({
      userId: actor.id,
      action: `TEACHER_BATCH_${input.action}`,
      details: {
        questionCount: existingQuestions.length,
        customCategory: input.customCategory || null,
      },
      ipAddress,
      userAgent,
    });

    return {
      action: input.action,
      affectedCount: existingQuestions.length,
      customCategory: input.customCategory || null,
    };
  }

  /**
   * 3. Teacher Exam Paper List
   */
  async listExamPapers(actor: OwnershipActor) {
    const isAdmin = hasAdminOverrideRole(actor.roles);
    const papers = await prisma.examPaper.findMany({
      where: isAdmin
        ? {}
        : {
            OR: [{ creatorId: actor.id }, { paperMode: 'OFFICIAL_MOCK' }],
          },
      include: {
        certification: { select: { id: true, code: true, name: true } },
        creator: { select: { id: true, displayName: true } },
        _count: {
          select: {
            items: true,
            versions: true,
            assignments: true,
            attempts: true,
          },
        },
        versions: {
          orderBy: { versionNumber: 'desc' },
          take: 1,
          select: { id: true, versionNumber: true, versionLabel: true, versionType: true, createdAt: true },
        },
      },
      orderBy: { updatedAt: 'desc' },
    });

    return papers.map((p) => ({
      id: p.id,
      title: sanitizePaperTitle(p.title, p.paperMode),
      description: p.description,
      paperMode: p.paperMode,
      drawStrategy: p.drawStrategy,
      questionOrderMode: p.questionOrderMode,
      optionOrderMode: p.optionOrderMode,
      totalQuestions: p._count.items || p.totalQuestions,
      pointsPerQuestion: p.pointsPerQuestion,
      passingScore: p.passingScore,
      timeLimitMinutes: p.timeLimitMinutes,
      randomizeDraw: p.randomizeDraw,
      randomizeQuestions: p.randomizeQuestions,
      randomizeOptions: p.randomizeOptions,
      showCorrectAnswer: p.showCorrectAnswer,
      showExplanation: p.showExplanation,
      allowRetry: p.allowRetry,
      availableFrom: p.availableFrom?.toISOString() || null,
      availableUntil: p.availableUntil?.toISOString() || null,
      status: p.status,
      isEditable: isAdmin || p.creatorId === actor.id,
      creatorName: p.creator?.displayName || '官方試卷模板',
      certification: p.certification,
      counts: p._count,
      latestVersion: p.versions[0] || null,
      createdAt: p.createdAt.toISOString(),
      updatedAt: p.updatedAt.toISOString(),
    }));
  }

  /**
   * 4. Create Teacher Exam Paper (with Quota Validation, No Duplicates, & Auto Version v1)
   */
  async createExamPaper(
    actor: OwnershipActor,
    input: CreateTeacherExamPaperInput,
    ipAddress?: string,
    userAgent?: string,
  ) {
    const requestedCode = input.certificationCode || '17300';
    const isCommonAll = requestedCode === 'COMMON_ALL';
    const targetCertCodes = isCommonAll ? ['90006', '90007', '90008', '90009', '90011'] : [requestedCode];

    const matchingCerts = await prisma.certification.findMany({
      where: { code: { in: targetCertCodes } },
      include: { subjects: true },
    });
    const certification =
      matchingCerts.find((c) => c.code === requestedCode) ||
      matchingCerts.find((c) => c.code === '90011') ||
      matchingCerts[0];
    if (!certification) {
      throw new NotFoundError(`找不到證照／科目代碼 ${requestedCode}`);
    }

    const seed = generateExamRandomSeed();
    let chosenQuestions: any[] = [];

    if (input.questionIds && input.questionIds.length > 0) {
      const uniqueIds = Array.from(new Set(input.questionIds));
      const fetched = await prisma.question.findMany({
        where: { id: { in: uniqueIds }, status: 'ACTIVE' },
        include: { subject: true, options: { orderBy: { displayOrder: 'asc' } } },
      });
      if (fetched.length !== uniqueIds.length) {
        throw new BadRequestError(`部分勾選題目不存在或已停用（期望 ${uniqueIds.length} 題，僅找到 ${fetched.length} 題）`);
      }
      const qMap = new Map(fetched.map((q) => [q.id, q]));
      chosenQuestions = uniqueIds.map((id) => qMap.get(id)!);
    } else {
      // Auto-draw from non-excluded active questions
      const excluded = await prisma.teacherQuestionCuration.findMany({
        where: { teacherId: actor.id, isExcluded: true },
        select: { questionId: true },
      });
      const excludedSet = new Set(excluded.map((e) => e.questionId));

      const poolRaw = await prisma.question.findMany({
        where: {
          status: 'ACTIVE',
          subject: { certificationId: { in: matchingCerts.map((c) => c.id) } },
          ...(input.chapters && input.chapters.length > 0 ? { chapter: { in: input.chapters } } : {}),
        },
        include: { subject: true, options: { orderBy: { displayOrder: 'asc' } } },
        orderBy: [{ subject: { displayOrder: 'asc' } }, { officialNumber: 'asc' }],
      });

      const pool = poolRaw.filter((q) => !excludedSet.has(q.id));
      if (pool.length < input.totalQuestions) {
        throw new BadRequestError(
          `可用未排除題數不足：需抽 ${input.totalQuestions} 題，但符合條件且未排除之題目僅 ${pool.length} 題（絕不以重複題目充數）。`,
          'INSUFFICIENT_QUESTION_POOL',
        );
      }

      const selectedSet = new Set<string>();
      const picked: any[] = [];

      // Validate and draw by sectionRatio if provided
      if (input.sectionRatio && Object.values(input.sectionRatio).some((v) => v > 0)) {
        const sumSec = Object.values(input.sectionRatio).reduce((a, b) => a + b, 0);
        if (sumSec !== input.totalQuestions) {
          throw new BadRequestError(`各單元／工作項目配題總數 (${sumSec}) 必須等於試卷總題數 (${input.totalQuestions})`);
        }
        for (const [sec, quota] of Object.entries(input.sectionRatio)) {
          if (quota <= 0) continue;
          const subPool = seededShuffle(
            pool.filter(
              (q) =>
                !selectedSet.has(q.id) &&
                (q.subject.code.endsWith(`-${sec}`) || q.subject.code === sec || q.subject.code.startsWith(`${sec}-`)),
            ),
            seed,
            `sec:${sec}`,
          );
          if (subPool.length < quota) {
            throw new BadRequestError(
              `工作項目「${sec}」題數不足（需要 ${quota} 題，僅剩 ${subPool.length} 題）`,
              'INSUFFICIENT_SECTION_QUOTA',
            );
          }
          for (const q of subPool.slice(0, quota)) {
            selectedSet.add(q.id);
            picked.push(q);
          }
        }
      } else if (input.typeRatio && Object.values(input.typeRatio).some((v) => v > 0)) {
        const sumType = Object.values(input.typeRatio).reduce((a, b) => a + b, 0);
        if (sumType !== input.totalQuestions) {
          throw new BadRequestError(`各題型配題總數 (${sumType}) 必須等於試卷總題數 (${input.totalQuestions})`);
        }
        for (const [qType, quota] of Object.entries(input.typeRatio)) {
          if (quota <= 0) continue;
          const typePool = seededShuffle(
            pool.filter((q) => !selectedSet.has(q.id) && q.questionType === qType),
            seed,
            `type:${qType}`,
          );
          if (typePool.length < quota) {
            throw new BadRequestError(
              `題型「${qType}」題數不足（需要 ${quota} 題，目前題庫僅 ${typePool.length} 題）`,
              'INSUFFICIENT_TYPE_QUOTA',
            );
          }
          for (const q of typePool.slice(0, quota)) {
            selectedSet.add(q.id);
            picked.push(q);
          }
        }
      } else {
        picked.push(...seededShuffle(pool, seed, 'draw').slice(0, input.totalQuestions));
      }

      chosenQuestions = picked;
    }

    // Apply initial Question Sort Order (separate from Option Order!)
    chosenQuestions = this.applyQuestionSort(chosenQuestions, input.questionOrderMode, seed);

    const orderedIds = chosenQuestions.map((q) => q.id);
    const optionOrderMapIds: Record<string, string[]> = {};
    for (const q of chosenQuestions) {
      const built = buildRandomizedQuestionOptions(
        q.id,
        q.options || [],
        seed,
        input.optionOrderMode === 'RANDOM' || input.randomizeOptions ? 'RANDOM' : 'ORIGINAL_ORDER',
      );
      optionOrderMapIds[q.id] = built.serverEntries.map((e) => e.optionId);
    }

    const versionType = input.randomizeQuestions
      ? 'RANDOM_QUESTION_ORDER'
      : input.randomizeOptions
        ? 'RANDOM_OPTION_ORDER'
        : 'FIXED_ORDER';

    const created = await prisma.$transaction(async (tx) => {
      const paper = await tx.examPaper.create({
        data: {
          title: input.title,
          description: input.description || null,
          certificationId: certification.id,
          creatorId: actor.id,
          paperMode: 'TEACHER_CUSTOM',
          drawStrategy: input.questionIds?.length ? 'MANUAL' : input.drawStrategy,
          questionOrderMode: input.questionOrderMode,
          optionOrderMode: input.optionOrderMode,
          sectionRatioJson: (input.sectionRatio || null) as Prisma.InputJsonValue,
          typeRatioJson: (input.typeRatio || null) as Prisma.InputJsonValue,
          pointsPerQuestion: input.pointsPerQuestion,
          timeLimitMinutes: input.timeLimitMinutes,
          totalQuestions: chosenQuestions.length,
          passingScore: Math.round(input.passingScore),
          randomizeDraw: input.randomizeDraw,
          randomizeQuestions: input.randomizeQuestions,
          randomizeOptions: input.randomizeOptions,
          showCorrectAnswer: input.showCorrectAnswer,
          showExplanation: input.showExplanation,
          allowRetry: input.allowRetry,
          availableFrom: input.availableFrom ? new Date(input.availableFrom) : null,
          availableUntil: input.availableUntil ? new Date(input.availableUntil) : null,
          version: input.versionLabel || 'v1.0',
          status: 'ACTIVE',
        },
      });

      await tx.examPaperItem.createMany({
        data: chosenQuestions.map((q, idx) => ({
          examPaperId: paper.id,
          questionId: q.id,
          displayOrder: idx + 1,
          points: input.pointsPerQuestion,
        })),
      });

      const v1 = await tx.examPaperVersion.create({
        data: {
          examPaperId: paper.id,
          versionNumber: 1,
          versionLabel: input.versionLabel || 'v1.0 基準版',
          versionType,
          randomSeed: seed,
          questionOrderJson: orderedIds,
          optionOrderMapJson: optionOrderMapIds,
          configSnapshotJson: {
            totalQuestions: chosenQuestions.length,
            pointsPerQuestion: input.pointsPerQuestion,
            passingScore: input.passingScore,
            timeLimitMinutes: input.timeLimitMinutes,
            questionOrderMode: input.questionOrderMode,
            optionOrderMode: input.optionOrderMode,
          },
          createdById: actor.id,
        },
      });

      return { paper, v1 };
    });

    await logAuditEvent({
      userId: actor.id,
      action: 'TEACHER_EXAM_PAPER_CREATED',
      details: {
        examPaperId: created.paper.id,
        title: created.paper.title,
        totalQuestions: created.paper.totalQuestions,
        versionId: created.v1.id,
      },
      ipAddress,
      userAgent,
    });

    return this.getExamPaperDetail(actor, created.paper.id);
  }

  private applyQuestionSort(questions: any[], mode: string, seed: string): any[] {
    const copy = [...questions];
    if (mode === 'NUMBER_ASC') {
      copy.sort((a, b) => (a.officialNumber ?? 99999) - (b.officialNumber ?? 99999));
    } else if (mode === 'NUMBER_DESC') {
      copy.sort((a, b) => (b.officialNumber ?? 0) - (a.officialNumber ?? 0));
    } else if (mode === 'RANDOM') {
      return seededShuffle(copy, seed, 'questions');
    } else if (mode === 'OFFICIAL_ORDER') {
      copy.sort((a, b) => {
        const sA = a.subject?.code || '';
        const sB = b.subject?.code || '';
        if (sA !== sB) return sA.localeCompare(sB);
        return (a.officialNumber ?? 99999) - (b.officialNumber ?? 99999);
      });
    }
    return copy;
  }

  /**
   * 5. Detailed Exam Paper Preview + Type/Section Distributions + Answer Verification + Versions
   */
  async getExamPaperDetail(actor: OwnershipActor, paperId: string) {
    const paper = await prisma.examPaper.findUnique({
      where: { id: paperId },
      include: {
        certification: { select: { id: true, code: true, name: true } },
        items: {
          orderBy: { displayOrder: 'asc' },
          include: {
            question: {
              include: {
                subject: { select: { code: true, title: true } },
                options: { orderBy: { displayOrder: 'asc' } },
              },
            },
          },
        },
        versions: {
          orderBy: { versionNumber: 'desc' },
          include: {
            targetClass: { select: { id: true, name: true, joinCode: true } },
          },
        },
        assignments: {
          include: {
            class: { select: { id: true, name: true, joinCode: true } },
            examPaperVersion: { select: { id: true, versionNumber: true, versionLabel: true } },
          },
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!paper) {
      throw new NotFoundError('找不到指定的教師試卷');
    }

    assertPaperOwnership(actor, paper, { allowOfficialRead: true });

    const typeDistribution: Record<string, number> = {
      SINGLE_CHOICE: 0,
      MULTIPLE_CHOICE: 0,
      TRUE_FALSE: 0,
    };
    const sectionDistribution: Record<string, { code: string; title: string; count: number }> = {};

    const previewItems = paper.items.map((it) => {
      const q = it.question;
      typeDistribution[q.questionType] = (typeDistribution[q.questionType] || 0) + 1;
      const secCode = q.subject.code.split('-')[1] || q.subject.code;
      if (!sectionDistribution[secCode]) {
        sectionDistribution[secCode] = { code: secCode, title: q.subject.title, count: 0 };
      }
      sectionDistribution[secCode].count++;

      return {
        itemId: it.id,
        displayOrder: it.displayOrder,
        points: it.points ?? paper.pointsPerQuestion,
        questionId: q.id,
        officialNumber: q.officialNumber,
        questionType: q.questionType,
        difficulty: q.difficulty,
        subjectCode: q.subject.code,
        subjectTitle: q.subject.title,
        chapter: q.chapter || q.subject.title,
        categoryTag: q.categoryTag || null,
        questionText: q.questionText,
        correctAnswer: q.correctAnswer,
        explanationText: q.explanation,
        explanationStatus: q.explanationStatus,
        options: q.options.map((o) => ({
          optionId: o.id,
          key: o.key,
          text: o.text,
          isCorrect: q.correctAnswer.split(',').includes(o.key),
        })),
      };
    });

    return {
      paper: {
        id: paper.id,
        title: sanitizePaperTitle(paper.title, paper.paperMode),
        description: paper.description,
        paperMode: paper.paperMode,
        drawStrategy: paper.drawStrategy,
        questionOrderMode: paper.questionOrderMode,
        optionOrderMode: paper.optionOrderMode,
        totalQuestions: previewItems.length || paper.totalQuestions,
        pointsPerQuestion: paper.pointsPerQuestion,
        passingScore: paper.passingScore,
        timeLimitMinutes: paper.timeLimitMinutes,
        randomizeDraw: paper.randomizeDraw,
        randomizeQuestions: paper.randomizeQuestions,
        randomizeOptions: paper.randomizeOptions,
        showCorrectAnswer: paper.showCorrectAnswer,
        showExplanation: paper.showExplanation,
        allowRetry: paper.allowRetry,
        availableFrom: paper.availableFrom?.toISOString() || null,
        availableUntil: paper.availableUntil?.toISOString() || null,
        version: paper.version,
        status: paper.status,
        certification: paper.certification,
      },
      summary: {
        totalItems: previewItems.length,
        maxTotalScore: Number(previewItems.reduce((acc, it) => acc + it.points, 0).toFixed(2)),
        typeDistribution,
        sectionDistribution: Object.values(sectionDistribution),
      },
      items: previewItems,
      versions: paper.versions.map((v) => ({
        id: v.id,
        versionNumber: v.versionNumber,
        versionLabel: v.versionLabel,
        versionType: v.versionType,
        randomSeed: v.randomSeed,
        targetClass: v.targetClass,
        questionCount: Array.isArray(v.questionOrderJson) ? v.questionOrderJson.length : 0,
        createdAt: v.createdAt.toISOString(),
      })),
      assignments: paper.assignments.map((a) => ({
        id: a.id,
        title: a.title,
        class: a.class,
        version: a.examPaperVersion,
        deadline: a.deadline.toISOString(),
        passingScore: a.passingScore,
      })),
    };
  }

  /**
   * 6. Update Teacher Exam Paper & Optionally Reorder Questions
   */
  async updateExamPaper(
    actor: OwnershipActor,
    paperId: string,
    input: UpdateTeacherExamPaperInput,
    ipAddress?: string,
    userAgent?: string,
  ) {
    const paper = await prisma.examPaper.findUnique({ where: { id: paperId } });
    if (!paper) throw new NotFoundError('找不到指定的試卷');
    assertPaperOwnership(actor, paper);

    await prisma.$transaction(async (tx) => {
      if (input.questionIds && input.questionIds.length > 0) {
        const uniqueIds = Array.from(new Set(input.questionIds));
        await tx.examPaperItem.deleteMany({ where: { examPaperId: paperId } });
        await tx.examPaperItem.createMany({
          data: uniqueIds.map((qId, idx) => ({
            examPaperId: paperId,
            questionId: qId,
            displayOrder: idx + 1,
            points: input.pointsPerQuestion ?? paper.pointsPerQuestion,
          })),
        });
      }

      await tx.examPaper.update({
        where: { id: paperId },
        data: {
          ...(input.title !== undefined ? { title: input.title } : {}),
          ...(input.description !== undefined ? { description: input.description } : {}),
          ...(input.timeLimitMinutes !== undefined ? { timeLimitMinutes: input.timeLimitMinutes } : {}),
          ...(input.passingScore !== undefined ? { passingScore: Math.round(input.passingScore) } : {}),
          ...(input.pointsPerQuestion !== undefined ? { pointsPerQuestion: input.pointsPerQuestion } : {}),
          ...(input.questionOrderMode !== undefined ? { questionOrderMode: input.questionOrderMode } : {}),
          ...(input.optionOrderMode !== undefined ? { optionOrderMode: input.optionOrderMode } : {}),
          ...(input.randomizeDraw !== undefined ? { randomizeDraw: input.randomizeDraw } : {}),
          ...(input.randomizeQuestions !== undefined ? { randomizeQuestions: input.randomizeQuestions } : {}),
          ...(input.randomizeOptions !== undefined ? { randomizeOptions: input.randomizeOptions } : {}),
          ...(input.showCorrectAnswer !== undefined ? { showCorrectAnswer: input.showCorrectAnswer } : {}),
          ...(input.showExplanation !== undefined ? { showExplanation: input.showExplanation } : {}),
          ...(input.allowRetry !== undefined ? { allowRetry: input.allowRetry } : {}),
          ...(input.availableFrom !== undefined ? { availableFrom: input.availableFrom ? new Date(input.availableFrom) : null } : {}),
          ...(input.availableUntil !== undefined ? { availableUntil: input.availableUntil ? new Date(input.availableUntil) : null } : {}),
          ...(input.questionIds ? { totalQuestions: input.questionIds.length } : {}),
          ...(input.status !== undefined ? { status: input.status } : {}),
        },
      });
    });

    await logAuditEvent({
      userId: actor.id,
      action: 'TEACHER_EXAM_PAPER_UPDATED',
      details: { examPaperId: paperId },
      ipAddress,
      userAgent,
    });

    return this.getExamPaperDetail(actor, paperId);
  }

  /**
   * 7. Clone Exam Paper
   */
  async cloneExamPaper(
    actor: OwnershipActor,
    paperId: string,
    ipAddress?: string,
    userAgent?: string,
  ) {
    const src = await prisma.examPaper.findUnique({
      where: { id: paperId },
      include: { items: { orderBy: { displayOrder: 'asc' } } },
    });
    if (!src) throw new NotFoundError('找不到要複製的試卷');
    assertPaperOwnership(actor, src, { allowOfficialRead: true });

    const seed = generateExamRandomSeed();
    const cloned = await prisma.$transaction(async (tx) => {
      const paper = await tx.examPaper.create({
        data: {
          title: `${src.title} (複製)`,
          description: src.description,
          certificationId: src.certificationId,
          creatorId: actor.id,
          paperMode: 'TEACHER_CUSTOM',
          drawStrategy: src.drawStrategy,
          questionOrderMode: src.questionOrderMode,
          optionOrderMode: src.optionOrderMode,
          sectionRatioJson: (src.sectionRatioJson || null) as Prisma.InputJsonValue,
          typeRatioJson: (src.typeRatioJson || null) as Prisma.InputJsonValue,
          pointsPerQuestion: src.pointsPerQuestion,
          timeLimitMinutes: src.timeLimitMinutes,
          totalQuestions: src.items.length || src.totalQuestions,
          passingScore: src.passingScore,
          randomizeDraw: src.randomizeDraw,
          randomizeQuestions: src.randomizeQuestions,
          randomizeOptions: src.randomizeOptions,
          showCorrectAnswer: src.showCorrectAnswer,
          showExplanation: src.showExplanation,
          allowRetry: src.allowRetry,
          version: 'v1.0',
          status: 'ACTIVE',
        },
      });

      if (src.items.length > 0) {
        await tx.examPaperItem.createMany({
          data: src.items.map((it) => ({
            examPaperId: paper.id,
            questionId: it.questionId,
            displayOrder: it.displayOrder,
            points: it.points,
            customNote: it.customNote,
          })),
        });
      }

      await tx.examPaperVersion.create({
        data: {
          examPaperId: paper.id,
          versionNumber: 1,
          versionLabel: 'v1.0 (複製基準)',
          versionType: 'FIXED_ORDER',
          randomSeed: seed,
          questionOrderJson: src.items.map((it) => it.questionId),
          optionOrderMapJson: {},
          configSnapshotJson: { clonedFromPaperId: src.id },
          createdById: actor.id,
        },
      });

      return paper;
    });

    await logAuditEvent({
      userId: actor.id,
      action: 'TEACHER_EXAM_PAPER_CLONED',
      details: { sourcePaperId: src.id, clonedPaperId: cloned.id },
      ipAddress,
      userAgent,
    });

    return this.getExamPaperDetail(actor, cloned.id);
  }

  /**
   * 8. Generate Traceable Immutable Paper Version (FIXED_ORDER / RANDOM_QUESTION_ORDER / RANDOM_OPTION_ORDER / CLASS_SCOPED)
   */
  async createPaperVersion(
    actor: OwnershipActor,
    paperId: string,
    input: CreatePaperVersionInput,
    ipAddress?: string,
    userAgent?: string,
  ) {
    const paper = await prisma.examPaper.findUnique({
      where: { id: paperId },
      include: {
        items: {
          orderBy: { displayOrder: 'asc' },
          include: {
            question: { include: { options: { orderBy: { displayOrder: 'asc' } } } },
          },
        },
        versions: { orderBy: { versionNumber: 'desc' }, take: 1 },
      },
    });
    if (!paper) throw new NotFoundError('找不到指定的教師試卷');
    assertPaperOwnership(actor, paper);

    if (paper.items.length === 0) {
      throw new BadRequestError('此試卷目前尚無題目，無法建立試卷版本');
    }

    if (input.targetClassId) {
      const cls = await prisma.class.findUnique({ where: { id: input.targetClassId } });
      if (!cls) throw new NotFoundError('找不到指定的目標班級');
      if (cls.creatorId !== actor.id && !hasAdminOverrideRole(actor.roles)) {
        throw new ForbiddenError('權限不足：不可為他人的班級建立專用試卷版本');
      }
    }

    const seed = generateExamRandomSeed();
    const nextVersionNumber = (paper.versions[0]?.versionNumber || 0) + 1;

    let arrangedQuestions = paper.items.map((it) => it.question);
    if (input.versionType === 'RANDOM_QUESTION_ORDER' || (input.versionType === 'CLASS_SCOPED' && paper.randomizeQuestions)) {
      arrangedQuestions = seededShuffle(arrangedQuestions, seed, `version:${nextVersionNumber}:q`);
    }

    const optionOrderMode =
      input.versionType === 'FIXED_ORDER'
        ? 'ORIGINAL_ORDER'
        : input.versionType === 'RANDOM_OPTION_ORDER' || paper.randomizeOptions
          ? 'RANDOM'
          : 'ORIGINAL_ORDER';

    const optionOrderMapIds: Record<string, string[]> = {};
    for (const q of arrangedQuestions) {
      const built = buildRandomizedQuestionOptions(q.id, q.options || [], seed, optionOrderMode);
      optionOrderMapIds[q.id] = built.serverEntries.map((e) => e.optionId);
    }

    const createdVersion = await prisma.examPaperVersion.create({
      data: {
        examPaperId: paper.id,
        versionNumber: nextVersionNumber,
        versionLabel: input.versionLabel,
        versionType: input.versionType,
        randomSeed: seed,
        questionOrderJson: arrangedQuestions.map((q) => q.id),
        optionOrderMapJson: optionOrderMapIds,
        configSnapshotJson: {
          versionType: input.versionType,
          optionOrderMode,
          questionCount: arrangedQuestions.length,
          passingScore: paper.passingScore,
          timeLimitMinutes: paper.timeLimitMinutes,
        },
        targetClassId: input.targetClassId || null,
        createdById: actor.id,
      },
      include: {
        targetClass: { select: { id: true, name: true, joinCode: true } },
      },
    });

    await logAuditEvent({
      userId: actor.id,
      action: 'TEACHER_EXAM_PAPER_VERSION_CREATED',
      details: {
        examPaperId: paper.id,
        versionId: createdVersion.id,
        versionNumber: nextVersionNumber,
        versionType: input.versionType,
        targetClassId: input.targetClassId || null,
      },
      ipAddress,
      userAgent,
    });

    return {
      id: createdVersion.id,
      versionNumber: createdVersion.versionNumber,
      versionLabel: createdVersion.versionLabel,
      versionType: createdVersion.versionType,
      randomSeed: createdVersion.randomSeed,
      targetClass: createdVersion.targetClass,
      questionCount: arrangedQuestions.length,
      createdAt: createdVersion.createdAt.toISOString(),
    };
  }

  /**
   * 9. Dispatch Exam Paper / Version to Owned Classrooms
   */
  async dispatchPaperToClasses(
    actor: OwnershipActor,
    paperId: string,
    input: DispatchPaperToClassesInput,
    ipAddress?: string,
    userAgent?: string,
  ) {
    const paper = await prisma.examPaper.findUnique({ where: { id: paperId } });
    if (!paper) throw new NotFoundError('找不到指定的教師試卷');
    assertPaperOwnership(actor, paper, { allowOfficialRead: true });

    if (input.versionId) {
      const ver = await prisma.examPaperVersion.findUnique({ where: { id: input.versionId } });
      if (!ver || ver.examPaperId !== paper.id) {
        throw new BadRequestError('指定的試卷版本不屬於此試卷');
      }
    }

    const classes = await prisma.class.findMany({
      where: { id: { in: input.classIds } },
    });
    if (classes.length !== input.classIds.length) {
      throw new NotFoundError('部分指定班級不存在');
    }

    const isAdmin = hasAdminOverrideRole(actor.roles);
    for (const cls of classes) {
      if (cls.creatorId !== actor.id && !isAdmin) {
        throw new ForbiddenError(`權限不足：您無權發派測驗至非本人管理之班級（${cls.name}）`);
      }
    }

    const deadlineDate = new Date(input.deadline);
    const createdAssignments = await prisma.$transaction(async (tx) => {
      const rows = [];
      for (const cls of classes) {
        const assignment = await tx.classAssignment.create({
          data: {
            classId: cls.id,
            title: input.title || `${paper.title} 班級測驗`,
            type: 'MOCK_EXAM',
            examPaperId: paper.id,
            examPaperVersionId: input.versionId || null,
            deadline: deadlineDate,
            passingScore: input.passingScore ?? paper.passingScore,
          },
          include: {
            class: { select: { id: true, name: true, joinCode: true } },
            examPaperVersion: { select: { id: true, versionLabel: true, versionNumber: true } },
          },
        });
        rows.push(assignment);
      }
      return rows;
    });

    await logAuditEvent({
      userId: actor.id,
      action: 'TEACHER_EXAM_PAPER_DISPATCHED',
      details: {
        examPaperId: paper.id,
        versionId: input.versionId || null,
        classIds: input.classIds,
        assignmentCount: createdAssignments.length,
      },
      ipAddress,
      userAgent,
    });

    return createdAssignments;
  }

  /**
   * 10. Per-Paper & Per-Version Student Results Analytics
   */
  async getPaperAnalytics(actor: OwnershipActor, paperId: string) {
    const paper = await prisma.examPaper.findUnique({
      where: { id: paperId },
      include: {
        versions: { orderBy: { versionNumber: 'desc' } },
      },
    });
    if (!paper) throw new NotFoundError('找不到指定的試卷');
    assertPaperOwnership(actor, paper);

    const attempts = await prisma.examAttempt.findMany({
      where: {
        examPaperId: paperId,
        status: 'SUBMITTED',
      },
      include: {
        user: { select: { id: true, displayName: true, email: true } },
        paperVersion: { select: { id: true, versionLabel: true, versionType: true } },
        assignment: { select: { id: true, title: true, class: { select: { id: true, name: true } } } },
        answerSnapshots: {
          select: {
            questionId: true,
            questionOrder: true,
            questionTextSnapshot: true,
            isCorrect: true,
          },
        },
      },
      orderBy: { submittedAt: 'desc' },
      take: 200,
    });

    const scores = attempts.map((a) => a.score || 0);
    const passedCount = attempts.filter((a) => a.isPassed).length;
    const avgScore = scores.length > 0 ? Number((scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(2)) : 0;

    const questionMissMap = new Map<
      string,
      { questionId: string; questionText: string; totalAttempts: number; wrongCount: number }
    >();

    for (const att of attempts) {
      for (const snap of att.answerSnapshots) {
        if (!snap.questionId) continue;
        const curr = questionMissMap.get(snap.questionId) || {
          questionId: snap.questionId,
          questionText: snap.questionTextSnapshot,
          totalAttempts: 0,
          wrongCount: 0,
        };
        curr.totalAttempts++;
        if (!snap.isCorrect) curr.wrongCount++;
        questionMissMap.set(snap.questionId, curr);
      }
    }

    const questionErrorRates = Array.from(questionMissMap.values())
      .map((item) => ({
        ...item,
        errorRatePct: item.totalAttempts > 0 ? Math.round((item.wrongCount / item.totalAttempts) * 100) : 0,
      }))
      .sort((a, b) => b.errorRatePct - a.errorRatePct)
      .slice(0, 20);

    return {
      paperId: paper.id,
      paperTitle: paper.title,
      submittedCount: attempts.length,
      passedCount,
      passRatePct: attempts.length > 0 ? Math.round((passedCount / attempts.length) * 100) : 0,
      averageScore: avgScore,
      highestScore: scores.length > 0 ? Math.max(...scores) : 0,
      lowestScore: scores.length > 0 ? Math.min(...scores) : 0,
      questionErrorRates,
      attempts: attempts.map((a) => ({
        attemptId: a.id,
        studentName: a.user.displayName,
        studentEmail: a.user.email,
        score: a.score,
        isPassed: a.isPassed,
        correctCount: a.correctCount,
        wrongCount: a.wrongCount,
        durationSeconds: a.durationSeconds,
        versionLabel: a.paperVersion?.versionLabel || paper.version,
        versionType: a.paperVersion?.versionType || null,
        className: a.assignment?.class?.name || null,
        submittedAt: a.submittedAt?.toISOString() || null,
      })),
    };
  }

  /**
   * Export Exam Paper as DOCX or PDF (Student Edition vs Teacher Answer Edition)
   */
  async exportExamPaper(
    actor: OwnershipActor,
    paperId: string,
    format: 'docx' | 'pdf',
    edition: 'student' | 'teacher',
    options: { includeOfficialNumber?: boolean } = {},
  ) {
    const detail = await this.getExamPaperDetail(actor, paperId);
    const paperTitle = sanitizePaperTitle(detail.paper.title, detail.paper.paperMode);
    const today = new Date().toISOString().slice(0, 10);

    const teacherUser = await prisma.user
      .findUnique({ where: { id: actor.id }, select: { displayName: true } })
      .catch(() => null);
    const payload = {
      title: paperTitle,
      subjectLabel: detail.paper.certification?.name || '通用題庫評量',
      description: detail.paper.description,
      timeLimitMinutes: detail.paper.timeLimitMinutes,
      maxTotalScore: detail.summary.maxTotalScore,
      passingScore: detail.paper.passingScore,
      teacherName: teacherUser?.displayName || '智慧題庫平台教師',
      createdDateText: today,
      edition,
      includeOfficialNumber: options.includeOfficialNumber === true,
      hideMetadataHeader: true,
      includeStudentInfoFields: true,
      items: await (async () => {
        if (detail.items.length > 0) {
          return detail.items.map((it: any) => ({
            displayOrder: it.displayOrder,
            officialNumber: it.officialNumber,
            points: it.points,
            questionType: it.questionType,
            questionText: it.questionText,
            options: it.options.map((o: any) => ({
              key: o.key,
              text: o.text,
              isCorrect: edition === 'teacher' ? o.isCorrect : undefined,
            })),
            correctAnswer: edition === 'teacher' ? it.correctAnswer : undefined,
            explanation: edition === 'teacher' ? it.explanationText : undefined,
          }));
        }
        const fallbackQs = await prisma.question.findMany({
          where: {
            status: 'ACTIVE',
            subject: { certificationId: detail.paper.certification.id },
          },
          include: { options: { orderBy: { displayOrder: 'asc' } } },
          orderBy: { officialNumber: 'asc' },
          take: detail.paper.totalQuestions || 80,
        });
        return fallbackQs.map((q, idx) => ({
          displayOrder: idx + 1,
          officialNumber: q.officialNumber,
          points: detail.paper.pointsPerQuestion || 1.25,
          questionType: q.questionType,
          questionText: q.questionText,
          options: q.options.map((o) => ({
            key: o.key,
            text: o.text,
            isCorrect: edition === 'teacher' ? q.correctAnswer.split(',').includes(o.key) : undefined,
          })),
          correctAnswer: edition === 'teacher' ? q.correctAnswer : undefined,
          explanation: edition === 'teacher' ? q.explanation : undefined,
        }));
      })(),
    };

    const suffix = edition === 'teacher' ? '教師解答版' : '學生作答卷';
    const baseName = `${paperTitle}_${suffix}_${today}`.replace(/[\\/:*?"<>|]/g, '_');

    if (format === 'docx') {
      return {
        buffer: buildExamDocxBuffer(payload),
        mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        fileName: `${baseName}.docx`,
      };
    }

    return {
      buffer: await buildExamPdfBuffer(payload),
      mimeType: 'application/pdf',
      fileName: `${baseName}.pdf`,
    };
  }

  /**
   * Export Paper Analytics / Student Grades as XLSX, CSV, or PDF
   */
  async exportPaperAnalytics(
    actor: OwnershipActor,
    paperId: string,
    format: 'xlsx' | 'csv' | 'pdf'
  ) {
    const analytics = await this.getPaperAnalytics(actor, paperId);
    const paperTitle = sanitizePaperTitle(analytics.paperTitle);
    const today = new Date().toISOString().slice(0, 10);

    const table = {
      title: `${paperTitle} — 學生成績分析報表`,
      subtitle: `已繳卷 ${analytics.submittedCount} 人次 · 平均 ${analytics.averageScore} 分 · 及格率 ${analytics.passRatePct}% · 匯出日期 ${today}`,
      sheetName: '學生成績報表',
      headers: ['學生姓名', '所屬班級', '作答版本', '得分', '答對題數', '答錯題數', '作答秒數', '及格狀態', '交卷時間'],
      rows: analytics.attempts.map((a) => [
        a.studentName,
        a.className || '個人自測',
        a.versionLabel || '-',
        a.score ?? 0,
        a.correctCount ?? 0,
        a.wrongCount ?? 0,
        a.durationSeconds ?? 0,
        a.isPassed ? '及格' : '待加強',
        a.submittedAt || '-',
      ]),
    };

    const baseName = `${paperTitle}_成績報表_${today}`.replace(/[\\/:*?"<>|]/g, '_');
    if (format === 'xlsx') {
      return {
        buffer: buildTableXlsxBuffer(table),
        mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        fileName: `${baseName}.xlsx`,
      };
    }
    if (format === 'pdf') {
      return {
        buffer: await buildTablePdfBuffer(table),
        mimeType: 'application/pdf',
        fileName: `${baseName}.pdf`,
      };
    }
    return {
      buffer: buildTableCsvBuffer(table),
      mimeType: 'text/csv; charset=utf-8',
      fileName: `${baseName}.csv`,
    };
  }

  /**
   * Export Filtered Question Bank List as XLSX, CSV, or PDF
   */
  async exportQuestionBank(
    actor: OwnershipActor,
    query: TeacherQuestionBankQuery,
    format: 'xlsx' | 'csv' | 'pdf'
  ) {
    const res = await this.getQuestionBank(actor, { ...query, page: 1, limit: 650 });
    const today = new Date().toISOString().slice(0, 10);
    const codeLabel =
      query.certificationCode === 'COMMON_ALL'
        ? '共同科目 90006–90011'
        : query.certificationCode || '17300';
    const table = {
      title: `${codeLabel} 題庫清單匯出`,
      subtitle: `共 ${res.items.length} 題 · 匯出日期 ${today}`,
      sheetName: '題庫清單',
      headers: ['官方題號', '單元代碼', '題型', '難度', '題幹內容', '標準答案', '解析狀態'],
      rows: res.items.map((q: any) => [
        q.officialNumber ?? '-',
        q.subjectCode || '-',
        q.questionType,
        q.difficulty,
        q.questionText,
        q.correctAnswer,
        q.explanationStatus,
      ]),
    };

    const baseName = `題庫清單_${codeLabel}_${today}`.replace(/[\\/:*?"<>|]/g, '_');
    if (format === 'xlsx') {
      return {
        buffer: buildTableXlsxBuffer(table),
        mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        fileName: `${baseName}.xlsx`,
      };
    }
    if (format === 'pdf') {
      return {
        buffer: await buildTablePdfBuffer(table),
        mimeType: 'application/pdf',
        fileName: `${baseName}.pdf`,
      };
    }
    return {
      buffer: buildTableCsvBuffer(table),
      mimeType: 'text/csv; charset=utf-8',
      fileName: `${baseName}.csv`,
    };
  }
}

export const teacherExamService = new TeacherExamService();
