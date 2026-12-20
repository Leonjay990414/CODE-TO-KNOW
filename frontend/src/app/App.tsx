import React, { useState, useEffect, Suspense } from 'react';
import { AuthProvider, useAuth } from '../context/AuthContext';
import { NavigationProvider, useNavigation } from '../context/NavigationContext';
import { SharedLayoutProvider } from '../context/SharedLayoutContext';
import { ToastProvider } from '../components/common/ToastProvider';
import { Navbar } from '../components/Navbar';
import { HomePage } from '../pages/public/HomePage';
import { AuthModal } from '../components/AuthModal';
import { ProfileSettingsModal } from '../components/ProfileSettingsModal';
import { TeacherApplyModal } from '../components/TeacherApplyModal';
import { MustChangePasswordModal } from '../components/MustChangePasswordModal';
import { GoogleProfileCompletionModal } from '../components/GoogleProfileCompletionModal';
import { dispatchProfileUpdatedEvent } from '../utils/userDisplay';
import { ProtectedRoute, INTENDED_ROUTE_STORAGE_KEY } from '../components/ProtectedRoute';
import { useRouteSeo } from '../utils/useRouteSeo';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { AiAssistantDrawer } from '../components/AiAssistantDrawer';
import {
  CurtainTransitionOverlay,
  CommandPalette,
  CookieBanner,
  installGlobalRipple,
} from '../components/motion';
import { TopLoadingBar } from '../components/common/TopLoadingBar';
import { BackToTopControl } from '../components/common/BackToTopControl';
import { lazyWithRetry } from '../utils/lazyWithRetry';
import { authApi, publicStatsApi, systemApi, isDemoMode, isProductionApiMissing } from '../services/api';
import { VersionUpdateToast } from '../components/common/VersionUpdateToast';

// ============================================================================
// Dynamic Route Code-Splitting with Resilient Single-Retry Chunk Loading
// (CTK-QUAL-002: Only HomePage remains statically bundled into entry bundle)
// ============================================================================
const CertificationsPage = lazyWithRetry(
  () => import('../pages/public/CertificationsPage').then((m) => ({ default: m.CertificationsPage })),
  'CertificationsPage'
);
const CertificationDetailPage = lazyWithRetry(
  () => import('../pages/public/CertificationDetailPage').then((m) => ({ default: m.CertificationDetailPage })),
  'CertificationDetailPage'
);
const WebDesignCDemoPage = lazyWithRetry(
  () => import('../pages/public/WebDesignCDemoPage').then((m) => ({ default: m.WebDesignCDemoPage })),
  'WebDesignCDemoPage'
);
const TheoryPracticePage = lazyWithRetry(
  () => import('../pages/public/TheoryPracticePage').then((m) => ({ default: m.TheoryPracticePage })),
  'TheoryPracticePage'
);
const MockExamPage = lazyWithRetry(
  () => import('../pages/public/MockExamPage').then((m) => ({ default: m.MockExamPage })),
  'MockExamPage'
);
const PracticalLearningPage = lazyWithRetry(
  () => import('../pages/public/PracticalLearningPage').then((m) => ({ default: m.PracticalLearningPage })),
  'PracticalLearningPage'
);
const CodeEditorPage = lazyWithRetry(
  () => import('../pages/public/CodeEditorPage').then((m) => ({ default: m.CodeEditorPage })),
  'CodeEditorPage'
);
const AICoachPage = lazyWithRetry(
  () => import('../pages/public/AICoachPage').then((m) => ({ default: m.AICoachPage })),
  'AICoachPage'
);
const LearningProgressPage = lazyWithRetry(
  () => import('../pages/public/LearningProgressPage').then((m) => ({ default: m.LearningProgressPage })),
  'LearningProgressPage'
);
const StudentDashboardPage = lazyWithRetry(
  () => import('../pages/public/StudentDashboardPage').then((m) => ({ default: m.StudentDashboardPage })),
  'StudentDashboardPage'
);
const TeacherDashboardPage = lazyWithRetry(
  () => import('../pages/public/TeacherDashboardPage').then((m) => ({ default: m.TeacherDashboardPage })),
  'TeacherDashboardPage'
);
const AdminDashboardPage = lazyWithRetry(
  () => import('../pages/public/AdminDashboardPage').then((m) => ({ default: m.AdminDashboardPage })),
  'AdminDashboardPage'
);
const QuestionBankImportSystemPage = lazyWithRetry(
  () => import('../pages/public/QuestionBankImportSystemPage').then((m) => ({ default: m.QuestionBankImportSystemPage })),
  'QuestionBankImportSystemPage'
);
const StudentPracticalHubPage = lazyWithRetry(
  () => import('../pages/student/practical/StudentPracticalHubPage').then((m) => ({ default: m.StudentPracticalHubPage })),
  'StudentPracticalHubPage'
);
const ResourceCenterHubPage = lazyWithRetry(
  () => import('../pages/public/ResourceCenterHubPage').then((m) => ({ default: m.ResourceCenterHubPage })),
  'ResourceCenterHubPage'
);
const TheoryResourcesCenterPage = lazyWithRetry(
  () => import('../pages/public/TheoryResourcesCenterPage').then((m) => ({ default: m.TheoryResourcesCenterPage })),
  'TheoryResourcesCenterPage'
);
const PracticalResourcesCenterPage = lazyWithRetry(
  () => import('../pages/public/PracticalResourcesCenterPage').then((m) => ({ default: m.PracticalResourcesCenterPage })),
  'PracticalResourcesCenterPage'
);
const PracticalChecklistPage = lazyWithRetry(
  () => import('../pages/public/PracticalChecklistPage').then((m) => ({ default: m.PracticalChecklistPage })),
  'PracticalChecklistPage'
);
const PdfReaderHubPage = lazyWithRetry(
  () => import('../pages/public/PdfReaderHubPage').then((m) => ({ default: m.PdfReaderHubPage })),
  'PdfReaderHubPage'
);
const UserGuidePage = lazyWithRetry(
  () => import('../pages/public/UserGuidePage').then((m) => ({ default: m.UserGuidePage })),
  'UserGuidePage'
);
const LegalNoticePage = lazyWithRetry(
  () => import('../pages/public/LegalNoticePage').then((m) => ({ default: m.LegalNoticePage })),
  'LegalNoticePage'
);
const GameCenterPage = lazyWithRetry(
  () => import('../pages/public/GameCenterPage').then((m) => ({ default: m.GameCenterPage })),
  'GameCenterPage'
);

