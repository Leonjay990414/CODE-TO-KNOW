import { prisma } from '../../config/database.js';
import { OwnershipActor } from '../../utils/ownership.js';
import {
  ExamHistoryQueryInput,
  ExamGrowthAnalyticsQueryInput,
  ExamHistoryResponseDto,
  ExamHistoryRecordDto,
  ExamGrowthAnalyticsDto,
  SectionExamStats,
  ExamTimelinePoint,
  SectionDynamicSummary,
  EvolutionState,
} from './examHistory.schema.js';
import { safeParseSuggestedAction } from './weaknessDiagnosis.schema.js';

export const OFFICIAL_WORK_ITEMS: Record<string, string> = {
  '01': '作業準備',
  '02': '應用軟體安裝及使用',
  '03': '系統軟體安裝及使用',
  '04': '資訊及網路安全',
};

export class ExamHistoryService {
  /**
   * Retrieves paginated mock exam history for the authenticated student.
   * Calculates KPI summary and per-attempt 4-work-item section breakdown.
   * Strictly fail-closed to actor.id (Zero IDOR exposure).
   */
  async getExamHistory(actor: OwnershipActor, query: ExamHistoryQueryInput): Promise<ExamHistoryResponseDto> {
    const userId = actor.id;

    // 1. Compute overall KPI summary across all student attempts
    const [totalAttempts, submittedAttempts, passedAttempts, submittedRecords] = await Promise.all([
      prisma.examAttempt.count({
        where: { userId },
      }),
      prisma.examAttempt.count({
        where: { userId, status: 'SUBMITTED' },
      }),
      prisma.examAttempt.count({
        where: { userId, status: 'SUBMITTED', isPassed: true },
      }),
      prisma.examAttempt.findMany({
        where: { userId, status: 'SUBMITTED', score: { not: null } },
        select: { score: true, durationSeconds: true, submittedAt: true },
        orderBy: { submittedAt: 'desc' },
      }),
    ]);

    const validScores = submittedRecords
      .map((r) => r.score)
      .filter((s): s is number => typeof s === 'number' && !Number.isNaN(s));

    const validDurations = submittedRecords
      .map((r) => r.durationSeconds)
      .filter((d): d is number => typeof d === 'number' && !Number.isNaN(d));

    const bestScore = validScores.length > 0 ? Math.max(...validScores) : null;
    const latestScore = submittedRecords[0]?.score ?? null;
    const averageScore =
      validScores.length > 0 ? Number((validScores.reduce((a, b) => a + b, 0) / validScores.length).toFixed(2)) : 0;
    const averageDurationSeconds =
      validDurations.length > 0
        ? Math.round(validDurations.reduce((a, b) => a + b, 0) / validDurations.length)
        : 0;

    // 2. Build paginated query filter
    const where: any = { userId };
    if (query.status !== 'ALL') {
      where.status = query.status;
    }

    const totalRecords = await prisma.examAttempt.count({ where });
    const totalPages = Math.max(1, Math.ceil(totalRecords / query.pageSize));
    const skip = (query.page - 1) * query.pageSize;

    // Build sort clause with secondary tie-breaker on id for determinism
    const orderByClause: any[] = [{ [query.sortBy]: query.sortOrder }, { id: 'asc' }];

    const rawAttempts = await prisma.examAttempt.findMany({
      where,
      orderBy: orderByClause,
      skip,
      take: query.pageSize,
      include: {
        examPaper: {
          select: { title: true },
        },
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

    // 3. Transform attempts and calculate section breakdowns & score deltas
    const records: ExamHistoryRecordDto[] = await Promise.all(
      rawAttempts.map(async (attempt) => {
        const isSubmitted = attempt.status === 'SUBMITTED';

        // Calculate score delta if this attempt is submitted
        let scoreDelta: number | null = null;
        if (isSubmitted && attempt.submittedAt && attempt.score !== null) {
          const prevAttempt = await prisma.examAttempt.findFirst({
            where: {
              userId,
              status: 'SUBMITTED',
              submittedAt: { lt: attempt.submittedAt },
              score: { not: null },
            },
            orderBy: { submittedAt: 'desc' },
            select: { score: true },
          });

          if (prevAttempt && prevAttempt.score !== null) {
            scoreDelta = Number((attempt.score - prevAttempt.score).toFixed(2));
          }
        }

        // Aggregate 4 official work items from answer snapshots
        const sectionMap: Record<string, { total: number; correct: number; hasMissing: boolean }> = {
          '01': { total: 0, correct: 0, hasMissing: false },
          '02': { total: 0, correct: 0, hasMissing: false },
          '03': { total: 0, correct: 0, hasMissing: false },
          '04': { total: 0, correct: 0, hasMissing: false },
        };

        attempt.answerSnapshots.forEach((snap) => {
          if (!snap.question || !snap.question.subject) {
            // Missing question reference: mark flag but DO NOT count towards total or correct
            // (Data missing is not wrong answer)
            Object.keys(sectionMap).forEach((k) => {
              sectionMap[k].hasMissing = true;
            });
            return;
          }

          const secCode = snap.question.subject.code.split('-')[1];
          if (secCode && sectionMap[secCode]) {
            sectionMap[secCode].total++;
            if (snap.isCorrect) {
              sectionMap[secCode].correct++;
            }
          }
        });

        const sectionBreakdown: SectionExamStats[] = Object.keys(OFFICIAL_WORK_ITEMS).map((code) => {
          const stats = sectionMap[code];
          const accuracyRate = stats.total > 0 ? Number((stats.correct / stats.total).toFixed(3)) : 0;
          const scoreObtained = Number((stats.correct * 1.25).toFixed(2));

          return {
            sectionCode: code,
            sectionTitle: OFFICIAL_WORK_ITEMS[code],
            totalQuestions: stats.total,
            correctCount: stats.correct,
            scoreObtained,
            accuracyRate,
            ...(stats.hasMissing ? { hasMissingData: true } : {}),
          };
        });

        const correctCount = isSubmitted ? (attempt.correctCount ?? 0) : null;
        const wrongCount = isSubmitted ? (attempt.wrongCount ?? 0) : null;
        const unansweredCount =
          isSubmitted && attempt.correctCount !== null && attempt.wrongCount !== null
            ? Math.max(0, 80 - ((attempt.correctCount ?? 0) + (attempt.wrongCount ?? 0)))
            : null;

        return {
          attemptId: attempt.id,
          paperTitle: attempt.examPaper?.title || '全真模擬試卷',
          status: attempt.status as any,
          score: isSubmitted ? attempt.score : null,
          isPassed: isSubmitted ? attempt.isPassed : null,
          correctCount,
          wrongCount,
          unansweredCount,
          totalQuestions: 80,
          durationSeconds: isSubmitted ? attempt.durationSeconds : null,
          startedAt: attempt.startedAt.toISOString(),
          submittedAt: attempt.submittedAt?.toISOString() || null,
          scoreDelta,
          sectionBreakdown,
        };
      })
    );

    return {
      kpiSummary: {
        totalAttempts,
        submittedAttempts,
        passedAttempts,
        bestScore,
        latestScore,
        averageScore,
        averageDurationSeconds,
      },
      pagination: {
        currentPage: query.page,
        pageSize: query.pageSize,
        totalRecords,
        totalPages,
        hasNextPage: query.page < totalPages,
        hasPrevPage: query.page > 1,
      },
      records,
    };
  }

  /**
   * Retrieves longitudinal learning growth trends and section dynamics across completed mock exams.
   * Compares baseline accuracy with latest accuracy across official work items.
   */
  async getExamGrowthAnalytics(
    actor: OwnershipActor,
    query: ExamGrowthAnalyticsQueryInput
  ): Promise<ExamGrowthAnalyticsDto> {
    const userId = actor.id;

    // 1. Fetch completed attempts in ascending chronological order (oldest to newest)
    const attempts = await prisma.examAttempt.findMany({
      where: {
        userId,
        status: 'SUBMITTED',
        submittedAt: { not: null },
        score: { not: null },
      },
      orderBy: { submittedAt: 'asc' },
      take: query.limit,
      include: {
        answerSnapshots: {
          include: {
            question: {
              include: { subject: true },
            },
          },
        },
      },
    });

    const meta = {
      evolutionCriteria: 'ACCURACY_TREND_V1',
      weaknessAlgorithmVersion: 'V2.2',
      note: '目前弱點狀態引用最新診斷快照，非歷史弱點時間序列（遵循 Option A 零 Schema 變更規格）。',
    };

    // Edge Case A: 0 Completed attempts
    if (attempts.length === 0) {
      return {
        sampleCount: 0,
        hasSufficientData: false,
        evaluationMessage: '尚未完成任何全真模考，請先完成至少一次模考建立學習基線。',
        overallTrend: 'NO_DATA',
        scoreDeltaFromBaseline: 0,
        timeline: [],
        sectionDynamics: [],
        algorithmMeta: meta,
      };
    }

    // Helper: compute section accuracies for an attempt
    const computeSectionAccuracies = (attempt: (typeof attempts)[0]) => {
      const stats: Record<string, { total: number; correct: number }> = {
        '01': { total: 0, correct: 0 },
        '02': { total: 0, correct: 0 },
        '03': { total: 0, correct: 0 },
        '04': { total: 0, correct: 0 },
      };

      attempt.answerSnapshots.forEach((snap) => {
        if (!snap.question || !snap.question.subject) return;
        const code = snap.question.subject.code.split('-')[1];
        if (code && stats[code]) {
          stats[code].total++;
          if (snap.isCorrect) stats[code].correct++;
        }
      });

      const accuracies: Record<string, number> = {};
      const sampleSizes: Record<string, number> = {};
      Object.keys(stats).forEach((k) => {
        accuracies[k] = stats[k].total > 0 ? Number((stats[k].correct / stats[k].total).toFixed(3)) : 0;
        sampleSizes[k] = stats[k].total;
      });

      return { accuracies, sampleSizes };
    };

    // Build timeline points
    const timeline: ExamTimelinePoint[] = attempts.map((att, idx) => {
      const { accuracies } = computeSectionAccuracies(att);
      return {
        attemptOrder: idx + 1,
        attemptId: att.id,
        submittedAt: att.submittedAt!.toISOString(),
        totalScore: att.score!,
        isPassed: att.isPassed ?? false,
        sections: accuracies,
      };
    });

    // Fetch student's current weakness analysis for contextual status
    const currentWeaknessRecords = await prisma.studentWeaknessAnalysis.findMany({
      where: { userId },
      include: { subject: true },
    });

    const weaknessMap = new Map<string, { status: string; action: any }>();
    currentWeaknessRecords.forEach((rec) => {
      const code = rec.subject.code.split('-')[1];
      if (code) {
        let status = 'STEADY_PROGRESS';
        try {
          const tags = JSON.parse(rec.weaknessTags || '{}');
          if (tags.status) status = tags.status;
        } catch {
          // ignore parse errors
        }
        const action = safeParseSuggestedAction(rec.suggestedAction);
        weaknessMap.set(code, { status, action });
      }
    });

    // Edge Case B: Single completed attempt (Baseline only)
    if (attempts.length === 1) {
      const { accuracies, sampleSizes } = computeSectionAccuracies(attempts[0]);

      const sectionDynamics: SectionDynamicSummary[] = Object.keys(OFFICIAL_WORK_ITEMS).map((code) => {
        const acc = accuracies[code] || 0;
        const wk = weaknessMap.get(code);

        return {
          sectionCode: code,
          sectionTitle: OFFICIAL_WORK_ITEMS[code],
          baselineAccuracy: acc,
          latestAccuracy: acc,
          netChange: 0,
          evolutionState: 'INSUFFICIENT_DATA',
          stateLabelZh: '基準建立中',
          currentWeaknessStatus: wk?.status || 'NOT_EVALUATED',
          sampleSize: sampleSizes[code] || 0,
          suggestedAction: wk?.action || {
            actionType: 'TARGETED_PRACTICE',
            targetSubjectCode: `17300-${code}`,
            rationaleZh: `目前僅有 1 次模考資料（答對率 ${(acc * 100).toFixed(1)}%），建議再測一次累積比對樣本。`,
          },
        };
      });

      return {
        sampleCount: 1,
        hasSufficientData: false,
        evaluationMessage: '目前僅完成 1 次模考，尚在基準建立階段，請至少再完成 1 次模考以啟用成長趨勢分析。',
        overallTrend: 'INSUFFICIENT_DATA',
        scoreDeltaFromBaseline: 0,
        timeline,
        sectionDynamics,
        algorithmMeta: meta,
      };
    }

    // Standard Case C: Multiple completed attempts (>= 2)
    const baselineAttempt = attempts[0];
    const latestAttempt = attempts[attempts.length - 1];

    const baselineData = computeSectionAccuracies(baselineAttempt);
    const latestData = computeSectionAccuracies(latestAttempt);

    const scoreDeltaFromBaseline = Number(((latestAttempt.score || 0) - (baselineAttempt.score || 0)).toFixed(2));

    let overallTrend: 'UPWARD' | 'STABLE' | 'DOWNWARD' = 'STABLE';
    if (scoreDeltaFromBaseline >= 5.0) {
      overallTrend = 'UPWARD';
    } else if (scoreDeltaFromBaseline <= -5.0) {
      overallTrend = 'DOWNWARD';
    }

    // Evaluate 3-state evolution for each section
    const sectionDynamics: SectionDynamicSummary[] = Object.keys(OFFICIAL_WORK_ITEMS).map((code) => {
      const baseAcc = baselineData.accuracies[code] || 0;
      const latestAcc = latestData.accuracies[code] || 0;
      const netChange = Number((latestAcc - baseAcc).toFixed(3));
      const wk = weaknessMap.get(code);

      let evolutionState: EvolutionState = 'STEADY';
      let stateLabelZh = '維持持平';

      // Evaluation Threshold Rules:
      // 1. IMPROVED: netChange >= +0.10 OR (latestAcc >= 0.85 AND netChange >= -0.05)
      // 2. REGRESSED: netChange <= -0.10 OR (latestAcc < 0.60 AND netChange < 0)
      // 3. STEADY: otherwise
      if (netChange >= 0.1) {
        evolutionState = 'IMPROVED';
        stateLabelZh = '大幅進步';
      } else if (latestAcc >= 0.85 && netChange >= -0.05) {
        evolutionState = 'IMPROVED';
        stateLabelZh = '維持高標優異';
      } else if (netChange <= -0.1) {
        evolutionState = 'REGRESSED';
        stateLabelZh = '大幅退步';
      } else if (latestAcc < 0.6 && netChange < 0) {
        evolutionState = 'REGRESSED';
        stateLabelZh = '需要加強';
      } else {
        evolutionState = 'STEADY';
        stateLabelZh = '維持持平';
      }

      // Contextual suggested action
      let suggestedAction = wk?.action;
      if (!suggestedAction) {
        if (evolutionState === 'REGRESSED') {
          suggestedAction = {
            actionType: 'TARGETED_PRACTICE',
            targetSubjectCode: `17300-${code}`,
            rationaleZh: `${OFFICIAL_WORK_ITEMS[code]} 近期表現有所下滑，建議優先針對該科錯題加強練習。`,
          };
        } else if (evolutionState === 'IMPROVED') {
          suggestedAction = {
            actionType: 'GENERAL_REVIEW',
            targetSubjectCode: `17300-${code}`,
            rationaleZh: `${OFFICIAL_WORK_ITEMS[code]} 掌握度提升良好，請定期複習以鞏固成果。`,
          };
        } else {
          suggestedAction = {
            actionType: 'GENERAL_REVIEW',
            targetSubjectCode: `17300-${code}`,
            rationaleZh: `${OFFICIAL_WORK_ITEMS[code]} 表現平穩，建議隨機刷題保持熟悉度。`,
          };
        }
      }

      return {
        sectionCode: code,
        sectionTitle: OFFICIAL_WORK_ITEMS[code],
        baselineAccuracy: baseAcc,
        latestAccuracy: latestAcc,
        netChange,
        evolutionState,
        stateLabelZh,
        currentWeaknessStatus: wk?.status || 'NOT_EVALUATED',
        sampleSize: latestData.sampleSizes[code] || 0,
        suggestedAction,
      };
    });

    const evaluationMessage =
      overallTrend === 'UPWARD'
        ? `累計完成 ${attempts.length} 次全真模考，成績相較基準進步 ${scoreDeltaFromBaseline} 分，整體呈現上升趨勢。`
        : overallTrend === 'DOWNWARD'
          ? `累計完成 ${attempts.length} 次全真模考，成績相較基準下滑 ${Math.abs(scoreDeltaFromBaseline)} 分，建議針對加強科別進行複習。`
          : `累計完成 ${attempts.length} 次全真模考，表現維持穩定（變動 ${scoreDeltaFromBaseline} 分）。`;

    return {
      sampleCount: attempts.length,
      hasSufficientData: true,
      evaluationMessage,
      overallTrend,
      scoreDeltaFromBaseline,
      timeline,
      sectionDynamics,
      algorithmMeta: meta,
    };
  }
}

export const examHistoryService = new ExamHistoryService();
