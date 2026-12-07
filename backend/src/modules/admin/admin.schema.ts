import { z } from 'zod';

const MAX_PAGE = 10000;
export const MAX_ADMIN_PAGE_LIMIT = 100;

function createPositiveIntQuerySchema(
  defaultValue: number,
  maxValue: number,
  fieldLabel: string
) {
  return z
    .string({ invalid_type_error: `${fieldLabel} 參數格式不正確` })
    .regex(/^\d+$/, `${fieldLabel} 必須為正整數`)
    .transform((v) => parseInt(v, 10))
    .pipe(
      z
        .number()
        .int(`${fieldLabel} 必須為整數`)
        .min(1, `${fieldLabel} 不得小於 1`)
        .max(maxValue, `${fieldLabel} 不得超過 ${maxValue}`)
    )
    .optional()
    .transform((v) => v ?? defaultValue);
}

export const reviewApplicationSchema = z.object({
  reviewNote: z.string().trim().max(500, '審核備註長度不得超過 500 個字元').optional(),
});

export const rejectApplicationSchema = z.object({
  reviewNote: z
    .string({ required_error: '退回申請時必須填寫審核原因' })
    .trim()
    .min(10, '退回申請時必須填寫至少 10 字元的審核原因')
    .max(500, '審核原因長度不得超過 500 個字元'),
});

export const requestRevisionSchema = z.object({
  reviewNote: z
    .string({ required_error: '要求補件時必須填寫補件說明' })
    .trim()
    .min(10, '要求補件時必須填寫至少 10 字元的補件說明')
    .max(500, '補件說明長度不得超過 500 個字元'),
  revisionDueDays: z
    .number()
    .int('補件期限天數必須為整數')
    .min(1, '補件期限至少 1 天')
    .max(30, '補件期限不得超過 30 天')
    .default(14),
});

export const listApplicationsQuerySchema = z.object({
  status: z
    .enum(['PENDING', 'NEEDS_REVISION', 'RESUBMITTED', 'APPROVED', 'REJECTED'])
    .optional(),
  search: z.string().trim().max(100, '搜尋關鍵字不得超過 100 個字元').optional(),
  page: createPositiveIntQuerySchema(1, MAX_PAGE, 'page'),
  limit: createPositiveIntQuerySchema(20, MAX_ADMIN_PAGE_LIMIT, 'limit'),
});

export const applicationDocumentParamSchema = z.object({
  id: z.string().uuid('申請識別碼格式不正確'),
  docId: z.string().uuid('證明文件識別碼格式不正確'),
});

export const listAuditLogsQuerySchema = z.object({
  action: z.string().trim().max(80).optional(),
  search: z.string().trim().max(100).optional(),
  from: z.string().trim().max(40).optional(),
  to: z.string().trim().max(40).optional(),
  page: createPositiveIntQuerySchema(1, MAX_PAGE, 'page'),
  limit: createPositiveIntQuerySchema(50, MAX_ADMIN_PAGE_LIMIT, 'limit'),
});

export const applicationIdParamSchema = z.object({
  id: z.string().uuid('申請識別碼格式不正確'),
});

export const userIdParamSchema = z.object({
  id: z.string().min(1, '使用者識別碼格式不正確'),
});

export const listUsersQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  role: z.enum(['STUDENT', 'TEACHER', 'ADMIN', 'PLATFORM_ADMIN', 'SYSTEM_OPERATOR']).optional(),
  status: z.enum(['ACTIVE', 'PENDING_VERIFICATION', 'SUSPENDED', 'DISABLED']).optional(),
  page: createPositiveIntQuerySchema(1, MAX_PAGE, 'page'),
  limit: createPositiveIntQuerySchema(20, MAX_ADMIN_PAGE_LIMIT, 'limit'),
});

export const updateUserStatusSchema = z.object({
  status: z.enum(['ACTIVE', 'SUSPENDED', 'DISABLED'], {
    errorMap: () => ({ message: '帳號狀態值無效' }),
  }),
});

