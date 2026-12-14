import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect, vi } from 'vitest';
import { AuthModal } from '../src/components/AuthModal';
import { ProfileSettingsModal } from '../src/components/ProfileSettingsModal';
import { UserAvatarBadge } from '../src/components/UserAvatarBadge';
import { AuthProvider } from '../src/context/AuthContext';
import { loadDeepExplanationByIdAsync, getCachedDeepExplanationById } from '../src/data/questionBankAdapter';

if (typeof window === 'undefined') {
  (globalThis as any).window = {
    location: { hash: '' },
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    scrollTo: vi.fn(),
    document: { body: { style: {} } },
  };
}

describe('CTK Membership Upgrade & Lazy Question Chunk Tests', () => {
  it('renders gender, optional birthday, password strength checklist, and Email OTP controls across register steps', () => {
    const step1Html = renderToStaticMarkup(
      <AuthProvider>
        <AuthModal isOpen={true} mode="register" initialRegisterStep={1} onClose={vi.fn()} />
      </AuthProvider>
    );
    expect(step1Html).toContain('性別');
    expect(step1Html).toContain('生日（選填）');

    const step2Html = renderToStaticMarkup(
      <AuthProvider>
        <AuthModal isOpen={true} mode="register" initialRegisterStep={2} onClose={vi.fn()} />
      </AuthProvider>
    );
    expect(step2Html).toContain('至少 9 碼，含大寫、小寫英文字母與數字');

    const step3Html = renderToStaticMarkup(
      <AuthProvider>
        <AuthModal isOpen={true} mode="register" initialRegisterStep={3} onClose={vi.fn()} />
      </AuthProvider>
    );
    expect(step3Html).toContain('寄送驗證碼');
  });

  it('renders ProfileSettingsModal with sensitive verification, avatar presets, dual-OTP email change, and password tabs', () => {
    const html = renderToStaticMarkup(
      <ProfileSettingsModal
        isOpen={true}
        user={{
          id: 'u-1',
          email: 'member@school.edu.tw',
          displayName: '林同學',
          gender: 'FEMALE',
          birthday: '2005-08-19',
          avatarType: 'PRESET',
          avatarPresetId: 'preset-mentor',
          roles: ['STUDENT'],
        }}
        onClose={vi.fn()}
        onProfileUpdated={vi.fn()}
      />
    );
    expect(html).toContain('基本資料');
    expect(html).toContain('個人頭像');
    expect(html).toContain('更換信箱');
    expect(html).toContain('變更密碼');
    expect(html).toContain('發送驗證碼');
    expect(html).toContain('驗證並更新身分資料');
  });

  it('renders preset and uploaded UserAvatarBadge safely with lazy image loading', () => {
    const presetHtml = renderToStaticMarkup(
      <UserAvatarBadge avatarType="PRESET" avatarPresetId="preset-coder" displayName="Coder" size={32} />
    );
    expect(presetHtml).toContain('&lt;/&gt;');

    const imgHtml = renderToStaticMarkup(
      <UserAvatarBadge avatarType="UPLOAD" avatarUrl="/api/student/avatar/file/u1--abc.png" displayName="Alice" size={32} />
    );
    expect(imgHtml).toContain('<img');
    expect(imgHtml).toContain('loading="lazy"');
  });

  it('loads deep explanation chunks on demand via code-split JSON and populates LRU cache', async () => {
    const loaded = await loadDeepExplanationByIdAsync('q17300-04-001');
    expect(loaded).toBeDefined();
    expect(loaded?.questionId).toBe('q17300-04-001');
    expect(getCachedDeepExplanationById('q17300-04-001')?.questionId).toBe('q17300-04-001');
  });
});
