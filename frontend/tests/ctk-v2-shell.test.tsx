import React from 'react';
import fs from 'node:fs';
import path from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect, vi } from 'vitest';
import { AuthProvider } from '../src/context/AuthContext';
import { NavigationProvider } from '../src/context/NavigationContext';
import { AiAssistantDrawer } from '../src/components/AiAssistantDrawer';
import { aiApi, adminApi } from '../src/services/api';
import { Navbar } from '../src/components/Navbar';
import { Footer } from '../src/components/Footer';
import { Hero } from '../src/components/Hero';
import { StudentTeacherDual } from '../src/components/StudentTeacherDual';
import { HomePage } from '../src/pages/public/HomePage';
import { MembershipComparison } from '../src/components/MembershipComparison';
import { AuthModal } from '../src/components/AuthModal';
import { NotificationCenterModal } from '../src/components/NotificationCenterModal';
import {
  GlassSurface,
  GlassCard,
  GlassPanel,
  GlassButton,
  IsolatedHtmlPreviewPane,
  BackToTopControl,
} from '../src/components/common';
import { injectScrollablePreviewSafetyStyle } from '../src/utils/htmlPreviewUtils';
import { UserGuidePage } from '../src/pages/public/UserGuidePage';
import { LegalNoticePage } from '../src/pages/public/LegalNoticePage';
import { OFFICIAL_BRAND_METADATA } from '../src/utils/marketingUtils';
import { ROUTE_SEO_MAP } from '../src/utils/useRouteSeo';

