/**
 * Interactive CLI for provisioning a dedicated non-Production test system administrator.
 *
 * Security invariants:
 * - Strictly blocks Production (ypibmyfxfhsyfdwxprpi / production profile).
 * - Never accepts plaintext passwords via argv and never logs passwords or hashes.
 * - Reads passwords with terminal echo disabled, hashes via hashPassword() (Argon2id / bcrypt).
 * - Refuses to overwrite existing reserved admins or escalate existing student/teacher accounts.
 */
import { argv } from 'node:process';
import { prisma } from '../src/config/database.js';
import { env } from '../src/config/env.js';
import { validateCloudRuntimeDatabaseUrl } from '../src/config/db-validation.js';
import {
  assertNonProductionBootstrapAllowed,
  assessTargetTestAdminEmail,
  DEFAULT_TEST_ADMIN_DISPLAY_NAME,
  DEFAULT_TEST_ADMIN_EMAIL,
  provisionDedicatedTestAdmin,
  TEST_ADMIN_ROLE_NAMES,
} from '../src/modules/auth/admin-bootstrap.service.js';
import { logSafeError } from '../src/utils/redaction.js';
import {
  promptConfirmedHiddenPassword,
  TerminalPrompter,
} from './lib/terminal-prompt.js';

async function main(): Promise<void> {
  const allowUpdate = argv.includes('--allow-update');
  const requirePasswordChange = argv.includes('--must-change-password');
  const prompter = new TerminalPrompter();

  console.log('=======================================================');
  console.log('CODE TO KNOW｜專用測試系統管理員帳號建置工具');
  console.log('=======================================================');

  const identity = assertNonProductionBootstrapAllowed(env);
  if (identity.environmentProfile === 'staging') {
    validateCloudRuntimeDatabaseUrl(env.DATABASE_URL);
  }

  console.log(`目標環境：${identity.environmentProfile}`);
  console.log(
    `資料庫目標：${identity.dbTarget} (${identity.dbHost ?? 'unknown'}:${identity.dbPort ?? '5432'}/${identity.dbName ?? 'unknown'}${identity.supabaseProjectRef ? `, ref=${identity.supabaseProjectRef}` : ''})`
  );
  console.log(`預期角色權限：${TEST_ADMIN_ROLE_NAMES.join(', ')}`);
  console.log('既有管理員、教師與學生帳號將維持不變。');
  console.log('-------------------------------------------------------');

  let email = DEFAULT_TEST_ADMIN_EMAIL;
  const maxEmailAttempts = 5;
  for (let attempt = 1; attempt <= maxEmailAttempts; attempt++) {
    const emailInput = await prompter.promptVisible(
      `測試管理員 Email (直接按 Enter 使用預設 ${DEFAULT_TEST_ADMIN_EMAIL}): `
    );
    const assessment = assessTargetTestAdminEmail(emailInput);
    if (assessment.ok) {
      email = assessment.email;
      break;
    }

    if (assessment.reason === 'reserved_admin') {
      console.warn(
        `[保留帳號防護] ${assessment.email} 為系統既有保留管理員帳號，禁止覆寫或變更；請改用專用測試信箱：${assessment.suggestedEmail}`
      );
    } else {
      console.warn(`[格式檢查] ${assessment.message}`);
    }

    if (attempt === maxEmailAttempts) {
      throw new Error(
        `多次輸入無效或保留的管理員 Email，已取消建置。請改用 ${DEFAULT_TEST_ADMIN_EMAIL}。`
      );
    }
  }

  const displayNameInput = await prompter.promptVisible(
    `顯示名稱 (直接按 Enter 使用預設 ${DEFAULT_TEST_ADMIN_DISPLAY_NAME}): `
  );
  const displayName = displayNameInput || DEFAULT_TEST_ADMIN_DISPLAY_NAME;

  const password = await promptConfirmedHiddenPassword(prompter);

  const confirmTarget = await prompter.promptVisible(
    `確認在 [${identity.environmentProfile}] 環境建置 ${email}？輸入 YES 繼續: `
  );
  if (confirmTarget !== 'YES') {
    throw new Error('未輸入 YES，已取消建置。');
  }

  const result = await provisionDedicatedTestAdmin(
    {
      email,
      password,
      displayName,
      allowExistingTestAdminUpdate: allowUpdate,
      mustChangePassword: requirePasswordChange,
      mechanism: 'cli-provision',
    },
    env
  );

  console.log('-------------------------------------------------------');
  console.log('建置結果（已遮罩敏感資訊）:');
  console.log(JSON.stringify(result, null, 2));
}

main()
  .catch((error) => {
    logSafeError('[admin:provision-test] Failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