// 5 Interactive Education Games
const CodePuzzlePage = lazyWithRetry(
  () => import('../pages/public/CodePuzzlePage').then((m) => ({ default: m.CodePuzzlePage })),
  'CodePuzzlePage'
);
const CSSDesignerPage = lazyWithRetry(
  () => import('../pages/public/CSSDesignerPage').then((m) => ({ default: m.CSSDesignerPage })),
  'CSSDesignerPage'
);
const BugHunterPage = lazyWithRetry(
  () => import('../pages/public/BugHunterPage').then((m) => ({ default: m.BugHunterPage })),
  'BugHunterPage'
);
const QuizRushPage = lazyWithRetry(
  () => import('../pages/public/QuizRushPage').then((m) => ({ default: m.QuizRushPage })),
  'QuizRushPage'
);
const WebBuilderPage = lazyWithRetry(
  () => import('../pages/public/WebBuilderPage').then((m) => ({ default: m.WebBuilderPage })),
  'WebBuilderPage'
);
const HtmlMaterialViewerPage = lazyWithRetry(
  () => import('../pages/public/HtmlMaterialViewerPage').then((m) => ({ default: m.HtmlMaterialViewerPage })),
  'HtmlMaterialViewerPage'
);

export const GameLoadingFallback: React.FC = () => (
  <div
    role="status"
    aria-live="polite"
    aria-label="頁面與學習模組載入中"
    className="c2k-loading-screen"
    style={{
      minHeight: '70vh',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      padding: 'var(--space-8, 32px) var(--space-4, 16px)',
      boxSizing: 'border-box',
      textAlign: 'center',
      backgroundColor: 'transparent',
    }}
  >
    {/* Ambient Glow & Card Container (Cream & Oat Warm Surface) */}
    <div
      className="c2k-loading-card"
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        maxWidth: '380px',
        width: '100%',
        padding: '36px 28px',
        borderRadius: 'var(--radius-xl, 16px)',
        backgroundColor: 'var(--color-brand-cream, #FAF8F2)',
        border: '1px solid var(--color-brand-ice-slate, #D9E2EA)',
        boxShadow: '0 10px 30px -5px rgba(38, 52, 61, 0.06), 0 0 0 1px rgba(235, 229, 216, 0.6)',
        boxSizing: 'border-box',
      }}
    >
      {/* Academic Status Badge (Sage Green: #5A7D6C & #EBF2EE) */}
      <div
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '6px',
          padding: '3px 10px',
          borderRadius: '12px',
          backgroundColor: 'var(--color-brand-sage-light, #EBF2EE)',
          color: 'var(--color-brand-sage, #5A7D6C)',
          fontSize: '11px',
          fontWeight: 600,
          marginBottom: '14px',
          border: '1px solid rgba(90, 125, 108, 0.2)',
        }}
      >
        <span
          style={{
            width: '6px',
            height: '6px',
            borderRadius: '50%',
            backgroundColor: 'var(--color-brand-sage, #5A7D6C)',
          }}
        />
        智慧學習環境連線中
      </div>

      {/* Brand Logo with Warm Ivory & Oat Ambient Box */}
      <div
        className="c2k-loading-logo-box"
        style={{
          width: '56px',
          height: '56px',
          borderRadius: '16px',
          backgroundColor: 'var(--color-brand-ivory, #F5F2EA)',
          border: '1px solid var(--color-brand-oat, #EBE5D8)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          marginBottom: '16px',
          boxShadow: '0 4px 14px rgba(189, 167, 126, 0.15)',
        }}
      >
        <div style={{ width: '36px', height: '36px' }}>
          <svg viewBox="0 0 256 256" width="100%" height="100%" role="img" aria-label="碼上學 Logo">
            <path fill="#526B7B" d="M 140 48 C 84 48 40 84 40 128 C 40 172 84 208 140 208 C 149 208 156 201 156 192 C 156 183 149 176 140 176 C 102 176 70 154 70 128 C 70 102 102 80 140 80 C 149 80 156 73 156 64 C 156 55 149 48 140 48 Z"/>
            <path fill="#8FA9B8" d="M 130 126 C 135 121 143 121 148 126 L 194 172 C 200 178 200 186 194 192 C 188 198 180 198 174 192 L 130 148 C 124 142 124 132 130 126 Z"/>
            <path fill="#BDA77E" d="M 126 114 L 176 64 C 181 59 189 59 194 64 C 199 69 199 77 194 82 L 144 132 C 139 137 131 137 126 132 C 121 127 121 119 126 114 Z"/>
            <path fill="#BDA77E" d="M 200 38 C 200 48 194 54 184 56 C 194 58 200 64 200 74 C 200 64 206 58 216 56 C 206 54 200 48 200 38 Z"/>
          </svg>
        </div>
      </div>

      {/* Brand Title Lockup */}
      <div style={{ marginBottom: '22px' }}>
        <div style={{ fontSize: '18px', fontWeight: 700, color: 'var(--color-brand-charcoal, #26343D)', letterSpacing: '0.02em', lineHeight: 1.2 }}>
          碼上學
        </div>
        <div style={{ fontSize: '10px', fontWeight: 600, letterSpacing: '2.5px', color: 'var(--color-brand-deep-slate, #526B7B)', marginTop: '3px' }}>
          CODE TO KNOW
        </div>
      </div>

      {/* Dynamic Brand Dual-Ring Loading Spinner */}
      <div style={{ position: 'relative', width: '48px', height: '48px', marginBottom: '18px' }}>
        {/* Outer Ring Background Track */}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            borderRadius: '50%',
            border: '3px solid rgba(217, 226, 234, 0.45)',
          }}
        />
        {/* Spinning Foreground Ring */}
        <div
          className="c2k-spinner-head"
          style={{
            position: 'absolute',
            inset: 0,
            borderRadius: '50%',
            border: '3px solid transparent',
            borderTopColor: 'var(--color-brand-gold, #BDA77E)',
            borderRightColor: 'var(--color-brand-slate, #8FA9B8)',
          }}
        />
        {/* Center Pulsing Ambient Dot */}
        <div
          className="c2k-spinner-center"
          style={{
            position: 'absolute',
            top: '50%',
            left: '50%',
            width: '8px',
            height: '8px',
            marginTop: '-4px',
            marginLeft: '-4px',
            borderRadius: '50%',
            backgroundColor: 'var(--color-brand-gold, #BDA77E)',
          }}
        />
      </div>

      {/* Subtle Shimmer Hairline Progress */}
      <div
        style={{
          width: '140px',
          height: '2px',
          backgroundColor: 'rgba(143, 169, 184, 0.2)',
          borderRadius: '2px',
          overflow: 'hidden',
          marginBottom: '16px',
          position: 'relative',
        }}
      >
        <div
          className="c2k-shimmer-bar"
          style={{
            position: 'absolute',
            top: 0,
            bottom: 0,
            width: '60px',
            background: 'linear-gradient(90deg, transparent, var(--color-brand-gold, #BDA77E), transparent)',
          }}
        />
      </div>

      {/* Informative Status Message (High Contrast Deep Neutrals for WCAG AA) */}
      <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--color-brand-charcoal, #26343D)', marginBottom: '6px' }}>
        模組載入中，正在準備智慧學習環境...
      </div>
      <div style={{ fontSize: '11px', fontWeight: 500, color: 'var(--color-brand-deep-slate, #526B7B)', letterSpacing: '0.04em' }}>
        碼上學，學無止境。｜Learn Beyond Limits.
      </div>
    </div>

    {/* Dedicated Scoped CSS Animations */}
    <style>{`
      @keyframes c2k-spin {
        from { transform: rotate(0deg); }
        to { transform: rotate(360deg); }
      }
      @keyframes c2k-fade-in {
        from { opacity: 0; transform: translateY(8px); }
        to { opacity: 1; transform: translateY(0); }
      }
      @keyframes c2k-shimmer {
        0% { transform: translateX(-60px); }
        100% { transform: translateX(140px); }
      }
      @keyframes c2k-center-pulse {
        0%, 100% { transform: scale(0.85); opacity: 0.6; }
        50% { transform: scale(1.15); opacity: 1; }
      }
      .c2k-loading-screen {
        animation: c2k-fade-in 0.3s cubic-bezier(0.16, 1, 0.3, 1) forwards;
      }
      .c2k-spinner-head {
        animation: c2k-spin 0.9s cubic-bezier(0.4, 0, 0.2, 1) infinite;
      }
      .c2k-spinner-center {
        animation: c2k-center-pulse 1.8s ease-in-out infinite;
      }
      .c2k-shimmer-bar {
        animation: c2k-shimmer 1.5s ease-in-out infinite;
      }

      /* Accessibility: Honor reduced motion preference */
      @media (prefers-reduced-motion: reduce) {
        .c2k-loading-screen,
        .c2k-spinner-head,
        .c2k-spinner-center,
        .c2k-shimmer-bar {
          animation: none !important;
          transform: none !important;
        }
        .c2k-spinner-head {
          border-color: var(--color-brand-gold, #BDA77E) !important;
        }
        .c2k-shimmer-bar {
          display: none !important;
        }
      }

      /* Mobile responsiveness below 380px */
      @media (max-width: 380px) {
        .c2k-loading-card {
          padding: 24px 16px !important;
        }
      }
    `}</style>
  </div>
);

