import React, { useEffect, useState } from 'react';
import { useAuth, useRouter } from '../../app/providers';
import { apiRequest } from '../../lib/api';
import { Badge, Button, EmptyState, ErrorState, GlassCard, Input } from '../../components/ui/Primitives';

export const AiAssistantPage: React.FC = () => {
  const { user } = useAuth();
  const { navigate } = useRouter();
  const [providers, setProviders] = useState<any[]>([]);
  const [conversations, setConversations] = useState<any[]>([]);
  const [activeConv, setActiveConv] = useState<any | null>(null);
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadInit = async () => {
    const [pData, cData] = await Promise.all([
      apiRequest<{ providers: any[] }>('/api/v1/ai/providers'),
      apiRequest<{ conversations: any[] }>('/api/v1/ai/conversations'),
    ]);
    setProviders(pData.providers);
    setConversations(cData.conversations);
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
        title="請先登入以使用 AI 學習助理"
        description="登入後可建立專屬對話、切換 AI 模型並結合個人教材進行 RAG 問答。"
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
      await apiRequest(`/api/v1/ai/conversations/${targetId}/messages`, {
        method: 'POST',
        body: JSON.stringify({ content: message, useRag: true }),
      });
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
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
        <div>
          <Badge tone="lavender">AI 學習助理 (RAG)</Badge>
          <h1 className="zhiq-page-title" style={{ marginTop: 6 }}>個人化多輪 AI 對話</h1>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {providers.map((p) => (
            <Badge key={p.key} tone={p.status === 'READY' ? 'mint' : 'neutral'}>
              {p.displayName}: {p.status}
            </Badge>
          ))}
        </div>
      </div>

      {error && <ErrorState message={error} />}

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(220px, 260px) 1fr', gap: 16 }}>
        <GlassCard style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <Button size="sm" onClick={createConversation}>+ 新增聊天</Button>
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
              }}
            >
              {c.title}
            </button>
          ))}
        </GlassCard>

        <GlassCard style={{ display: 'flex', flexDirection: 'column', gap: 12, minHeight: 380 }}>
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 10, overflowY: 'auto' }}>
            {(activeConv?.messages || []).length === 0 ? (
              <p className="zhiq-muted">輸入任何學習問題，系統將結合您的個人教材並呼叫真實 AI 模型回覆。</p>
            ) : (
              (activeConv?.messages || []).map((m: any) => (
                <div
                  key={m.id}
                  style={{
                    alignSelf: m.role === 'user' ? 'flex-end' : 'flex-start',
                    maxWidth: '85%',
                    padding: '10px 14px',
                    borderRadius: 14,
                    background: m.role === 'user' ? '#DCEAF3' : '#EAE6F7',
                    fontSize: 14,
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
              placeholder="輸入問題（例如：為什麼這題選 B？幫我整理重點）"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
            />
            <Button type="submit" disabled={sending}>{sending ? '思考中...' : '送出'}</Button>
          </form>
        </GlassCard>
      </div>
    </div>
  );
};
