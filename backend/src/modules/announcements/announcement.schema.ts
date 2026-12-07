import { z } from 'zod';

export const announcementIdParamSchema = z.object({
  id: z.string().uuid('無效的公告識別碼格式'),
});

export const listAnnouncementsQuerySchema = z.object({
  status: z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED']).optional(),
  category: z.enum(['GENERAL', 'EXAM_NEWS', 'MAINTENANCE']).optional(),
  targetRole: z.enum(['ALL', 'STUDENT', 'TEACHER']).optional(),
  includeAll: z.enum(['true', 'false']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export const createAnnouncementSchema = z.object({
  title: z.string().trim().min(2, '公告標題至少需 2 個字元').max(150, '公告標題不得超過 150 個字元'),
  content: z.string().trim().min(5, '公告內容至少需 5 個字元').max(5000, '公告內容不得超過 5000 個字元'),
  category: z.enum(['GENERAL', 'EXAM_NEWS', 'MAINTENANCE']).default('GENERAL'),
  targetRole: z.enum(['ALL', 'STUDENT', 'TEACHER']).default('ALL'),
  status: z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED']).default('DRAFT'),
  isPinned: z.boolean().default(false),
  scheduledAt: z.string().datetime().nullable().optional(),
  expiresAt: z.string().datetime().nullable().optional(),
  classId: z.string().uuid().nullable().optional(),
});

export const updateAnnouncementSchema = z.object({
  title: z.string().trim().min(2).max(150).optional(),
  content: z.string().trim().min(5).max(5000).optional(),
  category: z.enum(['GENERAL', 'EXAM_NEWS', 'MAINTENANCE']).optional(),
  targetRole: z.enum(['ALL', 'STUDENT', 'TEACHER']).optional(),
  status: z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED']).optional(),
  isPinned: z.boolean().optional(),
  scheduledAt: z.string().datetime().nullable().optional(),
  expiresAt: z.string().datetime().nullable().optional(),
});

export const recordGamePlaySessionSchema = z.object({
  gameType: z.enum(['puzzle', 'css', 'bug-hunter', 'quiz-rush', 'web-builder']),
  level: z.coerce.number().int().min(1).max(100).default(1),
  score: z.coerce.number().int().min(0).max(100000).default(0),
  accuracyPct: z.coerce.number().int().min(0).max(100).nullable().optional(),
  durationSeconds: z.coerce.number().int().min(0).max(86400).default(0),
  completed: z.boolean().default(true),
});

export type ListAnnouncementsQuery = z.infer<typeof listAnnouncementsQuerySchema>;
export type CreateAnnouncementInput = z.infer<typeof createAnnouncementSchema>;
export type UpdateAnnouncementInput = z.infer<typeof updateAnnouncementSchema>;
export type RecordGamePlaySessionInput = z.infer<typeof recordGamePlaySessionSchema>;
