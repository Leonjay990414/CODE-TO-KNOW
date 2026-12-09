import { z } from 'zod';

export const GenerateExamInputSchema = z.object({
  mode: z.enum(['official_100', 'practice_60']).optional().default('official_100'),
  strategy: z.enum(['stratified', 'random']).optional().default('stratified'),
  certificationCode: z.string().optional().default('17300'),
  examPaperId: z.string().min(1).optional(),
  paperVersionId: z.string().min(1).optional(),
  assignmentId: z.string().min(1).optional(),
  excludeFirstQuestionId: z.string().min(1).optional(),
});

export type GenerateExamInput = z.infer<typeof GenerateExamInputSchema>;

export const SaveExamDraftInputSchema = z.object({
  answers: z.record(z.string(), z.string().max(300)).optional(),
  markedForReview: z.record(z.string(), z.boolean()).optional(),
});

export type SaveExamDraftInput = z.infer<typeof SaveExamDraftInputSchema>;

export const SubmitExamInputSchema = z.object({
  answers: z.record(z.string(), z.string().max(300)),
  durationSeconds: z.number().int().nonnegative().optional(),
});

export type SubmitExamInput = z.infer<typeof SubmitExamInputSchema>;

export const ExamAttemptIdParamSchema = z.object({
  id: z.string().min(1, '測驗識別碼不可為空'),
});

export type ExamAttemptIdParam = z.infer<typeof ExamAttemptIdParamSchema>;
