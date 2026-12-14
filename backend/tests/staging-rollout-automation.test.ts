import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';

const REPO_ROOT = path.resolve(process.cwd(), '..');

function readRepoFile(relPath: string): string {
  return fs.readFileSync(path.join(REPO_ROOT, relPath), 'utf8');
}

function readRepoBuffer(relPath: string): Buffer {
  return fs.readFileSync(path.join(REPO_ROOT, relPath));
}

describe('WAVE CTK-STAGING-FINAL — Backup, Rollout, Storage, RLS, Render & Seed Automation Checks', () => {
  it('enforces UTF-8 BOM + LF, AUTH-03 Production blocking, verify-full TLS, and pg_restore --list in Staging backup & rollout scripts', () => {
    for (const rel of [
      'scripts/database/backup-supabase-staging.ps1',
      'scripts/database/rollout-supabase-staging.ps1',
    ]) {
      const buf = readRepoBuffer(rel);
      const hasBom = buf.length >= 3 && buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf;
      const hasCr = buf.includes(0x0d);
      expect(hasBom, `${rel} must have UTF-8 BOM`).toBe(true);
      expect(hasCr, `${rel} must use LF line endings`).toBe(false);

      const content = buf.toString('utf8');
      expect(content).toContain("ypibmyfxfhsyfdwxprpi");
      expect(content).toContain("aws-0-ap-southeast-2");
      expect(content).toContain("AUTH-03 BLOCKED");
      expect(content).toContain("PGSSLMODE=verify-full");
      expect(content).toContain("AsSecureString");
      expect(content).toContain("postgres@sha256:3540c0362c809df084ffac0ae69fe794515f9de92692f02178bcdce0ef0302ac");
      expect(content).not.toMatch(/PGPASSWORD=[^\s"'$]/i);
    }

    const backupScript = readRepoFile('scripts/database/backup-supabase-staging.ps1');
    expect(backupScript).toContain('pg_restore --list');
    expect(backupScript).toContain('SHA256');
    expect(backupScript).toContain('Backup directory must be OUTSIDE the Git repository');

    const rolloutScript = readRepoFile('scripts/database/rollout-supabase-staging.ps1');
    expect(rolloutScript).toContain('Mandatory Staging backup failed. Zero cloud migrations were executed.');
    expect(rolloutScript).toContain('npx prisma migrate deploy');
    expect(rolloutScript).toContain('<KEEP_EXISTING>');
    expect(rolloutScript).toContain('supabase_staging_teacher_storage_bucket.sql');
    expect(rolloutScript).toContain('verify:staging:db');
  });

  it('verifies Migration #4 & #5 are additive (zero DROP/TRUNCATE) and Storage/RLS SQL are safely re-runnable', () => {
    const mig4 = readRepoFile(
      'backend/prisma/migrations/20261203120000_add_ctk_email_01_notification_module/migration.sql'
    );
    const mig5 = readRepoFile(
      'backend/prisma/migrations/20261204000000_add_teacher_verification_batch02/migration.sql'
    );

    for (const sql of [mig4, mig5]) {
      expect(sql).not.toMatch(/\bDROP\s+(TABLE|COLUMN|SCHEMA|TYPE)\b/i);
      expect(sql).not.toMatch(/\bTRUNCATE\b/i);
    }
    expect(mig4).toContain('CREATE TABLE "EmailDeliveryLog"');
    expect(mig5).toContain('CREATE TABLE "TeacherVerificationDocument"');
    expect(mig5).toContain('CREATE TABLE "TeacherApplicationReviewLog"');

    const bucketSql = readRepoFile('scripts/database/supabase_staging_teacher_storage_bucket.sql');
    expect(bucketSql).toContain("ON CONFLICT (id) DO UPDATE");
    expect(bucketSql).toContain("'teacher-verification-docs'");
    expect(bucketSql).toContain('5242880');

    const rlsSql = readRepoFile('scripts/database/supabase_staging_least_privilege_rls.sql');
    expect(rlsSql).toContain('CREATE OR REPLACE FUNCTION public.apply_ctk_staging_rls_policies()');
    expect(rlsSql).toContain('<KEEP_EXISTING>');
    expect(rlsSql).toContain("IF r.tablename IN ('AuditLog', 'EmailDeliveryLog', 'TeacherApplicationReviewLog', 'ResourceAccessLog', 'SecurityEvent', 'ProfileChangeLog', 'SyncAuditLog') THEN");
  });

  it('keeps Render Staging Storage & Email env variable names aligned across env.ts, .env.example, and GAS guide with zero secrets', () => {
    const envTs = readRepoFile('backend/src/config/env.ts');
    const envExample = readRepoFile('backend/.env.example');
    const gasReadme = readRepoFile('gas/README_GAS_DEPLOYMENT.md');

    for (const key of [
      'SUPABASE_STORAGE_URL',
      'SUPABASE_STORAGE_SERVICE_KEY',
      'TEACHER_DOCS_BUCKET',
      'EMAIL_PROVIDER',
      'GAS_WEBHOOK_URL',
      'GAS_HMAC_SECRET',
      'GAS_REQUEST_TIMEOUT_MS',
      'EMAIL_APP_BASE_URL',
      'EMAIL_DAILY_SOFT_LIMIT',
      'EMAIL_MANDATORY_RESERVE',
      'EMAIL_TEST_RECIPIENT_ALLOWLIST',
    ]) {
      expect(envTs, `env.ts missing ${key}`).toContain(key);
      expect(envExample, `.env.example missing ${key}`).toContain(key);
    }

    expect(gasReadme).toContain('CTK_GAS_HMAC_SECRET');
    expect(gasReadme).toContain('CTK_TEST_RECIPIENT_ALLOWLIST');
    expect(gasReadme).toContain('script.send_mail');
    expect(envExample).not.toMatch(/eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/);
  });

  it('verifies Staging Seed scripts are idempotent (upsert / deterministic IDs) and block Production targets', () => {
    const seedRoles = readRepoFile('backend/prisma/seed.ts');
    expect(seedRoles).toContain('prisma.role.upsert');
    expect(seedRoles).toContain('PLATFORM_ADMIN');

    const seedTheory = readRepoFile('backend/prisma/seed-theory-questions.ts');
    expect(seedTheory).toContain('validateSeedDatabaseUrl');
    expect(seedTheory).toContain('generateDeterministicUuid');
    expect(seedTheory).toContain('--dry-run');

    const seedPractical = readRepoFile('backend/prisma/seed-practical-tasks.ts');
    expect(seedPractical).toContain('validateSeedDatabaseUrl');
    expect(seedPractical).toContain('--dry-run');
  });
});
