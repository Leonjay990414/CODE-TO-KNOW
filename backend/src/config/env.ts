import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

export const DESIGNATED_OFFICIAL_EMAIL_FROM = 'codetoknow.notification@gmail.com';
export const DESIGNATED_OFFICIAL_SENDER_NAME = 'CODE TO KNOW';

const lowerTrimmedString = z.preprocess(
  (v) => (typeof v === 'string' ? v.trim().toLowerCase() : v),
  z.string()
);

const trimmedString = z.preprocess(
  (v) => (typeof v === 'string' ? v.trim() : v),
  z.string()
);

const optionalTrimmedString = z.preprocess(
  (v) => (typeof v === 'string' ? (v.trim() === '' ? undefined : v.trim()) : v),
  z.string().optional()
);

const optionalLowerTrimmedString = z.preprocess(
  (v) => (typeof v === 'string' ? (v.trim() === '' ? undefined : v.trim().toLowerCase()) : v),
  z.string().optional()
);

const envSchema = z.object({
  NODE_ENV: z.preprocess(
    (v) => (typeof v === 'string' ? v.trim().toLowerCase() : v),
    z.enum(['development', 'production', 'test']).default('development')
  ),

  PORT: z.coerce.number().int().min(1).max(65535).default(4000),

  DATABASE_URL: z.preprocess(
    (v) => (typeof v === 'string' ? v.trim() : v),
    z
      .string()
      .min(1)
      .default('postgresql://codetoknow:codetoknow_secret@127.0.0.1:5432/code_to_know?schema=public')
  ),

  SESSION_SECRET: z.preprocess(
    (v) => (typeof v === 'string' ? v.trim() : v),
    z
      .string()
      .min(16)
      .default('dev-insecure-session-secret-must-be-changed-in-production-min32')
  ),

  BCRYPT_ROUNDS: z.coerce.number().int().min(10).max(14).default(12),

  CORS_ORIGIN: z.preprocess(
    (v) => (typeof v === 'string' ? v.trim().replace(/\/+$/, '') : v),
    z.string().default('http://localhost:3000')
  ),

  FRONTEND_URL: z.preprocess(
    (v) => (typeof v === 'string' ? v.trim().replace(/\/+$/, '') : v),
    z.string().default('http://localhost:3000')
  ),

  COOKIE_DOMAIN: optionalTrimmedString,

  COOKIE_SAME_SITE: z.preprocess(
    (v) => (typeof v === 'string' ? v.trim().toLowerCase() : v),
    z.enum(['lax', 'none', 'strict']).default('lax')
  ),

  EMAIL_FROM: lowerTrimmedString
    .pipe(z.string().email())
    .default(DESIGNATED_OFFICIAL_EMAIL_FROM),

  EMAIL_PROVIDER: z.preprocess(
    (v) => (typeof v === 'string' ? (v.trim() === '' ? undefined : v.trim().toLowerCase()) : v),
    z.enum(['disabled', 'console', 'mock', 'gas', 'gmail_oauth']).optional()
  ),

  GAS_ENVIRONMENT: z.preprocess(
    (v) => (typeof v === 'string' ? (v.trim() === '' ? undefined : v.trim().toLowerCase()) : v),
    z.enum(['staging', 'production', 'development', 'test']).optional()
  ),

  GAS_WEBHOOK_URL: optionalTrimmedString,

  GAS_HMAC_SECRET: optionalTrimmedString,

  GAS_REQUEST_TIMEOUT_MS: z.coerce.number().int().min(1000).max(30000).default(12000),

  GMAIL_OAUTH_CLIENT_ID: optionalTrimmedString,

  GMAIL_OAUTH_CLIENT_SECRET: optionalTrimmedString,

  GMAIL_OAUTH_REFRESH_TOKEN: optionalTrimmedString,

  GMAIL_SENDER_EMAIL: optionalLowerTrimmedString,

  GMAIL_SENDER_NAME: z.preprocess(
    (v) => (typeof v === 'string' ? (v.trim() === '' ? undefined : v.trim()) : v),
    z.string().min(1).max(120).default(DESIGNATED_OFFICIAL_SENDER_NAME)
  ),

  GAS_EXPECTED_SENDER_EMAIL: optionalLowerTrimmedString,

  GMAIL_REQUEST_TIMEOUT_MS: z.coerce.number().int().min(1000).max(30000).default(12000),

  EMAIL_QUEUE_SWEEP_INTERVAL_MS: z.coerce.number().int().min(0).max(3600000).default(0),

  EMAIL_APP_BASE_URL: optionalTrimmedString,

  EMAIL_DAILY_SOFT_LIMIT: z.coerce.number().int().min(1).max(1500).default(85),

  EMAIL_MANDATORY_RESERVE: z.coerce.number().int().min(1).max(500).default(15),

  EMAIL_TEST_RECIPIENT_ALLOWLIST: optionalTrimmedString,

  SUPABASE_CA_CERT_PATH: optionalTrimmedString,

  STAGING_SUPABASE_PROJECT_REF: optionalTrimmedString,

  STAGING_SUPABASE_POOLER_HOST: optionalTrimmedString,

  SUPABASE_STORAGE_URL: optionalTrimmedString,

  SUPABASE_STORAGE_SERVICE_KEY: optionalTrimmedString,

  TEACHER_DOCS_BUCKET: z.preprocess(
    (v) => (typeof v === 'string' ? (v.trim() === '' ? undefined : v.trim()) : v),
    z.string().min(1).max(100).default('teacher-verification-docs')
  ),

  LEARNING_RESOURCES_BUCKET: z.preprocess(
    (v) => (typeof v === 'string' ? (v.trim() === '' ? undefined : v.trim()) : v),
    z.string().min(1).max(100).default('learning-resources')
  ),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const invalidKeys = Object.keys(parsed.error.flatten().fieldErrors);
  console.error(
    `[STARTUP CONFIG ERROR] Invalid environment variable format for keys: ${invalidKeys.join(', ') || 'unknown'}`
  );
  process.exit(1);
}

const config = parsed.data;

if (config.NODE_ENV === 'production') {
  const requiredVariables = [
    'DATABASE_URL',
    'SESSION_SECRET',
    'CORS_ORIGIN',
    'FRONTEND_URL',
  ];

  const missingVariables = requiredVariables.filter(
    (name) => !process.env[name]?.trim()
  );

  if (missingVariables.length > 0) {
    console.error(
      `Missing required production environment variables: ${missingVariables.join(', ')}`
    );
    process.exit(1);
  }

  if (
    config.SESSION_SECRET.length < 32 ||
    config.SESSION_SECRET.includes('dev-insecure')
  ) {
    console.error('Production SESSION_SECRET must be a secure secret of at least 32 characters.');
    process.exit(1);
  }

  if (
    config.STAGING_SUPABASE_PROJECT_REF &&
    config.STAGING_SUPABASE_PROJECT_REF.toLowerCase() === 'ypibmyfxfhsyfdwxprpi'
  ) {
    console.error(
      '[SECURITY CONFIG ERROR] STAGING_SUPABASE_PROJECT_REF cannot equal the Production project ref (AUTH-03).'
    );
    process.exit(1);
  }

  try {
    const databaseUrl = new URL(config.DATABASE_URL);

    if (
      !['postgres:', 'postgresql:'].includes(databaseUrl.protocol) ||
      ['localhost', '127.0.0.1', '::1'].includes(databaseUrl.hostname)
    ) {
      throw new Error('Invalid production database URL');
    }

    for (const [name, value] of [
      ['CORS_ORIGIN', config.CORS_ORIGIN],
      ['FRONTEND_URL', config.FRONTEND_URL],
    ] as const) {
      const url = new URL(value);

      if (url.protocol !== 'https:') {
        throw new Error(`${name} must use HTTPS in production`);
      }

      if (name === 'CORS_ORIGIN' && url.origin !== value) {
        throw new Error('CORS_ORIGIN must contain only an origin, without a path.');
      }
    }

    if (config.EMAIL_PROVIDER === 'gas' || config.EMAIL_PROVIDER === 'gmail_oauth') {
      if (config.EMAIL_FROM.toLowerCase() !== DESIGNATED_OFFICIAL_EMAIL_FROM) {
        throw new Error(
          `EMAIL_FROM must equal the official designated address (${DESIGNATED_OFFICIAL_EMAIL_FROM}).`
        );
      }
      if (
        config.GMAIL_SENDER_NAME !== DESIGNATED_OFFICIAL_SENDER_NAME ||
        /\bCHUANG\b/i.test(config.GMAIL_SENDER_NAME)
      ) {
        throw new Error(
          `GMAIL_SENDER_NAME must equal "${DESIGNATED_OFFICIAL_SENDER_NAME}".`
        );
      }
      if (
        config.GAS_EXPECTED_SENDER_EMAIL &&
        config.GAS_EXPECTED_SENDER_EMAIL.toLowerCase() !== DESIGNATED_OFFICIAL_EMAIL_FROM
      ) {
        throw new Error(
          `GAS_EXPECTED_SENDER_EMAIL must equal ${DESIGNATED_OFFICIAL_EMAIL_FROM}.`
        );
      }
    }

    if (config.EMAIL_PROVIDER === 'gas') {
      if (!config.GAS_ENVIRONMENT) {
        throw new Error(
          'GAS_ENVIRONMENT is required when EMAIL_PROVIDER=gas (never inferred from NODE_ENV).'
        );
      }
      if (config.STAGING_SUPABASE_PROJECT_REF && config.GAS_ENVIRONMENT !== 'staging') {
        throw new Error(
          'Staging environment must set GAS_ENVIRONMENT=staging when EMAIL_PROVIDER=gas (AUTH-03).'
        );
      }
      if (!config.GAS_WEBHOOK_URL) {
        throw new Error('GAS_WEBHOOK_URL is required when EMAIL_PROVIDER=gas.');
      }
      const gasUrl = new URL(config.GAS_WEBHOOK_URL);
      if (gasUrl.protocol !== 'https:') {
        throw new Error('GAS_WEBHOOK_URL must use HTTPS in production.');
      }
      if (
        !config.GAS_HMAC_SECRET ||
        config.GAS_HMAC_SECRET.length < 32 ||
        config.GAS_HMAC_SECRET.includes('dev-insecure')
      ) {
        throw new Error('GAS_HMAC_SECRET must be a secure secret of at least 32 characters when EMAIL_PROVIDER=gas.');
      }
      if (config.GAS_ENVIRONMENT === 'staging') {
        const allowlistEntries = (config.EMAIL_TEST_RECIPIENT_ALLOWLIST || '')
          .split(',')
          .map((item) => item.trim().toLowerCase())
          .filter((item) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(item));
        if (allowlistEntries.length === 0) {
          throw new Error(
            'EMAIL_TEST_RECIPIENT_ALLOWLIST must contain at least one valid email when GAS_ENVIRONMENT=staging (fail-closed).'
          );
        }
      }
    }

    if (config.EMAIL_PROVIDER === 'gmail_oauth') {
      if (
        !config.GMAIL_OAUTH_CLIENT_ID ||
        !config.GMAIL_OAUTH_CLIENT_SECRET ||
        !config.GMAIL_OAUTH_REFRESH_TOKEN ||
        !config.GMAIL_SENDER_EMAIL
      ) {
        throw new Error(
          'GMAIL_OAUTH_CLIENT_ID, GMAIL_OAUTH_CLIENT_SECRET, GMAIL_OAUTH_REFRESH_TOKEN, and GMAIL_SENDER_EMAIL are required when EMAIL_PROVIDER=gmail_oauth.'
        );
      }
      if (config.GMAIL_SENDER_EMAIL.toLowerCase() !== DESIGNATED_OFFICIAL_EMAIL_FROM) {
        throw new Error(
          `GMAIL_SENDER_EMAIL must equal the official designated address (${DESIGNATED_OFFICIAL_EMAIL_FROM}).`
        );
      }
    }

    const isStagingContext = Boolean(
      config.STAGING_SUPABASE_PROJECT_REF || config.GAS_ENVIRONMENT === 'staging'
    );
    const blockedProdHosts = new Set([
      'code-to-know-web.onrender.com',
      'code-to-know-api.onrender.com',
      'codetoknow.tw',
      'www.codetoknow.tw',
    ]);

    if (config.EMAIL_APP_BASE_URL) {
      const appBaseUrl = new URL(config.EMAIL_APP_BASE_URL);
      if (appBaseUrl.protocol !== 'https:') {
        throw new Error('EMAIL_APP_BASE_URL must use HTTPS in production.');
      }
      if (isStagingContext && blockedProdHosts.has(appBaseUrl.hostname.toLowerCase())) {
        throw new Error(
          'Staging EMAIL_APP_BASE_URL cannot point to a Production origin (AUTH-03).'
        );
      }
    }

    if (isStagingContext) {
      for (const [label, candidate] of [
        ['FRONTEND_URL', config.FRONTEND_URL],
        ['CORS_ORIGIN', config.CORS_ORIGIN],
      ] as const) {
        const parsedOrigin = new URL(candidate);
        if (blockedProdHosts.has(parsedOrigin.hostname.toLowerCase())) {
          throw new Error(`Staging ${label} cannot point to a Production origin (AUTH-03).`);
        }
      }
    }

    if (
      config.STAGING_SUPABASE_PROJECT_REF &&
      config.DATABASE_URL.toLowerCase().includes('ypibmyfxfhsyfdwxprpi')
    ) {
      throw new Error(
        'Staging DATABASE_URL cannot target the Production Supabase project (AUTH-03).'
      );
    }

    if (config.SUPABASE_STORAGE_URL) {
      const storageUrl = new URL(config.SUPABASE_STORAGE_URL);
      if (storageUrl.protocol !== 'https:') {
        throw new Error('SUPABASE_STORAGE_URL must use HTTPS in production.');
      }
      if (storageUrl.hostname.toLowerCase().includes('ypibmyfxfhsyfdwxprpi')) {
        throw new Error(
          'SUPABASE_STORAGE_URL cannot target the Production Supabase project (AUTH-03).'
        );
      }
    }
  } catch (error) {
    console.error(
      'Invalid production environment configuration:',
      error instanceof Error ? error.message : 'Unknown configuration error'
    );
    process.exit(1);
  }
}

export const env = config;
