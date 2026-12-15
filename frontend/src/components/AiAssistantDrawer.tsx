import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Bot,
  BookOpen,
  Code2,
  Compass,
  ExternalLink,
  HelpCircle,
  LineChart,
  Loader2,
  RotateCcw,
  Search,
  Send,
  Sparkles,
  Target,
  X,
} from 'lucide-react';
import {
  aiApi,
  AiAskResponse,
  AiRagCitation,
  AiServiceStatusResponse,
} from '../services/api';
import { useNavigation } from '../context/NavigationContext';

export type AiAssistantRoleId =
  | 'GENERAL_ASSISTANT'
  | 'RESOURCE_TUTOR'
  | 'QUESTION_EXPLAINER'
  | 'CODE_HELPER'
  | 'WRONG_COACH'
  | 'LEARNING_ANALYST';

export interface OpenAiAssistantDetail {
  role?: AiAssistantRoleId;
  prompt?: string;
  codeSnippet?: string;
  contextId?: string | null;
}

export interface AiAssistantDrawerProps {
  initialOpen?: boolean;
}

interface RoleConfig {
  id: AiAssistantRoleId;
  label: string;
  shortDesc: string;
  placeholder: string;
  starterPrompts: string[];
  icon: React.ReactNode;
}

const ROLE_CONFIGS: RoleConfig[] = [
  {
    id: 'GENERAL_ASSISTANT',
    label: '全站問答',
    shortDesc: '平台功能、17300 考試結構與學習路線指引',
    placeholder: '輸入任何關於 17300 檢定、學習進度或平台操作的問題...',
    starterPrompts: [
      '17300 網頁設計丙級學科與術科要怎麼搭配準備？',
      '五大術科題組 104301～104305 的共同評分重點有哪些？',
    ],
    icon: <Compass size={14} aria-hidden="true" />,
  },
  {
    id: 'RESOURCE_TUTOR',
    label: '教材助教',
    shortDesc: '針對官方 PDF、有聲教材與題組檢核清單補充說明',
    placeholder: '詢問教材章節內容、PDF 考點或術科步驟疑問...',
    starterPrompts: [
      '173003 專業學科中常見的色彩模式與圖檔格式差異是什麼？',
      '如何有效搭配有聲教材與 PDF 畫筆標註複習 90011 科目？',
    ],
    icon: <BookOpen size={14} aria-hidden="true" />,
  },
  {
    id: 'QUESTION_EXPLAINER',
    label: '題目解析',
    shortDesc: '不直接爆雷答案，帶你拆解題幹關鍵字與選項陷阱',
    placeholder: '貼上學科題號或題幹關鍵字，讓我帶你一步步推導...',
    starterPrompts: [
      '這題問 HTML 表格合併儲存格的 colspan 與 rowspan 該怎麼判斷？',
      '遇到網路安全與著作權 90009 題目時，怎麼區分合理使用範圍？',
    ],
    icon: <HelpCircle size={14} aria-hidden="true" />,
  },
  {
    id: 'CODE_HELPER',
    label: '程式助教',
    shortDesc: '檢查 HTML5／CSS3 版面置中、target="iframe" 與路徑錯誤',
    placeholder: '描述你的切版問題或貼上 HTML/CSS 片段...',
    starterPrompts: [
      '為什麼我的頁面在 1024px 版面中沒有置中，還出現水平捲軸？',
      '點擊選單超連結後沒有在右側 iframe 開啟，該檢查哪幾個屬性？',
    ],
    icon: <Code2 size={14} aria-hidden="true" />,
  },
  {
    id: 'WRONG_COACH',
    label: '錯題教練',
    shortDesc: '鎖定高頻錯題迷思，協助建立下次不再踩坑的檢查口訣',
    placeholder: '告訴我你常錯的觀念或錯題類型...',
    starterPrompts: [
      '我常把 CSS padding 與 margin 對寬度的影響搞混，怎麼記憶？',
      '圖片路徑明明檔案有放進 images 資料夾卻顯示破圖，該如何排查？',
    ],
    icon: <Target size={14} aria-hidden="true" />,
  },
  {
    id: 'LEARNING_ANALYST',
    label: '學習分析',
    shortDesc: '整理練習節奏、模擬考弱點優先順序與考前衝刺建議',
    placeholder: '輸入你目前的模擬考分數或弱點科目，規劃複習優先順序...',
    starterPrompts: [
      '距離檢定剩 2 週，我應該先衝 173003 學科還是五大術科版面？',
      '模擬考都在 55～65 分之間卡關，要怎麼針對弱項補強？',
    ],
    icon: <LineChart size={14} aria-hidden="true" />,
  },
];

