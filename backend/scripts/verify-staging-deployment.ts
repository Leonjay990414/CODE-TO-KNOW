/**
 * CODE TO KNOW (碼上學) — Render Staging 部署後全鏈路驗收腳本
 *
 * 驗證項目（不寫入任何硬編碼密碼或 Secret）：
 * 1. GET  /api/health                        -> HTTP 200 & database.status === 'connected'
 * 2. OPTIONS /api/auth/register (CORS)       -> Access-Control-Allow-Origin & Credentials
 * 3. GET  /api/auth/csrf-token               -> XSRF-TOKEN Cookie & JSON csrfToken
 * 4. POST /api/auth/register (無 CSRF 標頭)  -> 必須被阻斷 HTTP 403 CSRF_VALIDATION_FAILED
 * 5. POST /api/auth/register (學習者註冊)    -> HTTP 201 Created
 * 6. POST /api/auth/login (學習者登入)       -> HTTP 200 + sid HttpOnly Cookie (檢查 SameSite/Secure/無非法 Domain)
 * 7. GET  /api/auth/me (Session 持續性)      -> HTTP 200 回傳學習者身分
 * 8. POST /api/auth/logout (登出與銷毀)      -> HTTP 200，後續 /api/auth/me 回傳 401
 * 9. 教育者註冊 -> 登入 -> POST /api/teachers/applications (提交資格申請 PENDING)
 * 10. (選配：若執行時提供 VERIFY_ADMIN_EMAIL & VERIFY_ADMIN_PASSWORD)
 *     管理員登入 -> 核准教師申請 -> 驗證教育者 GET /api/auth/me 具備 TEACHER 角色
 *
 * 使用範例：
 *   npx tsx scripts/verify-staging-deployment.ts \
 *     --api-url https://code-to-know-staging-api.onrender.com \
 *     --origin https://code-to-know-staging-web.onrender.com
 */

import crypto from 'node:crypto';

interface CheckResult {
  step: string;
  passed: boolean;
  detail: string;
}

class SimpleCookieJar {
  private cookies = new Map<string, string>();
  public lastSetCookies: string[] = [];

  capture(response: Response): void {
    const setCookies =
      typeof response.headers.getSetCookie === 'function'
        ? response.headers.getSetCookie()
        : [];
    this.lastSetCookies = setCookies;

    for (const raw of setCookies) {
      const firstPart = raw.split(';')[0];
      const eqIdx = firstPart.indexOf('=');
      if (eqIdx <= 0) continue;
      const name = firstPart.slice(0, eqIdx).trim();
      const val = firstPart.slice(eqIdx + 1).trim();
      if (!val || raw.toLowerCase().includes('max-age=0') || raw.includes('1970')) {
        this.cookies.delete(name);
      } else {
        this.cookies.set(name, val);
      }
    }
  }

  header(): string {
    return Array.from(this.cookies.entries())
      .map(([k, v]) => `${k}=${v}`)
      .join('; ');
  }

  get(name: string): string | undefined {
    return this.cookies.get(name);
  }

  clear(): void {
    this.cookies.clear();
    this.lastSetCookies = [];
  }
}

function parseArg(flag: string): string | undefined {
  const idx = process.argv.indexOf(flag);
  if (idx >= 0 && process.argv[idx + 1]) {
    return process.argv[idx + 1].trim();
  }
  return undefined;
}

