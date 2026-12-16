import { describe, it, expect, beforeEach, vi } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { StudentDashboardPage } from '../src/pages/public/StudentDashboardPage';
import { LearningProgressPage } from '../src/pages/public/LearningProgressPage';
import { TheoryPracticePage } from '../src/pages/public/TheoryPracticePage';
import { ResourceCenterHubPage } from '../src/pages/public/ResourceCenterHubPage';
import { HtmlMaterialViewerPage } from '../src/pages/public/HtmlMaterialViewerPage';
import { MockExamPage } from '../src/pages/public/MockExamPage';
import { AICoachPage } from '../src/pages/public/AICoachPage';
import { CertificationsPage } from '../src/pages/public/CertificationsPage';
import { UserGuidePage } from '../src/pages/public/UserGuidePage';
import { PracticalDetailPage } from '../src/pages/student/practical/PracticalDetailPage';
import { AdminLayout } from '../src/components/admin/AdminLayout';
import { AdminAiGovernancePanel } from '../src/components/admin/AdminTelemetrySecurityGovernancePanels';
import { NavigationProvider } from '../src/context/NavigationContext';
import { findAllPdfTextHits, getPagesToRender } from '../src/components/resources/PdfViewerPanel';

const createMockStorage = () => {
  let store: Record<string, string> = {};
  return {
    getItem: (key: string) => (key in store ? store[key] : null),
    setItem: (key: string, val: string) => {
      store[key] = String(val);
    },
    removeItem: (key: string) => {
      delete store[key];
    },
    clear: () => {
      store = {};
    },
  };
};

const fakeStorage = createMockStorage();
if (typeof window === 'undefined') {
  (globalThis as any).window = {
    localStorage: fakeStorage,
    location: { hash: '#student' },
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  };
} else {
  (globalThis as any).window.localStorage = fakeStorage;
}

const mockAuthState: any = {
  user: { id: 'student-v2-01', email: 'v2@codetoknow.edu', displayName: '測試學員', roles: ['STUDENT'] },
  authStatus: 'authenticated',
  authLoading: false,
  isDemoMode: false,
  openAuth: vi.fn(),
  refreshUser: vi.fn(),
  logout: vi.fn(),
};

vi.mock('../src/context/AuthContext', () => ({
  useAuth: () => mockAuthState,
}));

