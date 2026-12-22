import React, { useEffect, useState } from 'react';
import { useAuth } from '../../app/providers';
import { apiRequest } from '../../lib/api';
import { Badge, Button, EmptyState, ErrorState, GlassCard } from '../../components/ui/Primitives';

export const AdminCenterPage: React.FC = () => {
  const { user } = useAuth();
  const [dash, setDash] = useState<any | null>(null);
  const [users, setUsers] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);

  const loadAdmin = async () => {
    setError(null);
    try {
      const [d, u] = await Promise.all([
        apiRequest('/api/v1/admin/dashboard'),
        apiRequest<{ users: any[] }>('/api/v1/admin/users'),
      ]);
      setDash(d);
      setUsers(u.users);
    } catch (err: any) {
      setError(err.message);
    }
  };

  useEffect(() => {
    if (user?.role === 'ADMIN') void loadAdmin();
  }, [user]);

  if (!user || user.role !== 'ADMIN') {
    return (
      <EmptyState
        title="需要管理員權限"
        description="此頁面受伺服器端 RBAC 保護，僅限 ADMIN 角色登入使用。"
      />
    );
  }

  const reviewEducator = async (id: string, decision: 'APPROVED' | 'REJECTED') => {
    await apiRequest(`/api/v1/admin/educators/${id}/review`, {
      method: 'POST',
      body: JSON.stringify({ decision }),
    });
    await loadAdmin();
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div>
        <Badge tone="lavender">管理員後台</Badge>
        <h1 className="zhiq-page-title" style={{ marginTop: 8 }}>系統狀態、會員與稽核管理</h1>
      </div>

      {error && <ErrorState message={error} onRetry={loadAdmin} />}

      {dash && (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 12 }}>
            {Object.entries(dash.metrics).map(([k, v]) => (
              <GlassCard key={k}>
                <div className="zhiq-muted" style={{ fontSize: 12 }}>{k}</div>
                <div style={{ fontSize: 24, fontWeight: 700 }}>{String(v)}</div>
              </GlassCard>
            ))}
          </div>

          <GlassCard>
            <h3 style={{ margin: '0 0 10px' }}>外部整合與服務狀態</h3>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              <Badge tone={dash.database?.connected ? 'mint' : 'neutral'}>
                Database: {dash.database?.connected ? `CONNECTED (${dash.database.latencyMs}ms)` : 'DISCONNECTED'}
              </Badge>
              {Object.entries(dash.integrations || {}).map(([k, v]) => (
                <Badge key={k} tone={v === 'CONFIGURED' ? 'mint' : 'neutral'}>
                  {k}: {String(v)}
                </Badge>
              ))}
            </div>
          </GlassCard>
        </>
      )}

      <GlassCard>
        <h3 style={{ margin: '0 0 10px' }}>會員與教育者資格審核</h3>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {users.map((u) => (
            <div
              key={u.id}
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 8,
                padding: 10,
                borderRadius: 10,
                background: '#EFF5F8',
              }}
            >
              <div>
                <strong>{u.nickname}</strong> <span className="zhiq-muted">({u.email})</span>
                <div style={{ fontSize: 12 }}>角色：{u.role} · 教師審核：{u.educatorStatus}</div>
              </div>
              {u.educatorStatus === 'PENDING' && (
                <div style={{ display: 'flex', gap: 8 }}>
                  <Button size="sm" onClick={() => reviewEducator(u.id, 'APPROVED')}>核准教師</Button>
                  <Button size="sm" variant="danger" onClick={() => reviewEducator(u.id, 'REJECTED')}>拒絕</Button>
                </div>
              )}
            </div>
          ))}
        </div>
      </GlassCard>
    </div>
  );
};
