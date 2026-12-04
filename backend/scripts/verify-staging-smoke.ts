/**
 * CODE TO KNOW — STAGING-02 Read-Only Post-Deploy Smoke Verifier
 *
 * Verifies Render Staging API (`code-to-know-staging-api`) & Render Staging Web
 * (`code-to-know-staging-web`) WITHOUT executing Seed, creating users, or writing
 * to the database. Safe to run immediately after Render services go Live.
 *
 * Usage:
 *   npm --prefix backend run verify:staging:smoke -- \
 *     --api-url https://code-to-know-staging-api.onrender.com \
 *     --web-url https://code-to-know-staging-web.onrender.com
 */

const PRODUCTION_WEB_ORIGIN = 'https://code-to-know-web.onrender.com';

interface SmokeCheck {
  id: string;
  name: string;
  passed: boolean;
  detail: string;
}

function getArg(flag: string, fallback: string): string {
  const idx = process.argv.indexOf(flag);
  if (idx >= 0 && process.argv[idx + 1]) {
    return process.argv[idx + 1].trim().replace(/\/+$/, '');
  }
  return fallback;
}

async function fetchWithColdStartRetry(url: string, maxWaitMs = 90000): Promise<Response> {
  const deadline = Date.now() + maxWaitMs;
  let attempt = 0;
  let lastErr: unknown;

  while (Date.now() < deadline) {
    attempt++;
    try {
      const res = await fetch(url, { method: 'GET' });
      if (res.status !== 502 && res.status !== 503 && res.status !== 504) {
        return res;
      }
      lastErr = new Error(`HTTP ${res.status} (service waking up)`);
    } catch (err) {
      lastErr = err;
    }
    const remaining = deadline - Date.now();
    if (remaining <= 0) break;
    const waitMs = Math.min(8000, remaining);
    console.log(`[WAIT] Render Free cold-start retry #${attempt} in ${Math.round(waitMs / 1000)}s...`);
    await new Promise((r) => setTimeout(r, waitMs));
  }
  throw lastErr instanceof Error ? lastErr : new Error(String(lastErr));
}

