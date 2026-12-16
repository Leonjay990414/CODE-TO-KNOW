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
});
