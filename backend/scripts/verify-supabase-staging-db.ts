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

import 'dotenv/config';
import pg from 'pg';
import {
  APPROVED_PROD_PROJECT_REF,
  getApprovedStagingProjectRef,
  validateCloudRuntimeDatabaseUrl,
} from '../src/config/db-validation.js';
import { loadSupabaseCaCertificate, stripSslQueryParamsForPg } from '../src/config/supabase-ca.js';

interface CheckItem {
  id: string;
  name: string;
  passed: boolean;
  detail: string;
}

async function main() {
  const schemaOnly = process.argv.includes('--schema-only');
  const stagingRef = getApprovedStagingProjectRef();
  if (!stagingRef) {
    throw new Error(
      '[VERIFY STAGING DB ERROR] 必須先設定 STAGING_SUPABASE_PROJECT_REF 環境變數（且嚴禁等於 Production Ref）。'
    );
  }
  if (stagingRef === APPROVED_PROD_PROJECT_REF) {
    throw new Error('[AUTH-03 BLOCK] 嚴禁針對 Production Supabase 執行驗證！');
  }

  const validatedUrl = validateCloudRuntimeDatabaseUrl(process.env.DATABASE_URL);
  const parsed = new URL(validatedUrl);
  const caCert = loadSupabaseCaCertificate();

  console.log('=============================================================================');
  console.log('  CODE TO KNOW｜獨立 Supabase Staging 雲端資料庫安全與資料完整性驗收');
  console.log(`  Staging Ref : ${stagingRef} (與 Prod Ref ${APPROVED_PROD_PROJECT_REF} 不同)`);
  console.log(`  Host        : ${parsed.hostname}:${parsed.port || '5432'}`);
  console.log(`  Mode        : ${schemaOnly ? 'SCHEMA + SECURITY ONLY (--schema-only)' : 'FULL (SCHEMA + SECURITY + SEED COUNTS)'}`);
  console.log('  TLS Mode    : rejectUnauthorized=true + prod-supabase-ca.crt (RFC 6125 hostname check)');
  console.log('=============================================================================\n');

  const client = new pg.Client({
    // Strip sslmode from URL after validateCloudRuntimeDatabaseUrl() verified it,
    // preventing pg-connection-string from clobbering explicit ssl.ca (TLS-001).
    connectionString: stripSslQueryParamsForPg(validatedUrl),
    ssl: {
      rejectUnauthorized: true,
      ca: caCert,
    },
  });

  const checks: CheckItem[] = [];
  const record = (id: string, name: string, passed: boolean, detail: string) => {
    checks.push({ id, name, passed, detail });
    console.log(`${passed ? '[PASS]' : '[FAIL]'} [${id}] ${name} — ${detail}`);
  };

  await client.connect();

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
  const code = (err as any)?.code;
  const msg = err instanceof Error ? err.message : String(err);
  console.error('[VERIFY STAGING DB FATAL ERROR]', msg);
  if (code === '28P01' || /password authentication failed/i.test(msg)) {
    console.error(
      '[DIAGNOSTIC] TLS certificate chain & hostname verification SUCCEEDED, but PostgreSQL rejected the app_runtime password.'
    );
    console.error(
      '[HINT] Re-run with `-ResetRuntimePassword -VerifyOnly -SchemaOnly` to safely reset app_runtime password on Staging (no NOSUPERUSER clause), OR run in Staging SQL Editor: ALTER ROLE app_runtime WITH LOGIN PASSWORD \'<NEW_STRONG_PASSWORD>\' NOCREATEDB NOCREATEROLE NOBYPASSRLS;'
    );
  }
  process.exit(1);
});