const SOCRATIC_STAGES: Array<{ stage: 1 | 2 | 3 | 4; label: string; hint: string }> = [
  { stage: 1, label: '1 階 · 觀念定位', hint: '先釐清題意與核心考點' },
  { stage: 2, label: '2 階 · 關鍵線索', hint: '縮小範圍並指出必要條件' },
  { stage: 3, label: '3 階 · 結構拆解', hint: '提供分段實作或推導架構' },
  { stage: 4, label: '4 階 · 自檢確認', hint: '給出驗證準則與考場避坑清單' },
];

interface DrawerExchange {
  id: string;
  role: AiAssistantRoleId;
  stage: 1 | 2 | 3 | 4;
  prompt: string;
  codeSnippet?: string;
  response: AiAskResponse;
}

function formatModeLabel(mode?: string): { label: string; tone: 'sage' | 'gold' | 'slate' } {
  if (mode === 'OLLAMA_QWEN_RAG') {
    return { label: 'OLLAMA_QWEN_RAG · 本機模型檢索', tone: 'sage' };
  }
  if (mode === 'LOCAL_RAG_SOCRATIC') {
    return { label: 'LOCAL_RAG_SOCRATIC · 本機 RAG 引導', tone: 'gold' };
  }
  return { label: mode || 'LOCAL_RAG_SOCRATIC', tone: 'slate' };
}