export const updateUserRoleSchema = z.object({
  role: z.enum(['STUDENT', 'TEACHER', 'ADMIN', 'PLATFORM_ADMIN', 'SYSTEM_OPERATOR'], {
    errorMap: () => ({ message: '角色名稱無效（僅支援 STUDENT、TEACHER、ADMIN、PLATFORM_ADMIN、SYSTEM_OPERATOR）' }),
  }),
  action: z.enum(['grant', 'revoke'], {
    errorMap: () => ({ message: '操作必須為 grant 或 revoke' }),
  }),
  reason: z.string().trim().max(500, '異動原因不得超過 500 個字元').optional(),
});

export const questionIdParamSchema = z.object({
  id: z.string().uuid('題目識別碼格式不正確'),
});

export const listAdminQuestionsQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  subjectCode: z.string().trim().max(50).optional(),
  questionType: z.enum(['SINGLE_CHOICE', 'MULTIPLE_CHOICE', 'TRUE_FALSE']).optional(),
  status: z.enum(['ACTIVE', 'DEPRECATED', 'ALL']).optional(),
  page: createPositiveIntQuerySchema(1, MAX_PAGE, 'page'),
  limit: createPositiveIntQuerySchema(20, MAX_ADMIN_PAGE_LIMIT, 'limit'),
});

export const questionOptionInputSchema = z.object({
  key: z.enum(['A', 'B', 'C', 'D'], {
    errorMap: () => ({ message: '選項代號必須為 A、B、C 或 D' }),
  }),
  text: z.string().trim().min(1, '選項內容不得為空').max(1000, '選項內容不得超過 1000 字元'),
});

export const createAdminQuestionSchema = z.object({
  subjectCode: z.string().trim().min(2, '科目代碼不得為空').max(50),
  officialNumber: z.number().int().min(1).max(99999).nullable().optional(),
  questionText: z.string().trim().min(5, '題目敘述至少 5 個字元').max(5000),
  codeSnippet: z.string().max(5000).nullable().optional(),
  questionType: z.enum(['SINGLE_CHOICE', 'MULTIPLE_CHOICE', 'TRUE_FALSE']).default('SINGLE_CHOICE'),
  difficulty: z.enum(['EASY', 'MEDIUM', 'HARD']).default('MEDIUM'),
  correctAnswer: z
    .string()
    .trim()
    .transform((v) => v.toUpperCase().replace(/\s+/g, ''))
    .pipe(z.string().regex(/^[A-D](,[A-D])*$/, '正確答案格式須為 A~D，複選請以逗號分隔（如 A,C）')),
  explanation: z.string().trim().min(2, '題目解析不得為空').max(5000),
  imageUrl: z.string().trim().max(500).nullable().optional(),
  sourceName: z.string().trim().min(2).max(200).default('管理員自訂補編題目 (admin_curated)'),
  sourceVersion: z.string().trim().min(1).max(60).default('admin_curated'),
  options: z.array(questionOptionInputSchema).min(2, '至少須提供 2 個選項').max(4, '最多提供 4 個選項'),
});

export const updateAdminQuestionSchema = z.object({
  questionText: z.string().trim().min(5, '題目敘述至少 5 個字元').max(5000).optional(),
  codeSnippet: z.string().max(5000).nullable().optional(),
  imageUrl: z.string().trim().max(500).nullable().optional(),
  questionType: z.enum(['SINGLE_CHOICE', 'MULTIPLE_CHOICE', 'TRUE_FALSE']).optional(),
  difficulty: z.enum(['EASY', 'MEDIUM', 'HARD']).optional(),
  correctAnswer: z
    .string()
    .trim()
    .transform((v) => v.toUpperCase().replace(/\s+/g, ''))
    .pipe(z.string().regex(/^[A-D](,[A-D])*$/, '正確答案格式須為 A~D，複選請以逗號分隔（如 A,C）'))
    .optional(),
  explanation: z.string().trim().min(2, '題目解析不得為空').max(5000).optional(),
  sourceName: z.string().trim().min(2).max(200).optional(),
  sourceVersion: z.string().trim().min(1).max(60).optional(),
  reviewStatus: z.enum(['DRAFT', 'PENDING_REVIEW', 'APPROVED']).optional(),
  revisionNote: z.string().trim().max(300).optional(),
  confirmOfficialOverride: z.boolean().optional(),
  status: z.enum(['ACTIVE', 'DEPRECATED']).optional(),
  options: z.array(questionOptionInputSchema).min(2, '至少須提供 2 個選項').max(4, '最多提供 4 個選項').optional(),
});

