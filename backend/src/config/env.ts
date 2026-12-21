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

export function resolveSafeCookieDomain(rawDomain?: string): string | undefined {
  if (!rawDomain || typeof rawDomain !== 'string') return undefined;
  const normalized = rawDomain.trim().replace(/^\./, '').toLowerCase();
  if (!normalized || normalized === 'localhost' || normalized === '127.0.0.1' || normalized === '::1') {
    return undefined;
  }
  return rawDomain.trim();
}

export function resolveEffectiveCookieSameSite(
  explicitValue: unknown,
  nodeEnv: unknown,
  frontendUrl?: unknown
): 'lax' | 'none' | 'strict' {
  const cleaned = typeof explicitValue === 'string' ? explicitValue.trim().toLowerCase() : '';
  if (cleaned === 'lax' || cleaned === 'none' || cleaned === 'strict') {
    return cleaned;
  }
  const envName = typeof nodeEnv === 'string' ? nodeEnv.trim().toLowerCase() : 'development';
  const feStr = typeof frontendUrl === 'string' ? frontendUrl.trim().toLowerCase() : '';
  if (envName === 'production' && feStr.startsWith('https://')) {
    return 'none';
  }
  return 'lax';
}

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

  PORT: z.coerce.number().int().min(1).max(65535).default(4001),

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

  COOKIE_DOMAIN: z.preprocess(
    (v) => (typeof v === 'string' ? resolveSafeCookieDomain(v) : undefined),
    z.string().optional()
  ),

  COOKIE_SAME_SITE: z.preprocess(
    (v) =>
      resolveEffectiveCookieSameSite(
        v,
        process.env.NODE_ENV,
        process.env.FRONTEND_URL
      ),
    z.enum(['lax', 'none', 'strict'])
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

  SUPABASE_STORAGE_AUTHORIZATION_JWT: optionalTrimmedString,

  TEACHER_DOCS_BUCKET: z.preprocess(
    (v) => (typeof v === 'string' ? (v.trim() === '' ? undefined : v.trim()) : v),
    z.string().min(1).max(100).default('teacher-verification-docs')
  ),

  LEARNING_RESOURCES_BUCKET: z.preprocess(
    (v) => (typeof v === 'string' ? (v.trim() === '' ? undefined : v.trim()) : v),
    z.string().min(1).max(100).default('learning-resources')
  ),

  RESOURCE_LOCAL_FALLBACK: z.preprocess(
    (v) => (typeof v === 'string' ? v.trim().toLowerCase() !== 'false' : v === undefined ? true : Boolean(v)),
    z.boolean().default(true)
  ),

  AVATAR_STORAGE_BUCKET: z.preprocess(
    (v) => (typeof v === 'string' ? (v.trim() === '' ? undefined : v.trim()) : v),
    z.string().min(1).max(100).default('user-avatars')
  ),

  EMAIL_SERVICE_URL: optionalTrimmedString,

  EMAIL_SERVICE_API_KEY: optionalTrimmedString,

  VERIFICATION_CODE_PEPPER: optionalTrimmedString,

  VERIFICATION_CODE_LENGTH: z.coerce.number().int().min(6).max(8).default(6),

  OTP_EXPIRES_MINUTES: z.coerce.number().int().min(1).max(30).default(15),

  OTP_IP_HOURLY_CAP: z.coerce.number().int().min(5).max(500).default(25),

  GOOGLE_CLIENT_ID: optionalTrimmedString,

  GOOGLE_CLIENT_SECRET: optionalTrimmedString,

  GOOGLE_CALLBACK_URL: optionalTrimmedString,

  SYNC_ENV_NAME: z.preprocess(
    (v) => (typeof v === 'string' ? (v.trim() === '' ? undefined : v.trim().toLowerCase()) : v),
    z.enum(['local', 'staging', 'production']).default('local')
  ),

  SYNC_SHARED_SECRET: optionalTrimmedString,

  SYNC_PEER_API_URL: optionalTrimmedString,

  ADMIN_BOOTSTRAP_ENABLED: z.preprocess(
    (v) => (typeof v === 'string' ? v.trim().toLowerCase() === 'true' : Boolean(v)),
    z.boolean().default(false)
  ),

  ADMIN_BOOTSTRAP_EMAIL: optionalLowerTrimmedString,

  ADMIN_BOOTSTRAP_PASSWORD: optionalTrimmedString,

  ADMIN_BOOTSTRAP_DISPLAY_NAME: optionalTrimmedString,

  ADMIN_BOOTSTRAP_TOKEN: optionalTrimmedString,

  // Google Cloud Storage Backup & Secret Manager (disabled by default until GCP project is provisioned)
  GCS_BACKUP_ENABLED: z.preprocess(
    (v) => (typeof v === 'string' ? v.trim().toLowerCase() === 'true' : Boolean(v)),
    z.boolean().default(false)
  ),

  GCS_READ_FALLBACK_ENABLED: z.preprocess(
    (v) => (typeof v === 'string' ? v.trim().toLowerCase() === 'true' : Boolean(v)),
    z.boolean().default(false)
  ),

  GCS_PROJECT_ID: optionalTrimmedString,

  GCS_BUCKET: optionalTrimmedString,

  GCP_WORKLOAD_IDENTITY_PROVIDER: optionalTrimmedString,

  GCP_SERVICE_ACCOUNT_EMAIL: optionalTrimmedString,

  GCP_SECRET_MANAGER_ENABLED: z.preprocess(
    (v) => (typeof v === 'string' ? v.trim().toLowerCase() === 'true' : Boolean(v)),
    z.boolean().default(false)
  ),

  GCP_SECRET_MANAGER_PROJECT_ID: optionalTrimmedString,

  GEMINI_API_KEY: optionalTrimmedString,

  GEMINI_IMAGE_PROVIDER: z.preprocess(
    (v) => (typeof v === 'string' && v.trim() ? v.trim().toLowerCase() : 'google-gemini'),
    z.string().default('google-gemini')
  ),

  GEMINI_IMAGE_MODEL: z.preprocess(
    (v) => (typeof v === 'string' && v.trim() ? v.trim() : 'gemini-nano-banana-3'),
    z.string().default('gemini-nano-banana-3')
  ),

  GEMINI_IMAGE_ENABLED: z.preprocess(
    (v) => (typeof v === 'string' ? v.trim().toLowerCase() === 'true' : Boolean(v)),
    z.boolean().default(false)
  ),

  GEMINI_IMAGE_MAX_OUTPUT_SIZE: z.enum(['1K', '2K', '4K']).default('2K'),

  GEMINI_IMAGE_TIMEOUT: z.coerce.number().int().min(5000).max(120000).default(45000),

  GEMINI_IMAGE_MAX_CONCURRENCY: z.coerce.number().int().min(1).max(20).default(3),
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

    const parsedOrigins = config.CORS_ORIGIN.split(',')
      .map((entry) => entry.trim().replace(/\/+$/, ''))
      .filter(Boolean);
    if (parsedOrigins.length === 0) {
      throw new Error('CORS_ORIGIN must specify at least one valid HTTPS origin.');
    }
    for (const originEntry of parsedOrigins) {
      const parsedOriginUrl = new URL(originEntry);
      if (parsedOriginUrl.protocol !== 'https:') {
        throw new Error('CORS_ORIGIN must use HTTPS in production');
      }
      if (parsedOriginUrl.origin !== originEntry) {
        throw new Error('CORS_ORIGIN must contain only an origin, without a path.');
      }
    }

    const parsedFrontendUrl = new URL(config.FRONTEND_URL);
    if (parsedFrontendUrl.protocol !== 'https:') {
      throw new Error('FRONTEND_URL must use HTTPS in production');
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

    validateGoogleOAuthConfig(config, { requireHttps: true });

    if (config.GOOGLE_CALLBACK_URL) {
      const googleCallbackUrl = new URL(config.GOOGLE_CALLBACK_URL);
      if (isStagingContext && blockedProdHosts.has(googleCallbackUrl.hostname.toLowerCase())) {
        throw new Error(
          'Staging GOOGLE_CALLBACK_URL cannot point to a Production origin (AUTH-03).'
        );
      }
    }

    if (isStagingContext) {
      const frontendUrl = new URL(config.FRONTEND_URL);
      if (blockedProdHosts.has(frontendUrl.hostname.toLowerCase())) {
        throw new Error('Staging FRONTEND_URL cannot point to a Production origin (AUTH-03).');
      }
      for (const corsEntry of config.CORS_ORIGIN.split(',').map((s) => s.trim()).filter(Boolean)) {
        const parsedCors = new URL(corsEntry);
        if (blockedProdHosts.has(parsedCors.hostname.toLowerCase())) {
          throw new Error('Staging CORS_ORIGIN cannot point to a Production origin (AUTH-03).');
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

export interface EnvironmentIdentitySummary {
  environmentProfile: 'local-development' | 'staging' | 'production' | 'test';
  dbTarget:
    | 'local-docker'
    | 'test-postgres'
    | 'supabase-staging'
    | 'supabase-production'
    | 'render-postgres'
    | 'unknown';
  dbHost: string | null;
  dbPort: string | null;
  dbName: string | null;
  supabaseProjectRef: string | null;
  emailProvider: string;
  gasEnvironment: string | null;
}

const CLOUD_ORIGIN_BLOCKED_IN_LOCAL_DEV = new Set([
  'code-to-know-web.onrender.com',
  'code-to-know-api.onrender.com',
  'code-to-know-staging-web.onrender.com',
  'code-to-know-staging-api.onrender.com',
  'codetoknow.tw',
  'www.codetoknow.tw',
]);

export function resolveEnvironmentIdentitySummary(
  runtimeConfig: typeof config = config
): EnvironmentIdentitySummary {
  let dbHost: string | null = null;
  let dbPort: string | null = null;
  let dbName: string | null = null;
  let supabaseProjectRef: string | null = runtimeConfig.STAGING_SUPABASE_PROJECT_REF?.toLowerCase() || null;
  let dbTarget: EnvironmentIdentitySummary['dbTarget'] = 'unknown';

  try {
    const parsedDb = new URL(runtimeConfig.DATABASE_URL);
    dbHost = parsedDb.hostname.toLowerCase();
    dbPort = parsedDb.port || '5432';
    dbName = parsedDb.pathname.replace(/^\//, '').split('/')[0] || null;

    if (dbHost === 'localhost' || dbHost === '127.0.0.1' || dbHost === '::1') {
      dbTarget =
        runtimeConfig.NODE_ENV === 'test' || dbName === 'code_to_know_test'
          ? 'test-postgres'
          : 'local-docker';
    } else if (dbHost.endsWith('.render.com') || /^dpg-[a-z0-9]+(-a)?$/.test(dbHost)) {
      dbTarget = 'render-postgres';
    } else if (dbHost.endsWith('.supabase.co') || dbHost.endsWith('.supabase.com')) {
      const directMatch = dbHost.match(/^db\.([a-z0-9]{12,32})\.supabase\.co$/);
      if (directMatch) {
        supabaseProjectRef = directMatch[1];
      } else if (parsedDb.username) {
        const parts = decodeURIComponent(parsedDb.username).split('.');
        if (parts.length === 2 && /^[a-z0-9]{12,32}$/i.test(parts[1])) {
          supabaseProjectRef = parts[1].toLowerCase();
        }
      }
      dbTarget =
        supabaseProjectRef === 'ypibmyfxfhsyfdwxprpi'
          ? 'supabase-production'
          : 'supabase-staging';
    }
  } catch {
    // Keep non-fatal fallback summary when URL cannot be parsed
  }

  let environmentProfile: EnvironmentIdentitySummary['environmentProfile'] = 'local-development';
  if (runtimeConfig.NODE_ENV === 'test') {
    environmentProfile = 'test';
  } else if (runtimeConfig.NODE_ENV === 'production') {
    const isStaging = Boolean(
      runtimeConfig.STAGING_SUPABASE_PROJECT_REF ||
        runtimeConfig.GAS_ENVIRONMENT === 'staging' ||
        dbTarget === 'supabase-staging' ||
        dbTarget === 'render-postgres'
    );
    environmentProfile = isStaging ? 'staging' : 'production';
  }

  const emailProvider =
    runtimeConfig.EMAIL_PROVIDER ??
    (runtimeConfig.NODE_ENV === 'production' ? 'disabled' : 'console');

  return {
    environmentProfile,
    dbTarget,
    dbHost,
    dbPort,
    dbName,
    supabaseProjectRef,
    emailProvider,
    gasEnvironment: runtimeConfig.GAS_ENVIRONMENT ?? null,
  };
}

export function validateGoogleOAuthConfig(
  runtimeConfig: Pick<
    typeof config,
    'GOOGLE_CLIENT_ID' | 'GOOGLE_CLIENT_SECRET' | 'GOOGLE_CALLBACK_URL'
  >,
  options: { requireHttps?: boolean } = {}
): void {
  const hasId = Boolean(runtimeConfig.GOOGLE_CLIENT_ID?.trim());
  const hasSecret = Boolean(runtimeConfig.GOOGLE_CLIENT_SECRET?.trim());
  const hasCallback = Boolean(runtimeConfig.GOOGLE_CALLBACK_URL?.trim());

  if (!hasId && !hasSecret && !hasCallback) {
    return;
  }

  const missing: string[] = [];
  if (!hasId) missing.push('GOOGLE_CLIENT_ID');
  if (!hasSecret) missing.push('GOOGLE_CLIENT_SECRET');
  if (!hasCallback) missing.push('GOOGLE_CALLBACK_URL');
  if (missing.length > 0) {
    throw new Error(
      `Incomplete Google OAuth configuration. Missing required variables: ${missing.join(', ')}.`
    );
  }

  const parsedCallback = new URL(runtimeConfig.GOOGLE_CALLBACK_URL!.trim());
  if (options.requireHttps) {
    if (parsedCallback.protocol !== 'https:') {
      throw new Error('GOOGLE_CALLBACK_URL must use HTTPS in production.');
    }
  } else if (!['http:', 'https:'].includes(parsedCallback.protocol)) {
    throw new Error('GOOGLE_CALLBACK_URL must use http or https protocol.');
  }

  if (parsedCallback.search || parsedCallback.hash) {
    throw new Error('GOOGLE_CALLBACK_URL must not contain query parameters or URL fragments.');
  }

  const normalizedPath = parsedCallback.pathname.replace(/\/+$/, '');
  if (normalizedPath !== '/api/auth/google/callback') {
    throw new Error('GOOGLE_CALLBACK_URL path must end with /api/auth/google/callback.');
  }
}

export function validateDevelopmentEnvironmentConsistency(runtimeConfig: typeof config): void {
  if (runtimeConfig.NODE_ENV !== 'development') {
    return;
  }

  validateGoogleOAuthConfig(runtimeConfig, { requireHttps: false });

  if (runtimeConfig.STAGING_SUPABASE_PROJECT_REF) {
    throw new Error(
      'STAGING_SUPABASE_PROJECT_REF cannot be set when NODE_ENV=development (cross-environment mix blocked).'
    );
  }

  if (runtimeConfig.GAS_ENVIRONMENT === 'production' || runtimeConfig.GAS_ENVIRONMENT === 'staging') {
    throw new Error(
      `Local development cannot use GAS_ENVIRONMENT=${runtimeConfig.GAS_ENVIRONMENT}; use staging/production only in deployed environments.`
    );
  }

  const dbLower = runtimeConfig.DATABASE_URL.toLowerCase();
  if (
    dbLower.includes('ypibmyfxfhsyfdwxprpi') ||
    dbLower.includes('supabase.co') ||
    dbLower.includes('pooler.supabase.com')
  ) {
    throw new Error(
      'Local development DATABASE_URL cannot point to Supabase Staging or Production.'
    );
  }

  for (const [label, rawValue] of [
    ['FRONTEND_URL', runtimeConfig.FRONTEND_URL],
    ['CORS_ORIGIN', runtimeConfig.CORS_ORIGIN],
    ...(runtimeConfig.EMAIL_APP_BASE_URL
      ? [['EMAIL_APP_BASE_URL', runtimeConfig.EMAIL_APP_BASE_URL] as const]
      : []),
    ...(runtimeConfig.GOOGLE_CALLBACK_URL
      ? [['GOOGLE_CALLBACK_URL', runtimeConfig.GOOGLE_CALLBACK_URL] as const]
      : []),
  ] as const) {
    for (const entry of rawValue.split(',').map((s) => s.trim()).filter(Boolean)) {
      const parsedOrigin = new URL(entry);
      if (CLOUD_ORIGIN_BLOCKED_IN_LOCAL_DEV.has(parsedOrigin.hostname.toLowerCase())) {
        throw new Error(
          `Local development ${label} (${parsedOrigin.hostname}) cannot point to deployed Staging or Production origins.`
        );
      }
    }
  }

  if (runtimeConfig.EMAIL_PROVIDER === 'gas' || runtimeConfig.EMAIL_PROVIDER === 'gmail_oauth') {
    if (runtimeConfig.EMAIL_FROM.toLowerCase() !== DESIGNATED_OFFICIAL_EMAIL_FROM) {
      throw new Error(
        `Local development EMAIL_FROM must equal the official designated address (${DESIGNATED_OFFICIAL_EMAIL_FROM}).`
      );
    }
    if (
      runtimeConfig.GMAIL_SENDER_EMAIL &&
      runtimeConfig.GMAIL_SENDER_EMAIL.toLowerCase() !== DESIGNATED_OFFICIAL_EMAIL_FROM
    ) {
      throw new Error(
        `Local development GMAIL_SENDER_EMAIL must equal the official designated address (${DESIGNATED_OFFICIAL_EMAIL_FROM}).`
      );
    }
    if (
      runtimeConfig.GAS_EXPECTED_SENDER_EMAIL &&
      runtimeConfig.GAS_EXPECTED_SENDER_EMAIL.toLowerCase() !== DESIGNATED_OFFICIAL_EMAIL_FROM
    ) {
      throw new Error(
        `Local development GAS_EXPECTED_SENDER_EMAIL must equal ${DESIGNATED_OFFICIAL_EMAIL_FROM}.`
      );
    }
  }
}

if (config.NODE_ENV === 'development') {
  try {
    validateDevelopmentEnvironmentConsistency(config);
  } catch (error) {
    console.error(
      'Invalid development environment configuration:',
      error instanceof Error ? error.message : 'Unknown configuration error'
    );
    process.exit(1);
  }
}

export const env = config;
