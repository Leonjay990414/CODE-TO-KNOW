/**
 * 資料庫連線安全校驗模組 (Database Connection Safety & URL Validation)
 * 供 Prisma CLI Config、Runtime Database Config 及整合測試共同遵守
 */

export const ALLOWED_TEST_HOSTS = ['localhost', '127.0.0.1'] as const;
export const ALLOWED_TEST_DB_NAMES = ['code_to_know_test'] as const;
export const ALLOWED_ISOLATED_TEST_PORTS = ['5434'] as const;
export const ALLOWED_ISOLATED_TEST_ROLES = ['c2k_test_app_runtime'] as const;
export const ALLOWED_DEV_HOSTS = ['localhost', '127.0.0.1'] as const;
export const ALLOWED_DEV_DB_NAMES = ['code_to_know'] as const;

/**
 * Supabase 雲端專案白名單定義：
 * 針對 CODE TO KNOW 專案 (Project Ref: ypibmyfxfhsyfdwxprpi, 區域: aws-0-ap-southeast-2)
 * 嚴禁使用任意 *.supabase.co 或 *.supabase.com，杜絕類似網域攻擊或跨專案資料串接
 */
export const APPROVED_PROD_PROJECT_REF = 'ypibmyfxfhsyfdwxprpi';
export const APPROVED_PROD_POOLER_HOST = 'aws-0-ap-southeast-2.pooler.supabase.com';
export const APPROVED_CLOUD_DB_NAME = 'postgres';
export const APPROVED_PROD_RUNTIME_ROLE = 'app_runtime';
export const APPROVED_PROD_MIGRATION_ROLE = 'migration_admin';

export const SUPABASE_PROJECT_REF_REGEX = /^[a-z0-9]{12,32}$/;
export const SUPABASE_POOLER_HOST_REGEX = /^aws-[0-9]+-[a-z0-9-]+\.pooler\.supabase\.com$/;

/**
 * 讀取並驗證獨立 Supabase Staging Project Ref（來自環境變數 STAGING_SUPABASE_PROJECT_REF）。
 * - 未設定時回傳 null（維持 Production 白名單模式）。
 * - 若與 Production Ref (ypibmyfxfhsyfdwxprpi) 相同，立即拋錯阻斷（AUTH-03 永久紅線）。
 */
export function getApprovedStagingProjectRef(): string | null {
  const raw = process.env.STAGING_SUPABASE_PROJECT_REF?.trim();
  if (!raw) {
    return null;
  }

  const normalized = raw.toLowerCase();
  if (normalized === APPROVED_PROD_PROJECT_REF) {
    throw new Error(
      `[STAGING CONFIG ERROR] STAGING_SUPABASE_PROJECT_REF cannot equal the Production project ref '${APPROVED_PROD_PROJECT_REF}' (AUTH-03).`
    );
  }

  if (!SUPABASE_PROJECT_REF_REGEX.test(normalized)) {
    throw new Error(
      '[STAGING CONFIG ERROR] Invalid STAGING_SUPABASE_PROJECT_REF format (expected 12-32 lowercase alphanumeric characters).'
    );
  }

  return normalized;
}

/**
 * 讀取並驗證選配之 Staging Supabase Pooler 主機（STAGING_SUPABASE_POOLER_HOST）。
 */
export function getApprovedStagingPoolerHost(): string | null {
  const raw = process.env.STAGING_SUPABASE_POOLER_HOST?.trim();
  if (!raw) {
    return null;
  }

  const normalized = raw.toLowerCase();
  if (!SUPABASE_POOLER_HOST_REGEX.test(normalized)) {
    throw new Error(
      `[STAGING CONFIG ERROR] Invalid STAGING_SUPABASE_POOLER_HOST '${normalized}'. Must match official Supabase pooler format (aws-<n>-<region>.pooler.supabase.com).`
    );
  }

  return normalized;
}

interface ApprovedSupabaseTarget {
  mode: 'production' | 'staging';
  projectRef: string;
  directHost: string;
  poolerHostDescription: string;
  isApprovedPoolerHost: (hostname: string) => boolean;
}

function resolveApprovedSupabaseTarget(): ApprovedSupabaseTarget {
  const stagingRef = getApprovedStagingProjectRef();
  if (stagingRef) {
    const explicitPooler = getApprovedStagingPoolerHost();
    return {
      mode: 'staging',
      projectRef: stagingRef,
      directHost: `db.${stagingRef}.supabase.co`,
      poolerHostDescription: explicitPooler || 'aws-<n>-<region>.pooler.supabase.com',
      isApprovedPoolerHost: (host: string) =>
        explicitPooler ? host === explicitPooler : SUPABASE_POOLER_HOST_REGEX.test(host),
    };
  }

  return {
    mode: 'production',
    projectRef: APPROVED_PROD_PROJECT_REF,
    directHost: `db.${APPROVED_PROD_PROJECT_REF}.supabase.co`,
    poolerHostDescription: APPROVED_PROD_POOLER_HOST,
    isApprovedPoolerHost: (host: string) => host === APPROVED_PROD_POOLER_HOST,
  };
}