if (typeof window === 'undefined') {
  (globalThis as any).window = {
    location: { hash: '' },
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    scrollTo: vi.fn(),
    dispatchEvent: vi.fn(),
    matchMedia: vi.fn().mockImplementation(() => ({
      matches: false,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  };
}

describe('CODE TO KNOW 2.0 Shell, Design System, AI Assistant Drawer & Route SEO', () => {
  it('verifies tokens.css, base.css, and components.css 2.0 contracts', () => {
    const tokensCss = fs.readFileSync(
      path.resolve(__dirname, '../src/styles/tokens.css'),
      'utf8'
    );
    const baseCss = fs.readFileSync(
      path.resolve(__dirname, '../src/styles/base.css'),
      'utf8'
    );
    const componentsCss = fs.readFileSync(
      path.resolve(__dirname, '../src/styles/components.css'),
      'utf8'
    );

    // WCAG AA muted text & preserved light-first palette
    expect(tokensCss).toContain('--text-muted: #566875;');
    expect(tokensCss).toContain('--color-brand-ivory: #F5F2EA;');
    expect(tokensCss).toContain('--color-brand-ice-slate: #D9E2EA;');
    expect(tokensCss).toContain('--color-brand-deep-slate: #526B7B;');
    expect(tokensCss).toContain('--color-brand-gold: #BDA77E;');
    expect(tokensCss).toContain('--color-brand-gold-text: #7C663D;');

    // base.css spin keyframes
    expect(baseCss).toContain('@keyframes ctk-spin');
    expect(baseCss).toContain('@keyframes spin');

    // components.css deduplication & dead toast removal
    expect((componentsCss.match(/^\.btn\s*\{/gm) || []).length).toBe(1);
    expect((componentsCss.match(/^\.card\s*\{/gm) || []).length).toBe(1);
    expect((componentsCss.match(/^\.fade-in-section\s*\{/gm) || []).length).toBe(1);
    expect(componentsCss).not.toContain('.toast-container');
    expect(componentsCss).not.toContain('.toast-item');

    // .btn-nowrap comes BEFORE @media (max-width: 480px)
    const nowrapIdx = componentsCss.indexOf('.btn-nowrap');
    const mobileWrapIdx = componentsCss.indexOf('@media (max-width: 480px)');
    expect(nowrapIdx).toBeGreaterThan(-1);
    expect(mobileWrapIdx).toBeGreaterThan(nowrapIdx);

    // Responsive grid utilities & typography & foldable rules
    expect(componentsCss).toContain('.ctk-grid-2-responsive');
    expect(componentsCss).toContain('.ctk-grid-3-responsive');
    expect(componentsCss).toContain('.ctk-exam-palette-grid');
    expect(componentsCss).toContain('repeat(8, minmax(0, 1fr))');
    expect(componentsCss).toContain('repeat(5, minmax(0, 1fr))');
    expect(componentsCss).toContain('repeat(4, minmax(0, 1fr))');
    expect(componentsCss).toContain('.text-balance');
    expect(componentsCss).toContain('word-break: keep-all;');
    expect(componentsCss).toContain('.text-pretty');
    expect(componentsCss).toContain('text-wrap: pretty;');
    expect(componentsCss).toContain('@media (max-width: 374px)');
    expect(componentsCss).toContain('env(safe-area-inset-bottom');
    expect(componentsCss).toContain('env(safe-area-inset-top');
  });

  it('renders AiAssistantDrawer with 6 roles, 4 Socratic stages, live status pill, and RAG search', () => {
    const closedHtml = renderToStaticMarkup(
      <NavigationProvider>
        <AiAssistantDrawer />
      </NavigationProvider>
    );
    expect(closedHtml).toBe('');

    const openHtml = renderToStaticMarkup(
      <NavigationProvider>
        <AiAssistantDrawer initialOpen />
      </NavigationProvider>
    );

    expect(openHtml).toContain('data-testid="ai-assistant-drawer"');
    expect(openHtml).toContain('role="dialog"');
    expect(openHtml).toContain('aria-modal="true"');
    expect(openHtml).toContain('CODE TO KNOW 2.0 AI 學習助教');
    expect(openHtml).toContain('data-testid="ai-drawer-status-pill"');
    expect(openHtml).toContain('LOCAL_RAG_SOCRATIC');

    // 6 AI Assistant roles
    expect(openHtml).toContain('data-testid="ai-role-GENERAL_ASSISTANT"');
    expect(openHtml).toContain('data-testid="ai-role-RESOURCE_TUTOR"');
    expect(openHtml).toContain('data-testid="ai-role-QUESTION_EXPLAINER"');
    expect(openHtml).toContain('data-testid="ai-role-CODE_HELPER"');
    expect(openHtml).toContain('data-testid="ai-role-WRONG_COACH"');
    expect(openHtml).toContain('data-testid="ai-role-LEARNING_ANALYST"');

    // 4-stage Socratic selector
    expect(openHtml).toContain('data-testid="ai-stage-1"');
    expect(openHtml).toContain('data-testid="ai-stage-2"');
    expect(openHtml).toContain('data-testid="ai-stage-3"');
    expect(openHtml).toContain('data-testid="ai-stage-4"');
    expect(openHtml).toContain('ctk-ai-rag-search');
    expect(openHtml).toContain('data-testid="ai-drawer-disclaimer"');
    expect(openHtml).toContain(
      'AI 輔助生成僅供學習參考，可能存在誤差，無法取代官方標準答案；未經確認不會自動修改您的程式碼'
    );

    const drawerSrc = fs.readFileSync(
      path.resolve(__dirname, '../src/components/AiAssistantDrawer.tsx'),
      'utf8'
    );
    expect(drawerSrc).toContain('ctk:open-ai-assistant');
    expect(drawerSrc).toContain("e.key.toLowerCase() === 'j'");
    expect(drawerSrc).toContain("e.key === 'Escape'");
    expect(drawerSrc).toContain('aiApi.getStatus()');
    expect(drawerSrc).toContain('aiApi.ask(');
    expect(drawerSrc).toContain('aiApi.ragSearch(');
    expect(drawerSrc).toContain('aiApi.studyAssistant(');
    expect(drawerSrc).toContain('aiApi.codeReview(');
    expect(drawerSrc).toContain('AbortController');
    expect(drawerSrc).toContain('停止生成');
    expect(drawerSrc).toContain('重新提問');
    expect(drawerSrc).toContain('複製回答');
    expect(drawerSrc).toContain('已複製');
    expect(drawerSrc).toContain('AI_SERVICE_DISABLED');
    expect(drawerSrc).toContain('navigator.clipboard?.writeText');
    expect(drawerSrc).not.toContain('11434');
    expect(drawerSrc).not.toContain('7860');
  });

  it('verifies api.ts native AI endpoints, AbortSignal forwarding, and adminApi.updateAiConfig', async () => {
    const originalFetch = globalThis.fetch;
    const fetchCalls: Array<{ url: string; init?: RequestInit }> = [];

    globalThis.fetch = vi.fn().mockImplementation(async (url: string, init?: RequestInit) => {
      fetchCalls.push({ url: String(url), init });
      if (String(url).includes('/auth/csrf-token')) {
        return {
          ok: true,
          headers: { get: () => 'application/json' },
          json: async () => ({ success: true, data: { csrfToken: 'csrf-v2-ai' } }),
        };
      }
      return {
        ok: true,
        headers: { get: () => 'application/json' },
        json: async () => ({
          success: true,
          data: {
            status: 'healthy',
            ollamaReachable: false,
            qwenModelReady: false,
            ollamaModel: 'qwen2.5:7b',
            ragCorpusCount: 120,
            activeModel: 'qwen2.5:7b',
            availableModels: ['qwen2.5:7b'],
            mode: 'LOCAL_RAG_SOCRATIC',
            provider: 'LOCAL_RAG',
            model: null,
            llmConnected: false,
            hasCheatingIntent: false,
            scaffoldingStage: 1,
            answer: '測試回應',
            citations: [],
            snippetFindings: [],
            config: { aiEnabled: true, rateLimitPerMinute: 30, maxPromptLength: 2000 },
          },
        }),
      };
    }) as any;

    try {
      const controller = new AbortController();

      const healthRes = await aiApi.getHealth({ signal: controller.signal });
      expect(healthRes.success).toBe(true);
      expect(fetchCalls.some((c) => c.url.endsWith('/ai/health'))).toBe(true);

      const modelsRes = await aiApi.getModels({ signal: controller.signal });
      expect(modelsRes.success).toBe(true);
      expect(fetchCalls.some((c) => c.url.endsWith('/ai/models'))).toBe(true);

      await aiApi.ask({ prompt: '問答測試' }, { signal: controller.signal });
      await aiApi.chat({ prompt: '對話測試' }, { signal: controller.signal });
      await aiApi.explain({ prompt: '解析測試' }, { signal: controller.signal });
      await aiApi.codeReview({ codeSnippet: '<div></div>' }, { signal: controller.signal });
      await aiApi.studyAssistant(
        { prompt: '錯題診斷', assistantRole: 'WRONG_COACH' },
        { signal: controller.signal }
      );

      for (const endpoint of ['/ai/ask', '/ai/chat', '/ai/explain', '/ai/code-review', '/ai/study-assistant']) {
        const match = fetchCalls.find((c) => c.url.endsWith(endpoint));
        expect(match).toBeDefined();
        expect(match?.init?.method).toBe('POST');
        expect(match?.init?.signal).toBeDefined();
      }

      const patchRes = await adminApi.updateAiConfig({
        aiEnabled: false,
        rateLimitPerMinute: 20,
        maxPromptLength: 1500,
      });
      expect(patchRes.success).toBe(true);
      const patchCall = fetchCalls.find((c) => c.url.endsWith('/admin/ai/config'));
      expect(patchCall).toBeDefined();
      expect(patchCall?.init?.method).toBe('PATCH');
      expect(String(patchCall?.init?.body)).toContain('"aiEnabled":false');

      // Caller-aborted signal returns REQUEST_ABORTED cleanly without throwing
      const abortedController = new AbortController();
      abortedController.abort();
      const abortedRes = await aiApi.ask({ prompt: '中止測試' }, { signal: abortedController.signal });
      expect(abortedRes.success).toBe(false);
      expect(abortedRes.error?.code).toBe('REQUEST_ABORTED');
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('verifies App.tsx mounts AiAssistantDrawer, deduplicates ripple/Ctrl+K effect, removes dead system-ops case, and imports utils/useRouteSeo', () => {
    const appSrc = fs.readFileSync(
      path.resolve(__dirname, '../src/app/App.tsx'),
      'utf8'
    );
    expect(appSrc).toContain("from '../utils/useRouteSeo'");
    expect(appSrc).toContain('<AiAssistantDrawer />');
    expect((appSrc.match(/installGlobalRipple\(/g) || []).length).toBe(1);
    expect(appSrc).not.toContain("case 'system-ops':");
  });

  it('renders Navbar 2.0 badge, single search trigger, AI assistant pill, mobile bottom quick-nav, and pdf-reader active state', () => {
    const originalHash = window.location.hash;
    window.location.hash = '#resources/pdf';
    try {
      const html = renderToStaticMarkup(
        <AuthProvider>
          <NavigationProvider>
            <Navbar />
          </NavigationProvider>
        </AuthProvider>
      );

      expect(html).toContain('data-testid="navbar-v2-badge"');
      expect(html).toContain('data-testid="navbar-ai-assistant-trigger"');
      expect(html).toContain('data-testid="navbar-command-trigger"');
      expect(html).not.toContain('data-testid="ctk-expanding-search"');
      expect(html).toContain('data-testid="mobile-bottom-nav"');
      expect(html).toContain('data-testid="mobile-bottom-ai-btn"');
      // #resources is highlighted when route.page === 'pdf-reader'
      expect(html).toContain('href="#resources" data-nav-href="#resources" data-nav-active="true"');
    } finally {
      window.location.hash = originalHash;
    }

    const navbarSrc = fs.readFileSync(
      path.resolve(__dirname, '../src/components/Navbar.tsx'),
      'utf8'
    );
    expect(navbarSrc).toContain('role="button"');
    expect(navbarSrc).toContain('tabIndex={0}');
    expect(navbarSrc).toContain("route.page === 'pdf-reader'");
  });

  it('verifies Footer 2.0 & marketingUtils use single official email and cross-page anchor scrolling', () => {
    expect(OFFICIAL_BRAND_METADATA.contactEmail).toBe('codetoknow.notification@gmail.com');

    const footerHtml = renderToStaticMarkup(
      <AuthProvider>
        <NavigationProvider>
          <Footer />
        </NavigationProvider>
      </AuthProvider>
    );

    expect(footerHtml).toContain('CODE TO KNOW 2.0');
    expect(footerHtml).toContain('href="mailto:codetoknow.notification@gmail.com"');
    expect(footerHtml).not.toContain('contact@codetoknow.edu');

    const footerSrc = fs.readFileSync(
      path.resolve(__dirname, '../src/components/Footer.tsx'),
      'utf8'
    );
    expect(footerSrc).toContain('handleSectionAnchorClick');
  });

  it('verifies Hero 2.0, StudentTeacherDual 17300 copy, and streamlined HomePage 2.0', () => {
    const heroHtml = renderToStaticMarkup(
      <NavigationProvider>
        <Hero />
      </NavigationProvider>
    );
    expect(heroHtml).toContain('data-testid="hero-v2-banner"');
    expect(heroHtml).toContain('data-testid="hero-v2-ai-entry"');
    expect(heroHtml).toContain('ctk-grid-3-responsive');

    const dualHtml = renderToStaticMarkup(
      <AuthProvider>
        <StudentTeacherDual onOpenTeacherApply={vi.fn()} />
      </AuthProvider>
    );
    expect(dualHtml).toContain('HTML5 框架目標與 CSS 置中排版');
    expect(dualHtml).not.toContain('指標記憶體位址存取');

    const homeHtml = renderToStaticMarkup(
      <AuthProvider>
        <NavigationProvider>
          <HomePage />
        </NavigationProvider>
      </AuthProvider>
    );
    expect(homeHtml).toContain('data-testid="home-v2-highlights"');
    expect(homeHtml).not.toContain('data-testid="ctk-scroll-marquee-text"');
    expect(homeHtml).not.toContain('data-testid="ctk-outline-text"');
  });

  it('verifies ROUTE_SEO_MAP fixes practical-learning/game-center and covers all AppPage routes', () => {
    expect(ROUTE_SEO_MAP['practical']).toBeUndefined();
    expect(ROUTE_SEO_MAP['games']).toBeUndefined();

    const expectedRoutes = [
      'home',
      'certifications',
      'certification-detail',
      'web-design-demo',
      'theory-practice',
      'mock-exam',
      'practical-learning',
      'student-practical',
      'resource-hub',
      'theory-resources',
      'practical-resources',
      'practical-checklist',
      'pdf-reader',
      'code-editor',
      'ai-coach',
      'learning-progress',
      'student-dashboard',
      'teacher-dashboard',
      'admin-dashboard',
      'import-system',
      'legal',
      'game-center',
      'code-puzzle',
      'css-designer',
      'bug-hunter',
      'quiz-rush',
      'web-builder',
      'html-viewer',
      'user-guide',
    ];

    for (const key of expectedRoutes) {
      expect(ROUTE_SEO_MAP[key]).toBeDefined();
      expect(ROUTE_SEO_MAP[key].title.length).toBeGreaterThan(5);
      expect(ROUTE_SEO_MAP[key].description.length).toBeGreaterThan(10);
    }
  });

  it('verifies 3D Translucent Glassmorphism & Arc Geometry CSS contracts in tokens.css, components.css, and motion.css', () => {
    const tokensCss = fs.readFileSync(
      path.resolve(__dirname, '../src/styles/tokens.css'),
      'utf8'
    );
    const componentsCss = fs.readFileSync(
      path.resolve(__dirname, '../src/styles/components.css'),
      'utf8'
    );
    const motionCss = fs.readFileSync(
      path.resolve(__dirname, '../src/styles/motion.css'),
      'utf8'
    );

    // Tokens: Arc geometry + 3D glass tokens + drawer curve
    expect(tokensCss).toContain('--radius-glass-sm: 14px;');
    expect(tokensCss).toContain('--radius-glass-md: 20px;');
    expect(tokensCss).toContain('--radius-glass-lg: 26px;');
    expect(tokensCss).toContain('--radius-glass-xl: 32px;');
    expect(tokensCss).toContain('--radius-glass-pill: 9999px;');
    expect(tokensCss).toContain('--glass-shadow-3d:');
    expect(tokensCss).toContain('--glass-shadow-3d-hover:');
    expect(tokensCss).toContain('--glass-blur-desktop: 16px;');
    expect(tokensCss).toContain('--glass-blur-mobile: 7px;');
    expect(tokensCss).toContain('--ease-drawer:');

    // components.css: Core glass classes, tones, reading layer, spotlight, mobile throttling & reduced-motion
    expect(componentsCss).toContain('.ctk-glass-surface');
    expect(componentsCss).toContain('.ctk-glass-card');
    expect(componentsCss).toContain('.ctk-glass-panel');
    expect(componentsCss).toContain('.ctk-glass-button');
    expect(componentsCss).toContain('.ctk-glass-content');
    expect(componentsCss).toContain('.ctk-glass-button.is-ivory');
    expect(componentsCss).toContain('.ctk-glass-button.is-slate');
    expect(componentsCss).toContain('.ctk-glass-button.is-gold');
    expect(componentsCss).toContain('transform: scale(0.97)');
    expect(componentsCss).toContain('var(--gx, 50%)');
    expect(componentsCss).toContain('var(--gy, 22%)');
    expect(componentsCss).toContain('var(--glass-blur-mobile');
    expect(componentsCss).toContain('.ctk-header--shrunk');

    const mobileSection = componentsCss.slice(componentsCss.indexOf('@media (max-width: 767px)'));
    expect(mobileSection).toContain('--glass-blur-mobile');

    const reducedMotionSection = componentsCss.slice(
      componentsCss.indexOf('@media (prefers-reduced-motion: reduce)')
    );
    expect(reducedMotionSection).toContain('.ctk-glass-card');
    expect(reducedMotionSection).toContain('.ctk-glass-button');

    // motion.css: Glass drawer using --ease-drawer
    expect(motionCss).toContain('.ctk-glass-drawer');
    expect(motionCss).toContain('var(--ease-drawer');
  });

  it('renders GlassSurface, GlassCard, GlassPanel, and GlassButton primitives with expected classes and tones', () => {
    const surfaceHtml = renderToStaticMarkup(
      <GlassSurface variant="surface">Surface Content</GlassSurface>
    );
    expect(surfaceHtml).toContain('ctk-glass-surface');
    expect(surfaceHtml).toContain('Surface Content');

    const cardHtml = renderToStaticMarkup(
      <GlassCard interactive spotlight>
        <span>Card Inner</span>
      </GlassCard>
    );
    expect(cardHtml).toContain('ctk-glass-card');
    expect(cardHtml).toContain('is-interactive');
    expect(cardHtml).toContain('ctk-glass-content');
    expect(cardHtml).toContain('Card Inner');

    const panelHtml = renderToStaticMarkup(<GlassPanel>Panel Inner</GlassPanel>);
    expect(panelHtml).toContain('ctk-glass-panel');
    expect(panelHtml).toContain('Panel Inner');

    const ivoryBtn = renderToStaticMarkup(<GlassButton tone="ivory">Ivory</GlassButton>);
    const slateBtn = renderToStaticMarkup(<GlassButton tone="slate">Slate</GlassButton>);
    const goldBtn = renderToStaticMarkup(<GlassButton tone="gold">Gold</GlassButton>);
    expect(ivoryBtn).toContain('ctk-glass-button is-ivory');
    expect(slateBtn).toContain('ctk-glass-button is-slate');
    expect(goldBtn).toContain('ctk-glass-button is-gold');
  });

  it('integrates 3D Glassmorphism classes cleanly across Shell, MembershipComparison, AiAssistantDrawer, AuthModal & NotificationCenterModal', () => {
    const navHtml = renderToStaticMarkup(
      <AuthProvider>
        <NavigationProvider>
          <Navbar />
        </NavigationProvider>
      </AuthProvider>
    );
    expect(navHtml).toContain('ctk-header glass-nav');
    expect(navHtml).toContain('ctk-glass-button is-gold');

    const heroHtml = renderToStaticMarkup(
      <NavigationProvider>
        <Hero />
      </NavigationProvider>
    );
    expect(heroHtml).toContain('ctk-glass-surface');
    expect(heroHtml).toContain('ctk-glass-card');
    expect(heroHtml).toContain('ctk-glass-content');

    const membershipHtml = renderToStaticMarkup(
      <AuthProvider>
        <NavigationProvider>
          <MembershipComparison />
        </NavigationProvider>
      </AuthProvider>
    );
    expect(membershipHtml).toContain('ctk-glass-card');
    expect(membershipHtml).toContain('ctk-glass-panel');
    expect(membershipHtml).toContain('ctk-glass-button is-slate');

    const drawerHtml = renderToStaticMarkup(
      <NavigationProvider>
        <AiAssistantDrawer initialOpen />
      </NavigationProvider>
    );
    expect(drawerHtml).toContain('ctk-glass-panel ctk-glass-drawer');

    const authHtml = renderToStaticMarkup(
      <AuthProvider>
        <AuthModal isOpen={true} mode="login" onClose={vi.fn()} />
      </AuthProvider>
    );
    expect(authHtml).toContain('ctk-glass-panel');
    expect(authHtml).toContain('ctk-auth-dialog');

    const notifHtml = renderToStaticMarkup(
      <NotificationCenterModal isOpen={true} onClose={vi.fn()} userId="guest" />
    );
    expect(notifHtml).toContain('ctk-glass-panel');
    expect(notifHtml).toContain('ctk-glass-button');
  });

  it('supports bidirectional HTML preview scrolling, non-crushing minContentWidth, and root-only overflow override', () => {
    const rawHtml = '<!DOCTYPE html><html><head><style>*{overflow:hidden;}</style></head><body><div>1024x768</div></body></html>';
    const once = injectScrollablePreviewSafetyStyle(rawHtml);
    const twice = injectScrollablePreviewSafetyStyle(once);
    expect(once).toContain('data-ctk-preview-scroll="1"');
    expect(once).toContain('html, body');
    expect(once).toContain('overflow: auto !important');
    expect(twice).toBe(once);

    const previewHtml = renderToStaticMarkup(
      <IsolatedHtmlPreviewPane
        title="Bidirectional Preview"
        srcDoc={once}
        viewportMode="full"
        onViewportChange={vi.fn()}
        onReload={vi.fn()}
        minContentWidth="1024px"
        iframeTestId="test-preview-frame"
      />
    );
    expect(previewHtml).toContain('data-testid="test-preview-frame-scroll-stage"');
    expect(previewHtml).toContain('overflow-x:auto');
    expect(previewHtml).toContain('overflow-y:auto');
    expect(previewHtml).toContain('min-width:1024px');
    expect(previewHtml).toContain('scrolling="yes"');
    expect(previewHtml).toContain('支援上下左右雙向捲動');
  });

  it('fixes UserGuide grid gap, renders LegalNotice prose/table containment, Liquid Glass 3D tilt/caustics, and BackToTopControl', () => {
    const guideHtml = renderToStaticMarkup(
      <AuthProvider>
        <NavigationProvider>
          <UserGuidePage />
        </NavigationProvider>
      </AuthProvider>
    );
    expect(guideHtml).toContain('grid-template-columns: 240px minmax(0, 1fr)');
    expect(guideHtml).toContain('ctk-glass-panel');
    expect(guideHtml).not.toContain('<div class="container-prose"');

    const legalHtml = renderToStaticMarkup(
      <AuthProvider>
        <NavigationProvider>
          <LegalNoticePage initialTab="cookies" />
        </NavigationProvider>
      </AuthProvider>
    );
    expect(legalHtml).toContain('ctk-legal-shell');
    expect(legalHtml).toContain('ctk-legal-prose');
    expect(legalHtml).toContain('ctk-legal-table-wrap');
    expect(legalHtml).toContain('ctk-legal-table');

    const backToTopHtml = renderToStaticMarkup(<BackToTopControl routeKey="home" />);
    expect(backToTopHtml).toContain('data-testid="ctk-back-to-top"');
    expect(backToTopHtml).toContain('回到頂端');
    expect(backToTopHtml).toContain('前往頁面底部');

    const componentsCss = fs.readFileSync(
      path.resolve(__dirname, '../src/styles/components.css'),
      'utf8'
    );
    const motionCss = fs.readFileSync(
      path.resolve(__dirname, '../src/styles/motion.css'),
      'utf8'
    );
    expect(componentsCss).toContain('--tilt-x');
    expect(componentsCss).toContain('@supports not ((backdrop-filter: blur(1px))');
    expect(componentsCss).toContain('.ctk-back-to-top-dock');
    expect(componentsCss).toContain('.ctk-legal-table-wrap');
    expect(motionCss).toContain('.ctk-hero-liquid-caustics');
    expect(motionCss).toContain('bottom: calc(80px + env(safe-area-inset-bottom, 0px))');
  });
});
