import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';

const REPO_ROOT = path.resolve(process.cwd(), '..');

describe('CTK-EMAIL-01: Schema, Additive Migration, RLS Append-Only & Secret Hygiene Audit', () => {
  it('defines all 5 additive Email models and 4 enums while reusing existing verification/audit models', () => {
    const schema = fs.readFileSync(path.join(REPO_ROOT, 'backend/prisma/schema.prisma'), 'utf8');

    for (const model of [
      'model EmailTemplate {',
      'model NotificationPreference {',
      'model EmailNotification {',
      'model EmailQueue {',
      'model EmailDeliveryLog {',
      'model EmailVerificationToken {',
      'model PasswordResetToken {',
      'model AuditLog {',
    ]) {
      expect(schema).toContain(model);
    }

    // Must not duplicate EmailVerification as a separate conflicting model
    expect(schema).not.toContain('model EmailVerification {');

    for (const en of [
      'enum EmailNotificationCategory {',
      'enum EmailNotificationStatus {',
      'enum EmailQueueStatus {',
      'enum EmailDeliveryAttemptStatus {',
    ]) {
      expect(schema).toContain(en);
    }
  });

  it('uses strictly additive DDL in migration 20261203120000_add_ctk_email_01_notification_module', () => {
    const sqlPath = path.join(
      REPO_ROOT,
      'backend/prisma/migrations/20261203120000_add_ctk_email_01_notification_module/migration.sql'
    );
    const sql = fs.readFileSync(sqlPath, 'utf8');

    expect(sql).toContain('CREATE TABLE "EmailTemplate"');
    expect(sql).toContain('CREATE TABLE "NotificationPreference"');
    expect(sql).toContain('CREATE TABLE "EmailNotification"');
    expect(sql).toContain('CREATE TABLE "EmailQueue"');
    expect(sql).toContain('CREATE TABLE "EmailDeliveryLog"');

    // Strictly additive: zero destructive statements
    expect(sql).not.toMatch(/\bDROP\s+TABLE\b/i);
    expect(sql).not.toMatch(/\bDROP\s+COLUMN\b/i);
    expect(sql).not.toMatch(/\bTRUNCATE\b/i);
  });

  it('enforces double Append-Only protection on both AuditLog and EmailDeliveryLog in Staging RLS SQL', () => {
    const rlsSql = fs.readFileSync(
      path.join(REPO_ROOT, 'scripts/database/supabase_staging_least_privilege_rls.sql'),
      'utf8'
    );

    expect(rlsSql).toContain('REVOKE UPDATE, DELETE, TRUNCATE ON TABLE public."EmailDeliveryLog" FROM app_runtime');
    expect(rlsSql).toContain("IF r.tablename IN ('AuditLog', 'EmailDeliveryLog') THEN");
    expect(rlsSql).toContain('app_runtime_append_select');
    expect(rlsSql).toContain('app_runtime_append_insert');
    // Must not target Production ref
    expect(rlsSql).not.toContain('ypibmyfxfhsyfdwxprpi');
  });

  it('contains zero hardcoded secrets or real deployment URLs in gas/ source files', () => {
    const gasDir = path.join(REPO_ROOT, 'gas');
    const requiredFiles = [
      'appsscript.json',
      'Main.gs',
      'Security.gs',
      'Templates.gs',
      'Mailer.gs',
      'README_GAS_DEPLOYMENT.md',
    ];

    for (const file of requiredFiles) {
      const fullPath = path.join(gasDir, file);
      expect(fs.existsSync(fullPath)).toBe(true);
      const content = fs.readFileSync(fullPath, 'utf8');
      // No real Google Apps Script deployment IDs (AKfycb...)
      expect(content).not.toMatch(/AKfycb[A-Za-z0-9_-]{20,}/);
      // No Production Supabase ref
      expect(content).not.toContain('ypibmyfxfhsyfdwxprpi');
    }
  });

  it('ensures frontend source never references GAS webhook URL or HMAC secret', () => {
    const apiTs = fs.readFileSync(path.join(REPO_ROOT, 'frontend/src/services/api.ts'), 'utf8');
    const modalTsx = fs.readFileSync(
      path.join(REPO_ROOT, 'frontend/src/components/NotificationCenterModal.tsx'),
      'utf8'
    );

    for (const content of [apiTs, modalTsx]) {
      expect(content).not.toContain('GAS_WEBHOOK_URL');
      expect(content).not.toContain('GAS_HMAC_SECRET');
      expect(content).not.toContain('script.google.com');
    }
  });
});