vi.mock('../src/services/api', () => ({
  isDemoMode: false,
  isProductionApiMissing: false,
  resolveResourceUrl: (u?: string) => u || '',
  studentApi: {
    getDashboard: vi.fn().mockResolvedValue({ success: false }),
    getMyAssignments: vi.fn().mockResolvedValue({ success: true, data: { assignments: [] } }),
  },
  resourceApi: {
    getState: vi.fn().mockResolvedValue({ success: true, data: { annotations: [] } }),
    getCatalog: vi.fn().mockResolvedValue({ success: true, data: { officialPdfs: [], handouts: [], audioPairings: [], audioTracks: [] } }),
  },
  adminApi: {
    getPublicHtmlMaterialMeta: vi.fn().mockResolvedValue({ success: false }),
    getAiServiceGovernance: vi.fn().mockResolvedValue({
      success: true,
      data: {
        generatedAt: '2026-12-15T14:00:00.000Z',
        providerMode: 'OLLAMA_QWEN_RAG',
        externalProviderConnected: false,
        usage: {
          aiCoachSessions: 12,
          aiCoachMessages: 48,
          weaknessDiagnosesCount: 5,
          tokenUsage: null,
          estimatedCostUsd: null,
          averageLatencyMs: null,
        },
        localLlm: {
          enabled: true,
          ollamaReachable: true,
          qwenModelReady: true,
          activeModel: 'qwen2.5:7b',
          license: 'Apache-2.0',
          langflowConnected: false,
          ragIndexCount: 380,
          requestsTotal: 25,
          errorsTotal: 1,
          rateLimitPerMinute: 30,
          maxPromptLength: 2000,
        },
        config: {
          aiEnabled: true,
          rateLimitPerMinute: 30,
          maxPromptLength: 2000,
        },
        transparencyNotice: '本機 Ollama + 17300 RAG 知識庫運行中',
      },
    }),
    updateAiConfig: vi.fn().mockResolvedValue({
      success: true,
      data: { config: { aiEnabled: false, rateLimitPerMinute: 20, maxPromptLength: 1500 } },
    }),
  },
  authApi: {
    getMe: vi.fn().mockResolvedValue({
      success: true,
      data: {
        user: {
          id: 'admin-v2-01',
          email: 'admin@codetoknow.edu',
          displayName: '平台管理員',
          roles: ['PLATFORM_ADMIN'],
        },
      },
    }),
  },
  announcementsApi: {
    list: vi.fn().mockResolvedValue({ success: true, data: { announcements: [] } }),
  },
  examApi: {
    getHistory: vi.fn().mockResolvedValue({ success: true, data: { attempts: [] } }),
  },
  pdfIntelligenceApi: {
    getResourceByAsset: vi.fn().mockResolvedValue({ success: false }),
    listLinks: vi.fn().mockResolvedValue({ success: true, data: [] }),
  },
  aiApi: {
    getStatus: vi.fn().mockResolvedValue({
      success: true,
      data: {
        mode: 'LOCAL_RAG_SOCRATIC',
        provider: 'Local RAG',
        llmConnected: false,
        ollamaReachable: false,
        qwenModelReady: false,
        ragCorpusCount: 120,
        supportsPersistence: true,
        disclaimerZh: '測試狀態',
      },
    }),
  },
}));

