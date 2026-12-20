import React, { useState } from 'react';
import { KeyRound, ShieldAlert, CheckCircle2 } from 'lucide-react';
import { authApi } from '../services/api';
import { useAuth } from '../context/AuthContext';

export const MustChangePasswordModal: React.FC = () => {
  const { user, refreshUser, logout } = useAuth();
  const [newEmail, setNewEmail] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [doneMsg, setDoneMsg] = useState<string | null>(null);

  if (!user || !user.mustChangePassword) {
    return null;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!currentPassword) {
      setErrorMsg('請輸入目前使用的一次性初始密碼');
      return;
    }
    if (
      newPassword.length < 9 ||
      !/[A-Z]/.test(newPassword) ||
      !/[a-z]/.test(newPassword) ||
      !/[0-9]/.test(newPassword)
    ) {
      setErrorMsg('新密碼長度至少需 9 個字元，且必須包含英文大寫、小寫與數字（可含特殊符號）');
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg('兩次輸入的新密碼不一致');
      return;
    }
    if (newPassword === currentPassword) {
      setErrorMsg('新密碼不可與初始密碼相同');
      return;
    }

    const trimmedNewEmail = newEmail.trim().toLowerCase();
    if (trimmedNewEmail && !/^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$/.test(trimmedNewEmail)) {
      setErrorMsg('請輸入有效的電子郵件帳號格式（若不更換帳號請留空）');
      return;
    }

    setSubmitting(true);
    try {
      const res = await authApi.changePassword({
        currentPassword,
        newPassword,
        ...(trimmedNewEmail && trimmedNewEmail !== user.email.toLowerCase()
          ? { newEmail: trimmedNewEmail }
          : {}),
      });
      if (res.success) {
        setDoneMsg('管理員帳號與密碼已安全更新並完成首次輪替，正在進入管理系統...');
        await refreshUser();
      } else {
        setErrorMsg(res.error?.message || '密碼更換失敗，請確認密碼格式與目前密碼');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '變更密碼請求失敗');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="ctk-must-change-pw-title"
      data-testid="must-change-password-modal"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1300,
        backgroundColor: 'rgba(15, 23, 42, 0.72)',
        backdropFilter: 'blur(4px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px',
      }}
    >
      <div
        className="card ctk-glass-panel ctk-modal-panel-enter"
        style={{
          width: '100%',
          maxWidth: '460px',
          backgroundColor: 'rgba(255, 255, 255, 0.94)',
          borderRadius: 'var(--radius-glass-xl, 32px)',
          padding: '24px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '12px' }}>
          <div style={{ padding: '8px', borderRadius: '10px', backgroundColor: '#FAF5EB', color: '#7C663D' }}>
            <KeyRound size={20} />
          </div>
          <div>
            <h2 id="ctk-must-change-pw-title" style={{ margin: 0, fontSize: '18px', fontWeight: 800, color: '#26343D' }}>
              請立即更換一次性初始密碼
            </h2>
            <div style={{ fontSize: '12px', color: '#64748B' }}>
              登入帳號：{user.email}
            </div>
          </div>
        </div>

        <p style={{ fontSize: '13px', color: '#475569', lineHeight: 1.65, margin: '0 0 16px' }}>
          此帳號使用本機安全流程產生的初始密碼首次登入。為保護管理後台與資料庫存取安全，請立即設定屬於您自己的新密碼。
        </p>

        {errorMsg && (
          <div
            role="alert"
            style={{
              marginBottom: '12px',
              padding: '10px 12px',
              borderRadius: '8px',
              backgroundColor: '#FEF2F2',
              border: '1px solid #FECACA',
              color: '#991B1B',
              fontSize: '12px',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
            }}
          >
            <ShieldAlert size={15} />
            <span>{errorMsg}</span>
          </div>
        )}

        {doneMsg && (
          <div
            style={{
              marginBottom: '12px',
              padding: '10px 12px',
              borderRadius: '8px',
              backgroundColor: '#ECFDF5',
              border: '1px solid #A7F3D0',
              color: '#065F46',
              fontSize: '12px',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
            }}
          >
            <CheckCircle2 size={15} />
            <span>{doneMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div>
            <label htmlFor="mc-new-email" style={{ display: 'block', fontSize: '12px', fontWeight: 700, marginBottom: '4px' }}>
              新管理員登入帳號（Email，選填；留空則沿用目前帳號）
            </label>
            <input
              id="mc-new-email"
              data-testid="must-change-new-email"
              type="email"
              autoComplete="email"
              placeholder={user.email}
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              style={{ width: '100%', padding: '9px 10px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13px', boxSizing: 'border-box' }}
            />
          </div>

          <div>
            <label htmlFor="mc-cur-pw" style={{ display: 'block', fontSize: '12px', fontWeight: 700, marginBottom: '4px' }}>
              目前一次性初始密碼
            </label>
            <input
              id="mc-cur-pw"
              type="password"
              required
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              style={{ width: '100%', padding: '9px 10px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13px', boxSizing: 'border-box' }}
            />
          </div>

          <div>
            <label htmlFor="mc-new-pw" style={{ display: 'block', fontSize: '12px', fontWeight: 700, marginBottom: '4px' }}>
              新密碼（至少 9 碼，必須包含英文大寫、小寫與數字）
            </label>
            <input
              id="mc-new-pw"
              type="password"
              required
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              style={{ width: '100%', padding: '9px 10px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13px', boxSizing: 'border-box' }}
            />
          </div>

          <div>
            <label htmlFor="mc-confirm-pw" style={{ display: 'block', fontSize: '12px', fontWeight: 700, marginBottom: '4px' }}>
              再次確認新密碼
            </label>
            <input
              id="mc-confirm-pw"
              type="password"
              required
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              style={{ width: '100%', padding: '9px 10px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13px', boxSizing: 'border-box' }}
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '6px', gap: '8px' }}>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => void logout()}>
              登出返回
            </button>
            <button type="submit" className="btn btn-primary btn-sm" disabled={submitting} data-testid="must-change-pw-submit">
              {submitting ? '更新中...' : '確認更新密碼並繼續'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
