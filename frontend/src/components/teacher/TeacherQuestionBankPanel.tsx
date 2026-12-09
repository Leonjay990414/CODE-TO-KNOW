import React, { useEffect, useState, useCallback } from 'react';
import {
  Search,
  Filter,
  CheckSquare,
  Square,
  Shuffle,
  ArrowUp,
  ArrowDown,
  Eye,
  EyeOff,
  Tag,
  ShieldCheck,
  FilePlus2,
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Download,
  FileSpreadsheet,
} from 'lucide-react';
import {
  teacherExamApi,
  TeacherBankQuestionItem,
  TeacherQuestionBankResponse,
} from '../../services/api';
import { ConfirmDialog } from '../motion/ConfirmDialog';
import { useToast } from '../common/ToastProvider';

interface TeacherQuestionBankPanelProps {
  onSendSelectedToPaperBuilder: (questionIds: string[]) => void;
}

export const TeacherQuestionBankPanel: React.FC<TeacherQuestionBankPanelProps> = ({
  onSendSelectedToPaperBuilder,
}) => {
  const { showToast } = useToast();
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [bankData, setBankData] = useState<TeacherQuestionBankResponse | null>(null);

  // 12-dimension Filters
  const [certificationCode, setCertificationCode] = useState<string>('17300');
  const [questionType, setQuestionType] = useState<string>('ALL');
  const [unit, setUnit] = useState<string>('ALL');
  const [chapter, setChapter] = useState<string>('ALL');
  const [categoryTag, setCategoryTag] = useState<string>('ALL');
  const [difficulty, setDifficulty] = useState<string>('ALL');
  const [usageState, setUsageState] = useState<string>('ALL');
  const [explanationStatus, setExplanationStatus] = useState<string>('ALL');
  const [keyword, setKeyword] = useState<string>('');
  const [questionNumber, setQuestionNumber] = useState<string>('');

  // Separate Question & Option Sorting
  const [sortMode, setSortMode] = useState<'OFFICIAL_ORDER' | 'NUMBER_ASC' | 'NUMBER_DESC' | 'RANDOM' | 'CUSTOM'>('OFFICIAL_ORDER');
  const [optionSortMode, setOptionSortMode] = useState<'ORIGINAL_ORDER' | 'RANDOM'>('ORIGINAL_ORDER');
  const [randomSeed, setRandomSeed] = useState<string>(() => `seed-${Date.now().toString(36)}`);
  const [customOrderIds, setCustomOrderIds] = useState<string[]>([]);
  const [page, setPage] = useState<number>(1);

  // Batch Selection & Operations
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [customCategoryInput, setCustomCategoryInput] = useState<string>('');
  const [batchMessage, setBatchMessage] = useState<string | null>(null);
  const [batchAuditReport, setBatchAuditReport] = useState<any | null>(null);
  const [batchBusy, setBatchBusy] = useState<boolean>(false);
  const [excludeConfirmOpen, setExcludeConfirmOpen] = useState<boolean>(false);
  const [expandedQuestionId, setExpandedQuestionId] = useState<string | null>(null);

  const loadBank = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await teacherExamApi.getQuestionBank({
        certificationCode,
        questionType,
        unit: unit === 'ALL' ? undefined : unit,
        chapter: chapter === 'ALL' ? undefined : chapter,
        categoryTag: categoryTag === 'ALL' ? undefined : categoryTag,
        difficulty,
        usageState,
        explanationStatus,
        keyword: keyword.trim() || undefined,
        questionNumber: questionNumber.trim() || undefined,
        sortMode,
        optionSortMode,
        randomSeed,
        customOrderIds: sortMode === 'CUSTOM' && customOrderIds.length ? customOrderIds.join(',') : undefined,
        page,
        limit: 20,
      });
      if (res.success && res.data) {
        setBankData(res.data);
      } else {
        setError(res.message || '載入教師題庫失敗');
      }
    } catch (err: any) {
      setError(err?.message || '載入教師題庫時發生錯誤');
    } finally {
      setLoading(false);
    }
  }, [
    certificationCode,
    questionType,
    unit,
    chapter,
    categoryTag,
    difficulty,
    usageState,
    explanationStatus,
    keyword,
    questionNumber,
    sortMode,
    optionSortMode,
    randomSeed,
    customOrderIds,
    page,
  ]);

  useEffect(() => {
    void loadBank();
  }, [loadBank]);

  const items = bankData?.items || [];

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleSelectAllPage = () => {
    const pageIds = items.map((q) => q.id);
    setSelectedIds((prev) => Array.from(new Set([...prev, ...pageIds])));
  };

  const handleClearSelection = () => {
    setSelectedIds([]);
  };

  const moveCustomQuestion = (id: string, dir: -1 | 1) => {
    const baseOrder =
      customOrderIds.length > 0 ? [...customOrderIds] : items.map((i) => i.id);
    const idx = baseOrder.indexOf(id);
    if (idx < 0) return;
    const targetIdx = idx + dir;
    if (targetIdx < 0 || targetIdx >= baseOrder.length) return;
    const swapped = [...baseOrder];
    const tmp = swapped[idx];
    swapped[idx] = swapped[targetIdx];
    swapped[targetIdx] = tmp;
    setCustomOrderIds(swapped);
    setSortMode('CUSTOM');
  };

  const runBatchAction = async (
    action: 'EXCLUDE' | 'INCLUDE' | 'SET_CATEGORY' | 'CHECK_EXPLANATION_STATUS',
  ) => {
    if (selectedIds.length === 0) {
      setBatchMessage('請先勾選至少一道題目。');
      return;
    }
    if (action === 'SET_CATEGORY' && !customCategoryInput.trim()) {
      setBatchMessage('請先輸入欲批次套用的題目分類標籤。');
      return;
    }
    setBatchBusy(true);
    setBatchMessage(null);
    setBatchAuditReport(null);
    try {
      const res = await teacherExamApi.batchOperateQuestions({
        action,
        questionIds: selectedIds,
        ...(action === 'SET_CATEGORY' ? { customCategory: customCategoryInput.trim() } : {}),
      });
      if (res.success && res.data) {
        if (action === 'CHECK_EXPLANATION_STATUS' && res.data.auditReport) {
          setBatchAuditReport(res.data.auditReport);
          setBatchMessage(`已完成 ${res.data.affectedCount} 題解析品質檢查。`);
        } else {
          setBatchMessage(`已成功對 ${res.data.affectedCount} 道題目執行批次操作（${action}）。`);
          await loadBank();
        }
      } else {
        setBatchMessage(res.message || '批次操作失敗');
      }
    } catch (err: any) {
      setBatchMessage(err?.message || '批次操作發生錯誤');
    } finally {
      setBatchBusy(false);
    }
  };

  const resetAllFilters = () => {
    setCertificationCode('17300');
    setQuestionType('ALL');
    setUnit('ALL');
    setChapter('ALL');
    setCategoryTag('ALL');
    setDifficulty('ALL');
    setUsageState('ALL');
    setExplanationStatus('ALL');
    setKeyword('');
    setQuestionNumber('');
    setPage(1);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }} data-testid="teacher-question-bank-panel">
      {/* Header & Real Bank Summary */}
      <div className="card" style={{ padding: '20px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '12px', marginBottom: '16px' }}>
          <div>
            <span className="badge badge-gold" style={{ marginBottom: '6px' }}>教師題庫管理與解析稽核中心</span>
            <h2 style={{ fontSize: '20px', fontWeight: 700, margin: 0 }}>
              教師專業與共同科目題庫中心（支援多維篩選・獨立題序/選項排序・批次管理）
            </h2>
            <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginTop: '4px', marginBottom: 0 }}>
              官方原始題幹與標準答案嚴格鎖定唯讀保護；教師可依教學需求設定分類標籤、排除題目、檢核解析品質並挑選入卷。
            </p>
          </div>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={async () => {
                const res = await teacherExamApi.downloadQuestionBankExport(
                  {
                    certificationCode,
                    questionType,
                    unit: unit === 'ALL' ? undefined : unit,
                    keyword: keyword.trim() || undefined,
                  },
                  'xlsx'
                );
                if (res.success) showToast({ type: 'success', title: '題庫 Excel 已匯出', message: res.fileName });
                else showToast({ type: 'error', title: '題庫匯出失敗', message: res.error, persistent: true });
              }}
            >
              <FileSpreadsheet size={14} /> <span>匯出 XLSX</span>
            </button>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={async () => {
                const res = await teacherExamApi.downloadQuestionBankExport(
                  {
                    certificationCode,
                    questionType,
                    unit: unit === 'ALL' ? undefined : unit,
                    keyword: keyword.trim() || undefined,
                  },
                  'pdf'
                );
                if (res.success) showToast({ type: 'success', title: '題庫 PDF 已匯出', message: res.fileName });
                else showToast({ type: 'error', title: '題庫匯出失敗', message: res.error, persistent: true });
              }}
            >
              <Download size={14} /> <span>匯出 PDF</span>
            </button>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => void loadBank()} disabled={loading}>
              <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
              <span>重新整理題庫</span>
            </button>
          </div>
        </div>

        {/* Summary Metrics */}
        {bankData?.stats && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '10px', marginBottom: '16px' }}>
            <div style={{ padding: '10px 14px', borderRadius: '8px', backgroundColor: 'var(--surface-sunken)' }}>
              <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>篩選符合題數 / 全庫</div>
              <div style={{ fontSize: '18px', fontWeight: 700 }}>{bankData.stats.filteredCount} / {bankData.stats.totalInBank}</div>
            </div>
            <div style={{ padding: '10px 14px', borderRadius: '8px', backgroundColor: 'var(--surface-sunken)' }}>
              <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>題型分布 (單/多/是非)</div>
              <div style={{ fontSize: '15px', fontWeight: 700 }}>
                {bankData.stats.byType.SINGLE_CHOICE} / {bankData.stats.byType.MULTIPLE_CHOICE} / {bankData.stats.byType.TRUE_FALSE}
              </div>
            </div>
            <div style={{ padding: '10px 14px', borderRadius: '8px', backgroundColor: 'var(--surface-sunken)' }}>
              <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>已核實 / 待複核 / 缺解析</div>
              <div style={{ fontSize: '15px', fontWeight: 700 }}>
                <span style={{ color: '#2E7D32' }}>{bankData.stats.byExplanationStatus.VERIFIED}</span>
                {' / '}
                <span style={{ color: '#D97706' }}>{bankData.stats.byExplanationStatus.NEEDS_REVIEW}</span>
                {' / '}
                <span style={{ color: '#C62828' }}>{bankData.stats.byExplanationStatus.MISSING}</span>
              </div>
            </div>
            <div style={{ padding: '10px 14px', borderRadius: '8px', backgroundColor: 'var(--surface-sunken)' }}>
              <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>教師已排除 / 已入卷</div>
              <div style={{ fontSize: '15px', fontWeight: 700 }}>{bankData.stats.excludedCount} / {bankData.stats.usedInPapersCount}</div>
            </div>
          </div>
        )}

        {/* 12-Dimension Filter Grid */}
        <div style={{ padding: '14px', borderRadius: '10px', border: '1px solid var(--border-subtle)', backgroundColor: 'var(--surface-base)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', flexWrap: 'wrap', gap: '8px' }}>
            <strong style={{ fontSize: '13px', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
              <Filter size={14} /> 多維度題庫篩選條件
            </strong>
            <button type="button" className="btn btn-ghost btn-xs" onClick={resetAllFilters}>重設全部篩選</button>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '10px' }}>
            <div>
              <label style={{ fontSize: '11px', fontWeight: 600, display: 'block', marginBottom: '4px' }}>題庫科目來源</label>
              <select
                className="input"
                data-testid="teacher-qb-cert-select"
                value={certificationCode}
                onChange={(e) => {
                  setCertificationCode(e.target.value);
                  setUnit('ALL');
                  setChapter('ALL');
                  setCategoryTag('ALL');
                  setPage(1);
                }}
              >
                <option value="17300">17300 網頁設計丙級（605 題）</option>
                <option value="COMMON_ALL">共同／共用科目全部（519 題）</option>
                <option value="90006">90006 職業安全衛生共同科目（99 題）</option>
                <option value="90007">90007 工作倫理與職業道德（100 題）</option>
                <option value="90008">90008 環境保護共同科目（100 題）</option>
                <option value="90009">90009 節能減碳共同科目（100 題）</option>
                <option value="90011">90011 資訊相關職類共用（120 題）</option>
              </select>
            </div>
            <div>
              <label style={{ fontSize: '11px', fontWeight: 600, display: 'block', marginBottom: '4px' }}>題型</label>
              <select className="input" value={questionType} onChange={(e) => { setQuestionType(e.target.value); setPage(1); }}>
                <option value="ALL">全部題型</option>
                <option value="SINGLE_CHOICE">單選題</option>
                <option value="MULTIPLE_CHOICE">多選題</option>
                <option value="TRUE_FALSE">是非題</option>
              </select>
            </div>
            <div>
              <label style={{ fontSize: '11px', fontWeight: 600, display: 'block', marginBottom: '4px' }}>單元／題組（工作項目）</label>
              <select className="input" value={unit} onChange={(e) => { setUnit(e.target.value); setPage(1); }}>
                <option value="ALL">全部單元</option>
                {certificationCode === '17300' && (
                  <>
                    <option value="01">01：作業準備</option>
                    <option value="02">02：應用軟體安裝及使用</option>
                    <option value="03">03：系統軟體安裝及使用</option>
                    <option value="04">04：資訊及安全</option>
                  </>
                )}
                {certificationCode === '90011' && (
                  <>
                    <option value="01">01：電腦硬體架構</option>
                    <option value="02">02：網路概論應用</option>
                    <option value="03">03：作業系統處理</option>
                    <option value="04">04：資訊運算</option>
                    <option value="05">05：人工智慧應用</option>
                    <option value="06">06：資訊安全防護</option>
                  </>
                )}
                {certificationCode === 'COMMON_ALL' && (
                  <>
                    <option value="90006">90006 職業安全衛生</option>
                    <option value="90007">90007 工作倫理與職業道德</option>
                    <option value="90008">90008 環境保護</option>
                    <option value="90009">90009 節能減碳</option>
                    <option value="90011">90011 資訊相關職類共用</option>
                  </>
                )}
              </select>
            </div>
            <div>
              <label style={{ fontSize: '11px', fontWeight: 600, display: 'block', marginBottom: '4px' }}>章節名稱</label>
              <select className="input" value={chapter} onChange={(e) => { setChapter(e.target.value); setPage(1); }}>
                <option value="ALL">全部章節</option>
                {(bankData?.facets.chapters || []).map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label style={{ fontSize: '11px', fontWeight: 600, display: 'block', marginBottom: '4px' }}>題目分類 / 觀念標籤</label>
              <select className="input" value={categoryTag} onChange={(e) => { setCategoryTag(e.target.value); setPage(1); }}>
                <option value="ALL">全部分類標籤</option>
                {(bankData?.facets.categories || []).map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label style={{ fontSize: '11px', fontWeight: 600, display: 'block', marginBottom: '4px' }}>難度</label>
              <select className="input" value={difficulty} onChange={(e) => { setDifficulty(e.target.value); setPage(1); }}>
                <option value="ALL">全部難度</option>
                <option value="EASY">基礎 (EASY)</option>
                <option value="MEDIUM">適中 (MEDIUM)</option>
                <option value="HARD">進階 (HARD)</option>
              </select>
            </div>
            <div>
              <label style={{ fontSize: '11px', fontWeight: 600, display: 'block', marginBottom: '4px' }}>題目使用狀態</label>
              <select className="input" value={usageState} onChange={(e) => { setUsageState(e.target.value); setPage(1); }}>
                <option value="ALL">全部狀態</option>
                <option value="INCLUDED">未排除（可用於自動抽卷）</option>
                <option value="EXCLUDED">教師已排除</option>
                <option value="USED_IN_PAPERS">已納入至少一份教師試卷</option>
                <option value="UNUSED">尚未納入任何試卷</option>
              </select>
            </div>
            <div>
              <label style={{ fontSize: '11px', fontWeight: 600, display: 'block', marginBottom: '4px' }}>解析完整程度</label>
              <select className="input" value={explanationStatus} onChange={(e) => { setExplanationStatus(e.target.value); setPage(1); }}>
                <option value="ALL">全部狀態</option>
                <option value="VERIFIED">VERIFIED（完整核實）</option>
                <option value="NEEDS_REVIEW">NEEDS_REVIEW（待人工複核）</option>
                <option value="MISSING">MISSING（缺失）</option>
              </select>
            </div>
            <div>
              <label style={{ fontSize: '11px', fontWeight: 600, display: 'block', marginBottom: '4px' }}>題號 / 區間搜尋</label>
              <input
                type="text"
                className="input"
                placeholder="例如 24 或 10-30"
                value={questionNumber}
                onChange={(e) => { setQuestionNumber(e.target.value); setPage(1); }}
              />
            </div>
            <div style={{ gridColumn: 'span 2' }}>
              <label style={{ fontSize: '11px', fontWeight: 600, display: 'block', marginBottom: '4px' }}>關鍵字搜尋（題幹、選項、解析）</label>
              <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                <Search size={14} style={{ color: 'var(--text-muted)' }} />
                <input
                  type="text"
                  className="input"
                  placeholder="輸入關鍵字（例如 IPv6、margin、HTML5、備份...）"
                  value={keyword}
                  onChange={(e) => { setKeyword(e.target.value); setPage(1); }}
                />
              </div>
            </div>
          </div>

          {/* Separate Question Sorting & Option Sorting */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', alignItems: 'center', marginTop: '12px', paddingTop: '12px', borderTop: '1px solid var(--border-subtle)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span style={{ fontSize: '12px', fontWeight: 700 }}>題目排序：</span>
              <select
                className="input"
                data-testid="teacher-sort-mode"
                value={sortMode}
                onChange={(e) => { setSortMode(e.target.value as any); setPage(1); }}
              >
                <option value="OFFICIAL_ORDER">官方原始順序</option>
                <option value="NUMBER_ASC">題號正序 (小 → 大)</option>
                <option value="NUMBER_DESC">題號倒序 (大 → 小)</option>
                <option value="RANDOM">隨機排列（題序）</option>
                <option value="CUSTOM">自訂調整排序</option>
              </select>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span style={{ fontSize: '12px', fontWeight: 700 }}>選項排序（獨立控制）：</span>
              <select
                className="input"
                data-testid="teacher-option-sort-mode"
                value={optionSortMode}
                onChange={(e) => setOptionSortMode(e.target.value as any)}
              >
                <option value="ORIGINAL_ORDER">選項原始順序 (A/B/C/D)</option>
                <option value="RANDOM">選項隨機排列預覽（保留原 ID）</option>
              </select>
            </div>

            {(sortMode === 'RANDOM' || optionSortMode === 'RANDOM') && (
              <button
                type="button"
                className="btn btn-outline btn-xs"
                onClick={() => setRandomSeed(`seed-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`)}
              >
                <Shuffle size={12} />
                <span>重新抽樣隨機排列（目前：{randomSeed.slice(0, 12)}）</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Batch Operations Toolbar */}
      <div className="card" style={{ padding: '16px 20px' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
            <span style={{ fontSize: '13px', fontWeight: 700 }}>
              已選取 <strong style={{ color: 'var(--color-brand-deep-slate)' }}>{selectedIds.length}</strong> 題
            </span>
            <button type="button" className="btn btn-outline btn-xs" onClick={handleSelectAllPage}>
              <CheckSquare size={12} /> <span>全選本頁 ({items.length})</span>
            </button>
            <button type="button" className="btn btn-ghost btn-xs" onClick={handleClearSelection} disabled={selectedIds.length === 0}>
              <Square size={12} /> <span>取消選取</span>
            </button>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
            <button
              type="button"
              className="btn btn-primary btn-xs"
              disabled={selectedIds.length === 0}
              onClick={() => onSendSelectedToPaperBuilder(selectedIds)}
            >
              <FilePlus2 size={13} /> <span>批次加入試卷 ({selectedIds.length})</span>
            </button>
            <button
              type="button"
              className="btn btn-outline btn-xs"
              disabled={batchBusy || selectedIds.length === 0}
              onClick={() => setExcludeConfirmOpen(true)}
            >
              <EyeOff size={13} /> <span>批次排除</span>
            </button>
            <button
              type="button"
              className="btn btn-outline btn-xs"
              disabled={batchBusy || selectedIds.length === 0}
              onClick={() => void runBatchAction('INCLUDE')}
            >
              <Eye size={13} /> <span>恢復納入</span>
            </button>
            <div style={{ display: 'inline-flex', gap: '4px', alignItems: 'center' }}>
              <input
                type="text"
                className="input"
                style={{ width: '130px', padding: '4px 8px', fontSize: '12px' }}
                placeholder="自訂分類標籤..."
                value={customCategoryInput}
                onChange={(e) => setCustomCategoryInput(e.target.value)}
              />
              <button
                type="button"
                className="btn btn-outline btn-xs"
                disabled={batchBusy || selectedIds.length === 0}
                onClick={() => void runBatchAction('SET_CATEGORY')}
              >
                <Tag size={12} /> <span>設定分類</span>
              </button>
            </div>
            <button
              type="button"
              className="btn btn-outline btn-xs"
              disabled={batchBusy || selectedIds.length === 0}
              onClick={() => void runBatchAction('CHECK_EXPLANATION_STATUS')}
            >
              <ShieldCheck size={13} /> <span>批次檢查解析品質</span>
            </button>
          </div>
        </div>

        {batchMessage && (
          <div style={{ marginTop: '10px', padding: '8px 12px', borderRadius: '6px', backgroundColor: '#EDF3F7', fontSize: '12px', color: '#1E293B' }}>
            {batchMessage}
          </div>
        )}

        {batchAuditReport && (
          <div style={{ marginTop: '10px', padding: '12px', borderRadius: '8px', border: '1px solid #C8D9D0', backgroundColor: '#F2F7F4', fontSize: '12px' }}>
            <div style={{ fontWeight: 700, marginBottom: '4px' }}>解析品質檢核統計報告（共 {batchAuditReport.totalQuestions} 題）：</div>
            <div>
              已完整核實 (VERIFIED)：<strong>{batchAuditReport.completeVerifiedCount}</strong> ｜ 非套版高品質：<strong>{batchAuditReport.improvedCount}</strong> ｜ 待人工複核 (NEEDS_REVIEW)：<strong>{batchAuditReport.needsReviewCount}</strong> ｜ 缺失：<strong>{batchAuditReport.missingCount}</strong> ｜ 套版/重複：<strong>{batchAuditReport.duplicateOrTemplateCount}</strong> ｜ 答案不一致：<strong>{batchAuditReport.inconsistentAnswerCount}</strong>
            </div>
          </div>
        )}
      </div>

      {error && (
        <div className="card" style={{ padding: '16px', borderColor: '#FCA5A5', backgroundColor: '#FEF2F2', color: '#991B1B', fontSize: '13px' }}>
          {error}
        </div>
      )}

      {/* Question Table / Cards */}
      <div className="card" style={{ padding: '16px 20px' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {items.map((q: TeacherBankQuestionItem, idx: number) => {
            const isChecked = selectedIds.includes(q.id);
            const isExpanded = expandedQuestionId === q.id;
            return (
              <div
                key={q.id}
                role="button"
                tabIndex={0}
                aria-pressed={isChecked}
                onClick={(e) => {
                  const target = e.target as HTMLElement;
                  if (target.closest('button, input, a, label')) return;
                  toggleSelect(q.id);
                }}
                onKeyDown={(e) => {
                  if (e.key === ' ' && (e.target as HTMLElement) === e.currentTarget) {
                    e.preventDefault();
                    toggleSelect(q.id);
                  }
                }}
                className="ctk-selectable-card"
                style={{
                  padding: '14px',
                  borderRadius: '12px',
                  border: q.isExcluded
                    ? '1px dashed #94A3B8'
                    : isChecked
                      ? '2px solid var(--color-brand-deep-slate)'
                      : '1px solid var(--border-subtle)',
                  backgroundColor: q.isExcluded ? '#F8FAFC' : isChecked ? '#FAF8F2' : 'var(--surface-base)',
                  opacity: q.isExcluded ? 0.78 : 1,
                  cursor: 'pointer',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '10px', flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => toggleSelect(q.id)}
                      aria-label={`選取第 ${q.officialNumber || idx + 1} 題`}
                    />
                    <span className="badge badge-slate ctk-selectable-thumb" style={{ transition: 'transform 0.2s ease' }}>項目 {q.officialSection} #{q.officialNumber ?? idx + 1}</span>
                    <span className="badge badge-neutral">{q.questionType === 'MULTIPLE_CHOICE' ? '多選' : q.questionType === 'TRUE_FALSE' ? '是非' : '單選'}</span>
                    <span className="badge badge-gold">{q.categoryTag}</span>
                    {q.explanationStatus === 'NEEDS_REVIEW' ? (
                      <span className="badge" style={{ backgroundColor: '#FEF3C7', color: '#92400E', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                        <AlertTriangle size={11} /> NEEDS_REVIEW
                      </span>
                    ) : (
                      <span className="badge badge-success" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                        <CheckCircle2 size={11} /> {q.explanationStatus}
                      </span>
                    )}
                    {q.isExcluded && <span className="badge" style={{ backgroundColor: '#E2E8F0', color: '#475569' }}>已排除</span>}
                    {q.usedInPapersCount > 0 && <span className="badge badge-neutral">已入 {q.usedInPapersCount} 份卷</span>}
                  </div>

                  <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                    <span
                      className="ctk-selectable-check-circle"
                      aria-hidden="true"
                      title={isChecked ? '已選取' : '點擊選取'}
                    >
                      <svg width="13" height="13" viewBox="0 0 16 16" fill="none">
                        <path
                          className="ctk-selectable-check-path"
                          d="M3.5 8.5L6.5 11.5L12.5 4.5"
                          stroke="#FFFFFF"
                          strokeWidth="2.2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </span>
                    <button type="button" className="btn btn-ghost btn-xs" onClick={() => moveCustomQuestion(q.id, -1)} title="自訂上移">
                      <ArrowUp size={13} />
                    </button>
                    <button type="button" className="btn btn-ghost btn-xs" onClick={() => moveCustomQuestion(q.id, 1)} title="自訂下移">
                      <ArrowDown size={13} />
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline btn-xs"
                      onClick={() => setExpandedQuestionId(isExpanded ? null : q.id)}
                    >
                      {isExpanded ? '收合解析' : '查看完整解析'}
                    </button>
                  </div>
                </div>

                <div style={{ marginTop: '8px', fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)', lineHeight: 1.6 }}>
                  {q.questionText}
                </div>

                {/* Options showing BOTH current display label & canonical original key */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '6px', marginTop: '8px' }}>
                  {q.options.map((opt) => {
                    const isAns = q.correctAnswer.split(',').includes(opt.originalKey);
                    return (
                      <div
                        key={opt.optionId}
                        style={{
                          padding: '6px 10px',
                          borderRadius: '6px',
                          fontSize: '12px',
                          border: isAns ? '1px solid #2E7D32' : '1px solid var(--border-subtle)',
                          backgroundColor: isAns ? 'rgba(46, 125, 50, 0.08)' : 'var(--surface-sunken)',
                        }}
                      >
                        <strong>({opt.displayLabel})</strong>
                        {opt.originalKey !== opt.displayLabel && (
                          <span style={{ fontSize: '10px', color: 'var(--text-muted)', marginLeft: '4px' }}>[原{opt.originalKey}]</span>
                        )}{' '}
                        {opt.text}
                      </div>
                    );
                  })}
                </div>

                {isExpanded && (
                  <div style={{ marginTop: '10px', padding: '12px', borderRadius: '8px', backgroundColor: '#F8FAFC', border: '1px solid #E2E8F0', fontSize: '12px', lineHeight: 1.7, whiteSpace: 'pre-line' }}>
                    {q.reviewReason && (
                      <div style={{ marginBottom: '6px', padding: '6px 8px', backgroundColor: '#FFFBEB', border: '1px solid #FDE68A', borderRadius: '4px', color: '#92400E' }}>
                        <strong>待複核說明：</strong>{q.reviewReason}
                      </div>
                    )}
                    <div>{q.explanation}</div>
                    <div style={{ marginTop: '6px', color: 'var(--text-muted)' }}>官方出處：{q.officialSource}</div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Pagination */}
        {bankData && bankData.totalPages > 1 && (
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '16px', paddingTop: '12px', borderTop: '1px solid var(--border-subtle)' }}>
            <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
              第 {bankData.page} / {bankData.totalPages} 頁（共 {bankData.total} 題）
            </span>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button type="button" className="btn btn-outline btn-xs" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>
                <ChevronLeft size={13} /> 上一頁
              </button>
              <button type="button" className="btn btn-outline btn-xs" disabled={page >= bankData.totalPages} onClick={() => setPage((p) => p + 1)}>
                下一頁 <ChevronRight size={13} />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 09｜Selectable Cards Floating Bottom Action Capsule */}
      <div
        className={`ctk-selection-dock ${selectedIds.length > 0 ? 'is-visible' : ''}`}
        role="region"
        aria-label="題庫批次操作浮動控制列"
      >
        <span style={{ fontSize: '13px', fontWeight: 700, whiteSpace: 'nowrap' }}>
          已選 <strong style={{ color: '#BDA77E', fontSize: '15px' }}>{selectedIds.length}</strong> 項
        </span>
        <button
          type="button"
          className="btn btn-outline btn-xs"
          style={{ borderColor: 'rgba(245, 242, 234, 0.35)', color: '#F5F2EA', backgroundColor: 'transparent' }}
          onClick={handleClearSelection}
        >
          取消全選
        </button>
        <button
          type="button"
          className="btn btn-outline btn-xs"
          style={{ borderColor: 'rgba(252, 165, 165, 0.5)', color: '#FCA5A5', backgroundColor: 'transparent' }}
          disabled={batchBusy}
          onClick={() => setExcludeConfirmOpen(true)}
        >
          批次排除
        </button>
        <button
          type="button"
          className="btn btn-primary btn-xs"
          style={{ backgroundColor: '#BDA77E', color: '#26343D', borderColor: '#BDA77E', fontWeight: 700 }}
          onClick={() => onSendSelectedToPaperBuilder(selectedIds)}
        >
          下一步：加入試卷 →
        </button>
      </div>

      <ConfirmDialog
        isOpen={excludeConfirmOpen}
        title="確認批次排除選取題目"
        description={`即將把已選取的 ${selectedIds.length} 道題目標記為教師「已排除（TeacherQuestionCuration）」狀態（不會改動官方原始題幹或答案）。確認繼續嗎？`}
        confirmLabel="確認排除"
        cancelLabel="保留題目"
        danger
        busy={batchBusy}
        onCancel={() => setExcludeConfirmOpen(false)}
        onConfirm={() => {
          setExcludeConfirmOpen(false);
          void runBatchAction('EXCLUDE');
        }}
      />
    </div>
  );
};
