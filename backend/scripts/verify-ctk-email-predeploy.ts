/**
 * CTK-EMAIL-01｜BATCH 05｜可重複執行之 Staging 部署前自動檢查工具
 *
 * Security invariants:
 * - NEVER outputs any secret values (GAS_HMAC_SECRET, GAS_WEBHOOK_URL, tokens, DB credentials).
 * - NEVER modifies Production, NEVER sends real emails (probe mode only executes signed action='health').
 * - Exits non-zero whenever any mandatory check fails or requires manual user action.
 *
 * Usage:
 *   npm run verify:email:predeploy                  # Full local + env check (runs CTK-EMAIL-01 tests)
 *   npm run verify:email:predeploy -- --skip-tests  # Fast config/integrity check without running vitest
 *   npm run verify:email:predeploy -- --probe-gas   # Also runs live signed health probe (zero email sent)
 */

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execSync } from 'node:child_process';
import dotenv from 'dotenv';
import { GasEmailProvider } from '../src/services/gas-email.provider.js';

dotenv.config();

type CheckStatus = 'PASS' | 'FAIL' | 'NEEDS_USER_ACTION';

interface CheckResult {
  id: string;
  name: string;
  status: CheckStatus;
  detail: string;
  userAction?: string;
}

const DESIGNATED_SENDER = 'codetoknow.notification@gmail.com';
const DESIGNATED_SENDER_NAME = 'CODE TO KNOW';
const PROD_SUPABASE_REF = 'ypibmyfxfhsyfdwxprpi';
const BLOCKED_PROD_HOSTS = new Set([
  'code-to-know-web.onrender.com',
  'code-to-know-api.onrender.com',
  'codetoknow.tw',
  'www.codetoknow.tw',
]);
const EXPECTED_OAUTH_SCOPES = [
  'https://www.googleapis.com/auth/script.send_mail',
  'https://www.googleapis.com/auth/userinfo.email',
];
const GAS_FILES = ['appsscript.json', 'Main.gs', 'Security.gs', 'Templates.gs', 'Mailer.gs'] as const;

const args = new Set(process.argv.slice(2));
const skipTests = args.has('--skip-tests');
const probeGas = args.has('--probe-gas');

const repoRoot = path.resolve(process.cwd(), '..');
const gasDir = path.join(repoRoot, 'gas');
const importPackagePath = path.join(repoRoot, 'docs', 'reports', 'CTK_EMAIL_01_GAS_IMPORT_PACKAGE.md');

const results: CheckResult[] = [];

function record(result: CheckResult): void {
  results.push(result);
}

