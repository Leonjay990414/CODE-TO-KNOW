/**
 * CODE TO KNOW — 獨立 Supabase Staging 資料庫初始化後安全與完整性驗證工具
 *
 * 安全保證：
 * 1. 嚴格要求環境變數 STAGING_SUPABASE_PROJECT_REF 且不可等於 Production Ref (ypibmyfxfhsyfdwxprpi)。
 * 2. 經由 validateCloudRuntimeDatabaseUrl() 僅允許以最小權限角色 app_runtime 連線獨立 Staging 專案。
 * 3. 強制載入 backend/certs/prod-supabase-ca.crt 與 rejectUnauthorized: true（絕不降低 TLS 安全）。
 * 4. 全部寫入測試（AuditLog Append-Only 驗證）皆包覆於 BEGIN ... ROLLBACK，零殘留資料。
 * 5. 輸出絕不包含任何密碼、Token 或完整連線字串，可安全貼回驗收紀錄。
 *
 * 執行方式（工作目錄 backend/）：
 *   npm run verify:staging:db
 */

import dotenv from 'dotenv';
import pg from 'pg';
import { APPROVED_PROD_PROJECT_REF } from '../src/config/db-validation.js';
import {
  buildStagingVerifyClientConfig,
  connectWithSupavisorRetry,
  isPasswordAuthError,
} from '../src/config/staging-verify-config.js';

// Load backend/.env ONLY if DATABASE_URL was not already supplied by caller/bootstrapper.
// Never override in-memory Staging credentials set by bootstrap-supabase-staging.ps1 (STAGING-DB-VERIFY-04).
if (!process.env.DATABASE_URL) {
  dotenv.config({ override: false });
}

interface CheckItem {
  id: string;
  name: string;
  passed: boolean;
  detail: string;
}

