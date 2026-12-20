import React from 'react';
import ReactDOMServer from 'react-dom/server';
import { describe, it, expect } from 'vitest';
import { AuthModal } from '../src/components/AuthModal';
import { AuthProvider } from '../src/context/AuthContext';
import { ProfileSettingsModal } from '../src/components/ProfileSettingsModal';
import { authApi, type User } from '../src/services/api';

const baseUser: User = {
  id: 'user-ui-1',
  email: 'student.ui@codetoknow.edu',
  displayName: '測試同學',
  roles: ['STUDENT'],
  status: 'ACTIVE',
  emailVerified: true,
  hasLocalPassword: true,
  authProviders: ['LOCAL'],
  googleLinked: false,
  googleEmailVerified: false,
  createdAt: '2026-12-19T00:00:00.000Z',
};

describe('CODE TO KNOW Unified Auth Minimal Google Entry & UI Protection', () => {
  it('exposes Google OAuth status, redirect URL, and identities API helpers cleanly on authApi', () => {
    expect(typeof authApi.getGoogleStatus).toBe('function');
    expect(typeof authApi.getGoogleLoginUrl).toBe('function');
    expect(typeof authApi.listIdentities).toBe('function');
    expect(typeof authApi.startGoogleLink).toBe('function');
    expect(typeof authApi.unlinkGoogle).toBe('function');

    const url = authApi.getGoogleLoginUrl('#dashboard');
    expect(url).toContain('/auth/google');
    expect(url).toContain('returnTo=%23dashboard');
  });

  it('renders the authorized minimal "使用 Google 登入" button in login and register step 1 while preserving all baseline copy and controls', () => {
    const loginHtml = ReactDOMServer.renderToStaticMarkup(
      React.createElement(
        AuthProvider,
        null,
        React.createElement(AuthModal, {
          isOpen: true,
          mode: 'login',
          onClose: () => {},
          onSuccess: () => {},
        })
      )
    );

    // Authorized Google login entry
    expect(loginHtml).toContain('data-testid="google-oauth-login-btn"');
    expect(loginHtml).toContain('使用 Google 登入');
    expect(loginHtml).toContain('class="btn btn-outline"');

    // Baseline login UI copy & controls strictly preserved
    expect(loginHtml).toContain('歡迎回到碼上學');
    expect(loginHtml).toContain('會員登入');
    expect(loginHtml).toContain('免費註冊（4 步驟）');
    expect(loginHtml).toContain('我是學習者');
    expect(loginHtml).toContain('我是教育者');
    expect(loginHtml).toContain('忘記密碼？');
    expect(loginHtml).toContain('立即登入');
    expect(loginHtml).toContain('立即免費註冊');

    const registerStep1Html = ReactDOMServer.renderToStaticMarkup(
      React.createElement(
        AuthProvider,
        null,
        React.createElement(AuthModal, {
          isOpen: true,
          mode: 'register',
          initialRegisterStep: 1,
          onClose: () => {},
          onSuccess: () => {},
        })
      )
    );
    expect(registerStep1Html).toContain('data-testid="google-oauth-login-btn"');
    expect(registerStep1Html).toContain('使用 Google 登入');
    expect(registerStep1Html).toContain('開啟您的自主學習新篇章');
    expect(registerStep1Html).toContain('下一步：設定密碼');
    expect(registerStep1Html).toContain('直接登入帳號');
  });

  it('does NOT render Google login button on register steps 2-4, forgot-password, or reset-password modes', () => {
    for (const step of [2, 3, 4] as const) {
      const html = ReactDOMServer.renderToStaticMarkup(
        React.createElement(
          AuthProvider,
          null,
          React.createElement(AuthModal, {
            isOpen: true,
            mode: 'register',
            initialRegisterStep: step,
            onClose: () => {},
            onSuccess: () => {},
          })
        )
      );
      expect(html).not.toContain('data-testid="google-oauth-login-btn"');
    }

    for (const mode of ['forgot-password', 'reset-password'] as const) {
      const html = ReactDOMServer.renderToStaticMarkup(
        React.createElement(
          AuthProvider,
          null,
          React.createElement(AuthModal, {
            isOpen: true,
            mode,
            onClose: () => {},
            onSuccess: () => {},
          })
        )
      );
      expect(html).not.toContain('data-testid="google-oauth-login-btn"');
    }
  });

  it('renders ProfileSettingsModal with baseline tabs plus G-01 connected accounts tab and Google-only password setup label', () => {
    const html = ReactDOMServer.renderToStaticMarkup(
      React.createElement(ProfileSettingsModal, {
        isOpen: true,
        user: baseUser,
        onClose: () => {},
        onProfileUpdated: () => {},
      })
    );

    expect(html).toContain('基本資料');
    expect(html).toContain('變更密碼');
    expect(html).toContain('連結帳號');
    // Default tab is `profile`; identities form is rendered inside the `連結帳號` tab
    expect(html).not.toContain('google-link-submit-btn');

    const googleOnlyUser: User = {
      ...baseUser,
      hasLocalPassword: false,
      authProviders: ['GOOGLE'],
      googleLinked: true,
      googleEmailVerified: true,
    };
    const googleOnlyHtml = ReactDOMServer.renderToStaticMarkup(
      React.createElement(ProfileSettingsModal, {
        isOpen: true,
        user: googleOnlyUser,
        onClose: () => {},
        onProfileUpdated: () => {},
      })
    );
    expect(googleOnlyHtml).toContain('設定密碼');
    expect(googleOnlyHtml).toContain('連結帳號');
  });
});