/**
 * 檢查 Supabase 連線主機或使用者名稱是否指向正式環境專案代碼 (AUTH-03 檢查用)
 */
function targetsProductionSupabaseRef(hostname: string, username: string): boolean {
  const lowerHost = hostname.toLowerCase();
  if (lowerHost === `db.${APPROVED_PROD_PROJECT_REF}.supabase.co`) {
    return true;
  }
  if (username) {
    try {
      const decoded = decodeURIComponent(username).toLowerCase();
      const parts = decoded.split('.');
      if (parts.length === 2 && parts[1] === APPROVED_PROD_PROJECT_REF) {
        return true;
      }
    } catch {
      // ignore decode error here; handled by caller
    }
  }
  return false;
}

/**
 * 驗證是否為合法之 Supabase 官方主機名稱（嚴防 fake-supabase.com 或 supabase.com.attacker.example）
 */
function isSupabaseDomain(hostname: string): boolean {
  return (
    hostname.endsWith('.supabase.co') ||
    hostname.endsWith('.supabase.com')
  );
}

/**
 * 驗證是否為合法之 Render PostgreSQL 測試主機名稱
 * 支援：
 * 1. 外部主機：dpg-*.oregon-postgres.render.com 或 *.render.com
 * 2. 內部私有網路主機：dpg-* (如 dpg-c1234567890-a)
 */
export function isRenderDatabaseDomain(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  return (
    lower === 'render.com' ||
    lower.endsWith('.render.com') ||
    /^dpg-[a-z0-9]+(-a)?$/.test(lower)
  );
}

/**
 * 驗證測試資料庫連線字串安全規則：
 * 1. 必須提供非空字串
 * 2. 必須為合法 PostgreSQL 協定 (postgres: 或 postgresql:)
 * 3. 必須具有有效 Host，且 Host 必須在白名單內 (localhost, 127.0.0.1)
 * 4. 必須具有有效 Database Name，且資料庫名稱必須嚴格在白名單內 (code_to_know_test)
 * 5. 連線埠必須為 5432 或未指定（預設 5432）
 * 6. 支援 URL 編碼名稱解碼比對
 * 7. 絕不在錯誤訊息輸出密碼、憑證或 Query String
 */
export function validateTestDatabaseUrl(rawUrl: string | undefined): string {
  if (!rawUrl || typeof rawUrl !== 'string' || !rawUrl.trim()) {
    throw new Error(
      '[TEST DB CONFIG ERROR] TEST_DATABASE_URL must be explicitly provided in test mode.'
    );
  }

  const trimmed = rawUrl.trim();
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error('[TEST DB CONFIG ERROR] Invalid connection URL format.');
  }

  // 1. 協定驗證
  if (!['postgres:', 'postgresql:'].includes(parsed.protocol)) {
    throw new Error('[TEST DB CONFIG ERROR] TEST_DATABASE_URL must use postgresql: or postgres: protocol.');
  }

  // 2. 主機驗證
  const hostname = parsed.hostname.toLowerCase();
  if (!hostname) {
    throw new Error('[TEST DB CONFIG ERROR] Host is missing in connection URL.');
  }

  if (!(ALLOWED_TEST_HOSTS as readonly string[]).includes(hostname)) {
    throw new Error(
      `[TEST DB CONFIG ERROR] Host '${hostname}' is not in the allowed test hosts whitelist (localhost, 127.0.0.1).`
    );
  }

  // 3. 連線埠驗證 (預設 5432 或顯式 5432 / 5434 隔離測試埠；嚴禁 5433 還原庫與 6543 Pooler)
  if (parsed.port && parsed.port !== '5432' && parsed.port !== '5434') {
    throw new Error(
      `[TEST DB CONFIG ERROR] Port '${parsed.port}' is not an approved test database port (allowed: 5432, 5434).`
    );
  }

  // 4. 資料庫名稱驗證 (支援 URL 解碼)
  const rawDbName = parsed.pathname.replace(/^\//, '');
  if (!rawDbName || !rawDbName.trim()) {
    throw new Error('[TEST DB CONFIG ERROR] Database name is missing in connection URL.');
  }

  let dbName: string;
  try {
    dbName = decodeURIComponent(rawDbName).trim().toLowerCase();
  } catch {
    throw new Error('[TEST DB CONFIG ERROR] Invalid URL-encoded database name.');
  }

  if (!(ALLOWED_TEST_DB_NAMES as readonly string[]).includes(dbName)) {
    throw new Error(
      `[TEST DB CONFIG ERROR] Database name '${dbName}' is not an approved test database (allowed: code_to_know_test).`
    );
  }

  return trimmed;
}

/**
 * 驗證獨立隔離 PG17 測試資料庫連線字串（供 .db.test.ts 共用）：
 * 1. 必須提供非空字串
 * 2. 必須為 postgres: 或 postgresql: 協定
 * 3. Host 必須為 localhost 或 127.0.0.1（拒絕所有雲端與遠端主機）
 * 4. Port 必須顯式指定為 5434（禁止省略 Port，亦拒絕 5432 PG16、5433 PG17 還原庫與 6543）
 * 5. Database Name 必須為 code_to_know_test
 * 6. Role (username) 必須顯式指定且嚴格為 c2k_test_app_runtime
 * 7. 絕不在錯誤訊息輸出密碼、憑證、Query String 或完整連線字串
 */