async function main() {
  const schemaOnly = process.argv.includes('--schema-only');
  const afterPasswordReset = process.env.STAGING_AFTER_PASSWORD_RESET === '1';
  const { stagingRef, host, port, authSource, clientConfig } = buildStagingVerifyClientConfig(process.env);

  console.log('=============================================================================');
  console.log('  CODE TO KNOW｜獨立 Supabase Staging 雲端資料庫安全與資料完整性驗收');
  console.log(`  Staging Ref : ${stagingRef} (與 Prod Ref ${APPROVED_PROD_PROJECT_REF} 不同)`);
  console.log(`  Host        : ${host}:${port}`);
  console.log(`  Mode        : ${schemaOnly ? 'SCHEMA + SECURITY ONLY (--schema-only)' : 'FULL (SCHEMA + SECURITY + SEED COUNTS)'}`);
  console.log(`  Auth Source : ${authSource}`);
  console.log('  TLS Mode    : rejectUnauthorized=true + prod-supabase-ca.crt (RFC 6125 hostname check)');
  console.log('=============================================================================\n');

  const checks: CheckItem[] = [];
  const record = (id: string, name: string, passed: boolean, detail: string) => {
    checks.push({ id, name, passed, detail });
    console.log(`${passed ? '[PASS]' : '[FAIL]'} [${id}] ${name} — ${detail}`);
  };

  const client = await connectWithSupavisorRetry(() => new pg.Client(clientConfig), {
    afterPasswordReset,
    onRetry: (nextAttempt, maxAttempts, waitMs) => {
      console.log(
        `[RETRY] Supavisor auth cache may still be syncing the newly rotated app_runtime password; retrying in ${Math.round(waitMs / 1000)}s (attempt ${nextAttempt}/${maxAttempts})...`
      );
    },
  });

  try {
    // 1. 連線身分與版本
    const idRes = await client.query('SELECT current_user, current_database(), version()');
    const currentUser: string = idRes.rows[0].current_user;
    const currentDb: string = idRes.rows[0].current_database;
    record(
      'DB-01',
      '連線角色與資料庫身分',
      currentUser === 'app_runtime' && currentDb === 'postgres',
      `user=${currentUser}, db=${currentDb}`
    );

    // 2. 角色最小權限屬性 (NOSUPERUSER, NOCREATEDB, NOCREATEROLE, NOBYPASSRLS)
    const roleRes = await client.query(
      `SELECT rolname, rolsuper, rolcreatedb, rolcreaterole, rolbypassrls
       FROM pg_roles
       WHERE rolname IN ('app_runtime', 'migration_admin')
       ORDER BY rolname`
    );
    const appRole = roleRes.rows.find((r) => r.rolname === 'app_runtime');
    const migRole = roleRes.rows.find((r) => r.rolname === 'migration_admin');
    const rolesSafe =
      Boolean(appRole) &&
      Boolean(migRole) &&
      !appRole.rolsuper &&
      !appRole.rolcreatedb &&
      !appRole.rolcreaterole &&
      !appRole.rolbypassrls &&
      !migRole.rolsuper &&
      !migRole.rolcreatedb &&
      !migRole.rolcreaterole &&
      !migRole.rolbypassrls;
    record(
      'DB-02',
      'app_runtime 與 migration_admin 最小權限屬性 (NOBYPASSRLS)',
      rolesSafe,
      `app_runtime=${JSON.stringify(appRole)}, migration_admin=${JSON.stringify(migRole)}`
    );

    // 3. 資料表數量 (36 張業務表；若含 _prisma_migrations 則共 37 張)
    const tblRes = await client.query(
      `SELECT count(*)::int AS cnt,
              count(*) FILTER (WHERE rowsecurity = true)::int AS rls_cnt
       FROM pg_tables
       WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`
    );
    const businessTables = tblRes.rows[0].cnt as number;
    const rlsTables = tblRes.rows[0].rls_cnt as number;
    record(
      'DB-03',
      '業務資料表數量與全表 RLS 啟用',
      businessTables >= 36 && rlsTables === businessTables,
      `businessTables=${businessTables}, rlsEnabled=${rlsTables}`
    );

    // 4. 驗證 7 個新遷移欄位與索引存在
    const colRes = await client.query(
      `SELECT table_name || '.' || column_name AS col
       FROM information_schema.columns
       WHERE table_schema = 'public'
         AND (
           (table_name = 'ExamAttempt' AND column_name = 'assignedQuestionIds') OR
           (table_name = 'PracticalTask' AND column_name = 'defaultJsCode') OR
           (table_name = 'PracticalProgress' AND column_name = 'savedJsCode') OR
           (table_name = 'WrongQuestionRecord' AND column_name IN ('consecutiveCorrectCount','masteryStatus','firstWrongAt','lastAttemptAt'))
         )
       ORDER BY 1`
    );
    const idxRes = await client.query(
      `SELECT indexname FROM pg_indexes
       WHERE schemaname = 'public' AND indexname = 'WrongQuestionRecord_userId_masteryStatus_idx'`
    );
    record(
      'DB-04',
      'Schema Migration 完整性（7 欄位 + 1 索引）',
      colRes.rows.length === 7 && idxRes.rows.length === 1,
      `matchedColumns=${colRes.rows.length}/7, masteryIndex=${idxRes.rows.length}/1`
    );

    // 5. AuditLog RLS 政策與 Table ACL 雙重檢查
    const auditPolRes = await client.query(
      `SELECT policyname, cmd FROM pg_policies
       WHERE schemaname = 'public' AND tablename = 'AuditLog'
       ORDER BY policyname`
    );
    const auditPrivRes = await client.query(
      `SELECT
         has_table_privilege('app_runtime', 'public."AuditLog"', 'SELECT') AS sel,
         has_table_privilege('app_runtime', 'public."AuditLog"', 'INSERT') AS ins,
         has_table_privilege('app_runtime', 'public."AuditLog"', 'UPDATE') AS upd,
         has_table_privilege('app_runtime', 'public."AuditLog"', 'DELETE') AS del,
         has_table_privilege('app_runtime', 'public."AuditLog"', 'TRUNCATE') AS trc`
    );
    const cmds = auditPolRes.rows.map((r) => r.cmd).sort();
    const ap = auditPrivRes.rows[0];
    record(
      'DB-05',
      'AuditLog 雙層 Append-Only 靜態權限與 RLS 政策',
      cmds.length === 2 &&
        cmds[0] === 'INSERT' &&
        cmds[1] === 'SELECT' &&
        ap.sel &&
        ap.ins &&
        !ap.upd &&
        !ap.del &&
        !ap.trc,
      `policies=${JSON.stringify(cmds)}, acl=${JSON.stringify(ap)}`
    );

    // 6. anon / authenticated 撤權、migration_admin 表擁有權與新表 RLS 套用函式驗證
    const anonRes = await client.query(
      `SELECT
         CASE WHEN EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon')
              THEN has_table_privilege('anon', 'public."User"', 'SELECT') ELSE false END AS anon_user,
         CASE WHEN EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated')
              THEN has_table_privilege('authenticated', 'public."User"', 'SELECT') ELSE false END AS auth_user,
         EXISTS (
           SELECT 1 FROM pg_proc p
           JOIN pg_namespace n ON n.oid = p.pronamespace
           WHERE n.nspname = 'public' AND p.proname = 'apply_ctk_staging_rls_policies'
         ) AS has_rls_sync_fn,
         (
           SELECT count(*)::int FROM pg_tables
           WHERE schemaname = 'public' AND tablename <> '_prisma_migrations' AND tableowner = 'migration_admin'
         ) AS migration_owned_tables`
    );
    const secRow = anonRes.rows[0];
    record(
      'DB-06',
      'anon/authenticated 零存取、migration_admin 表擁有權與新表 RLS 套用函式',
      !secRow.anon_user &&
        !secRow.auth_user &&
        Boolean(secRow.has_rls_sync_fn) &&
        secRow.migration_owned_tables >= 36,
      `anonUserSelect=${secRow.anon_user}, authenticatedUserSelect=${secRow.auth_user}, hasRlsSyncFn=${secRow.has_rls_sync_fn}, migrationAdminOwnedTables=${secRow.migration_owned_tables}`
    );

    // 7. AuditLog Append-Only 與 _prisma_migrations 隔離實機回滾測試
    await client.query('BEGIN');
    let insertOk = false;
    let updBlocked = false;
    let delBlocked = false;
    let trcBlocked = false;
    let migBlocked = false;
    try {
      await client.query(
        `INSERT INTO public."AuditLog" ("id", "action", "details", "createdAt")
         VALUES ('00000000-0000-4000-a000-000000000098', 'STAGING_VERIFY_ROLLBACK', 'ephemeral check', CURRENT_TIMESTAMP)`
      );
      insertOk = true;

      for (const [label, sql] of [
        ['upd', `UPDATE public."AuditLog" SET action='TAMPER' WHERE id='00000000-0000-4000-a000-000000000098'`],
        ['del', `DELETE FROM public."AuditLog" WHERE id='00000000-0000-4000-a000-000000000098'`],
        ['trc', `TRUNCATE TABLE public."AuditLog"`],
        ['mig', `SELECT count(*) FROM public."_prisma_migrations"`],
      ] as const) {
        await client.query(`SAVEPOINT sp_${label}`);
        try {
          await client.query(sql);
        } catch {
          await client.query(`ROLLBACK TO SAVEPOINT sp_${label}`);
          if (label === 'upd') updBlocked = true;
          if (label === 'del') delBlocked = true;
          if (label === 'trc') trcBlocked = true;
          if (label === 'mig') migBlocked = true;
        }
      }
    } finally {
      await client.query('ROLLBACK');
    }
    record(
      'DB-07',
      'AuditLog Append-Only 與 _prisma_migrations 隔離實測（已回滾零殘留）',
      insertOk && updBlocked && delBlocked && trcBlocked && migBlocked,
      `insert=${insertOk}, updBlocked=${updBlocked}, delBlocked=${delBlocked}, trcBlocked=${trcBlocked}, prismaMigBlocked=${migBlocked}`
    );

    // 8. Seed 測試資料完整性檢核（--schema-only 模式僅回報筆數，不要求預先匯入資料）
    const countRes = await client.query(`
      SELECT
        (SELECT count(*)::int FROM public."Role") AS roles,
        (SELECT count(*)::int FROM public."Certification") AS certs,
        (SELECT count(*)::int FROM public."Subject") AS subjects,
        (SELECT count(*)::int FROM public."Question") AS questions,
        (SELECT count(*)::int FROM public."QuestionOption") AS options,
        (SELECT count(*)::int FROM public."PracticalTask") AS tasks,
        (SELECT count(*)::int FROM public."PracticalStep") AS steps,
        (SELECT count(*)::int FROM public."User") AS users
    `);
    const c = countRes.rows[0];
    const countsSummary = `Role=${c.roles}, Cert=${c.certs}, Subject=${c.subjects}, Question=${c.questions}, Option=${c.options}, PracticalTask=${c.tasks}, PracticalStep=${c.steps}, User=${c.users}`;
    if (schemaOnly) {
      record(
        'DB-08',
        '資料表筆數快照（--schema-only 模式：不自行匯入正式資料與帳號）',
        true,
        countsSummary
      );
    } else {
      record(
        'DB-08',
        '基礎角色、題庫、術科與初始帳號資料完整性',
        c.roles >= 3 &&
          c.certs === 1 &&
          c.subjects === 4 &&
          c.questions === 605 &&
          c.options === 2420 &&
          c.tasks === 5 &&
          c.steps === 71 &&
          c.users >= 1,
        countsSummary
      );
    }

    // 9. Migration #4 (CTK-EMAIL-01) & Migration #5 (Teacher Verification BATCH 02) + Triple Append-Only
    const newTablesRes = await client.query(
      `SELECT tablename, rowsecurity
       FROM pg_tables
       WHERE schemaname = 'public'
         AND tablename IN (
           'EmailTemplate', 'NotificationPreference', 'EmailNotification', 'EmailQueue', 'EmailDeliveryLog',
           'TeacherVerificationDocument', 'TeacherApplicationReviewLog'
         )
       ORDER BY tablename`
    );
    const newTableMap = new Map<string, boolean>(
      newTablesRes.rows.map((r) => [String(r.tablename), Boolean(r.rowsecurity)])
    );
    const expectedNewTables = [
      'EmailTemplate',
      'NotificationPreference',
      'EmailNotification',
      'EmailQueue',
      'EmailDeliveryLog',
      'TeacherVerificationDocument',
      'TeacherApplicationReviewLog',
    ];
    const missingNewTables = expectedNewTables.filter((t) => !newTableMap.has(t));
    const rlsMissingOnNew = expectedNewTables.filter((t) => newTableMap.get(t) === false);

    let tripleAppendOnlyOk = false;
    let appendOnlySummary = 'skipped (tables not yet migrated)';
    if (missingNewTables.length === 0) {
      const triplePrivRes = await client.query(
        `SELECT
           t.tbl,
           has_table_privilege('app_runtime', format('public.%I', t.tbl), 'SELECT') AS sel,
           has_table_privilege('app_runtime', format('public.%I', t.tbl), 'INSERT') AS ins,
           has_table_privilege('app_runtime', format('public.%I', t.tbl), 'UPDATE') AS upd,
           has_table_privilege('app_runtime', format('public.%I', t.tbl), 'DELETE') AS del,
           has_table_privilege('app_runtime', format('public.%I', t.tbl), 'TRUNCATE') AS trc
         FROM (VALUES ('AuditLog'), ('EmailDeliveryLog'), ('TeacherApplicationReviewLog')) AS t(tbl)`
      );
      tripleAppendOnlyOk = triplePrivRes.rows.every(
        (r) => r.sel && r.ins && !r.upd && !r.del && !r.trc
      );
      appendOnlySummary = triplePrivRes.rows
        .map((r) => `${r.tbl}(sel=${r.sel},ins=${r.ins},upd=${r.upd},del=${r.del},trc=${r.trc})`)
        .join('; ');
    }

    const batch02ColsRes = await client.query(
      `SELECT column_name
       FROM information_schema.columns
       WHERE table_schema = 'public'
         AND table_name = 'TeacherApplication'
         AND column_name IN ('revisionDueAt', 'revisionCount')`
    );
    const hasBatch02Cols = batch02ColsRes.rows.length === 2;

    record(
      'DB-09',
      'Migration #4/#5 資料表（43 表目標）、RLS 與三表雙重 Append-Only',
      missingNewTables.length === 0 &&
        rlsMissingOnNew.length === 0 &&
        hasBatch02Cols &&
        tripleAppendOnlyOk,
      `newTables=${expectedNewTables.length - missingNewTables.length}/7, missing=${JSON.stringify(missingNewTables)}, rlsMissing=${JSON.stringify(rlsMissingOnNew)}, batch02Cols=${batch02ColsRes.rows.length}/2, appendOnly=[${appendOnlySummary}]`
    );

    // 10. Migration #15 (Membership Upgrade + Option B Bidirectional Sync) 完整性、RLS 與擴充 Append-Only
    const mig15ColsRes = await client.query(
      `SELECT table_name || '.' || column_name AS col
       FROM information_schema.columns
       WHERE table_schema = 'public'
         AND (
           (table_name = 'User' AND column_name IN ('gender', 'birthday', 'avatarType', 'avatarPresetId', 'syncVersion', 'lastOriginEnv')) OR
           (table_name = 'UserProfile' AND column_name = 'syncVersion') OR
           (table_name = 'TeacherApplication' AND column_name = 'syncVersion')
         )
       ORDER BY 1`
    );
    const mig15TablesRes = await client.query(
      `SELECT tablename, rowsecurity
       FROM pg_tables
       WHERE schemaname = 'public'
         AND tablename IN (
           'VerificationChallenge', 'ProfileChangeLog', 'SyncOutboxEvent',
           'SyncInboxReceipt', 'SyncConflictQueue', 'SyncWatermark', 'SyncAuditLog'
         )
       ORDER BY tablename`
    );
    const mig15Map = new Map<string, boolean>(
      mig15TablesRes.rows.map((r) => [String(r.tablename), Boolean(r.rowsecurity)])
    );
    const expectedMig15Tables = [
      'VerificationChallenge',
      'ProfileChangeLog',
      'SyncOutboxEvent',
      'SyncInboxReceipt',
      'SyncConflictQueue',
      'SyncWatermark',
      'SyncAuditLog',
    ];
    const missingMig15Tables = expectedMig15Tables.filter((t) => !mig15Map.has(t));
    const rlsMissingMig15 = expectedMig15Tables.filter((t) => mig15Map.get(t) === false);

    let mig15AppendOnlyOk = false;
    let mig15AppendSummary = 'skipped (tables not yet migrated)';
    if (missingMig15Tables.length === 0) {
      const mig15PrivRes = await client.query(
        `SELECT
           t.tbl,
           has_table_privilege('app_runtime', format('public.%I', t.tbl), 'SELECT') AS sel,
           has_table_privilege('app_runtime', format('public.%I', t.tbl), 'INSERT') AS ins,
           has_table_privilege('app_runtime', format('public.%I', t.tbl), 'UPDATE') AS upd,
           has_table_privilege('app_runtime', format('public.%I', t.tbl), 'DELETE') AS del,
           has_table_privilege('app_runtime', format('public.%I', t.tbl), 'TRUNCATE') AS trc
         FROM (VALUES ('ProfileChangeLog'), ('SyncAuditLog')) AS t(tbl)`
      );
      mig15AppendOnlyOk = mig15PrivRes.rows.every(
        (r) => r.sel && r.ins && !r.upd && !r.del && !r.trc
      );
      mig15AppendSummary = mig15PrivRes.rows
        .map((r) => `${r.tbl}(sel=${r.sel},ins=${r.ins},upd=${r.upd},del=${r.del},trc=${r.trc})`)
        .join('; ');
    }

    record(
      'DB-10',
      'Migration #15 會員升級與 Option B 雙向同步結構、RLS 與 Append-Only 稽核表',
      mig15ColsRes.rows.length === 8 &&
        missingMig15Tables.length === 0 &&
        rlsMissingMig15.length === 0 &&
        mig15AppendOnlyOk,
      `matchedCols=${mig15ColsRes.rows.length}/8, tables=${expectedMig15Tables.length - missingMig15Tables.length}/7, missing=${JSON.stringify(missingMig15Tables)}, rlsMissing=${JSON.stringify(rlsMissingMig15)}, appendOnly=[${mig15AppendSummary}]`
    );

    // 11. Migration #16 (First-Party Cookie Consent & Privacy-Preserving Analytics) 完整性、RLS 與 Append-Only 稽核表
    const mig16TablesRes = await client.query(
      `SELECT tablename, rowsecurity
       FROM pg_tables
       WHERE schemaname = 'public'
         AND tablename IN (
           'cookie_consents',
           'analytics_events',
           'analytics_daily_summaries',
           'analytics_retention_logs'
         )
       ORDER BY tablename`
    );
    const mig16Map = new Map<string, boolean>(
      mig16TablesRes.rows.map((r) => [String(r.tablename), Boolean(r.rowsecurity)])
    );
    const expectedMig16Tables = [
      'cookie_consents',
      'analytics_events',
      'analytics_daily_summaries',
      'analytics_retention_logs',
    ];
    const missingMig16Tables = expectedMig16Tables.filter((t) => !mig16Map.has(t));
    const rlsMissingMig16 = expectedMig16Tables.filter((t) => mig16Map.get(t) === false);

    let mig16AppendOnlyOk = false;
    let mig16AppendSummary = 'skipped (tables not yet migrated)';
    if (missingMig16Tables.length === 0) {
      const mig16PrivRes = await client.query(
        `SELECT
           t.tbl,
           has_table_privilege('app_runtime', format('public.%I', t.tbl), 'SELECT') AS sel,
           has_table_privilege('app_runtime', format('public.%I', t.tbl), 'INSERT') AS ins,
           has_table_privilege('app_runtime', format('public.%I', t.tbl), 'UPDATE') AS upd,
           has_table_privilege('app_runtime', format('public.%I', t.tbl), 'DELETE') AS del,
           has_table_privilege('app_runtime', format('public.%I', t.tbl), 'TRUNCATE') AS trc
         FROM (VALUES ('analytics_retention_logs')) AS t(tbl)`
      );
      mig16AppendOnlyOk = mig16PrivRes.rows.every(
        (r) => r.sel && r.ins && !r.upd && !r.del && !r.trc
      );
      mig16AppendSummary = mig16PrivRes.rows
        .map((r) => `${r.tbl}(sel=${r.sel},ins=${r.ins},upd=${r.upd},del=${r.del},trc=${r.trc})`)
        .join('; ');
    }

    record(
      'DB-11',
      'Migration #16 First-Party Cookie 同意與匿名分析資料表、RLS 與保留稽核 Append-Only',
      missingMig16Tables.length === 0 && rlsMissingMig16.length === 0 && mig16AppendOnlyOk,
      `tables=${expectedMig16Tables.length - missingMig16Tables.length}/4, missing=${JSON.stringify(missingMig16Tables)}, rlsMissing=${JSON.stringify(rlsMissingMig16)}, appendOnly=[${mig16AppendSummary}]`
    );

    const failed = checks.filter((item) => !item.passed);
    console.log('\n=============================================================================');
    console.log(`  驗證總結：${checks.length} 項｜通過：${checks.length - failed.length} 項｜失敗：${failed.length} 項`);
    console.log('=============================================================================');

    if (failed.length > 0) {
      process.exit(1);
    }
  } finally {
    await client.end().catch(() => {});
  }
}

main().catch((err) => {
  const msg = err instanceof Error ? err.message : String(err);
  console.error('[VERIFY STAGING DB FATAL ERROR]', msg);
  if (isPasswordAuthError(err)) {
    console.error(
      '[DIAGNOSTIC] TLS certificate chain & hostname verification SUCCEEDED, but PostgreSQL/Supavisor rejected the app_runtime password.'
    );
    console.error(
      '[HINT] If you just rotated the password, wait ~60s for Supabase Supavisor cache refresh and re-run with `-VerifyOnly -SchemaOnly` (no reset needed), or verify `rolvaliduntil` and SCRAM-SHA-256 in Staging SQL Editor.'
    );
  }
  process.exit(1);
});
