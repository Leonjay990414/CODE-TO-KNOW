import React, { useState, useEffect, useRef } from 'react';
import {
  Sparkles,
  Send,
  CheckCircle2,
  ChevronRight,
  BookOpen,
  ShieldCheck,
  ShieldAlert,
  Tag,
  Lightbulb,
  Code2,
  Database,
  Search,
  Cpu,
  Copy,
  Check,
  RotateCcw,
  Square,
  Loader2,
  LogIn,
} from 'lucide-react';
import { Navbar } from '../../components/Navbar';
import { Footer } from '../../components/Footer';
import { GlassSurface, GlassPanel, GlassButton } from '../../components/common';
import {
  BlurInHeadline,
  FlowingConnectors,
  LinkPreviewPopover,
  ParticleNetworkCanvas,
  SpotlightCard,
} from '../../components/motion';
import { useIsCoarsePointer } from '../../utils/motion';
import { useAuth } from '../../context/AuthContext';
import { useNavigation } from '../../context/NavigationContext';
import {
  aiApi,
  isDemoMode,
  AiAssistantRoleType,
  AiServiceStatusResponse,
  AiRagCitation,
} from '../../services/api';
import { sanitizeAndCheckPrompt } from '../../utils/aiSafetyFilter';
import { lintExamCode, CodeLintAnalysisResult } from '../../utils/codeLintRuleEngine';
import {
  classifyTechnology,
  generateFallbackResponse,
  AIS_009_PROMPT_METADATA,
  ResponseSource,
  ScaffoldingStage,
  TechnologyClassification,
} from '../../utils/aiFallbackEngine';

interface AICoachPageProps {
  onOpenTeacherApply?: () => void;
}

interface CoachScenario {
  id: string;
  topic: string;
  studentQuery: string;
  category: 'HTML' | 'CSS' | 'JAVASCRIPT';
  stage1: string; // 觀念聚焦
  stage2: string; // 思考破題
  stage3: string; // 邊界提點
  stage4: string; // 完整解構
}

const AI_SAFETY_DISCLAIMER_ZH =
  'AI 輔助生成僅供學習參考，可能存在誤差，無法取代官方標準答案；未經確認不會自動修改您的程式碼';

const COACH_ROLES: Array<{ id: AiAssistantRoleType; label: string; memberOnly?: boolean }> = [
  { id: 'RESOURCE_TUTOR', label: '教材助教' },
  { id: 'QUESTION_EXPLAINER', label: '題目解析' },
  { id: 'CODE_HELPER', label: '程式除錯' },
  { id: 'WRONG_COACH', label: '錯題教練', memberOnly: true },
  { id: 'LEARNING_ANALYST', label: '學習分析', memberOnly: true },
  { id: 'GENERAL_ASSISTANT', label: '全站問答' },
];

interface ChatMessage {
  role: 'user' | 'ai';
  text: string;
  stage?: ScaffoldingStage;
  source?: ResponseSource;
  categoryName?: string;
  guidingQuestion?: string;
  nextStep?: string;
  citations?: AiRagCitation[];
  providerLabel?: string;
  promptForRetry?: string;
  assistantRole?: AiAssistantRoleType;
  codeSnippetForRetry?: string;
  disclaimerZh?: string;
}

interface CoachErrorState {
  code: string;
  message: string;
  actionHint?: string;
}

function isCoachAbort(err: unknown, code?: string): boolean {
  if (code === 'REQUEST_ABORTED') return true;
  if (err instanceof Error && err.name === 'AbortError') return true;
  return false;
}

function formatCoachError(code?: string, message?: string): CoachErrorState {
  const normalized = (code || '').toUpperCase();
  if (normalized === 'AI_SERVICE_DISABLED') {
    return {
      code: 'AI_SERVICE_DISABLED',
      message: 'AI 輔助服務目前已由管理員暫停停用（AI_SERVICE_DISABLED）。',
      actionHint: '您仍可使用左側 17300 RAG 知識庫檢索、示範題組或前往學科刷題練習。',
    };
  }
  if (normalized === 'TOO_MANY_REQUESTS' || normalized === 'RATE_LIMITED' || normalized === 'HTTP_429') {
    return {
      code: normalized,
      message: '提問頻率過高（429 流量限制），請稍候約 30–60 秒後再點擊「重新提問」。',
      actionHint: '等待期間可先瀏覽左側考場盲點題組與 17300 教材知識片段。',
    };
  }
  if (normalized === 'REQUEST_TIMEOUT' || normalized === 'TIMEOUT') {
    return {
      code: normalized,
      message: 'AI 回應逾時，請點擊「重新提問」或精簡程式碼片段後再試。',
      actionHint: '若本地模型冷啟動中，重新送出通常可在數秒內完成回應。',
    };
  }
  return {
    code: normalized || 'AI_OFFLINE',
    message: message || '目前無法連線至 AI 後端服務，請稍後重試。',
    actionHint: '您可點擊「重新提問」或切換左側離線示範題組進行自主思考練習。',
  };
}

const COACH_SCENARIOS: CoachScenario[] = [
  {
    id: 's1',
    topic: '版面水平置中失效',
    category: 'CSS',
    studentQuery: '我在寫題組一外層容器時，設定了 width: 1024px，但畫面卻一直靠左對齊，沒有水平置中，為什麼？',
    stage1: '在 CSS 中，要讓一個「區塊元素（Block-level element）」在可用視窗中水平居中，必須讓瀏覽器自動分配左右邊界。你現在的外距（margin）是怎麼宣告的呢？',
    stage2: '許多初學者常誤用 `text-align: center;`，但那只能讓「行內文字」置中。若要讓 1024px 區塊本身置中，需要利用 `margin-left: auto;` 與 `margin-right: auto;`。',
    stage3: '【考場邊界細節】：若外層容器沒有設定固定寬度（width）或寬度設為 100%，則 `margin: 0 auto;` 將無法產生任何置中效果；同時請檢查是否有 float 屬性未清除干擾了排版流。',
    stage4: '【完整規範】：為外層包裹容器（如 `.layout-container`）設定 `width: 1024px; margin: 0 auto;`，便能完美符合丙級技術士檢定在各種螢幕解析度下的水平置中標準。',
  },
  {
    id: 's2',
    topic: 'CSS Float 導致父容器高度塌陷',
    category: 'CSS',
    studentQuery: '我在左右兩欄排版時對選單設定了 float: left，結果外層父容器的高度瞬間變成 0，背景色都不見了！',
    stage1: '當元素被設定為 `float: left;` 後，它就脫離了正常的「文件排版流 (Document Flow)」。此時父容器便無法「感知」浮動子元素的高度，因此發生高度塌陷。',
    stage2: '思考解決方向：我們需要告訴父容器「必須重新包裹住浮動的子元素」。傳統作法是使用清除浮動（Clearfix），或者觸發 BFC（Block Formatting Context）。',
    stage3: '【考場常見解法】：最簡潔且相容現代考場瀏覽器的方法，是在父容器加上 `overflow: hidden;`，或者在浮動元素後方加入 `<div style="clear: both;"></div>`。',
    stage4: '【現代化替代】：在 HTML5 檢定中，亦推薦直接將父容器改為 `display: flex;`，完全不需要使用 float 即可輕鬆達成左右並排，且天然具備等高自適應特性。',
  },
  {
    id: 's3',
    topic: '超連結 target 開啟錯誤',
    category: 'HTML',
    studentQuery: '點選左側選單的吉他社連結時，它都在全新的瀏覽器分頁開啟，沒有在右邊的主內容框顯示，扣分很重嗎？',
    stage1: '在考場評分標準中，「超連結未於指定框架開啟」會被判定為功能不符直接扣分。超連結預設的開啟方式是 `_self`，而全新視窗是 `_blank`。',
    stage2: '回想題目要求：右側的主內容區是一個 iframe，它具備 `name="main"` 屬性。你的 `<a>` 標籤的 `target` 屬性填寫了什麼？',
    stage3: '【關鍵對應】：超連結的 `target` 屬性值必須完全對應到右側 iframe 的 `name` 屬性值（區分大小寫）。例如 `target="main"` 對應 `<iframe name="main">`。',
    stage4: '【標準寫法】：撰寫 `<a href="guitar.html" target="main">吉他社</a>`，點擊後頁面便能精準在右側主框架中載入，不破壞首頁整體版面！',
  },
];

