import React, { useEffect, useState } from 'react';
import { useAuth, useRouter } from '../../app/providers';
import { apiRequest } from '../../lib/api';
import { Badge, Button, EmptyState, GlassCard, Input } from '../../components/ui/Primitives';

export const KnowledgeMapPage: React.FC = () => {
  const { user } = useAuth();
  const { navigate } = useRouter();
  const [nodes, setNodes] = useState<any[]>([]);
  const [selected, setSelected] = useState<any | null>(null);
  const [newTitle, setNewTitle] = useState('');

  const loadMap = async () => {
    const data = await apiRequest<{ nodes: any[]; edges: any[] }>('/api/v1/knowledge-map');
    setNodes(data.nodes);
    if (data.nodes[0] && !selected) setSelected(data.nodes[0]);
  };

  useEffect(() => {
    if (user) void loadMap();
  }, [user]);

  if (!user) {
    return (
      <EmptyState
        title="請先登入以檢視個人知識地圖"
        description="系統會依據您的題庫章節與練習正確率自動更新每個知識節點的掌握度。"
        action={<Button onClick={() => navigate('/login')}>前往登入</Button>}
      />
    );
  }

  const addNode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    await apiRequest('/api/v1/knowledge-map/nodes', {
      method: 'POST',
      body: JSON.stringify({ title: newTitle, category: '自訂概念' }),
    });
    setNewTitle('');
    await loadMap();
  };

  const levelColor = (level: string) => {
    if (level === 'PROFICIENT' || level === 'BASIC') return '#DFF1E8';
    if (level === 'LEARNING') return '#DCEAF3';
    if (level === 'NEEDS_REVIEW') return '#FEE2E2';
    return '#EFF5F8';
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div>
        <Badge tone="sky">AI 個人知識地圖</Badge>
        <h1 className="zhiq-page-title" style={{ marginTop: 8 }}>知識節點與掌握度圖譜</h1>
      </div>

      <form onSubmit={addNode} style={{ display: 'flex', gap: 8, maxWidth: 420 }}>
        <Input placeholder="新增知識概念節點" value={newTitle} onChange={(e) => setNewTitle(e.target.value)} />
        <Button type="submit" size="sm">新增</Button>
      </form>

      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 16 }}>
        <GlassCard style={{ minHeight: 300 }}>
          {nodes.length === 0 ? (
            <p className="zhiq-muted">目前尚無知識節點，請先建立題庫或手動新增節點。</p>
          ) : (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
              {nodes.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => setSelected(n)}
                  style={{
                    padding: '12px 16px',
                    borderRadius: 16,
                    border: selected?.id === n.id ? '2px solid #344653' : '1px solid #B9D8E8',
                    backgroundColor: levelColor(n.mastery?.level || 'UNLEARNED'),
                    cursor: 'pointer',
                    textAlign: 'left',
                  }}
                >
                  <div style={{ fontWeight: 700, fontSize: 14 }}>{n.title}</div>
                  <div className="zhiq-muted" style={{ fontSize: 12 }}>
                    {n.mastery?.level || 'UNLEARNED'} · {Math.round(n.mastery?.score || 0)}%
                  </div>
                </button>
              ))}
            </div>
          )}
        </GlassCard>

        <GlassCard>
          <h3 style={{ margin: '0 0 10px' }}>節點詳細資訊</h3>
          {selected ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 14 }}>
              <strong>{selected.title}</strong>
              <Badge tone="neutral">{selected.category}</Badge>
              <p className="zhiq-muted" style={{ margin: 0 }}>{selected.description || '暫無補充說明'}</p>
              <div>掌握程度：{selected.mastery?.level || 'UNLEARNED'} ({Math.round(selected.mastery?.score || 0)}%)</div>
              <Button size="sm" variant="secondary" onClick={() => navigate('/practice')}>
                進入相關練習
              </Button>
            </div>
          ) : (
            <p className="zhiq-muted">點選左側任一知識節點查看詳情。</p>
          )}
        </GlassCard>
      </div>
    </div>
  );
};