export function validateIsolatedPg17TestUrl(rawUrl: string | undefined): string {
  if (!rawUrl || typeof rawUrl !== 'string' || !rawUrl.trim()) {
    throw new Error(
      '[ISOLATED TEST DB CONFIG ERROR] Isolated PG17 test database URL must be explicitly provided.'
    );
  }

  const trimmed = rawUrl.trim();
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error('[ISOLATED TEST DB CONFIG ERROR] Invalid connection URL format.');
  }

  if (!['postgres:', 'postgresql:'].includes(parsed.protocol)) {
    throw new Error(
      '[ISOLATED TEST DB CONFIG ERROR] Isolated test database URL must use postgresql: or postgres: protocol.'
    );
  }

  const hostname = parsed.hostname.toLowerCase();
  if (!hostname) {
    throw new Error('[ISOLATED TEST DB CONFIG ERROR] Host is missing in connection URL.');
  }

  if (!(ALLOWED_TEST_HOSTS as readonly string[]).includes(hostname)) {
    throw new Error(
      `[ISOLATED TEST DB CONFIG ERROR] Host '${hostname}' is not in the allowed isolated test hosts whitelist (localhost, 127.0.0.1).`
    );
  }

  if (!parsed.port) {
    throw new Error(
      '[ISOLATED TEST DB CONFIG ERROR] Port must be explicitly specified as 5434 (omitting port is disallowed).'
    );
  }

  if (!(ALLOWED_ISOLATED_TEST_PORTS as readonly string[]).includes(parsed.port)) {
    throw new Error(
      `[ISOLATED TEST DB CONFIG ERROR] Port '${parsed.port}' is not an approved isolated PG17 test port (allowed: 5434).`
    );
  }

  const rawDbName = parsed.pathname.replace(/^\//, '');
  if (!rawDbName || !rawDbName.trim()) {
    throw new Error('[ISOLATED TEST DB CONFIG ERROR] Database name is missing in connection URL.');
  }

  let dbName: string;
  try {
    dbName = decodeURIComponent(rawDbName).trim().toLowerCase();
  } catch {
    throw new Error('[ISOLATED TEST DB CONFIG ERROR] Invalid URL-encoded database name.');
  }

  if (!(ALLOWED_TEST_DB_NAMES as readonly string[]).includes(dbName)) {
    throw new Error(
      `[ISOLATED TEST DB CONFIG ERROR] Database name '${dbName}' is not an approved isolated test database (allowed: code_to_know_test).`
    );
  }

  if (!parsed.username || !parsed.username.trim()) {
    throw new Error(
      '[ISOLATED TEST DB CONFIG ERROR] Role (username) must be explicitly specified (allowed: c2k_test_app_runtime).'
    );
  }

  let role: string;
  try {
    role = decodeURIComponent(parsed.username).trim();
  } catch {
    throw new Error('[ISOLATED TEST DB CONFIG ERROR] Invalid URL-encoded role name.');
  }

  if (!(ALLOWED_ISOLATED_TEST_ROLES as readonly string[]).includes(role)) {
    throw new Error(
      `[ISOLATED TEST DB CONFIG ERROR] Role '${role}' is not an approved isolated test role (allowed: c2k_test_app_runtime).`
    );
  }

  return trimmed;
}

/**
 * 驗證雲端結構遷移 (Cloud Migration) 連線字串安全規則：
 * 1. 必須提供非空字串
 * 2. 必須為合法 PostgreSQL 協定
 * 3. 必須具有有效 Host 與 Database Name
 * 4. 嚴禁使用 Transaction Pooler Port 6543 作為遷移連線
 * 5. 連線埠必須為 5432 或未指定（預設 5432）
 * 6. 主機必須為 Supabase 官方主機，且若包含專案參照碼必須比對 APPROVED_PROD_PROJECT_REF 或 db.<project_ref>.supabase.co
 * 7. 絕不在錯誤訊息輸出密碼或憑證
 */