describe('CODE TO KNOW 2.0 Pages & PDF Reader Upgrade Suite', () => {
  beforeEach(() => {
    fakeStorage.clear();
    vi.clearAllMocks();
  });

  it('1. StudentDashboardPage removes fake hardcoded fallbacks and renders AI Assistant trigger & responsive grid', () => {
    const html = renderToStaticMarkup(
      <NavigationProvider>
        <StudentDashboardPage />
      </NavigationProvider>
    );

    expect(html).not.toContain('已作答 275 / 605 題');
    expect(html).not.toContain('剩餘 28 天');
    expect(html).not.toContain('45%');
    expect(html).toContain('AI 學習分析師');
    expect(html).toContain('ctk-grid-2-responsive');
  });

  it('2. HtmlMaterialViewerPage uses semantic <h1> for the page title', () => {
    const html = renderToStaticMarkup(
      <NavigationProvider>
        <HtmlMaterialViewerPage slug="task1-intro" />
      </NavigationProvider>
    );

    expect(html).toMatch(/<h1[^>]*>HTML 教材 \(task1-intro\)<\/h1>/);
  });

  it('3. MockExamPage uses responsive grid classes (ctk-grid-2-responsive and ctk-exam-palette-grid)', () => {
    const setupHtml = renderToStaticMarkup(
      <NavigationProvider>
        <MockExamPage />
      </NavigationProvider>
    );
    expect(setupHtml).toContain('ctk-grid-2-responsive');
    expect(setupHtml).not.toContain('grid-template-columns:1fr 1fr');

    const mockExamSrc = fs.readFileSync(
      path.resolve(__dirname, '../src/pages/public/MockExamPage.tsx'),
      'utf8'
    );
    expect(mockExamSrc).toContain('className="ctk-exam-palette-grid"');
    expect(mockExamSrc).not.toContain('repeat(8, 1fr)');
  });

  it('4. PDF Reader 2.0 findAllPdfTextHits finds ALL occurrences per page and getPagesToRender toggles Continuous vs Single Page', () => {
    const pages = [
      { page: 1, text: 'HTML5 標籤語意化結構，HTML5 提供 header 與 footer，HTML5 支援影音。' },
      { page: 2, text: 'CSS 盒模型 margin 與 padding 規範。' },
      { page: 3, text: '再次複習 HTML5 語法與 html5 屬性驗證。' },
    ];

    const hits = findAllPdfTextHits(pages, 'HTML5');
    expect(hits).toHaveLength(5);
    expect(hits.filter((h) => h.page === 1)).toHaveLength(3);
    expect(hits.filter((h) => h.page === 3)).toHaveLength(2);
    expect(hits[0].matchIndexOnPage).toBe(0);
    expect(hits[1].matchIndexOnPage).toBe(1);
    expect(hits[2].matchIndexOnPage).toBe(2);

    expect(getPagesToRender('single', 4, 10)).toEqual([4]);
    expect(getPagesToRender('single', 99, 10)).toEqual([10]);
    expect(getPagesToRender('continuous', 4, 5)).toEqual([1, 2, 3, 4, 5]);
  });

  it('5. AdminLayout groups sidebar into 2.0 logical categories while preserving game-configs', () => {
    const html = renderToStaticMarkup(
      <AdminLayout
        activeSection="overview"
        userRoles={['PLATFORM_ADMIN']}
        userDisplayName="管理員"
        onSelectSection={vi.fn()}
        onExitToFront={vi.fn()}
        onLogout={vi.fn()}
      >
        <div>Panel Content</div>
      </AdminLayout>
    );

    expect(html).toContain('總覽與治理');
    expect(html).toContain('會員與權限');
    expect(html).toContain('教學與題庫');
    expect(html).toContain('資源與音訊PDF');
    expect(html).toContain('AI 與系統維運');
    expect(html).toContain('遊戲學習參數');
  });

  it('6. AICoachPage renders Stop/Retry/Copy controls, AI disclaimer, role modes, and excludes internal ports', () => {
    const html = renderToStaticMarkup(
      <NavigationProvider>
        <AICoachPage />
      </NavigationProvider>
    );

    expect(html).toContain('data-testid="ai-coach-disclaimer"');
    expect(html).toContain(
      'AI 輔助生成僅供學習參考，可能存在誤差，無法取代官方標準答案；未經確認不會自動修改您的程式碼'
    );
    expect(html).toContain('複製回答');
    expect(html).toContain('data-testid="ai-coach-role-WRONG_COACH"');
    expect(html).toContain('data-testid="ai-coach-role-LEARNING_ANALYST"');
    expect(html).not.toContain('11434');
    expect(html).not.toContain('7860');

    const coachSrc = fs.readFileSync(
      path.resolve(__dirname, '../src/pages/public/AICoachPage.tsx'),
      'utf8'
    );
    expect(coachSrc).toContain('停止生成');
    expect(coachSrc).toContain('重新提問');
    expect(coachSrc).toContain('複製回答');
    expect(coachSrc).toContain('已複製');
    expect(coachSrc).toContain('AbortController');
    expect(coachSrc).toContain('aiApi.studyAssistant(');
    expect(coachSrc).toContain('aiApi.codeReview(');
    expect(coachSrc).toContain('AI_SERVICE_DISABLED');
  });

  it('7. AdminAiGovernancePanel preserves usage telemetry and includes localLlm cards & PLATFORM_ADMIN controls', () => {
    const initialHtml = renderToStaticMarkup(<AdminAiGovernancePanel userRoles={['PLATFORM_ADMIN']} />);
    expect(initialHtml).toContain('載入 AI 服務真實遙測');

    const panelSrc = fs.readFileSync(
      path.resolve(__dirname, '../src/components/admin/AdminTelemetrySecurityGovernancePanels.tsx'),
      'utf8'
    );
    expect(panelSrc).toContain('data.providerMode');
    expect(panelSrc).toContain('data.usage.aiCoachSessions');
    expect(panelSrc).toContain('data.usage.aiCoachMessages');
    expect(panelSrc).toContain('admin-ai-local-llm-cards');
    expect(panelSrc).toContain('Apache-2.0');
    expect(panelSrc).toContain('Langflow');
    expect(panelSrc).toContain('RAG 知識庫索引');
    expect(panelSrc).toContain('adminApi.updateAiConfig');
    expect(panelSrc).toContain('PLATFORM_ADMIN');
    expect(panelSrc).toContain('admin-ai-toggle-btn');
    expect(panelSrc).toContain('admin-ai-rate-limit-input');
    expect(panelSrc).toContain('admin-ai-max-prompt-input');
  });

  it('8. Phase 4 & 5: CertificationsPage & UserGuidePage use .container-workspace, .container-prose, SplitRiseHeading, HolographicCard, and TimelineDraw', () => {
    const certHtml = renderToStaticMarkup(
      <NavigationProvider>
        <CertificationsPage />
      </NavigationProvider>
    );
    expect(certHtml).toContain('container-workspace');
    expect(certHtml).toContain('data-testid="ctk-split-rise-heading"');
    expect(certHtml).toContain('data-testid="ctk-holographic-card"');
    expect(certHtml).toContain('ctk-filterable-grid');
    expect(certHtml).toContain('ctk-dir-fill-btn');

    const guideHtml = renderToStaticMarkup(
      <NavigationProvider>
        <UserGuidePage />
      </NavigationProvider>
    );
    expect(guideHtml).toContain('container-workspace');
    expect(guideHtml).not.toContain('<div class="container-prose"');
    expect(guideHtml).toContain('grid-template-columns: 240px minmax(0, 1fr)');
    expect(guideHtml).toContain('data-testid="guide-hero-editorial"');
    expect(guideHtml).toContain('ctk-timeline-draw');
    expect(guideHtml).toContain('STEP 01');
  });

  it('9. Phase 4 & 5: Resources, PDF Hub, Practical, and PracticalDetailPage upgrade to .container-workspace & DirectionalTabs', () => {
    const detailHtml = renderToStaticMarkup(
      <NavigationProvider>
        <PracticalDetailPage
          taskId={1}
          onBackToHome={vi.fn()}
          onOpenLesson={vi.fn()}
          onOpenSandbox={vi.fn()}
        />
      </NavigationProvider>
    );
    expect(detailHtml).toContain('data-testid="ctk-directional-tabs"');
    expect(detailHtml).toContain('1. 題組介紹');
    expect(detailHtml).toContain('13. 成果驗證');

    const filesToCheck = [
      '../src/pages/public/ResourceCenterHubPage.tsx',
      '../src/pages/public/TheoryResourcesCenterPage.tsx',
      '../src/pages/public/PracticalResourcesCenterPage.tsx',
      '../src/pages/public/PdfReaderHubPage.tsx',
      '../src/pages/public/PracticalLearningPage.tsx',
      '../src/pages/public/CodeEditorPage.tsx',
    ];
    for (const rel of filesToCheck) {
      const src = fs.readFileSync(path.resolve(__dirname, rel), 'utf8');
      expect(src).toContain('container-workspace');
    }

    const pdfHubSrc = fs.readFileSync(
      path.resolve(__dirname, '../src/pages/public/PdfReaderHubPage.tsx'),
      'utf8'
    );
    expect(pdfHubSrc).toContain('TiltSpotlightCard');
    expect(pdfHubSrc).toContain('ctk-hover-zoom-card');
    expect(pdfHubSrc).toContain('ctk-filterable-grid');
  });

  it('10. Phase 4 & 5: AICoachPage & AiAssistantDrawer integrate FlowingConnectors, LinkPreviewPopover, SpotlightCard, BlurInHeadline, and ParticleNetworkCanvas', () => {
    const coachHtml = renderToStaticMarkup(
      <NavigationProvider>
        <AICoachPage />
      </NavigationProvider>
    );
    expect(coachHtml).toContain('container-workspace');
    expect(coachHtml).toContain('class="coach-grid"');
    expect(coachHtml).toContain('data-testid="ctk-flowing-connectors"');
    expect(coachHtml).toContain('data-testid="ctk-blur-in-headline"');
    expect(coachHtml).toContain('ctk-spotlight-card');

    const coachSrc = fs.readFileSync(
      path.resolve(__dirname, '../src/pages/public/AICoachPage.tsx'),
      'utf8'
    );
    expect(coachSrc).toContain('LinkPreviewPopover');
    expect(coachSrc).toContain('ParticleNetworkCanvas');
    expect(coachSrc).toContain('nodeCount={14}');

    const drawerSrc = fs.readFileSync(
      path.resolve(__dirname, '../src/components/AiAssistantDrawer.tsx'),
      'utf8'
    );
    expect(drawerSrc).toContain('LinkPreviewPopover');
  });

  it('11. Phase 4 & 5: Admin Dashboard 2.0 integrates roomy 1520px AdminLayout, BottomSheet, LineChartDraw, DirectionalTabs, CircularProgressRing, DonutChartSegments, and HoldToConfirmButton', () => {
    const layoutHtml = renderToStaticMarkup(
      <AdminLayout
        activeSection="overview"
        userRoles={['PLATFORM_ADMIN']}
        userDisplayName="管理員"
        onSelectSection={vi.fn()}
        onExitToFront={vi.fn()}
        onLogout={vi.fn()}
      >
        <div>Admin Workspace</div>
      </AdminLayout>
    );
    expect(layoutHtml).toContain('max-width:1520px');
    expect(layoutHtml).toContain('data-testid="admin-mobile-quick-sheet-btn"');
    expect(layoutHtml).not.toContain('ctk-floating-shapes-bg');

    const layoutSrc = fs.readFileSync(
      path.resolve(__dirname, '../src/components/admin/AdminLayout.tsx'),
      'utf8'
    );
    expect(layoutSrc).toContain('BottomSheet');

    const overviewSrc = fs.readFileSync(
      path.resolve(__dirname, '../src/components/admin/AdminOverviewPanel.tsx'),
      'utf8'
    );
    expect(overviewSrc).toContain('LineChartDraw');
    expect(overviewSrc).toContain('DirectionalTabs');

    const telemetrySrc = fs.readFileSync(
      path.resolve(__dirname, '../src/components/admin/AdminTelemetrySecurityGovernancePanels.tsx'),
      'utf8'
    );
    expect(telemetrySrc).toContain('CircularProgressRing');
    expect(telemetrySrc).toContain('DonutChartSegments');
    expect(telemetrySrc).toContain('HoldToConfirmButton');

    const adminPageSrc = fs.readFileSync(
      path.resolve(__dirname, '../src/pages/public/AdminDashboardPage.tsx'),
      'utf8'
    );
    expect(adminPageSrc).toContain('DirectionalTabs');
    expect(adminPageSrc).toContain('container-workspace');
  });

  it('12. Glassmorphism 3D integration: Learning, Theory/Exam, Resource/PDF, and AI Coach pages render .ctk-glass-* primitives with crisp reading surfaces', () => {
    const studentHtml = renderToStaticMarkup(
      <NavigationProvider>
        <StudentDashboardPage />
      </NavigationProvider>
    );
    expect(studentHtml).toContain('ctk-glass-card');
    expect(studentHtml).toContain('ctk-glass-panel');
    expect(studentHtml).toContain('ctk-glass-surface');
    expect(studentHtml).toContain('ctk-glass-button');
    expect(studentHtml).toContain('ctk-glass-content');

    const progressHtml = renderToStaticMarkup(
      <NavigationProvider>
        <LearningProgressPage />
      </NavigationProvider>
    );
    expect(progressHtml).toContain('ctk-glass-card');
    expect(progressHtml).toContain('ctk-glass-button');

    const theoryHtml = renderToStaticMarkup(
      <NavigationProvider>
        <TheoryPracticePage />
      </NavigationProvider>
    );
    expect(theoryHtml).toContain('ctk-glass-panel');
    expect(theoryHtml).toContain('ctk-glass-card');
    expect(theoryHtml).toContain('ctk-glass-surface');
    expect(theoryHtml).toContain('ctk-glass-button');
    expect(theoryHtml).toContain('background-color:#FFFFFF');
    expect(theoryHtml).toContain('data-testid="theory-track-17300"');

    const mockHtml = renderToStaticMarkup(
      <NavigationProvider>
        <MockExamPage />
      </NavigationProvider>
    );
    expect(mockHtml).toContain('ctk-glass-surface');
    expect(mockHtml).toContain('ctk-glass-card');
    expect(mockHtml).toContain('background-color:#FFFFFF');

    const resourceHtml = renderToStaticMarkup(
      <NavigationProvider>
        <ResourceCenterHubPage />
      </NavigationProvider>
    );
    expect(resourceHtml).toContain('ctk-glass-surface');
    expect(resourceHtml).toContain('ctk-glass-panel');
    expect(resourceHtml).toContain('ctk-glass-card');
    expect(resourceHtml).toContain('ctk-glass-button');

    const coachHtml = renderToStaticMarkup(
      <NavigationProvider>
        <AICoachPage />
      </NavigationProvider>
    );
    expect(coachHtml).toContain('ctk-glass-surface');
    expect(coachHtml).toContain('ctk-glass-panel');
    expect(coachHtml).toContain('ctk-glass-card');
    expect(coachHtml).toContain('ctk-glass-button');
    expect(coachHtml).toContain('background-color:#FFFFFF');
    expect(coachHtml).toContain('data-testid="ai-coach-disclaimer"');

    for (const rel of [
      '../src/pages/public/PracticalLearningPage.tsx',
      '../src/pages/public/CodeEditorPage.tsx',
      '../src/pages/public/PdfReaderHubPage.tsx',
    ]) {
      const src = fs.readFileSync(path.resolve(__dirname, rel), 'utf8');
      expect(src).toMatch(/Glass(Surface|Card|Panel|Button)|ctk-glass-/);
    }
  });

  it('13. Glassmorphism 3D integration: AdminLayout, AdminOverviewPanel, and AdminDashboardPage synchronize glass panels & KPI tiles while preserving RBAC controls', () => {
    const adminLayoutHtml = renderToStaticMarkup(
      <AdminLayout
        activeSection="overview"
        userRoles={['PLATFORM_ADMIN']}
        userDisplayName="管理員"
        onSelectSection={vi.fn()}
        onExitToFront={vi.fn()}
        onLogout={vi.fn()}
      >
        <div>Admin Glass Content</div>
      </AdminLayout>
    );
    expect(adminLayoutHtml).toContain('ctk-glass-panel');
    expect(adminLayoutHtml).toContain('ctk-glass-button');
    expect(adminLayoutHtml).toContain('data-testid="admin-sidebar-collapse-toggle"');
    expect(adminLayoutHtml).toContain('data-testid="admin-mobile-quick-sheet-btn"');

    const overviewSrc = fs.readFileSync(
      path.resolve(__dirname, '../src/components/admin/AdminOverviewPanel.tsx'),
      'utf8'
    );
    expect(overviewSrc).toContain('GlassCard');
    expect(overviewSrc).toContain('GlassPanel');
    expect(overviewSrc).toContain('GlassButton');
    expect(overviewSrc).toContain('ctk-glass-card');

    const adminPageSrc = fs.readFileSync(
      path.resolve(__dirname, '../src/pages/public/AdminDashboardPage.tsx'),
      'utf8'
    );
    expect(adminPageSrc).toContain('GlassSurface');
    expect(adminPageSrc).toContain('GlassPanel');
    expect(adminPageSrc).toContain('ctk-glass-card');
    expect(adminPageSrc).toContain('data-testid="admin-section-forbidden"');
  });
});