export const PageLoadingFallback = GameLoadingFallback;

export const AppContent: React.FC = () => {
  const { route, navigate } = useNavigation();
  const {
    user,
    authModalOpen,
    authModalMode,
    profileModalOpen,
    openAuth,
    closeAuth,
    closeProfileSettings,
    refreshUser,
    setUser,
  } = useAuth();
  const [maintenanceState, setMaintenanceState] = useState<{ enabled: boolean; message: string }>({
    enabled: false,
    message: '',
  });
  const [teacherModalOpen, setTeacherModalOpen] = useState(false);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const lastStatusFetchedAtRef = React.useRef<number>(0);
  const visitSentRef = React.useRef<boolean>(false);
  const lastHeartbeatAtRef = React.useRef<number>(0);
  const visitorIdRef = React.useRef<string>('');

  const getVisitorId = React.useCallback((): string => {
    if (visitorIdRef.current) return visitorIdRef.current;
    try {
      const saved = window.localStorage.getItem('ctk_visitor_id');
      if (saved && saved.length >= 6) {
        visitorIdRef.current = saved;
        return saved;
      }
      const generated =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `ctk-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
      window.localStorage.setItem('ctk_visitor_id', generated);
      visitorIdRef.current = generated;
      return generated;
    } catch {
      const fallback = `ctk-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
      visitorIdRef.current = fallback;
      return fallback;
    }
  }, []);

  useEffect(() => {
    const cleanupRipple = installGlobalRipple();
    const onGlobalKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen((open) => !open);
      }
    };
    const onPaletteOpenEvent = () => setCommandPaletteOpen(true);

    window.addEventListener('keydown', onGlobalKey);
    window.addEventListener('ctk:open-command-palette', onPaletteOpenEvent);
    return () => {
      cleanupRipple();
      window.removeEventListener('keydown', onGlobalKey);
      window.removeEventListener('ctk:open-command-palette', onPaletteOpenEvent);
    };
  }, []);

  useEffect(() => {
    if (isDemoMode || isProductionApiMissing) return;
    const vid = getVisitorId();
    const currentPath = route.page ? `/${route.page}` : '/';

    if (!visitSentRef.current) {
      visitSentRef.current = true;
      lastHeartbeatAtRef.current = Date.now();
      void publicStatsApi.recordVisit(vid, currentPath).catch(() => {});
    }

    const sendHeartbeatIfVisible = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      const now = Date.now();
      if (now - lastHeartbeatAtRef.current < 75_000) return;
      lastHeartbeatAtRef.current = now;
      void publicStatsApi.sendHeartbeat(vid, currentPath).catch(() => {});
    };

    const intervalId = window.setInterval(sendHeartbeatIfVisible, 90_000);
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        sendHeartbeatIfVisible();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [getVisitorId, route.page]);

  useEffect(() => {
    if (isDemoMode || isProductionApiMissing) return;
    let active = true;
    const fetchStatus = (force = false) => {
      const now = Date.now();
      if (!force && now - lastStatusFetchedAtRef.current < 30_000) {
        return;
      }
      lastStatusFetchedAtRef.current = now;
      void systemApi
        .getStatus()
        .then((res) => {
          if (!active || !res.success || !res.data) return;
          setMaintenanceState({
            enabled: Boolean(res.data.maintenanceMode),
            message: res.data.message || '',
          });
        })
        .catch(() => {});
    };
    fetchStatus(false);
    const handleMaintenanceUpdated = () => fetchStatus(true);
    window.addEventListener('ctk:maintenance-updated', handleMaintenanceUpdated);
    return () => {
      active = false;
      window.removeEventListener('ctk:maintenance-updated', handleMaintenanceUpdated);
    };
  }, [route.page]);

  const isPrivilegedMaintBypass = Boolean(
    user?.roles?.some((r) => ['PLATFORM_ADMIN', 'ADMIN', 'SYSTEM_OPERATOR'].includes(r))
  );
  const isMaintenanceBlockedRoute =
    maintenanceState.enabled &&
    !isPrivilegedMaintBypass &&
    route.page !== 'home' &&
    route.page !== 'legal' &&
    route.page !== 'user-guide';
  const [initialResetToken, setInitialResetToken] = useState<string | undefined>(undefined);
  const [emailVerifyModal, setEmailVerifyModal] = useState<{
    open: boolean;
    title?: string;
    status: 'verifying' | 'success' | 'error';
    message: string;
  }>({ open: false, status: 'verifying', message: '' });

  // Handle /verify-email, /reset-password, and #auth-callback (Google OAuth 2.0 / OIDC)
  useEffect(() => {
    const mapGoogleOAuthError = (code?: string | null): string => {
      switch (code) {
        case 'OAUTH_ACCESS_DENIED':
          return '您已取消 Google 帳號授權登入。您隨時可重新點擊 Google 登入，或改用 Email 與密碼登入。';
        case 'GOOGLE_ACCOUNT_LINK_REQUIRED':
          return '此電子郵件已註冊為既有會員帳號。為確保帳號安全，系統不會自動合併帳號；請先使用原本的 Email 與密碼登入後，至「個人設定 → 密碼與登入安全」完成 Google 帳號連結。';
        case 'GOOGLE_EMAIL_NOT_VERIFIED':
          return '您的 Google 帳號信箱尚未通過 Google 官方驗證，為保護會員安全無法使用此帳號登入。';
        case 'GOOGLE_SUBJECT_ALREADY_LINKED':
          return '此 Google 帳號已連結至其他會員帳號，無法重複連結。';
        case 'GOOGLE_ALREADY_LINKED':
          return '您的會員帳號已連結 Google 帳號，無需重複連結。';
        case 'GOOGLE_OAUTH_NOT_CONFIGURED':
          return '此環境尚未完成 Google OAuth 設定，請改用 Email 與密碼登入或聯繫管理員。';
        case 'ACCOUNT_DISABLED':
          return '此帳號目前已停用或凍結，請聯繫管理員處理。';
        case 'OAUTH_STATE_EXPIRED':
        case 'OAUTH_STATE_MISMATCH':
        case 'OAUTH_STATE_REPLAYED':
          return 'Google 登入安全驗證狀態已逾期或失效，請重新點擊「使用 Google 帳號登入」。';
        case 'INVALID_OAUTH_STATE':
          return 'OAuth 驗證狀態 Cookie 遺失或已失效，請確認瀏覽器允許網站 Cookie 後重新點擊 Google 登入。';
        case 'OAUTH_STATE_EXPIRED':
          return 'Google 授權已逾時（超過 10 分鐘），請重新點擊 Google 登入。';
        case 'OAUTH_STATE_MISMATCH':
          return 'Google 登入安全狀態比對失敗，請關閉重複分頁後重新發起登入。';
        case 'OAUTH_TOKEN_EXCHANGE_FAILED':
          return '無法向 Google 換取驗證憑證，請稍後再試或改用 Email 與密碼登入。';
        case 'INVALID_OAUTH_CALLBACK':
          return 'Google 授權回呼缺少必要參數，請重新點擊 Google 登入。';
        case 'GOOGLE_OAUTH_NOT_CONFIGURED':
          return '平台目前尚未完成 Google OAuth 設定，請改用 Email 與密碼登入。';
        case 'DB_SCHEMA_MIGRATION_PENDING':
          return '系統資料庫尚未完成 Google 登入結構升級（Migration #23），請通知系統管理員完成升級後再試，目前可先使用 Email 與密碼登入。';
        case 'OAUTH_PROVIDER_ERROR':
          return 'Google 授權伺服器回傳錯誤，請稍後再試或改用 Email 與密碼登入。';
        case 'GOOGLE_OAUTH_FAILED':
          return 'Google 登入處理過程發生錯誤，請稍後再試或改用 Email 與密碼登入。';
        default:
          return code
            ? `Google 帳號驗證未完成（代碼：${code}），請重新嘗試或改用 Email 與密碼登入。`
            : 'Google 帳號驗證未完成，請重新嘗試或改用 Email 與密碼登入。';
      }
    };

    const parseAuthLinkAction = ():
      | { kind: 'verify-email' | 'reset-password'; token: string }
      | {
          kind: 'google-callback';
          status: string;
          code?: string;
          newUser?: boolean;
          returnTo?: string;
        }
      | null => {
      const path = window.location.pathname.replace(/\/+$/, '');
      const searchParams = new URLSearchParams(window.location.search);
      const hashRaw = window.location.hash.replace(/^#\/?/, '');
      const [hashPath, hashQuery = ''] = hashRaw.split('?');
      const hashParams = new URLSearchParams(hashQuery);

      if (path === '/auth-callback' || hashPath === 'auth-callback') {
        const googleStatus = (hashParams.get('google') || searchParams.get('google') || '').trim();
        if (googleStatus) {
          return {
            kind: 'google-callback',
            status: googleStatus,
            code: (hashParams.get('code') || searchParams.get('code') || '').trim() || undefined,
            newUser: (hashParams.get('newUser') || searchParams.get('newUser')) === '1',
            returnTo: (hashParams.get('returnTo') || searchParams.get('returnTo') || '').trim() || undefined,
          };
        }
      }
      if (path === '/verify-email' || hashPath === 'verify-email') {
        const token = (searchParams.get('token') || hashParams.get('token') || '').trim();
        if (token) return { kind: 'verify-email', token };
      }
      if (path === '/reset-password' || hashPath === 'reset-password') {
        const token = (searchParams.get('token') || hashParams.get('token') || '').trim();
        if (token) return { kind: 'reset-password', token };
      }
      return null;
    };

    const handleAuthLinkLanding = () => {
      const action = parseAuthLinkAction();
      if (!action) return;

      // Immediately strip callback/token parameters from URL bar & browser history
      try {
        window.history.replaceState(null, '', '/#hero');
      } catch {
        // ignore history errors
      }

      if (action.kind === 'google-callback') {
        if (action.status === 'success') {
          void refreshUser()
            .then((freshUser) => {
              if (freshUser) {
                setEmailVerifyModal({
                  open: true,
                  title: action.newUser ? 'Google 帳號註冊並登入成功' : 'Google 帳號登入成功',
                  status: 'success',
                  message: action.newUser
                    ? '歡迎加入 CODE TO KNOW｜碼上學！已為您自動建立學員帳號並完成信箱驗證。'
                    : '已透過 Google 安全驗證完成登入！',
                });
                try {
                  const intended = sessionStorage.getItem(INTENDED_ROUTE_STORAGE_KEY);
                  if (intended) {
                    sessionStorage.removeItem(INTENDED_ROUTE_STORAGE_KEY);
                    navigate(intended);
                  } else if (action.returnTo && action.returnTo.startsWith('#') && action.returnTo !== '#auth-callback') {
                    navigate(action.returnTo);
                  }
                } catch {
                  // ignore storage error
                }
              } else {
                setEmailVerifyModal({
                  open: true,
                  title: 'Google 登入狀態同步失敗',
                  status: 'error',
                  message: '已完成 Google 驗證，但尚未同步會員工作階段。請確認瀏覽器允許網站 Cookie 後重新嘗試登入。',
                });
              }
            })
            .catch(() => {
              setEmailVerifyModal({
                open: true,
                title: 'Google 登入狀態同步失敗',
                status: 'error',
                message: '已完成 Google 驗證，但連線至伺服器同步工作階段時發生異常，請稍後再試。',
              });
            });
          return;
        }

        if (action.status === 'linked') {
          void refreshUser({ silent: true });
          setEmailVerifyModal({
            open: true,
            title: 'Google 帳號連結成功',
            status: 'success',
            message: '已安全連結您的 Google 帳號！您現在可使用 Google 或原本的 Email 密碼登入。',
          });
          return;
        }

        setEmailVerifyModal({
          open: true,
          title: action.status === 'cancelled' ? '已取消 Google 登入' : 'Google 帳號驗證未完成',
          status: 'error',
          message: mapGoogleOAuthError(action.code || (action.status === 'cancelled' ? 'OAUTH_ACCESS_DENIED' : undefined)),
        });
        return;
      }

      if (action.kind === 'reset-password') {
        setInitialResetToken(action.token);
        openAuth('reset-password');
        return;
      }

      // verify-email flow
      setEmailVerifyModal({
        open: true,
        status: 'verifying',
        message: '正在驗證您的電子郵件地址，請稍候...',
      });

      authApi
        .verifyEmail(action.token)
        .then((res) => {
          if (res.success) {
            setEmailVerifyModal({
              open: true,
              status: 'success',
              message: res.message || '電子郵件驗證成功！您現在可完整使用帳號與通知服務。',
            });
            refreshUser();
          } else {
            setEmailVerifyModal({
              open: true,
              status: 'error',
              message: res.error?.message || '驗證連結無效或已逾期，請登入後於通知中心重新寄送驗證信。',
            });
          }
        })
        .catch(() => {
          setEmailVerifyModal({
            open: true,
            status: 'error',
            message: '驗證過程中發生網路錯誤，請稍後再試。',
          });
        });
    };

    handleAuthLinkLanding();
    window.addEventListener('hashchange', handleAuthLinkLanding);
    return () => window.removeEventListener('hashchange', handleAuthLinkLanding);
  }, []);

  // Sync dynamic SEO title and meta description
  useRouteSeo(route.page);

  const handleOpenTeacherApply = () => {
    setTeacherModalOpen(true);
  };

  const renderCurrentPage = () => {
    switch (route.page) {
      case 'certifications':
        return (
          <Suspense fallback={<PageLoadingFallback />}>
            <CertificationsPage onOpenTeacherApply={handleOpenTeacherApply} />
          </Suspense>
        );
      case 'certification-detail':
        return (
          <Suspense fallback={<PageLoadingFallback />}>
            <CertificationDetailPage
              certId={route.certId}
              onOpenTeacherApply={handleOpenTeacherApply}
            />
          </Suspense>
        );
      case 'web-design-demo':
        return (
          <Suspense fallback={<PageLoadingFallback />}>
            <WebDesignCDemoPage onOpenTeacherApply={handleOpenTeacherApply} />
          </Suspense>
        );
      case 'theory-practice':
        return (
          <Suspense fallback={<PageLoadingFallback />}>
            <TheoryPracticePage onOpenTeacherApply={handleOpenTeacherApply} />
          </Suspense>
        );
      case 'mock-exam':
        return (
          <Suspense fallback={<PageLoadingFallback />}>
            <MockExamPage onOpenTeacherApply={handleOpenTeacherApply} />
          </Suspense>
        );
      case 'practical-learning':
        return (
          <Suspense fallback={<PageLoadingFallback />}>
            <PracticalLearningPage onOpenTeacherApply={handleOpenTeacherApply} />
          </Suspense>
        );
      case 'student-practical':
        return (
          <ProtectedRoute
            pageTitle="學生五大術科實作工作區 (Student Practical Hub)"
            onOpenTeacherApply={handleOpenTeacherApply}
          >
            <Suspense fallback={<PageLoadingFallback />}>
              <StudentPracticalHubPage
                initialTaskId={route.taskId}
                initialView={route.practicalView}
                initialStep={route.taskStep}
                onOpenTeacherApply={handleOpenTeacherApply}
              />
            </Suspense>
          </ProtectedRoute>
        );
      case 'code-editor':
        return (
          <Suspense fallback={<PageLoadingFallback />}>
            <CodeEditorPage onOpenTeacherApply={handleOpenTeacherApply} />
          </Suspense>
        );
      case 'ai-coach':
        return (
          <Suspense fallback={<PageLoadingFallback />}>
            <AICoachPage onOpenTeacherApply={handleOpenTeacherApply} />
          </Suspense>
        );
      case 'learning-progress':
        return (
          <ProtectedRoute
            pageTitle="個人學習歷程與數據儀表板"
            onOpenTeacherApply={handleOpenTeacherApply}
          >
            <Suspense fallback={<PageLoadingFallback />}>
              <LearningProgressPage onOpenTeacherApply={handleOpenTeacherApply} />
            </Suspense>
          </ProtectedRoute>
        );
      case 'student-dashboard':
        return (
          <ProtectedRoute
            pageTitle="學生中心 (Student Hub)"
            onOpenTeacherApply={handleOpenTeacherApply}
          >
            <Suspense fallback={<PageLoadingFallback />}>
              <StudentDashboardPage onOpenTeacherApply={handleOpenTeacherApply} />
            </Suspense>
          </ProtectedRoute>
        );
      case 'teacher-dashboard':
        return (
          <ProtectedRoute
            requiredRoles={['TEACHER', 'ADMIN']}
            pageTitle="教師教學管理中心 (Educator Dashboard)"
            onOpenTeacherApply={handleOpenTeacherApply}
          >
            <Suspense fallback={<PageLoadingFallback />}>
              <TeacherDashboardPage onOpenTeacherApply={handleOpenTeacherApply} />
            </Suspense>
          </ProtectedRoute>
        );
      case 'admin-dashboard':
        return (
          <ProtectedRoute
            requiredRoles={['ADMIN', 'PLATFORM_ADMIN', 'SYSTEM_OPERATOR']}
            pageTitle="CODE TO KNOW 獨立中央管理後台 (Admin Console)"
            onOpenTeacherApply={handleOpenTeacherApply}
          >
            <Suspense fallback={<PageLoadingFallback />}>
              <AdminDashboardPage
                initialSection={route.adminSection || 'overview'}
                onOpenTeacherApply={handleOpenTeacherApply}
              />
            </Suspense>
          </ProtectedRoute>
        );
      case 'import-system':
        return (
          <ProtectedRoute
            requiredRoles={['ADMIN']}
            pageTitle="官方證照題庫匯入與解析管理系統"
            onOpenTeacherApply={handleOpenTeacherApply}
          >
            <Suspense fallback={<PageLoadingFallback />}>
              <QuestionBankImportSystemPage onOpenTeacherApply={handleOpenTeacherApply} />
            </Suspense>
          </ProtectedRoute>
        );
      case 'legal':
        return (
          <Suspense fallback={<PageLoadingFallback />}>
            <LegalNoticePage
              initialTab={route.legalTab || 'privacy'}
              onOpenTeacherApply={handleOpenTeacherApply}
            />
          </Suspense>
        );
      case 'game-center':
        return (
          <Suspense fallback={<PageLoadingFallback />}>
            <GameCenterPage onOpenTeacherApply={handleOpenTeacherApply} />
          </Suspense>
        );
      case 'code-puzzle':
        return (
          <Suspense fallback={<PageLoadingFallback />}>
            <CodePuzzlePage onOpenTeacherApply={handleOpenTeacherApply} />
          </Suspense>
        );
      case 'css-designer':
        return (
          <Suspense fallback={<PageLoadingFallback />}>
            <CSSDesignerPage onOpenTeacherApply={handleOpenTeacherApply} />
          </Suspense>
        );
      case 'bug-hunter':
        return (
          <Suspense fallback={<PageLoadingFallback />}>
            <BugHunterPage onOpenTeacherApply={handleOpenTeacherApply} />
          </Suspense>
        );
      case 'quiz-rush':
        return (
          <Suspense fallback={<PageLoadingFallback />}>
            <QuizRushPage onOpenTeacherApply={handleOpenTeacherApply} />
          </Suspense>
        );
      case 'web-builder':
        return (
          <Suspense fallback={<PageLoadingFallback />}>
            <WebBuilderPage />
          </Suspense>
        );
      case 'html-viewer':
        return (
          <Suspense fallback={<PageLoadingFallback />}>
            <HtmlMaterialViewerPage
              slug={route.htmlSlug || ''}
              onOpenTeacherApply={handleOpenTeacherApply}
            />
          </Suspense>
        );
      case 'resource-hub':
        return (
          <Suspense fallback={<PageLoadingFallback />}>
            <ResourceCenterHubPage onOpenTeacherApply={handleOpenTeacherApply} />
          </Suspense>
        );
      case 'theory-resources':
        return (
          <Suspense fallback={<PageLoadingFallback />}>
            <TheoryResourcesCenterPage onOpenTeacherApply={handleOpenTeacherApply} />
          </Suspense>
        );
      case 'practical-resources':
        return (
          <Suspense fallback={<PageLoadingFallback />}>
            <PracticalResourcesCenterPage
              taskNumber={route.taskId}
              onOpenTeacherApply={handleOpenTeacherApply}
            />
          </Suspense>
        );
      case 'practical-checklist':
        return (
          <Suspense fallback={<PageLoadingFallback />}>
            <PracticalChecklistPage
              taskNumber={route.taskId || 1}
              onOpenTeacherApply={handleOpenTeacherApply}
            />
          </Suspense>
        );
      case 'pdf-reader':
        return (
          <Suspense fallback={<PageLoadingFallback />}>
            <PdfReaderHubPage
              resourceId={route.pdfResourceId}
              initialPage={route.pdfPage}
              initialQuestionId={route.pdfQuestionId}
              returnToHash={route.pdfReturnTo}
              returnLabel={route.pdfReturnLabel}
              onOpenTeacherApply={handleOpenTeacherApply}
            />
          </Suspense>
        );
      case 'user-guide':
        return (
          <Suspense fallback={<PageLoadingFallback />}>
            <UserGuidePage onOpenTeacherApply={handleOpenTeacherApply} />
          </Suspense>
        );
      case 'home':
      default:
        return <HomePage onOpenTeacherApply={handleOpenTeacherApply} />;
    }
  };

  return (
    <SharedLayoutProvider hasShellNavbar hasShellProfileModal>
      <TopLoadingBar routeKey={route.page} />
      {/* Top-level Non-blocking Curtain Page Transition (#25) */}
      <CurtainTransitionOverlay routeKey={route.page} />

      {/* Shared persistent shell Navbar (avoids remounting / re-fetching unread notifications per route change) */}
      <Navbar
        isShellHost
        onOpenAuth={openAuth}
        onOpenTeacherApply={handleOpenTeacherApply}
      />

      {/* Global Platform Maintenance Banner (driven by real SystemSetting 'maintenance_notice') */}
      {maintenanceState.enabled && (
        <div
          role="status"
          data-testid="platform-maintenance-banner"
          style={{
            backgroundColor: '#78350F',
            color: '#FFFBEB',
            padding: '10px 16px',
            fontSize: '13px',
            fontWeight: 600,
            textAlign: 'center',
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            gap: '10px',
            flexWrap: 'wrap',
            zIndex: 1100,
            position: 'relative',
          }}
        >
          <span>
            系統維護模式啟用中：{maintenanceState.message || '平台正在進行系統維護，一般學習與測驗功能暫時停用，請稍後再試。'}
          </span>
          {isPrivilegedMaintBypass ? (
            <span style={{ fontSize: '11px', backgroundColor: 'rgba(255,255,255,0.16)', padding: '2px 8px', borderRadius: '999px' }}>
              管理員／維運人員旁路通行中
            </span>
          ) : (
            <button
              type="button"
              onClick={() => openAuth('login')}
              style={{
                backgroundColor: '#FEF3C7',
                color: '#78350F',
                border: 'none',
                borderRadius: '6px',
                padding: '3px 10px',
                fontSize: '12px',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              管理員登入
            </button>
          )}
        </div>
      )}

      {/* Route-level Error Boundary: Isolates page render crashes and auto-resets on route change */}
      <ErrorBoundary level="route" resetKey={route.page}>
        {isMaintenanceBlockedRoute ? (
          <div
            data-testid="platform-maintenance-gate"
            style={{
              minHeight: '72vh',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '32px 16px',
              backgroundColor: 'var(--surface-base)',
            }}
          >
            <div className="card" style={{ maxWidth: '540px', width: '100%', padding: '32px', textAlign: 'center' }}>
              <h1 style={{ fontSize: '20px', fontWeight: 700, marginBottom: '12px', color: 'var(--color-brand-charcoal)' }}>
                平台系統維護中
              </h1>
              <p style={{ fontSize: '14px', lineHeight: 1.7, color: 'var(--text-secondary)', marginBottom: '20px' }}>
                {maintenanceState.message || '目前系統正進行例行維護或升級作業，學科、模擬考、教材與儀表板功能暫時停用，敬請稍後再試。'}
              </p>
              <div style={{ display: 'flex', justifyContent: 'center', gap: '10px', flexWrap: 'wrap' }}>
                <button type="button" className="btn btn-outline btn-sm" onClick={() => navigate('home')}>
                  返回首頁公告
                </button>
                <button type="button" className="btn btn-primary btn-sm" onClick={() => openAuth('login')}>
                  管理員身份登入
                </button>
              </div>
            </div>
          </div>
        ) : (
          renderCurrentPage()
        )}
      </ErrorBoundary>

      {/* Global Quick Jump Command Palette (Ctrl/⌘ + K) */}
      <CommandPalette
        isOpen={commandPaletteOpen}
        onClose={() => setCommandPaletteOpen(false)}
        onNavigateHash={(hash) => navigate(hash)}
        userRoles={user?.roles || []}
      />

      {/* Global Sitewide AI Assistant Drawer (Ctrl/⌘ + J or ctk:open-ai-assistant) */}
      <AiAssistantDrawer />

      {/* Global Central Authentication Modal (Login / Register / Forgot Password / Reset Password) */}
      <AuthModal
        isOpen={authModalOpen}
        mode={authModalMode}
        initialResetToken={initialResetToken}
        onClose={() => {
          setInitialResetToken(undefined);
          closeAuth();
        }}
        onSuccess={(authenticatedUser, context) => {
          setInitialResetToken(undefined);
          setUser(authenticatedUser);
          if (
            context?.registeredRoleHint === 'teacher' &&
            !authenticatedUser.roles.includes('TEACHER')
          ) {
            setTimeout(() => {
              setTeacherModalOpen(true);
            }, 950);
            return;
          }
          try {
            const intended = sessionStorage.getItem(INTENDED_ROUTE_STORAGE_KEY);
            if (intended) {
              sessionStorage.removeItem(INTENDED_ROUTE_STORAGE_KEY);
              navigate(intended);
            }
          } catch {
            // Ignore storage access error
          }
        }}
      />

      {/* Global Email Verification Landing Result Modal */}
      {emailVerifyModal.open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="ctk-email-verify-title"
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 1200,
            backgroundColor: 'rgba(38, 52, 61, 0.5)',
            backdropFilter: 'blur(4px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
          }}
        >
          <div
            style={{
              width: '100%',
              maxWidth: '420px',
              backgroundColor: 'var(--color-brand-cream, #FAF8F2)',
              border: '1px solid var(--color-brand-sand, #D9D2C4)',
              borderRadius: '16px',
              padding: '28px 24px',
              boxShadow: 'var(--shadow-xl)',
              textAlign: 'center',
            }}
          >
            <h2
              id="ctk-email-verify-title"
              style={{
                margin: '0 0 10px',
                fontSize: '18px',
                fontWeight: 700,
                color: 'var(--color-brand-charcoal, #26343D)',
              }}
            >
              {emailVerifyModal.title ||
                (emailVerifyModal.status === 'verifying'
                  ? '正在驗證電子郵件'
                  : emailVerifyModal.status === 'success'
                    ? '電子郵件驗證成功'
                    : '電子郵件驗證未完成')}
            </h2>
            <p
              style={{
                margin: '0 0 20px',
                fontSize: '14px',
                lineHeight: 1.65,
                color:
                  emailVerifyModal.status === 'error'
                    ? 'var(--status-error, #A24B46)'
                    : emailVerifyModal.status === 'success'
                      ? 'var(--color-brand-sage, #5A7D6C)'
                      : 'var(--text-secondary, #526B7B)',
              }}
            >
              {emailVerifyModal.message}
            </p>
            <button
              type="button"
              className="btn btn-primary"
              disabled={emailVerifyModal.status === 'verifying'}
              onClick={() => setEmailVerifyModal((prev) => ({ ...prev, open: false }))}
            >
              我知道了
            </button>
          </div>
        </div>
      )}

      {/* Global Teacher Accreditation Modal */}
      <TeacherApplyModal
        isOpen={teacherModalOpen}
        onClose={() => setTeacherModalOpen(false)}
        onOpenAuth={openAuth}
      />

      {/* Global Cross-Role Profile & Account Security Modal */}
      <ProfileSettingsModal
        isOpen={profileModalOpen}
        user={user}
        onClose={closeProfileSettings}
        onProfileUpdated={async () => {
          const fresh = await refreshUser({ silent: true });
          dispatchProfileUpdatedEvent(fresh);
        }}
      />

      {/* Enforced Initial Password Rotation Modal */}
      <MustChangePasswordModal />
      <GoogleProfileCompletionModal />

      {/* Non-destructive Stale-Version Update Prompt (checks ./version.json cleanly on focus) */}
      <VersionUpdateToast />

      {/* Persistent Cookie Consent Banner */}
      <CookieBanner />

      {/* Sitewide Liquid Glass Back-to-Top & Scroll Progress Control */}
      <BackToTopControl routeKey={route.page} />
    </SharedLayoutProvider>
  );
};

export const App: React.FC = () => {
  return (
    <ErrorBoundary level="global">
      <AuthProvider>
        <NavigationProvider>
          <ToastProvider>
            <AppContent />
          </ToastProvider>
        </NavigationProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
};

export default App;
