import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ProfileSettingsModal } from '../src/components/ProfileSettingsModal';
import { SystemOpsDashboardPage } from '../src/pages/system-ops/SystemOpsDashboardPage';
import { NavigationProvider } from '../src/context/NavigationContext';
import { authApi } from '../src/services/api';

if (typeof window === 'undefined') {
  (globalThis as any).window = {
    location: { hash: '' },
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    scrollTo: vi.fn(),
  };
}

let mockOpsAuthState: any = {
  user: null,
  authStatus: 'unauthenticated',
  authError: null,
  isDemoMode: false,
  authModalOpen: false,
  authModalMode: 'login',
  openAuth: vi.fn(),
  closeAuth: vi.fn(),
  openProfileSettings: vi.fn(),
  closeProfileSettings: vi.fn(),
  loginAsDemo: vi.fn(),
  refreshUser: vi.fn().mockResolvedValue(undefined),
  logout: vi.fn().mockResolvedValue(undefined),
};

vi.mock('../src/context/AuthContext', async () => {
  const actual = await vi.importActual<typeof import('../src/context/AuthContext')>(
    '../src/context/AuthContext'
  );
  return {
    ...actual,
    useAuth: () => mockOpsAuthState,
  };
});

describe('CTK 2.0 Profile Legal Identity, Session Controls & SystemOps Profile Entry', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockOpsAuthState = {
      user: {
        id: 'ops-user-1',
        email: 'ops@codetoknow.edu',
        displayName: '維運專員',
        avatarType: 'PRESET',
        avatarPresetId: 'preset-coder',
        roles: ['SYSTEM_OPERATOR'],
        status: 'ACTIVE',
        emailVerifiedAt: '2026-12-01T00:00:00.000Z',
        profile: {
          nickname: '維運小幫手',
        },
      },
      authStatus: 'authenticated',
      authError: null,
      isDemoMode: false,
      authModalOpen: false,
      authModalMode: 'login',
      openAuth: vi.fn(),
      closeAuth: vi.fn(),
      openProfileSettings: vi.fn(),
      closeProfileSettings: vi.fn(),
      loginAsDemo: vi.fn(),
      refreshUser: vi.fn().mockResolvedValue(undefined),
      logout: vi.fn().mockResolvedValue(undefined),
    };
  });

  it('renders isolated Legal Identity card inside ProfileSettingsModal distinctly from Display Name & Nickname', () => {
    const html = renderToStaticMarkup(
      <ProfileSettingsModal
        isOpen={true}
        user={mockOpsAuthState.user}
        onClose={vi.fn()}
        onProfileUpdated={vi.fn()}
      />
    );

    expect(html).toContain('data-testid="legal-identity-section"');
    expect(html).toContain('data-testid="profile-legal-name-input"');
    expect(html).toContain('data-testid="legal-identity-status-badge"');
    expect(html).toContain('真實姓名與身分隔離區（不對外公開）');
    expect(html).toContain('顯示暱稱');
  });

  it('renders operator profile button and avatar badge using preferred nickname in SystemOpsDashboardPage', () => {
    const html = renderToStaticMarkup(
      <NavigationProvider>
        <SystemOpsDashboardPage />
      </NavigationProvider>
    );

    expect(html).toContain('data-testid="system-ops-profile-settings-btn"');
    expect(html).toContain('維運小幫手');
    expect(html).toContain('個人資料設定');
  });

  it('exposes authApi legal identity and multi-device session methods cleanly', () => {
    expect(typeof authApi.getLegalIdentity).toBe('function');
    expect(typeof authApi.updateLegalIdentity).toBe('function');
    expect(typeof authApi.listSessions).toBe('function');
    expect(typeof authApi.revokeSession).toBe('function');
    expect(typeof authApi.logoutAll).toBe('function');
  });
});