export const batchImportQuestionsSchema = z.object({
  questions: z.array(createAdminQuestionSchema).min(1, '至少須包含 1 道題目').max(100, '單次最多匯入 100 題'),
});

export const practicalTaskIdParamSchema = z.object({
  id: z
    .string()
    .trim()
    .min(1, '術科題組識別碼不得為空')
    .max(100, '術科題組識別碼長度不正確')
    .regex(/^[A-Za-z0-9_-]+$/, '術科題組識別碼格式不正確'),
});

export const practicalStepIdParamSchema = z.object({
  stepId: z
    .string()
    .trim()
    .min(1, '術科步驟識別碼不得為空')
    .max(100, '術科步驟識別碼長度不正確')
    .regex(/^[A-Za-z0-9_-]+$/, '術科步驟識別碼格式不正確'),
});

export const updateAdminPracticalTaskSchema = z.object({
  title: z.string().trim().min(2, '術科題組名稱至少 2 個字元').max(200).optional(),
  theme: z.string().trim().min(2, '術科主題至少 2 個字元').max(200).optional(),
  estimatedMinutes: z.number().int().min(10).max(360).optional(),
  status: z.enum(['AVAILABLE', 'MAINTENANCE']).optional(),
  defaultHtmlCode: z.string().max(100000).optional(),
  defaultCssCode: z.string().max(100000).optional(),
  defaultJsCode: z.string().max(100000).nullable().optional(),
});

export const updateAdminPracticalStepSchema = z.object({
  title: z.string().trim().min(2, '步驟標題至少 2 個字元').max(200).optional(),
  description: z.string().trim().min(2, '步驟說明不得為空').max(5000).optional(),
  pitfallWarning: z.string().trim().max(2000).nullable().optional(),
});

export const dashboardQuerySchema = z.object({
  range: z
    .string()
    .optional()
    .transform((v) => (v === '30' || v === '30d' ? 30 : 7)),
});

export const listStudentsQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  page: createPositiveIntQuerySchema(1, MAX_PAGE, 'page'),
  limit: createPositiveIntQuerySchema(20, MAX_ADMIN_PAGE_LIMIT, 'limit'),
});

export const listClassroomsQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  status: z.enum(['ACTIVE', 'ARCHIVED']).optional(),
  page: createPositiveIntQuerySchema(1, MAX_PAGE, 'page'),
  limit: createPositiveIntQuerySchema(20, MAX_ADMIN_PAGE_LIMIT, 'limit'),
});

export const classIdParamSchema = z.object({
  id: z.string().uuid('班級識別碼格式不正確'),
});

export const listSystemAlertsQuerySchema = z.object({
  status: z.enum(['OPEN', 'ACKNOWLEDGED', 'RESOLVED']).optional(),
  category: z.string().trim().max(40).optional(),
  page: createPositiveIntQuerySchema(1, MAX_PAGE, 'page'),
  limit: createPositiveIntQuerySchema(20, MAX_ADMIN_PAGE_LIMIT, 'limit'),
});

export const alertIdParamSchema = z.object({
  id: z.string().uuid('警示識別碼格式不正確'),
});