function getCitationHref(cit: AiRagCitation): string {
  if (cit.taskNumber !== undefined) return `#resources/practical/${cit.taskNumber}`;
  if (cit.page !== undefined) return `#resources/pdf?page=${cit.page}`;
  return '#resources/theory';
}

export const AICoachPage: React.FC<AICoachPageProps> = ({ onOpenTeacherApply }) => {
  const { user, openAuth } = useAuth();
  const { goToHome, goToCertifications, goToTheoryPractice } = useNavigation();
  const isCoarse = useIsCoarsePointer();
  const isAuthenticatedUser = Boolean(user && user.id !== 'demo-student' && user.id !== 'demo-teacher' && !isDemoMode);

  const [selectedScenario, setSelectedScenario] = useState<CoachScenario>(COACH_SCENARIOS[0]);
  const [currentQueryText, setCurrentQueryText] = useState<string>(COACH_SCENARIOS[0].studentQuery);
  const [currentCategory, setCurrentCategory] = useState<TechnologyClassification>(
    classifyTechnology(COACH_SCENARIOS[0].studentQuery)
  );
  const [currentStage, setCurrentStage] = useState<ScaffoldingStage>(1);
  const [customQuery, setCustomQuery] = useState<string>('');
  const [selectedRole, setSelectedRole] = useState<AiAssistantRoleType>('RESOURCE_TUTOR');
  const [codeSnippet, setCodeSnippet] = useState<string>('');
  const [showCodeCheck, setShowCodeCheck] = useState<boolean>(false);
  const [lintResult, setLintResult] = useState<CodeLintAnalysisResult | null>(null);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [safetyNotice, setSafetyNotice] = useState<string | null>(null);
  const [memberNotice, setMemberNotice] = useState<string | null>(null);
  const [coachError, setCoachError] = useState<CoachErrorState | null>(null);
  const [cancelledNotice, setCancelledNotice] = useState<string | null>(null);
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [isCustomMode, setIsCustomMode] = useState<boolean>(false);
  const [aiStatus, setAiStatus] = useState<AiServiceStatusResponse | null>(null);
  const [ragQuery, setRagQuery] = useState<string>('');
  const [ragResults, setRagResults] = useState<AiRagCitation[]>([]);
  const [ragCorpusCount, setRagCorpusCount] = useState<number | null>(null);
  const [isSearchingRag, setIsSearchingRag] = useState<boolean>(false);

  const coachAbortRef = useRef<AbortController | null>(null);
  const lastCoachRequestRef = useRef<{
    query: string;
    role: AiAssistantRoleType;
    codeSnippet: string;
  } | null>(null);

  useEffect(() => {
    return () => {
      coachAbortRef.current?.abort();
      coachAbortRef.current = null;
    };
  }, []);

  useEffect(() => {
    let mounted = true;
    aiApi
      .getStatus()
      .then((res) => {
        if (!mounted || !res?.success || !res.data) return;
        setAiStatus(res.data);
        if (typeof res.data.ragCorpusCount === 'number') {
          setRagCorpusCount(res.data.ragCorpusCount);
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!isAuthenticatedUser) {
      setActiveSessionId(null);
      return;
    }
    let mounted = true;
    aiApi
      .listSessions()
      .then((res) => {
        if (!mounted || !res?.success || !res.data?.sessions?.length) return;
        setActiveSessionId(res.data.sessions[0].id);
      })
      .catch(() => { });
    return () => {
      mounted = false;
    };
  }, [isAuthenticatedUser]);

  const handleRagSearch = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const q = ragQuery.trim();
    if (!q || isSearchingRag) return;
    setIsSearchingRag(true);
    try {
      const res = await aiApi.ragSearch(q, 4);
      if (res.success && res.data) {
        setRagResults(res.data.results || []);
        if (typeof res.data.corpusCount === 'number') {
          setRagCorpusCount(res.data.corpusCount);
        }
      }
    } catch {
      setRagResults([]);
    } finally {
      setIsSearchingRag(false);
    }
  };

  const [messages, setMessages] = useState<ChatMessage[]>([
    { role: 'user', text: COACH_SCENARIOS[0].studentQuery },
    {
      role: 'ai',
      text: COACH_SCENARIOS[0].stage1,
      stage: 1,
      source: 'DEMO',
      categoryName: 'CSS 視覺樣式',
      guidingQuestion: '你現在的外距（margin）是怎麼宣告的呢？',
      nextStep: '檢查外層包裹容器是否有設定明確寬度（width）與 margin 屬性。',
    },
  ]);

  const handleSelectScenario = (sc: CoachScenario) => {
    setSelectedScenario(sc);
    setIsCustomMode(false);
    setCurrentQueryText(sc.studentQuery);
    setCurrentCategory(classifyTechnology(sc.studentQuery));
    setCurrentStage(1);
    setMessages([
      { role: 'user', text: sc.studentQuery },
      {
        role: 'ai',
        text: sc.stage1,
        stage: 1,
        source: 'DEMO',
        categoryName: sc.category === 'CSS' ? 'CSS 視覺樣式' : 'HTML 網頁結構',
        guidingQuestion: '請先回想核心規範與標籤屬性關係。',
        nextStep: '點選上方按鈕推進至第 2 階思考破題。',
      },
    ]);
  };

  const handleNextStage = () => {
    if (currentStage >= 4) return;
    const nextStage = (currentStage + 1) as ScaffoldingStage;
    setCurrentStage(nextStage);

    if (!isCustomMode) {
      let text = '';
      if (nextStage === 2) text = selectedScenario.stage2;
      else if (nextStage === 3) text = selectedScenario.stage3;
      else if (nextStage === 4) text = selectedScenario.stage4;

      setMessages((prev) => [
        ...prev,
        {
          role: 'ai',
          text,
          stage: nextStage,
          source: 'DEMO',
          categoryName: currentCategory.nameZh,
        },
      ]);
    } else {
      // Custom query progression using offline fallback engine
      const fallback = generateFallbackResponse(currentQueryText, nextStage, {
        isDemoScenario: false,
        hasActiveLlmKey: false,
      });

      setMessages((prev) => [
        ...prev,
        {
          role: 'ai',
          text: fallback.contentZh,
          stage: nextStage,
          source: fallback.source,
          categoryName: fallback.categoryName,
          guidingQuestion: fallback.guidingQuestionZh,
          nextStep: fallback.nextStepZh,
        },
      ]);
    }
  };

  const handleStopGeneration = () => {
    if (coachAbortRef.current) {
      coachAbortRef.current.abort();
      coachAbortRef.current = null;
    }
    setIsGenerating(false);
    setCoachError(null);
    setCancelledNotice('已停止本次 AI 教練生成，您可以修改題目或點擊「重新提問」。');
  };

  const handleCopyAnswer = async (idx: number, text: string) => {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        setCopiedIdx(idx);
        window.setTimeout(() => {
          setCopiedIdx((prev) => (prev === idx ? null : prev));
        }, 2000);
      }
    } catch {
      // Clipboard API unavailable
    }
  };

  const executeCustomQuery = async (
    rawText: string,
    roleOverride?: AiAssistantRoleType,
    snippetOverride?: string
  ) => {
    if (!rawText.trim() || isGenerating) return;

    const safetyCheck = sanitizeAndCheckPrompt(rawText);
    setSafetyNotice(safetyCheck.pedagogicalDisclaimerZh);

    const userText = safetyCheck.sanitizedPrompt;
    const snippetToCheck = (snippetOverride ?? codeSnippet).trim();
    const effectiveRole: AiAssistantRoleType =
      roleOverride ?? (snippetToCheck ? 'CODE_HELPER' : selectedRole);

    if (snippetToCheck) {
      setLintResult(lintExamCode(snippetToCheck));
    }

    lastCoachRequestRef.current = {
      query: userText,
      role: effectiveRole,
      codeSnippet: snippetToCheck,
    };

    setCustomQuery('');
    setIsCustomMode(true);
    setCoachError(null);
    setCancelledNotice(null);
    setMemberNotice(null);
    setCurrentQueryText(userText);
    const cat = classifyTechnology(userText);
    setCurrentCategory(cat);
    const targetStage: ScaffoldingStage = safetyCheck.enforceSocraticMode ? 1 : 1;
    setCurrentStage(targetStage);

    const isDeepMemberMode = effectiveRole === 'WRONG_COACH' || effectiveRole === 'LEARNING_ANALYST';
    if (isDeepMemberMode && !isAuthenticatedUser) {
      setMemberNotice('「錯題教練 / 學習分析」登入會員後可存取個人錯題與學習歷程；目前先為您提供 17300 RAG 知識庫引導。');
    }

    setMessages((prev) => [...prev, { role: 'user', text: userText }]);

    coachAbortRef.current?.abort();
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    coachAbortRef.current = controller;
    setIsGenerating(true);

    try {
      let askRes;
      if (snippetToCheck && isAuthenticatedUser) {
        askRes = await aiApi.codeReview(
          {
            prompt: userText,
            codeSnippet: snippetToCheck,
            stage: targetStage,
          },
          { signal: controller?.signal }
        );
        if (!askRes.success && askRes.error?.code === 'HTTP_404') {
          askRes = await aiApi.ask(
            {
              prompt: userText,
              assistantRole: effectiveRole,
              stage: targetStage,
              codeSnippet: snippetToCheck,
            },
            { signal: controller?.signal }
          );
        }
      } else if (isDeepMemberMode && isAuthenticatedUser) {
        askRes = await aiApi.studyAssistant(
          {
            prompt: userText,
            assistantRole: effectiveRole,
            stage: targetStage,
            codeSnippet: snippetToCheck || undefined,
          },
          { signal: controller?.signal }
        );
        if (!askRes.success && askRes.error?.code === 'HTTP_404') {
          askRes = await aiApi.ask(
            {
              prompt: userText,
              assistantRole: effectiveRole,
              stage: targetStage,
              codeSnippet: snippetToCheck || undefined,
            },
            { signal: controller?.signal }
          );
        }
      } else {
        askRes = await aiApi.ask(
          {
            prompt: userText,
            assistantRole: effectiveRole,
            stage: targetStage,
            codeSnippet: snippetToCheck || undefined,
          },
          { signal: controller?.signal }
        );
      }

      if (isCoachAbort(null, askRes.error?.code) || controller?.signal.aborted) {
        setCancelledNotice('已停止本次 AI 教練生成。');
        return;
      }

      if (askRes.success && askRes.data?.answer) {
        const data = askRes.data;
        if (isAuthenticatedUser) {
          // Persist user & assistant turn in session history asynchronously
          (async () => {
            try {
              let sessionId = activeSessionId;
              if (!sessionId) {
                const created = await aiApi.createSession({
                  contextType: snippetToCheck ? 'CODE_DEBUG' : 'PRACTICAL_STEP',
                  title: userText.slice(0, 48),
                });
                if (created.success && created.data?.session) {
                  sessionId = created.data.session.id;
                  setActiveSessionId(sessionId);
                }
              }
              if (sessionId) {
                await aiApi.sendMessage(sessionId, {
                  prompt: userText,
                  codeSnippet: snippetToCheck || undefined,
                  stage: targetStage,
                });
              }
            } catch {
              // Non-blocking persistence sync
            }
          })();
        }

        const findings = data.snippetFindings ?? data.snippetSignals ?? [];
        setMessages((prev) => [
          ...prev,
          {
            role: 'ai',
            text: data.answer,
            stage: (data.scaffoldingStage as ScaffoldingStage) || targetStage,
            source: data.llmConnected ? 'DEMO' : 'OFFLINE',
            categoryName: `${cat.nameZh} · ${data.mode}`,
            providerLabel: data.model ? `${data.provider} (${data.model})` : data.provider,
            citations: data.citations || [],
            promptForRetry: userText,
            assistantRole: effectiveRole,
            codeSnippetForRetry: snippetToCheck || undefined,
            disclaimerZh: data.disclaimerZh,
            guidingQuestion:
              findings.length > 0
                ? findings.join('；')
                : safetyCheck.enforceSocraticMode
                ? '請依上述 17300 教材線索先嘗試修正，再與教練核對思考脈絡。'
                : undefined,
          },
        ]);
        return;
      }

      // Surface disabled / 429 / timeout explicitly with actionable recovery
      const errCode = (askRes.error?.code || '').toUpperCase();
      if (
        errCode === 'AI_SERVICE_DISABLED' ||
        errCode === 'TOO_MANY_REQUESTS' ||
        errCode === 'RATE_LIMITED' ||
        errCode === 'HTTP_429' ||
        errCode === 'REQUEST_TIMEOUT' ||
        errCode === 'TIMEOUT'
      ) {
        setCoachError(formatCoachError(errCode, askRes.error?.message));
        return;
      }
    } catch (err) {
      if (isCoachAbort(err) || controller?.signal.aborted) {
        setCancelledNotice('已停止本次 AI 教練生成。');
        return;
      }
      // Fall through to offline resilience below
    } finally {
      if (coachAbortRef.current === controller) {
        coachAbortRef.current = null;
      }
      setIsGenerating(false);
    }

    if (controller?.signal.aborted) return;

    if (isAuthenticatedUser) {
      try {
        let sessionId = activeSessionId;
        if (!sessionId) {
          const created = await aiApi.createSession({
            contextType: snippetToCheck ? 'CODE_DEBUG' : 'PRACTICAL_STEP',
            title: userText.slice(0, 48),
          });
          if (created.success && created.data?.session) {
            sessionId = created.data.session.id;
            setActiveSessionId(sessionId);
          }
        }
        if (sessionId) {
          const sent = await aiApi.sendMessage(sessionId, {
            prompt: userText,
            codeSnippet: snippetToCheck || undefined,
            stage: targetStage,
          });
          if (sent.success && sent.data?.assistantMessage) {
            setMessages((prev) => [
              ...prev,
              {
                role: 'ai',
                text: sent.data!.assistantMessage.content,
                stage: targetStage,
                source: 'OFFLINE',
                categoryName: `${cat.nameZh} · PostgreSQL 同步`,
                promptForRetry: userText,
                assistantRole: effectiveRole,
                codeSnippetForRetry: snippetToCheck || undefined,
                guidingQuestion: safetyCheck.enforceSocraticMode
                  ? '請依上述規則線索先行修正一小段再測試結果。'
                  : undefined,
              },
            ]);
            return;
          }
        }
      } catch {
        // Fallback smoothly to local offline rules if server unavailable
      }
    }

    setCoachError(formatCoachError('NETWORK_ERROR', '後端 AI 服務目前離線，已自動切換本機離線規則引導。'));
    const fallback = generateFallbackResponse(userText, targetStage, {
      isDemoScenario: false,
      hasActiveLlmKey: false,
    });

    setMessages((prev) => [
      ...prev,
      {
        role: 'ai',
        text: fallback.contentZh,
        stage: targetStage,
        source: fallback.source,
        categoryName: fallback.categoryName,
        guidingQuestion: fallback.guidingQuestionZh,
        nextStep: fallback.nextStepZh,
        promptForRetry: userText,
        assistantRole: effectiveRole,
        codeSnippetForRetry: snippetToCheck || undefined,
      },
    ]);
  };

  const handleSendCustomQuery = async (e: React.FormEvent) => {
    e.preventDefault();
    await executeCustomQuery(customQuery);
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', backgroundColor: 'var(--surface-base)' }}>
      <Navbar onOpenAuth={openAuth} onOpenTeacherApply={onOpenTeacherApply} />

      <main style={{ flex: 1, paddingBottom: 'var(--space-16)' }}>
        {/* Breadcrumb Header */}
        <section
          style={{
            position: 'relative',
            overflow: 'hidden',
            backgroundColor: 'var(--surface-base)',
            borderBottom: '1px solid var(--border-subtle)',
            padding: 'var(--space-8) 0',
          }}
        >
          {!isCoarse && (
            <div
              aria-hidden="true"
              style={{
                position: 'absolute',
                inset: 0,
                pointerEvents: 'none',
                opacity: 0.45,
                zIndex: 0,
              }}
            >
              <ParticleNetworkCanvas nodeCount={14} />
            </div>
          )}
          <div className="container-workspace" style={{ position: 'relative', zIndex: 1 }}>
            <nav className="breadcrumb-nav" aria-label="導覽路徑" style={{ marginBottom: '12px' }}>
              <a href="#hero" onClick={(e) => { e.preventDefault(); goToHome(); }}>首頁</a>
              <span>/</span>
              <a href="#certifications" onClick={(e) => { e.preventDefault(); goToCertifications(); }}>證照中心</a>
              <span>/</span>
              <span style={{ color: 'var(--text-primary)', fontWeight: 600 }}>4 階 AI 學習教練 (Scaffolding Coach)</span>
            </nav>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px', flexWrap: 'wrap' }}>
                  <span className="badge badge-gold" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                    <Sparkles size={12} color="#7C663D" />
                    <span>CODE TO KNOW 2.0 · RAG + 蘇格拉底鷹架</span>
                  </span>
                  <span className="badge badge-neutral" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                    <Cpu size={12} color={aiStatus?.ollamaReachable ? '#15803D' : '#526B7B'} />
                    <span>
                      Ollama：{aiStatus?.ollamaReachable ? '已連線' : '離線備援'}
                      {aiStatus?.qwenModelReady ? ` · ${aiStatus.ollamaModel || 'Qwen'} 就緒` : ''}
                    </span>
                  </span>
                  <span className="badge badge-neutral" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                    <Database size={12} color="#526B7B" />
                    <span>17300 RAG 語料：{ragCorpusCount ?? aiStatus?.ragCorpusCount ?? 0} 筆</span>
                  </span>
                  <span className="badge badge-neutral">
                    <span>Prompt {AIS_009_PROMPT_METADATA.version}</span>
                  </span>
                </div>
                <BlurInHeadline>
                  <h1 className="text-h2" style={{ fontSize: '28px' }}>
                    CODE TO KNOW 4 階 AI 學習鷹架
                  </h1>
                </BlurInHeadline>
              </div>

              <GlassButton
                tone="ivory"
                className="btn btn-outline btn-sm"
                onClick={() => goToTheoryPractice('web-design-c')}
              >
                <BookOpen size={15} />
                <span>回學科刷題應用</span>
              </GlassButton>
            </div>
          </div>
        </section>

        {/* Philosophy & Transparency Banner */}
        <div className="container-workspace" style={{ marginTop: '20px' }}>
          <GlassSurface variant="surface" padding="4px" style={{ borderRadius: '16px' }}>
          <div
            className="demo-banner"
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '8px',
              backgroundColor: 'var(--color-brand-cream, #FAF8F2)',
              border: '1px solid var(--color-brand-ice-slate, #D9E2EA)',
              borderLeft: '4px solid var(--color-brand-gold, #BDA77E)',
              padding: '16px 20px',
              borderRadius: 'var(--radius-md, 12px)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <Sparkles size={16} color="var(--color-brand-deep-slate, #526B7B)" />
              <strong style={{ fontSize: '15px', color: 'var(--text-primary, #26343D)' }}>
                AI 鷹架教學展示版
              </strong>
              <span
                style={{
                  fontSize: '11px',
                  padding: '2px 8px',
                  borderRadius: '10px',
                  backgroundColor: 'rgba(189, 167, 126, 0.2)',
                  color: '#7C663D',
                  fontWeight: 600,
                }}
              >
                展示版運行中
              </span>
            </div>
            <div style={{ fontSize: '13px', lineHeight: 1.7, color: 'var(--text-secondary, #526B7B)' }}>
              <strong>引擎狀態：</strong>
              {aiStatus
                ? `${aiStatus.provider}（${aiStatus.mode}）— ${aiStatus.disclaimerZh}`
                : '支援 17300 教材 RAG 檢索與 4 階蘇格拉底引導；若本地 LLM 離線將自動切換至離線教學規則引擎。'}
            </div>
            <div style={{ fontSize: '12px', lineHeight: 1.6, color: 'var(--color-brand-deep-slate, #526B7B)', borderTop: '1px solid rgba(217, 226, 234, 0.6)', paddingTop: '8px' }}>
              教育核心精神：AI 不應取代學生的獨立思考。CODE TO KNOW 4 階學習鷹架透過「觀念聚焦 → 思考破題 → 邊界提點 → 完整解構」的層遞啟發，陪伴你親自寫出正確解法。
            </div>
            <div style={{ marginTop: '6px' }}>
              <FlowingConnectors
                nodes={[
                  { label: '觀念聚焦', caption: '鎖定核心考點與規則' },
                  { label: '思考破題', caption: '引導推演而非爆雷' },
                  { label: '邊界提點', caption: '檢查考場常見扣分處' },
                  { label: '完整解構', caption: '核對正確結構與語法' },
                ]}
              />
            </div>
          </div>
          </GlassSurface>
        </div>

        {/* Coach Interactive Interface */}
        <div className="container-workspace" style={{ marginTop: '24px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'minmax(260px, 300px) minmax(0, 1fr)', gap: '24px', alignItems: 'stretch' }} className="coach-grid">
            {/* Left Column: Common Scenarios & Classification */}
            <aside>
              {/* Active Classification Badge */}
              <SpotlightCard className="card ctk-glass-card" style={{ padding: '16px', marginBottom: '16px', borderLeft: '4px solid var(--color-brand-gold)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '6px' }}>
                  <Tag size={14} color="var(--color-brand-gold-text)" />
                  <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--color-brand-deep-slate)' }}>當前問題技術分類</span>
                </div>
                <div style={{ fontSize: '14px', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '4px' }}>
                  {currentCategory.nameZh}
                </div>
                <div style={{ fontSize: '12px', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                  {currentCategory.focusZh}
                </div>
              </SpotlightCard>

              <GlassPanel style={{ padding: '20px', marginBottom: '20px' }}>
                <h3 style={{ fontSize: '15px', fontWeight: 700, marginBottom: '12px' }}>
                  考場常見盲點題組
                </h3>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {COACH_SCENARIOS.map((sc) => {
                    const isSelected = !isCustomMode && selectedScenario.id === sc.id;
                    return (
                      <button
                        key={sc.id}
                        type="button"
                        onClick={() => handleSelectScenario(sc)}
                        style={{
                          textAlign: 'left',
                          padding: '12px',
                          borderRadius: 'var(--radius-sm)',
                          border: isSelected ? '1px solid var(--color-brand-gold)' : '1px solid var(--border-subtle)',
                          backgroundColor: isSelected ? 'var(--surface-sunken)' : 'transparent',
                          color: isSelected ? 'var(--color-brand-deep-slate)' : 'var(--text-primary)',
                          fontWeight: isSelected ? 700 : 500,
                          fontSize: '13px',
                          cursor: 'pointer',
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2px' }}>
                          <span style={{ fontSize: '11px', color: 'var(--color-brand-gold-text)', fontWeight: 700 }}>
                            {sc.category} 考題
                          </span>
                          <span style={{ fontSize: '10px', padding: '1px 4px', borderRadius: '4px', backgroundColor: 'var(--border-subtle)' }}>
                            DEMO
                          </span>
                        </div>
                        <div>{sc.topic}</div>
                      </button>
                    );
                  })}
                </div>
              </GlassPanel>

              {/* 17300 RAG Knowledge Search */}
              <GlassPanel style={{ padding: '18px', marginBottom: '20px' }}>
                <h4 style={{ fontSize: '14px', fontWeight: 700, marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Search size={15} color="var(--color-brand-deep-slate)" />
                  <span>17300 RAG 知識即時檢索</span>
                </h4>
                <form onSubmit={handleRagSearch} style={{ display: 'flex', gap: '6px', marginBottom: '10px' }}>
                  <input
                    type="text"
                    value={ragQuery}
                    onChange={(e) => setRagQuery(e.target.value)}
                    placeholder="搜尋考規、題庫或扣分規則..."
                    aria-label="搜尋 17300 教材知識庫"
                    style={{
                      flex: 1,
                      minWidth: 0,
                      padding: '8px 10px',
                      borderRadius: '6px',
                      border: '1px solid var(--border-default)',
                      fontSize: '12px',
                    }}
                  />
                  <button type="submit" className="btn btn-outline btn-xs" disabled={isSearchingRag}>
                    {isSearchingRag ? '檢索中' : '檢索'}
                  </button>
                </form>
                {ragResults.length > 0 && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '240px', overflowY: 'auto' }}>
                    {ragResults.map((cit) => (
                      <div
                        key={cit.id}
                        style={{
                          padding: '8px 10px',
                          borderRadius: '6px',
                          border: '1px solid var(--border-subtle)',
                          backgroundColor: 'var(--surface-sunken)',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '4px',
                        }}
                      >
                        <button
                          type="button"
                          onClick={() => setCustomQuery(`請說明「${cit.title}」的考點與實作注意事項`)}
                          style={{
                            textAlign: 'left',
                            padding: 0,
                            border: 'none',
                            background: 'none',
                            cursor: 'pointer',
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', gap: '4px', alignItems: 'center', flexWrap: 'wrap' }}>
                            <span style={{ fontSize: '11px', fontWeight: 700, color: 'var(--color-brand-deep-slate)' }}>
                              [{cit.sourceType}] {cit.title}
                            </span>
                            <span style={{ fontSize: '10px', color: 'var(--color-brand-gold-text)', fontWeight: 700 }}>
                              {cit.taskNumber !== undefined ? `題組 ${cit.taskNumber}` : ''}
                              {cit.page !== undefined ? ` 第 ${cit.page} 頁` : ''}
                            </span>
                          </div>
                          <div style={{ fontSize: '11px', color: 'var(--text-secondary)', marginTop: '2px' }}>
                            {cit.snippet.slice(0, 80)}...
                          </div>
                        </button>
                        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                          <LinkPreviewPopover
                            href={getCitationHref(cit)}
                            label="預覽全文摘要"
                            previewTitle={cit.title}
                            previewDescription={cit.snippet}
                            domainLabel={`${cit.sourceType}${cit.taskNumber !== undefined ? ` · 題組 ${cit.taskNumber}` : ''}${cit.page !== undefined ? ` · 第 ${cit.page} 頁` : ''}`}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </GlassPanel>

              {/* Scaffolding Stage Explanation */}
              <GlassPanel style={{ padding: '20px' }}>
                <h4 style={{ fontSize: '14px', fontWeight: 700, marginBottom: '12px' }}>
                  4 階鷹架階段說明
                </h4>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '12px', lineHeight: 1.6 }}>
                  <div>
                    <strong style={{ color: 'var(--color-brand-deep-slate)' }}>1. 觀念聚焦：</strong>喚醒核心原理，點出檢定本質。
                  </div>
                  <div>
                    <strong style={{ color: 'var(--color-brand-deep-slate)' }}>2. 思考破題：</strong>拆解問題步驟，掃除常見迷思。
                  </div>
                  <div>
                    <strong style={{ color: 'var(--color-brand-deep-slate)' }}>3. 邊界提點：</strong>考場失分防呆，注意例外條件。
                  </div>
                  <div>
                    <strong style={{ color: 'var(--color-brand-deep-slate)' }}>4. 完整解構：</strong>推導完整語法，融會貫通。
                  </div>
                </div>
              </GlassPanel>
            </aside>

            {/* Right Column: Chat Dialog & Step Controller */}
            <GlassSurface variant="panel" padding="10px">
            <div className="card" style={{ padding: '24px', backgroundColor: '#FFFFFF', display: 'flex', flexDirection: 'column', minHeight: '580px' }}>
              {/* Stepper Status Bar */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', borderBottom: '1px solid var(--border-subtle)', paddingBottom: '16px', flexWrap: 'wrap', gap: '8px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <div style={{ fontSize: '14px', fontWeight: 700, color: 'var(--color-brand-charcoal)' }}>
                    當前引導進度：第 {currentStage} 階 / 共 4 階
                  </div>
                  <span className="badge badge-neutral" style={{ fontSize: '11px' }}>
                    {isCustomMode ? '本機離線規則型展示版' : '示範題組展示版 (本機引導)'}
                  </span>
                </div>

                {currentStage < 4 ? (
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={handleNextStage}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', borderColor: 'var(--color-brand-gold)', color: 'var(--color-brand-deep-slate)' }}
                  >
                    <span>進一步深入：解鎖第 {currentStage + 1} 階提示</span>
                    <ChevronRight size={14} />
                  </button>
                ) : (
                  <span style={{ fontSize: '12px', color: '#2E7D32', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <CheckCircle2 size={16} />
                    已完整解構此概念！
                  </span>
                )}
              </div>

              {/* Message Stream */}
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '16px', overflowY: 'auto', marginBottom: '20px' }}>
                {messages.map((m, idx) => {
                  const isAi = m.role === 'ai';
                  return (
                    <div
                      key={idx}
                      style={{
                        display: 'flex',
                        gap: '12px',
                        alignItems: 'flex-start',
                        flexDirection: isAi ? 'row' : 'row-reverse',
                      }}
                    >
                      {/* Avatar */}
                      <div
                        style={{
                          width: '36px',
                          height: '36px',
                          borderRadius: '50%',
                          backgroundColor: isAi ? 'var(--color-brand-deep-slate)' : '#D9D2C4',
                          color: isAi ? '#FFFFFF' : 'var(--text-primary)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                          fontSize: '12px',
                          fontWeight: 700,
                        }}
                      >
                        {isAi ? <Sparkles size={18} color="#BDA77E" /> : '學員'}
                      </div>

                      {/* Bubble */}
                      <div
                        className="fade-in-section is-visible"
                        style={{
                          maxWidth: '80%',
                          padding: '14px 18px',
                          borderRadius: 'var(--radius-md)',
                          backgroundColor: isAi ? 'var(--surface-sunken)' : 'var(--color-brand-deep-slate)',
                          color: isAi ? 'var(--text-primary)' : '#FFFFFF',
                          fontSize: '13px',
                          lineHeight: 1.8,
                          border: isAi ? '1px solid var(--border-subtle)' : 'none',
                        }}
                      >
                        {isAi && (
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px', gap: '8px' }}>
                            <span style={{ fontSize: '11px', fontWeight: 700, color: 'var(--color-brand-gold-text)' }}>
                              {m.stage === 1 && '【第 1 階 · 觀念聚焦】'}
                              {m.stage === 2 && '【第 2 階 · 思考破題】'}
                              {m.stage === 3 && '【第 3 階 · 邊界提點】'}
                              {m.stage === 4 && '【第 4 階 · 完整解構】'}
                            </span>
                            <span
                              style={{
                                fontSize: '10px',
                                padding: '1px 6px',
                                borderRadius: '4px',
                                backgroundColor: m.source === 'DEMO' ? '#E8DCD8' : '#D9E2EA',
                                color: '#2B3A42',
                                fontWeight: 600,
                              }}
                            >
                              {m.providerLabel ? m.providerLabel : m.source === 'DEMO' ? 'DEMO 示範' : 'OFFLINE 備援'}
                            </span>
                          </div>
                        )}
                        <div style={{ whiteSpace: 'pre-wrap' }}>{m.text}</div>

                        {isAi && m.citations && m.citations.length > 0 && (
                          <div style={{ marginTop: '10px', padding: '10px 12px', backgroundColor: '#FFFFFF', borderRadius: '6px', border: '1px solid var(--border-default)', fontSize: '12px' }}>
                            <div style={{ fontWeight: 700, color: 'var(--color-brand-deep-slate)', marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                              <ShieldCheck size={13} color="#15803D" />
                              <span>17300 RAG 引用來源 ({m.citations.length})</span>
                            </div>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                              {m.citations.map((c) => (
                                <div key={c.id} style={{ padding: '6px 8px', backgroundColor: 'var(--surface-sunken)', borderRadius: '4px' }}>
                                  <div style={{ fontWeight: 700, color: 'var(--color-brand-charcoal)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px', flexWrap: 'wrap' }}>
                                    <span>
                                      {c.title} <span style={{ fontWeight: 500, color: 'var(--color-brand-deep-slate)' }}>({c.sourceType})</span>
                                    </span>
                                    <span style={{ fontSize: '10.5px', color: 'var(--color-brand-gold-text)' }}>
                                      {c.taskNumber !== undefined ? `題組 ${c.taskNumber}` : ''}
                                      {c.page !== undefined ? `${c.taskNumber !== undefined ? ' · ' : ''}第 ${c.page} 頁` : ''}
                                    </span>
                                  </div>
                                  <div style={{ color: 'var(--text-secondary)', fontSize: '11px', marginTop: '2px' }}>{c.snippet}</div>
                                  <div style={{ marginTop: '4px', display: 'flex', justifyContent: 'flex-end' }}>
                                    <LinkPreviewPopover
                                      href={getCitationHref(c)}
                                      label="來源預覽"
                                      previewTitle={c.title}
                                      previewDescription={c.snippet}
                                      domainLabel={`${c.sourceType}${c.taskNumber !== undefined ? ` · 題組 ${c.taskNumber}` : ''}${c.page !== undefined ? ` · 第 ${c.page} 頁` : ''}`}
                                    />
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Guiding Question or Next Step */}
                        {isAi && m.guidingQuestion && (
                          <div style={{ marginTop: '8px', padding: '8px 12px', backgroundColor: 'var(--surface-base)', borderRadius: 'var(--radius-sm)', border: '1px dashed var(--border-default)', fontSize: '12px' }}>
                            <div style={{ fontWeight: 600, color: 'var(--color-brand-deep-slate)', marginBottom: '2px' }}>
                              啟發式自問引導：
                            </div>
                            <div style={{ color: 'var(--text-secondary)' }}>{m.guidingQuestion}</div>
                          </div>
                        )}

                        {isAi && (
                          <div style={{ marginTop: '10px', paddingTop: '8px', borderTop: '1px solid var(--border-subtle)', display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                            <button
                              type="button"
                              data-testid={`ai-coach-copy-${idx}`}
                              className="btn btn-ghost btn-xs"
                              onClick={() => void handleCopyAnswer(idx, m.text)}
                              style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '11.5px', color: 'var(--color-brand-deep-slate)' }}
                            >
                              {copiedIdx === idx ? <Check size={12} aria-hidden="true" /> : <Copy size={12} aria-hidden="true" />}
                              <span>{copiedIdx === idx ? '已複製' : '複製回答'}</span>
                            </button>
                            {m.promptForRetry && (
                              <button
                                type="button"
                                data-testid={`ai-coach-retry-${idx}`}
                                className="btn btn-ghost btn-xs"
                                disabled={isGenerating}
                                onClick={() =>
                                  void executeCustomQuery(
                                    m.promptForRetry!,
                                    m.assistantRole,
                                    m.codeSnippetForRetry
                                  )
                                }
                                style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '11.5px', color: 'var(--color-brand-deep-slate)' }}
                              >
                                <RotateCcw size={12} aria-hidden="true" />
                                <span>重新提問</span>
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
                {isGenerating && (
                  <div data-testid="ai-coach-thinking" style={{ display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'wrap' }}>
                    <div
                      style={{
                        width: '36px',
                        height: '36px',
                        borderRadius: '50%',
                        backgroundColor: 'var(--color-brand-deep-slate)',
                        color: '#FFFFFF',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                      }}
                    >
                      <Loader2 size={18} color="#BDA77E" className="animate-spin" aria-hidden="true" />
                    </div>
                    <div
                      style={{
                        padding: '12px 18px',
                        borderRadius: 'var(--radius-md)',
                        backgroundColor: 'var(--surface-sunken)',
                        color: 'var(--text-secondary)',
                        fontSize: '13px',
                        border: '1px solid var(--border-subtle)',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '10px',
                        flexWrap: 'wrap',
                      }}
                    >
                      <span>AI 教練正在檢索 17300 教材並組織蘇格拉底引導步驟...</span>
                      <button
                        type="button"
                        data-testid="ai-coach-stop-btn"
                        className="btn btn-outline btn-xs"
                        onClick={handleStopGeneration}
                        style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '11.5px' }}
                      >
                        <Square size={11} aria-hidden="true" />
                        <span>停止生成</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {memberNotice && (
                <div
                  data-testid="ai-coach-member-prompt"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '10px',
                    flexWrap: 'wrap',
                    padding: '10px 14px',
                    marginBottom: '10px',
                    borderRadius: 'var(--radius-sm, 6px)',
                    backgroundColor: 'var(--status-info-bg, #EDF3F7)',
                    border: '1px solid var(--border-default, #D9E2EA)',
                    fontSize: '12px',
                    color: 'var(--color-brand-deep-slate, #526B7B)',
                  }}
                >
                  <span>{memberNotice}</span>
                  <button
                    type="button"
                    className="btn btn-outline btn-xs"
                    onClick={() => openAuth('login')}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                  >
                    <LogIn size={12} aria-hidden="true" />
                    <span>登入會員</span>
                  </button>
                </div>
              )}

              {cancelledNotice && !isGenerating && (
                <div
                  data-testid="ai-coach-cancelled-notice"
                  style={{
                    padding: '8px 12px',
                    marginBottom: '10px',
                    borderRadius: '6px',
                    backgroundColor: 'var(--surface-sunken)',
                    border: '1px solid var(--border-default)',
                    fontSize: '12px',
                    color: 'var(--color-brand-deep-slate)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '8px',
                    flexWrap: 'wrap',
                  }}
                >
                  <span>{cancelledNotice}</span>
                  {lastCoachRequestRef.current && (
                    <button
                      type="button"
                      className="btn btn-ghost btn-xs"
                      onClick={() => {
                        const last = lastCoachRequestRef.current;
                        if (last) void executeCustomQuery(last.query, last.role, last.codeSnippet);
                      }}
                    >
                      <RotateCcw size={12} aria-hidden="true" />
                      <span>重新提問</span>
                    </button>
                  )}
                </div>
              )}

              {coachError && (
                <div
                  role="alert"
                  data-testid="ai-coach-error-alert"
                  style={{
                    padding: '10px 14px',
                    marginBottom: '10px',
                    borderRadius: '6px',
                    backgroundColor: 'var(--status-error-bg, #F8EFEF)',
                    border: '1px solid rgba(162, 75, 70, 0.3)',
                    color: 'var(--status-error, #A24B46)',
                    fontSize: '12.5px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '6px',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 700 }}>
                    <ShieldAlert size={14} aria-hidden="true" />
                    <span>{coachError.message}</span>
                  </div>
                  {coachError.actionHint && (
                    <div style={{ fontSize: '12px', color: 'var(--color-brand-charcoal)' }}>{coachError.actionHint}</div>
                  )}
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    {lastCoachRequestRef.current && coachError.code !== 'AI_SERVICE_DISABLED' && (
                      <button
                        type="button"
                        data-testid="ai-coach-error-retry-btn"
                        className="btn btn-outline btn-xs"
                        onClick={() => {
                          const last = lastCoachRequestRef.current;
                          if (last) void executeCustomQuery(last.query, last.role, last.codeSnippet);
                        }}
                      >
                        <RotateCcw size={12} aria-hidden="true" />
                        <span>重新提問</span>
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn btn-ghost btn-xs"
                      onClick={() => goToTheoryPractice('web-design-c')}
                    >
                      <span>前往學科題庫練習</span>
                    </button>
                  </div>
                </div>
              )}

              {/* CTK-AUDIT-010: Educational Integrity & Independent Thinking Prompt */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '8px',
                  padding: '10px 14px',
                  backgroundColor: 'var(--status-info-bg, #EDF3F7)',
                  border: '1px solid var(--border-subtle, rgba(82, 107, 123, 0.12))',
                  borderRadius: 'var(--radius-sm, 6px)',
                  marginBottom: '12px',
                }}
              >
                <Lightbulb size={15} style={{ flexShrink: 0, marginTop: '2px', color: 'var(--color-brand-gold-text, #7C663D)' }} />
                <div style={{ fontSize: '12px', lineHeight: 1.5, color: 'var(--text-secondary, #526B7B)' }}>
                  <strong style={{ color: 'var(--color-brand-deep-slate, #526B7B)', display: 'block', marginBottom: '2px' }}>
                    先試著整理自己的想法，再讓 AI 陪你找出解題方向。
                  </strong>
                  <span>AI 會協助你釐清觀念、分析問題與推導解法；理解與判斷仍由你自己完成。</span>
                </div>
              </div>

              {/* Safety filter & optional HTML/CSS static linter */}
              {safetyNotice && (
                <div
                  style={{
                    padding: '8px 12px',
                    marginBottom: '10px',
                    borderRadius: '6px',
                    backgroundColor: '#FEF3C7',
                    border: '1px solid #FDE68A',
                    fontSize: '12px',
                    color: '#92400E',
                  }}
                >
                  {safetyNotice}
                </div>
              )}

              <div style={{ marginBottom: '10px' }}>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => setShowCodeCheck((v) => !v)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    fontSize: '12px',
                    whiteSpace: 'normal',
                    textAlign: 'left',
                    height: 'auto',
                    minHeight: '36px',
                    padding: '7px 12px',
                    maxWidth: '100%',
                  }}
                >
                  <Code2 size={14} style={{ flexShrink: 0 }} />
                  <span>{showCodeCheck ? '收合程式碼規則預檢欄位' : '附加 HTML/CSS 片段進行規則預檢（OFFLINE_RULES）'}</span>
                </button>
              </div>

              {showCodeCheck && (
                <div style={{ marginBottom: '12px' }}>
                  <textarea
                    rows={4}
                    value={codeSnippet}
                    onChange={(e) => {
                      setCodeSnippet(e.target.value);
                      setLintResult(lintExamCode(e.target.value));
                    }}
                    placeholder="貼上想檢查的 HTML / CSS 片段（本機離線語法規則檢查，不取代自行除錯）..."
                    style={{
                      width: '100%',
                      padding: '10px',
                      borderRadius: '6px',
                      border: '1px solid var(--border-default)',
                      fontFamily: 'monospace',
                      fontSize: '12px',
                      boxSizing: 'border-box',
                    }}
                  />
                  {lintResult && lintResult.ruleViolations.length > 0 && (
                    <div
                      style={{
                        marginTop: '6px',
                        padding: '8px 12px',
                        backgroundColor: '#FEF2F2',
                        border: '1px solid #FECACA',
                        borderRadius: '6px',
                        fontSize: '12px',
                        color: '#991B1B',
                      }}
                    >
                      {lintResult.ruleViolations.map((v) => (
                        <div key={v.ruleId}>
                          • [{v.ruleId}] {v.ruleTitleZh}：{v.recommendedFixZh}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Coach Role Selector */}
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '10px' }} role="group" aria-label="選擇 AI 教練專長模式">
                {COACH_ROLES.map((r) => {
                  const active = selectedRole === r.id;
                  return (
                    <button
                      key={r.id}
                      type="button"
                      data-testid={`ai-coach-role-${r.id}`}
                      aria-pressed={active}
                      onClick={() => setSelectedRole(r.id)}
                      style={{
                        padding: '5px 10px',
                        borderRadius: '999px',
                        border: active ? '1px solid var(--color-brand-deep-slate)' : '1px solid var(--border-default)',
                        backgroundColor: active ? 'var(--color-brand-deep-slate)' : 'var(--color-brand-cream)',
                        color: active ? '#FFFFFF' : 'var(--color-brand-charcoal)',
                        fontSize: '12px',
                        fontWeight: active ? 700 : 500,
                        cursor: 'pointer',
                      }}
                    >
                      {r.label}
                      {r.memberOnly ? '（會員）' : ''}
                    </button>
                  );
                })}
              </div>

              {/* Input Form for custom question */}
              <form onSubmit={handleSendCustomQuery} style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                <input
                  type="text"
                  value={customQuery}
                  onChange={(e) => setCustomQuery(e.target.value)}
                  placeholder="輸入你在網頁設計檢定遇到的疑問（如：表格邊框、超連結 target、float 塌陷...）"
                  style={{
                    flex: '1 1 200px',
                    minWidth: 0,
                    width: '100%',
                    padding: '12px 16px',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--border-default)',
                    backgroundColor: 'var(--surface-base)',
                    fontSize: '13px',
                  }}
                />
                {isGenerating ? (
                  <button
                    type="button"
                    data-testid="ai-coach-footer-stop-btn"
                    className="btn btn-outline btn-mobile-full"
                    onClick={handleStopGeneration}
                    style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}
                  >
                    <Square size={13} aria-hidden="true" />
                    <span>停止生成</span>
                  </button>
                ) : (
                  <GlassButton
                    type="submit"
                    tone="slate"
                    className="btn btn-primary btn-mobile-full"
                    style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}
                  >
                    <Send size={15} />
                    <span>向 AI 教練提問</span>
                  </GlassButton>
                )}
              </form>

              <div
                data-testid="ai-coach-disclaimer"
                style={{
                  marginTop: '10px',
                  padding: '8px 12px',
                  borderRadius: '6px',
                  backgroundColor: 'var(--color-brand-cream, #FAF8F2)',
                  border: '1px solid var(--border-subtle)',
                  fontSize: '11.5px',
                  lineHeight: 1.5,
                  color: 'var(--text-muted, #566875)',
                }}
              >
                {AI_SAFETY_DISCLAIMER_ZH}
              </div>
            </div>
            </GlassSurface>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
};
