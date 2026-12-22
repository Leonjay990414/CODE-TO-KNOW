import React, { useState } from 'react';
import { useAuth, useRouter } from '../../app/providers';
import { apiRequest } from '../../lib/api';
import { Badge, Button, ErrorState, GlassCard, Input } from '../../components/ui/Primitives';
import { StepProgressBar } from '../../components/ui/MotionPrimitives';
import { ZhiqLogo } from '../../components/ui/ZhiqLogo';

export const AuthPage: React.FC<{ initialMode: 'login' | 'register' }> = ({ initialMode }) => {
  const { navigate } = useRouter();
  const { refreshUser } = useAuth();
  const [mode, setMode] = useState<'login' | 'register' | 'verify' | 'forgot'>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [nickname, setNickname] = useState('');
  const [legalName, setLegalName] = useState('');
  const [altNameOk, setAltNameOk] = useState(false);
  const [requestedRole, setRequestedRole] = useState<'LEARNER' | 'EDUCATOR'>('LEARNER');
  const [otp, setOtp] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await apiRequest('/api/v1/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      await refreshUser();
      navigate('/learning');
    } catch (err: any) {
      setError(err.message || '登入失敗');
    } finally {
      setBusy(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await apiRequest('/api/v1/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          email,
          password,
          nickname,
          legalName: legalName || undefined,
          alternativeNameVerified: altNameOk,
          requestedRole,
        }),
      });
      setNotice('註冊成功！請輸入寄送至您信箱的 6 位數驗證碼（本地測試模式請於伺服器日誌查收）。');
      setMode('verify');
    } catch (err: any) {
      setError(err.message || '註冊失敗');
    } finally {
      setBusy(false);
    }
  };

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await apiRequest('/api/v1/auth/verify-email', {
        method: 'POST',
        body: JSON.stringify({ email, code: otp }),
      });
      setNotice('Email 驗證完成，請登入！');
      setMode('login');
    } catch (err: any) {
      setError(err.message || '驗證碼錯誤');
    } finally {
      setBusy(false);
    }
  };

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await apiRequest('/api/v1/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email }),
      });
      setNotice('若該信箱存在，已寄送密碼重設指引。');
    } catch (err: any) {
      setError(err.message || '發送失敗');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ maxWidth: 460, margin: '12px auto' }}>
      <GlassCard style={{ padding: 28, display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <ZhiqLogo size="sm" />
          <Badge tone="sky">
            {mode === 'login' ? '會員登入' : mode === 'register' ? '建立帳號' : mode === 'verify' ? '信箱驗證' : '重設密碼'}
          </Badge>
        </div>

        {(mode === 'register' || mode === 'verify') && (
          <StepProgressBar
            steps={['填寫註冊資料', '信箱驗證碼確認', '開始使用 ZHIQ']}
            currentStep={mode === 'register' ? 0 : 1}
          />
        )}

        {error && <ErrorState message={error} />}
        {notice && (
          <div style={{ padding: 12, borderRadius: 12, background: '#DFF1E8', color: '#245842', fontSize: 13 }}>
            {notice}
          </div>
        )}

        {mode === 'login' && (
          <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <label style={{ fontSize: 13 }}>
              電子郵件
              <Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
            </label>
            <label style={{ fontSize: 13 }}>
              密碼
              <Input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} />
            </label>
            <Button type="submit" disabled={busy}>
              {busy ? '登入中...' : '登入知趣 ZHIQ'}
            </Button>
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                window.location.href = '/api/v1/auth/google';
              }}
            >
              使用 Google OAuth 登入
            </Button>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
              <button type="button" onClick={() => setMode('register')} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#344653', textDecoration: 'underline' }}>
                還沒有帳號？立即註冊
              </button>
              <button type="button" onClick={() => setMode('forgot')} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#81919B' }}>
                忘記密碼
              </button>
            </div>
          </form>
        )}

        {mode === 'register' && (
          <form onSubmit={handleRegister} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <label style={{ fontSize: 13 }}>
              電子郵件（支援任何有效網域）
              <Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
            </label>
            <label style={{ fontSize: 13 }}>
              密碼（至少 8 碼）
              <Input type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} />
            </label>
            <label style={{ fontSize: 13 }}>
              暱稱（中英文／數字）
              <Input required value={nickname} onChange={(e) => setNickname(e.target.value)} placeholder="例：知趣學習者" />
            </label>
            <label style={{ fontSize: 13 }}>
              法定姓名（選填，建議 2–4 個中文字）
              <Input value={legalName} onChange={(e) => setLegalName(e.target.value)} />
            </label>
            {legalName && !/^[\u4e00-\u9fa5]{2,4}$/.test(legalName.trim()) && (
              <label style={{ fontSize: 12, display: 'flex', gap: 6, alignItems: 'center' }}>
                <input type="checkbox" checked={altNameOk} onChange={(e) => setAltNameOk(e.target.checked)} />
                確認此為其他合法姓名（替代驗證）
              </label>
            )}
            <label style={{ fontSize: 13 }}>
              申請身分
              <select
                value={requestedRole}
                onChange={(e) => setRequestedRole(e.target.value as 'LEARNER' | 'EDUCATOR')}
                style={{ width: '100%', padding: '10px 12px', borderRadius: 12, border: '1px solid #DCEAF3' }}
              >
                <option value="LEARNER">學習者 (Learner)</option>
                <option value="EDUCATOR">教育者 (Educator，需經管理員審核)</option>
              </select>
            </label>
            <Button type="submit" disabled={busy}>
              {busy ? '建立中...' : '註冊並寄送驗證碼'}
            </Button>
            <button type="button" onClick={() => setMode('login')} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 13, color: '#344653' }}>
              已有帳號？返回登入
            </button>
          </form>
        )}

        {mode === 'verify' && (
          <form onSubmit={handleVerify} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <label style={{ fontSize: 13 }}>
              6 位數 Email 驗證碼
              <Input required pattern="\d{6}" value={otp} onChange={(e) => setOtp(e.target.value)} placeholder="123456" />
            </label>
            <Button type="submit" disabled={busy}>完成驗證</Button>
            <Button type="button" variant="ghost" onClick={() => setMode('login')}>返回登入</Button>
          </form>
        )}

        {mode === 'forgot' && (
          <form onSubmit={handleForgot} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <label style={{ fontSize: 13 }}>
              註冊電子郵件
              <Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
            </label>
            <Button type="submit" disabled={busy}>寄送重設指引</Button>
            <Button type="button" variant="ghost" onClick={() => setMode('login')}>返回登入</Button>
          </form>
        )}
      </GlassCard>
    </div>
  );
};