function runCmd(cmd: string, cwd: string = repoRoot): { ok: boolean; stdout: string } {
  try {
    const out = execSync(cmd, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    return { ok: true, stdout: out.trim() };
  } catch (err: any) {
    const stdout = typeof err?.stdout === 'string' ? err.stdout.trim() : '';
    return { ok: false, stdout };
  }
}

function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function extractHostname(rawUrl: string): string | null {
  try {
    return new URL(rawUrl).hostname.toLowerCase();
  } catch {
    return null;
  }
}

async function main(): Promise<void> {
  console.log('======================================================================');
  console.log('  CTK-EMAIL-01｜Staging GAS 部署前自動檢查（BATCH 05）');
  console.log('  模式：唯讀檢核｜零密鑰輸出｜零真實寄信');
  console.log('======================================================================\n');

  // 1. Git branch & workspace check
  const branchRes = runCmd('git branch --show-current');
  const statusRes = runCmd('git status --short');
  const currentBranch = branchRes.stdout;
  if (!branchRes.ok || currentBranch !== 'develop') {
    record({
      id: '01',
      name: 'Git 分支及工作區',
      status: 'FAIL',
      detail: `目前分支為 "${currentBranch || 'unknown'}"，僅允許在 develop 分支作業（禁止 main）。`,
      userAction: '請先切換回 develop 分支：git checkout develop',
    });
  } else {
    const dirtyCount = statusRes.stdout ? statusRes.stdout.split(/\r?\n/).filter(Boolean).length : 0;
    record({
      id: '01',
      name: 'Git 分支及工作區',
      status: 'PASS',
      detail: `分支為 develop（工作區變更檔數：${dirtyCount}；未觸動 main）。`,
    });
  }

  // 2. Automated test suite verification
  if (skipTests) {
    record({
      id: '02',
      name: 'CTK-EMAIL-01 測試結果',
      status: 'PASS',
      detail: '已依 --skip-tests 略過即時執行（正式部署前請執行不帶 --skip-tests 之完整檢核）。',
    });
  } else {
    const testCmd =
      'npx vitest run tests/ctk-email-01-gas-security.test.ts tests/ctk-email-01-persistent-email.test.ts tests/ctk-email-01-final-hardening.test.ts tests/ctk-email-01-gmail-oauth-and-queue.test.ts tests/ctk-email-01-api-routes.test.ts tests/ctk-email-01-migration-rls.test.ts';
    const testRun = runCmd(testCmd, process.cwd());
    if (testRun.ok) {
      const summaryLine =
        testRun.stdout
          .split(/\r?\n/)
          .find((l) => l.includes('Tests') && l.includes('passed')) || 'All CTK-EMAIL-01 suites passed';
      record({
        id: '02',
        name: 'CTK-EMAIL-01 測試結果',
        status: 'PASS',
        detail: summaryLine.trim(),
      });
    } else {
      record({
        id: '02',
        name: 'CTK-EMAIL-01 測試結果',
        status: 'FAIL',
        detail: 'CTK-EMAIL-01 自動化測試未全數通過。',
        userAction: '請先修復失敗測試後重新執行 npm run verify:email:predeploy。',
      });
    }
  }

  // 3. GAS source integrity & import package SHA-256 sync
  const missingGas: string[] = [];
  const integrityIssues: string[] = [];
  const importPkgContent = fs.existsSync(importPackagePath)
    ? fs.readFileSync(importPackagePath, 'utf8')
    : '';

  for (const file of GAS_FILES) {
    const full = path.join(gasDir, file);
    if (!fs.existsSync(full)) {
      missingGas.push(file);
      continue;
    }
    const raw = fs.readFileSync(full);
    const text = raw.toString('utf8');
    if (raw.length === 0) integrityIssues.push(`${file} 為空檔案`);
    if (/function\s+myFunction\s*\(/.test(text)) integrityIssues.push(`${file} 殘留預設 myFunction()`);
    if (/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]{20,}/.test(text)) {
      integrityIssues.push(`${file} 疑似含硬編碼 GAS URL`);
    }
    if (/AIza[0-9A-Za-z_-]{20,}|GOCSPX-[0-9A-Za-z_-]{10,}|-----BEGIN (RSA |EC )?PRIVATE KEY/.test(text)) {
      integrityIssues.push(`${file} 疑似含硬編碼金鑰`);
    }
    const sha = crypto.createHash('sha256').update(raw).digest('hex').toUpperCase();
    if (!importPkgContent || !importPkgContent.includes(sha)) {
      integrityIssues.push(`${file} 與 CTK_EMAIL_01_GAS_IMPORT_PACKAGE.md SHA-256 不同步`);
    }
  }

  if (missingGas.length > 0 || integrityIssues.length > 0) {
    record({
      id: '03',
      name: 'GAS 檔案完整性與匯入包同步',
      status: 'FAIL',
      detail: [...missingGas.map((m) => `缺少 ${m}`), ...integrityIssues].join('；'),
      userAction: '請補齊 GAS 檔案並重新同步 docs/reports/CTK_EMAIL_01_GAS_IMPORT_PACKAGE.md。',
    });
  } else {
    record({
      id: '03',
      name: 'GAS 檔案完整性與匯入包同步',
      status: 'PASS',
      detail: '5 個正式 GAS 檔案齊全、零硬編碼密鑰、零 myFunction()，且與匯入包 SHA-256 100% 同步。',
    });
  }

  // 4. Required Staging environment variables presence
  const emailProvider = (process.env.EMAIL_PROVIDER || '').trim().toLowerCase();
  const gasEnvironment = (process.env.GAS_ENVIRONMENT || '').trim().toLowerCase();
  const gasWebhookUrl = (process.env.GAS_WEBHOOK_URL || '').trim();
  const gasHmacSecret = (process.env.GAS_HMAC_SECRET || '').trim();
  const emailAppBaseUrl = (process.env.EMAIL_APP_BASE_URL || '').trim();
  const allowlistRaw = (process.env.EMAIL_TEST_RECIPIENT_ALLOWLIST || '').trim();

  const missingEnvKeys: string[] = [];
  if (emailProvider !== 'gas') missingEnvKeys.push('EMAIL_PROVIDER=gas');
  if (gasEnvironment !== 'staging') missingEnvKeys.push('GAS_ENVIRONMENT=staging');
  if (!gasWebhookUrl) missingEnvKeys.push('GAS_WEBHOOK_URL');
  if (!gasHmacSecret) missingEnvKeys.push('GAS_HMAC_SECRET');
  if (!emailAppBaseUrl) missingEnvKeys.push('EMAIL_APP_BASE_URL');
  if (!allowlistRaw) missingEnvKeys.push('EMAIL_TEST_RECIPIENT_ALLOWLIST');

  if (missingEnvKeys.length > 0) {
    record({
      id: '04',
      name: 'Staging 必要環境變數存在性',
      status: 'NEEDS_USER_ACTION',
      detail: `目前執行環境缺少或未對齊 Staging 設定：${missingEnvKeys.join(', ')}（未顯示任何密鑰值）。`,
      userAction:
        '請於 Render Staging API（或本機暫時環境變數進行驗收前）填入 EMAIL_PROVIDER=gas、GAS_ENVIRONMENT=staging、GAS_WEBHOOK_URL、GAS_HMAC_SECRET、EMAIL_APP_BASE_URL 與 EMAIL_TEST_RECIPIENT_ALLOWLIST。',
    });
  } else {
    record({
      id: '04',
      name: 'Staging 必要環境變數存在性',
      status: 'PASS',
      detail: '所有必要 Staging 郵件環境變數皆已存在（值已遮罩保護）。',
    });
  }

  // 5. HMAC configuration presence & strength
  const hmacValid =
    gasHmacSecret.length >= 32 &&
    !gasHmacSecret.toLowerCase().includes('dev-insecure') &&
    !gasHmacSecret.toLowerCase().includes('changeme');

  if (!gasHmacSecret) {
    record({
      id: '05',
      name: 'HMAC 共享密鑰設定存在性',
      status: 'NEEDS_USER_ACTION',
      detail: '尚未於目前環境設定 GAS_HMAC_SECRET。',
      userAction:
        '於本機 PowerShell 產生 64 字元 hex 密鑰後，分別填入 GAS Script Properties (CTK_GAS_HMAC_SECRET) 與 Render Staging API (GAS_HMAC_SECRET)，切勿貼至對話紀錄。',
    });
  } else if (!hmacValid) {
    record({
      id: '05',
      name: 'HMAC 共享密鑰設定存在性',
      status: 'FAIL',
      detail: `GAS_HMAC_SECRET 長度不足或為不安全佔位值（目前長度 ${gasHmacSecret.length}，須 ≥ 32 字元）。`,
      userAction: '請重新產生 64 字元高熵隨機 hex 密鑰並同步更新 GAS 與 Render Staging。',
    });
  } else {
    record({
      id: '05',
      name: 'HMAC 共享密鑰設定存在性',
      status: 'PASS',
      detail: `GAS_HMAC_SECRET 已設定且符合強度要求（長度 ${gasHmacSecret.length} 字元，明文已隱藏）。`,
    });
  }

  // 6. Staging recipient allowlist non-empty (Fail-Closed)
  const validAllowlistEmails = allowlistRaw
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter((s) => isValidEmail(s));

  if (validAllowlistEmails.length === 0) {
    record({
      id: '06',
      name: 'Staging 收件白名單非空（Fail-Closed）',
      status: 'NEEDS_USER_ACTION',
      detail: 'EMAIL_TEST_RECIPIENT_ALLOWLIST 為空或無有效電子郵件；Staging 將啟動 Fail-Closed 全面阻斷寄信。',
      userAction:
        '請在 GAS Script Properties (CTK_TEST_RECIPIENT_ALLOWLIST) 與 Render Staging (EMAIL_TEST_RECIPIENT_ALLOWLIST) 同步填入受控測試信箱。',
    });
  } else {
    record({
      id: '06',
      name: 'Staging 收件白名單非空（Fail-Closed）',
      status: 'PASS',
      detail: `已設定 ${validAllowlistEmails.length} 筆合法白名單測試收件信箱（地址已隱藏）。`,
    });
  }

  // 7. Designated sender account & unified brand check
  const securitySrc = fs.existsSync(path.join(gasDir, 'Security.gs'))
    ? fs.readFileSync(path.join(gasDir, 'Security.gs'), 'utf8')
    : '';
  const allGasSrc = GAS_FILES.map((f) =>
    fs.existsSync(path.join(gasDir, f)) ? fs.readFileSync(path.join(gasDir, f), 'utf8') : ''
  ).join('\n');
  const emailFrom = (process.env.EMAIL_FROM || DESIGNATED_SENDER).trim().toLowerCase();
  const senderName = (process.env.GMAIL_SENDER_NAME || DESIGNATED_SENDER_NAME).trim();
  const gasExpectedSender = (process.env.GAS_EXPECTED_SENDER_EMAIL || '').trim().toLowerCase();
  const gmailSenderEmail = (process.env.GMAIL_SENDER_EMAIL || '').trim().toLowerCase();

  const senderIssues: string[] = [];
  if (!securitySrc.includes(`'${DESIGNATED_SENDER}'`)) {
    senderIssues.push(`gas/Security.gs 未鎖定 ${DESIGNATED_SENDER}`);
  }
  if (emailFrom !== DESIGNATED_SENDER) {
    senderIssues.push(`EMAIL_FROM=${emailFrom}（須為 ${DESIGNATED_SENDER}）`);
  }
  if (senderName !== DESIGNATED_SENDER_NAME || /\bCHUANG\b/i.test(senderName)) {
    senderIssues.push(`GMAIL_SENDER_NAME=${senderName}（須為 ${DESIGNATED_SENDER_NAME}）`);
  }
  if (gasExpectedSender && gasExpectedSender !== DESIGNATED_SENDER) {
    senderIssues.push(`GAS_EXPECTED_SENDER_EMAIL=${gasExpectedSender}（須為 ${DESIGNATED_SENDER}）`);
  }
  if (gmailSenderEmail && gmailSenderEmail !== DESIGNATED_SENDER) {
    senderIssues.push(`GMAIL_SENDER_EMAIL=${gmailSenderEmail}（須為 ${DESIGNATED_SENDER}）`);
  }
  if (/\bCHUANG\b/i.test(allGasSrc)) {
    senderIssues.push('GAS 原始碼偵測到禁用字樣 CHUANG');
  }

  if (senderIssues.length > 0) {
    record({
      id: '07',
      name: '指定官方寄件帳號與品牌鎖定',
      status: 'FAIL',
      detail: `指定帳號或品牌不一致：${senderIssues.join('；')}。`,
      userAction: `確認 EMAIL_FROM、GMAIL_SENDER_NAME="${DESIGNATED_SENDER_NAME}"、CTK_EXPECTED_SENDER_EMAIL 與 Google 帳號皆對齊 ${DESIGNATED_SENDER} 及品牌 CODE TO KNOW。`,
    });
  } else {
    record({
      id: '07',
      name: '指定官方寄件帳號與品牌鎖定',
      status: 'PASS',
      detail: `EMAIL_FROM 與 GAS 寄件帳號皆對齊 ${DESIGNATED_SENDER}，寄件顯示名稱對齊 "${DESIGNATED_SENDER_NAME}" 且零 CHUANG 殘留。`,
    });
  }

  // 8. GAS manifest & deployment configuration check
  let manifestOk = false;
  let manifestDetail = '';
  try {
    const manifest = JSON.parse(fs.readFileSync(path.join(gasDir, 'appsscript.json'), 'utf8'));
    const scopes: string[] = Array.isArray(manifest.oauthScopes) ? manifest.oauthScopes : [];
    const exactScopes =
      scopes.length === EXPECTED_OAUTH_SCOPES.length &&
      EXPECTED_OAUTH_SCOPES.every((s) => scopes.includes(s));
    manifestOk =
      manifest.runtimeVersion === 'V8' &&
      manifest.timeZone === 'Asia/Taipei' &&
      exactScopes &&
      manifest.webapp?.executeAs === 'USER_DEPLOYING' &&
      manifest.webapp?.access === 'ANYONE_ANONYMOUS';
    manifestDetail = manifestOk
      ? 'appsscript.json 符合 V8、Asia/Taipei、最小 2 項 OAuth Scope、Execute as Me、Access Anyone（搭配強制 HMAC）。'
      : 'appsscript.json 欄位或 OAuth Scopes 與安全規格不符。';
  } catch {
    manifestDetail = '無法解析 gas/appsscript.json。';
  }
  record({
    id: '08',
    name: 'GAS 部署與最小權限設定',
    status: manifestOk ? 'PASS' : 'FAIL',
    detail: manifestDetail,
    ...(manifestOk ? {} : { userAction: '請檢查 gas/appsscript.json 與 GAS 部署設定。' }),
  });

  // 9. Production isolation & frontend secret zero-leak check
  const prodViolations: string[] = [];
  if (gasEnvironment === 'production') prodViolations.push('GAS_ENVIRONMENT 不得為 production');
  if ((process.env.STAGING_SUPABASE_PROJECT_REF || '').toLowerCase() === PROD_SUPABASE_REF) {
    prodViolations.push('STAGING_SUPABASE_PROJECT_REF 指向 Production Supabase');
  }
  if ((process.env.DATABASE_URL || '').toLowerCase().includes(PROD_SUPABASE_REF)) {
    prodViolations.push('DATABASE_URL 指向 Production Supabase');
  }
  for (const [label, rawUrl] of [
    ['EMAIL_APP_BASE_URL', emailAppBaseUrl],
    ['FRONTEND_URL', process.env.FRONTEND_URL || ''],
    ['CORS_ORIGIN', process.env.CORS_ORIGIN || ''],
  ]) {
    if (rawUrl) {
      const host = extractHostname(rawUrl);
      if (host && BLOCKED_PROD_HOSTS.has(host)) {
        prodViolations.push(`${label} 指向 Production 網域 (${host})`);
      }
    }
  }

  // Scan frontend/src for accidental GAS secret/URL leakage
  const frontendSrcDir = path.join(repoRoot, 'frontend', 'src');
  if (fs.existsSync(frontendSrcDir)) {
    const stack = [frontendSrcDir];
    while (stack.length > 0) {
      const dir = stack.pop()!;
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) stack.push(full);
        else if (/\.(ts|tsx|js|jsx)$/.test(entry.name)) {
          const content = fs.readFileSync(full, 'utf8');
          if (/GAS_HMAC_SECRET|GAS_WEBHOOK_URL|script\.google\.com\/macros\/s\//.test(content)) {
            prodViolations.push(`前端程式碼偵測到禁止出現之 GAS 變數或 URL：${path.relative(repoRoot, full)}`);
          }
        }
      }
    }
  }

  record({
    id: '09',
    name: 'Production 隔離與前端零密鑰檢核',
    status: prodViolations.length === 0 ? 'PASS' : 'FAIL',
    detail:
      prodViolations.length === 0
        ? '未連接 Production Supabase、未指向 Production Origin、前端程式碼零 GAS 密鑰/URL 外洩。'
        : prodViolations.join('；'),
    ...(prodViolations.length === 0
      ? {}
      : { userAction: '立即修正 Production 隔離違規項目後再重測。' }),
  });

  // 10. GAS URL consistency & optional signed health probe
  const gasUrlPattern = /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]{20,}\/exec$/;
  if (!gasWebhookUrl) {
    record({
      id: '10',
      name: 'GAS Web App URL 與 Staging 後端串接一致性',
      status: 'NEEDS_USER_ACTION',
      detail: '尚未提供 GAS_WEBHOOK_URL（使用者尚未完成 GAS Web App 部署或未於本機設定環境變數）。',
      userAction:
        '請由 codetoknow.notification@gmail.com 完成 GAS Web App 部署（Execute as: Me, Access: Anyone, Description: CTK-EMAIL-01｜Staging 郵件通知服務），將 URL 填入 Render Staging GAS_WEBHOOK_URL，再執行 --probe-gas 驗收。',
    });
  } else if (!gasUrlPattern.test(gasWebhookUrl)) {
    record({
      id: '10',
      name: 'GAS Web App URL 與 Staging 後端串接一致性',
      status: 'FAIL',
      detail: 'GAS_WEBHOOK_URL 格式不符標準 Apps Script HTTPS /exec 端點（URL 明文已隱藏）。',
      userAction: '請確認複製的是 GAS 部署完成視窗之「網頁應用程式網址」（結尾為 /exec）。',
    });
  } else if (probeGas && hmacValid && gasEnvironment === 'staging') {
    const provider = new GasEmailProvider({
      webhookUrl: gasWebhookUrl,
      hmacSecret: gasHmacSecret,
      environment: 'staging',
    });
    const health = await provider.checkHealth();
    if (health.ok && health.environment === 'staging') {
      record({
        id: '10',
        name: 'GAS Web App URL 與 Staging 後端串接一致性',
        status: 'PASS',
        detail: `簽章健康探測成功（environment=staging, remainingDailyQuota=${health.remainingDailyQuota ?? 'unknown'}，零寄信）。`,
      });
    } else {
      record({
        id: '10',
        name: 'GAS Web App URL 與 Staging 後端串接一致性',
        status: 'FAIL',
        detail: `簽章健康探測失敗（httpStatus=${health.httpStatus ?? 'N/A'}, errorCode=${health.errorCode ?? 'UNKNOWN'}）。`,
        userAction: '請核對 GAS CTK_GAS_HMAC_SECRET、CTK_ENV=staging、執行身分授權與部署版本。',
      });
    }
  } else {
    record({
      id: '10',
      name: 'GAS Web App URL 與 Staging 後端串接一致性',
      status: 'PASS',
      detail: 'GAS_WEBHOOK_URL 格式符合 HTTPS /exec 規格（如需即時探測雲端端點，請附加 --probe-gas 參數）。',
    });
  }

  // Print summary
  for (const r of results) {
    const tag =
      r.status === 'PASS' ? '[PASS]' : r.status === 'NEEDS_USER_ACTION' ? '[NEEDS USER ACTION]' : '[FAIL]';
    console.log(`${tag} #${r.id} ${r.name}`);
    console.log(`       ${r.detail}`);
  }

  const failures = results.filter((r) => r.status === 'FAIL');
  const userActions = results.filter((r) => r.status === 'NEEDS_USER_ACTION');

  console.log('\n----------------------------------------------------------------------');
  console.log(
    `總計：PASS=${results.filter((r) => r.status === 'PASS').length} | FAIL=${failures.length} | NEEDS USER ACTION=${userActions.length}`
  );

  if (failures.length > 0 || userActions.length > 0) {
    console.log('\n>>> 部署前檢查未完全就緒，已停止自動部署流程。需人工處理項目如下：');
    for (const item of [...failures, ...userActions]) {
      if (item.userAction) {
        console.log(`  - [#${item.id} ${item.name}] ${item.userAction}`);
      }
    }
    process.exit(1);
  }

  console.log('\n>>> 所有部署前自動檢查均已通過（PASS）。');
  process.exit(0);
}

main().catch((err) => {
  console.error('[PREDEPLOY CHECK ERROR]', err instanceof Error ? err.message : 'Unknown error');
  process.exit(1);
});