async function runVerification() {
  const rawApiUrl = parseArg('--api-url') || process.env.VERIFY_API_URL;
  const origin =
    parseArg('--origin') ||
    process.env.VERIFY_ORIGIN ||
    'https://code-to-know-staging-web.onrender.com';

  if (!rawApiUrl) {
    console.error(
      '用法：npx tsx scripts/verify-staging-deployment.ts --api-url <STAGING_API_ORIGIN> [--origin <STAGING_FRONTEND_ORIGIN>]'
    );
    process.exit(1);
  }

  // Staging / Production 隔離防護：禁止對正式網站 Origin 執行 Staging 寫入測試
  if (origin.replace(/\/+$/, '').toLowerCase() === 'https://code-to-know-web.onrender.com') {
    console.error(
      '[ISOLATION GUARD] 禁止將正式網站 Origin (https://code-to-know-web.onrender.com) 用於 Staging 驗收，請改用 https://code-to-know-staging-web.onrender.com。'
    );
    process.exit(1);
  }

  const baseUrl = rawApiUrl.replace(/\/+$/, '').replace(/\/api$/, '');
  const isHttps = baseUrl.startsWith('https://');
  const results: CheckResult[] = [];
  const runTag = crypto.randomBytes(4).toString('hex');
  const tempPassword = `CtkStage!${runTag}9`;

  const record = (step: string, passed: boolean, detail: string) => {
    results.push({ step, passed, detail });
    console.log(`${passed ? '[PASS]' : '[FAIL]'} ${step} — ${detail}`);
  };

  console.log('=======================================================================');
  console.log('  CODE TO KNOW｜Render Staging 部署後端對端驗收工具');
  console.log(`  API Target : ${baseUrl}`);
  console.log(`  CORS Origin: ${origin}`);
  console.log(`  HTTPS Mode : ${isHttps ? 'YES (驗證 Secure & SameSite=None)' : 'NO (本機 HTTP 驗證)'}`);
  console.log('=======================================================================\n');

  // 1. Health Check
  const healthRes = await fetch(`${baseUrl}/api/health`);
  const healthJson: any = await healthRes.json().catch(() => ({}));
  record(
    '1. Health Check (GET /api/health)',
    healthRes.status === 200 && healthJson.status === 'healthy' && healthJson.database?.status === 'connected',
    `HTTP ${healthRes.status}, status=${healthJson.status}, db=${healthJson.database?.status}, latencyMs=${healthJson.database?.latencyMs}`
  );

  // 2. CORS Preflight
  const corsRes = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'OPTIONS',
    headers: {
      Origin: origin,
      'Access-Control-Request-Method': 'POST',
      'Access-Control-Request-Headers': 'content-type,x-csrf-token',
    },
  });
  const acao = corsRes.headers.get('access-control-allow-origin');
  const acac = corsRes.headers.get('access-control-allow-credentials');
  record(
    '2. CORS Preflight (OPTIONS /api/auth/register)',
    acao === origin && acac === 'true',
    `HTTP ${corsRes.status}, ACAO=${acao}, ACAC=${acac}`
  );

  // 3. CSRF Token Issue & Cookie Attributes
  const learnerJar = new SimpleCookieJar();
  const csrfRes = await fetch(`${baseUrl}/api/auth/csrf-token`, {
    method: 'GET',
    headers: { Origin: origin },
  });
  learnerJar.capture(csrfRes);
  const csrfJson: any = await csrfRes.json().catch(() => ({}));
  const csrfToken = csrfJson?.data?.csrfToken as string | undefined;
  const xsrfSetCookie = learnerJar.lastSetCookies.find((c) => c.startsWith('XSRF-TOKEN=')) || '';
  const hasIllegalDomain = /domain=\.?onrender\.com/i.test(xsrfSetCookie);
  const httpsAttrsOk = !isHttps || (/secure/i.test(xsrfSetCookie) && /samesite=none/i.test(xsrfSetCookie));

  record(
    '3. CSRF Token 與 Cookie 屬性 (GET /api/auth/csrf-token)',
    csrfRes.status === 200 && Boolean(csrfToken) && Boolean(learnerJar.get('XSRF-TOKEN')) && !hasIllegalDomain && httpsAttrsOk,
    `HTTP ${csrfRes.status}, tokenIssued=${Boolean(csrfToken)}, illegalDomain=${hasIllegalDomain}, httpsAttrsOk=${httpsAttrsOk}`
  );

  // 4. CSRF Protection Enforcement (must reject missing x-csrf-token header)
  const noCsrfRes = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Origin: origin,
      Cookie: learnerJar.header(),
    },
    body: JSON.stringify({
      email: `nocsrf.${runTag}@codetoknow.edu`,
      password: tempPassword,
      displayName: 'CSRF測試帳號',
    }),
  });
  const noCsrfJson: any = await noCsrfRes.json().catch(() => ({}));
  record(
    '4. CSRF 攔截驗證 (無 x-csrf-token 必須回傳 403)',
    noCsrfRes.status === 403 && noCsrfJson?.error?.code === 'CSRF_VALIDATION_FAILED',
    `HTTP ${noCsrfRes.status}, code=${noCsrfJson?.error?.code}`
  );

  // 5. Learner Registration
  const learnerEmail = `staging.student.${runTag}@codetoknow.edu`;
  const regRes = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Origin: origin,
      Cookie: learnerJar.header(),
      'x-csrf-token': csrfToken || '',
    },
    body: JSON.stringify({
      email: learnerEmail,
      password: tempPassword,
      displayName: `測試學習者_${runTag}`,
    }),
  });
  const regJson: any = await regRes.json().catch(() => ({}));
  record(
    '5. 學習者註冊 (POST /api/auth/register)',
    regRes.status === 201 && regJson.success === true,
    `HTTP ${regRes.status}, email=${learnerEmail}, roles=${JSON.stringify(regJson?.data?.user?.roles)}`
  );

  // 6. Learner Login + Session Cookie Verification
  const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Origin: origin,
      Cookie: learnerJar.header(),
      'x-csrf-token': csrfToken || '',
    },
    body: JSON.stringify({ email: learnerEmail, password: tempPassword }),
  });
  learnerJar.capture(loginRes);
  const loginJson: any = await loginRes.json().catch(() => ({}));
  const sidSetCookie = learnerJar.lastSetCookies.find((c) => c.startsWith('code_to_know_session=')) || '';
  const sidHttpOnly = /httponly/i.test(sidSetCookie);
  const sidHttpsOk = !isHttps || (/secure/i.test(sidSetCookie) && /samesite=none/i.test(sidSetCookie));
  const sidIllegalDomain = /domain=\.?onrender\.com/i.test(sidSetCookie);
  const refreshedCsrf = loginJson?.data?.csrfToken || learnerJar.get('XSRF-TOKEN') || '';

  record(
    '6. 學習者登入與 Session Cookie (POST /api/auth/login)',
    loginRes.status === 200 && loginJson.success === true && sidHttpOnly && sidHttpsOk && !sidIllegalDomain,
    `HTTP ${loginRes.status}, HttpOnly=${sidHttpOnly}, httpsAttrsOk=${sidHttpsOk}, illegalDomain=${sidIllegalDomain}`
  );

  // 7. Session Persistence (GET /api/auth/me)
  const meRes = await fetch(`${baseUrl}/api/auth/me`, {
    method: 'GET',
    headers: { Origin: origin, Cookie: learnerJar.header() },
  });
  const meJson: any = await meRes.json().catch(() => ({}));
  record(
    '7. Session 持續性驗證 (GET /api/auth/me)',
    meRes.status === 200 && meJson?.data?.user?.email === learnerEmail,
    `HTTP ${meRes.status}, user=${meJson?.data?.user?.email}`
  );

  // 8. Logout & Session Invalidation
  const logoutRes = await fetch(`${baseUrl}/api/auth/logout`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Origin: origin,
      Cookie: learnerJar.header(),
      'x-csrf-token': refreshedCsrf,
    },
  });
  learnerJar.capture(logoutRes);
  const postLogoutMe = await fetch(`${baseUrl}/api/auth/me`, {
    method: 'GET',
    headers: { Origin: origin, Cookie: learnerJar.header() },
  });
  record(
    '8. 學習者登出與 Session 銷毀 (POST /api/auth/logout)',
    logoutRes.status === 200 && postLogoutMe.status === 401,
    `logout HTTP ${logoutRes.status}, post-logout /me HTTP ${postLogoutMe.status}`
  );

  // 9. Educator Registration + Login + Teacher Qualification Application
  const teacherJar = new SimpleCookieJar();
  const tCsrfRes = await fetch(`${baseUrl}/api/auth/csrf-token`, { headers: { Origin: origin } });
  teacherJar.capture(tCsrfRes);
  const tCsrfJson: any = await tCsrfRes.json().catch(() => ({}));
  let tCsrf = tCsrfJson?.data?.csrfToken || '';

  const educatorEmail = `staging.teacher.${runTag}@codetoknow.edu`;
  const tRegRes = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Origin: origin,
      Cookie: teacherJar.header(),
      'x-csrf-token': tCsrf,
    },
    body: JSON.stringify({
      email: educatorEmail,
      password: tempPassword,
      displayName: `測試教師_${runTag}`,
    }),
  });
  const tLoginRes = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Origin: origin,
      Cookie: teacherJar.header(),
      'x-csrf-token': tCsrf,
    },
    body: JSON.stringify({ email: educatorEmail, password: tempPassword }),
  });
  teacherJar.capture(tLoginRes);
  const tLoginJson: any = await tLoginRes.json().catch(() => ({}));
  tCsrf = tLoginJson?.data?.csrfToken || teacherJar.get('XSRF-TOKEN') || tCsrf;

  const applyRes = await fetch(`${baseUrl}/api/teachers/applications`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Origin: origin,
      Cookie: teacherJar.header(),
      'x-csrf-token': tCsrf,
    },
    body: JSON.stringify({
      schoolName: '國立測試高級工業職業學校',
      subject: '網頁設計丙級檢定',
      reason: '申請開通教師中心，建立教學班級並派發學科與術科檢定作業進行 Staging 驗收。',
    }),
  });
  const applyJson: any = await applyRes.json().catch(() => ({}));
  const applicationId = applyJson?.data?.application?.id as string | undefined;

  record(
    '9. 教育者註冊、登入與教師資格申請 (POST /api/teachers/applications)',
    tRegRes.status === 201 && tLoginRes.status === 200 && applyRes.status === 201 && applyJson?.data?.application?.status === 'PENDING',
    `reg=${tRegRes.status}, login=${tLoginRes.status}, apply=${applyRes.status}, appStatus=${applyJson?.data?.application?.status}`
  );

  // 10. Optional Admin Review & Role Elevation (when VERIFY_ADMIN_EMAIL & VERIFY_ADMIN_PASSWORD are supplied)
  const adminEmail = process.env.VERIFY_ADMIN_EMAIL;
  const adminPassword = process.env.VERIFY_ADMIN_PASSWORD;
  if (adminEmail && adminPassword && applicationId) {
    const adminJar = new SimpleCookieJar();
    const aCsrfRes = await fetch(`${baseUrl}/api/auth/csrf-token`, { headers: { Origin: origin } });
    adminJar.capture(aCsrfRes);
    const aCsrfJson: any = await aCsrfRes.json().catch(() => ({}));
    let aCsrf = aCsrfJson?.data?.csrfToken || '';

    const aLoginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: origin,
        Cookie: adminJar.header(),
        'x-csrf-token': aCsrf,
      },
      body: JSON.stringify({ email: adminEmail, password: adminPassword }),
    });
    adminJar.capture(aLoginRes);
    const aLoginJson: any = await aLoginRes.json().catch(() => ({}));
    aCsrf = aLoginJson?.data?.csrfToken || adminJar.get('XSRF-TOKEN') || aCsrf;

    const approveRes = await fetch(`${baseUrl}/api/admin/teacher-applications/${applicationId}/approve`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: origin,
        Cookie: adminJar.header(),
        'x-csrf-token': aCsrf,
      },
      body: JSON.stringify({ reviewNote: 'Render Staging 自動化驗收核准' }),
    });

    const tMeAfterRes = await fetch(`${baseUrl}/api/auth/me`, {
      method: 'GET',
      headers: { Origin: origin, Cookie: teacherJar.header() },
    });
    const tMeAfterJson: any = await tMeAfterRes.json().catch(() => ({}));
    const rolesAfter: string[] = tMeAfterJson?.data?.user?.roles || [];

    record(
      '10. 管理員審核教師資格與權限開通 (POST /api/admin/teacher-applications/:id/approve)',
      aLoginRes.status === 200 && approveRes.status === 200 && rolesAfter.includes('TEACHER'),
      `adminLogin=${aLoginRes.status}, approve=${approveRes.status}, teacherRoles=${JSON.stringify(rolesAfter)}`
    );
  } else {
    console.log('[SKIP] 10. 管理員審核流程 — 未提供環境變數 VERIFY_ADMIN_EMAIL / VERIFY_ADMIN_PASSWORD，略過管理員核准測試。');
  }

  const failed = results.filter((r) => !r.passed);
  console.log('\n=======================================================================');
  console.log(`  總計檢核：${results.length} 項｜通過：${results.length - failed.length} 項｜失敗：${failed.length} 項`);
  console.log('=======================================================================');

  if (failed.length > 0) {
    process.exit(1);
  }
}

runVerification().catch((err) => {
  console.error('[VERIFY STAGING FATAL ERROR]', err instanceof Error ? err.message : err);
  process.exit(1);
});
