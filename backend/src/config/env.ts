import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';

const zhiqEnvPath = path.resolve(process.cwd(), '.env.zhiq');
if (fs.existsSync(zhiqEnvPath)) {
  dotenv.config({ path: zhiqEnvPath, override: true });
} else {
  dotenv.config();
}

const databaseUrl = process.env.DATABASE_URL || '';
if (
  databaseUrl.includes('/code_to_know') ||
  databaseUrl.includes('ypibmyfxfhsyfdwxprpi') ||
  databaseUrl.includes('jgtmtlrckujfkcyoheqy')
) {
  throw new Error('SAFETY BLOCK: ZHIQ backend refuses to connect to legacy CODE TO KNOW database.');
}

export const env = {
  NODE_ENV: process.env.NODE_ENV || 'development',
  PORT: Number(process.env.PORT) || 4001,
  APP_URL: process.env.APP_URL || 'http://localhost:4001',
  FRONTEND_URL: process.env.FRONTEND_URL || 'http://localhost:3000',
  CORS_ORIGIN: process.env.CORS_ORIGIN || 'http://localhost:3000',
  DATABASE_URL: databaseUrl,
  SESSION_SECRET: process.env.SESSION_SECRET || 'zhiq-local-dev-session-secret-change-in-prod',
  CSRF_SECRET: process.env.CSRF_SECRET || 'zhiq-local-dev-csrf-secret-change-in-prod',
  APP_ENCRYPTION_KEY: process.env.APP_ENCRYPTION_KEY || 'zhiq-local-dev-encryption-key',
  GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID || '',
  GOOGLE_CLIENT_SECRET: process.env.GOOGLE_CLIENT_SECRET || '',
  GOOGLE_CALLBACK_URL:
    process.env.GOOGLE_CALLBACK_URL || 'http://localhost:4001/api/v1/auth/google/callback',
  RECAPTCHA_SECRET_KEY: process.env.RECAPTCHA_SECRET_KEY || '',
  RECAPTCHA_MIN_SCORE: Number(process.env.RECAPTCHA_MIN_SCORE) || 0.5,
  EMAIL_PROVIDER: process.env.EMAIL_PROVIDER || 'console',
  EMAIL_FROM: process.env.EMAIL_FROM || 'noreply@zhiq.local',
  SMTP_HOST: process.env.SMTP_HOST || '',
  SMTP_PORT: Number(process.env.SMTP_PORT) || 587,
  SMTP_USER: process.env.SMTP_USER || '',
  SMTP_PASSWORD: process.env.SMTP_PASSWORD || '',
  OPENAI_API_KEY: process.env.OPENAI_API_KEY || '',
  GEMINI_API_KEY: process.env.GEMINI_API_KEY || '',
  OLLAMA_BASE_URL: process.env.OLLAMA_BASE_URL || 'http://127.0.0.1:11434',
  OLLAMA_MODEL: process.env.OLLAMA_MODEL || 'qwen3:1.7b',
  SUPABASE_URL: process.env.SUPABASE_URL || '',
  SUPABASE_SECRET_KEY: process.env.SUPABASE_SECRET_KEY || '',
  ZHIQ_STORAGE_DIR: process.env.ZHIQ_STORAGE_DIR || './storage_zhiq',
};

export function getIntegrationStatus() {
  return {
    googleOAuth: Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET)
      ? 'CONFIGURED'
      : 'NEEDS_USER_ACTION',
    recaptcha: Boolean(env.RECAPTCHA_SECRET_KEY) ? 'CONFIGURED' : 'NEEDS_USER_ACTION',
    email:
      env.EMAIL_PROVIDER === 'smtp' && env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASSWORD
        ? 'CONFIGURED'
        : 'CONSOLE_LOCAL_ONLY',
    openai: Boolean(env.OPENAI_API_KEY) ? 'CONFIGURED' : 'NEEDS_USER_ACTION',
    gemini: Boolean(env.GEMINI_API_KEY) ? 'CONFIGURED' : 'NEEDS_USER_ACTION',
    ollama: Boolean(env.OLLAMA_BASE_URL) ? 'CONFIGURED' : 'NEEDS_USER_ACTION',
    supabaseStorage: Boolean(env.SUPABASE_URL && env.SUPABASE_SECRET_KEY)
      ? 'CONFIGURED'
      : 'LOCAL_DISK_FALLBACK',
  };
}
