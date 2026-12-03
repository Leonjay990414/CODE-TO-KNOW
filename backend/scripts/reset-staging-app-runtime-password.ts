/**
 * CODE TO KNOW — Independent Supabase Staging `app_runtime` Password & Role Audit Helper
 *
 * SECURITY GUARANTEES:
 * 1. Strictly targets ONLY STAGING_SUPABASE_PROJECT_REF (permanently blocks Production Ref ypibmyfxfhsyfdwxprpi).
 * 2. Enforces strict TLS (rejectUnauthorized: true + prod-supabase-ca.crt + RFC 6125 hostname check).
 * 3. Uses Hosted-Supabase-compatible ALTER ROLE (NO `NOSUPERUSER` clause, avoiding PG16/17 42501 error).
 * 4. Verifies `rolsuper=false`, `rolcreatedb=false`, `rolcreaterole=false`, `rolcanlogin=true`, `rolbypassrls=false`.
 * 5. Never logs passwords, tokens, or connection strings.
 */

import 'dotenv/config';
import pg from 'pg';
import {
  APPROVED_PROD_PROJECT_REF,
  getApprovedStagingProjectRef,
  getApprovedStagingPoolerHost,
} from '../src/config/db-validation.js';
import { loadSupabaseCaCertificate, stripSslQueryParamsForPg } from '../src/config/supabase-ca.js';

async function main() {
  const stagingRef = getApprovedStagingProjectRef();
  if (!stagingRef) {
    throw new Error('[STAGING RESET ERROR] STAGING_SUPABASE_PROJECT_REF is required.');
  }
  if (stagingRef === APPROVED_PROD_PROJECT_REF) {
    throw new Error('[AUTH-03 BLOCK] Refusing to run against Supabase Production.');
  }

  const adminUrl = process.env.MIGRATION_DATABASE_URL?.trim();
  const newRuntimePassword = process.env.NEW_APP_RUNTIME_PASSWORD;

  if (!adminUrl) {
    throw new Error('[STAGING RESET ERROR] MIGRATION_DATABASE_URL is required.');
  }
  if (!newRuntimePassword || newRuntimePassword.length < 12) {
    throw new Error('[STAGING RESET ERROR] NEW_APP_RUNTIME_PASSWORD must be at least 12 characters.');
  }
  if (newRuntimePassword === '<STRONG_RUNTIME_PASSWORD>') {
    throw new Error('[STAGING RESET ERROR] Placeholder password is not allowed.');
  }

  const parsed = new URL(adminUrl);
  const host = parsed.hostname.toLowerCase();
  const user = decodeURIComponent(parsed.username || '').toLowerCase();
  const expectedPooler = getApprovedStagingPoolerHost();

  if (host.includes(APPROVED_PROD_PROJECT_REF) || user.includes(APPROVED_PROD_PROJECT_REF)) {
    throw new Error('[AUTH-03 BLOCK] Connection URL targets Production Ref. Aborted.');
  }
  if (expectedPooler && host !== expectedPooler) {
    throw new Error(`[STAGING RESET ERROR] Host '${host}' does not match expected Staging pooler '${expectedPooler}'.`);
  }
  if (user !== `postgres.${stagingRef}`) {
    throw new Error(`[STAGING RESET ERROR] Expected Staging admin user 'postgres.${stagingRef}'.`);
  }

  const caCert = loadSupabaseCaCertificate();
  const client = new pg.Client({
    connectionString: stripSslQueryParamsForPg(adminUrl),
    ssl: {
      rejectUnauthorized: true,
      ca: caCert,
    },
  });

  await client.connect();
  try {
    const whoRes = await client.query('SELECT current_user, session_user, current_database()');
    console.log('[AUDIT] Connected admin session:', JSON.stringify(whoRes.rows[0]));

    const rolesBefore = await client.query(
      `SELECT rolname, rolsuper, rolcreatedb, rolcreaterole, rolcanlogin, rolbypassrls
       FROM pg_roles
       WHERE rolname IN (current_user, 'postgres', 'app_runtime', 'migration_admin')
       ORDER BY rolname`
    );
    console.log('[AUDIT] pg_roles:', JSON.stringify(rolesBefore.rows));

    const membersRes = await client.query(
      `SELECT r.rolname AS role_name, m.rolname AS member_name, am.admin_option
       FROM pg_auth_members am
       JOIN pg_roles r ON r.oid = am.roleid
       JOIN pg_roles m ON m.oid = am.member
       WHERE r.rolname IN ('app_runtime', 'migration_admin')
       ORDER BY r.rolname, m.rolname`
    );
    console.log('[AUDIT] pg_auth_members:', JSON.stringify(membersRes.rows));

    const callerBypass = Boolean(
      rolesBefore.rows.find((r) => r.rolname === whoRes.rows[0].current_user)?.rolbypassrls
    );
    const bypassClause = callerBypass ? ' NOBYPASSRLS' : '';

    // Enforce SCRAM-SHA-256 (required by Supabase Supavisor) and non-expiring role validity
    await client.query(`SET password_encryption = 'scram-sha-256'`);
    const encRes = await client.query(`SHOW password_encryption`);
    console.log('[AUDIT] Session password_encryption:', encRes.rows[0]?.password_encryption);

    // Safe parameterized literal escaping via PostgreSQL format('%L', $1) — zero password logging
    const escapedRes = await client.query(`SELECT format('%L', $1::text) AS lit`, [newRuntimePassword]);
    const literalPw: string = escapedRes.rows[0].lit;

    const appExists = rolesBefore.rows.some((r) => r.rolname === 'app_runtime');
    if (appExists) {
      await client.query(
        `ALTER ROLE app_runtime WITH LOGIN PASSWORD ${literalPw} VALID UNTIL 'infinity' NOCREATEDB NOCREATEROLE${bypassClause}`
      );
      console.log('[PASS] ALTER ROLE app_runtime password updated (SCRAM-SHA-256, VALID UNTIL infinity, NO NOSUPERUSER).');
    } else {
      await client.query(
        `CREATE ROLE app_runtime WITH LOGIN PASSWORD ${literalPw} VALID UNTIL 'infinity' NOCREATEDB NOCREATEROLE${bypassClause}`
      );
      console.log('[PASS] CREATE ROLE app_runtime succeeded (SCRAM-SHA-256, VALID UNTIL infinity).');
    }

    const verifyRes = await client.query(
      `SELECT rolname, rolsuper, rolcreatedb, rolcreaterole, rolcanlogin, rolbypassrls, rolvaliduntil
       FROM pg_roles
       WHERE rolname = 'app_runtime'`
    );
    const app = verifyRes.rows[0];
    if (!app || app.rolsuper || app.rolcreatedb || app.rolcreaterole || !app.rolcanlogin || app.rolbypassrls) {
      throw new Error(`[SECURITY ASSERTION FAILED] Unexpected app_runtime attributes: ${JSON.stringify(app)}`);
    }
    console.log('[PASS] Post-reset app_runtime least-privilege verified:', JSON.stringify(app));
  } finally {
    await client.end().catch(() => {});
  }
}

main().catch((err) => {
  console.error('[STAGING RESET FATAL ERROR]', err instanceof Error ? err.message : String(err));
  process.exit(1);
});