export const updateSystemAlertSchema = z.object({
  status: z.enum(['OPEN', 'ACKNOWLEDGED', 'RESOLVED']),
  resolutionNote: z.string().trim().max(500).optional(),
});

export const listSecurityEventsQuerySchema = z.object({
  eventType: z.string().trim().max(60).optional(),
  severity: z.enum(['INFO', 'WARNING', 'HIGH', 'CRITICAL']).optional(),
  search: z.string().trim().max(100).optional(),
  from: z.string().trim().max(40).optional(),
  to: z.string().trim().max(40).optional(),
  page: createPositiveIntQuerySchema(1, MAX_PAGE, 'page'),
  limit: createPositiveIntQuerySchema(25, MAX_ADMIN_PAGE_LIMIT, 'limit'),
});

export const settingKeyParamSchema = z.object({
  key: z.string().regex(/^[a-z0-9_]{2,60}$/, '設定鍵值格式不正確'),
});

export const updateSystemSettingSchema = z.object({
  valueJson: z.unknown(),
  description: z.string().trim().max(300).optional(),
});

// Teacher Profile Governance
export const listTeachersQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
});

export const updateTeacherProfileSchema = z.object({
  schoolName: z.string().trim().min(2, '學校或機構名稱至少 2 字元').max(120).optional(),
  department: z.string().trim().min(1).max(120).optional(),
  title: z.string().trim().max(80).nullable().optional(),
  isVerified: z.boolean().optional(),
});

// Admin Classroom Management
export const createAdminClassSchema = z.object({
  name: z.string().trim().min(2, '班級名稱至少 2 個字元').max(100),
  description: z.string().trim().max(500).nullable().optional(),
  teacherId: z.string().uuid('教師識別碼格式不正確'),
  certificationCode: z.string().trim().max(40).optional(),
});

export const updateAdminClassSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  description: z.string().trim().max(500).nullable().optional(),
  status: z.enum(['ACTIVE', 'ARCHIVED']).optional(),
  teacherId: z.string().uuid().optional(),
});

export const addClassMemberSchema = z.object({
  studentId: z.string().uuid().optional(),
  studentEmail: z.string().trim().email().optional(),
  seatNumber: z.string().trim().max(30).nullable().optional(),
});

export const classMemberParamSchema = z.object({
  id: z.string().uuid(),
  studentId: z.string().uuid(),
});

export const classAnnouncementBodySchema = z.object({
  title: z.string().trim().min(2).max(150),
  content: z.string().trim().min(2).max(5000),
  isPinned: z.boolean().optional(),
});

export const classAssignmentBodySchema = z.object({
  title: z.string().trim().min(2).max(150),
  type: z.enum(['MOCK_EXAM', 'PRACTICAL_TASK']),
  practicalTaskId: z.string().optional().nullable(),
  examPaperId: z.string().uuid().optional().nullable(),
  deadline: z.string().datetime(),
  passingScore: z.number().int().min(0).max(100).optional(),
});

export const classAssignmentParamSchema = z.object({
  id: z.string().uuid(),
  assignmentId: z.string().uuid(),
});

// HTML File Governance & Direct Links
export const htmlMaterialIdParamSchema = z.object({
  id: z.string().uuid('HTML 教材識別碼格式不正確'),
});

export const listHtmlMaterialsQuerySchema = z.object({
  status: z.enum(['ALL', 'DRAFT', 'PUBLISHED', 'ARCHIVED']).optional(),
  category: z.string().trim().max(40).optional(),
  search: z.string().trim().max(100).optional(),
});

const htmlMaterialFileInputSchema = z.object({
  relativePath: z.string().trim().min(1).max(240),
  contentText: z.string().max(4_000_000),
  encoding: z.enum(['utf8', 'base64']).optional(),
  mimeType: z.string().trim().max(120).optional(),
});