async function main() {
  const apiBase = getArg('--api-url', 'https://code-to-know-staging-api.onrender.com');
  const webOrigin = getArg('--web-url', 'https://code-to-know-staging-web.onrender.com');

  console.log('=============================================================================');
  console.log('  CODE TO KNOW｜STAGING-02 部署後唯讀煙霧驗收（零資料庫寫入）');
  console.log(`  Staging API : ${apiBase}`);
  console.log(`  Staging Web : ${webOrigin}`);
  console.log('=============================================================================\n');

  const checks: SmokeCheck[] = [];
  const record = (id: string, name: string, passed: boolean, detail: string) => {
    checks.push({ id, name, passed, detail });
    console.log(`${passed ? '[PASS]' : '[FAIL]'} [${id}] ${name} — ${detail}`);
  };

  // SMK-01: Production Isolation Guard
  const parsedApi = new URL(apiBase);
  const parsedWeb = new URL(webOrigin);
  const isolated =
    parsedApi.protocol === 'https:' &&
    parsedWeb.protocol === 'https:' &&
    parsedWeb.origin !== PRODUCTION_WEB_ORIGIN &&
    parsedApi.origin !== PRODUCTION_WEB_ORIGIN;
  record(
    'SMK-01',
    'Production 隔離守衛（HTTPS 且非正式站網址）',
    isolated,
    `api=${parsedApi.origin}, web=${parsedWeb.origin}`
  );
  if (!isolated) {
    throw new Error('[ISOLATION GUARD] Refusing to target Production or non-HTTPS URL.');
  }

  // SMK-02: API /api/health + Supabase Staging DB Connectivity
  const healthRes = await fetchWithColdStartRetry(`${apiBase}/api/health`);
  const healthJson: any = await healthRes.json().catch(() => null);
  const healthOk =
    healthRes.status === 200 &&
    healthJson?.status === 'healthy' &&
    healthJson?.database?.status === 'connected';
  record(
    'SMK-02',
    'API /api/health 與 Staging Supabase (app_runtime) 連線',
    healthOk,
    `HTTP ${healthRes.status}, status=${healthJson?.status}, db=${healthJson?.database?.status}, latencyMs=${healthJson?.database?.latencyMs}`
  );

  // SMK-03: CORS Allow Staging Web (including x-file-name for binary doc upload) & Reject Production Web
  const corsStagingRes = await fetch(`${apiBase}/api/auth/register`, {
    method: 'OPTIONS',
    headers: {
      Origin: parsedWeb.origin,
      'Access-Control-Request-Method': 'POST',
      'Access-Control-Request-Headers': 'content-type,x-csrf-token,x-file-name',
    },
  });
  const acaoStaging = corsStagingRes.headers.get('access-control-allow-origin');
  const acacStaging = corsStagingRes.headers.get('access-control-allow-credentials');
  const acahStaging = (corsStagingRes.headers.get('access-control-allow-headers') || '').toLowerCase();

  const corsProdRes = await fetch(`${apiBase}/api/auth/register`, {
    method: 'OPTIONS',
    headers: {
      Origin: PRODUCTION_WEB_ORIGIN,
      'Access-Control-Request-Method': 'POST',
    },
  });
  const acaoProd = corsProdRes.headers.get('access-control-allow-origin');
  const corsOk =
    acaoStaging === parsedWeb.origin &&
    acacStaging === 'true' &&
    acahStaging.includes('x-file-name') &&
    acaoProd !== PRODUCTION_WEB_ORIGIN;
  record(
    'SMK-03',
    'CORS 精確白名單（允許 Staging Web + x-file-name、拒絕 Production Web）',
    corsOk,
    `stagingACAO=${acaoStaging}, credentials=${acacStaging}, allowFileName=${acahStaging.includes('x-file-name')}, prodACAO=${acaoProd}`
  );

  // SMK-04: CSRF Token Issuance + Cross-Site Cookie Attributes (SameSite=None; Secure; no Domain)
  const csrfRes = await fetch(`${apiBase}/api/auth/csrf-token`, {
    method: 'GET',
    headers: { Origin: parsedWeb.origin },
  });
  const csrfJson: any = await csrfRes.json().catch(() => null);
  const setCookies =
    typeof csrfRes.headers.getSetCookie === 'function'
      ? csrfRes.headers.getSetCookie()
      : csrfRes.headers.get('set-cookie')
        ? [csrfRes.headers.get('set-cookie') as string]
        : [];
  const csrfCookie = setCookies.find((c) => c.startsWith('XSRF-TOKEN=')) || '';
  const cookieAttrsOk =
    csrfRes.status === 200 &&
    Boolean(csrfJson?.data?.csrfToken) &&
    /SameSite=None/i.test(csrfCookie) &&
    /Secure/i.test(csrfCookie) &&
    !/Domain=/i.test(csrfCookie);
  record(
    'SMK-04',
    'CSRF Token 簽發與跨站 Cookie 屬性（SameSite=None; Secure; 無 Domain）',
    cookieAttrsOk,
    `HTTP ${csrfRes.status}, hasToken=${Boolean(csrfJson?.data?.csrfToken)}, hasSameSiteNone=${/SameSite=None/i.test(csrfCookie)}, hasSecure=${/Secure/i.test(csrfCookie)}, hasDomain=${/Domain=/i.test(csrfCookie)}`
  );

  // SMK-05: CSRF Protection Enforced on Mutating Route (Zero DB Write)
  const noCsrfRes = await fetch(`${apiBase}/api/auth/register`, {
    method: 'POST',
    headers: {
      Origin: parsedWeb.origin,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      email: 'csrf.guard@example.invalid',
      password: 'NotExecutedPassword123',
      displayName: 'CSRF Guard',
    }),
  });
  const noCsrfJson: any = await noCsrfRes.json().catch(() => null);
  record(
    'SMK-05',
    '無 CSRF 標頭變更請求阻斷（HTTP 403）',
    noCsrfRes.status === 403,
    `HTTP ${noCsrfRes.status}, code=${noCsrfJson?.error?.code || 'N/A'}`
  );

  // SMK-06: Staging Web Homepage + SPA Rewrite + Built Bundle Points to Staging API (No Secret Leak)
  const webHomeRes = await fetch(`${webOrigin}/`, { method: 'GET' });
  const webHomeHtml = await webHomeRes.text();
  const webSpaRes = await fetch(`${webOrigin}/certifications`, { method: 'GET' });
  const webSpaHtml = await webSpaRes.text();

  const scriptMatch = webHomeHtml.match(/src="(\.?\/assets\/index-[^"]+\.js)"/);
  let bundleHasStagingApi = false;
  let bundleLeakFree = true;
  let bundleRef = scriptMatch?.[1] ? scriptMatch[1].replace(/^\.\//, '/') : 'NOT_FOUND';
  if (bundleRef !== 'NOT_FOUND') {
    const jsRes = await fetch(`${webOrigin}${bundleRef}`);
    const jsText = await jsRes.text();
    bundleHasStagingApi = jsText.includes(`${apiBase}/api`);
    bundleLeakFree =
      !jsText.includes('ypibmyfxfhsyfdwxprpi') &&
      !jsText.includes('postgresql://app_runtime') &&
      !jsText.includes('SESSION_SECRET') &&
      !jsText.includes('SUPABASE_STORAGE_SERVICE_KEY') &&
      !jsText.includes('GAS_HMAC_SECRET');
  }
  const webOk =
    webHomeRes.status === 200 &&
    webHomeHtml.includes('<div id="root">') &&
    webSpaRes.status === 200 &&
    webSpaHtml.includes('<div id="root">') &&
    bundleHasStagingApi &&
    bundleLeakFree;
  record(
    'SMK-06',
    'Staging Web 首頁、SPA Rewrite 與前端 API 指向檢查',
    webOk,
    `home=${webHomeRes.status}, spa=${webSpaRes.status}, bundle=${bundleRef}, pointsToStagingApi=${bundleHasStagingApi}, leakFree=${bundleLeakFree}`
  );

  // SMK-07: Production Static Site Untouched
  const prodRes = await fetch(PRODUCTION_WEB_ORIGIN, { method: 'GET' });
  record(
    'SMK-07',
    '正式網站 (code-to-know-web) 零影響確認',
    prodRes.status === 200,
    `${PRODUCTION_WEB_ORIGIN} -> HTTP ${prodRes.status}`
  );

  const failed = checks.filter((c) => !c.passed);
  console.log('\n=============================================================================');
  console.log(`  STAGING-02 煙霧驗收總結：${checks.length} 項｜通過：${checks.length - failed.length} 項｜失敗：${failed.length} 項`);
  console.log('=============================================================================');
  if (failed.length > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error('[VERIFY STAGING SMOKE FATAL ERROR]', err instanceof Error ? err.message : String(err));
  process.exit(1);
});
