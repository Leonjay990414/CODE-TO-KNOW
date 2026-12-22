import React, { useEffect, useState } from 'react';
import { useAuth, useRouter } from '../../app/providers';
import { apiRequest } from '../../lib/api';
import { Badge, Button, EmptyState, ErrorState, GlassCard, Input } from '../../components/ui/Primitives';

export const TeacherCenterPage: React.FC = () => {
  const { user } = useAuth();
  const { navigate } = useRouter();
  const [dash, setDash] = useState<any | null>(null);
  const [className, setClassName] = useState('');
  const [subject, setSubject] = useState('綜合學科');
  const [inviteCode, setInviteCode] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const isEducator = user && (user.role === 'ADMIN' || (user.role === 'EDUCATOR' && user.educatorStatus === 'APPROVED'));

  const loadTeacher = async () => {
    if (!isEducator) return;
    const data = await apiRequest('/api/v1/teacher/dashboard');
    setDash(data);
  };

  useEffect(() => {
    void loadTeacher();
  }, [user]);

  if (!user) {
    return (
      <EmptyState
        title="請先登入以使用班級與教師中心"
        description="學習者可輸入班級邀請碼加入班級；經審核之教育者可管理班級與指派作業。"
        action={<Button onClick={() => navigate('/login')}>前往登入</Button>}
      />
    );
  }

  const handleJoinClass = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    try {
      const res = await apiRequest<{ classroom: any }>('/api/v1/teacher/join', {
        method: 'POST',
        body: JSON.stringify({ code: inviteCode }),
      });
      setNotice(`已成功加入班級：${res.classroom.name}`);
      setInviteCode('');
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleCreateClass = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest('/api/v1/teacher/classes', {
      method: 'POST',
      body: JSON.stringify({ name: className, subject }),
    });
    setClassName('');
    await loadTeacher();
  };

  const handleCreateInvite = async (classId: string) => {
    const res = await apiRequest<{ invite: any }>(`/api/v1/teacher/classes/${classId}/invites`, {
      method: 'POST',
      body: JSON.stringify({ maxUses: 50 }),
    });
    setNotice(`已產生新邀請碼（7 天有效）：${res.invite.code}`);
    await loadTeacher();
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div>
        <Badge tone="sky">教師與班級中心</Badge>
        <h1 className="zhiq-page-title" style={{ marginTop: 8 }}>班級管理與邀請碼</h1>
      </div>

      {error && <ErrorState message={error} />}
      {notice && (
        <div style={{ padding: 12, borderRadius: 12, background: '#DFF1E8', color: '#245842', fontSize: 14 }}>
          {notice}
        </div>
      )}

      <GlassCard>
        <h3 style={{ margin: '0 0 10px' }}>學生加入班級</h3>
        <form onSubmit={handleJoinClass} style={{ display: 'flex', gap: 8, maxWidth: 420 }}>
          <Input placeholder="輸入班級邀請碼（例如：ZQ-XXXXXX）" value={inviteCode} onChange={(e) => setInviteCode(e.target.value)} />
          <Button type="submit" size="sm">加入班級</Button>
        </form>
      </GlassCard>

      {!isEducator ? (
        <GlassCard>
          <p className="zhiq-muted" style={{ margin: 0 }}>
            您目前的身分為 <strong>{user.role}</strong>（教育者審核狀態：{user.educatorStatus}）。僅經管理員核准之教育者可建立班級與指派作業。
          </p>
        </GlassCard>
      ) : (
        <>
          <GlassCard>
            <h3 style={{ margin: '0 0 10px' }}>建立新班級</h3>
            <form onSubmit={handleCreateClass} style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              <Input style={{ maxWidth: 260 }} placeholder="班級名稱" required value={className} onChange={(e) => setClassName(e.target.value)} />
              <Input style={{ maxWidth: 200 }} placeholder="學科" value={subject} onChange={(e) => setSubject(e.target.value)} />
              <Button type="submit">建立班級</Button>
            </form>
          </GlassCard>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 16 }}>
            {(dash?.classes || []).map((c: any) => (
              <GlassCard key={c.id}>
                <h3 style={{ margin: '0 0 6px' }}>{c.name}</h3>
                <p className="zhiq-muted" style={{ margin: '0 0 10px', fontSize: 13 }}>
                  {c.subject} · 成員 {c._count?.members || 0} 人 · 作業 {c._count?.assignments || 0} 份
                </p>
                <Button size="sm" variant="secondary" onClick={() => handleCreateInvite(c.id)}>
                  產生邀請碼
                </Button>
              </GlassCard>
            ))}
          </div>
        </>
      )}
    </div>
  );
};
