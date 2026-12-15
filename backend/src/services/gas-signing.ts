import crypto from 'node:crypto';
import type { EmailNotificationCategory } from '@prisma/client';

export const GAS_SIGNING_VERSION = 'v1' as const;
export const DEFAULT_GAS_MAX_SKEW_MS = 300_000; // ±5 minutes

export const ALLOWED_EMAIL_TEMPLATE_CODES = [
  'VERIFICATION_CODE',
  'VERIFY_EMAIL',
  'PASSWORD_RESET',
  'PASSWORD_RESET_SUCCESS',
  'SECURITY_ALERT',
  'TEACHER_APPLICATION_SUBMITTED',
  'TEACHER_REVIEW_RESULT',
  'ADMIN_NOTIFICATION',
  'SYSTEM_ANNOUNCEMENT',
  'EXAM_PRACTICAL_REMINDER',
  'LEARNING_TASK',
] as const;

export type EmailTemplateCode = (typeof ALLOWED_EMAIL_TEMPLATE_CODES)[number];

export interface EmailTemplateDefinition {
  code: EmailTemplateCode;
  name: string;
  category: EmailNotificationCategory;
  isMandatory: boolean;
  priority: number;
  subjectTemplate: string;
  previewText: string;
}

export const EMAIL_TEMPLATE_DEFINITIONS: Record<EmailTemplateCode, EmailTemplateDefinition> = {
  VERIFICATION_CODE: {
    code: 'VERIFICATION_CODE',
    name: '安全驗證碼通知',
    category: 'EMAIL_VERIFICATION',
    isMandatory: true,
    priority: 10,
    subjectTemplate: '[碼上學 CODE TO KNOW] 您的安全驗證碼通知',
    previewText: '請於 15 分鐘內輸入 6 位數安全驗證碼完成帳號驗證。',
  },
  VERIFY_EMAIL: {
    code: 'VERIFY_EMAIL',
    name: '帳號電子郵件驗證信',
    category: 'EMAIL_VERIFICATION',
    isMandatory: true,
    priority: 10,
    subjectTemplate: '[碼上學 CODE TO KNOW] 請驗證您的電子郵件地址',
    previewText: '點擊驗證連結完成帳號電子郵件驗證（24 小時內有效）。',
  },
  PASSWORD_RESET: {
    code: 'PASSWORD_RESET',
    name: '忘記密碼重設郵件',
    category: 'PASSWORD_RESET',
    isMandatory: true,
    priority: 10,
    subjectTemplate: '[碼上學 CODE TO KNOW] 密碼重設要求通知',
    previewText: '我們收到您的密碼重設申請，連結將於 60 分鐘後失效。',
  },
  PASSWORD_RESET_SUCCESS: {
    code: 'PASSWORD_RESET_SUCCESS',
    name: '密碼重設成功通知',
    category: 'SECURITY_ALERT',
    isMandatory: true,
    priority: 10,
    subjectTemplate: '[碼上學 CODE TO KNOW] 密碼已成功更新通知',
    previewText: '您的帳號密碼已成功更新，請使用新密碼登入系統。',
  },
  SECURITY_ALERT: {
    code: 'SECURITY_ALERT',
    name: '帳號安全異動警示',
    category: 'SECURITY_ALERT',
    isMandatory: true,
    priority: 10,
    subjectTemplate: '[碼上學 CODE TO KNOW] 帳號安全異動通知',
    previewText: '您的帳號近期完成了重要安全變更，請確認是否為本人操作。',
  },
  TEACHER_APPLICATION_SUBMITTED: {
    code: 'TEACHER_APPLICATION_SUBMITTED',
    name: '教師身分申請送出回執',
    category: 'TEACHER_REVIEW',
    isMandatory: true,
    priority: 30,
    subjectTemplate: '[碼上學 CODE TO KNOW] 已收到您的教師資格申請',
    previewText: '我們已收到您的教師資格申請，審核完成後將寄信通知。',
  },
  TEACHER_REVIEW_RESULT: {
    code: 'TEACHER_REVIEW_RESULT',
    name: '教師資格審核結果通知',
    category: 'TEACHER_REVIEW',
    isMandatory: true,
    priority: 30,
    subjectTemplate: '[碼上學 CODE TO KNOW] 教師資格審核結果通知',
    previewText: '您的教師資格審核結果已出爐，請查看詳細說明。',
  },
  ADMIN_NOTIFICATION: {
    code: 'ADMIN_NOTIFICATION',
    name: '管理員系統通知',
    category: 'SYSTEM_ANNOUNCEMENT',
    isMandatory: true,
    priority: 20,
    subjectTemplate: '[碼上學 CODE TO KNOW] 管理員系統通知',
    previewText: '系統有一項待處理的管理員通知，請前往管理後台檢視。',
  },
  SYSTEM_ANNOUNCEMENT: {
    code: 'SYSTEM_ANNOUNCEMENT',
    name: '系統重要公告通知',
    category: 'SYSTEM_ANNOUNCEMENT',
    isMandatory: false,
    priority: 50,
    subjectTemplate: '[碼上學 CODE TO KNOW] 平台最新公告通知',
    previewText: '平台發布了一則最新公告，歡迎前往查看完整內容。',
  },
  EXAM_PRACTICAL_REMINDER: {
    code: 'EXAM_PRACTICAL_REMINDER',
    name: '模擬測驗與術科任務提醒',
    category: 'EXAM_REMINDER',
    isMandatory: false,
    priority: 50,
    subjectTemplate: '[碼上學 CODE TO KNOW] 模擬測驗／術科練習提醒',
    previewText: '您有新的模擬測驗或術科作業待完成。',
  },
  LEARNING_TASK: {
    code: 'LEARNING_TASK',
    name: '個人化學習任務摘要',
    category: 'LEARNING_TASK',
    isMandatory: false,
    priority: 80,
    subjectTemplate: '[碼上學 CODE TO KNOW] 本週學習任務與進度摘要',
    previewText: '查看您本週的學科與術科自主學習建議。',
  },
};

