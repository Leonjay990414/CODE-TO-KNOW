import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';

const BASE_URL = 'http://localhost:3000';
const OUT_DIR = path.resolve(process.cwd(), '../artifacts/zhiq-acceptance');
fs.mkdirSync(OUT_DIR, { recursive: true });

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

const VIEWPORTS = [
  { name: '1440x900', width: 1440, height: 900 },
  { name: '1600x900', width: 1600, height: 900 },
  { name: '1920x1080', width: 1920, height: 1080 },
  { name: '390x844', width: 390, height: 844 },
  { name: '360x800', width: 360, height: 800 },
];

const report = {
  timestamp: new Date().toISOString(),
  baseUrl: BASE_URL,
  viewports: [],
  logoChecks: {},
  lightThemeCheck: {},
  interactions: {},
  loggedOutRoutes: [],
  authenticatedFlow: {},
  consoleErrors: [],
  pageErrors: [],
  failedRequests: [],
};

const browser = await chromium.launch({
  executablePath: fs.existsSync(CHROME_PATH) ? CHROME_PATH : undefined,
  headless: true,
});

try {
  // 1. Test all 5 viewports on HomePage + Logo + Widescreen + Overflow
  for (const vp of VIEWPORTS) {
    const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
    const page = await context.newPage();

    page.on('pageerror', (err) => report.pageErrors.push({ context: vp.name, message: err.message }));
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        report.consoleErrors.push({ context: vp.name, text: msg.text() });
      }
    });
    page.on('response', (res) => {
      const url = res.url();
      const status = res.status();
      if (status >= 400 && !(status === 401 && url.includes('/api/v1/auth/me'))) {
        report.failedRequests.push({ context: vp.name, url, status });
      }
    });

    await page.goto(`${BASE_URL}/`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(550);

    const metrics = await page.evaluate(() => {
      const container = document.querySelector('main.page-container');
      const rect = container ? container.getBoundingClientRect() : null;
      const imgs = Array.from(document.querySelectorAll('img'));
      const logoResults = imgs.map((img) => ({
        src: img.getAttribute('src'),
        complete: img.complete,
        naturalWidth: img.naturalWidth,
        naturalHeight: img.naturalHeight,
      }));
      const canvasCount = document.querySelectorAll('canvas').length;
      return {
        innerWidth: window.innerWidth,
        scrollWidth: document.documentElement.scrollWidth,
        horizontalOverflow: document.documentElement.scrollWidth > window.innerWidth,
        containerWidth: rect ? Math.round(rect.width) : 0,
        bodyBg: getComputedStyle(document.body).backgroundColor,
        bodyColor: getComputedStyle(document.body).color,
        logoResults,
        canvasCount,
      };
    });

    await page.screenshot({ path: path.join(OUT_DIR, `home-${vp.name}.png`), fullPage: true });
    report.viewports.push({ ...vp, ...metrics });
    if (vp.name === '1440x900') {
      report.logoChecks.desktopHome = metrics.logoResults;
    }
    if (vp.name === '390x844') {
      report.logoChecks.mobileHome = metrics.logoResults;
    }
    await context.close();
  }

  // 2. OS Dark Mode Preference + Reduced Motion + Interactions (Header Scroll, Ctrl+K)
  {
    const darkCtx = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      colorScheme: 'dark',
      reducedMotion: 'reduce',
    });
    const page = await darkCtx.newPage();
    await page.goto(`${BASE_URL}/`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(300);
    report.lightThemeCheck = await page.evaluate(() => ({
      prefersDarkMatches: window.matchMedia('(prefers-color-scheme: dark)').matches,
      prefersReducedMotionMatches: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
      bodyBg: getComputedStyle(document.body).backgroundColor,
      bodyColor: getComputedStyle(document.body).color,
      canvasCountUnderReducedMotion: document.querySelectorAll('canvas').length,
    }));
    await page.screenshot({ path: path.join(OUT_DIR, 'home-dark-pref-1440x900.png') });

    // Scroll header check (#117)
    await page.evaluate(() => window.scrollTo(0, 300));
    await page.waitForTimeout(200);
    const headerScrolled = await page.evaluate(() =>
      document.querySelector('header.zhiq-header')?.classList.contains('is-scrolled') || false
    );

    // Ctrl+K Command Palette (#317)
    await page.keyboard.press('Control+k');
    await page.waitForTimeout(200);
    const cmdOpen = await page.locator('[aria-label="全站快速指令"]').isVisible();
    await page.keyboard.press('Escape');
    await page.waitForTimeout(150);
    const cmdClosed = !(await page.locator('[aria-label="全站快速指令"]').isVisible());

    report.interactions = { headerScrolled, cmdOpen, cmdClosed };
    await darkCtx.close();
  }

  // 3. Logged-out routes check + Login/Features screenshots
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    for (const route of ['/features', '/login', '/register', '/question-banks', '/materials', '/practice', '/ai-assistant', '/knowledge-map', '/learning']) {
      await page.goto(`${BASE_URL}${route}`, { waitUntil: 'networkidle' });
      await page.waitForTimeout(250);
      const info = await page.evaluate(() => ({
        title: document.title,
        textLen: document.body.innerText.trim().length,
        overflow: document.documentElement.scrollWidth > window.innerWidth,
        logosLoaded: Array.from(document.querySelectorAll('img')).every((i) => i.naturalWidth > 0),
      }));
      report.loggedOutRoutes.push({ route, ...info });
      if (route === '/login') {
        await page.screenshot({ path: path.join(OUT_DIR, 'login-1440x900.png') });
      } else if (route === '/features') {
        await page.screenshot({ path: path.join(OUT_DIR, 'features-1440x900.png') });
      }
    }
    await ctx.close();
  }

  // 4. Authenticated Flow (Register via API -> Login via UI -> QuestionBanks #208/#265/#309 -> AI 3-col + mobile -> KnowledgeMap -> Learning)
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    const qaEmail = `qa-browser-${Date.now()}@zhiq.test`;
    const qaPass = 'QaBrowser!2026';

    const regResp = await page.request.post(`${BASE_URL}/api/v1/auth/register`, {
      data: {
        email: qaEmail,
        password: qaPass,
        nickname: '瀏覽器驗收員',
        legalName: '林驗收',
        requestedRole: 'LEARNER',
      },
    });
    report.authenticatedFlow.registerStatus = regResp.status();

    await page.goto(`${BASE_URL}/login`, { waitUntil: 'networkidle' });
    await page.fill('input[type="email"]', qaEmail);
    await page.fill('input[type="password"]', qaPass);
    await page.click('button[type="submit"]');
    await page.waitForTimeout(900);
    report.authenticatedFlow.postLoginPath = new URL(page.url()).pathname;
    await page.screenshot({ path: path.join(OUT_DIR, 'learning-logged-in-1440x900.png') });

    // Question Banks: import material -> Filterable Grid #208 -> Lightbox #265
    await page.goto(`${BASE_URL}/question-banks`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(400);
    await page.fill('input[placeholder="教材標題"]', '線性代數向量空間');
    await page.fill(
      'textarea',
      '1. 什麼是線性獨立？\n若一組向量的線性組合為零向量僅有全零解，則稱線性獨立。'
    );
    await page.click('button:has-text("匯入並產生候選題")');
    await page.waitForTimeout(900);

    // Open Lightbox #265
    const previewBtn = page.locator('button:has-text("預覽：線性代數向量空間")');
    const previewBtnVisible = await previewBtn.isVisible();
    if (previewBtnVisible) {
      await previewBtn.click();
      await page.waitForTimeout(300);
    }
    const lightboxVisible = await page.locator('[aria-label^="教材預覽"]').isVisible();
    if (lightboxVisible) {
      await page.click('[aria-label="關閉預覽"]');
    }

    // Filterable Grid #208
    await page.click('button:has-text("PRIVATE")');
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(OUT_DIR, 'question-banks-logged-in-1440x900.png') });
    report.authenticatedFlow.questionBanks = { previewBtnVisible, lightboxVisible };

    // Knowledge Map
    await page.goto(`${BASE_URL}/knowledge-map`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(OUT_DIR, 'knowledge-map-logged-in-1440x900.png') });

    // AI Studio 3-column desktop + mobile switcher
    await page.goto(`${BASE_URL}/ai-assistant`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(OUT_DIR, 'ai-assistant-logged-in-1440x900.png') });

    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(300);
    const mobileTabsVisible = await page.locator('button:has-text("教材來源")').isVisible();
    await page.click('button:has-text("教材來源")');
    await page.waitForTimeout(200);
    await page.screenshot({ path: path.join(OUT_DIR, 'ai-assistant-mobile-390x844.png') });
    report.authenticatedFlow.aiStudioMobileTabs = mobileTabsVisible;
    report.authenticatedFlow.qaEmail = qaEmail;

    await ctx.close();
  }
} finally {
  await browser.close();
}

fs.writeFileSync(path.join(OUT_DIR, 'browser-report.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
