import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Archive,
  BookOpen,
  Bot,
  Check,
  Copy,
  Download,
  MessageSquarePlus,
  Paperclip,
  Pencil,
  RefreshCw,
  Send,
  Square,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { Navbar } from '../../components/Navbar';
import { Footer } from '../../components/Footer';
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  LoadingState,
  PageHeader,
  Select,
} from '../../components/common';
import { useAuth } from '../../context/AuthContext';
import { extractPdfTextLayer } from '../../utils/pdfTextExtractor';

type ChatMode = 'GENERAL_CHAT' | 'ZHIQ_KB_QA';

interface ModelDescriptor {
  id: string;
  provider: string;
  modelName: string;
  displayName: string;
  available: boolean;
  license: string;
}

interface ProviderStatus {
  provider: string;
  configured: boolean;
  reachable: boolean;
  status: string;
  note: string;
}

interface SessionItem {
  id: string;
  title: string;
  mode: ChatMode;
  archived: boolean;
  preferredModelId?: string | null;
  totalTokensUsed: number;
  updatedAt: string;
}

interface ChatMessageItem {
  id: string;
  role: 'USER' | 'ASSISTANT' | 'SYSTEM';
  content: string;
  tokensUsed?: number;
  createdAt: string;
  sources?: Array<{ title: string; snippet: string }>;
}

function getCsrfToken(): string {
  const m = document.cookie.match(/(?:^|;\s*)XSRF-TOKEN=([^;]+)/);
  return m ? decodeURIComponent(m[1]) : '';
}

async function fileToBase64(file: File): Promise<string> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}

function renderSimpleMarkdown(content: string): React.ReactNode {
  const segments = content.split(/(```[\s\S]*?```)/g);
  return segments.map((seg, idx) => {
    if (seg.startsWith('```') && seg.endsWith('```')) {
      const inner = seg.slice(3, -3).replace(/^[a-zA-Z0-9_-]+\n/, '');
      return (
        <pre
          key={idx}
          style={{
            background: '#1E293B',
            color: '#F8FAFC',
            padding: '12px',
            borderRadius: '8px',
            overflowX: 'auto',
            fontFamily: 'var(--font-mono)',
            fontSize: '13px',
            margin: '8px 0',
          }}
        >
          <code>{inner}</code>
        </pre>
      );
    }
    return (
      <div key={idx} style={{ whiteSpace: 'pre-wrap', lineHeight: 1.65 }}>
        {seg}
      </div>
    );
  });
}

