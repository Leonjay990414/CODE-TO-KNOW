import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { chromium } from 'playwright-core';

process.chdir(path.resolve(import.meta.dirname, '../../backend'));

const BASE_URL = 'http://localhost:3000';
const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

function makeStrongPassword() {
  const u = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const l = 'abcdefghijkmnopqrstuvwxyz';
  const d = '23456789';
  const s = '!@#$%^&*_-+=?';
  const all = u + l + d + s;
  const pick = (str) => str[crypto.randomInt(0, str.length)];
  const arr = [pick(u), pick(u), pick(l), pick(l), pick(d), pick(d), pick(s), pick(s)];
  while (arr.length < 32) arr.push(pick(all));
  return arr.join('');
}

// Import backend Prisma + hashPassword from compiled backend dist to set up and clean up isolated E2E test admin
const { prisma, closeDatabase } = await import('../../backend/dist/config/prisma.js');
const { hashPassword } = await import('../../backend/dist/utils/crypto.js');

const ts = Date.now();
const e2eAdminEmail = `e2e-pw-admin-${ts}@zhiq.local`;
const e2eLearnerEmail = `e2e-pw-learner-${ts}@zhiq.local`;
const initialAdminPass = makeStrongPassword();
const updatedAdminPass = makeStrongPassword();
const learnerPass = makeStrongPassword();

await prisma.profile.create({
  data: {
    email: e2eAdminEmail,
    passwordHash: await hashPassword(initialAdminPass),
    nickname: 'Playwright 驗收管理員',
    role: 'ADMIN',
    educatorStatus: 'NONE',
    mustChangePassword: true,
    emailVerifiedAt: new Date(),
    isActive: true,
  },
});

const results = {
  realLocalAdminExistsInDb: false,
  realLocalAdminRole: null,
  realLocalAdminMustChangePassword: null,
  adminLoginSuccess: false,
  sessionEstablished: false,
  forcedPasswordChangeScreenShown: false,
  blockedBeforePasswordChange403: false,
  passwordChangeSuccess: false,
  adminDashboardOpened: false,
  adminApi200: false,
  logoutInvalidatesSession401: false,
  nonAdminBlockedUi: false,
  nonAdminBlockedApi403: false,
  realLocalAdminPreservedAfterTest: false,
};

const browser = await chromium.launch({
  executablePath: fs.existsSync(CHROME_PATH) ? CHROME_PATH : undefined,
  headless: true,
});

try {
  // Check real admin@zhiq.local in DB (without touching or reading its plaintext password)
  const realAdminBefore = await prisma.profile.findUnique({
    where: { email: 'admin@zhiq.local' },
  });
  results.realLocalAdminExistsInDb = Boolean(realAdminBefore);
  results.realLocalAdminRole = realAdminBefore?.role || null;
  results.realLocalAdminMustChangePassword = realAdminBefore?.mustChangePassword ?? null;

  // Context 1: Admin Login -> Session -> Forced Password Change -> Admin Dashboard -> Logout
  const adminCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await adminCtx.newPage();

  await page.goto(`${BASE_URL}/login`, { waitUntil: 'networkidle' });
  await page.fill('input[type="email"]', e2eAdminEmail);
  await page.fill('input[type="password"]', initialAdminPass);
  await page.click('button[type="submit"]');
  await page.waitForTimeout(800);

  const cookies = await adminCtx.cookies();
  const sessionCookie = cookies.find((c) => c.name === 'zhiq_session');
  results.sessionEstablished = Boolean(sessionCookie && sessionCookie.httpOnly);

  const sessResp = await page.request.get(`${BASE_URL}/api/v1/auth/session`);
  const sessJson = await sessResp.json();
  results.adminLoginSuccess =
    sessJson?.data?.authenticated === true && sessJson?.data?.profile?.role === 'ADMIN';

  // Must show ForceChangePasswordCard and block /api/v1/admin/dashboard with 403
  results.forcedPasswordChangeScreenShown = await page
    .locator('text=請立即更換初始密碼')
    .isVisible();
  const preChangeAdminApi = await page.request.get(`${BASE_URL}/api/v1/admin/dashboard`);
  results.blockedBeforePasswordChange403 = preChangeAdminApi.status() === 403;

  // Submit password change form in browser
  const pwInputs = page.locator('input[type="password"]');
  await pwInputs.nth(0).fill(initialAdminPass);
  await pwInputs.nth(1).fill(updatedAdminPass);
  await pwInputs.nth(2).fill(updatedAdminPass);
  await page.click('button:has-text("確認更新密碼並進入系統")');
  await page.waitForTimeout(1000);

  results.passwordChangeSuccess = new URL(page.url()).pathname === '/admin';
  results.adminDashboardOpened = await page
    .locator('text=系統狀態、會員與稽核管理')
    .isVisible();
  const postChangeAdminApi = await page.request.get(`${BASE_URL}/api/v1/admin/dashboard`);
  results.adminApi200 = postChangeAdminApi.status() === 200;

  // Save old cookie value to verify server-side revocation after logout
  const rawSessionValue = sessionCookie?.value || '';
  await page.click('button:has-text("登出")');
  await page.waitForTimeout(600);

  const revokedCheck = await page.request.get(`${BASE_URL}/api/v1/auth/me`, {
    headers: { Cookie: `zhiq_session=${rawSessionValue}` },
  });
  results.logoutInvalidatesSession401 = revokedCheck.status() === 401;
  await adminCtx.close();

  // Context 2: Non-admin (LEARNER) cannot enter /admin
  const learnerCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const lPage = await learnerCtx.newPage();

  await lPage.request.post(`${BASE_URL}/api/v1/auth/register`, {
    data: {
      email: e2eLearnerEmail,
      password: learnerPass,
      nickname: '一般學習者測試',
      legalName: '張同學',
      requestedRole: 'LEARNER',
    },
  });

  await lPage.goto(`${BASE_URL}/login`, { waitUntil: 'networkidle' });
  await lPage.fill('input[type="email"]', e2eLearnerEmail);
  await lPage.fill('input[type="password"]', learnerPass);
  await lPage.click('button[type="submit"]');
  await lPage.waitForTimeout(800);

  await lPage.goto(`${BASE_URL}/admin`, { waitUntil: 'networkidle' });
  await lPage.waitForTimeout(400);
  results.nonAdminBlockedUi = await lPage.locator('text=需要管理員權限').isVisible();
  const learnerAdminApi = await lPage.request.get(`${BASE_URL}/api/v1/admin/dashboard`);
  results.nonAdminBlockedApi403 = learnerAdminApi.status() === 403;
  await learnerCtx.close();
} finally {
  await browser.close();
  // Clean up ONLY temporary e2e accounts; NEVER touch admin@zhiq.local
  await prisma.profile.deleteMany({
    where: { email: { in: [e2eAdminEmail, e2eLearnerEmail] } },
  });
  const realAdminAfter = await prisma.profile.findUnique({
    where: { email: 'admin@zhiq.local' },
  });
  results.realLocalAdminPreservedAfterTest = Boolean(
    realAdminAfter && realAdminAfter.role === 'ADMIN' && realAdminAfter.isActive
  );
  await closeDatabase();
}

console.log(JSON.stringify(results, null, 2));
for (const [k, v] of Object.entries(results)) {
  if (v === false) {
    console.error(`FAILED CHECK: ${k}`);
    process.exit(1);
  }
}
