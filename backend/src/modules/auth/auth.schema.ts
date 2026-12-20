import { z } from 'zod';

const strongEmailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email('請提供有效的電子郵件地址')
  .max(255, '電子郵件地址過長')
  .regex(/^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$/, '請提供含合法網域的電子郵件地址');

const strongPasswordSchema = z
  .string()
  .min(9, '密碼長度至少需 9 個字元')
  .max(100, '密碼長度不得超過 100 個字元')
  .regex(/[A-Za-z]/, '密碼必須包含至少一個英文字母')
  .regex(/[A-Z]/, '密碼必須包含至少一個英文大寫字母')
  .regex(/[a-z]/, '密碼必須包含至少一個英文小寫字母')
  .regex(/[0-9]/, '密碼必須包含至少一個數字');

export const genderEnumSchema = z.enum(['MALE', 'FEMALE', 'UNDISCLOSED']);

export const optionalBirthdaySchema = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, '生日格式必須為 YYYY-MM-DD')
  .refine((val) => {
    const dt = new Date(`${val}T00:00:00.000Z`);
    if (Number.isNaN(dt.getTime())) return false;
    const now = new Date();
    const min = new Date('1900-01-01T00:00:00.000Z');
    return dt >= min && dt <= now;
  }, '請輸入有效的出生日期')
  .optional()
  .nullable();

// 保留姓名彈性（2–50 字，支援中文 2 字／3–4 字以上／英文／原住民族拼音，僅禁止控制字元與尖括號）
export const displayNameSchema = z
  .string()
  .trim()
  .min(2, '姓名／顯示名稱至少需 2 個字元')
  .max(50, '姓名／顯示名稱長度不得超過 50 個字元')
  .regex(/^[^\x00-\x1f\x7f<>]+$/, '姓名／顯示名稱不可包含特殊控制符號');

export const registerSchema = z.object({
  email: strongEmailSchema,
  password: strongPasswordSchema,
  displayName: displayNameSchema,
  nickname: z
    .string()
    .trim()
    .max(50, '暱稱長度不得超過 50 個字元')
    .regex(/^[^\x00-\x1f\x7f<>]*$/, '暱稱不可包含控制符號或尖括號')
    .optional()
    .nullable(),
  gender: genderEnumSchema.optional(),
  birthday: optionalBirthdaySchema,
  avatarPresetId: z.string().trim().max(64).optional().nullable(),
  verificationCode: z.string().trim().regex(/^\d{6,8}$/, '請輸入 6 位數 Email 驗證碼'),
});

export const completeOnboardingProfileSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(2, '真實姓名長度需為 2 至 4 個字元（若為國際姓名請填寫簡稱或向教師申請協助）')
    .max(4, '真實姓名長度需為 2 至 4 個字元（若為國際姓名請填寫簡稱或向教師申請協助）')
    .regex(/^[^\x00-\x1f\x7f<>]+$/, '真實姓名不可包含控制符號或尖括號'),
  nickname: z
    .string()
    .trim()
    .min(1, '請設定您的顯示暱稱')
    .max(50, '暱稱長度不得超過 50 個字元')
    .regex(/^[^\x00-\x1f\x7f<>]+$/, '暱稱不可包含控制符號或尖括號'),
  birthday: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, '出生年月日格式必須為 YYYY-MM-DD')
    .refine((val) => {
      const dt = new Date(`${val}T00:00:00.000Z`);
      if (Number.isNaN(dt.getTime())) return false;
      const now = new Date();
      const min = new Date('1900-01-01T00:00:00.000Z');
      return dt >= min && dt <= now;
    }, '出生年月日不可為未來日期且須為有效日期'),
  gender: genderEnumSchema,
});

export const loginSchema = z.object({
  email: strongEmailSchema,
  password: z.string().min(1, '請輸入密碼'),
});

export const verifyEmailSchema = z.object({
  token: z.string().min(1, '驗證 Token 不得為空'),
});

export const forgotPasswordSchema = z.object({
  email: strongEmailSchema,
});

export const resetPasswordSchema = z.object({
  token: z.string().min(1, '重設 Token 不得為空'),
  newPassword: strongPasswordSchema,
});

export const resetPasswordWithCodeSchema = z.object({
  email: strongEmailSchema,
  code: z.string().trim().regex(/^\d{6,8}$/, '請輸入 6 位數驗證碼'),
  newPassword: strongPasswordSchema,
});

