import { z } from 'zod';
import { ALLOWED_EMAIL_TEMPLATE_CODES } from '../../services/gas-signing.js';

export const NOTIFICATION_CATEGORY_VALUES = [
  'EMAIL_VERIFICATION',
  'PASSWORD_RESET',
  'SECURITY_ALERT',
  'TEACHER_REVIEW',
  'SYSTEM_ANNOUNCEMENT',
  'EXAM_REMINDER',
  'PRACTICAL_REMINDER',
  'LEARNING_TASK',
] as const;

export const DELIVERY_ATTEMPT_STATUS_VALUES = [
  'ACCEPTED_BY_GAS',
  'RETRY_SCHEDULED',
  'FAILED',
  'QUOTA_EXCEEDED',
  'REJECTED_SIGNATURE',
  'SUPPRESSED',
  'MOCKED',
  'DISABLED',
] as const;

export const listUserNotificationsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(1000).optional(),
  limit: z.coerce.number().int().min(1).max(50).optional(),
  category: z.enum(NOTIFICATION_CATEGORY_VALUES).optional(),
  unreadOnly: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => v === 'true'),
});

export const updateNotificationPreferencesSchema = z
  .object({
    emailAnnouncement: z.boolean().optional(),
    emailExamReminder: z.boolean().optional(),
    emailPracticalReminder: z.boolean().optional(),
    emailLearningTask: z.boolean().optional(),
    emailTeacherNotice: z.boolean().optional(),
    isGloballyMuted: z.boolean().optional(),
  })
  .strict();

export const notificationIdParamSchema = z.object({
  id: z.string().min(1).max(100),
});

export const adminDeliveryLogsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(1000).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  status: z.enum(DELIVERY_ATTEMPT_STATUS_VALUES).optional(),
});

export const adminEmailStatusQuerySchema = z.object({
  probeGas: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => v === 'true'),
});

export const adminTestSendSchema = z
  .object({
    recipientEmail: z.string().trim().email('請輸入有效的測試收件人電子郵件'),
    note: z.string().trim().max(300, '備註長度不得超過 300 字元').optional(),
  })
  .strict();

export const adminTemplateCodeParamSchema = z.object({
  code: z.enum(ALLOWED_EMAIL_TEMPLATE_CODES),
});

export const adminUpdateTemplateSchema = z
  .object({
    name: z.string().trim().min(1).max(120).optional(),
    subjectTemplate: z.string().trim().min(1).max(200).optional(),
    previewText: z.string().trim().max(300).optional(),
    isActive: z.boolean().optional(),
  })
  .strict();

export const adminProcessQueueSchema = z
  .object({
    limit: z.coerce.number().int().min(1).max(25).optional(),
  })
  .strict();