export function validateMigrationDatabaseUrl(rawUrl: string | undefined): string {
  if (!rawUrl || typeof rawUrl !== 'string' || !rawUrl.trim()) {
    throw new Error(
      '[MIGRATION CONFIG ERROR] Cloud migration requires an explicit DIRECT_URL or MIGRATION_DATABASE_URL.'
    );
  }

  const trimmed = rawUrl.trim();
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error('[MIGRATION CONFIG ERROR] Invalid migration connection URL format.');
  }

  if (!['postgres:', 'postgresql:'].includes(parsed.protocol)) {
    throw new Error('[MIGRATION CONFIG ERROR] Migration connection URL must use postgresql: or postgres: protocol.');
  }

  const hostname = parsed.hostname.toLowerCase();
  if (!hostname) {
    throw new Error('[MIGRATION CONFIG ERROR] Migration connection URL missing host.');
  }

  // 1. 資料庫名稱比對 (優先檢查以提供精確錯誤訊息)
  const rawDbName = parsed.pathname.replace(/^\//, '');
  if (!rawDbName || !rawDbName.trim()) {
    throw new Error('[MIGRATION CONFIG ERROR] Migration connection URL missing database name.');
  }

  let dbName: string;
  try {
    dbName = decodeURIComponent(rawDbName).trim().toLowerCase();
  } catch {
    throw new Error('[MIGRATION CONFIG ERROR] Invalid URL-encoded database name.');
  }

  // 2. 阻斷本機主機
  if (['localhost', '127.0.0.1', '::1'].includes(hostname)) {
    throw new Error('[MIGRATION CONFIG ERROR] Migration connection cannot target local hostnames.');
  }

  // 3. 允許 Render Staging 測試環境主機進行結構遷移
  if (isRenderDatabaseDomain(hostname)) {
    return trimmed;
  }

  if (dbName !== APPROVED_CLOUD_DB_NAME) {
    throw new Error(
      `[MIGRATION CONFIG ERROR] Cloud database name '${dbName}' is not an approved database (allowed: ${APPROVED_CLOUD_DB_NAME}).`
    );
  }

  // 3. 阻斷惡意相似網域 (如 attacker.example 或 fake-supabase)
  if (!isSupabaseDomain(hostname)) {
    throw new Error(
      `[MIGRATION CONFIG ERROR] Migration host '${hostname}' is not an approved Supabase domain (*.supabase.co, *.supabase.com).`
    );
  }

  const supabaseTarget = resolveApprovedSupabaseTarget();

  // Staging 模式嚴格阻斷任何指向 Production Ref 的遷移
  if (supabaseTarget.mode === 'staging' && targetsProductionSupabaseRef(hostname, parsed.username)) {
    throw new Error(
      `[MIGRATION CONFIG ERROR] Staging mode is strictly prohibited from migrating Production project ref '${APPROVED_PROD_PROJECT_REF}' (AUTH-03).`
    );
  }

  // 4. 專案參照與主機驗證：若為 db.<ref>.supabase.co 直連格式，必須比對核准之專案代碼；若為 Pooler，須為核准之 Pooler 主機
  if (hostname.endsWith('.supabase.co')) {
    if (hostname !== supabaseTarget.directHost) {
      throw new Error(
        `[MIGRATION CONFIG ERROR] Migration direct host '${hostname}' does not match the approved project ref '${supabaseTarget.projectRef}'.`
      );
    }
  } else if (!supabaseTarget.isApprovedPoolerHost(hostname)) {
    throw new Error(
      `[MIGRATION CONFIG ERROR] Migration pooler host '${hostname}' is not an approved pooler (${supabaseTarget.poolerHostDescription}).`
    );
  }

  if (parsed.port === '6543') {
    throw new Error(
      '[MIGRATION CONFIG ERROR] Prisma Migration cannot use Transaction Pooler (port 6543) as migration connection because transaction pooling does not support session advisory locks.'
    );
  }

  if (parsed.port && parsed.port !== '5432') {
    throw new Error(
      `[MIGRATION CONFIG ERROR] Direct migration connection must use port 5432 (received port: ${parsed.port}).`
    );
  }

  // 5. 角色用途隔離驗證：禁止 app_runtime 用於 Migration
  if (parsed.username) {
    const rawUser = decodeURIComponent(parsed.username);
    if (supabaseTarget.isApprovedPoolerHost(hostname)) {
      const parts = rawUser.split('.');
      if (parts.length !== 2) {
        throw new Error(
          `[MIGRATION CONFIG ERROR] Cloud migration pooler username '${rawUser}' must be in '<role>.<project_ref>' format.`
        );
      }
      const [role, projectRef] = parts;
      if (role === 'app_runtime') {
        throw new Error(
          `[MIGRATION CONFIG ERROR] Role 'app_runtime' is strictly disallowed for migrations because it lacks DDL privileges. Migration requires 'migration_admin'.`
        );
      }
      if (role !== 'migration_admin' && role !== 'postgres') {
        throw new Error(
          `[MIGRATION CONFIG ERROR] Cloud migration pooler role '${role}' is not an approved migration role (allowed: migration_admin).`
        );
      }
      if (projectRef !== supabaseTarget.projectRef) {
        throw new Error(
          `[MIGRATION CONFIG ERROR] Cloud migration pooler username project ref '${projectRef}' does not match expected project ref '${supabaseTarget.projectRef}'.`
        );
      }
    } else {
      const role = rawUser.split('.')[0];
      if (role === 'app_runtime') {
        throw new Error(
          `[MIGRATION CONFIG ERROR] Role 'app_runtime' is strictly disallowed for migrations because it lacks DDL privileges. Migration requires 'migration_admin'.`
        );
      }
    }
  }

  return trimmed;
}

/**
 * 驗證本機開發連線字串安全規則：
 * 1. 必須提供非空字串
 * 2. 必須為合法 PostgreSQL 協定
 * 3. 主機必須嚴格在白名單內 (localhost, 127.0.0.1)
 * 4. 資料庫名稱必須為 code_to_know
 * 5. 連線埠必須為 5432 或未指定（預設 5432）
 * 6. 嚴禁指向遠端雲端連線池 (supabase.co / pooler.supabase.com)
 */
