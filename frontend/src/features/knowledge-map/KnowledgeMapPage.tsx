import React, { useEffect, useState } from 'react';
import { ZoomIn, ZoomOut } from 'lucide-react';
import { useAuth, useRouter } from '../../app/providers';
import { apiRequest } from '../../lib/api';
import { Badge, Button, EmptyState, GlassCard, Input } from '../../components/ui/Primitives';

export const KnowledgeMapPage: React.FC = () => {
  const { user } = useAuth();
  const { navigate } = useRouter();
  const [nodes, setNodes] = useState<any[]>([]);
  const [edges, setEdges] = useState<any[]>([]);
  const [selected, setSelected] = useState<any | null>(null);
  const [newTitle, setNewTitle] = useState('');
  const [filter, setFilter] = useState('');
  const [zoom, setZoom] = useState(1);

  const loadMap = async () => {
    const data = await apiRequest<{ nodes: any[]; edges: any[] }>('/api/v1/knowledge-map');
    setNodes(data.nodes);
    setEdges(data.edges || []);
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

  const filteredNodes = nodes.filter((n) =>
    n.title.toLowerCase().includes(filter.trim().toLowerCase())
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
        <div>
          <Badge tone="sky">AI 個人知識地圖</Badge>
          <h1 className="zhiq-page-title" style={{ marginTop: 6 }}>互動式知識節點與掌握度圖譜</h1>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <Button size="sm" variant="ghost" onClick={() => setZoom((z) => Math.max(0.7, Number((z - 0.1).toFixed(1))))}><ZoomOut size={14} /></Button>
          <Badge tone="neutral">{Math.round(zoom * 100)}%</Badge>
          <Button size="sm" variant="ghost" onClick={() => setZoom((z) => Math.min(1.5, Number((z + 0.1).toFixed(1))))}><ZoomIn size={14} /></Button>
        </div>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
        <form onSubmit={addNode} style={{ display: 'flex', gap: 8, flex: '1 1 300px', maxWidth: 420 }}>
          <Input placeholder="新增知識概念節點" value={newTitle} onChange={(e) => setNewTitle(e.target.value)} />
          <Button type="submit" size="sm">新增</Button>
        </form>
        <Input style={{ maxWidth: 260 }} placeholder="篩選概念節點..." value={filter} onChange={(e) => setFilter(e.target.value)} />
      </div>

      <div className="bento-grid">
        <GlassCard className="col-span-8" style={{ minHeight: 340, overflow: 'auto' }}>
          {filteredNodes.length === 0 ? (
            <p className="zhiq-muted">目前尚無符合條件的知識節點，請先建立題庫或手動新增節點。</p>
          ) : (
            <div style={{ transform: `scale(${zoom})`, transformOrigin: 'top left', transition: 'transform 150ms ease' }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14 }}>
                {filteredNodes.map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => setSelected(n)}
                    style={{
                      padding: '14px 18px',
                      borderRadius: 18,
                      border: selected?.id === n.id ? '2px solid #344653' : '1px solid #B9D8E8',
                      backgroundColor: levelColor(n.mastery?.level || 'UNLEARNED'),
                      cursor: 'pointer',
                      textAlign: 'left',
                      minWidth: 160,
                    }}
                  >
                    <div style={{ fontWeight: 700, fontSize: 15 }}>{n.title}</div>
                    <div className="zhiq-muted" style={{ fontSize: 12.5, marginTop: 4 }}>
                      {n.mastery?.level || 'UNLEARNED'} · {Math.round(n.mastery?.score || 0)}%
                    </div>
                  </button>
                ))}
              </div>
              {edges.length > 0 && (
                <p className="zhiq-muted" style={{ fontSize: 12, marginTop: 16 }}>
                  知識關聯連線數：{edges.length}
                </p>
              )}
            </div>
          )}
        </GlassCard>

        <GlassCard className="col-span-4">
          <h3 style={{ margin: '0 0 10px' }}>節點詳細資訊</h3>
          {selected ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: 14 }}>
              <strong style={{ fontSize: 17 }}>{selected.title}</strong>
              <div><Badge tone="neutral">{selected.category}</Badge></div>
              <p className="zhiq-muted" style={{ margin: 0 }}>{selected.description || '暫無補充說明'}</p>
              <div>掌握程度：{selected.mastery?.level || 'UNLEARNED'} ({Math.round(selected.mastery?.score || 0)}%)</div>
              <div>練習次數：{selected.mastery?.practiceCount || 0}</div>
              <Button size="sm" variant="secondary" onClick={() => navigate('/practice')}>
                一鍵進入練習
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
