import React from 'react';
import fs from 'node:fs';
import path from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect, vi } from 'vitest';
import {
  AuthModal,
  computeRegisterProgressScale,
  validateRegisterStepOne,
  validateRegisterStepTwo,
  validateRegisterStepThreeFormat,
} from '../src/components/AuthModal';
import { AuthProvider } from '../src/context/AuthContext';

if (typeof window === 'undefined') {
  (globalThis as any).window = {
    location: { hash: '' },
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    scrollTo: vi.fn(),
    document: { body: { style: {} } },
  };
}

describe('AuthModal Diagnostic & Validation Suite (P08-SEC / P10-EML)', () => {
  it('renders null when isOpen is false', () => {
    const html = renderToStaticMarkup(
      <AuthProvider>
        <AuthModal isOpen={false} mode="login" onClose={vi.fn()} />
      </AuthProvider>
    );
    expect(html).toBe('');
  });

  it('renders accessible dialog container with role="dialog" and aria-labelledby when isOpen is true', () => {
    const html = renderToStaticMarkup(
      <AuthProvider>
        <AuthModal isOpen={true} mode="login" onClose={vi.fn()} />
      </AuthProvider>
    );

    expect(html).toContain('role="dialog"');
    expect(html).toContain('aria-modal="true"');
    expect(html).toContain('aria-labelledby="auth-modal-title"');
    expect(html).toContain('會員登入');
  });

  it('renders 4-step register progress bar (.on / .done / scaleX) and form controls across steps 1–4', () => {
    const step1Html = renderToStaticMarkup(
      <AuthProvider>
        <AuthModal isOpen={true} mode="register" initialRegisterStep={1} onClose={vi.fn()} />
      </AuthProvider>
    );
    expect(step1Html).toContain('註冊加入碼上學');
    expect(step1Html).toContain('ctk-auth-step-progress');
    expect(step1Html).toContain('--ctk-step-scale:0');
    expect(step1Html).toContain('aria-current="step"');
    expect(step1Html).toContain('我是學習者');
    expect(step1Html).toContain('我是教育者');
    expect(step1Html).toContain('真實姓名');
    expect(step1Html).toContain('暱稱');
    expect(step1Html).toContain('電子郵件');
    expect(step1Html).toContain('下一步：設定密碼');

    const step2Html = renderToStaticMarkup(
      <AuthProvider>
        <AuthModal isOpen={true} mode="register" initialRegisterStep={2} onClose={vi.fn()} />
      </AuthProvider>
    );
    expect(step2Html).toContain('--ctk-step-scale:0.3333');
    expect(step2Html).toContain('ctk-auth-step-check');
    expect(step2Html).toContain('密碼');
    expect(step2Html).toContain('確認密碼');
    expect(step2Html).toContain('上一步');
    expect(step2Html).toContain('下一步：信箱驗證');

    const step3Html = renderToStaticMarkup(
      <AuthProvider>
        <AuthModal isOpen={true} mode="register" initialRegisterStep={3} onClose={vi.fn()} />
      </AuthProvider>
    );
    expect(step3Html).toContain('--ctk-step-scale:0.6667');
    expect(step3Html).toContain('信箱 6 位數驗證碼');
    expect(step3Html).toContain('required=""');
    expect(step3Html).toContain('aria-required="true"');
    expect(step3Html).toContain('寄送驗證碼');
    expect(step3Html).toContain('下一步：確認資料');

    const step4Html = renderToStaticMarkup(
      <AuthProvider>
        <AuthModal isOpen={true} mode="register" initialRegisterStep={4} onClose={vi.fn()} />
      </AuthProvider>
    );
    expect(step4Html).toContain('--ctk-step-scale:1');
    expect(step4Html).toContain('註冊資料總覽確認');
    expect(step4Html).toContain('完成註冊 · 確認建立帳號');
  });

  it('validates per-step registration inputs, progress scaleX calculation, and reduced-motion CSS rules', () => {
    expect(computeRegisterProgressScale(1)).toBe(0);
    expect(computeRegisterProgressScale(2)).toBeCloseTo(0.3333, 3);
    expect(computeRegisterProgressScale(3)).toBeCloseTo(0.6667, 3);
    expect(computeRegisterProgressScale(4)).toBe(1);

    expect(validateRegisterStepOne({ displayName: 'A', email: 'ok@gmail.com' })).toContain('至少 2 個字元');
    expect(validateRegisterStepOne({ displayName: '王小明', email: 'bad-email' })).toContain('電子郵件');
    expect(validateRegisterStepOne({ displayName: '王小明', email: 'ok@gmail.com', birthday: '2005-03-01' })).toBeNull();

    expect(validateRegisterStepTwo({ password: 'weak', confirmPassword: 'weak' })).toContain('9 個字元');
    expect(validateRegisterStepTwo({ password: 'ValidPass9!', confirmPassword: 'Different9!' })).toContain('不一致');
    expect(validateRegisterStepTwo({ password: 'ValidPass9!', confirmPassword: 'ValidPass9!' })).toBeNull();

    expect(
      validateRegisterStepThreeFormat({ email: 'ok@gmail.com', registerOtp: '123', otpSentEmail: 'ok@gmail.com' })
    ).toContain('6 位數驗證碼');
    expect(
      validateRegisterStepThreeFormat({ email: 'ok@gmail.com', registerOtp: '123456', otpSentEmail: null })
    ).toContain('寄送驗證碼');
    expect(
      validateRegisterStepThreeFormat({ email: 'new@gmail.com', registerOtp: '123456', otpSentEmail: 'old@gmail.com' })
    ).toContain('變更了電子郵件');
    expect(
      validateRegisterStepThreeFormat({ email: 'ok@gmail.com', registerOtp: '123456', otpSentEmail: 'ok@gmail.com' })
    ).toBeNull();

    const motionCss = fs.readFileSync(
      path.resolve(process.cwd(), 'src/styles/motion.css'),
      'utf8'
    );
    expect(motionCss).toContain('.ctk-auth-step-track-fill');
    expect(motionCss).toContain('scaleX(var(--ctk-step-scale, 0))');
    expect(motionCss).toContain('ctkAuthCheckBounce');
    expect(motionCss).toContain('@media (prefers-reduced-motion: reduce)');
  });

  it('renders forgot password mode form elements', () => {
    const html = renderToStaticMarkup(
      <AuthProvider>
        <AuthModal isOpen={true} mode="forgot-password" onClose={vi.fn()} />
      </AuthProvider>
    );

    expect(html).toContain('密碼求助');
    expect(html).toContain('發送重設密碼說明');
    expect(html).toContain('返回登入');
  });

  it('renders reset password mode form elements with token and confirmation fields', () => {
    const html = renderToStaticMarkup(
      <AuthProvider>
        <AuthModal isOpen={true} mode="reset-password" onClose={vi.fn()} />
      </AuthProvider>
    );

    expect(html).toContain('安全重設');
    expect(html).toContain('重設代碼');
    expect(html).toContain('新密碼');
    expect(html).toContain('再次確認新密碼');
    expect(html).toContain('確認更新密碼');
  });
});