export function isAllowedTemplateCode(code: string): code is EmailTemplateCode {
  return (ALLOWED_EMAIL_TEMPLATE_CODES as readonly string[]).includes(code);
}

/**
 * Deterministic Canonical JSON serializer (recursively sorts object keys).
 * Must match gas/Security.gs canonicalizeJson() byte-for-byte.
 */
export function canonicalizeJson(value: unknown): string {
  if (value === null || value === undefined) {
    return 'null';
  }
  if (typeof value === 'boolean' || typeof value === 'number') {
    return JSON.stringify(value);
  }
  if (typeof value === 'string') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalizeJson(item)).join(',')}]`;
  }
  if (typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    const keys = Object.keys(obj)
      .filter((k) => obj[k] !== undefined)
      .sort();
    const entries = keys.map((k) => `${JSON.stringify(k)}:${canonicalizeJson(obj[k])}`);
    return `{${entries.join(',')}}`;
  }
  return 'null';
}

export function sha256Hex(input: string): string {
  return crypto.createHash('sha256').update(input, 'utf8').digest('hex');
}

export function hmacSha256Hex(secret: string, message: string): string {
  return crypto.createHmac('sha256', secret).update(message, 'utf8').digest('hex');
}

export function constantTimeHexEqual(a: string, b: string): boolean {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  if (a.length !== b.length || a.length === 0) return false;
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export interface GasSendPayload {
  action: 'send';
  to: string;
  templateCode: EmailTemplateCode;
  isMandatory: boolean;
  category: EmailNotificationCategory;
  subject?: string;
  variables: Record<string, string | number | boolean>;
}

export interface GasHealthPayload {
  action: 'health';
}

export type GasRequestPayload = GasSendPayload | GasHealthPayload;

export interface SignedGasEnvelope<T extends GasRequestPayload = GasRequestPayload> {
  version: typeof GAS_SIGNING_VERSION;
  environment: string;
  timestamp: number;
  jobId: string;
  nonce: string;
  payload: T;
  signature: string;
}

export function buildGasCanonicalString(params: {
  version: string;
  environment: string;
  timestamp: number;
  jobId: string;
  nonce: string;
  payload: unknown;
}): string {
  const payloadHash = sha256Hex(canonicalizeJson(params.payload));
  return `${params.version}|${params.environment}|${params.timestamp}|${params.jobId}|${params.nonce}|${payloadHash}`;
}

export function signGasRequest<T extends GasRequestPayload>(params: {
  environment: string;
  jobId: string;
  nonce?: string;
  timestamp?: number;
  payload: T;
  secret: string;
}): SignedGasEnvelope<T> {
  const timestamp = params.timestamp ?? Date.now();
  const nonce = params.nonce ?? crypto.randomBytes(16).toString('hex');
  const canonical = buildGasCanonicalString({
    version: GAS_SIGNING_VERSION,
    environment: params.environment,
    timestamp,
    jobId: params.jobId,
    nonce,
    payload: params.payload,
  });
  const signature = hmacSha256Hex(params.secret, canonical);

  return {
    version: GAS_SIGNING_VERSION,
    environment: params.environment,
    timestamp,
    jobId: params.jobId,
    nonce,
    payload: params.payload,
    signature,
  };
}

export function verifyGasRequestSignature(params: {
  envelope: Partial<SignedGasEnvelope>;
  secret: string;
  expectedEnvironment?: string;
  nowMs?: number;
  maxSkewMs?: number;
}): { ok: true } | { ok: false; errorCode: string } {
  const { envelope, secret, expectedEnvironment, nowMs = Date.now(), maxSkewMs = DEFAULT_GAS_MAX_SKEW_MS } = params;

  if (!envelope || envelope.version !== GAS_SIGNING_VERSION) {
    return { ok: false, errorCode: 'INVALID_VERSION' };
  }
  if (expectedEnvironment && envelope.environment !== expectedEnvironment) {
    return { ok: false, errorCode: 'ENVIRONMENT_MISMATCH' };
  }
  if (typeof envelope.timestamp !== 'number' || !Number.isFinite(envelope.timestamp)) {
    return { ok: false, errorCode: 'INVALID_TIMESTAMP' };
  }
  if (Math.abs(nowMs - envelope.timestamp) > maxSkewMs) {
    return { ok: false, errorCode: 'TIMESTAMP_OUT_OF_WINDOW' };
  }
  if (!envelope.jobId || typeof envelope.jobId !== 'string' || !envelope.nonce || typeof envelope.nonce !== 'string') {
    return { ok: false, errorCode: 'MISSING_REPLAY_FIELDS' };
  }
  if (!envelope.signature || typeof envelope.signature !== 'string') {
    return { ok: false, errorCode: 'INVALID_SIGNATURE' };
  }
  if (!envelope.payload || typeof envelope.payload !== 'object') {
    return { ok: false, errorCode: 'INVALID_PAYLOAD' };
  }

  const canonical = buildGasCanonicalString({
    version: envelope.version,
    environment: envelope.environment || '',
    timestamp: envelope.timestamp,
    jobId: envelope.jobId,
    nonce: envelope.nonce,
    payload: envelope.payload,
  });
  const expectedSig = hmacSha256Hex(secret, canonical);
  if (!constantTimeHexEqual(expectedSig, envelope.signature)) {
    return { ok: false, errorCode: 'INVALID_SIGNATURE' };
  }

  return { ok: true };
}