export function validateDevelopmentDatabaseUrl(rawUrl: string | undefined): string {
  if (!rawUrl || typeof rawUrl !== 'string' || !rawUrl.trim()) {
    throw new Error('[DEV CONFIG ERROR] DATABASE_URL must be provided in development mode.');
  }

  const trimmed = rawUrl.trim();
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error('[DEV CONFIG ERROR] Invalid development connection URL format.');
  }

  if (!['postgres:', 'postgresql:'].includes(parsed.protocol)) {
    throw new Error('[DEV CONFIG ERROR] Development connection URL must use postgresql: or postgres: protocol.');
  }

  const hostname = parsed.hostname.toLowerCase();
  if (!hostname) {
    throw new Error('[DEV CONFIG ERROR] Host is missing in development connection URL.');
  }

  if (hostname.includes('supabase.co') || hostname.includes('pooler.supabase.com')) {
    throw new Error(
      '[DEV CONFIG ERROR] Development mode cannot target cloud databases (supabase.co / pooler.supabase.com). Please use local PostgreSQL (127.0.0.1:5432) for development.'
    );
  }

  if (!(ALLOWED_DEV_HOSTS as readonly string[]).includes(hostname)) {
    throw new Error(
      `[DEV CONFIG ERROR] Host '${hostname}' is not in the allowed development hosts whitelist (localhost, 127.0.0.1).`
    );
  }

  if (parsed.port && parsed.port !== '5432') {
    throw new Error(
      `[DEV CONFIG ERROR] Port '${parsed.port}' is not an approved development database port (allowed: 5432).`
    );
  }

  const rawDbName = parsed.pathname.replace(/^\//, '');
  if (!rawDbName || !rawDbName.trim()) {
    throw new Error('[DEV CONFIG ERROR] Database name is missing in development connection URL.');
  }

  let dbName: string;
  try {
    dbName = decodeURIComponent(rawDbName).trim().toLowerCase();
  } catch {
    throw new Error('[DEV CONFIG ERROR] Invalid URL-encoded database name.');
  }

  if (!(ALLOWED_DEV_DB_NAMES as readonly string[]).includes(dbName)) {
    throw new Error(
      `[DEV CONFIG ERROR] Database name '${dbName}' is not an approved development database (allowed: code_to_know).`
    );
  }

  return trimmed;
}

/**
 * 驗證雲端正式運行時期 (Cloud Runtime) 連線字串安全規則：
 * 1. 必須提供非空字串
 * 2. 必須為合法 PostgreSQL 協定
 * 3. 嚴禁指向本機主機 (localhost, 127.0.0.1, ::1)
 * 4. 主機必須為 Supabase 核准之 Pooler 主機 (APPROVED_PROD_POOLER_HOST) 或直連主機
 * 5. 使用者名稱若使用 Pooler，必須包含專案參照碼 (postgres.<project_ref>)
 * 6. 連線埠可為 5432 (Session Pooler / Direct) 或 6543 (Transaction Pooler，供無狀態高併發 Runtime)
 * 7. 資料庫名稱必須為 postgres
 * 8. 必須強制啟用 SSL (sslmode=require 或 verify-full)
 * 9. 絕不在錯誤訊息輸出密碼或憑證
 */