export const AiChatCenterPage: React.FC<{ onOpenTeacherApply?: () => void }> = ({
  onOpenTeacherApply,
}) => {
  const { user, openAuth } = useAuth();
  const [models, setModels] = useState<ModelDescriptor[]>([]);
  const [providers, setProviders] = useState<ProviderStatus[]>([]);
  const [selectedModelId, setSelectedModelId] = useState<string>('');
  const [mode, setMode] = useState<ChatMode>('GENERAL_CHAT');

  const [sessions, setSessions] = useState<SessionItem[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(() => {
    try {
      return window.sessionStorage.getItem('zhiq_active_chat_session_id');
    } catch {
      return null;
    }
  });
  const [editingSessionId, setEditingSessionId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [showArchived, setShowArchived] = useState(false);

  const [draft, setDraft] = useState('');
  const [attachment, setAttachment] = useState<{ name: string; text: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [streaming, setStreaming] = useState(false);
  const [streamingText, setStreamingText] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Preserve activeSessionId and draft
  useEffect(() => {
    try {
      if (activeSessionId) {
        window.sessionStorage.setItem('zhiq_active_chat_session_id', activeSessionId);
      } else {
        window.sessionStorage.removeItem('zhiq_active_chat_session_id');
      }
    } catch {
      // ignore storage errors
    }
  }, [activeSessionId]);

  useEffect(() => {
    const key = `zhiq_chat_draft_${activeSessionId || 'default'}`;
    const saved = window.localStorage.getItem(key);
    if (saved !== null) setDraft(saved);
  }, [activeSessionId]);

  const updateDraft = (val: string) => {
    setDraft(val);
    const key = `zhiq_chat_draft_${activeSessionId || 'default'}`;
    window.localStorage.setItem(key, val);
  };

  const loadGateway = useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [mRes, sRes] = await Promise.all([
        fetch('/api/ai-gateway/models', { credentials: 'include' }).then((r) => r.json()).catch(() => null),
        fetch(`/api/ai-gateway/sessions?archived=${showArchived ? 'true' : 'false'}${searchQuery ? `&search=${encodeURIComponent(searchQuery)}` : ''}`, {
          credentials: 'include',
        })
          .then((r) => r.json())
          .catch(() => null),
      ]);
      if (mRes?.success) {
        const list: ModelDescriptor[] = mRes.data.models || [];
        setModels(list);
        setProviders(mRes.data.providers || []);
        if (list.length > 0 && !selectedModelId) {
          setSelectedModelId(list[0].id);
        }
      }
      if (sRes?.success) {
        const list: SessionItem[] = sRes.data.sessions || [];
        setSessions(list);
        if (list.length > 0 && (!activeSessionId || !list.some((s) => s.id === activeSessionId))) {
          setActiveSessionId(list[0].id);
        }
      }
    } finally {
      setLoading(false);
    }
  }, [user, showArchived, searchQuery, selectedModelId, activeSessionId]);

  useEffect(() => {
    void loadGateway();
  }, [loadGateway]);

  const loadSessionMessages = useCallback(async (sid: string) => {
    const res = await fetch(`/api/ai-gateway/sessions/${encodeURIComponent(sid)}`, {
      credentials: 'include',
    })
      .then((r) => r.json())
      .catch(() => null);
    if (res?.success) {
      setMessages(res.data.messages || []);
      if (res.data.session?.mode) setMode(res.data.session.mode);
      if (res.data.session?.preferredModelId) setSelectedModelId(res.data.session.preferredModelId);
    }
  }, []);

  useEffect(() => {
    if (user && activeSessionId) {
      void loadSessionMessages(activeSessionId);
    }
  }, [user, activeSessionId, loadSessionMessages]);

  const handleNewSession = async (): Promise<string | null> => {
    if (!user) {
      openAuth('login');
      return null;
    }
    const res = await fetch('/api/ai-gateway/sessions', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(getCsrfToken() ? { 'x-csrf-token': getCsrfToken() } : {}),
      },
      body: JSON.stringify({ mode, modelId: selectedModelId || undefined }),
    }).then((r) => r.json());
    if (res?.success && res.data?.session) {
      const s: SessionItem = res.data.session;
      setSessions((prev) => [s, ...prev]);
      setActiveSessionId(s.id);
      setMessages([]);
      return s.id;
    }
    return null;
  };

  const handleSend = async (regenerate = false) => {
    if (!user) {
      openAuth('login');
      return;
    }
    const text = draft.trim();
    if (!regenerate && !text) return;

    setErrorMsg(null);
    let sid = activeSessionId;
    if (!sid) {
      sid = await handleNewSession();
      if (!sid) return;
    }

    if (!regenerate) {
      const optimistic: ChatMessageItem = {
        id: `tmp-${Date.now()}`,
        role: 'USER',
        content: attachment ? `${text}\n\n[附件：${attachment.name}]` : text,
        createdAt: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, optimistic]);
      updateDraft('');
    }

    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setStreaming(true);
    setStreamingText('');

    try {
      const res = await fetch(`/api/ai-gateway/sessions/${encodeURIComponent(sid)}/messages`, {
        method: 'POST',
        credentials: 'include',
        signal: ctrl.signal,
        headers: {
          'Content-Type': 'application/json',
          ...(getCsrfToken() ? { 'x-csrf-token': getCsrfToken() } : {}),
        },
        body: JSON.stringify({
          content: regenerate ? undefined : text,
          modelId: selectedModelId || undefined,
          mode,
          regenerate,
          stream: true,
          attachmentName: attachment?.name,
          attachmentText: attachment?.text,
        }),
      });

      if (!res.ok || !res.body) {
        const json = await res.json().catch(() => null);
        setErrorMsg(json?.error?.message || `發送失敗（HTTP ${res.status}）`);
        return;
      }

      setAttachment(null);
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buf = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        const events = buf.split('\n\n');
        buf = events.pop() || '';
        for (const ev of events) {
          const line = ev.trim();
          if (!line.startsWith('data:')) continue;
          try {
            const payload = JSON.parse(line.slice(5).trim());
            if (payload.type === 'delta' && payload.deltaText) {
              setStreamingText((prev) => prev + payload.deltaText);
            } else if (payload.type === 'done' && payload.message) {
              setMessages((prev) => [
                ...prev.filter((m) => !(regenerate && m.role === 'ASSISTANT' && m === prev[prev.length - 1])),
                { ...payload.message, sources: payload.sources },
              ]);
              setStreamingText('');
            } else if (payload.type === 'error') {
              setErrorMsg(payload.message || '模型串流發生錯誤');
            }
          } catch {
            // ignore partial SSE
          }
        }
      }
      await loadGateway();
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        setStreamingText((partial) => {
          if (partial.trim()) {
            setMessages((prev) => [
              ...prev,
              {
                id: `aborted-${Date.now()}`,
                role: 'ASSISTANT',
                content: `${partial}\n\n[已停止生成]`,
                createdAt: new Date().toISOString(),
              },
            ]);
          }
          return '';
        });
        setErrorMsg('已停止本次模型生成。');
      } else {
        setErrorMsg('連線至 AI Gateway 失敗，請確認本機模型服務狀態。');
      }
    } finally {
      setStreaming(false);
      abortRef.current = null;
    }
  };

  const handleRenameSession = async (sessionId: string) => {
    const nextTitle = editingTitle.trim();
    if (!nextTitle) {
      setEditingSessionId(null);
      return;
    }
    const res = await fetch(`/api/ai-gateway/sessions/${encodeURIComponent(sessionId)}`, {
      method: 'PATCH',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(getCsrfToken() ? { 'x-csrf-token': getCsrfToken() } : {}),
      },
      body: JSON.stringify({ title: nextTitle }),
    }).then((r) => r.json()).catch(() => null);
    if (res?.success) {
      setSessions((prev) => prev.map((s) => (s.id === sessionId ? { ...s, title: nextTitle } : s)));
    }
    setEditingSessionId(null);
  };

  const handleUploadAttachment = async (file: File) => {
    setErrorMsg(null);
    const MAX_FILE_BYTES = 700 * 1024;
    if (file.size > MAX_FILE_BYTES) {
      setErrorMsg(`附件大小超過上限（700 KB），目前檔案為 ${Math.round(file.size / 1024)} KB。`);
      return;
    }
    let pdfMeta: any;
    if (file.name.toLowerCase().endsWith('.pdf')) {
      try {
        const extracted = await extractPdfTextLayer(file);
        pdfMeta = extracted;
      } catch (e) {
        pdfMeta = { extractError: e instanceof Error ? e.message : 'PDF 讀取失敗' };
      }
    }
    const contentBase64 = await fileToBase64(file);
    const httpRes = await fetch('/api/ai-gateway/attachments/parse', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(getCsrfToken() ? { 'x-csrf-token': getCsrfToken() } : {}),
      },
      body: JSON.stringify({ fileName: file.name, contentBase64, pdfMeta }),
    });
    const res = await httpRes.json().catch(() => null);

    if (httpRes.ok && res?.success && res.data?.parseStatus === 'PARSED') {
      setAttachment({ name: file.name, text: res.data.extractedText || '' });
    } else {
      setErrorMsg(res?.error?.message || res?.data?.errorReason || '附件無法擷取文字內容。');
    }
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', backgroundColor: 'var(--bg)' }}>
      <Navbar onOpenTeacherApply={onOpenTeacherApply} />

      <main className="container-workspace" style={{ flex: 1, paddingTop: 'var(--space-6)', paddingBottom: 'var(--space-12)' }}>
        <PageHeader
          title="ZHIQ 多模型 AI 聊天中心"
          description="支援自由對話、連續追問、歷史檢索、模型切換、串流回答與知趣知識庫問答模式"
          rightAction={
            <Button variant="secondary" size="sm" onClick={() => void loadGateway()}>
              <RefreshCw size={14} /> 重新整理模型狀態
            </Button>
          }
        />

        {!user ? (
          <Card>
            <EmptyState
              title="請先登入 ZHIQ 帳號"
              description="登入後即可使用您的個人對話歷史、切換已連線的本機／雲端 AI 模型，並確保對話資料依帳號嚴格隔離。"
            />
            <div style={{ display: 'flex', justifyContent: 'center', marginTop: 'var(--space-4)' }}>
              <Button variant="primary" onClick={() => openAuth('login')}>
                立即登入開始聊天
              </Button>
            </div>
          </Card>
        ) : loading ? (
          <LoadingState message="正在連線 AI Gateway 與查詢可用模型..." />
        ) : (
          <div className="zhiq-chat-layout">
            {/* Sidebar: Conversations */}
            <Card style={{ padding: 'var(--space-4)', display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
              <Button variant="primary" fullWidth onClick={() => void handleNewSession()}>
                <MessageSquarePlus size={15} /> 新增對話
              </Button>

              <div style={{ position: 'relative' }}>
                <Input
                  placeholder="搜尋歷史對話..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>

              <label style={{ fontSize: '12px', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <input type="checkbox" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} />
                顯示已封存對話
              </label>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', maxHeight: '420px', overflowY: 'auto' }}>
                {sessions.map((s) => (
                  <div
                    key={s.id}
                    style={{
                      padding: '8px 10px',
                      borderRadius: 'var(--radius-sm)',
                      border: s.id === activeSessionId ? '1px solid var(--primary)' : '1px solid var(--border)',
                      background: s.id === activeSessionId ? 'var(--surface-elevated)' : 'var(--surface)',
                      cursor: 'pointer',
                    }}
                    onClick={() => setActiveSessionId(s.id)}
                  >
                    {editingSessionId === s.id ? (
                      <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }} onClick={(e) => e.stopPropagation()}>
                        <Input
                          value={editingTitle}
                          onChange={(e) => setEditingTitle(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') void handleRenameSession(s.id);
                            if (e.key === 'Escape') setEditingSessionId(null);
                          }}
                          aria-label="編輯對話標題"
                        />
                        <button type="button" title="儲存標題" onClick={() => void handleRenameSession(s.id)}>
                          <Check size={13} />
                        </button>
                        <button type="button" title="取消編輯" onClick={() => setEditingSessionId(null)}>
                          <X size={13} />
                        </button>
                      </div>
                    ) : (
                      <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)', wordBreak: 'break-word' }}>{s.title}</div>
                    )}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '4px' }}>
                      <Badge tone={s.mode === 'ZHIQ_KB_QA' ? 'gold' : 'neutral'}>
                        {s.mode === 'ZHIQ_KB_QA' ? '知識庫' : '一般聊天'}
                      </Badge>
                      <div style={{ display: 'flex', gap: '6px' }} onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          title="重新命名"
                          onClick={() => {
                            setEditingSessionId(s.id);
                            setEditingTitle(s.title);
                          }}
                        >
                          <Pencil size={13} />
                        </button>
                        <button
                          type="button"
                          title={s.archived ? '恢復對話' : '封存'}
                          onClick={async () => {
                            await fetch(`/api/ai-gateway/sessions/${encodeURIComponent(s.id)}`, {
                              method: 'PATCH',
                              credentials: 'include',
                              headers: {
                                'Content-Type': 'application/json',
                                ...(getCsrfToken() ? { 'x-csrf-token': getCsrfToken() } : {}),
                              },
                              body: JSON.stringify({ archived: !s.archived }),
                            });
                            void loadGateway();
                          }}
                        >
                          <Archive size={13} />
                        </button>
                        <button
                          type="button"
                          title="刪除"
                          onClick={async () => {
                            await fetch(`/api/ai-gateway/sessions/${encodeURIComponent(s.id)}`, {
                              method: 'DELETE',
                              credentials: 'include',
                              headers: getCsrfToken() ? { 'x-csrf-token': getCsrfToken() } : {},
                            });
                            if (activeSessionId === s.id) setActiveSessionId(null);
                            void loadGateway();
                          }}
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </Card>

            {/* Main Chat Area */}
            <Card style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)', minHeight: '560px' }}>
              {/* Top Controls: Mode & Real Model Selector */}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-3)', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border)', paddingBottom: 'var(--space-3)' }}>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  <Button
                    variant={mode === 'GENERAL_CHAT' ? 'primary' : 'secondary'}
                    size="sm"
                    onClick={() => setMode('GENERAL_CHAT')}
                  >
                    <Bot size={14} /> 一般 AI 聊天
                  </Button>
                  <Button
                    variant={mode === 'ZHIQ_KB_QA' ? 'primary' : 'secondary'}
                    size="sm"
                    onClick={() => setMode('ZHIQ_KB_QA')}
                  >
                    <BookOpen size={14} /> 知趣知識庫問答
                  </Button>
                </div>

                <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                  <Select
                    aria-label="選擇 AI 模型"
                    value={selectedModelId}
                    onChange={(e) => setSelectedModelId(e.target.value)}
                    style={{ minWidth: '220px' }}
                  >
                    {models.length === 0 ? (
                      <option value="">目前無可用模型</option>
                    ) : (
                      models.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.displayName}
                        </option>
                      ))
                    )}
                  </Select>
                  {activeSessionId && (
                    <a
                      href={`/api/ai-gateway/sessions/${encodeURIComponent(activeSessionId)}/export`}
                      download={`zhiq-chat-${activeSessionId}.json`}
                      className="zhiq-btn zhiq-btn--secondary zhiq-btn--sm"
                    >
                      <Download size={14} /> 匯出
                    </a>
                  )}
                </div>
              </div>

              {models.length === 0 && (
                <Alert tone="warning">
                  目前沒有可用的 AI 模型（NEEDS_USER_ACTION：請確認本機 Ollama 已啟動，或由環境管理員配置雲端供應商金鑰）。
                </Alert>
              )}

              {providers.some((p) => !p.configured) && (
                <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                  未設定模型狀態：
                  {providers
                    .filter((p) => !p.configured)
                    .map((p) => `${p.provider}(${p.status})`)
                    .join(' · ')}
                </div>
              )}

              {errorMsg && <Alert tone="error">{errorMsg}</Alert>}

              {/* Messages */}
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 'var(--space-3)', overflowY: 'auto', maxHeight: '420px', padding: '4px' }}>
                {messages.length === 0 && !streaming ? (
                  <EmptyState
                    title={mode === 'GENERAL_CHAT' ? '自由詢問任何問題' : '依據教材與知識庫提問'}
                    description="支援繁體中文連續追問、整理摘要、程式碼解說、翻譯或上傳 PDF／Word／TXT 檔案詢問。"
                  />
                ) : (
                  messages.map((msg) => (
                    <div
                      key={msg.id}
                      style={{
                        alignSelf: msg.role === 'USER' ? 'flex-end' : 'flex-start',
                        maxWidth: '88%',
                        padding: '12px 14px',
                        borderRadius: 'var(--radius-md)',
                        background: msg.role === 'USER' ? 'var(--primary)' : 'var(--surface-elevated)',
                        color: msg.role === 'USER' ? '#FFFFFF' : 'var(--text-primary)',
                        border: msg.role === 'USER' ? 'none' : '1px solid var(--border)',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', opacity: 0.85, marginBottom: '4px' }}>
                        {msg.role === 'USER' ? <User size={12} /> : <Bot size={12} />}
                        <span>{msg.role === 'USER' ? '您' : 'ZHIQ AI'}</span>
                      </div>
                      {renderSimpleMarkdown(msg.content)}
                      {msg.sources && msg.sources.length > 0 && (
                        <div style={{ marginTop: '8px', fontSize: '11px', color: 'var(--accent)' }}>
                          參考來源：{msg.sources.map((s) => s.title).join('、')}
                        </div>
                      )}
                      {msg.role === 'ASSISTANT' && (
                        <div style={{ display: 'flex', gap: '8px', marginTop: '8px' }}>
                          <button
                            type="button"
                            style={{ fontSize: '11px', color: 'var(--text-secondary)', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                            onClick={() => void navigator.clipboard?.writeText(msg.content)}
                          >
                            <Copy size={12} /> 複製
                          </button>
                          <button
                            type="button"
                            style={{ fontSize: '11px', color: 'var(--text-secondary)', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                            onClick={() => void handleSend(true)}
                          >
                            <RefreshCw size={12} /> 重新生成
                          </button>
                        </div>
                      )}
                    </div>
                  ))
                )}

                {streaming && (
                  <div
                    style={{
                      alignSelf: 'flex-start',
                      maxWidth: '88%',
                      padding: '12px 14px',
                      borderRadius: 'var(--radius-md)',
                      background: 'var(--surface-elevated)',
                      border: '1px solid var(--border)',
                    }}
                  >
                    <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginBottom: '4px' }}>
                      ZHIQ AI 正在即時回覆...
                    </div>
                    {renderSimpleMarkdown(streamingText || '...')}
                  </div>
                )}
              </div>

              {/* Input Bar */}
              <div style={{ borderTop: '1px solid var(--border)', paddingTop: 'var(--space-3)', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {attachment && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px' }}>
                    <Badge tone="gold">已夾帶檔案：{attachment.name}</Badge>
                    <button type="button" onClick={() => setAttachment(null)} style={{ color: 'var(--error)' }}>
                      移除
                    </button>
                  </div>
                )}
                <div style={{ display: 'flex', gap: '8px', alignItems: 'flex-end' }}>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf,.docx,.txt,.md,.csv,.html,.json,.xml"
                    style={{ display: 'none' }}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleUploadAttachment(f);
                      e.target.value = '';
                    }}
                  />
                  <Button
                    variant="secondary"
                    size="md"
                    onClick={() => fileInputRef.current?.click()}
                    title="上傳附件"
                  >
                    <Paperclip size={15} />
                  </Button>
                  <textarea
                    className="zhiq-input"
                    rows={2}
                    value={draft}
                    onChange={(e) => updateDraft(e.target.value)}
                    placeholder="輸入您的問題（Enter 送出，Shift+Enter 換行）..."
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        void handleSend(false);
                      }
                    }}
                  />
                  {streaming ? (
                    <Button variant="destructive" onClick={() => abortRef.current?.abort()}>
                      <Square size={14} /> 停止
                    </Button>
                  ) : (
                    <Button variant="primary" disabled={models.length === 0 || !draft.trim()} onClick={() => void handleSend(false)}>
                      <Send size={14} /> 送出
                    </Button>
                  )}
                </div>
              </div>
            </Card>
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
};
