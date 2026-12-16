import React from 'react';
import fs from 'node:fs';
import path from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  AuthProvider,
  hasUserSnapshotChanged,
  hasProfileSnapshotChanged,
} from '../src/context/AuthContext';
import { NavigationProvider } from '../src/context/NavigationContext';
import { SharedLayoutProvider } from '../src/context/SharedLayoutContext';
import { ToastProvider } from '../src/components/common/ToastProvider';
import { Navbar } from '../src/components/Navbar';
import { ProfileSettingsModal } from '../src/components/ProfileSettingsModal';
import { UserAvatarBadge, resolveAvatarSrc } from '../src/components/UserAvatarBadge';
import { AdminLayout } from '../src/components/admin/AdminLayout';
import { StudentDashboardPage } from '../src/pages/public/StudentDashboardPage';
import { TeacherDashboardPage } from '../src/pages/public/TeacherDashboardPage';
import { ProtectedRoute } from '../src/components/ProtectedRoute';
import { getPreferredDisplayName, PROFILE_UPDATED_EVENT } from '../src/utils/userDisplay';
import type { User } from '../src/services/api';

const hoistedMocks = vi.hoisted(() => ({
  authState: {
    user: null as User | null,
    authStatus: 'authenticated' as 'loading' | 'authenticated' | 'unauthenticated' | 'error',
    authError: null as string | null,
    isDemoMode: false,
    openAuth: vi.fn(),
    closeAuth: vi.fn(),
    openProfileSettings: vi.fn(),
    closeProfileSettings: vi.fn(),
    logout: vi.fn(),
    refreshUser: vi.fn(),
    login: vi.fn(),
    loginAsDemo: vi.fn(),
    register: vi.fn(),
    setUser: vi.fn(),
    isLoading: false,
    authModalOpen: false,
    authModalMode: 'login' as const,
    profileModalOpen: false,
  },
}));

vi.mock('../src/context/AuthContext', async () => {
  const actual = await vi.importActual<typeof import('../src/context/AuthContext')>(
    '../src/context/AuthContext'
  );
  return {
    ...actual,
    useAuth: () => hoistedMocks.authState,
  };
});

