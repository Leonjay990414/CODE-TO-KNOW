/**
 * CODE TO KNOW (碼上學) - 術科自動評測結果視窗組件 (Practical Evaluation Result Modal)
 * 
 * 任務代號：CTK-CORE-01-INT-009-B-03
 * 依據規範：
 * 1. INT-009-A (R2.1 FINAL DECISION) 術科多測資自動評測規格
 * 2. INT-009-B-01 靜態 DOMParser 核心評測引擎
 * 3. INT-009-B-02 官方術科評測規則庫
 * 
 * 核心職責：
 * - 呈現學生當前題組之評測結果（得分、通過率、各規則通過狀態與診斷回饋）。
 * - 嚴格區分 PASS, PARTIALLY_PASSED, FAILED, INSUFFICIENT_DATA, EVALUATION_ERROR, MANUAL_REVIEW_REQUIRED 六種狀態。
 * - 絕不把資料不足或人工確認項目計算為通過。
 * - 支援 320px ~ 1920px 全視窗 RWD 自適應排版、行動端好操作、無水平溢出。
 * - 完美符合 CODE TO KNOW 品牌設計規範（暖象牙白、青苔綠、香檳金、深板岩灰）。
 */

import React, { useEffect, useState } from 'react';
import {
  X,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  HelpCircle,
  RotateCcw,
  Clock,
  FileCode,
  Award,
  ChevronDown,
  ChevronUp,
  ShieldCheck,
  AlertCircle,
  Lightbulb,
} from 'lucide-react';
import {
  EvaluationSummaryDto,
  EvaluationVerdict,
  ManualReviewStatus,
  RuleExecutionResult,
  RuleSeverity,
  CheckStrategy,
} from '../../utils/staticEvaluationEngine';

export interface PracticalEvaluationModalProps {
  isOpen: boolean;
  onClose: () => void;
  summary: EvaluationSummaryDto | null;
  isLoading: boolean;
  onReevaluate?: () => void;
  targetFileName?: string;
  taskTitle?: string;
  errorMessage?: string;
}

