import { z } from 'zod';

export const examHistoryQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(10),
  status: z.enum(['ALL', 'SUBMITTED', 'IN_PROGRESS', 'ABANDONED']).default('SUBMITTED'),
  sortBy: z.enum(['submittedAt', 'score', 'startedAt']).default('submittedAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

export const examGrowthAnalyticsQuerySchema = z.object({
  limit: z.coerce.number().int().min(2).max(30).default(10),
});

export type ExamHistoryQueryInput = z.infer<typeof examHistoryQuerySchema>;
export type ExamGrowthAnalyticsQueryInput = z.infer<typeof examGrowthAnalyticsQuerySchema>;

export type ExamAttemptStatus = 'IN_PROGRESS' | 'SUBMITTED' | 'ABANDONED';
export type EvolutionState = 'IMPROVED' | 'STEADY' | 'REGRESSED' | 'INSUFFICIENT_DATA' | 'NO_DATA';

export interface SectionExamStats {
  sectionCode: string;
  sectionTitle: string;
  totalQuestions: number;
  correctCount: number;
  scoreObtained: number;
  accuracyRate: number; // 0.0 ~ 1.0
  hasMissingData?: boolean;
}

export interface ExamHistoryRecordDto {
  attemptId: string;
  paperTitle: string;
  status: ExamAttemptStatus;
  score: number | null;
  isPassed: boolean | null;
  correctCount: number | null;
  wrongCount: number | null;
  unansweredCount: number | null;
  totalQuestions: number;
  durationSeconds: number | null;
  startedAt: string;
  submittedAt: string | null;
  scoreDelta: number | null;
  sectionBreakdown: SectionExamStats[];
}

export interface ExamHistoryKpiSummary {
  totalAttempts: number;
  submittedAttempts: number;
  passedAttempts: number;
  bestScore: number | null;
  latestScore: number | null;
  averageScore: number;
  averageDurationSeconds: number;
}

export interface ExamHistoryResponseDto {
  kpiSummary: ExamHistoryKpiSummary;
  pagination: {
    currentPage: number;
    pageSize: number;
    totalRecords: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPrevPage: boolean;
  };
  records: ExamHistoryRecordDto[];
}

export interface ExamTimelinePoint {
  attemptOrder: number;
  attemptId: string;
  submittedAt: string;
  totalScore: number;
  isPassed: boolean;
  sections: Record<string, number>;
}

export interface SectionDynamicSummary {
  sectionCode: string;
  sectionTitle: string;
  baselineAccuracy: number;
  latestAccuracy: number;
  netChange: number;
  evolutionState: EvolutionState;
  stateLabelZh: string;
  currentWeaknessStatus: string;
  sampleSize: number;
  suggestedAction: {
    actionType: string;
    targetSubjectCode: string;
    rationaleZh: string;
  } | null;
}

export interface ExamGrowthAnalyticsDto {
  sampleCount: number;
  hasSufficientData: boolean;
  evaluationMessage: string;
  overallTrend: 'UPWARD' | 'STABLE' | 'DOWNWARD' | 'INSUFFICIENT_DATA' | 'NO_DATA';
  scoreDeltaFromBaseline: number;
  timeline: ExamTimelinePoint[];
  sectionDynamics: SectionDynamicSummary[];
  algorithmMeta: {
    evolutionCriteria: string;
    weaknessAlgorithmVersion: string;
    note: string;
  };
}
