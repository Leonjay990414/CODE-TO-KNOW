import { z } from 'zod';

const optionalHttpsProofUrlSchema = z
  .string()
  .trim()
  .max(500, '證明連結長度不得超過 500 個字元')
  .refine(
    (val) => {
      if (!val) return true;
      try {
        const parsed = new URL(val);
        return parsed.protocol === 'https:';
      } catch {
        return false;
      }
    },
    { message: '證明連結格式不正確，僅支援有效的 https:// 網址' }
  )
  .optional()
  .or(z.literal(''));

export const applyTeacherSchema = z.object({
  schoolName: z
    .string()
    .min(2, '任教學校/機構名稱至少需 2 個字元')
    .max(100, '學校名稱長度不得超過 100 個字元')
    .trim(),
  subject: z
    .string()
    .min(2, '任教學科或專長至少需 2 個字元')
    .max(100, '學科名稱長度不得超過 100 個字元')
    .trim(),
  reason: z
    .string()
    .min(10, '申請說明至少需 10 個字元，請簡要說明您的教學背景與平台使用目的')
    .max(1000, '申請說明不得超過 1000 個字元')
    .trim(),
  proofUrl: optionalHttpsProofUrlSchema,
});

export const resubmitTeacherApplicationSchema = z.object({
  schoolName: z
    .string()
    .min(2, '任教學校/機構名稱至少需 2 個字元')
    .max(100, '學校名稱長度不得超過 100 個字元')
    .trim(),
  subject: z
    .string()
    .min(2, '任教學科或專長至少需 2 個字元')
    .max(100, '學科名稱長度不得超過 100 個字元')
    .trim(),
  reason: z
    .string()
    .min(10, '申請說明至少需 10 個字元，請簡要說明您的教學背景與平台使用目的')
    .max(1000, '申請說明不得超過 1000 個字元')
    .trim(),
  proofUrl: optionalHttpsProofUrlSchema,
  revisionNote: z
    .string()
    .trim()
    .max(500, '補件說明不得超過 500 個字元')
    .optional(),
});

export const teacherApplicationIdParamSchema = z.object({
  id: z.string().uuid('申請識別碼格式不正確'),
});

export const teacherDocumentParamSchema = z.object({
  id: z.string().uuid('申請識別碼格式不正確'),
  docId: z.string().uuid('證明文件識別碼格式不正確'),
});

export const updateTeacherProfileSchema = z.object({
  schoolName: z
    .string()
    .trim()
    .min(2, '任教學校/機構名稱至少需 2 個字元')
    .max(100, '學校名稱不得超過 100 個字元'),
  department: z
    .string()
    .trim()
    .min(2, '任教學科或科系至少需 2 個字元')
    .max(100, '科系名稱不得超過 100 個字元'),
  title: z
    .string()
    .trim()
    .max(60, '職稱長度不得超過 60 個字元')
    .nullable()
    .optional(),
});

export type ApplyTeacherInput = z.infer<typeof applyTeacherSchema>;
export type ResubmitTeacherApplicationInput = z.infer<typeof resubmitTeacherApplicationSchema>;
export type UpdateTeacherProfileInput = z.infer<typeof updateTeacherProfileSchema>;
