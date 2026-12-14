import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Bot,
  CheckCircle2,
  Compass,
  HelpCircle,
  Lightbulb,
  Loader2,
  Send,
  Sparkles,
  UserCheck,
  XCircle,
} from 'lucide-react';
import {
  QuestionDeepExplanation,
  loadDeepExplanationByIdAsync,
} from '../../data/questionBankAdapter';
import {
  PersonalizedQuestionAnalysisResponse,
  questionApi,
} from '../../services/api';
import { QuestionPdfJumpButton } from '../resources/QuestionPdfJumpButton';

interface DeepExplanationAiPanelProps {
  questionId: string;
  selectedAnswer?: 'A' | 'B' | 'C' | 'D';
  correctAnswer: 'A' | 'B' | 'C' | 'D';
  localExplanation?: QuestionDeepExplanation;
  isAuthenticated: boolean;
  onJumpToQuestion?: (questionId: string) => void;
  onRequireLogin?: () => void;
}

const FOLLOWUP_QUICK_PROMPTS = [
  '為什麼這個答案正確？',
  '為什麼我選的答案不對？',
  '可以用更簡單的方式解釋嗎？',
  '可以舉一個實際例子嗎？',
  '這個觀念和另一個觀念差在哪裡？',
  '可以再出一道類似題目嗎？',
  '我之前為什麼一直錯這類題目？',
];