export const AiAssistantDrawer: React.FC<AiAssistantDrawerProps> = ({ initialOpen = false }) => {
  const { navigate } = useNavigation();
  const [isOpen, setIsOpen] = useState(initialOpen);
  const [role, setRole] = useState<AiAssistantRoleId>('GENERAL_ASSISTANT');
  const [stage, setStage] = useState<1 | 2 | 3 | 4>(1);
  const [prompt, setPrompt] = useState('');
  const [codeSnippet, setCodeSnippet] = useState('');
  const [contextId, setContextId] = useState<string | null>(null);
  const [showCodeBox, setShowCodeBox] = useState(false);

  const [status, setStatus] = useState<AiServiceStatusResponse | null>(null);
  const [statusLoading, setStatusLoading] = useState(false);

  const [askLoading, setAskLoading] = useState(false);
  const [askError, setAskError] = useState<string | null>(null);
  const [exchanges, setExchanges] = useState<DrawerExchange[]>([]);

  const [ragQuery, setRagQuery] = useState('');
  const [ragLoading, setRagLoading] = useState(false);
  const [ragResults, setRagResults] = useState<AiRagCitation[]>([]);
  const [ragCorpusCount, setRagCorpusCount] = useState<number | null>(null);
  const [selectedCitationId, setSelectedCitationId] = useState<string | null>(null);

  const promptInputRef = useRef<HTMLTextAreaElement | null>(null);

  const refreshStatus = useCallback(async () => {
    setStatusLoading(true);
    try {
      const res = await aiApi.getStatus();
      if (res.success && res.data) {
        setStatus(res.data);
      }
    } catch {
      // Keep graceful fallback without throwing
    } finally {
      setStatusLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    void refreshStatus();
    const timer = window.setTimeout(() => {
      promptInputRef.current?.focus();
    }, 80);
    return () => window.clearTimeout(timer);
  }, [isOpen, refreshStatus]);

  useEffect(() => {
    const onOpenEvent = (ev: Event) => {
      const detail = (ev as CustomEvent<OpenAiAssistantDetail | undefined>).detail;
      if (detail?.role) setRole(detail.role);
      if (typeof detail?.prompt === 'string') setPrompt(detail.prompt);
      if (typeof detail?.codeSnippet === 'string') {
        setCodeSnippet(detail.codeSnippet);
        setShowCodeBox(detail.codeSnippet.trim().length > 0);
      }
      if (detail && 'contextId' in detail) {
        setContextId(detail.contextId ?? null);
      }
      setIsOpen(true);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'j') {
        e.preventDefault();
        setIsOpen((prev) => !prev);
        return;
      }
      if (e.key === 'Escape' && isOpen) {
        e.preventDefault();
        setIsOpen(false);
      }
    };

    window.addEventListener('ctk:open-ai-assistant', onOpenEvent);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('ctk:open-ai-assistant', onOpenEvent);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen]);

  const activeRole = ROLE_CONFIGS.find((item) => item.id === role) || ROLE_CONFIGS[0];

  const handleAskSubmit = async (overridePrompt?: string) => {
    const trimmedPrompt = (overridePrompt ?? prompt).trim();
    if (!trimmedPrompt || askLoading) return;

    setAskLoading(true);
    setAskError(null);
    try {
      const res = await aiApi.ask({
        prompt: trimmedPrompt,
        assistantRole: role,
        stage,
        codeSnippet: codeSnippet.trim() || undefined,
        contextId: contextId || undefined,
      });

      if (res.success && res.data) {
        const data = res.data;
        setExchanges((prev) => [
          ...prev,
          {
            id: `${Date.now()}-${prev.length}`,
            role,
            stage,
            prompt: trimmedPrompt,
            codeSnippet: codeSnippet.trim() || undefined,
            response: data,
          },
        ]);
        if (data.citations && data.citations.length > 0) {
          setRagResults(data.citations);
        }
        if (!overridePrompt) {
          setPrompt('');
        }
      } else {
        setAskError(res.error?.message || 'AI 助教目前無法回應，請稍後再試。');
      }
    } catch {
      setAskError('連線 AI 助教服務時發生異常，請確認網路或稍後重試。');
    } finally {
      setAskLoading(false);
    }
  };

  const handleRagSearch = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const q = ragQuery.trim();
    if (!q || ragLoading) return;
    setRagLoading(true);
    try {
      const res = await aiApi.ragSearch(q, 5);
      if (res.success && res.data) {
        setRagResults(res.data.results || []);
        if (typeof res.data.corpusCount === 'number') {
          setRagCorpusCount(res.data.corpusCount);
        }
      }
    } catch {
      // silent fallback
    } finally {
      setRagLoading(false);
    }
  };

  const handleCitationClick = (citation: AiRagCitation) => {
    setSelectedCitationId((prev) => (prev === citation.id ? null : citation.id));
    setPrompt((prev) => {
      if (prev.trim()) return prev;
      return `請說明「${citation.title}」的重點：${citation.snippet.slice(0, 80)}`;
    });
  };

  const handleCitationNavigate = (citation: AiRagCitation) => {
    setIsOpen(false);
    if (citation.sourceType === 'PRACTICAL_RULE' || citation.taskNumber) {
      navigate(citation.taskNumber ? `#resources/practical/${citation.taskNumber}` : '#practical');
    } else if (citation.sourceType === 'THEORY_QUESTION') {
      navigate('#theory');
    } else {
      navigate('#resources');
    }
  };

  if (!isOpen) return null;

  const activeMode = status?.mode || exchanges[exchanges.length - 1]?.response.mode || 'LOCAL_RAG_SOCRATIC';
  const modeMeta = formatModeLabel(activeMode);

  return (
    <div
      data-testid="ai-assistant-drawer-backdrop"
      onClick={() => setIsOpen(false)}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1350,
        backgroundColor: 'rgba(38, 52, 61, 0.38)',
        backdropFilter: 'blur(3px)',
        display: 'flex',
        justifyContent: 'flex-end',
      }}
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="ctk-ai-drawer-title"
        data-testid="ai-assistant-drawer"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: 'min(520px, 100vw)',
          height: '100%',
          backgroundColor: 'var(--color-brand-ivory, #F5F2EA)',
          borderLeft: '1px solid var(--border-default, #D9E2EA)',
          boxShadow: 'var(--shadow-xl)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          paddingBottom: 'env(safe-area-inset-bottom, 0px)',
        }}
      >
        {/* Header */}
        <div
          style={{
            padding: '16px 18px 14px',
            backgroundColor: 'var(--color-brand-cream, #FAF8F2)',
            borderBottom: '1px solid var(--border-default, #D9E2EA)',
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: '12px',
          }}
        >
          <div style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '6px' }}>
              <span
                style={{
                  width: '28px',
                  height: '28px',
                  borderRadius: '8px',
                  backgroundColor: 'var(--color-brand-deep-slate, #526B7B)',
                  color: '#FFFFFF',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <Bot size={16} aria-hidden="true" />
              </span>
              <h2
                id="ctk-ai-drawer-title"
                style={{
                  fontSize: '16px',
                  fontWeight: 700,
                  color: 'var(--color-brand-charcoal, #26343D)',
                  margin: 0,
                }}
              >
                CODE TO KNOW 2.0 AI 學習助教
              </h2>
              <span
                style={{
                  fontSize: '10.5px',
                  fontFamily: 'var(--font-mono)',
                  padding: '2px 7px',
                  borderRadius: '999px',
                  backgroundColor: 'rgba(189, 167, 126, 0.2)',
                  color: 'var(--color-brand-gold-text, #7C663D)',
                  fontWeight: 700,
                }}
              >
                ⌘J
              </span>
            </div>

            {/* Live Honest Status Pill */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <span
                data-testid="ai-drawer-status-pill"
                className={`badge ${
                  modeMeta.tone === 'sage'
                    ? 'badge-sage'
                    : modeMeta.tone === 'gold'
                      ? 'badge-gold'
                      : 'badge-slate'
                }`}
                style={{ fontSize: '11px', fontFamily: 'var(--font-mono)' }}
              >
                <Sparkles size={11} aria-hidden="true" />
                <span>{statusLoading ? '檢查模式中...' : modeMeta.label}</span>
              </span>
              {(status?.ragCorpusCount ?? ragCorpusCount) !== null && (
                <span style={{ fontSize: '11px', color: 'var(--text-muted, #566875)' }}>
                  知識庫索引：{status?.ragCorpusCount ?? ragCorpusCount} 筆
                </span>
              )}
              {contextId && (
                <span className="badge badge-neutral" style={{ fontSize: '10.5px' }}>
                  關聯：{contextId}
                </span>
              )}
            </div>
          </div>

          <button
            type="button"
            data-testid="ai-drawer-close-btn"
            onClick={() => setIsOpen(false)}
            aria-label="關閉 AI 助教抽屜"
            style={{
              minWidth: '44px',
              minHeight: '44px',
              borderRadius: '10px',
              border: '1px solid var(--border-subtle)',
              backgroundColor: '#FFFFFF',
              color: 'var(--color-brand-charcoal, #26343D)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              flexShrink: 0,
            }}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        {/* Role Selector (6 AI Assistant Roles) & 4-Stage Socratic Selector */}
        <div
          style={{
            padding: '12px 18px',
            backgroundColor: '#FFFFFF',
            borderBottom: '1px solid var(--border-subtle)',
            display: 'flex',
            flexDirection: 'column',
            gap: '10px',
          }}
        >
          <div
            role="tablist"
            aria-label="選擇 AI 助教角色"
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
              gap: '6px',
            }}
          >
            {ROLE_CONFIGS.map((item) => {
              const selected = item.id === role;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  data-testid={`ai-role-${item.id}`}
                  onClick={() => setRole(item.id)}
                  style={{
                    minHeight: '36px',
                    padding: '6px 8px',
                    borderRadius: '8px',
                    border: selected
                      ? '1px solid var(--color-brand-deep-slate, #526B7B)'
                      : '1px solid var(--border-default, #D9E2EA)',
                    backgroundColor: selected
                      ? 'var(--color-brand-deep-slate, #526B7B)'
                      : 'var(--color-brand-cream, #FAF8F2)',
                    color: selected ? '#FFFFFF' : 'var(--color-brand-charcoal, #26343D)',
                    fontSize: '12px',
                    fontWeight: selected ? 700 : 600,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '5px',
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '8px',
              flexWrap: 'wrap',
            }}
          >
            <span style={{ fontSize: '11.5px', color: 'var(--text-muted, #566875)' }}>
              {activeRole.shortDesc}
            </span>
          </div>

          {/* 4-Stage Socratic Selector */}
          <div
            role="group"
            aria-label="四階段蘇格拉底引導深度"
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
              gap: '6px',
            }}
          >
            {SOCRATIC_STAGES.map((item) => {
              const active = stage === item.stage;
              return (
                <button
                  key={item.stage}
                  type="button"
                  data-testid={`ai-stage-${item.stage}`}
                  aria-pressed={active}
                  onClick={() => setStage(item.stage)}
                  title={item.hint}
                  style={{
                    padding: '6px 4px',
                    borderRadius: '8px',
                    border: active
                      ? '1px solid var(--color-brand-gold, #BDA77E)'
                      : '1px solid var(--border-subtle)',
                    backgroundColor: active
                      ? 'rgba(189, 167, 126, 0.22)'
                      : 'var(--surface-sunken, #EFECE3)',
                    color: active
                      ? 'var(--color-brand-charcoal, #26343D)'
                      : 'var(--text-secondary, #526B7B)',
                    fontSize: '11px',
                    fontWeight: active ? 700 : 500,
                    cursor: 'pointer',
                    textAlign: 'center',
                  }}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Scrollable Conversation + RAG Citations Body */}
        <div
          style={{
            flex: 1,
            overflowY: 'auto',
            padding: '14px 18px',
            display: 'flex',
            flexDirection: 'column',
            gap: '12px',
          }}
        >
          {/* Starter prompts when conversation is empty */}
          {exchanges.length === 0 && (
            <div
              style={{
                backgroundColor: '#FFFFFF',
                border: '1px solid var(--border-default, #D9E2EA)',
                borderRadius: '12px',
                padding: '14px',
              }}
            >
              <div
                style={{
                  fontSize: '12px',
                  fontWeight: 700,
                  color: 'var(--color-brand-deep-slate, #526B7B)',
                  marginBottom: '8px',
                }}
              >
                推薦提問範例（點擊直接帶入並發問）
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {activeRole.starterPrompts.map((sample) => (
                  <button
                    key={sample}
                    type="button"
                    onClick={() => {
                      setPrompt(sample);
                      void handleAskSubmit(sample);
                    }}
                    style={{
                      textAlign: 'left',
                      padding: '10px 12px',
                      borderRadius: '8px',
                      border: '1px solid var(--border-subtle)',
                      backgroundColor: 'var(--color-brand-cream, #FAF8F2)',
                      color: 'var(--color-brand-charcoal, #26343D)',
                      fontSize: '13px',
                      lineHeight: 1.5,
                      cursor: 'pointer',
                    }}
                  >
                    {sample}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Exchanges */}
          {exchanges.map((ex) => (
            <div key={ex.id} style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div
                style={{
                  alignSelf: 'flex-end',
                  maxWidth: '90%',
                  backgroundColor: 'var(--color-brand-deep-slate, #526B7B)',
                  color: '#FFFFFF',
                  padding: '10px 14px',
                  borderRadius: '12px 12px 4px 12px',
                  fontSize: '13px',
                  lineHeight: 1.6,
                }}
              >
                <div style={{ fontSize: '10.5px', opacity: 0.85, marginBottom: '4px' }}>
                  {ROLE_CONFIGS.find((r) => r.id === ex.role)?.label} · 第 {ex.stage} 階引導
                </div>
                <div>{ex.prompt}</div>
              </div>

              <div
                style={{
                  backgroundColor: '#FFFFFF',
                  border: '1px solid var(--border-default, #D9E2EA)',
                  borderRadius: '12px 12px 12px 4px',
                  padding: '14px',
                  boxShadow: 'var(--shadow-subtle)',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '8px',
                    flexWrap: 'wrap',
                    marginBottom: '8px',
                  }}
                >
                  <span
                    style={{
                      fontSize: '11px',
                      fontWeight: 700,
                      color: 'var(--color-brand-gold-text, #7C663D)',
                    }}
                  >
                    ✦ 第 {ex.response.scaffoldingStage} 階蘇格拉底引導
                  </span>
                  <span
                    style={{
                      fontSize: '10.5px',
                      fontFamily: 'var(--font-mono)',
                      color: 'var(--text-muted, #566875)',
                    }}
                  >
                    {ex.response.mode}
                    {ex.response.model ? ` (${ex.response.model})` : ''}
                  </span>
                </div>

                <div
                  style={{
                    fontSize: '13.5px',
                    lineHeight: 1.7,
                    color: 'var(--color-brand-charcoal, #26343D)',
                    whiteSpace: 'pre-wrap',
                  }}
                >
                  {ex.response.answer}
                </div>

                {ex.response.snippetFindings && ex.response.snippetFindings.length > 0 && (
                  <div
                    style={{
                      marginTop: '10px',
                      padding: '10px 12px',
                      borderRadius: '8px',
                      backgroundColor: 'var(--status-info-bg, #EDF3F7)',
                      fontSize: '12px',
                      color: 'var(--color-brand-deep-slate, #526B7B)',
                    }}
                  >
                    <div style={{ fontWeight: 700, marginBottom: '4px' }}>程式碼初檢觀察</div>
                    <ul style={{ margin: 0, paddingLeft: '16px' }}>
                      {ex.response.snippetFindings.map((finding, idx) => (
                        <li key={idx}>{finding}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {ex.response.disclaimerZh && (
                  <div
                    style={{
                      marginTop: '10px',
                      fontSize: '11px',
                      color: 'var(--text-muted, #566875)',
                      borderTop: '1px solid var(--border-subtle)',
                      paddingTop: '8px',
                    }}
                  >
                    {ex.response.disclaimerZh}
                  </div>
                )}
              </div>
            </div>
          ))}

          {askError && (
            <div
              role="alert"
              style={{
                padding: '10px 12px',
                borderRadius: '8px',
                backgroundColor: 'var(--status-error-bg, #F8EFEF)',
                color: 'var(--status-error, #A24B46)',
                fontSize: '12.5px',
              }}
            >
              {askError}
            </div>
          )}

          {/* RAG Corpus Search & Clickable Citations */}
          <div
            style={{
              backgroundColor: 'var(--color-brand-cream, #FAF8F2)',
              border: '1px solid var(--border-default, #D9E2EA)',
              borderRadius: '12px',
              padding: '12px',
            }}
          >
            <form
              onSubmit={handleRagSearch}
              style={{ display: 'flex', gap: '6px', marginBottom: ragResults.length > 0 ? '10px' : 0 }}
            >
              <label htmlFor="ctk-ai-rag-search" style={{ position: 'absolute', width: '1px', height: '1px', overflow: 'hidden' }}>
                檢索 17300 教材與題庫知識片段
              </label>
              <input
                id="ctk-ai-rag-search"
                type="text"
                value={ragQuery}
                onChange={(e) => setRagQuery(e.target.value)}
                placeholder="快速檢索 17300 題庫／術科規範條目..."
                style={{
                  flex: 1,
                  minWidth: 0,
                  height: '36px',
                  padding: '0 10px',
                  borderRadius: '8px',
                  border: '1px solid var(--border-default, #D9E2EA)',
                  backgroundColor: '#FFFFFF',
                  fontSize: '12.5px',
                  color: 'var(--color-brand-charcoal, #26343D)',
                }}
              />
              <button
                type="submit"
                disabled={ragLoading || !ragQuery.trim()}
                className="btn btn-outline btn-sm"
                style={{ minHeight: '36px', padding: '0 10px', flexShrink: 0 }}
              >
                {ragLoading ? <Loader2 size={14} className="animate-spin" /> : <Search size={14} />}
                <span>檢索</span>
              </button>
            </form>

            {ragResults.length > 0 && (
              <div data-testid="ai-drawer-citations" style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <div style={{ fontSize: '11.5px', fontWeight: 700, color: 'var(--color-brand-deep-slate)' }}>
                  RAG 參考依據與教材片段（點擊帶入提問或展開全文）
                </div>
                {ragResults.map((cit) => {
                  const expanded = selectedCitationId === cit.id;
                  return (
                    <div
                      key={cit.id}
                      style={{
                        backgroundColor: '#FFFFFF',
                        border: '1px solid var(--border-subtle)',
                        borderRadius: '8px',
                        padding: '8px 10px',
                      }}
                    >
                      <button
                        type="button"
                        data-testid={`ai-citation-${cit.id}`}
                        onClick={() => handleCitationClick(cit)}
                        style={{
                          width: '100%',
                          textAlign: 'left',
                          background: 'none',
                          border: 'none',
                          padding: 0,
                          cursor: 'pointer',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '3px',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px', width: '100%' }}>
                          <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--color-brand-charcoal)' }}>
                            {cit.title}
                          </span>
                          <span className="badge badge-neutral" style={{ fontSize: '10px' }}>
                            {cit.sourceType}
                          </span>
                        </div>
                        <span
                          style={{
                            fontSize: '12px',
                            color: 'var(--text-secondary)',
                            lineHeight: 1.5,
                            display: expanded ? 'block' : '-webkit-box',
                            WebkitLineClamp: expanded ? undefined : 2,
                            WebkitBoxOrient: 'vertical',
                            overflow: expanded ? 'visible' : 'hidden',
                          }}
                        >
                          {cit.snippet}
                        </span>
                      </button>

                      {expanded && (
                        <div style={{ marginTop: '6px', display: 'flex', justifyContent: 'flex-end' }}>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={() => handleCitationNavigate(cit)}
                            style={{ fontSize: '11px', height: '28px', padding: '0 8px' }}
                          >
                            <span>前往對應學習頁面</span>
                            <ExternalLink size={12} aria-hidden="true" />
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Input Composer Footer */}
        <div
          style={{
            padding: '12px 18px 14px',
            backgroundColor: '#FFFFFF',
            borderTop: '1px solid var(--border-default, #D9E2EA)',
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
          }}
        >
          {showCodeBox && (
            <textarea
              value={codeSnippet}
              onChange={(e) => setCodeSnippet(e.target.value)}
              placeholder="貼上 HTML5 / CSS3 程式碼片段（選填）..."
              rows={3}
              aria-label="程式碼或題幹輔助片段"
              style={{
                width: '100%',
                padding: '8px 10px',
                borderRadius: '8px',
                border: '1px solid var(--border-default, #D9E2EA)',
                backgroundColor: 'var(--color-brand-cream, #FAF8F2)',
                fontFamily: 'var(--font-mono)',
                fontSize: '12px',
                resize: 'vertical',
                color: 'var(--color-brand-charcoal, #26343D)',
              }}
            />
          )}

          <textarea
            ref={promptInputRef}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                void handleAskSubmit();
              }
            }}
            placeholder={activeRole.placeholder}
            rows={2}
            aria-label="向 AI 學習助教提問"
            style={{
              width: '100%',
              padding: '10px 12px',
              borderRadius: '10px',
              border: '1px solid var(--border-default, #D9E2EA)',
              backgroundColor: 'var(--color-brand-cream, #FAF8F2)',
              fontSize: '13.5px',
              lineHeight: 1.5,
              resize: 'none',
              color: 'var(--color-brand-charcoal, #26343D)',
            }}
          />

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setShowCodeBox((v) => !v)}
                style={{ fontSize: '12px', padding: '0 8px' }}
              >
                <Code2 size={13} aria-hidden="true" />
                <span>{showCodeBox ? '收合程式碼欄' : '附帶程式碼'}</span>
              </button>
              {exchanges.length > 0 && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => {
                    setExchanges([]);
                    setAskError(null);
                  }}
                  style={{ fontSize: '12px', padding: '0 8px' }}
                >
                  <RotateCcw size={13} aria-hidden="true" />
                  <span>清空對話</span>
                </button>
              )}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => {
                  setIsOpen(false);
                  navigate('#ai-coach');
                }}
                style={{ fontSize: '12px' }}
              >
                完整 AI 教練
              </button>
              <button
                type="button"
                data-testid="ai-drawer-send-btn"
                className="btn btn-primary btn-sm"
                disabled={askLoading || !prompt.trim()}
                onClick={() => void handleAskSubmit()}
                style={{ minHeight: '36px', padding: '0 14px' }}
              >
                {askLoading ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
                <span>送出提問</span>
              </button>
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
};