export const verificationPurposeSchema = z.enum([
  'REGISTER',
  'PASSWORD_RESET',
  'PASSWORD_CHANGE',
  'PROFILE_UPDATE',
  'EMAIL_CHANGE_OLD',
  'EMAIL_CHANGE_NEW',
  'GOOGLE_LINK',
  'SECURITY_VERIFY',
]);

export const issueVerificationCodeSchema = z.object({
  email: strongEmailSchema.optional(),
  purpose: verificationPurposeSchema,
  displayName: z.string().trim().max(50).optional(),
});

export const verifyVerificationCodeSchema = z.object({
  email: strongEmailSchema.optional(),
  purpose: verificationPurposeSchema,
  code: z.string().trim().regex(/^\d{6,8}$/, '驗證碼格式不正確'),
});

export const updateProfileSchema = z.object({
  nickname: z.string().trim().max(50, '暱稱長度不得超過 50 個字元').optional().nullable(),
  timezone: z.string().trim().max(50, '時區長度不得超過 50 個字元').optional().nullable(),
  language: z.string().trim().max(20, '語系長度不得超過 20 個字元').optional().nullable(),
  educationLevel: z.string().trim().max(50, '教育程度長度不得超過 50 個字元').optional().nullable(),
  bio: z.string().trim().max(500, '個人自介長度不得超過 500 個字元').optional().nullable(),
});

export const updateSensitiveProfileSchema = z.object({
  displayName: displayNameSchema.optional(),
  gender: genderEnumSchema.optional(),
  birthday: optionalBirthdaySchema,
  avatarPresetId: z.string().trim().max(64).optional().nullable(),
  verificationCode: z.string().trim().regex(/^\d{6,8}$/, '修改關鍵個資需提供有效 Email 驗證碼'),
});

export const confirmEmailChangeSchema = z.object({
  newEmail: strongEmailSchema,
  oldEmailCode: z.string().trim().regex(/^\d{6,8}$/, '請輸入原信箱驗證碼'),
  newEmailCode: z.string().trim().regex(/^\d{6,8}$/, '請輸入新信箱驗證碼'),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().optional(),
  newEmail: strongEmailSchema.optional(),
  newPassword: z
    .string()
    .min(9, '新密碼長度至少需 9 個字元')
    .max(100, '新密碼長度不得超過 100 個字元')
    .regex(/[A-Za-z]/, '新密碼必須包含至少一個英文字母')
    .regex(/[A-Z]/, '新密碼必須包含至少一個英文大寫字母')
    .regex(/[a-z]/, '新密碼必須包含至少一個英文小寫字母')
    .regex(/[0-9]/, '新密碼必須包含至少一個數字'),
  verificationCode: z.string().trim().regex(/^\d{6,8}$/, '驗證碼格式不正確').optional(),
});

export const initializeFirstAdminSchema = z.object({
  email: strongEmailSchema.optional(),
  displayName: displayNameSchema.optional(),
});

export const startGoogleLinkSchema = z.object({
  currentPassword: z.string().min(1).optional(),
  verificationCode: z.string().trim().regex(/^\d{6,8}$/, '驗證碼格式不正確').optional(),
  returnTo: z.string().trim().max(120).optional(),
});

export const updateLegalIdentitySchema = z.object({
  legalName: z
    .string()
    .trim()
    .min(2, '真實姓名至少需 2 個字元')
    .max(80, '真實姓名長度不得超過 80 個字元')
    .regex(/^[^\x00-\x1f\x7f<>]+$/, '真實姓名不可包含控制符號或尖括號')
    .nullable(),
});

export const logoutAllSchema = z.object({
  includeCurrent: z.boolean().optional().default(false),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type VerifyEmailInput = z.infer<typeof verifyEmailSchema>;
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
export type ResetPasswordWithCodeInput = z.infer<typeof resetPasswordWithCodeSchema>;
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type CompleteOnboardingProfileInput = z.infer<typeof completeOnboardingProfileSchema>;
export type UpdateSensitiveProfileInput = z.infer<typeof updateSensitiveProfileSchema>;
export type UpdateLegalIdentityInput = z.infer<typeof updateLegalIdentitySchema>;
export type LogoutAllInput = z.infer<typeof logoutAllSchema>;
export type ConfirmEmailChangeInput = z.infer<typeof confirmEmailChangeSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
export type StartGoogleLinkInput = z.infer<typeof startGoogleLinkSchema>;
export type VerificationPurpose = z.infer<typeof verificationPurposeSchema>;