export const DeepExplanationAiPanel: React.FC<DeepExplanationAiPanelProps> = ({
  questionId,
  selectedAnswer,
  correctAnswer,
  localExplanation,
  isAuthenticated,
  onJumpToQuestion,
  onRequireLogin,
}) => {
  const [analysisData, setAnalysisData] = useState<PersonalizedQuestionAnalysisResponse | null>(null);
  const [chunkExplanation, setChunkExplanation] = useState<QuestionDeepExplanation | null>(null);
  const [loadingAnalysis, setLoadingAnalysis] = useState<boolean>(false);

  const [followupInput, setFollowupInput] = useState<string>('');
  const [chatHistory, setChatHistory] = useState<Array<{ role: 'user' | 'assistant'; text: string }>>([]);
  const [sendingFollowup, setSendingFollowup] = useState<boolean>(false);

  const isOfficial17300 = /^q17300-\d{2}-\d{3}$/.test(questionId);

  useEffect(() => {
    setChatHistory([]);
    setFollowupInput('');
    setChunkExplanation(null);

    let active = true;
    async function loadExplanationSources() {
      if (!localExplanation) {
        try {
          const lazyLoaded = await loadDeepExplanationByIdAsync(questionId);
          if (active && lazyLoaded) {
            setChunkExplanation(lazyLoaded);
          }
        } catch {
          // Ignore chunk fetch error; API fallback still runs below
        }
      }

      if (!isOfficial17300) {
        if (active) setAnalysisData(null);
        return;
      }

      setLoadingAnalysis(true);
      try {
        const res = isAuthenticated
          ? await questionApi.analyzeExplanation(questionId, { selectedAnswer })
          : await questionApi.getDeepExplanation(questionId);
        if (active && res.success && res.data) {
          setAnalysisData(res.data);
        }
      } catch {
        // Fallback gracefully to localExplanation / chunkExplanation
      } finally {
        if (active) setLoadingAnalysis(false);
      }
    }

    void loadExplanationSources();
    return () => {
      active = false;
    };
  }, [questionId, selectedAnswer, isAuthenticated, isOfficial17300, localExplanation]);

  const explanation = analysisData?.explanation || localExplanation || chunkExplanation;
  if (!explanation) return null;

  const isWrong = Boolean(selectedAnswer && selectedAnswer !== correctAnswer);
  const selectedDistractor =
    (selectedAnswer &&
      explanation.distractorAnalysis.find((d) => d.key === selectedAnswer)) ||
    null;

  const handleAskFollowup = async (promptText: string) => {
    const cleanPrompt = promptText.trim();
    if (!cleanPrompt || sendingFollowup) return;

    setChatHistory((prev) => [...prev, { role: 'user', text: cleanPrompt }]);
    setFollowupInput('');
    setSendingFollowup(true);

    try {
      if (isAuthenticated && isOfficial17300) {
        const res = await questionApi.askExplanationFollowup(questionId, {
          prompt: cleanPrompt,
          selectedAnswer,
        });
        if (res.success && res.data) {
          setChatHistory((prev) => [...prev, { role: 'assistant', text: res.data!.reply }]);
          setSendingFollowup(false);
          return;
        }
      }

      // 訪客本機安全規則回覆（僅依據本題解析，絕不假稱具備跨裝置雲端個人分析）
      let localReply = '';
      if (/為什麼這個答案正確/.test(cleanPrompt)) {
        localReply = `${explanation.examPoint}\n\n${explanation.correctAnalysis}`;
      } else if (/我選|不對/.test(cleanPrompt)) {
        localReply = selectedDistractor
          ? `你選的 (${selectedDistractor.key})「${selectedDistractor.text}」代表「${selectedDistractor.concept}」：\n${selectedDistractor.reason}\n易混淆點：${selectedDistractor.confusionNote}`
          : '你尚未選取錯誤選項，或可直接參考下方「其他選項逐一分析」了解各選項差異。';
      } else if (/簡單|好懂/.test(cleanPrompt)) {
        localReply = `快速記憶重點：${explanation.memoryTip}`;
      } else if (/例子|實例/.test(cleanPrompt)) {
        localReply = `實務生活舉例：${explanation.practicalApplication}`;
      } else if (/差在哪/.test(cleanPrompt)) {
        localReply = `本題考點為「${explanation.conceptTag}」：\n正解差異：${explanation.correctAnalysis}\n\n干擾選項關鍵比較：\n${explanation.distractorAnalysis
          .map((d) => `• (${d.key}) ${d.text}：${d.confusionNote}`)
          .join('\n')}`;
      } else if (/之前|一直錯|歷史/.test(cleanPrompt)) {
        localReply = '目前為「未登入訪客模式」，學習紀錄僅暫存於本裝置瀏覽器，不具備跨裝置雲端歷史錯題追蹤與個人弱點分析。建議登入帳號後即可根據真實錯題歷史分析原因！';
      } else {
        localReply = `${explanation.correctAnalysis}\n\n記憶重點：${explanation.memoryTip}`;
      }
      setChatHistory((prev) => [...prev, { role: 'assistant', text: localReply }]);
    } finally {
      setSendingFollowup(false);
    }
  };

  return (
    <div
      data-testid="deep-explanation-ai-panel"
      style={{
        marginTop: '16px',
        border: '1px solid var(--border-default)',
        borderRadius: '14px',
        backgroundColor: '#FFFFFF',
        overflow: 'hidden',
      }}
    >
      {/* Header Status Strip */}
      <div
        style={{
          padding: '12px 18px',
          backgroundColor: '#26343D',
          color: '#FFFFFF',
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '8px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '14px', fontWeight: 800 }}>
          <Sparkles size={16} color="#BDA77E" />
          <span>深度教學解析 · {explanation.conceptTag}</span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
          <span
            style={{
              fontSize: '11px',
              fontWeight: 700,
              padding: '3px 9px',
              borderRadius: '999px',
              backgroundColor:
                explanation.status === 'VERIFIED'
                  ? '#1E3A2F'
                  : explanation.status === 'NEEDS_REVIEW'
                    ? '#78350F'
                    : '#334155',
              color: '#F8FAFC',
            }}
          >
            {explanation.status === 'VERIFIED'
              ? '已驗證解析'
              : explanation.status === 'NEEDS_REVIEW'
                ? 'NEEDS REVIEW 待複核'
                : 'AI 草稿待審'}
          </span>
          <span style={{ fontSize: '11px', color: '#CBD5E1' }}>
            來源：{explanation.source === 'ADMIN_EDITED' ? '管理員編修' : explanation.source === 'AI_DRAFT' ? 'AI 草稿' : '知識庫校訂'} · v{explanation.version}
          </span>
        </div>
      </div>

      {/* Needs Review Transparency Banner */}
      {explanation.status === 'NEEDS_REVIEW' && explanation.reviewReason && (
        <div
          role="note"
          style={{
            padding: '12px 18px',
            backgroundColor: '#FFFBEB',
            borderBottom: '1px solid #FDE68A',
            display: 'flex',
            alignItems: 'flex-start',
            gap: '8px',
            fontSize: '13px',
            color: '#92400E',
          }}
        >
          <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
          <div>
            <strong>【NEEDS REVIEW 審查提醒】</strong> {explanation.reviewReason}
          </div>
        </div>
      )}

      <div style={{ padding: '18px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
        {/* Bidirectional Source PDF Navigation */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
          <QuestionPdfJumpButton questionId={questionId} />
        </div>

        {/* Personalized Cloud Wrong Analysis OR Guest Local Banner */}
        {isAuthenticated && analysisData?.personalization ? (
          <div
            style={{
              padding: '14px 16px',
              borderRadius: '12px',
              border: isWrong ? '1px solid #FCA5A5' : '1px solid #B7D4C5',
              backgroundColor: isWrong ? '#FEF2F2' : '#F2F7F4',
              fontSize: '13px',
              lineHeight: 1.7,
              color: '#1E293B',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 800, marginBottom: '6px', color: isWrong ? '#991B1B' : '#3D6B58' }}>
              <UserCheck size={16} />
              <span>AI 個人化雲端學習診斷（依據本人真實 PostgreSQL 作答紀錄）</span>
            </div>
            <div style={{ whiteSpace: 'pre-line' }}>
              {analysisData.personalization.personalizedNarrative}
            </div>
            <div style={{ marginTop: '8px', fontSize: '12px', fontWeight: 700, color: '#334155' }}>
              下一步建議：{analysisData.personalization.actionSuggestion}
            </div>
          </div>
        ) : (
          <div
            style={{
              padding: '12px 14px',
              borderRadius: '10px',
              backgroundColor: '#FBF7EE',
              border: '1px solid #E5D6B8',
              fontSize: '12px',
              color: '#334155',
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '8px',
            }}
          >
            <div>
              <strong>{isWrong && selectedDistractor ? `誤選 (${selectedDistractor.key}) 提示：` : '訪客模式：'}</strong>
              {isWrong && selectedDistractor
                ? `${selectedDistractor.concept} — ${selectedDistractor.reason}`
                : '目前可查看完整 6 面向深度解析，本機練習不進行跨裝置雲端個人化錯題追蹤。'}
            </div>
            {!isAuthenticated && onRequireLogin && (
              <button type="button" className="btn btn-outline btn-sm" onClick={onRequireLogin}>
                登入啟用個人化 AI 錯題診斷
              </button>
            )}
          </div>
        )}

        {loadingAnalysis && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: '#64748B' }}>
            <Loader2 size={14} /> 正在分析你的個人雲端學習紀錄...
          </div>
        )}

        {/* 1. 本題考點 & 2. 正確答案解析 */}
        <div className="ctk-dual-grid" style={{ gap: '12px' }}>
          <div style={{ padding: '14px', borderRadius: '10px', backgroundColor: '#F8FAFC', border: '1px solid #E2E8F0' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', fontWeight: 800, color: '#26343D', marginBottom: '6px' }}>
              <Compass size={15} color="#526B7B" />
              <span>1. 本題考點</span>
            </div>
            <p style={{ fontSize: '13px', color: '#334155', lineHeight: 1.65, margin: 0 }}>{explanation.examPoint}</p>
          </div>

          <div style={{ padding: '14px', borderRadius: '10px', backgroundColor: '#F2F7F4', border: '1px solid #C8D9D0' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', fontWeight: 800, color: '#2F5C49', marginBottom: '6px' }}>
              <CheckCircle2 size={15} color="#3D6B58" />
              <span>2. 正確答案解析 ({correctAnswer})</span>
            </div>
            <p style={{ fontSize: '13px', color: '#1E293B', lineHeight: 1.65, margin: 0 }}>{explanation.correctAnalysis}</p>
          </div>
        </div>

        {/* 3. 其他三個錯誤選項逐一分析 */}
        <div>
          <div style={{ fontSize: '13px', fontWeight: 800, color: '#26343D', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <XCircle size={15} color="#B91C1C" />
            <span>3. 其他選項深度分析（為何錯誤、代表觀念、適用時機）</span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '10px' }}>
            {explanation.distractorAnalysis.map((dist) => {
              const userPickedThis = selectedAnswer === dist.key;
              return (
                <div
                  key={dist.key}
                  style={{
                    padding: '12px 14px',
                    borderRadius: '10px',
                    border: userPickedThis ? '2px solid #DC2626' : '1px solid #E2E8F0',
                    backgroundColor: userPickedThis ? '#FEF2F2' : '#FFFFFF',
                    fontSize: '12px',
                    lineHeight: 1.6,
                  }}
                >
                  <div style={{ fontWeight: 800, color: '#26343D', marginBottom: '4px' }}>
                    ({dist.key}) {dist.text} {userPickedThis && <span style={{ color: '#DC2626' }}>← 你的選擇</span>}
                  </div>
                  <div style={{ color: '#526B7B', fontWeight: 700, marginBottom: '4px' }}>
                    代表觀念：{dist.concept}
                  </div>
                  <div style={{ color: '#334155', marginBottom: '4px' }}>{dist.reason}</div>
                  <div style={{ color: '#64748B' }}>
                    <strong>混淆點：</strong>{dist.confusionNote}
                  </div>
                  <div style={{ color: '#3D6B58', marginTop: '3px' }}>
                    <strong>何時才選它：</strong>{dist.whenApplicable}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* 4. 實際應用 / 5. 記憶重點 / 6. 相關觀念 */}
        <div className="ctk-dual-grid" style={{ gap: '12px' }}>
          <div style={{ padding: '14px', borderRadius: '10px', backgroundColor: '#FAF8F2', border: '1px solid #D9D2C4' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', fontWeight: 800, color: '#26343D', marginBottom: '6px' }}>
              <BookOpen size={15} color="#9A783F" />
              <span>4. 實際應用情境</span>
            </div>
            <p style={{ fontSize: '13px', color: '#334155', lineHeight: 1.65, margin: 0 }}>{explanation.practicalApplication}</p>
          </div>

          <div style={{ padding: '14px', borderRadius: '10px', backgroundColor: '#F8FAFC', border: '1px solid #E2E8F0' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', fontWeight: 800, color: '#26343D', marginBottom: '6px' }}>
              <Lightbulb size={15} color="#BDA77E" />
              <span>5. 記憶重點 & 6. 相關觀念</span>
            </div>
            <p style={{ fontSize: '13px', color: '#334155', lineHeight: 1.65, marginBottom: '8px' }}>{explanation.memoryTip}</p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
              {explanation.relatedConcepts.map((tag) => (
                <span
                  key={tag}
                  style={{
                    fontSize: '11px',
                    padding: '2px 8px',
                    borderRadius: '999px',
                    backgroundColor: '#EEF2F6',
                    color: '#26343D',
                    fontWeight: 600,
                  }}
                >
                  #{tag}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* 7. 官方資料來源與教材依據 */}
        <div
          style={{
            padding: '10px 14px',
            borderRadius: '10px',
            backgroundColor: '#F1F5F9',
            border: '1px solid #CBD5E1',
            fontSize: '12px',
            color: '#334155',
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '8px',
          }}
        >
          <div>
            <strong>7. 官方資料來源／教材依據：</strong>
            <span>
              {explanation.officialSource ||
                `勞動部技能檢定中心 17300 網頁設計丙級測試參考資料 (173003A17.pdf) · 工作項目 ${explanation.officialSection} · 第 ${explanation.officialPage} 頁 · 題號 #${explanation.officialNumber}`}
            </span>
          </div>
          <span style={{ fontWeight: 700, color: explanation.status === 'NEEDS_REVIEW' ? '#92400E' : '#1E3A2F' }}>
            8. 核實狀態：{explanation.status === 'NEEDS_REVIEW' ? 'NEEDS_REVIEW（待複核）' : explanation.status === 'DRAFT' ? 'DRAFT（草稿）' : 'VERIFIED（已核實）'}
          </span>
        </div>

        {/* Recommended Related Questions */}
        {analysisData?.recommendedQuestions && analysisData.recommendedQuestions.length > 0 && (
          <div style={{ padding: '12px 14px', borderRadius: '10px', backgroundColor: '#F8FAFC', border: '1px solid #E2E8F0' }}>
            <div style={{ fontSize: '12px', fontWeight: 800, color: '#26343D', marginBottom: '8px' }}>
              同概念延伸閱讀／相關推薦題目（點擊跳題練習）：
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
              {analysisData.recommendedQuestions.map((rq) => (
                <button
                  key={rq.questionId}
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => onJumpToQuestion?.(rq.questionId)}
                  style={{ textAlign: 'left', maxWidth: '100%' }}
                >
                  <span>#{rq.officialNumber} {rq.question.slice(0, 26)}...</span>
                  <ArrowRight size={12} style={{ marginLeft: '4px' }} />
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Interactive AI Follow-up Q&A */}
        <div style={{ padding: '14px 16px', borderRadius: '12px', backgroundColor: '#F5F2EA', border: '1px solid #D9D2C4' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', fontWeight: 800, color: '#26343D', marginBottom: '8px' }}>
            <Bot size={16} color="#3D6B58" />
            <span>AI 學習追問對話區（{isAuthenticated ? '依據本題與個人紀錄回答' : '本題觀念即時問答'}）</span>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '10px' }}>
            {FOLLOWUP_QUICK_PROMPTS.map((qText) => (
              <button
                key={qText}
                type="button"
                className="btn btn-outline btn-sm"
                style={{ backgroundColor: '#FFFFFF', fontSize: '12px' }}
                disabled={sendingFollowup}
                onClick={() => void handleAskFollowup(qText)}
              >
                <HelpCircle size={12} />
                <span style={{ marginLeft: '4px' }}>{qText}</span>
              </button>
            ))}
          </div>

          {chatHistory.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '10px', maxHeight: '280px', overflowY: 'auto' }}>
              {chatHistory.map((msg, i) => (
                <div
                  key={i}
                  style={{
                    alignSelf: msg.role === 'user' ? 'flex-end' : 'flex-start',
                    maxWidth: '90%',
                    padding: '9px 12px',
                    borderRadius: '10px',
                    backgroundColor: msg.role === 'user' ? '#26343D' : '#FFFFFF',
                    color: msg.role === 'user' ? '#FFFFFF' : '#1E293B',
                    border: msg.role === 'assistant' ? '1px solid #CBD5E1' : 'none',
                    fontSize: '13px',
                    lineHeight: 1.6,
                    whiteSpace: 'pre-line',
                  }}
                >
                  {msg.text}
                </div>
              ))}
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleAskFollowup(followupInput);
            }}
            style={{ display: 'flex', gap: '8px' }}
          >
            <input
              type="text"
              value={followupInput}
              onChange={(e) => setFollowupInput(e.target.value)}
              placeholder="輸入你想追問這題的疑問（例如：為什麼不用 B？可以舉實例嗎？）..."
              style={{
                flex: 1,
                padding: '8px 12px',
                borderRadius: '8px',
                border: '1px solid #CBD5E1',
                fontSize: '13px',
                backgroundColor: '#FFFFFF',
              }}
            />
            <button type="submit" className="btn btn-primary btn-sm" disabled={sendingFollowup || !followupInput.trim()}>
              {sendingFollowup ? <Loader2 size={14} /> : <Send size={14} />}
              <span style={{ marginLeft: '4px' }}>送出追問</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
