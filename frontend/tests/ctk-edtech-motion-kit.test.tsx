import React from 'react';
import fs from 'node:fs';
import path from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import {
  BeforeAfterSlider,
  BottomSheet,
  ConnectedSteps,
  CookieBanner,
  COOKIE_ANALYTICS_CLIENT_ID_KEY,
  COOKIE_CONSENT_POLICY_VERSION,
  COOKIE_CONSENT_STORAGE_KEY,
  DirectionFillButton,
  DonutChartSegments,
  DrawHighlight,
  FlowingConnectors,
  getCookieConsentRecord,
  GradientFlowText,
  HeadlineSwap,
  LetterHoverBounce,
  LinkPreviewPopover,
  RangeSliderBubble,
  saveCookieConsentPreference,
  saveGranularCookieConsent,
  SegmentedControl,
  SpotlightCard,
  TimelineDraw,
} from '../src/components/motion/EdTechMotionKit';
import {
  BarChartGrow,
  CardInfoSlideUp,
  CircularProgressRing,
  ConfettiBurst,
  DrawYourSvgPad,
  ExpandingSearch,
  FileDropUpload,
  FloatingLabelInput,
  FocusDimGrid,
  FoldingCard,
  HoldToRecordVoiceNote,
  HorizontalScrollStrip,
  LiquidRadioGroup,
  LongPressQuickMenu,
  NeonGlowButton,
  NumberSlam,
  ParticleNetworkCanvas,
  PasswordStrengthMeter,
  PickerWheel,
  PunchZoomCard,
  ScrambleDecodeText,
  ScratchRevealCard,
  ShineSweepButton,
  SignaturePad,
  SlideToConfirm,
  SpeedDialFab,
  SplitTextHover,
  TagInput,
  WordPulseGrid,
  ZigzagCascade,
  ZoomThroughText,
} from '../src/components/motion/ExtendedMotionKit';
import {
  OutlineTextReveal,
  ScrollReadingProgressBar,
  ScrollTextReveal,
  TiltSpotlightCard,
} from '../src/components/motion/ScrollVisualUpgrades';
import {
  BlurInHeadline,
  DirectionalTabs,
  ExpandingFeaturePanels,
  FloatingShapesBg,
  HolographicCard,
  LineChartDraw,
  MagneticButton,
  SplitRiseHeading,
  StickyStackingShowcase,
  WaveDivider,
} from '../src/components/motion/SpatialMotionKit';
import { Navbar } from '../src/components/Navbar';
import { Footer } from '../src/components/Footer';
import { LegalNoticePage } from '../src/pages/public/LegalNoticePage';
import { UserGuidePage } from '../src/pages/public/UserGuidePage';
import { FinalCTA } from '../src/components/FinalCTA';
import { AdminAnalyticsPanel } from '../src/components/admin/AdminAnalyticsPanel';
import { canTrackFirstPartyEvent, trackPageView } from '../src/utils/firstPartyAnalytics';
import { AuthProvider } from '../src/context/AuthContext';
import { NavigationProvider } from '../src/context/NavigationContext';

