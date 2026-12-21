import { z } from 'zod';

export const GetQuestionsQuerySchema = z.object({
  certificationCode: z.string().optional(),
  subjectCode: z.string().optional(),
  workItem: z.enum(['01', '02', '03', '04']).optional(),
  section: z.enum(['01', '02', '03', '04']).optional(),
  questionType: z
    .enum(['SINGLE_CHOICE', 'MULTIPLE_CHOICE', 'TRUE_FALSE', 'FILL_IN_BLANK', 'SHORT_ANSWER', 'ESSAY'])
    .optional(),
  search: z.string().optional(),
  page: z.coerce.number().int().positive().optional().default(1),
  limit: z.coerce.number().int().positive().max(700).optional().default(50),
  random: z.coerce.boolean().optional().default(false),
});

export type GetQuestionsQuery = z.infer<typeof GetQuestionsQuerySchema>;

export const QuestionIdParamSchema = z.object({
  id: z.string().uuid('Question ID must be a valid UUID'),
});

export type QuestionIdParam = z.infer<typeof QuestionIdParamSchema>;

export const QuestionKeyParamSchema = z.object({
  questionKey: z.string().regex(/^[a-zA-Z0-9_-]{3,80}$/, '無效的題目識別碼格式'),
});

export const AnalyzeExplanationBodySchema = z.object({
  selectedAnswer: z.enum(['A', 'B', 'C', 'D']).optional(),
  timeSpentSeconds: z.coerce.number().int().min(0).max(86400).optional(),
});

export const FollowupExplanationBodySchema = z.object({
  prompt: z.string().trim().min(1, '追問內容不可為空').max(600),
  selectedAnswer: z.enum(['A', 'B', 'C', 'D']).optional(),
});

export const ListAdminExplanationsQuerySchema = z.object({
  status: z.enum(['ALL', 'VERIFIED', 'NEEDS_REVIEW', 'DRAFT']).default('ALL'),
  section: z.enum(['ALL', '01', '02', '03', '04']).default('ALL'),
  search: z.string().max(120).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12),
});

const DistractorItemSchema = z.object({
  key: z.enum(['A', 'B', 'C', 'D']),
  text: z.string().min(1).max(500),
  concept: z.string().min(1).max(300),
  reason: z.string().min(1).max(1500),
  confusionNote: z.string().min(1).max(1000),
  whenApplicable: z.string().min(1).max(1000),
});

export const UpdateAdminExplanationBodySchema = z.object({
  conceptTag: z.string().trim().min(2).max(120).optional(),
  examPoint: z.string().trim().min(4).max(1500).optional(),
  correctAnalysis: z.string().trim().min(10).max(4000).optional(),
  distractorAnalysis: z.array(DistractorItemSchema).max(4).optional(),
  practicalApplication: z.string().trim().min(4).max(2000).optional(),
  memoryTip: z.string().trim().min(4).max(1500).optional(),
  relatedConcepts: z.array(z.string().trim().min(1).max(120)).max(10).optional(),
  status: z.enum(['VERIFIED', 'NEEDS_REVIEW', 'DRAFT']).optional(),
  reviewReason: z.string().trim().max(1000).nullable().optional(),
});
