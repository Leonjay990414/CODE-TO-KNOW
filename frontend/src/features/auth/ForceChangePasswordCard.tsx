import React, { useState } from 'react';
import { useAuth, useRouter } from '../../app/providers';
import { apiRequest } from '../../lib/api';
import { Badge, Button, ErrorState, GlassCard, Input } from '../../components/ui/Primitives';
import { ZhiqLogo } from '../../components/ui/ZhiqLogo';

export const ForceChangePasswordCard: React.FC = () => {
  const { user, refreshUser, logout } = useAuth();
  const { navigate } = useRouter();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (newPassword !== confirmPassword) {
      setError('兩次輸入的新密碼不一致');
      return;
    }
    setBusy(true);
    try {
      await apiRequest('/api/v1/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      await refreshUser();
      navigate(user?.role === 'ADMIN' ? '/admin' : '/learning');
    } catch (err: any) {
      setError(err.message || '密碼變更失敗');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ maxWidth: 480, margin: '24px auto' }}>
      <GlassCard style={{ padding: 28, display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <ZhiqLogo size="sm" />
          <Badge tone="lavender">首次登入安全驗證</Badge>
        </div>

        <div>
          <h1 className="zhiq-section-title" style={{ marginBottom: 6 }}>
            請立即更換初始密碼
          </h1>
          <p className="zhiq-muted" style={{ margin: 0, fontSize: 13.5 }}>
            為保護帳號（<strong>{user?.email}</strong>）安全，首次使用一次性初始密碼登入後必須設定專屬高強度密碼（至少 12 碼，含大小寫英文、數字與符號），完成後即可進入系統。
          </p>
        </div>

        {error && <ErrorState message={error} />}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <label style={{ fontSize: 13 }}>
            目前初始密碼
            <Input
              type="password"
              required
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
            />
          </label>
          <label style={{ fontSize: 13 }}>
            設定新密碼（至少 12 字元，含大小寫、數字、符號）
            <Input
              type="password"
              required
              minLength={12}
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
          </label>
          <label style={{ fontSize: 13 }}>
            再次確認新密碼
            <Input
              type="password"
              required
              minLength={12}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
            />
          </label>
          <Button type="submit" disabled={busy}>
            {busy ? '更新中...' : '確認更新密碼並進入系統'}
          </Button>
          <Button type="button" variant="ghost" onClick={logout}>
            先登出帳號
          </Button>
        </form>
      </GlassCard>
    </div>
  );
};
