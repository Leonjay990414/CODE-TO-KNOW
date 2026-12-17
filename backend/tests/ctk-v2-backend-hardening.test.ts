import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { prisma } from '../src/config/database.js';
import { DESIGNATED_OFFICIAL_EMAIL_FROM } from '../src/config/env.js';
import { optionalAuthenticate, SESSION_COOKIE_NAME } from '../src/middleware/authenticate.js';
import { PRISMA_MODEL_OWNERSHIP_INVENTORY } from '../src/utils/ownership.js';
import {
  ALLOWED_EMAIL_TEMPLATE_CODES,
  EMAIL_TEMPLATE_DEFINITIONS,
  isAllowedTemplateCode,
} from '../src/services/gas-signing.js';
import { renderOfficialTemplate } from '../src/services/email.templates.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '../..');

function loadGasTemplatesSandbox() {
  const templatesPath = path.join(REPO_ROOT, 'gas/Templates.gs');
  const code = fs.readFileSync(templatesPath, 'utf8');
  const sandbox: Record<string, unknown> = {};
  vm.runInNewContext(code, sandbox, { filename: 'gas/Templates.gs' });
  return sandbox as {
    CTK_ALLOWED_TEMPLATES: Record<string, { mandatory: boolean; defaultSubject: string }>;
    isAllowedGasTemplateCode: (code: string) => boolean;
    validateTemplateActionPath: (
      templateCode: string,
      variables: Record<string, unknown>,
      allowedOrigin: string
    ) => { ok: boolean; errorCode?: string };
    buildEmailTemplate: (
      templateCode: string,
      variables: Record<string, unknown>,
      allowedOrigin: string,
      customSubject?: string
    ) => { subject: string; textBody: string; htmlBody: string; mandatory: boolean };
  };
}