export function validateCloudRuntimeDatabaseUrl(rawUrl: string | undefined): string {
  if (!rawUrl || typeof rawUrl !== 'string' || !rawUrl.trim()) {
    throw new Error('[RUNTIME CONFIG ERROR] DATABASE_URL must be provided in production/cloud mode.');
  }

  const trimmed = rawUrl.trim();
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error('[RUNTIME CONFIG ERROR] Invalid cloud runtime connection URL format.');
  }

  if (!['postgres:', 'postgresql:'].includes(parsed.protocol)) {
    throw new Error('[RUNTIME CONFIG ERROR] Cloud runtime connection URL must use postgresql: or postgres: protocol.');
  }

  const hostname = parsed.hostname.toLowerCase();
  if (!hostname) {
    throw new Error('[RUNTIME CONFIG ERROR] Host is missing in cloud runtime connection URL.');
  }

  // 阻斷本機主機
  if (['localhost', '127.0.0.1', '::1'].includes(hostname)) {
    throw new Error('[RUNTIME CONFIG ERROR] Cloud runtime cannot target local hostnames.');
  }

  // 允許 Render Staging 測試環境主機
  if (isRenderDatabaseDomain(hostname)) {
    const rawDbName = parsed.pathname.replace(/^\//, '');
    if (!rawDbName || !rawDbName.trim()) {
      throw new Error('[RUNTIME CONFIG ERROR] Database name is missing in cloud runtime connection URL.');
    }
    if (!parsed.username || !parsed.username.trim()) {
      throw new Error('[RUNTIME CONFIG ERROR] Database username is missing in cloud runtime connection URL.');
    }
    return trimmed;
  }

  // 阻斷惡意相似網域 (如 attacker.example 或 fake-supabase)
  if (!isSupabaseDomain(hostname)) {
    throw new Error(
      `[RUNTIME CONFIG ERROR] Cloud runtime host '${hostname}' is not an approved Supabase domain (*.supabase.co, *.supabase.com).`
    );
  }

  const supabaseTarget = resolveApprovedSupabaseTarget();

  // Staging 模式嚴格阻斷任何指向 Production Ref 的 Runtime 連線
  if (supabaseTarget.mode === 'staging' && targetsProductionSupabaseRef(hostname, parsed.username)) {
    throw new Error(
      `[RUNTIME CONFIG ERROR] Staging mode is strictly prohibited from connecting to Production project ref '${APPROVED_PROD_PROJECT_REF}' (AUTH-03).`
    );
  }

  // 嚴格主機白名單：若使用 Pooler，必須為核准之 Pooler 主機；若使用直連，必須比對 db.<ref>.supabase.co
  const isApprovedPooler = supabaseTarget.isApprovedPoolerHost(hostname);
  if (!isApprovedPooler && hostname !== supabaseTarget.directHost) {
    throw new Error(
      `[RUNTIME CONFIG ERROR] Cloud runtime host '${hostname}' is not the approved pooler (${supabaseTarget.poolerHostDescription}) or direct host (${supabaseTarget.directHost}).`
    );
  }

  // 嚴格角色用途隔離：Runtime 僅允許 app_runtime，禁止 postgres (超級使用者) 與 migration_admin (遷移專用)
  if (parsed.username) {
    const rawUser = decodeURIComponent(parsed.username);
    if (isApprovedPooler) {
      const parts = rawUser.split('.');
      if (parts.length !== 2) {
        throw new Error(
          `[RUNTIME CONFIG ERROR] Cloud runtime pooler username '${rawUser}' must be in '<role>.<project_ref>' format.`
        );
      }
      const [role, projectRef] = parts;

      if (role === 'postgres') {
        throw new Error(
          `[RUNTIME CONFIG ERROR] Role 'postgres' (superuser) is strictly prohibited in runtime. Production runtime must use 'app_runtime'.`
        );
      }

      if (role === 'migration_admin') {
        throw new Error(
          `[RUNTIME CONFIG ERROR] Role 'migration_admin' is strictly reserved for schema migrations and disallowed in runtime.`
        );
      }

      if (role !== 'app_runtime') {
        throw new Error(
          `[RUNTIME CONFIG ERROR] Cloud runtime pooler role '${role}' is not an approved runtime role (allowed: app_runtime).`
        );
      }

      if (projectRef !== supabaseTarget.projectRef) {
        throw new Error(
          `[RUNTIME CONFIG ERROR] Cloud runtime pooler username project ref '${projectRef}' does not match expected project ref '${supabaseTarget.projectRef}'.`
        );
      }
    } else {
      const role = rawUser.split('.')[0];
      if (role === 'postgres') {
        throw new Error(
          `[RUNTIME CONFIG ERROR] Role 'postgres' (superuser) is strictly prohibited in runtime. Production runtime must use 'app_runtime'.`
        );
      }
      if (role === 'migration_admin') {
        throw new Error(
          `[RUNTIME CONFIG ERROR] Role 'migration_admin' is strictly reserved for schema migrations and disallowed in runtime.`
        );
      }
      if (role !== 'app_runtime') {
        throw new Error(
          `[RUNTIME CONFIG ERROR] Cloud runtime role '${role}' is not an approved runtime role (allowed: app_runtime).`
        );
      }
    }
  }

  // 資料庫名稱比對 (postgres)
  const rawDbName = parsed.pathname.replace(/^\//, '');
  if (!rawDbName || !rawDbName.trim()) {
    throw new Error('[RUNTIME CONFIG ERROR] Database name is missing in cloud runtime connection URL.');
  }

  let dbName: string;
  try {
    dbName = decodeURIComponent(rawDbName).trim().toLowerCase();
  } catch {
    throw new Error('[RUNTIME CONFIG ERROR] Invalid URL-encoded database name.');
  }

  if (dbName !== APPROVED_CLOUD_DB_NAME) {
    throw new Error(
      `[RUNTIME CONFIG ERROR] Cloud database name '${dbName}' is not an approved database (allowed: ${APPROVED_CLOUD_DB_NAME}).`
    );
  }

  // 連線埠驗證 (允許 5432 或 6543)
  if (parsed.port && !['5432', '6543'].includes(parsed.port)) {
    throw new Error(
      `[RUNTIME CONFIG ERROR] Cloud runtime port '${parsed.port}' is not an approved port (allowed: 5432 for Session Pooler / Direct, 6543 for Transaction Pooler).`
    );
  }

  // SSL 驗證
  const sslmode = parsed.searchParams.get('sslmode')?.toLowerCase();
  if (!sslmode || !['require', 'verify-full', 'verify-ca'].includes(sslmode)) {
    throw new Error(
      '[RUNTIME CONFIG ERROR] Cloud runtime connection must explicitly enable SSL (sslmode=require).'
    );
  }

  return trimmed;
}

/**
 * 純函式：依據環境變數動態解析各環境之 Migration / Datasource URL
 * 可傳入 getEnv 適配器（預設為 process.env 讀取，Prisma 設定時可傳入 prisma/config 的 env() 封裝）
 */
export function resolveDatasourceUrl(getEnv: (key: string) => string = (key) => process.env[key] || ''): string {
  const nodeEnv = process.env.NODE_ENV || 'development';

  if (nodeEnv === 'test') {
    const testUrl = process.env.TEST_DATABASE_URL;
    if (!testUrl || !testUrl.trim()) {
      throw new Error(
        '[PRISMA TEST CONFIG ERROR] In test mode (NODE_ENV=test), TEST_DATABASE_URL must be explicitly provided. Silent fallback to dev/prod DATABASE_URL is strictly disallowed.'
      );
    }
    validateTestDatabaseUrl(testUrl);
    return getEnv('TEST_DATABASE_URL') || testUrl;
  }

  if (nodeEnv === 'production' || process.env.MIGRATION_ENV === 'cloud') {
    const directUrl = process.env.DIRECT_URL?.trim();
    const migrationUrl = process.env.MIGRATION_DATABASE_URL?.trim();
    const runtimeUrl = process.env.DATABASE_URL?.trim();

    if (!directUrl && !migrationUrl) {
      // 若為 Render 測試環境，允許使用 runtime DATABASE_URL 做為遷移連線
      if (runtimeUrl) {
        try {
          const parsed = new URL(runtimeUrl);
          if (isRenderDatabaseDomain(parsed.hostname)) {
            validateMigrationDatabaseUrl(runtimeUrl);
            return getEnv('DATABASE_URL') || runtimeUrl;
          }
        } catch {
          // 格式無效時拋錯交由下方統一處理
        }
      }

      throw new Error(
        '[PRISMA MIGRATION CONFIG ERROR] In production/cloud mode, Prisma Migration requires an explicit DIRECT_URL or MIGRATION_DATABASE_URL. Silent fallback to runtime DATABASE_URL is strictly disallowed.'
      );
    }

    const selectedUrl = directUrl || migrationUrl!;
    validateMigrationDatabaseUrl(selectedUrl);
    return directUrl
      ? (getEnv('DIRECT_URL') || directUrl)
      : (getEnv('MIGRATION_DATABASE_URL') || migrationUrl!);
  }

  // Development mode
  const devUrl = process.env.DATABASE_URL;
  if (!devUrl || !devUrl.trim()) {
    throw new Error('[PRISMA DEV CONFIG ERROR] DATABASE_URL must be provided in development mode.');
  }
  validateDevelopmentDatabaseUrl(devUrl);

  return getEnv('DATABASE_URL') || devUrl;
}

export const ALLOWED_LOCAL_SEED_DB_NAMES = [
  'code_to_know',
  'code_to_know_test',
  'ctk_core01_db001_scratch',
] as const;

export interface ValidatedSeedTarget {
  connectionString: string;
  hostname: string;
  port: string;
  dbName: string;
  targetKind: 'supabase-staging' | 'render-staging' | 'local';
  isSupabaseStaging: boolean;
  isRenderStaging: boolean;
  projectRef?: string;
}

/**
 * 驗證題庫與術科 Seed 腳本的目標資料庫連線安全規則：
 * 1. 永久阻斷任何指向 Supabase Production (ypibmyfxfhsyfdwxprpi) 之寫入（AUTH-03 硬性紅線）
 * 2. 針對 Supabase 雲端目標：必須明確設定 STAGING_SUPABASE_PROJECT_REF，且連線主機、Pooler Ref、資料庫名稱 (postgres) 與 SSL 皆須精準匹配
 * 3. 保留對本機核准開發/沙盒庫及 Render Staging 的相容性
 * 4. 絕不在錯誤訊息輸出密碼、憑證或 Query String
 */
export function validateSeedDatabaseUrl(rawUrl: string | undefined): ValidatedSeedTarget {
  if (!rawUrl || typeof rawUrl !== 'string' || !rawUrl.trim()) {
    throw new Error('[SEED DB CONFIG ERROR] DATABASE_URL must be provided when using --use-database-url.');
  }

  const trimmed = rawUrl.trim();
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error('[SEED DB CONFIG ERROR] Invalid database connection URL format.');
  }

  if (!['postgres:', 'postgresql:'].includes(parsed.protocol)) {
    throw new Error('[SEED DB CONFIG ERROR] Seed connection URL must use postgresql: or postgres: protocol.');
  }

  const hostname = parsed.hostname.toLowerCase();
  if (!hostname) {
    throw new Error('[SEED DB CONFIG ERROR] Host is missing in seed connection URL.');
  }

  // AUTH-03 永久紅線：無論任何環境變數設定，絕對禁止 Seed 寫入 Production Ref (ypibmyfxfhsyfdwxprpi)
  if (targetsProductionSupabaseRef(hostname, parsed.username)) {
    throw new Error(
      `[SEED DB CONFIG ERROR] Seed scripts are strictly prohibited from targeting Supabase Production project ref '${APPROVED_PROD_PROJECT_REF}' (AUTH-03).`
    );
  }

  const rawDbName = parsed.pathname.replace(/^\//, '');
  if (!rawDbName || !rawDbName.trim()) {
    throw new Error('[SEED DB CONFIG ERROR] Database name is missing in seed connection URL.');
  }

  let dbName: string;
  try {
    dbName = decodeURIComponent(rawDbName).trim();
  } catch {
    throw new Error('[SEED DB CONFIG ERROR] Invalid URL-encoded database name.');
  }

  if (!parsed.username || !parsed.username.trim()) {
    throw new Error('[SEED DB CONFIG ERROR] Database username is missing in seed connection URL.');
  }

  // 1. 獨立 Supabase Staging 目標驗證
  if (isSupabaseDomain(hostname)) {
    const stagingRef = getApprovedStagingProjectRef();
    if (!stagingRef) {
      throw new Error(
        `[SEED DB CONFIG ERROR] Seed scripts are strictly prohibited from targeting Supabase Production host '${hostname}' (AUTH-03). To seed an isolated Supabase Staging project, set STAGING_SUPABASE_PROJECT_REF explicitly.`
      );
    }

    const explicitPooler = getApprovedStagingPoolerHost();
    const expectedDirectHost = `db.${stagingRef}.supabase.co`;
    const isPooler = explicitPooler
      ? hostname === explicitPooler
      : SUPABASE_POOLER_HOST_REGEX.test(hostname);

    if (!isPooler && hostname !== expectedDirectHost) {
      throw new Error(
        `[SEED DB CONFIG ERROR] Supabase seed host '${hostname}' does not match approved Staging direct host (${expectedDirectHost}) or pooler (${explicitPooler || 'aws-<n>-<region>.pooler.supabase.com'}).`
      );
    }

    if (isPooler) {
      const rawUser = decodeURIComponent(parsed.username);
      const parts = rawUser.split('.');
      if (parts.length !== 2) {
        throw new Error(
          `[SEED DB CONFIG ERROR] Supabase Staging pooler username '${rawUser}' must be in '<role>.<project_ref>' format.`
        );
      }
      const [role, userProjectRef] = parts;
      if (userProjectRef.toLowerCase() !== stagingRef) {
        throw new Error(
          `[SEED DB CONFIG ERROR] Supabase Staging pooler project ref '${userProjectRef}' does not match STAGING_SUPABASE_PROJECT_REF '${stagingRef}'.`
        );
      }
      if (role === 'postgres') {
        throw new Error(
          `[SEED DB CONFIG ERROR] Role 'postgres' (superuser) is strictly prohibited for Supabase Staging seeding. Use 'app_runtime' or 'migration_admin'.`
        );
      }
      if (!['app_runtime', 'migration_admin'].includes(role)) {
        throw new Error(
          `[SEED DB CONFIG ERROR] Supabase Staging seed role '${role}' is not an approved role (allowed: app_runtime, migration_admin).`
        );
      }
    }

    if (dbName.toLowerCase() !== APPROVED_CLOUD_DB_NAME) {
      throw new Error(
        `[SEED DB CONFIG ERROR] Supabase Staging database name '${dbName}' must be '${APPROVED_CLOUD_DB_NAME}'.`
      );
    }

    if (parsed.port && !['5432', '6543'].includes(parsed.port)) {
      throw new Error(
        `[SEED DB CONFIG ERROR] Supabase Staging port '${parsed.port}' is not approved (allowed: 5432 or 6543).`
      );
    }

    const sslmode = parsed.searchParams.get('sslmode')?.toLowerCase();
    if (!sslmode || !['require', 'verify-full', 'verify-ca'].includes(sslmode)) {
      throw new Error(
        '[SEED DB CONFIG ERROR] Supabase Staging seed connection must explicitly enable SSL (sslmode=require or verify-full).'
      );
    }

    return {
      connectionString: trimmed,
      hostname,
      port: parsed.port || '5432',
      dbName,
      targetKind: 'supabase-staging',
      isSupabaseStaging: true,
      isRenderStaging: false,
      projectRef: stagingRef,
    };
  }

  // 2. Render Staging 或本機核准庫驗證
  const isRenderStaging = isRenderDatabaseDomain(hostname);
  const isLocalApproved = (ALLOWED_DEV_HOSTS as readonly string[]).includes(hostname);

  if (!isRenderStaging && !isLocalApproved) {
    throw new Error(
      `[SEED DB CONFIG ERROR] Host '${hostname}' is not an approved seed target (allowed: approved Supabase Staging via STAGING_SUPABASE_PROJECT_REF, Render Staging, or localhost/127.0.0.1).`
    );
  }

  if (isLocalApproved && !(ALLOWED_LOCAL_SEED_DB_NAMES as readonly string[]).includes(dbName.toLowerCase())) {
    throw new Error(
      `[SEED DB CONFIG ERROR] Local database '${dbName}' is not an approved seed database (allowed: ${ALLOWED_LOCAL_SEED_DB_NAMES.join(', ')}).`
    );
  }

  return {
    connectionString: trimmed,
    hostname,
    port: parsed.port || '5432',
    dbName,
    targetKind: isRenderStaging ? 'render-staging' : 'local',
    isSupabaseStaging: false,
    isRenderStaging,
  };
}