describe('CTK-2.0 Notification Bell Positioning & EdTechMotionKit', () => {
  it('positions Navbar notification bell and command tooltips below and right-aligned inside viewport', () => {
    const html = renderToStaticMarkup(
      <AuthProvider>
        <NavigationProvider>
          <Navbar onOpenAuth={vi.fn()} onOpenTeacherApply={vi.fn()} />
        </NavigationProvider>
      </AuthProvider>
    );

    expect(html).toContain('data-testid="navbar-notification-tooltip"');
    expect(html).toContain('ctk-tooltip-pop--bottom');
    expect(html).toContain('ctk-tooltip-pop--align-end');
    expect(html).toContain('data-testid="navbar-command-tooltip"');
    expect(html).toContain('data-testid="mobile-notification-trigger"');

    const motionCss = fs.readFileSync(
      path.resolve(__dirname, '../src/styles/motion.css'),
      'utf8'
    );
    expect(motionCss).toContain('.ctk-tooltip-pop--bottom');
    expect(motionCss).toContain('top: calc(100% + 10px)');
    expect(motionCss).toContain('.ctk-tooltip-pop--align-end');
    expect(motionCss).toContain('@media (prefers-reduced-motion: reduce)');
  });

  it('renders CookieBanner with persistent consent options, custom toggle, and key constants', () => {
    const html = renderToStaticMarkup(<CookieBanner />);
    expect(COOKIE_CONSENT_STORAGE_KEY).toBe('ctk_cookie_consent_v1');
    expect(COOKIE_CONSENT_POLICY_VERSION).toBe('2026-12-15');

    if (typeof window !== 'undefined') {
      expect(html).toContain('ctk-cookie-banner');
      expect(html).toContain('自訂設定');
      expect(html).toContain('只用必要');
      expect(html).toContain('全部接受');

      const record = saveCookieConsentPreference(false);
      expect(record.essential).toBe(true);
      expect(record.preferences).toBe(false);
      expect(record.analytics).toBe(false);
      expect(record.learningInsights).toBe(false);
      expect(record.level).toBe('essential');
      expect(record.version).toBe(COOKIE_CONSENT_POLICY_VERSION);
      expect(getCookieConsentRecord()?.preferences).toBe(false);
      expect(canTrackFirstPartyEvent('page_view')).toBe(false);
      expect(trackPageView('#home')).toEqual({ sent: false, reason: 'CONSENT_REQUIRED' });

      const granted = saveGranularCookieConsent({
        analytics: true,
        preferences: false,
        learningInsights: true,
      });
      expect(granted.level).toBe('partial');
      expect(window.localStorage.getItem(COOKIE_ANALYTICS_CLIENT_ID_KEY)).toBeTruthy();
      expect(canTrackFirstPartyEvent('page_view')).toBe(true);
      expect(canTrackFirstPartyEvent('learning_trend')).toBe(true);

      const withdrawn = saveGranularCookieConsent({
        analytics: true,
        preferences: true,
        learningInsights: true,
        withdrawn: true,
      });
      expect(withdrawn.withdrawn).toBe(true);
      expect(withdrawn.analytics).toBe(false);
      expect(window.localStorage.getItem(COOKIE_ANALYTICS_CLIENT_ID_KEY)).toBeNull();
      expect(canTrackFirstPartyEvent('page_view')).toBe(false);
    }
  });

  it('renders standalone Cookie Policy tab, AdminAnalyticsPanel, and Footer Cookie Policy link', () => {
    const cookiePolicyHtml = renderToStaticMarkup(
      <AuthProvider>
        <NavigationProvider>
          <LegalNoticePage initialTab="cookies" />
        </NavigationProvider>
      </AuthProvider>
    );
    expect(cookiePolicyHtml).toContain('Cookie 政策與第一方同意管理');
    expect(cookiePolicyHtml).toContain('CTK Essential');
    expect(cookiePolicyHtml).toContain('CTK Analytics');
    expect(cookiePolicyHtml).toContain('CTK Preference');
    expect(cookiePolicyHtml).toContain('CTK Learning Insights');
    expect(cookiePolicyHtml).toContain('IP 位址與伺服器日誌（與 Cookie 分開說明）');
    expect(cookiePolicyHtml).toContain('撤回所有非必要同意');
    expect(cookiePolicyHtml).not.toContain('TLS 256');

    const analyticsPanelHtml = renderToStaticMarkup(<AdminAnalyticsPanel />);
    expect(analyticsPanelHtml).toContain('data-testid="admin-analytics-panel"');
    expect(analyticsPanelHtml).toContain('第一方 Cookie 與網站使用分析儀表板');
  });

  it('renders LegalNoticePage privacy & security center tabs and Footer Cookie settings trigger', () => {
    const privacyHtml = renderToStaticMarkup(
      <AuthProvider>
        <NavigationProvider>
          <LegalNoticePage initialTab="privacy" />
        </NavigationProvider>
      </AuthProvider>
    );
    expect(privacyHtml).toContain('碼上學｜隱私與資訊安全中心');
    expect(privacyHtml).toContain('OFFLINE_RULES');
    expect(privacyHtml).toContain('llmConnected: false');
    expect(privacyHtml).toContain('code_to_know_session');
    expect(privacyHtml).toContain('XSRF-TOKEN');
    expect(privacyHtml).toContain('ctk_cookie_consent_v1');
    expect(privacyHtml).toContain('開啟浮動 Cookie 設定橫幅');

    const securityHtml = renderToStaticMarkup(
      <AuthProvider>
        <NavigationProvider>
          <LegalNoticePage initialTab="security" />
        </NavigationProvider>
      </AuthProvider>
    );
    expect(securityHtml).toContain('資訊安全防護架構');
    expect(securityHtml).toContain('Argon2id / bcryptjs');
    expect(securityHtml).toContain('RBAC');
    expect(securityHtml).toContain('尚未建置');
    expect(securityHtml).toContain('codetoknow.notification@gmail.com');

    const footerHtml = renderToStaticMarkup(
      <AuthProvider>
        <NavigationProvider>
          <Footer />
        </NavigationProvider>
      </AuthProvider>
    );
    expect(footerHtml).toContain('data-testid="footer-cookie-settings-btn"');
    expect(footerHtml).toContain('Cookie 偏好設定');
    expect(footerHtml).toContain('Cookie 政策');
    expect(footerHtml).toContain('資訊安全中心');
    expect(footerHtml).toContain('codetoknow.notification@gmail.com');
  });

  it('renders SegmentedControl, BeforeAfterSlider, and BottomSheet cleanly with accessible attributes', () => {
    const segHtml = renderToStaticMarkup(
      <SegmentedControl
        value="day"
        onChange={vi.fn()}
        options={[
          { value: 'day', label: '日' },
          { value: 'week', label: '週' },
        ]}
      />
    );
    expect(segHtml).toContain('ctk-segmented-control');
    expect(segHtml).toContain('aria-selected="true"');

    const baHtml = renderToStaticMarkup(
      <BeforeAfterSlider
        beforeTitle="Before"
        beforeSubtitle="Sub"
        beforePoints={['A']}
        afterTitle="After"
        afterSubtitle="Sub2"
        afterPoints={['B']}
      />
    );
    expect(baHtml).toContain('ctk-before-after-slider');
    expect(baHtml).toContain('role="slider"');
    expect(baHtml).toContain('aria-valuenow="52"');

    const sheetHtml = renderToStaticMarkup(
      <BottomSheet isOpen onClose={vi.fn()} title="快速參考">
        <p>內容</p>
      </BottomSheet>
    );
    expect(sheetHtml).toContain('ctk-bottom-sheet-panel');
    expect(sheetHtml).toContain('快速參考');
  });

  it('renders typography, flow, chart, spotlight, slider bubble, and link preview components cleanly', () => {
    const html = renderToStaticMarkup(
      <div>
        <GradientFlowText>理解</GradientFlowText>
        <DrawHighlight variant="circle">1,124 道</DrawHighlight>
        <LetterHoverBounce text="Learn Beyond Limits." />
        <HeadlineSwap headlines={['標題一', '標題二']} />
        <SpotlightCard>
          <span>Spotlight</span>
        </SpotlightCard>
        <ConnectedSteps
          steps={[
            { number: '01', title: '步驟一', description: '說明一' },
            { number: '02', title: '步驟二', description: '說明二' },
          ]}
        />
        <DonutChartSegments
          title="題庫分布"
          segments={[
            { label: '專業學科', value: 605, color: '#526B7B' },
            { label: '共同科目', value: 519, color: '#BDA77E' },
          ]}
        />
        <FlowingConnectors nodes={[{ label: 'A', caption: 'B' }]} />
        <TimelineDraw items={[{ step: '01', title: '開始', summary: '摘要' }]} />
        <LinkPreviewPopover
          href="https://www.wdasec.gov.tw/"
          label="技能檢定規範"
          previewTitle="勞動部技能檢定中心"
          previewDescription="17300 網頁設計丙級官方資訊"
        />
        <DirectionFillButton type="button">探索</DirectionFillButton>
        <RangeSliderBubble
          id="speed-range"
          label="語速"
          min={0.5}
          max={2}
          step={0.25}
          value={1}
          unit="x"
          onChange={vi.fn()}
        />
      </div>
    );

    expect(html).toContain('ctk-gradient-flow');
    expect(html).toContain('ctk-draw-highlight');
    expect(html).toContain('ctk-letter-bounce-wrap');
    expect(html).toContain('ctk-headline-swap');
    expect(html).toContain('ctk-spotlight-card');
    expect(html).toContain('ctk-connected-steps');
    expect(html).toContain('ctk-donut-chart');
    expect(html).toContain('1,124');
    expect(html).toContain('ctk-flowing-connectors');
    expect(html).toContain('ctk-timeline-draw');
    expect(html).toContain('ctk-link-preview-card');
    expect(html).toContain('ctk-dir-fill-btn');
    expect(html).toContain('ctk-range-bubble');
  });

  it('renders all ExtendedMotionKit 74-effect primitives cleanly with accessible attributes', () => {
    const extHtml = renderToStaticMarkup(
      <div>
        <ParticleNetworkCanvas />
        <BarChartGrow items={[{ label: 'HTML', value: 80 }]} />
        <CircularProgressRing percent={75} label="熟練度" />
        <ScrambleDecodeText text="17300" />
        <SplitTextHover text="CODE TO KNOW" />
        <ZoomThroughText><span>Zoom</span></ZoomThroughText>
        <NumberSlam value={100} />
        <WordPulseGrid words={[{ id: 'html', label: 'HTML5' }]} />
        <NeonGlowButton type="button">CTA</NeonGlowButton>
        <ShineSweepButton type="button">Shine</ShineSweepButton>
        <SlideToConfirm label="確認" onConfirm={vi.fn()} />
        <LiquidRadioGroup name="mode" value="a" options={[{ value: 'a', label: 'A' }]} onChange={vi.fn()} />
        <FocusDimGrid><div>Card</div></FocusDimGrid>
        <CardInfoSlideUp title="T" summary="S" detail="D" />
        <ZigzagCascade items={[{ id: '1', title: 'T1', subtitle: 'S1' }]} />
        <FoldingCard title="Hint" preview="Preview" content={<span>Body</span>} />
        <PunchZoomCard><span>ZoomCard</span></PunchZoomCard>
        <HorizontalScrollStrip><div>Item</div></HorizontalScrollStrip>
        <ScratchRevealCard revealText="解析" />
        <PickerWheel items={[{ id: '30', label: '30m' }]} selectedId="30" onSelect={vi.fn()} />
        <SignaturePad />
        <HoldToRecordVoiceNote />
        <DrawYourSvgPad />
        <FloatingLabelInput id="fl-1" label="備註" defaultValue="" />
        <PasswordStrengthMeter password="Abcd1234!" />
        <TagInput tags={['17300']} onChange={vi.fn()} />
        <FileDropUpload onValidFile={vi.fn()} />
        <ConfettiBurst active label="達標" />
        <LongPressQuickMenu actions={[{ label: 'Open', onClick: vi.fn() }]}><span>Item</span></LongPressQuickMenu>
        <SpeedDialFab actions={[{ label: 'Guide', onClick: vi.fn() }]} />
        <ExpandingSearch onSearchNavigate={vi.fn()} />
      </div>
    );

    const expectedTestIds = [
      'ctk-particle-network',
      'ctk-bar-chart-grow',
      'ctk-circular-progress',
      'ctk-scramble-decode',
      'ctk-split-text-hover',
      'ctk-zoom-through-text',
      'ctk-number-slam',
      'ctk-word-pulse-grid',
      'ctk-neon-glow-btn',
      'ctk-shine-sweep-btn',
      'ctk-slide-confirm',
      'ctk-liquid-radio',
      'ctk-focus-dim-grid',
      'ctk-card-slide-up',
      'ctk-zigzag-cascade',
      'ctk-folding-card',
      'ctk-punch-zoom',
      'ctk-horizontal-scroll',
      'ctk-scratch-reveal',
      'ctk-picker-wheel',
      'ctk-signature-writing',
      'ctk-hold-to-record',
      'ctk-draw-your-svg',
      'ctk-floating-label',
      'ctk-password-strength',
      'ctk-tag-input',
      'ctk-file-drop-upload',
      'ctk-confetti-burst',
      'ctk-long-press-menu',
      'ctk-speed-dial-fab',
      'ctk-expanding-search',
    ];
    for (const tid of expectedTestIds) {
      expect(extHtml).toContain(`data-testid="${tid}"`);
    }

    const scrollHtml = renderToStaticMarkup(
      <div>
        <OutlineTextReveal />
        <ScrollTextReveal>
          <h2>Reveal Heading</h2>
        </ScrollTextReveal>
        <TiltSpotlightCard>
          <span>Tilt Card</span>
        </TiltSpotlightCard>
        <ScrollReadingProgressBar />
      </div>
    );
    expect(scrollHtml).toContain('data-testid="ctk-outline-text"');
    expect(scrollHtml).toContain('data-testid="ctk-scroll-reveal"');
    expect(scrollHtml).toContain('data-testid="ctk-tilt-card"');

    const spatialHtml = renderToStaticMarkup(
      <div>
        <SplitRiseHeading as="h1" lines={['學習開新頁，', '程式玩出新境界']} />
        <BlurInHeadline>
          <span>焦點文字</span>
        </BlurInHeadline>
        <HolographicCard accent="gold">
          <span>全息卡片</span>
        </HolographicCard>
        <MagneticButton type="button" className="btn btn-primary">
          磁吸按鈕
        </MagneticButton>
        <WaveDivider topColor="#F5F2EA" bottomColor="#FAF8F2" height={72} />
        <FloatingShapesBg density="normal" />
        <StickyStackingShowcase
          items={[
            {
              id: 'sys-1',
              badge: 'SYSTEM 01',
              title: '17300 學科 1,124 題',
              subtitle: '官方題庫解析',
              bullets: ['605 專業學科', '519 共同科目'],
              actionLabel: '前往',
              onAction: vi.fn(),
            },
          ]}
        />
        <ExpandingFeaturePanels
          items={[
            {
              id: 't1',
              code: '104301',
              title: '校園社團介紹網',
              summary: '版面置中與 iframe 連結切換',
              tags: ['1024×768', 'iframe'],
              onOpen: vi.fn(),
            },
          ]}
        />
        <DirectionalTabs
          items={[
            { id: 'tab-a', label: '總覽', badge: '2' },
            { id: 'tab-b', label: '分析' },
          ]}
          activeId="tab-a"
          onChange={vi.fn()}
        />
        <LineChartDraw
          title="模考趨勢"
          points={[
            { label: '12/01', value: 65 },
            { label: '12/08', value: 78 },
          ]}
        />
      </div>
    );
    expect(spatialHtml).toContain('data-testid="ctk-split-rise-heading"');
    expect(spatialHtml).toContain('data-testid="ctk-blur-in-headline"');
    expect(spatialHtml).toContain('data-testid="ctk-holographic-card"');
    expect(spatialHtml).toContain('data-testid="ctk-magnetic-btn"');
    expect(spatialHtml).toContain('data-testid="ctk-wave-divider"');
    expect(spatialHtml).toContain('data-testid="ctk-floating-shapes-bg"');
    expect(spatialHtml).toContain('data-testid="ctk-sticky-stack-showcase"');
    expect(spatialHtml).toContain('data-testid="ctk-expanding-feature-panels"');
    expect(spatialHtml).toContain('data-testid="ctk-directional-tabs"');
    expect(spatialHtml).toContain('data-testid="ctk-line-chart-draw"');

    const guideHtml = renderToStaticMarkup(
      <AuthProvider>
        <NavigationProvider>
          <UserGuidePage />
        </NavigationProvider>
      </AuthProvider>
    );
    expect(guideHtml).toContain('data-testid="guide-hero-editorial"');
    expect(guideHtml).toContain('data-guide-mask-line');
    expect(guideHtml).toContain('data-guide-desc');
    expect(guideHtml).toContain('data-guide-cta');
    expect(guideHtml).toContain('使用指南');
    expect(guideHtml).toContain('瀏覽證照學習中心');
    expect(guideHtml).toContain('直接看五大術科題組教學');

    const finalCtaHtml = renderToStaticMarkup(
      <AuthProvider>
        <NavigationProvider>
          <FinalCTA />
        </NavigationProvider>
      </AuthProvider>
    );
    expect(finalCtaHtml).toContain('LEARN BEYOND LIMITS // 學無止境');
    expect(finalCtaHtml).toContain('data-testid="final-cta-stack"');
    expect(finalCtaHtml).toContain('data-testid="final-cta-actions"');
    expect(finalCtaHtml).toContain('立即免費開始學習');
    expect(finalCtaHtml).toContain('閱讀平台使用指南');
  });
});