if (typeof window === 'undefined') {
  (globalThis as any).window = {
    location: { hash: '#student', origin: 'http://localhost:3000' },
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

function makeBaseUser(overrides: Partial<User> = {}): User {
  return {
    id: 'user-sync-1',
    email: 'learner@codetoknow.edu.tw',
    displayName: '陳學習',
    gender: 'UNDISCLOSED',
    birthday: null,
    roles: ['STUDENT'],
    avatarUrl: '/api/student/avatar/file/user-sync-1--avatar123.png',
    avatarType: 'UPLOAD',
    avatarPresetId: 'preset-scholar',
    status: 'ACTIVE',
    emailVerifiedAt: '2026-12-01T00:00:00.000Z',
    mustChangePassword: false,
    latestTeacherApplication: null,
    profile: {
      nickname: '小陳同學',
      bio: '正在準備 17300 網頁設計丙級',
      educationLevel: '高中職資處科',
      timezone: 'Asia/Taipei',
      language: 'zh-TW',
    },
    ...overrides,
  };
}

describe('CTK 2.0 Member Profile Sync & Cross-Role Profile Center Suite', () => {
  beforeEach(() => {
    hoistedMocks.authState.user = makeBaseUser();
    hoistedMocks.authState.authStatus = 'authenticated';
    hoistedMocks.authState.openProfileSettings = vi.fn();
  });

  it('1. AuthContext hasUserSnapshotChanged detects all 5 UserProfile fields & null transitions while staying referentially stable', () => {
    const base = makeBaseUser();

    // Same field values on fresh clone must NOT trigger unnecessary re-render
    const freshClone = makeBaseUser({
      profile: { ...base.profile },
      roles: ['STUDENT'],
    });
    expect(hasProfileSnapshotChanged(base.profile, freshClone.profile)).toBe(false);
    expect(hasUserSnapshotChanged(base, freshClone)).toBe(false);

    // Each of the 5 UserProfile fields must trigger update detection
    expect(
      hasUserSnapshotChanged(base, makeBaseUser({ profile: { ...base.profile, nickname: '新暱稱' } }))
    ).toBe(true);
    expect(
      hasUserSnapshotChanged(base, makeBaseUser({ profile: { ...base.profile, bio: '更新後的自我介紹' } }))
    ).toBe(true);
    expect(
      hasUserSnapshotChanged(base, makeBaseUser({ profile: { ...base.profile, educationLevel: '大學資工系' } }))
    ).toBe(true);
    expect(
      hasUserSnapshotChanged(base, makeBaseUser({ profile: { ...base.profile, timezone: 'Asia/Tokyo' } }))
    ).toBe(true);
    expect(
      hasUserSnapshotChanged(base, makeBaseUser({ profile: { ...base.profile, language: 'en-US' } }))
    ).toBe(true);

    // profile null <-> valid object transitions
    const withoutProfile = makeBaseUser({ profile: null });
    expect(hasUserSnapshotChanged(withoutProfile, base)).toBe(true);
    expect(hasUserSnapshotChanged(base, withoutProfile)).toBe(true);
    expect(hasUserSnapshotChanged(withoutProfile, makeBaseUser({ profile: undefined }))).toBe(false);

    // Failure retention contract in AuthContext
    const authSrc = fs.readFileSync(
      path.resolve(__dirname, '../src/context/AuthContext.tsx'),
      'utf8'
    );
    expect(authSrc).toContain('hasProfileSnapshotChanged(prev.profile, next.profile)');
    expect(authSrc).toContain('if (!silent || !isTransientSyncFailure)');
    expect(authSrc).toContain('openProfileSettings');
  });

  it('2. Sitewide display name priority enforces UserProfile.nickname || User.displayName || fallback without empty/undefined strings', () => {
    expect(
      getPreferredDisplayName({ displayName: '王大明', profile: { nickname: '大明哥' } })
    ).toBe('大明哥');
    expect(
      getPreferredDisplayName({ displayName: '王大明', profile: { nickname: '   ' } })
    ).toBe('王大明');
    expect(
      getPreferredDisplayName({ displayName: '王大明', profile: null })
    ).toBe('王大明');
    expect(
      getPreferredDisplayName({ displayName: 'undefined', profile: { nickname: 'null' } }, '學習會員')
    ).toBe('學習會員');
    expect(getPreferredDisplayName(null, '訪客')).toBe('訪客');

    // Navbar (desktop pill + mobile drawer) must show nickname and avatar
    const navHtml = renderToStaticMarkup(
      <NavigationProvider>
        <SharedLayoutProvider hasShellNavbar={false} hasShellProfileModal>
          <Navbar />
        </SharedLayoutProvider>
      </NavigationProvider>
    );
    expect(navHtml).toContain('data-testid="navbar-user-display-name"');
    expect(navHtml).toContain('data-testid="mobile-user-display-name"');
    expect(navHtml).toContain('小陳同學');
    expect(navHtml).toContain('data-testid="navbar-profile-settings-btn"');
    expect(navHtml).toContain('data-testid="mobile-profile-settings-btn"');
  });

  it('3. StudentDashboardPage renders nickname, avatar, refetch & race protection, error recovery, and unified profile entry', () => {
    const html = renderToStaticMarkup(
      <NavigationProvider>
        <SharedLayoutProvider hasShellNavbar hasShellProfileModal>
          <ToastProvider>
            <StudentDashboardPage />
          </ToastProvider>
        </SharedLayoutProvider>
      </NavigationProvider>
    );
    expect(html).toContain('data-testid="student-dashboard-display-name"');
    expect(html).toContain('小陳同學');
    expect(html).toContain('data-testid="student-profile-settings-btn"');
    expect(html).toContain('/api/student/avatar/file/user-sync-1--avatar123.png');

    // Verify refetch + race guard + non-destructive error handling in source
    const studentSrc = fs.readFileSync(
      path.resolve(__dirname, '../src/pages/public/StudentDashboardPage.tsx'),
      'utf8'
    );
    expect(studentSrc).toContain('studentApi.getDashboard()');
    expect(studentSrc).toContain('PROFILE_UPDATED_EVENT');
    expect(studentSrc).toContain('dashboardRequestSeqRef');
    expect(studentSrc).toContain('preserveExistingOnError');
    expect(studentSrc).toContain('student-dashboard-retry-btn');
    expect(studentSrc).not.toContain('window.location.reload()');
  });

  it('4. Teacher & Admin hubs expose consistent cross-role profile settings entry, nickname, and avatar without leaking admin data', () => {
    hoistedMocks.authState.user = makeBaseUser({
      id: 'teacher-1',
      displayName: '林教師',
      roles: ['TEACHER'],
      profile: { nickname: '林老師教學台' },
    });

    const teacherHtml = renderToStaticMarkup(
      <NavigationProvider>
        <SharedLayoutProvider hasShellNavbar hasShellProfileModal>
          <ToastProvider>
            <TeacherDashboardPage />
          </ToastProvider>
        </SharedLayoutProvider>
      </NavigationProvider>
    );
    expect(teacherHtml).toContain('data-testid="teacher-dashboard-display-name"');
    expect(teacherHtml).toContain('林老師教學台');
    expect(teacherHtml).toContain('data-testid="teacher-profile-settings-btn"');

    const adminLayoutHtml = renderToStaticMarkup(
      <AdminLayout
        activeSection="overview"
        userRoles={['PLATFORM_ADMIN']}
        userDisplayName="平台總管暱稱"
        userAvatarUrl="/api/student/avatar/file/admin-1--badge.png"
        userAvatarType="UPLOAD"
        userAvatarPresetId="preset-scholar"
        onSelectSection={vi.fn()}
        onOpenProfileSettings={vi.fn()}
        onExitToFront={vi.fn()}
        onLogout={vi.fn()}
      >
        <div>Admin Body</div>
      </AdminLayout>
    );
    expect(adminLayoutHtml).toContain('data-testid="admin-header-user-pill"');
    expect(adminLayoutHtml).toContain('PLATFORM_ADMIN · 平台總管暱稱');
    expect(adminLayoutHtml).toContain('data-testid="admin-profile-settings-btn"');
    expect(adminLayoutHtml).toContain('/api/student/avatar/file/admin-1--badge.png');
  });

  it('5. Avatar security rejects untrusted arbitrary URLs and supports fallback when preset or error occurs', () => {
    expect(resolveAvatarSrc('/api/student/avatar/file/u1--safe.png')).toContain(
      '/api/student/avatar/file/u1--safe.png'
    );
    expect(resolveAvatarSrc('https://evil.example.com/pixel.png')).toBeNull();
    expect(resolveAvatarSrc('http://untrusted.local/avatar.jpg')).toBeNull();
    expect(resolveAvatarSrc('javascript:alert(1)')).toBeNull();
    expect(resolveAvatarSrc('data:image/svg+xml,<svg></svg>')).toBeNull();

    // Untrusted URL must fall back to preset glyph without rendering <img>
    const blockedImgHtml = renderToStaticMarkup(
      <UserAvatarBadge
        avatarUrl="https://evil.example.com/xss.png"
        avatarType="URL"
        avatarPresetId="preset-mentor"
        displayName="安全測試員"
      />
    );
    expect(blockedImgHtml).not.toContain('<img');
    expect(blockedImgHtml).toContain('知');

    const avatarSrc = fs.readFileSync(
      path.resolve(__dirname, '../src/components/UserAvatarBadge.tsx'),
      'utf8'
    );
    expect(avatarSrc).toContain('onError={() => setImgLoadFailed(true)}');
  });

  it('6. ProfileSettingsModal renders Liquid Glass shell, 5 editable UserProfile controls, and close/cancel buttons', () => {
    const modalHtml = renderToStaticMarkup(
      <ProfileSettingsModal
        isOpen={true}
        user={makeBaseUser()}
        onClose={vi.fn()}
        onProfileUpdated={vi.fn()}
      />
    );
    expect(modalHtml).toContain('data-testid="profile-settings-modal"');
    expect(modalHtml).toContain('ctk-glass-panel');
    expect(modalHtml).toContain('data-testid="profile-nickname-input"');
    expect(modalHtml).toContain('data-testid="profile-education-input"');
    expect(modalHtml).toContain('data-testid="profile-timezone-select"');
    expect(modalHtml).toContain('data-testid="profile-language-select"');
    expect(modalHtml).toContain('data-testid="profile-bio-input"');
    expect(modalHtml).toContain('data-testid="profile-save-general-btn"');
    expect(modalHtml).toContain('取消／關閉');
    expect(modalHtml).toContain('data-testid="profile-settings-close"');

    // App.tsx mounts unified global modal + dispatchProfileUpdatedEvent
    const appSrc = fs.readFileSync(
      path.resolve(__dirname, '../src/app/App.tsx'),
      'utf8'
    );
    expect(appSrc).toContain('<ProfileSettingsModal');
    expect(appSrc).toContain('hasShellProfileModal');
    expect(appSrc).toContain('dispatchProfileUpdatedEvent');
    expect(PROFILE_UPDATED_EVENT).toBe('ctk:profile-updated');

    // tokens.css modal z-index clears Navbar (1030), Drawer (1010), and CookieBanner (985)
    const tokensCss = fs.readFileSync(
      path.resolve(__dirname, '../src/styles/tokens.css'),
      'utf8'
    );
    expect(tokensCss).toContain('--z-index-modal: 1500;');

    // ProfileSettingsModal preserves feedback alert across live user prop sync while open
    const modalSrc = fs.readFileSync(
      path.resolve(__dirname, '../src/components/ProfileSettingsModal.tsx'),
      'utf8'
    );
    expect(modalSrc).toContain('wasOpenRef.current');

    // ProtectedRoute uses Liquid Glass panel
    const routeHtml = renderToStaticMarkup(
      <NavigationProvider>
        <SharedLayoutProvider hasShellNavbar hasShellProfileModal>
          <ProtectedRoute requiredRoles={['ADMIN']} pageTitle="管理測試區">
            <div>Secret</div>
          </ProtectedRoute>
        </SharedLayoutProvider>
      </NavigationProvider>
    );
    expect(routeHtml).toContain('ctk-glass-panel');
    expect(routeHtml).toContain('小陳同學');
  });
});
