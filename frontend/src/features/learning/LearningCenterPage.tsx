import React, { useEffect, useRef, useState } from 'react';
import { useAuth, useRouter } from '../../app/providers';
import { apiRequest } from '../../lib/api';
import { Badge, Button, EmptyState, GlassCard, Input, Textarea } from '../../components/ui/Primitives';
import { AnimatedStatNumber, useZhiqFadeUp } from '../../components/ui/MotionPrimitives';

export const LearningCenterPage: React.FC = () => {
  const { user } = useAuth();
  const { navigate } = useRouter();
  const rootRef = useRef<HTMLDivElement>(null);
  const [dash, setDash] = useState<any | null>(null);
  const [notes, setNotes] = useState<any[]>([]);
  const [noteTitle, setNoteTitle] = useState('');
  const [noteContent, setNoteContent] = useState('');
  const [searchQ, setSearchQ] = useState('');
  const [searchResult, setSearchResult] = useState<any | null>(null);

  useZhiqFadeUp(rootRef, [user?.id]);

  const loadAll = async () => {
    const [d, n] = await Promise.all([
      apiRequest('/api/v1/learning/dashboard'),
      apiRequest<{ notes: any[] }>('/api/v1/learning/notes'),
    ]);
    setDash(d);
    setNotes(n.notes);
  };

  useEffect(() => {
    if (user) void loadAll();
  }, [user]);

  if (!user) {
    return (
      <EmptyState
        title="請先登入進入個人學習中心"
        description="檢視今日學習進度、筆記、學習計畫、待複習錯題與匯出學習紀錄。"
        action={<Button onClick={() => navigate('/login')}>前往登入</Button>}
      />
    );
  }

  const addNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteTitle.trim() || !noteContent.trim()) return;
    await apiRequest('/api/v1/learning/notes', {
      method: 'POST',
      body: JSON.stringify({ title: noteTitle, content: noteContent }),
    });
    setNoteTitle('');
    setNoteContent('');
    await loadAll();
  };

  const runSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await apiRequest(`/api/v1/learning/search?q=${encodeURIComponent(searchQ)}`);
    setSearchResult(res);
  };

  const exportLearningData = async () => {
    const data = await apiRequest('/api/v1/learning/export');
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `zhiq-learning-export-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div ref={rootRef} style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      <div data-animate="fade-up" style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, alignItems: 'center' }}>
        <div>
          <Badge tone="mint">個人學習中心</Badge>
          <h1 className="zhiq-page-title" style={{ marginTop: 6 }}>歡迎回來，{user.nickname}</h1>
        </div>
        <Button size="sm" variant="secondary" onClick={exportLearningData}>匯出學習成果 JSON</Button>
      </div>

      <div className="bento-grid">
        <GlassCard data-animate="fade-up" className="col-span-3" style={{ background: 'var(--brand-glacier)' }}>
          <div className="zhiq-muted" style={{ fontSize: 13 }}>完成練習次數</div>
          <AnimatedStatNumber value={dash?.practiceSessions ?? 0} />
        </GlassCard>
        <GlassCard data-animate="fade-up" className="col-span-3" style={{ background: 'var(--brand-mint)' }}>
          <div className="zhiq-muted" style={{ fontSize: 13 }}>累計答對題數</div>
          <AnimatedStatNumber value={dash?.totalCorrectQuestions ?? 0} />
        </GlassCard>
        <GlassCard data-animate="fade-up" className="col-span-3" style={{ background: 'var(--accent-peach)' }}>
          <div className="zhiq-muted" style={{ fontSize: 13 }}>今日待複習錯題</div>
          <AnimatedStatNumber value={dash?.wrongDueCount ?? 0} />
        </GlassCard>
        <GlassCard data-animate="fade-up" className="col-span-3" style={{ background: 'var(--brand-lavender)' }}>
          <div className="zhiq-muted" style={{ fontSize: 13 }}>個人筆記數</div>
          <AnimatedStatNumber value={dash?.notesCount ?? 0} />
        </GlassCard>
      </div>

      <GlassCard data-animate="fade-up">
        <h3 style={{ margin: '0 0 10px' }}>全站個人內容搜尋</h3>
        <form onSubmit={runSearch} style={{ display: 'flex', gap: 8 }}>
          <Input placeholder="搜尋我的教材、題庫、筆記、知識節點" value={searchQ} onChange={(e) => setSearchQ(e.target.value)} />
          <Button type="submit" size="sm">搜尋</Button>
        </form>
        {searchResult && (
          <div style={{ marginTop: 10, fontSize: 13 }} className="zhiq-muted">
            找到教材 {searchResult.materials.length}、題庫 {searchResult.banks.length}、筆記 {searchResult.notes.length}、知識節點 {searchResult.nodes.length}
          </div>
        )}
      </GlassCard>

      <div className="bento-grid">
        <GlassCard data-animate="fade-up" className="col-span-6">
          <h3 style={{ margin: '0 0 10px' }}>新增學習筆記</h3>
          <form onSubmit={addNote} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <Input placeholder="筆記標題" required value={noteTitle} onChange={(e) => setNoteTitle(e.target.value)} />
            <Textarea rows={4} placeholder="Markdown 重點摘要..." required value={noteContent} onChange={(e) => setNoteContent(e.target.value)} />
            <Button type="submit">儲存筆記</Button>
          </form>
        </GlassCard>

        <GlassCard data-animate="fade-up" className="col-span-6">
          <h3 style={{ margin: '0 0 10px' }}>我的筆記 ({notes.length})</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {notes.map((n) => (
              <div key={n.id} style={{ padding: 12, borderRadius: 12, background: '#EFF5F8' }}>
                <strong>{n.title}</strong>
                <p className="zhiq-muted" style={{ margin: '4px 0 0', fontSize: 13 }}>{n.content}</p>
              </div>
            ))}
          </div>
        </GlassCard>
      </div>
    </div>
  );
};
