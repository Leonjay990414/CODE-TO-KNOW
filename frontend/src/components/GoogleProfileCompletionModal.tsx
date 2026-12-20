import React, { useEffect, useState } from 'react';
import { UserCheck, AlertCircle, CheckCircle2 } from 'lucide-react';
import { authApi } from '../services/api';
import { useAuth } from '../context/AuthContext';

export const GoogleProfileCompletionModal: React.FC = () => {
  const { user, refreshUser, logout } = useAuth();
  const [displayName, setDisplayName] = useState('');
  const [nickname, setNickname] = useState('');
  const [birthday, setBirthday] = useState('');
  const [gender, setGender] = useState<'MALE' | 'FEMALE' | 'UNDISCLOSED'>('UNDISCLOSED');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [doneMsg, setDoneMsg] = useState<string | null>(null);

  const needsOnboarding = Boolean(
    user &&
      !user.mustChangePassword &&
      user.googleLinked &&
      user.hasLocalPassword === false &&
      (!user.birthday || !user.profile?.nickname)
  );

  useEffect(() => {
    if (!needsOnboarding || !user) return;
    setDisplayName(user.displayName || '');
    setNickname(user.profile?.nickname || '');
    setBirthday(user.birthday ? String(user.birthday).slice(0, 10) : '');
    setGender((user.gender as 'MALE' | 'FEMALE' | 'UNDISCLOSED') || 'UNDISCLOSED');
    setErrorMsg(null);
    setDoneMsg(null);
  }, [needsOnboarding, user?.id]);

  if (!needsOnboarding || !user) {
    return null;
  }

  const todayIso = new Date().toISOString().slice(0, 10);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const trimmedName = displayName.trim();
    const trimmedNick = nickname.trim();

    if (trimmedName.length < 2 || trimmedName.length > 4) {
      setErrorMsg('真實姓名長度需為 2 至 4 個字元（若 Google 帳號姓名格式不同，請直接修改；國際姓名可填寫簡稱或向教師申請協助）。');
      return;
    }
    if (!trimmedNick || trimmedNick.length > 50) {
      setErrorMsg('請設定您的顯示暱稱（1 至 50 個字元，與真實姓名分開保存）。');
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(birthday) || birthday > todayIso) {
      setErrorMsg('請選擇有效的出生年月日，且不可為未來日期。');
      return;
    }

    setSubmitting(true);
    try {
      const res = await authApi.completeOnboardingProfile({
        displayName: trimmedName,
        nickname: trimmedNick,
        birthday,
        gender,
      });
      if (res.success) {
        setDoneMsg('基本資料已儲存完成，正在進入碼上學平台...');
        await refreshUser();
      } else {
        setErrorMsg(res.error?.message || '儲存基本資料失敗，請檢查輸入內容。');
      }
    } catch {
      setErrorMsg('無法連線至伺服器，請稍後再試。');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="ctk-google-onboarding-title"
      data-testid="google-profile-completion-modal"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1290,
        backgroundColor: 'rgba(15, 23, 42, 0.68)',
        backdropFilter: 'blur(6px)',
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
          maxWidth: '480px',
          backgroundColor: 'rgba(255, 255, 255, 0.96)',
          borderRadius: 'var(--radius-glass-xl, 28px)',
          padding: '24px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '12px' }}>
          <div style={{ padding: '8px', borderRadius: '10px', backgroundColor: '#EDF3F7', color: '#3E5361' }}>
            <UserCheck size={20} />
          </div>
          <div>
            <h2 id="ctk-google-onboarding-title" style={{ margin: 0, fontSize: '18px', fontWeight: 800, color: '#26343D' }}>
              完成 Google 會員基本資料
            </h2>
            <div style={{ fontSize: '12px', color: '#64748B' }}>
              已通過 Google 驗證：{user.email}（免設本平台帳號、密碼與 OTP）
            </div>
          </div>
        </div>

        <p style={{ fontSize: '13px', color: '#475569', lineHeight: 1.6, margin: '0 0 14px' }}>
          首次使用 Google 登入已自動建立會員帳號。請確認或修正以下基本資料，完成後下次登入將不再重複詢問。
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
            <AlertCircle size={15} />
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
            <label htmlFor="go-real-name" style={{ display: 'block', fontSize: '12px', fontWeight: 700, marginBottom: '4px' }}>
              1. 真實姓名（2–4 字，已帶入 Google 姓名，可直接修改） <span style={{ color: '#DC2626' }}>*</span>
            </label>
            <input
              id="go-real-name"
              data-testid="onboarding-real-name"
              type="text"
              required
              maxLength={4}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="例如：王小明"
              style={{ width: '100%', padding: '9px 10px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13px', boxSizing: 'border-box' }}
            />
          </div>

          <div>
            <label htmlFor="go-nickname" style={{ display: 'block', fontSize: '12px', fontWeight: 700, marginBottom: '4px' }}>
              2. 暱稱（自行設定，不限 2–4 字，不會覆蓋真實姓名） <span style={{ color: '#DC2626' }}>*</span>
            </label>
            <input
              id="go-nickname"
              data-testid="onboarding-nickname"
              type="text"
              required
              maxLength={50}
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              placeholder="例如：程式小達人"
              style={{ width: '100%', padding: '9px 10px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13px', boxSizing: 'border-box' }}
            />
          </div>

          <div>
            <label htmlFor="go-birthday" style={{ display: 'block', fontSize: '12px', fontWeight: 700, marginBottom: '4px' }}>
              3. 出生年月日 <span style={{ color: '#DC2626' }}>*</span>
            </label>
            <input
              id="go-birthday"
              data-testid="onboarding-birthday"
              type="date"
              required
              max={todayIso}
              min="1900-01-01"
              value={birthday}
              onChange={(e) => setBirthday(e.target.value)}
              style={{ width: '100%', padding: '9px 10px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13px', boxSizing: 'border-box' }}
            />
          </div>

          <div>
            <label htmlFor="go-gender" style={{ display: 'block', fontSize: '12px', fontWeight: 700, marginBottom: '4px' }}>
              4. 性別 <span style={{ color: '#DC2626' }}>*</span>
            </label>
            <select
              id="go-gender"
              data-testid="onboarding-gender"
              value={gender}
              onChange={(e) => setGender(e.target.value as 'MALE' | 'FEMALE' | 'UNDISCLOSED')}
              style={{ width: '100%', padding: '9px 10px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13px', backgroundColor: '#FFFFFF', boxSizing: 'border-box' }}
            >
              <option value="UNDISCLOSED">不公開</option>
              <option value="MALE">男</option>
              <option value="FEMALE">女</option>
            </select>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '6px', gap: '8px' }}>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => void logout()}>
              登出
            </button>
            <button
              type="submit"
              data-testid="onboarding-submit-btn"
              className="btn btn-primary btn-sm"
              disabled={submitting}
            >
              {submitting ? '儲存中...' : '完成資料並進入平台'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
