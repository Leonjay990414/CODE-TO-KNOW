import React, { useEffect, useRef, useState } from 'react';
import { PanelLeftClose, PanelRightClose, Send, Sparkles } from 'lucide-react';
import { useAuth, useRouter } from '../../app/providers';
import { apiRequest } from '../../lib/api';
import { Badge, Button, EmptyState, ErrorState, GlassCard, Input } from '../../components/ui/Primitives';
import { useZhiqFadeUp, useChatMessagePop } from '../../components/ui/MotionPrimitives';

export const AiAssistantPage: React.FC = () => {
  const { user } = useAuth();
  const { navigate } = useRouter();
  const rootRef = useRef<HTMLDivElement>(null);
  const chatListRef = useRef<HTMLDivElement>(null);
  const [providers, setProviders] = useState<any[]>([]);
  const [materials, setMaterials] = useState<any[]>([]);
  const [conversations, setConversations] = useState<any[]>([]);
  const [activeConv, setActiveConv] = useState<any | null>(null);
  const [citations, setCitations] = useState<any[]>([]);
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showLeft, setShowLeft] = useState(true);
  const [showRight, setShowRight] = useState(true);
  const [mobileTab, setMobileTab] = useState<'chat' | 'sources' | 'notes'>('chat');

  useZhiqFadeUp(rootRef, [user?.id]);
  useChatMessagePop(chatListRef, activeConv?.messages?.length || 0);

  const loadInit = async () => {
    const [pData, cData, mData] = await Promise.all([
      apiRequest<{ providers: any[] }>('/api/v1/ai/providers'),
      apiRequest<{ conversations: any[] }>('/api/v1/ai/conversations'),
      apiRequest<{ materials: any[] }>('/api/v1/materials'),
    ]);
    setProviders(pData.providers);
    setConversations(cData.conversations);
    setMaterials(mData.materials);
    if (cData.conversations[0]) {
      const detail = await apiRequest<{ conversation: any }>(`/api/v1/ai/conversations/${cData.conversations[0].id}`);
      setActiveConv(detail.conversation);
    }
  };

  useEffect(() => {
    if (user) void loadInit();
  }, [user]);

  if (!user) {
    return (
      <EmptyState
        title="請先登入以使用三欄式 AI 學習工作室"
        description="登入後可結合個人教材進行多輪對話、查看 RAG 來源引用與整理重點筆記。"
        action={<Button onClick={() => navigate('/login')}>前往登入</Button>}
      />
    );
  }

  const createConversation = async () => {
    const res = await apiRequest<{ conversation: any }>('/api/v1/ai/conversations', {
      method: 'POST',
      body: JSON.stringify({ title: '新學習對話' }),
    });
    setConversations((prev) => [res.conversation, ...prev]);
    setActiveConv({ ...res.conversation, messages: [] });
    setCitations([]);
  };

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim()) return;
    setSending(true);
    setError(null);
    try {
      let targetId = activeConv?.id;
      if (!targetId) {
        const res = await apiRequest<{ conversation: any }>('/api/v1/ai/conversations', {
          method: 'POST',
          body: JSON.stringify({ title: message.slice(0, 20) }),
        });
        targetId = res.conversation.id;
        setActiveConv({ ...res.conversation, messages: [] });
      }
      const msgRes = await apiRequest<{ citations: any[] }>(`/api/v1/ai/conversations/${targetId}/messages`, {
        method: 'POST',
        body: JSON.stringify({ content: message, useRag: true }),
      });
      setCitations(msgRes.citations || []);
      setMessage('');
      const detail = await apiRequest<{ conversation: any }>(`/api/v1/ai/conversations/${targetId}`);
      setActiveConv(detail.conversation);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  };

  return (
    <div ref={rootRef} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div data-animate="fade-up" style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
        <div>
          <Badge tone="lavender"><Sparkles size={13} style={{ marginRight: 5 }} /> 三欄式 AI 學習工作室</Badge>
          <h1 className="zhiq-page-title" style={{ marginTop: 6 }}>教材 × AI 多輪對話 × 重點整理</h1>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          {providers.map((p) => (
            <Badge key={p.key} tone={p.status === 'READY' ? 'mint' : 'neutral'}>
              {p.displayName}: {p.status}
            </Badge>
          ))}
          <Button size="sm" variant="ghost" onClick={() => setShowLeft((v) => !v)}>
            <PanelLeftClose size={14} /> {showLeft ? '收合左欄' : '展開左欄'}
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setShowRight((v) => !v)}>
            <PanelRightClose size={14} /> {showRight ? '收合右欄' : '展開右欄'}
          </Button>
        </div>
      </div>

      {/* Mobile Tab Switcher */}
      <div className="zhiq-studio-mobile-tabs" style={{ gap: 8 }}>
        <Button size="sm" variant={mobileTab === 'sources' ? 'primary' : 'ghost'} onClick={() => setMobileTab('sources')}>教材來源</Button>
        <Button size="sm" variant={mobileTab === 'chat' ? 'primary' : 'ghost'} onClick={() => setMobileTab('chat')}>AI 對話</Button>
        <Button size="sm" variant={mobileTab === 'notes' ? 'primary' : 'ghost'} onClick={() => setMobileTab('notes')}>引用與摘要</Button>
      </div>

      {error && <ErrorState message={error} />}

      <div
        className="zhiq-studio-grid"
        style={{
          display: 'grid',
          gridTemplateColumns: `${showLeft ? 'minmax(240px, 290px)' : '0px'} minmax(0, 1fr) ${showRight ? 'minmax(250px, 310px)' : '0px'}`,
          gap: 16,
          transition: 'grid-template-columns 200ms ease',
        }}
      >
        {/* Left Column: Materials & Conversations */}
        {showLeft && (
          <GlassCard className={`zhiq-studio-col ${mobileTab === 'sources' ? 'is-mobile-active' : ''}`} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <Button size="sm" onClick={createConversation}>+ 新增 AI 對話</Button>
            <div>
              <strong style={{ fontSize: 13 }}>歷史對話 ({conversations.length})</strong>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 6 }}>
                {conversations.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={async () => {
                      const detail = await apiRequest<{ conversation: any }>(`/api/v1/ai/conversations/${c.id}`);
                      setActiveConv(detail.conversation);
                    }}
                    style={{
                      textAlign: 'left',
                      padding: '8px 10px',
                      borderRadius: 10,
                      border: '1px solid #DCEAF3',
                      background: activeConv?.id === c.id ? '#DCEAF3' : '#FFFFFF',
                      cursor: 'pointer',
                      fontSize: 13,
                    }}
                  >
                    {c.title}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <strong style={{ fontSize: 13 }}>已連結個人教材 ({materials.length})</strong>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 6 }}>
                {materials.map((m) => (
                  <div key={m.id} style={{ padding: 8, borderRadius: 10, background: '#EFF5F8', fontSize: 12.5 }}>
                    <strong>{m.title}</strong>
                    <div className="zhiq-muted">{m.sourceType} · {m.subject}</div>
                  </div>
                ))}
              </div>
            </div>
          </GlassCard>
        )}

        {/* Middle Column: AI Chat */}
        <GlassCard className={`zhiq-studio-col ${mobileTab === 'chat' ? 'is-mobile-active' : ''}`} style={{ display: 'flex', flexDirection: 'column', gap: 12, minHeight: 460 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {['幫我整理教材重點', '用蘇格拉底式提問引導我', '出 2 題練習題測試理解'].map((prompt) => (
              <Button key={prompt} size="sm" variant="ghost" onClick={() => setMessage(prompt)}>
                {prompt}
              </Button>
            ))}
          </div>

          <div ref={chatListRef} style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 10, overflowY: 'auto', paddingRight: 4 }}>
            {(activeConv?.messages || []).length === 0 ? (
              <p className="zhiq-muted">在上方點選引導提示或直接輸入問題，AI 將從您的授權教材檢索段落並回答。</p>
            ) : (
              (activeConv?.messages || []).map((m: any) => (
                <div
                  key={m.id}
                  data-chat-msg="true"
                  style={{
                    alignSelf: m.role === 'user' ? 'flex-end' : 'flex-start',
                    maxWidth: '86%',
                    padding: '12px 16px',
                    borderRadius: 16,
                    background: m.role === 'user' ? '#DCEAF3' : '#EAE6F7',
                    fontSize: 14.5,
                    whiteSpace: 'pre-wrap',
                  }}
                >
                  {m.content}
                </div>
              ))
            )}
          </div>

          <form onSubmit={sendMessage} style={{ display: 'flex', gap: 8 }}>
            <Input
              placeholder="輸入學習問題，支援連續追問..."
              value={message}
              onChange={(e) => setMessage(e.target.value)}
            />
            <Button type="submit" disabled={sending}>
              <Send size={14} /> {sending ? '思考中...' : '送出'}
            </Button>
          </form>
        </GlassCard>

        {/* Right Column: RAG Citations & Summary */}
        {showRight && (
          <GlassCard className={`zhiq-studio-col ${mobileTab === 'notes' ? 'is-mobile-active' : ''}`} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <strong style={{ fontSize: 14 }}>RAG 引用來源 ({citations.length})</strong>
            {citations.length === 0 ? (
              <p className="zhiq-muted" style={{ fontSize: 13, margin: 0 }}>
                送出對話後，系統會在此顯示檢索到的個人教材段落與頁碼引用。
              </p>
            ) : (
              citations.map((c, idx) => (
                <div key={idx} style={{ padding: 10, borderRadius: 12, background: '#DFF1E8', fontSize: 12.5 }}>
                  <strong>{c.title}</strong> (p.{c.pageNumber ?? 1})
                  <p style={{ margin: '4px 0 0' }}>{c.excerpt}</p>
                </div>
              ))
            )}
          </GlassCard>
        )}
      </div>

      <style>{`
        .zhiq-studio-mobile-tabs { display: none; }
        @media (max-width: 960px) {
          .zhiq-studio-mobile-tabs { display: flex; }
          .zhiq-studio-grid { grid-template-columns: 1fr !important; }
          .zhiq-studio-col { display: none !important; }
          .zhiq-studio-col.is-mobile-active { display: flex !important; }
        }
      `}</style>
    </div>
  );
};