export const createHtmlMaterialSchema = z.object({
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9][a-z0-9-]{1,78}$/, 'Slug 僅允許小寫英數與連字號 (-)，長度 2~79'),
  title: z.string().trim().min(2, '教材名稱至少 2 個字元').max(150),
  category: z.enum(['PRACTICAL_REF', 'LESSON', 'INTERACTIVE', 'GENERAL']).optional(),
  description: z.string().trim().max(2000).nullable().optional(),
  entryFile: z.string().trim().min(1).max(200).optional(),
  status: z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED']).optional(),
  accessLevel: z.enum(['PUBLIC', 'AUTHENTICATED']).optional(),
  summaryNote: z.string().trim().max(300).optional(),
  files: z.array(htmlMaterialFileInputSchema).min(1).max(100),
});

export const updateHtmlMaterialSchema = z.object({
  title: z.string().trim().min(2).max(150).optional(),
  category: z.enum(['PRACTICAL_REF', 'LESSON', 'INTERACTIVE', 'GENERAL']).optional(),
  description: z.string().trim().max(2000).nullable().optional(),
  entryFile: z.string().trim().min(1).max(200).optional(),
  status: z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED']).optional(),
  accessLevel: z.enum(['PUBLIC', 'AUTHENTICATED']).optional(),
  summaryNote: z.string().trim().max(300).optional(),
  files: z.array(htmlMaterialFileInputSchema).min(1).max(100).optional(),
});

// Game Configs Governance
export const gameTypeParamSchema = z.object({
  gameType: z.enum(['puzzle', 'css', 'bug-hunter', 'quiz-rush', 'web-builder']),
});

export const updateGameConfigSchema = z.object({
  isEnabled: z.boolean().optional(),
  timeLimitSeconds: z.number().int().min(0).max(300).optional(),
  tolerancePercentage: z.number().int().min(0).max(50).optional(),
  scoreMultiplier: z.number().min(0.5).max(3.0).optional(),
  levelCount: z.number().int().min(1).max(10).optional(),
  questionCount: z.number().int().min(1).max(100).optional(),
});

// Backups & Deployment Logs
export const createBackupRecordSchema = z.object({
  backupType: z.enum(['CURRICULUM_SNAPSHOT', 'QUESTION_BANK_SNAPSHOT', 'CONFIG_SNAPSHOT']),
  notes: z.string().trim().max(300).optional(),
});

export const createDeploymentLogSchema = z.object({
  environment: z.enum(['local', 'staging', 'production']),
  serviceName: z.string().trim().min(2).max(100),
  gitBranch: z.string().trim().max(80).optional(),
  gitSha: z.string().trim().max(64).optional(),
  status: z.enum(['SUCCESS', 'FAILED', 'PENDING', 'RECORDED']),
  notes: z.string().trim().max(1000).optional(),
});

export type ReviewApplicationInput = z.infer<typeof reviewApplicationSchema>;
export type RejectApplicationInput = z.infer<typeof rejectApplicationSchema>;
export type RequestRevisionInput = z.infer<typeof requestRevisionSchema>;
export type ListApplicationsQuery = z.infer<typeof listApplicationsQuerySchema>;
export type ListAuditLogsQuery = z.infer<typeof listAuditLogsQuerySchema>;
export type ListUsersQuery = z.infer<typeof listUsersQuerySchema>;
export type UpdateUserStatusInput = z.infer<typeof updateUserStatusSchema>;
export type UpdateUserRoleInput = z.infer<typeof updateUserRoleSchema>;
export type ListAdminQuestionsQuery = z.infer<typeof listAdminQuestionsQuerySchema>;
export type CreateAdminQuestionInput = z.infer<typeof createAdminQuestionSchema>;
export type UpdateAdminQuestionInput = z.infer<typeof updateAdminQuestionSchema>;
export type UpdateAdminPracticalTaskInput = z.infer<typeof updateAdminPracticalTaskSchema>;
export type UpdateAdminPracticalStepInput = z.infer<typeof updateAdminPracticalStepSchema>;