describe('CODE TO KNOW 2.0 Backend Auth, RBAC, Email & DB Integrity Hardening', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  describe('1. Auth Middleware Deduplication & Suspension Enforcement (optionalAuthenticate)', () => {
    it('imports optionalAuthenticate in auth.routes.ts without a duplicate local implementation', () => {
      const authRoutesPath = path.join(REPO_ROOT, 'backend/src/modules/auth/auth.routes.ts');
      const content = fs.readFileSync(authRoutesPath, 'utf8');

      expect(content).toContain("from '../../middleware/authenticate.js'");
      expect(content).toMatch(/import\s*\{[^}]*optionalAuthenticate[^}]*\}\s*from\s*'\.\.\/\.\.\/middleware\/authenticate\.js'/);
      expect(content).not.toMatch(/function\s+optionalAuthenticate\b/);
    });

    it('fails open as guest when session cookie is missing or non-string', async () => {
      const findUniqueSpy = vi.spyOn(prisma.session, 'findUnique');

      const reqMissing = { cookies: {} } as any;
      const nextMissing = vi.fn();
      await optionalAuthenticate(reqMissing, {} as any, nextMissing);
      expect(reqMissing.user).toBeUndefined();
      expect(reqMissing.sessionId).toBeUndefined();
      expect(nextMissing).toHaveBeenCalledWith();
      expect(findUniqueSpy).not.toHaveBeenCalled();

      const reqNonString = { cookies: { [SESSION_COOKIE_NAME]: ['bad'] } } as any;
      const nextNonString = vi.fn();
      await optionalAuthenticate(reqNonString, {} as any, nextNonString);
      expect(reqNonString.user).toBeUndefined();
      expect(nextNonString).toHaveBeenCalledWith();
      expect(findUniqueSpy).not.toHaveBeenCalled();
    });

    it('attaches req.user and req.sessionId for ACTIVE, non-deleted user with valid session', async () => {
      vi.spyOn(prisma.session, 'findUnique').mockResolvedValue({
        id: 'sess-active-1',
        revokedAt: null,
        expiresAt: new Date(Date.now() + 60 * 60 * 1000),
        user: {
          id: 'user-active-1',
          email: 'active@codetoknow.edu',
          displayName: 'Active Learner',
          status: 'ACTIVE',
          deletedAt: null,
          roles: [{ role: { name: 'STUDENT' } }],
        },
      } as any);

      const req = { cookies: { [SESSION_COOKIE_NAME]: 'valid-raw-token' } } as any;
      const next = vi.fn();
      await optionalAuthenticate(req, {} as any, next);

      expect(next).toHaveBeenCalledWith();
      expect(req.sessionId).toBe('sess-active-1');
      expect(req.user).toEqual({
        id: 'user-active-1',
        email: 'active@codetoknow.edu',
        displayName: 'Active Learner',
        roles: ['STUDENT'],
      });
    });

    it.each([
      { label: 'SUSPENDED status', status: 'SUSPENDED', deletedAt: null },
      { label: 'DISABLED status', status: 'DISABLED', deletedAt: null },
      { label: 'soft-deleted user', status: 'ACTIVE', deletedAt: new Date('2026-12-01T00:00:00Z') },
    ])('does NOT attach req.user for $label (fails open as guest)', async ({ status, deletedAt }) => {
      vi.spyOn(prisma.session, 'findUnique').mockResolvedValue({
        id: 'sess-blocked-1',
        revokedAt: null,
        expiresAt: new Date(Date.now() + 60 * 60 * 1000),
        user: {
          id: 'user-blocked-1',
          email: 'blocked@codetoknow.edu',
          displayName: 'Blocked User',
          status,
          deletedAt,
          roles: [{ role: { name: 'STUDENT' } }],
        },
      } as any);

      const req = { cookies: { [SESSION_COOKIE_NAME]: 'blocked-raw-token' } } as any;
      const next = vi.fn();
      await optionalAuthenticate(req, {} as any, next);

      expect(next).toHaveBeenCalledWith();
      expect(req.user).toBeUndefined();
      expect(req.sessionId).toBeUndefined();
    });
  });

  describe('2. 11 Official GAS Email Templates & Designated Official Sender', () => {
    const EXPECTED_11_TEMPLATES = [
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

    it('keeps designated official email as codetoknow.notification@gmail.com', () => {
      expect(DESIGNATED_OFFICIAL_EMAIL_FROM).toBe('codetoknow.notification@gmail.com');
    });

    it('supports all 11 template codes in gas-signing.ts and email.templates.ts', () => {
      expect(ALLOWED_EMAIL_TEMPLATE_CODES).toHaveLength(11);
      expect(new Set(ALLOWED_EMAIL_TEMPLATE_CODES)).toEqual(new Set(EXPECTED_11_TEMPLATES));
      expect(Object.keys(EMAIL_TEMPLATE_DEFINITIONS)).toHaveLength(11);

      const origin = 'https://code-to-know-staging-web.onrender.com';
      for (const code of EXPECTED_11_TEMPLATES) {
        expect(isAllowedTemplateCode(code)).toBe(true);
        const def = EMAIL_TEMPLATE_DEFINITIONS[code];
        expect(def.code).toBe(code);
        expect(def.subjectTemplate.length).toBeGreaterThan(0);

        const rendered = renderOfficialTemplate({
          templateCode: code,
          allowedOrigin: origin,
          variables: {
            displayName: '<script>alert(1)</script>王小明',
            verificationCode: '842910',
            actionPath:
              code === 'VERIFY_EMAIL'
                ? '/#verify-email?token=test'
                : code === 'PASSWORD_RESET'
                  ? '/#reset-password?token=test'
                  : '/',
            title: '系統通知標題',
            message: '測試通知內容',
            summary: '測試摘要',
          },
        });
        expect(rendered.subject.length).toBeGreaterThan(0);
        expect(rendered.text.length).toBeGreaterThan(0);
        expect(rendered.html).toContain(origin);
        expect(rendered.html).not.toContain('<script>alert(1)</script>');
      }
    });

    it('aligns gas/Templates.gs CTK_ALLOWED_TEMPLATES with all 11 official templates including PASSWORD_RESET_SUCCESS and ADMIN_NOTIFICATION', () => {
      const gas = loadGasTemplatesSandbox();
      const gasKeys = Object.keys(gas.CTK_ALLOWED_TEMPLATES);
      expect(gasKeys).toHaveLength(11);
      expect(new Set(gasKeys)).toEqual(new Set(EXPECTED_11_TEMPLATES));

      const origin = 'https://code-to-know-staging-web.onrender.com';
      for (const code of EXPECTED_11_TEMPLATES) {
        expect(gas.isAllowedGasTemplateCode(code)).toBe(true);
        const validation = gas.validateTemplateActionPath(
          code,
          {
            actionPath:
              code === 'VERIFY_EMAIL'
                ? '/#verify-email?token=abc'
                : code === 'PASSWORD_RESET'
                  ? '/#reset-password?token=xyz'
                  : undefined,
          },
          origin
        );
        expect(validation.ok).toBe(true);

        const rendered = gas.buildEmailTemplate(
          code,
          {
            displayName: '<b>測試者</b>',
            verificationCode: '123456',
            actionPath:
              code === 'VERIFY_EMAIL'
                ? '/#verify-email?token=abc'
                : code === 'PASSWORD_RESET'
                  ? '/#reset-password?token=xyz'
                  : undefined,
            title: '管理通知',
            message: '請確認審核案件',
          },
          origin
        );
        expect(rendered.subject).toBe(gas.CTK_ALLOWED_TEMPLATES[code].defaultSubject);
        expect(rendered.textBody.length).toBeGreaterThan(0);
        expect(rendered.htmlBody).toContain('碼上學｜CODE TO KNOW');
        expect(rendered.htmlBody).not.toContain('<b>測試者</b>');
      }

      expect(gas.CTK_ALLOWED_TEMPLATES.PASSWORD_RESET_SUCCESS.defaultSubject).toBe(
        EMAIL_TEMPLATE_DEFINITIONS.PASSWORD_RESET_SUCCESS.subjectTemplate
      );
      expect(gas.CTK_ALLOWED_TEMPLATES.ADMIN_NOTIFICATION.defaultSubject).toBe(
        EMAIL_TEMPLATE_DEFINITIONS.ADMIN_NOTIFICATION.subjectTemplate
      );
    });
  });

  describe('3. Ownership Inventory, RBAC Seed & Staging RLS / Verification Alignment', () => {
    it('marks UnitProgress, StudyTimeLog, and StudentWeaknessAnalysis as IMPLEMENTED in ownership.ts', () => {
      const ownershipPath = path.join(REPO_ROOT, 'backend/src/utils/ownership.ts');
      const ownershipSource = fs.readFileSync(ownershipPath, 'utf8');
      expect(ownershipSource).toContain('all 82 Prisma models');
      expect(ownershipSource).not.toContain('all 36 Prisma models');

      const byModel = new Map(PRISMA_MODEL_OWNERSHIP_INVENTORY.map((e) => [e.model, e]));
      expect(PRISMA_MODEL_OWNERSHIP_INVENTORY).toHaveLength(82);

      for (const modelName of ['UnitProgress', 'StudyTimeLog', 'StudentWeaknessAnalysis'] as const) {
        const entry = byModel.get(modelName);
        expect(entry, `${modelName} must exist in PRISMA_MODEL_OWNERSHIP_INVENTORY`).toBeDefined();
        expect(entry!.apiStatus).toBe('IMPLEMENTED');
        expect(entry!.notes).not.toContain('No HTTP module implemented yet');
      }
    });

    it('includes SYSTEM_OPERATOR role upsert in backend/prisma/seed.ts', () => {
      const seedPath = path.join(REPO_ROOT, 'backend/prisma/seed.ts');
      const seedContent = fs.readFileSync(seedPath, 'utf8');

      for (const role of ['STUDENT', 'TEACHER', 'ADMIN', 'PLATFORM_ADMIN', 'SYSTEM_OPERATOR']) {
        expect(seedContent).toContain(`'${role}'`);
      }
    });

    it('enforces append-only ACL and RLS policies for QuestionRevision, HtmlMaterialRevision, DeploymentLog, and analytics_retention_logs in Staging RLS SQL', () => {
      const rlsPath = path.join(REPO_ROOT, 'scripts/database/supabase_staging_least_privilege_rls.sql');
      const rlsSql = fs.readFileSync(rlsPath, 'utf8');

      expect(rlsSql).toContain('81 models');
      expect(rlsSql).toContain('16 migrations');

      for (const table of [
        'QuestionRevision',
        'HtmlMaterialRevision',
        'DeploymentLog',
        'analytics_retention_logs',
      ]) {
        expect(rlsSql).toContain(table);
      }

      expect(rlsSql).toContain(`to_regclass('public."QuestionRevision"') IS NOT NULL`);
      expect(rlsSql).toContain(`to_regclass('public."HtmlMaterialRevision"') IS NOT NULL`);
      expect(rlsSql).toContain(`to_regclass('public."DeploymentLog"') IS NOT NULL`);
      expect(rlsSql).toContain(`to_regclass('public.analytics_retention_logs') IS NOT NULL`);
    });

    it('includes DB-11 check for Migration #16 tables in verify-supabase-staging-db.ts', () => {
      const verifyPath = path.join(REPO_ROOT, 'backend/scripts/verify-supabase-staging-db.ts');
      const verifyContent = fs.readFileSync(verifyPath, 'utf8');

      expect(verifyContent).toContain("'DB-11'");
      for (const table of [
        'cookie_consents',
        'analytics_events',
        'analytics_daily_summaries',
        'analytics_retention_logs',
      ]) {
        expect(verifyContent).toContain(`'${table}'`);
      }
    });
  });
});
