import React from 'react';
import fs from 'node:fs';
import path from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect, vi } from 'vitest';
import { AuthModal, applyOtpBoxInput } from '../src/components/AuthModal';
import { AuthProvider } from '../src/context/AuthContext';
import {
  HomeUsageStatsSection,
  CardFileTestimonialsSection,
  AnimatedCheckbox,
  ToggleSwitch,
  HoldToConfirmButton,
  SuccessCheckmark,
  CommandPalette,
} from '../src/components/motion';
import { Navbar } from '../src/components/Navbar';
import { NavigationProvider } from '../src/context/NavigationContext';
import {
  isTrustedSandboxMessageEvent,
  resolveTrustedSandboxNavigationHref,
} from '../src/pages/student/practical/PracticalSandboxPage';
import type { VirtualFile } from '../src/utils/practicalSandboxEngine';
import { TopLoadingBar } from '../src/components/common/TopLoadingBar';
import type { PublicUsageStats } from '../src/services/api';

if (typeof window === 'undefined') {
  (globalThis as any).window = {
    location: { hash: '' },
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    scrollTo: vi.fn(),
    document: { body: { style: {} } },
    matchMedia: vi.fn().mockImplementation(() => ({
      matches: false,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  };
}

describe('CODE TO KNOW Motion System, 6-Box OTP & Real Home Usage Stats Suite', () => {
  it('handles 6-box OTP digit entry, multi-digit paste, and clearing accurately', () => {
    const step1 = applyOtpBoxInput(['', '', '', '', '', ''], 0, '4');
    expect(step1.nextOtp).toBe('4');
    expect(step1.nextFocusIndex).toBe(1);

    const pasted = applyOtpBoxInput(['', '', '', '', '', ''], 2, '193-842');
    expect(pasted.nextSlots).toEqual(['1', '9', '3', '8', '4', '2']);
    expect(pasted.nextOtp).toBe('193842');
    expect(pasted.nextFocusIndex).toBe(5);

    const cleared = applyOtpBoxInput(['1', '9', '3', '8', '4', '2'], 3, '');
    expect(cleared.nextSlots).toEqual(['1', '9', '3', '', '4', '2']);
    expect(cleared.nextFocusIndex).toBe(3);
  });

  it('renders 6 segmented OTP boxes in AuthModal Step 3 and strength meter in Step 2', () => {
    const step2Html = renderToStaticMarkup(
      <AuthProvider>
        <AuthModal isOpen={true} mode="register" initialRegisterStep={2} onClose={vi.fn()} />
      </AuthProvider>
    );
    expect(step2Html).toContain('密碼安全強度');
    expect(step2Html).toContain('ctk-pw-meter-fill');

    const step3Html = renderToStaticMarkup(
      <AuthProvider>
        <AuthModal isOpen={true} mode="register" initialRegisterStep={3} onClose={vi.fn()} />
      </AuthProvider>
    );
    expect(step3Html).toContain('ctk-otp-group');
    expect(step3Html).toContain('id="auth-register-otp"');
    expect(step3Html).toContain('id="auth-register-otp-6"');
    expect(step3Html).toContain('信箱 6 位數驗證碼輸入框');
  });

  it('renders real PostgreSQL HomeUsageStatsSection metrics, Segmented Control, BarChart, and Circular Ring', () => {
    const sampleStats: PublicUsageStats = {
      range: 'day',
      onlineUsersCount: 7,
      onlineMembersCount: 5,
      uniqueVisitorsCount: 168,
      totalVisitsCount: 245,
      registeredMembersCount: 54,
      totalSuccessfulLoginsCount: 118,
      uniqueLearningUsersCount: 39,
      totalLearningActionsCount: 312,
      learningBreakdown: {
        theoryUnits: 120,
        mockExams: 80,
        practicalTasks: 44,
        aiSessions: 36,
        resourceViews: 32,
      },
      timeline: [
        { key: '2026-12-08', label: '12/08', visits: 18, logins: 9, learning: 30, newMembers: 2 },
        { key: '2026-12-09', label: '12/09', visits: 24, logins: 15, learning: 42, newMembers: 4 },
        { key: '2026-12-10', label: '12/10', visits: 30, logins: 16, learning: 51, newMembers: 6 },
        { key: '2026-12-11', label: '12/11', visits: 29, logins: 19, learning: 45, newMembers: 5 },
        { key: '2026-12-12', label: '12/12', visits: 40, logins: 22, learning: 60, newMembers: 9 },
        { key: '2026-12-13', label: '12/13', visits: 52, logins: 21, learning: 48, newMembers: 12 },
        { key: '2026-12-14', label: '12/14', visits: 52, logins: 16, learning: 36, newMembers: 16 },
      ],
      windowMinutes: 5,
      visitDedupeMinutes: 30,
      updatedAt: '2026-12-14T12:00:00.000Z',
    };

    const html = renderToStaticMarkup(<HomeUsageStatsSection initialStats={sampleStats} />);
    expect(html).toContain('目前在線人數');
    expect(html).toContain('累計不重複訪客數');
    expect(html).toContain('累計訪問次數');
    expect(html).toContain('累計註冊會員數');
    expect(html).toContain('實際使用學習人數');
    expect(html).toContain('累計成功登入次數');
    expect(html).toContain('累計學習使用次數');
    expect(html).toContain('data-testid="online-pulse-dot"');
    expect(html).toContain('ctk-segmented-control');
    expect(html).toContain('ctk-bar-chart-bar');
    expect(html).toContain('ctk-circle-progress-ring');
    expect(html).toContain('ctk-donut-segment');
    expect(html).toContain('168');
    expect(html).toContain('312');
    expect(html).toContain('12/14');
  });

  it('renders CardFileTestimonialsSection as wooden drawer with staggered tabs, pause control, and zero fake stars', () => {
    const html = renderToStaticMarkup(<CardFileTestimonialsSection />);
    expect(html).toContain('CARD FILE 模組檔案夾');
    expect(html).toContain('學科單題練習與結構化解析');
    expect(html).toContain('ctk-cardfile-deck');
    expect(html).toContain('ctk-cardfile-drawer-shell');
    expect(html).toContain('ctk-cardfile-nameplate');
    expect(html).toContain('ctk-cardfile-tab-ear');
    expect(html).toContain('data-testid="cardfile-autoplay-toggle"');
    expect(html).toContain('非虛構展示');
    expect(html).not.toContain('★★★★★');
  });

  it('renders InteractiveControls (AnimatedCheckbox, ToggleSwitch, HoldToConfirmButton, SuccessCheckmark) and role-safe CommandPalette', () => {
    const controlsHtml = renderToStaticMarkup(
      <>
        <AnimatedCheckbox id="chk-a" checked={true} onChange={vi.fn()} ariaLabel="測試勾選" />
        <ToggleSwitch checked={true} onChange={vi.fn()} label="只看未完成" testId="sw-1" />
        <HoldToConfirmButton label="長按清除" onConfirm={vi.fn()} testId="hold-1" />
        <SuccessCheckmark size={20} label="完成" />
      </>
    );
    expect(controlsHtml).toContain('ctk-checkbox-wrap is-checked');
    expect(controlsHtml).toContain('role="switch"');
    expect(controlsHtml).toContain('aria-checked="true"');
    expect(controlsHtml).toContain('ctk-hold-btn');
    expect(controlsHtml).toContain('ctk-success-mark');

    const guestPaletteHtml = renderToStaticMarkup(
      <CommandPalette isOpen={true} onClose={vi.fn()} onNavigateHash={vi.fn()} userRoles={[]} />
    );
    expect(guestPaletteHtml).toContain('command-palette-dialog');
    expect(guestPaletteHtml).toContain('網頁設計丙級學科題庫');
    expect(guestPaletteHtml).not.toContain('中央管理與系統維運後台');
    expect(guestPaletteHtml).not.toContain('教師教學與班級管理中心');

    const adminPaletteHtml = renderToStaticMarkup(
      <CommandPalette isOpen={true} onClose={vi.fn()} onNavigateHash={vi.fn()} userRoles={['PLATFORM_ADMIN']} />
    );
    expect(adminPaletteHtml).toContain('中央管理與系統維運後台');
    expect(adminPaletteHtml).toContain('教師教學與班級管理中心');

    const navHtml = renderToStaticMarkup(
      <AuthProvider>
        <NavigationProvider>
          <Navbar />
        </NavigationProvider>
      </AuthProvider>
    );
    expect(navHtml).toContain('navbar-command-trigger');
    expect(navHtml).toContain('ctk-dropdown-caret');
  });

  it('renders TopLoadingBar and declares all new animations under prefers-reduced-motion', () => {
    const barHtml = renderToStaticMarkup(<TopLoadingBar routeKey="home" />);
    expect(barHtml).toContain('ctk-top-loading-bar');

    const motionCss = fs.readFileSync(
      path.resolve(__dirname, '../src/styles/motion.css'),
      'utf-8'
    );
    const reducedSection = motionCss.slice(motionCss.indexOf('@media (prefers-reduced-motion: reduce)'));
    expect(reducedSection).toContain('.ctk-otp-box');
    expect(reducedSection).toContain('.ctk-bar-chart-bar');
    expect(reducedSection).toContain('.ctk-circle-progress-ring');
    expect(reducedSection).toContain('.ctk-top-loading-bar');
    expect(reducedSection).toContain('.ctk-cardfile-card');
    expect(reducedSection).toContain('.ctk-command-panel');
    expect(reducedSection).toContain('.ctk-switch-thumb');
    expect(reducedSection).toContain('.ctk-checkbox-path');
    expect(reducedSection).toContain('.ctk-dropdown-panel');
    expect(motionCss).not.toMatch(/\.btn[^{]*\{[^}]*transition:\s*all/);
  });

  it('enforces postMessage origin and exact iframe.contentWindow source checks in PracticalSandboxPage', () => {
    const sandboxCode = fs.readFileSync(
      path.resolve(__dirname, '../src/pages/student/practical/PracticalSandboxPage.tsx'),
      'utf-8'
    );
    expect(sandboxCode).toContain("event.origin !== 'null' && event.origin !== currentOrigin");
    expect(sandboxCode).toContain('!event.source');
    expect(sandboxCode).toContain('previewIframeRef.current?.contentWindow');
    expect(sandboxCode).toContain('zoomIframeRef.current?.contentWindow');

    const previewWin = { name: 'preview' } as unknown as Window;
    const attackerWin = { name: 'attacker' } as unknown as Window;

    expect(
      isTrustedSandboxMessageEvent({ origin: 'null', source: previewWin }, [previewWin], 'http://localhost:3000')
    ).toBe(true);
    expect(
      isTrustedSandboxMessageEvent({ origin: 'null', source: attackerWin }, [previewWin], 'http://localhost:3000')
    ).toBe(false);
    expect(
      isTrustedSandboxMessageEvent({ origin: 'https://evil.example', source: previewWin }, [previewWin], 'http://localhost:3000')
    ).toBe(false);
    expect(
      isTrustedSandboxMessageEvent({ origin: 'null', source: previewWin }, [], 'http://localhost:3000')
    ).toBe(false);

    const mockFiles: Record<string, VirtualFile> = {
      'index.html': { name: 'index.html', path: 'index.html', type: 'html', encoding: 'utf8', content: '<h1>Home</h1>' },
      'results/main.htm': { name: 'main.htm', path: 'results/main.htm', type: 'html', encoding: 'utf8', content: '<h1>Main</h1>' },
      'styles/app.css': { name: 'app.css', path: 'styles/app.css', type: 'css', encoding: 'utf8', content: '' },
    };

    expect(
      resolveTrustedSandboxNavigationHref({ type: 'C2K_SANDBOX_NAVIGATION', href: './results/main.htm?v=1#top' }, mockFiles)
    ).toBe('results/main.htm');
    expect(
      resolveTrustedSandboxNavigationHref({ type: 'C2K_SANDBOX_NAVIGATION', href: 'javascript:alert(1)' }, mockFiles)
    ).toBeNull();
    expect(
      resolveTrustedSandboxNavigationHref({ type: 'C2K_SANDBOX_NAVIGATION', href: '../index.html' }, mockFiles)
    ).toBeNull();
    expect(
      resolveTrustedSandboxNavigationHref({ type: 'C2K_SANDBOX_NAVIGATION', href: 'styles/app.css' }, mockFiles)
    ).toBeNull();
    expect(
      resolveTrustedSandboxNavigationHref({ type: 'OTHER', href: 'index.html' }, mockFiles)
    ).toBeNull();
  });

  it('enforces accessible contrast, semantic buttons, and focus-visible rules across Admin & Home refinements', () => {
    const adminOverviewSrc = fs.readFileSync(
      path.resolve(__dirname, '../src/components/admin/AdminOverviewPanel.tsx'),
      'utf-8'
    );
    const adminLayoutSrc = fs.readFileSync(
      path.resolve(__dirname, '../src/components/admin/AdminLayout.tsx'),
      'utf-8'
    );
    const motionCss = fs.readFileSync(
      path.resolve(__dirname, '../src/styles/motion.css'),
      'utf-8'
    );
    const statsSrc = fs.readFileSync(
      path.resolve(__dirname, '../src/components/motion/HomeUsageStatsSection.tsx'),
      'utf-8'
    );

    expect(adminOverviewSrc).not.toContain('<div className="card" style={{ padding: \'14px 16px\', backgroundColor: \'#FFFFFF\', display: \'flex\', alignItems: \'center\', gap: \'10px\' }} onClick=');
    expect(adminOverviewSrc).toContain('className="card interactive-card"');
    expect(adminLayoutSrc).toContain('aria-label="關閉管理後台選單"');
    expect(motionCss).toContain('.ctk-otp-box:focus-visible');
    expect(statsSrc).not.toContain("color: '#8FA9B8'");
  });
});
