import { z } from 'zod';

export const TeacherQuestionBankQuerySchema = z.object({
  certificationCode: z.string().optional().default('17300'),
  subjectCode: z.string().optional(),
  unit: z.string().optional(), // '01' | '02' | '03' | '04'
  chapter: z.string().optional(),
  categoryTag: z.string().optional(),
  questionType: z.enum(['ALL', 'SINGLE_CHOICE', 'MULTIPLE_CHOICE', 'TRUE_FALSE']).optional().default('ALL'),
  difficulty: z.enum(['ALL', 'EASY', 'MEDIUM', 'HARD']).optional().default('ALL'),
  usageState: z.enum(['ALL', 'INCLUDED', 'EXCLUDED', 'USED_IN_PAPERS', 'UNUSED']).optional().default('ALL'),
  explanationStatus: z.enum(['ALL', 'VERIFIED', 'NEEDS_REVIEW', 'MISSING', 'DRAFT']).optional().default('ALL'),
  keyword: z.string().max(120).optional(),
  questionNumber: z.string().max(30).optional(), // e.g. "24" or "10-25"
  sortMode: z
    .enum(['OFFICIAL_ORDER', 'NUMBER_ASC', 'NUMBER_DESC', 'RANDOM', 'CUSTOM'])
    .optional()
    .default('OFFICIAL_ORDER'),
  optionSortMode: z.enum(['ORIGINAL_ORDER', 'RANDOM']).optional().default('ORIGINAL_ORDER'),
  randomSeed: z.string().max(80).optional(),
  customOrderIds: z.string().optional(), // comma-separated question IDs
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(650).optional().default(25),
});

export type TeacherQuestionBankQuery = z.infer<typeof TeacherQuestionBankQuerySchema>;

export const BatchQuestionActionSchema = z.object({
  action: z.enum(['EXCLUDE', 'INCLUDE', 'SET_CATEGORY', 'SET_DIFFICULTY', 'CHECK_EXPLANATION_STATUS']),
  questionIds: z.array(z.string().min(1)).min(1, '請至少勾選 1 道題目').max(650),
  customCategory: z.string().max(80).optional().nullable(),
  customDifficulty: z.enum(['EASY', 'MEDIUM', 'HARD']).optional().nullable(),
});

export type BatchQuestionActionInput = z.infer<typeof BatchQuestionActionSchema>;

export const CreateTeacherExamPaperSchema = z.object({
  title: z.string().min(1, '試卷名稱不可為空').max(120),
  description: z.string().max(800).optional().nullable(),
  certificationCode: z.string().optional().default('17300'),
  totalQuestions: z.number().int().min(1, '總題數至少 1 題').max(200),
  pointsPerQuestion: z.number().positive().max(100).optional().default(1.25),
  passingScore: z.number().min(0).max(1000).optional().default(60),
  timeLimitMinutes: z.number().int().min(5).max(300).optional().default(100),
  drawStrategy: z.enum(['STRATIFIED', 'RANDOM', 'MANUAL']).optional().default('STRATIFIED'),
  questionOrderMode: z
    .enum(['OFFICIAL_ORDER', 'NUMBER_ASC', 'NUMBER_DESC', 'RANDOM', 'CUSTOM'])
    .optional()
    .default('RANDOM'),
  optionOrderMode: z.enum(['ORIGINAL_ORDER', 'RANDOM']).optional().default('RANDOM'),
  typeRatio: z
    .record(z.enum(['SINGLE_CHOICE', 'MULTIPLE_CHOICE', 'TRUE_FALSE']), z.number().int().nonnegative())
    .optional(),
  sectionRatio: z.record(z.string(), z.number().int().nonnegative()).optional(),
  chapters: z.array(z.string()).optional(),
  questionIds: z.array(z.string().min(1)).optional(),
  randomizeDraw: z.boolean().optional().default(true),
  randomizeQuestions: z.boolean().optional().default(true),
  randomizeOptions: z.boolean().optional().default(true),
  showCorrectAnswer: z.boolean().optional().default(true),
  showExplanation: z.boolean().optional().default(true),
  allowRetry: z.boolean().optional().default(true),
  availableFrom: z.string().datetime().optional().nullable(),
  availableUntil: z.string().datetime().optional().nullable(),
  versionLabel: z.string().max(60).optional().default('v1.0 基準版'),
});

export type CreateTeacherExamPaperInput = z.infer<typeof CreateTeacherExamPaperSchema>;

export const UpdateTeacherExamPaperSchema = z.object({
  title: z.string().min(1).max(120).optional(),
  description: z.string().max(800).optional().nullable(),
  timeLimitMinutes: z.number().int().min(5).max(300).optional(),
  passingScore: z.number().min(0).max(1000).optional(),
  pointsPerQuestion: z.number().positive().max(100).optional(),
  questionOrderMode: z.enum(['OFFICIAL_ORDER', 'NUMBER_ASC', 'NUMBER_DESC', 'RANDOM', 'CUSTOM']).optional(),
  optionOrderMode: z.enum(['ORIGINAL_ORDER', 'RANDOM']).optional(),
  randomizeDraw: z.boolean().optional(),
  randomizeQuestions: z.boolean().optional(),
  randomizeOptions: z.boolean().optional(),
  showCorrectAnswer: z.boolean().optional(),
  showExplanation: z.boolean().optional(),
  allowRetry: z.boolean().optional(),
  availableFrom: z.string().datetime().optional().nullable(),
  availableUntil: z.string().datetime().optional().nullable(),
  questionIds: z.array(z.string().min(1)).optional(),
  status: z.enum(['ACTIVE', 'ARCHIVED']).optional(),
});

export type UpdateTeacherExamPaperInput = z.infer<typeof UpdateTeacherExamPaperSchema>;

export const CreatePaperVersionSchema = z.object({
  versionType: z.enum(['FIXED_ORDER', 'RANDOM_QUESTION_ORDER', 'RANDOM_OPTION_ORDER', 'CLASS_SCOPED']),
  versionLabel: z.string().min(1, '版本名稱不可為空').max(80),
  targetClassId: z.string().min(1).optional().nullable(),
  regenerateSeed: z.boolean().optional().default(true),
});

export type CreatePaperVersionInput = z.infer<typeof CreatePaperVersionSchema>;

export const DispatchPaperToClassesSchema = z.object({
  classIds: z.array(z.string().min(1)).min(1, '請至少選擇 1 個班級').max(50),
  versionId: z.string().min(1).optional().nullable(),
  title: z.string().min(1).max(120).optional(),
  deadline: z.string().refine((val) => !isNaN(Date.parse(val)), { message: '截止時間格式不正確' }),
  passingScore: z.number().int().min(0).max(100).optional(),
});

export type DispatchPaperToClassesInput = z.infer<typeof DispatchPaperToClassesSchema>;