export const PracticalEvaluationModal: React.FC<PracticalEvaluationModalProps> = ({
  isOpen,
  onClose,
  summary,
  isLoading,
  onReevaluate,
  targetFileName = 'index.html',
  taskTitle = '術科試題',
  errorMessage,
}) => {
  const [filterSeverity, setFilterSeverity] = useState<string>('ALL');
  const [expandedRuleId, setExpandedRuleId] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  // 整理扁平化規則清單
  const allRules: RuleExecutionResult[] = summary?.results
    ? summary.results.flatMap((tc) => tc.ruleResults)
    : [];

  const passedRules = allRules.filter((r) => r.passed);
  const failedRules = allRules.filter((r) => !r.passed);
  const fatalFailedRules = failedRules.filter((r) => r.severity === 'FATAL');

  // 篩選規則清單
  const displayedRules = allRules.filter((r) => {
    if (filterSeverity === 'ALL') return true;
    if (filterSeverity === 'FAILED') return !r.passed;
    if (filterSeverity === 'PASSED') return r.passed;
    return r.severity === filterSeverity;
  });

  // 狀態徽章樣式設定
  const getVerdictBadge = (verdict?: EvaluationVerdict) => {
    switch (verdict) {
      case 'ALL_PASSED':
        return {
          label: '完全通過 (ALL PASSED)',
          icon: <CheckCircle2 size={16} color="#2E7D32" />,
          color: '#2E7D32',
          bgColor: '#EBF2EE',
          borderColor: '#C6E0D0',
        };
      case 'PARTIALLY_PASSED':
        return {
          label: '部分通過 (PARTIALLY PASSED)',
          icon: <AlertTriangle size={16} color="#D97706" />,
          color: '#D97706',
          bgColor: '#FEF3C7',
          borderColor: '#FDE68A',
        };
      case 'FAILED':
        return {
          label: '未通過 (FAILED)',
          icon: <XCircle size={16} color="#DC2626" />,
          color: '#DC2626',
          bgColor: '#FEE2E2',
          borderColor: '#FECACA',
        };
      case 'INSUFFICIENT_DATA':
        return {
          label: '代碼資料不足 (INSUFFICIENT DATA)',
          icon: <HelpCircle size={16} color="#B45309" />,
          color: '#B45309',
          bgColor: '#FEF3C7',
          borderColor: '#FDE68A',
        };
      case 'EVALUATION_ERROR':
        return {
          label: '評測異常 (EVALUATION ERROR)',
          icon: <AlertCircle size={16} color="#991B1B" />,
          color: '#991B1B',
          bgColor: '#FEE2E2',
          borderColor: '#F87171',
        };
      default:
        return {
          label: '評測處理中...',
          icon: <Clock size={16} color="#64748B" />,
          color: '#64748B',
          bgColor: '#F1F5F9',
          borderColor: '#CBD5E1',
        };
    }
  };

  const verdictBadge = getVerdictBadge(summary?.verdict);

  // 人工覆核狀態樣式設定 (獨立三維解耦維度)
  const getManualReviewBadge = (status?: ManualReviewStatus) => {
    switch (status) {
      case 'PENDING_REVIEW':
        return {
          statusKey: 'PENDING_REVIEW',
          label: '待人工覆核 (PENDING)',
          icon: <Clock size={15} color="#D97706" />,
          color: '#B45309',
          bgColor: '#FEF3C7',
          borderColor: '#FDE68A',
          isPending: true,
          description: '此題目包含主觀或動態互動項目，需由教師/審查員人工覆核，目前尚未核定。注意：待覆核項目絕不計為自動通過。',
        };
      case 'APPROVED':
        return {
          statusKey: 'APPROVED',
          label: '人工覆核已通過 (APPROVED)',
          icon: <CheckCircle2 size={15} color="#15803D" />,
          color: '#15803D',
          bgColor: '#DCFCE7',
          borderColor: '#BBF7D0',
          isPending: false,
          description: '人工覆核項目已由審查人員核可通過。',
        };
      case 'REJECTED':
        return {
          statusKey: 'REJECTED',
          label: '人工覆核未通過 (REJECTED)',
          icon: <XCircle size={15} color="#DC2626" />,
          color: '#DC2626',
          bgColor: '#FEE2E2',
          borderColor: '#FECACA',
          isPending: false,
          description: '人工覆核項目未達標，請參考審查意見進行修正。',
        };
      case 'NOT_REQUIRED':
      default:
        return {
          statusKey: 'NOT_REQUIRED',
          label: '免人工覆核 (NOT REQUIRED)',
          icon: <ShieldCheck size={15} color="#5A7D6C" />,
          color: '#5A7D6C',
          bgColor: '#F0FDF4',
          borderColor: '#DCFCE7',
          isPending: false,
          description: '本題組全數由純靜態 DOMParser 核心進行自動評測，無須人工覆核。',
        };
    }
  };

  const manualReviewBadge = getManualReviewBadge(summary?.manualReviewStatus);

  // 嚴重度標籤樣式
  const getSeverityTag = (sev: RuleSeverity) => {
    switch (sev) {
      case 'FATAL':
        return { label: '致命', color: '#DC2626', bgColor: '#FEE2E2' };
      case 'CRITICAL':
        return { label: '嚴重', color: '#D97706', bgColor: '#FEF3C7' };
      case 'NORMAL':
        return { label: '常規', color: '#2563EB', bgColor: '#DBEAFE' };
      case 'HINT':
        return { label: '提示', color: '#475569', bgColor: '#F1F5F9' };
    }
  };

  // 評測策略標籤
  const getStrategyLabel = (strat: CheckStrategy) => {
    switch (strat) {
      case 'DOM_QUERY':
        return 'DOM 節點查詢';
      case 'TEXT_CONTENT':
        return '文字內容比對';
      case 'CODE_REGEX':
        return '代碼特徵檢驗';
      case 'COMPUTED_STYLE':
        return '樣式計算解析';
    }
  };

  return (
    <div
      className="c2k-eval-modal-backdrop"
      role="dialog"
      aria-modal="true"
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: 'rgba(15, 23, 42, 0.65)',
        backdropFilter: 'blur(4px)',
        zIndex: 9999,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px',
        boxSizing: 'border-box',
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="c2k-eval-modal-container"
        style={{
          width: '100%',
          maxWidth: '820px',
          maxHeight: '90vh',
          backgroundColor: '#FFFFFF',
          borderRadius: '16px',
          boxShadow: '0 20px 45px rgba(15, 23, 42, 0.25)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          border: '1px solid #D9E2EA',
        }}
      >
        {/* ================= 1. 視窗頂部標題區 ================= */}
        <div
          style={{
            padding: '16px 20px',
            backgroundColor: '#FAF9F5',
            borderBottom: '1px solid #E2E8F0',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div
              style={{
                width: '36px',
                height: '36px',
                borderRadius: '8px',
                backgroundColor: '#5A7D6C',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#FFFFFF',
              }}
            >
              <Award size={20} />
            </div>
            <div>
              <div style={{ fontSize: '15px', fontWeight: 700, color: '#26343D' }}>
                術科自動評測診斷報告
              </div>
              <div style={{ fontSize: '12px', color: '#64748B', display: 'flex', gap: '8px', alignItems: 'center' }}>
                <span>{taskTitle}</span>
                <span>•</span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                  <FileCode size={12} />
                  {targetFileName}
                </span>
              </div>
            </div>
          </div>

          <button
            onClick={onClose}
            aria-label="關閉評測視窗"
            style={{
              border: 'none',
              backgroundColor: 'transparent',
              color: '#64748B',
              cursor: 'pointer',
              padding: '6px',
              borderRadius: '6px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <X size={20} />
          </button>
        </div>

        {/* ================= 2. 視窗內容主滑動區 ================= */}
        <div
          style={{
            flex: 1,
            overflowY: 'auto',
            padding: '20px',
            display: 'flex',
            flexDirection: 'column',
            gap: '16px',
          }}
        >
          {/* 載入中狀態 */}
          {isLoading ? (
            <div
              style={{
                padding: '48px 0',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '14px',
              }}
            >
              <div
                style={{
                  width: '40px',
                  height: '40px',
                  border: '3px solid #CBD5E0',
                  borderTopColor: '#5A7D6C',
                  borderRadius: '50%',
                  animation: 'c2k-spin 0.8s linear infinite',
                }}
              />
              <div style={{ fontSize: '14px', fontWeight: 600, color: '#26343D' }}>
                正在進行純靜態 DOMParser 規格自動評測...
              </div>
              <div style={{ fontSize: '12px', color: '#64748B' }}>
                依據官方試題逐條檢驗語意標籤與屬性（嚴格不執行 JavaScript）
              </div>
            </div>
          ) : errorMessage ? (
            /* 評測系統錯誤展示 */
            <div
              style={{
                padding: '16px',
                borderRadius: '8px',
                backgroundColor: '#FEF2F2',
                border: '1px solid #FCA5A5',
                color: '#991B1B',
                display: 'flex',
                gap: '10px',
                alignItems: 'flex-start',
              }}
            >
              <AlertCircle size={20} style={{ flexShrink: 0, marginTop: '2px' }} />
              <div>
                <div style={{ fontWeight: 700, fontSize: '14px' }}>評測執行異常</div>
                <div style={{ fontSize: '13px', marginTop: '4px' }}>{errorMessage}</div>
              </div>
            </div>
          ) : summary ? (
            <>
              {/* 總結指標卡片列 */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))',
                  gap: '12px',
                }}
              >
                {/* 總分卡片 */}
                <div
                  style={{
                    backgroundColor: '#FAF9F5',
                    border: '1px solid #E2E8F0',
                    borderRadius: '10px',
                    padding: '12px 14px',
                    textAlign: 'center',
                  }}
                >
                  <div style={{ fontSize: '11px', color: '#64748B', fontWeight: 600 }}>標準總分</div>
                  <div
                    style={{
                      fontSize: '28px',
                      fontWeight: 800,
                      color: summary.totalScore >= 60 && fatalFailedRules.length === 0 ? '#2E7D32' : '#DC2626',
                      marginTop: '4px',
                    }}
                  >
                    {summary.totalScore}
                    <span style={{ fontSize: '13px', fontWeight: 600, marginLeft: '2px' }}>分</span>
                  </div>
                </div>

                {/* 通過規則數 */}
                <div
                  style={{
                    backgroundColor: '#FAF9F5',
                    border: '1px solid #E2E8F0',
                    borderRadius: '10px',
                    padding: '12px 14px',
                    textAlign: 'center',
                  }}
                >
                  <div style={{ fontSize: '11px', color: '#64748B', fontWeight: 600 }}>通過規則</div>
                  <div style={{ fontSize: '24px', fontWeight: 700, color: '#2E7D32', marginTop: '4px' }}>
                    {passedRules.length}
                    <span style={{ fontSize: '13px', color: '#64748B', fontWeight: 500 }}> / {allRules.length}</span>
                  </div>
                </div>

                {/* 未通過規則數 */}
                <div
                  style={{
                    backgroundColor: '#FAF9F5',
                    border: '1px solid #E2E8F0',
                    borderRadius: '10px',
                    padding: '12px 14px',
                    textAlign: 'center',
                  }}
                >
                  <div style={{ fontSize: '11px', color: '#64748B', fontWeight: 600 }}>未通過項目</div>
                  <div
                    style={{
                      fontSize: '24px',
                      fontWeight: 700,
                      color: failedRules.length > 0 ? '#DC2626' : '#2E7D32',
                      marginTop: '4px',
                    }}
                  >
                    {failedRules.length}
                    <span style={{ fontSize: '13px', color: '#64748B', fontWeight: 500 }}> 項</span>
                  </div>
                </div>

                {/* 耗時與時間 */}
                <div
                  style={{
                    backgroundColor: '#FAF9F5',
                    border: '1px solid #E2E8F0',
                    borderRadius: '10px',
                    padding: '12px 14px',
                    textAlign: 'center',
                  }}
                >
                  <div style={{ fontSize: '11px', color: '#64748B', fontWeight: 600 }}>評測耗時</div>
                  <div style={{ fontSize: '20px', fontWeight: 700, color: '#26343D', marginTop: '6px' }}>
                    {summary.durationMs}
                    <span style={{ fontSize: '12px', color: '#64748B', fontWeight: 500 }}> ms</span>
                  </div>
                </div>
              </div>

              {/* 評測總結論標章與人工覆核雙軌呈現 */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
                  gap: '10px',
                }}
              >
                {/* 1. 自動評測結論標章 */}
                <div
                  style={{
                    padding: '12px 16px',
                    borderRadius: '10px',
                    backgroundColor: verdictBadge.bgColor,
                    border: `1px solid ${verdictBadge.borderColor}`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: '8px',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    {verdictBadge.icon}
                    <span style={{ fontSize: '13px', fontWeight: 700, color: verdictBadge.color }}>
                      {verdictBadge.label}
                    </span>
                  </div>
                  <div style={{ fontSize: '11px', color: '#64748B' }}>
                    {new Date(summary.evaluatedAt).toLocaleTimeString()}
                  </div>
                </div>

                {/* 2. 人工覆核獨立狀態 (三維解耦) */}
                <div
                  style={{
                    padding: '12px 16px',
                    borderRadius: '10px',
                    backgroundColor: manualReviewBadge.bgColor,
                    border: `1px solid ${manualReviewBadge.borderColor}`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: '8px',
                  }}
                  title={manualReviewBadge.description}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    {manualReviewBadge.icon}
                    <span style={{ fontSize: '13px', fontWeight: 700, color: manualReviewBadge.color }}>
                      {manualReviewBadge.label}
                    </span>
                  </div>
                  <span
                    style={{
                      fontSize: '11px',
                      color: manualReviewBadge.color,
                      fontWeight: 600,
                      backgroundColor: '#FFFFFF',
                      padding: '2px 8px',
                      borderRadius: '4px',
                      border: `1px solid ${manualReviewBadge.borderColor}`,
                    }}
                  >
                    {manualReviewBadge.statusKey}
                  </span>
                </div>
              </div>

              {/* 待人工覆核提示警示盒 (若狀態為 PENDING_REVIEW) */}
              {manualReviewBadge.isPending && (
                <div
                  style={{
                    backgroundColor: '#FEF3C7',
                    border: '1px solid #FDE68A',
                    borderRadius: '10px',
                    padding: '12px 16px',
                    display: 'flex',
                    gap: '8px',
                    alignItems: 'flex-start',
                  }}
                >
                  <Clock size={16} color="#B45309" style={{ flexShrink: 0, marginTop: '2px' }} />
                  <div style={{ fontSize: '12px', color: '#92400E', lineHeight: 1.5 }}>
                    <strong>覆核提醒：</strong> 此題組包含待人工覆核項目。在審查人員完成人工評閱前，本系統嚴格遵循規格「待人工覆核項目絕不計為自動通過」，最終成績以覆核核定後為準。
                  </div>
                </div>
              )}

              {/* 重大缺陷警示 (若有致命或嚴重扣分) */}
              {summary.diagnosticReport?.criticalGaps && summary.diagnosticReport.criticalGaps.length > 0 && (
                <div
                  style={{
                    backgroundColor: '#FEF2F2',
                    border: '1px solid #FCA5A5',
                    borderRadius: '10px',
                    padding: '14px 16px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '6px',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#991B1B', fontWeight: 700, fontSize: '13px' }}>
                    <AlertTriangle size={15} />
                    <span>官方關鍵扣分項目診斷（請優先修正）：</span>
                  </div>
                  <ul style={{ margin: 0, paddingLeft: '20px', fontSize: '12px', color: '#B91C1C', lineHeight: 1.6 }}>
                    {summary.diagnosticReport.criticalGaps.map((gap, idx) => (
                      <li key={idx}>{gap}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* 改善建議 */}
              {summary.diagnosticReport?.improvementHints && summary.diagnosticReport.improvementHints.length > 0 && (
                <div
                  style={{
                    backgroundColor: '#F0FDF4',
                    border: '1px solid #BBF7D0',
                    borderRadius: '10px',
                    padding: '12px 16px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '4px',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#166534', fontWeight: 700, fontSize: '13px' }}>
                    <Lightbulb size={15} />
                    <span>學習改善指引：</span>
                  </div>
                  <ul style={{ margin: 0, paddingLeft: '20px', fontSize: '12px', color: '#15803D', lineHeight: 1.5 }}>
                    {summary.diagnosticReport.improvementHints.map((hint, idx) => (
                      <li key={idx}>{hint}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* 規則過濾按鈕列 */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  borderBottom: '1px solid #E2E8F0',
                  paddingBottom: '8px',
                  flexWrap: 'wrap',
                  gap: '8px',
                }}
              >
                <div style={{ fontSize: '13px', fontWeight: 700, color: '#26343D' }}>
                  檢核項目清單 ({displayedRules.length})
                </div>

                <div style={{ display: 'flex', gap: '4px' }}>
                  {[
                    { key: 'ALL', label: '全部' },
                    { key: 'FAILED', label: `未通過 (${failedRules.length})` },
                    { key: 'PASSED', label: `已通過 (${passedRules.length})` },
                    { key: 'FATAL', label: '致命' },
                  ].map((btn) => (
                    <button
                      key={btn.key}
                      onClick={() => setFilterSeverity(btn.key)}
                      style={{
                        padding: '4px 10px',
                        borderRadius: '6px',
                        border: '1px solid',
                        borderColor: filterSeverity === btn.key ? '#5A7D6C' : '#E2E8F0',
                        backgroundColor: filterSeverity === btn.key ? '#EBF2EE' : '#FFFFFF',
                        color: filterSeverity === btn.key ? '#5A7D6C' : 'var(--color-brand-deep-slate)',
                        fontSize: '11px',
                        fontWeight: filterSeverity === btn.key ? 700 : 500,
                        cursor: 'pointer',
                      }}
                    >
                      {btn.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* 逐條規則列表 */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {displayedRules.map((rule) => {
                  const isExpanded = expandedRuleId === rule.ruleId;
                  const sevTag = getSeverityTag(rule.severity);

                  return (
                    <div
                      key={rule.ruleId}
                      style={{
                        borderRadius: '8px',
                        border: '1px solid',
                        borderColor: rule.passed ? '#E2E8F0' : '#FECACA',
                        backgroundColor: rule.passed ? '#FAF9F5' : '#FFF5F5',
                        overflow: 'hidden',
                      }}
                    >
                      {/* 規則標題摘要列 */}
                      <div
                        role="button"
                        tabIndex={0}
                        aria-expanded={isExpanded}
                        onClick={() => setExpandedRuleId(isExpanded ? null : rule.ruleId)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setExpandedRuleId(isExpanded ? null : rule.ruleId);
                          }
                        }}
                        style={{
                          padding: '10px 14px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          cursor: 'pointer',
                          gap: '10px',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flex: 1, minWidth: 0 }}>
                          {rule.passed ? (
                            <CheckCircle2 size={16} color="#2E7D32" style={{ flexShrink: 0 }} />
                          ) : (
                            <XCircle size={16} color="#DC2626" style={{ flexShrink: 0 }} />
                          )}

                          <span
                            style={{
                              fontSize: '10px',
                              fontWeight: 700,
                              padding: '2px 6px',
                              borderRadius: '4px',
                              backgroundColor: sevTag.bgColor,
                              color: sevTag.color,
                              flexShrink: 0,
                            }}
                          >
                            {sevTag.label}
                          </span>

                          <span
                            style={{
                              fontSize: '13px',
                              fontWeight: 600,
                              color: '#26343D',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {rule.name}
                          </span>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
                          <span style={{ fontSize: '11px', color: '#64748B', fontFamily: 'monospace' }}>
                            +{rule.weight}分
                          </span>
                          {isExpanded ? <ChevronUp size={14} color="#64748B" /> : <ChevronDown size={14} color="#64748B" />}
                        </div>
                      </div>

                      {/* 規則展開詳細診斷 */}
                      {isExpanded && (
                        <div
                          style={{
                            padding: '12px 14px',
                            backgroundColor: '#FFFFFF',
                            borderTop: '1px solid #E2E8F0',
                            fontSize: '12px',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '6px',
                          }}
                        >
                          <div style={{ color: '#64748B' }}>
                            <strong>檢驗策略：</strong> {getStrategyLabel(rule.strategy)} ({rule.ruleId})
                          </div>

                          <div style={{ color: '#26343D' }}>
                            <strong>檢測實證：</strong> {rule.evidence}
                          </div>

                          {!rule.passed && (
                            <div style={{ color: '#DC2626', backgroundColor: '#FEF2F2', padding: '6px 10px', borderRadius: '4px', marginTop: '2px' }}>
                              <strong>錯誤描述：</strong> {rule.feedbackMessage}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          ) : (
            <div style={{ textAlign: 'center', padding: '36px 0', color: '#64748B', fontSize: '13px' }}>
              尚未執行評測，請點擊下方按鈕開始檢核
            </div>
          )}
        </div>

        {/* ================= 3. 視窗底部按鈕列 ================= */}
        <div
          style={{
            padding: '12px 20px',
            backgroundColor: '#FAF9F5',
            borderTop: '1px solid #E2E8F0',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', color: '#5A7D6C' }}>
            <ShieldCheck size={14} />
            <span>純靜態 AST 解析・零 JS 執行防護</span>
          </div>

          <div style={{ display: 'flex', gap: '8px' }}>
            {onReevaluate && (
              <button
                onClick={onReevaluate}
                disabled={isLoading}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '7px 14px',
                  backgroundColor: '#5A7D6C',
                  color: '#FFFFFF',
                  border: 'none',
                  borderRadius: '6px',
                  fontSize: '12px',
                  fontWeight: 600,
                  cursor: isLoading ? 'not-allowed' : 'pointer',
                  opacity: isLoading ? 0.6 : 1,
                }}
              >
                <RotateCcw size={13} />
                <span>重新評測</span>
              </button>
            )}

            <button
              onClick={onClose}
              style={{
                padding: '7px 16px',
                backgroundColor: '#FFFFFF',
                color: '#26343D',
                border: '1px solid #CBD5E0',
                borderRadius: '6px',
                fontSize: '12px',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              關閉視窗
            </button>
          </div>
        </div>
      </div>

      <style>{`
        @keyframes c2k-spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        @media (max-width: 640px) {
          .c2k-eval-modal-container {
            max-height: 95vh !important;
            padding: 0 !important;
          }
        }
      `}</style>
    </div>
  );
};
