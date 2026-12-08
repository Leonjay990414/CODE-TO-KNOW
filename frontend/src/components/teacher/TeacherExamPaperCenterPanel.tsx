import React, { useEffect, useState, useCallback } from 'react';
import {
  FilePlus2,
  Copy,
  Send,
  BarChart3,
  Shuffle,
  Eye,
  GitBranch,
  RefreshCw,
} from 'lucide-react';
import {
  ClassroomItem,
  teacherExamApi,
  TeacherExamPaperDetailResponse,
  TeacherExamPaperSummary,
  TeacherPaperAnalyticsResponse,
} from '../../services/api';

interface TeacherExamPaperCenterPanelProps {
  classrooms: ClassroomItem[];
  preselectedQuestionIds: string[];
  onClearPreselected: () => void;
  onDispatched?: () => void;
}

export const TeacherExamPaperCenterPanel: React.FC<TeacherExamPaperCenterPanelProps> = ({
  classrooms,
  preselectedQuestionIds,
  onClearPreselected,
  onDispatched,
}) => {
  const [papers, setPapers] = useState<TeacherExamPaperSummary[]>([]);
  const [selectedPaperId, setSelectedPaperId] = useState<string | null>(null);
  const [detail, setDetail] = useState<TeacherExamPaperDetailResponse | null>(null);
  const [analytics, setAnalytics] = useState<TeacherPaperAnalyticsResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Builder Form States
  const [title, setTitle] = useState<string>('網頁設計丙級 階段測驗卷');
  const [description, setDescription] = useState<string>('含工作項目配比與隨機選項對應檢核');
  const [drawStrategy, setDrawStrategy] = useState<'STRATIFIED' | 'RANDOM' | 'MANUAL'>(
    preselectedQuestionIds.length > 0 ? 'MANUAL' : 'STRATIFIED'
  );
  const [totalQuestions, setTotalQuestions] = useState<number>(
    preselectedQuestionIds.length > 0 ? preselectedQuestionIds.length : 40
  );
  const [pointsPerQuestion, setPointsPerQuestion] = useState<number>(2.5);
  const [passingScore, setPassingScore] = useState<number>(60);
  const [timeLimitMinutes, setTimeLimitMinutes] = useState<number>(60);
  const [sec01, setSec01] = useState<number>(15);
  const [sec02, setSec02] = useState<number>(15);
  const [sec03, setSec03] = useState<number>(5);
  const [sec04, setSec04] = useState<number>(5);
  const [singleRatio, setSingleRatio] = useState<number>(40);
  const [multiRatio, setMultiRatio] = useState<number>(0);
  const [tfRatio, setTfRatio] = useState<number>(0);
  const [useTypeRatio, setUseTypeRatio] = useState<boolean>(false);
  const [questionOrderMode, setQuestionOrderMode] = useState<'OFFICIAL_ORDER' | 'NUMBER_ASC' | 'NUMBER_DESC' | 'RANDOM' | 'CUSTOM'>('RANDOM');
  const [optionOrderMode, setOptionOrderMode] = useState<'ORIGINAL_ORDER' | 'RANDOM'>('RANDOM');
  const [randomizeDraw, setRandomizeDraw] = useState<boolean>(true);
  const [randomizeQuestions, setRandomizeQuestions] = useState<boolean>(true);
  const [randomizeOptions, setRandomizeOptions] = useState<boolean>(true);
  const [showCorrectAnswer, setShowCorrectAnswer] = useState<boolean>(true);
  const [showExplanation, setShowExplanation] = useState<boolean>(true);
  const [allowRetry, setAllowRetry] = useState<boolean>(true);
  const [availableFrom, setAvailableFrom] = useState<string>('');
  const [availableUntil, setAvailableUntil] = useState<string>('');
  const [creating, setCreating] = useState<boolean>(false);

  // Versioning & Dispatch Controls
  const [versionType, setVersionType] = useState<'FIXED_ORDER' | 'RANDOM_QUESTION_ORDER' | 'RANDOM_OPTION_ORDER' | 'CLASS_SCOPED'>('RANDOM_OPTION_ORDER');
  const [versionLabel, setVersionLabel] = useState<string>('v2.0 班級防作弊隨機選項版');
  const [versionClassId, setVersionClassId] = useState<string>('');
  const [dispatchClassIds, setDispatchClassIds] = useState<string[]>([]);
  const [dispatchVersionId, setDispatchVersionId] = useState<string>('');
  const [dispatchTitle, setDispatchTitle] = useState<string>('');
  const [dispatchDeadline, setDispatchDeadline] = useState<string>(
    new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 16)
  );
  const [subView, setSubView] = useState<'preview' | 'versions' | 'dispatch' | 'analytics'>('preview');

  useEffect(() => {
    if (preselectedQuestionIds.length > 0) {
      setDrawStrategy('MANUAL');
      setTotalQuestions(preselectedQuestionIds.length);
      setPointsPerQuestion(Number((100 / preselectedQuestionIds.length).toFixed(2)));
    }
  }, [preselectedQuestionIds]);

  const loadPapers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await teacherExamApi.listExamPapers();
      if (res.success && res.data) {
        setPapers(res.data);
        if (!selectedPaperId && res.data.length > 0) {
          setSelectedPaperId(res.data[0].id);
        }
      }
    } catch (err: any) {
      setError(err?.message || '載入試卷列表失敗');
    } finally {
      setLoading(false);
    }
  }, [selectedPaperId]);

  const loadPaperDetail = useCallback(async (paperId: string) => {
    try {
      const [detRes, anaRes] = await Promise.all([
        teacherExamApi.getExamPaperDetail(paperId),
        teacherExamApi.getPaperAnalytics(paperId).catch(() => ({ success: false, data: undefined })),
      ]);
      if (detRes.success && detRes.data) {
        setDetail(detRes.data);
        if (detRes.data.versions.length > 0) {
          setDispatchVersionId(detRes.data.versions[0].id);
        }
      }
      if (anaRes.success && anaRes.data) {
        setAnalytics(anaRes.data);
      } else {
        setAnalytics(null);
      }
    } catch (err: any) {
      setError(err?.message || '讀取試卷詳情失敗');
    }
  }, []);

  useEffect(() => {
    void loadPapers();
  }, [loadPapers]);

  useEffect(() => {
    if (selectedPaperId) {
      void loadPaperDetail(selectedPaperId);
    }
  }, [selectedPaperId, loadPaperDetail]);

  const handleCreatePaper = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    setError(null);
    setMessage(null);
    try {
      const sectionRatio =
        drawStrategy === 'STRATIFIED' && !useTypeRatio
          ? { '01': sec01, '02': sec02, '03': sec03, '04': sec04 }
          : undefined;
      const effectiveTotal =
        drawStrategy === 'MANUAL' && preselectedQuestionIds.length > 0
          ? preselectedQuestionIds.length
          : sectionRatio
            ? sec01 + sec02 + sec03 + sec04
            : useTypeRatio
              ? singleRatio + multiRatio + tfRatio
              : totalQuestions;

      const res = await teacherExamApi.createExamPaper({
        title: title.trim(),
        description: description.trim() || null,
        certificationCode: '17300',
        totalQuestions: effectiveTotal,
        pointsPerQuestion,
        passingScore,
        timeLimitMinutes,
        drawStrategy,
        questionOrderMode,
        optionOrderMode,
        sectionRatio,
        typeRatio: useTypeRatio
          ? { SINGLE_CHOICE: singleRatio, MULTIPLE_CHOICE: multiRatio, TRUE_FALSE: tfRatio }
          : undefined,
        questionIds: drawStrategy === 'MANUAL' && preselectedQuestionIds.length > 0 ? preselectedQuestionIds : undefined,
        randomizeDraw,
        randomizeQuestions,
        randomizeOptions,
        showCorrectAnswer,
        showExplanation,
        allowRetry,
        availableFrom: availableFrom ? new Date(availableFrom).toISOString() : null,
        availableUntil: availableUntil ? new Date(availableUntil).toISOString() : null,
      });

      if (res.success && res.data) {
        setMessage(`試卷「${res.data.paper.title}」已建立並保存初始版本 v1（共 ${res.data.summary.totalItems} 題）！`);
        setDetail(res.data);
        setSelectedPaperId(res.data.paper.id);
        onClearPreselected();
        await loadPapers();
      } else {
        setError(res.message || '建立試卷失敗');
      }
    } catch (err: any) {
      setError(err?.message || '建立試卷失敗（請檢查題數配比與可用題庫數量）');
    } finally {
      setCreating(false);
    }
  };

  const handleClonePaper = async (paperId: string) => {
    setError(null);
    setMessage(null);
    try {
      const res = await teacherExamApi.cloneExamPaper(paperId);
      if (res.success && res.data) {
        setMessage(`已複製為新試卷「${res.data.paper.title}」`);
        setSelectedPaperId(res.data.paper.id);
        setDetail(res.data);
        await loadPapers();
      }
    } catch (err: any) {
      setError(err?.message || '複製試卷失敗');
    }
  };

  const handleCreateVersion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detail) return;
    setError(null);
    setMessage(null);
    try {
      const res = await teacherExamApi.createPaperVersion(detail.paper.id, {
        versionType,
        versionLabel: versionLabel.trim() || `v${detail.versions.length + 1}.0`,
        targetClassId: versionClassId || null,
      });
      if (res.success && res.data) {
        setMessage(`已建立試卷版本 v${res.data.versionNumber}：${res.data.versionLabel}（種子 ${res.data.randomSeed.slice(0, 8)}）`);
        await loadPaperDetail(detail.paper.id);
      }
    } catch (err: any) {
      setError(err?.message || '產生試卷版本失敗');
    }
  };

  const handleDispatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detail) return;
    if (dispatchClassIds.length === 0) {
      setError('請至少勾選一個班級進行發派');
      return;
    }
    setError(null);
    setMessage(null);
    try {
      const res = await teacherExamApi.dispatchPaperToClasses(detail.paper.id, {
        classIds: dispatchClassIds,
        versionId: dispatchVersionId || null,
        title: dispatchTitle.trim() || `${detail.paper.title} 班級測驗`,
        deadline: new Date(dispatchDeadline).toISOString(),
        passingScore: detail.paper.passingScore,
      });
      if (res.success && res.data) {
        setMessage(`已發派至 ${res.data.length} 個班級！學生可於學生儀表板直接啟動對應版本測驗。`);
        await loadPaperDetail(detail.paper.id);
        onDispatched?.();
      }
    } catch (err: any) {
      setError(err?.message || '派發試卷至班級失敗');
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }} data-testid="teacher-paper-center-panel">
      {/* Builder Card */}
      <div className="card" style={{ padding: '20px' }}>
        <span className="badge badge-gold" style={{ marginBottom: '6px' }}>教師組卷中心 & 試卷版本治理</span>
        <h2 style={{ fontSize: '20px', fontWeight: 700, margin: '0 0 8px 0' }}>
          建立教師專屬測驗試卷（支援自訂題數配比・題序/選項隨機・版本控管・班級發派）
        </h2>

        {preselectedQuestionIds.length > 0 && (
          <div style={{ marginBottom: '12px', padding: '10px 14px', borderRadius: '8px', backgroundColor: '#EDF3F7', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', fontSize: '13px' }}>
            <span>已從題庫批次選入 <strong>{preselectedQuestionIds.length}</strong> 道指定題目作為本次組卷內容！</span>
            <button type="button" className="btn btn-ghost btn-xs" onClick={onClearPreselected}>改回依比例自動抽題</button>
          </div>
        )}

        <form onSubmit={handleCreatePaper} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '10px' }}>
            <div>
              <label style={{ fontSize: '12px', fontWeight: 600, display: 'block', marginBottom: '4px' }}>試卷名稱</label>
              <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} required />
            </div>
            <div>
              <label style={{ fontSize: '12px', fontWeight: 600, display: 'block', marginBottom: '4px' }}>組卷抽題來源</label>
              <select className="input" value={drawStrategy} onChange={(e) => setDrawStrategy(e.target.value as any)}>
                <option value="STRATIFIED">依單元（工作項目）比例自動抽題</option>
                <option value="RANDOM">全庫不重複隨機抽題</option>
                {preselectedQuestionIds.length > 0 && <option value="MANUAL">僅使用題庫批次選取 ({preselectedQuestionIds.length} 題)</option>}
              </select>
            </div>
            <div>
              <label style={{ fontSize: '12px', fontWeight: 600, display: 'block', marginBottom: '4px' }}>每題配分</label>
              <input type="number" step="0.01" min="0.5" max="100" className="input" value={pointsPerQuestion} onChange={(e) => setPointsPerQuestion(Number(e.target.value))} />
            </div>
            <div>
              <label style={{ fontSize: '12px', fontWeight: 600, display: 'block', marginBottom: '4px' }}>及格標準（分）</label>
              <input type="number" min="0" max="100" className="input" value={passingScore} onChange={(e) => setPassingScore(Number(e.target.value))} />
            </div>
            <div>
              <label style={{ fontSize: '12px', fontWeight: 600, display: 'block', marginBottom: '4px' }}>考試時限（分鐘）</label>
              <input type="number" min="5" max="240" className="input" value={timeLimitMinutes} onChange={(e) => setTimeLimitMinutes(Number(e.target.value))} />
            </div>
            <div>
              <label style={{ fontSize: '12px', fontWeight: 600, display: 'block', marginBottom: '4px' }}>試卷說明</label>
              <input className="input" value={description} onChange={(e) => setDescription(e.target.value)} />
            </div>
          </div>

          {drawStrategy === 'STRATIFIED' && (
            <div style={{ padding: '12px', borderRadius: '8px', backgroundColor: 'var(--surface-sunken)', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '8px' }}>
              <div>
                <label style={{ fontSize: '11px', fontWeight: 600 }}>工作項目 01 題數</label>
                <input type="number" min="0" className="input" value={sec01} onChange={(e) => setSec01(Number(e.target.value))} />
              </div>
              <div>
                <label style={{ fontSize: '11px', fontWeight: 600 }}>工作項目 02 題數</label>
                <input type="number" min="0" className="input" value={sec02} onChange={(e) => setSec02(Number(e.target.value))} />
              </div>
              <div>
                <label style={{ fontSize: '11px', fontWeight: 600 }}>工作項目 03 題數</label>
                <input type="number" min="0" className="input" value={sec03} onChange={(e) => setSec03(Number(e.target.value))} />
              </div>
              <div>
                <label style={{ fontSize: '11px', fontWeight: 600 }}>工作項目 04 題數</label>
                <input type="number" min="0" className="input" value={sec04} onChange={(e) => setSec04(Number(e.target.value))} />
              </div>
              <div style={{ display: 'flex', alignItems: 'center', fontSize: '12px', fontWeight: 700 }}>
                合計：{sec01 + sec02 + sec03 + sec04} 題（滿分 {(sec01 + sec02 + sec03 + sec04) * pointsPerQuestion} 分）
              </div>
            </div>
          )}

          {drawStrategy === 'RANDOM' && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', alignItems: 'center' }}>
              <div>
                <label style={{ fontSize: '12px', fontWeight: 600, marginRight: '6px' }}>抽題總題數</label>
                <input type="number" min="1" max="200" className="input" style={{ width: '90px' }} value={totalQuestions} onChange={(e) => setTotalQuestions(Number(e.target.value))} />
              </div>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '12px', cursor: 'pointer' }}>
                <input type="checkbox" checked={useTypeRatio} onChange={(e) => setUseTypeRatio(e.target.checked)} />
                指定題型比例 (單選 {singleRatio} / 多選 {multiRatio} / 是非 {tfRatio})
              </label>
              {useTypeRatio && (
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center', fontSize: '12px' }}>
                  單選 <input type="number" min="0" className="input" style={{ width: '65px' }} value={singleRatio} onChange={(e) => setSingleRatio(Number(e.target.value))} />
                  多選 <input type="number" min="0" className="input" style={{ width: '65px' }} value={multiRatio} onChange={(e) => setMultiRatio(Number(e.target.value))} />
                  是非 <input type="number" min="0" className="input" style={{ width: '65px' }} value={tfRatio} onChange={(e) => setTfRatio(Number(e.target.value))} />
                </div>
              )}
            </div>
          )}

          {/* Randomization, Answer Display, Retry & Time Window Settings */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '10px' }}>
            <div>
              <label style={{ fontSize: '11px', fontWeight: 600 }}>題目排列模式</label>
              <select className="input" value={questionOrderMode} onChange={(e) => setQuestionOrderMode(e.target.value as any)}>
                <option value="RANDOM">隨機洗牌題目順序</option>
                <option value="OFFICIAL_ORDER">官方原始順序</option>
                <option value="NUMBER_ASC">題號正序</option>
                <option value="NUMBER_DESC">題號倒序</option>
                <option value="CUSTOM">自訂保留順序</option>
              </select>
            </div>
            <div>
              <label style={{ fontSize: '11px', fontWeight: 600 }}>選項排列模式</label>
              <select className="input" value={optionOrderMode} onChange={(e) => setOptionOrderMode(e.target.value as any)}>
                <option value="RANDOM">選項獨立隨機重排（保留原 ID）</option>
                <option value="ORIGINAL_ORDER">選項維持原始順序</option>
              </select>
            </div>
            <div>
              <label style={{ fontSize: '11px', fontWeight: 600 }}>開放作答時間（選填）</label>
              <input type="datetime-local" className="input" value={availableFrom} onChange={(e) => setAvailableFrom(e.target.value)} />
            </div>
            <div>
              <label style={{ fontSize: '11px', fontWeight: 600 }}>截止作答時間（選填）</label>
              <input type="datetime-local" className="input" value={availableUntil} onChange={(e) => setAvailableUntil(e.target.value)} />
            </div>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '14px', fontSize: '12px' }}>
            <label><input type="checkbox" checked={randomizeDraw} onChange={(e) => setRandomizeDraw(e.target.checked)} /> 隨機抽題</label>
            <label><input type="checkbox" checked={randomizeQuestions} onChange={(e) => setRandomizeQuestions(e.target.checked)} /> 隨機排列題目</label>
            <label><input type="checkbox" checked={randomizeOptions} onChange={(e) => setRandomizeOptions(e.target.checked)} /> 隨機排列選項</label>
            <label><input type="checkbox" checked={showCorrectAnswer} onChange={(e) => setShowCorrectAnswer(e.target.checked)} /> 交卷顯示標準答案</label>
            <label><input type="checkbox" checked={showExplanation} onChange={(e) => setShowExplanation(e.target.checked)} /> 交卷顯示完整解析</label>
            <label><input type="checkbox" checked={allowRetry} onChange={(e) => setAllowRetry(e.target.checked)} /> 允許學生重複作答</label>
          </div>

          <div>
            <button type="submit" className="btn btn-primary btn-sm" disabled={creating}>
              <FilePlus2 size={14} /> <span>{creating ? '組卷與建立版本中...' : '生成試卷並儲存 v1 版本'}</span>
            </button>
          </div>
        </form>

        {message && (
          <div style={{ marginTop: '12px', padding: '10px 14px', borderRadius: '6px', backgroundColor: '#F2F7F4', border: '1px solid #C8D9D0', color: '#1E3A2F', fontSize: '13px' }}>
            {message}
          </div>
        )}
        {error && (
          <div style={{ marginTop: '12px', padding: '10px 14px', borderRadius: '6px', backgroundColor: '#FEF2F2', border: '1px solid #FCA5A5', color: '#991B1B', fontSize: '13px' }}>
            {error}
          </div>
        )}
      </div>

      {/* Saved Papers & Interactive Workspace */}
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(260px, 320px) minmax(0, 1fr)', gap: '16px', alignItems: 'start' }} className="ctk-paper-grid">
        {/* Left: Saved Papers */}
        <div className="card" style={{ padding: '16px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
            <strong style={{ fontSize: '14px' }}>已儲存試卷 ({papers.length})</strong>
            <button type="button" className="btn btn-ghost btn-xs" onClick={() => void loadPapers()} disabled={loading}>
              <RefreshCw size={12} />
            </button>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '520px', overflowY: 'auto' }}>
            {papers.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setSelectedPaperId(p.id)}
                style={{
                  textAlign: 'left',
                  padding: '10px 12px',
                  borderRadius: '8px',
                  border: selectedPaperId === p.id ? '2px solid var(--color-brand-deep-slate)' : '1px solid var(--border-subtle)',
                  backgroundColor: selectedPaperId === p.id ? 'var(--surface-sunken)' : 'var(--surface-base)',
                  cursor: 'pointer',
                }}
              >
                <div style={{ fontSize: '13px', fontWeight: 700, marginBottom: '4px' }}>{p.title}</div>
                <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                  {p.totalQuestions} 題 · {p.timeLimitMinutes} 分 · {p.counts.versions} 版本 · {p.counts.attempts} 次作答
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Right: Preview / Version Manager / Class Dispatch / Analytics */}
        {detail && (
          <div className="card" style={{ padding: '20px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '10px', marginBottom: '14px' }}>
              <div>
                <h3 style={{ fontSize: '18px', fontWeight: 700, margin: 0 }}>{detail.paper.title}</h3>
                <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '4px' }}>
                  共 {detail.summary.totalItems} 題 · 總分 {detail.summary.maxTotalScore} 分 · 及格 {detail.paper.passingScore} 分 · {detail.paper.timeLimitMinutes} 分鐘
                </div>
              </div>
              <button type="button" className="btn btn-outline btn-xs" onClick={() => void handleClonePaper(detail.paper.id)}>
                <Copy size={13} /> <span>複製整份試卷</span>
              </button>
            </div>

            {/* Sub-Tabs */}
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '16px', borderBottom: '1px solid var(--border-subtle)', paddingBottom: '10px' }}>
              <button type="button" className={`btn btn-xs ${subView === 'preview' ? 'btn-primary' : 'btn-outline'}`} onClick={() => setSubView('preview')}>
                <Eye size={12} /> <span>試卷預覽與答案核對</span>
              </button>
              <button type="button" className={`btn btn-xs ${subView === 'versions' ? 'btn-primary' : 'btn-outline'}`} onClick={() => setSubView('versions')}>
                <GitBranch size={12} /> <span>試卷版本管理 ({detail.versions.length})</span>
              </button>
              <button type="button" className={`btn btn-xs ${subView === 'dispatch' ? 'btn-primary' : 'btn-outline'}`} onClick={() => setSubView('dispatch')}>
                <Send size={12} /> <span>發派至班級 ({detail.assignments.length})</span>
              </button>
              <button type="button" className={`btn btn-xs ${subView === 'analytics' ? 'btn-primary' : 'btn-outline'}`} onClick={() => setSubView('analytics')}>
                <BarChart3 size={12} /> <span>學生作答結果分析</span>
              </button>
            </div>

            {subView === 'preview' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {/* Distribution Stats */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '10px' }}>
                  <div style={{ padding: '10px 12px', borderRadius: '8px', backgroundColor: 'var(--surface-sunken)', fontSize: '12px' }}>
                    <strong>題型分布：</strong>
                    單選 {detail.summary.typeDistribution.SINGLE_CHOICE || 0} · 多選 {detail.summary.typeDistribution.MULTIPLE_CHOICE || 0} · 是非 {detail.summary.typeDistribution.TRUE_FALSE || 0}
                  </div>
                  <div style={{ padding: '10px 12px', borderRadius: '8px', backgroundColor: 'var(--surface-sunken)', fontSize: '12px' }}>
                    <strong>章節分布：</strong>
                    {detail.summary.sectionDistribution.map((s) => `項目${s.code}(${s.count})`).join(' · ')}
                  </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '420px', overflowY: 'auto' }}>
                  {detail.items.map((it) => (
                    <div key={it.itemId} style={{ padding: '10px 12px', borderRadius: '8px', border: '1px solid var(--border-subtle)', fontSize: '13px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px', gap: '6px' }}>
                        <strong>第 {it.displayOrder} 題（官方 #{it.officialNumber ?? '-'} · {it.points} 分）</strong>
                        <span style={{ color: '#2E7D32', fontWeight: 700 }}>正解：{it.correctAnswer}</span>
                      </div>
                      <div style={{ marginBottom: '6px' }}>{it.questionText}</div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', fontSize: '12px', color: 'var(--text-secondary)' }}>
                        {it.options.map((o) => (
                          <span key={o.optionId} style={{ fontWeight: o.isCorrect ? 700 : 400, color: o.isCorrect ? '#2E7D32' : 'inherit' }}>
                            ({o.key}) {o.text}
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {subView === 'versions' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <form onSubmit={handleCreateVersion} style={{ padding: '12px', borderRadius: '8px', backgroundColor: 'var(--surface-sunken)', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '10px', alignItems: 'end' }}>
                  <div>
                    <label style={{ fontSize: '11px', fontWeight: 600 }}>版本類型</label>
                    <select className="input" value={versionType} onChange={(e) => setVersionType(e.target.value as any)}>
                      <option value="FIXED_ORDER">固定題序與固定選項版</option>
                      <option value="RANDOM_QUESTION_ORDER">隨機題序版本</option>
                      <option value="RANDOM_OPTION_ORDER">隨機選項順序版本</option>
                      <option value="CLASS_SCOPED">指定班級獨立排列版本</option>
                    </select>
                  </div>
                  <div>
                    <label style={{ fontSize: '11px', fontWeight: 600 }}>版本標籤名稱</label>
                    <input className="input" value={versionLabel} onChange={(e) => setVersionLabel(e.target.value)} required />
                  </div>
                  <div>
                    <label style={{ fontSize: '11px', fontWeight: 600 }}>適用特定班級（選填）</label>
                    <select className="input" value={versionClassId} onChange={(e) => setVersionClassId(e.target.value)}>
                      <option value="">不限班級（通用版本）</option>
                      {classrooms.map((c) => (
                        <option key={c.id} value={c.id}>{c.name} ({c.joinCode})</option>
                      ))}
                    </select>
                  </div>
                  <button type="submit" className="btn btn-primary btn-sm">
                    <Shuffle size={13} /> <span>重新產生排列版本</span>
                  </button>
                </form>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {detail.versions.map((v) => (
                    <div key={v.id} style={{ padding: '10px 14px', borderRadius: '8px', border: '1px solid var(--border-subtle)', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px', fontSize: '12px' }}>
                      <div>
                        <strong>v{v.versionNumber} · {v.versionLabel}</strong>
                        <span className="badge badge-neutral" style={{ marginLeft: '8px' }}>{v.versionType}</span>
                        {v.targetClass && <span className="badge badge-gold" style={{ marginLeft: '6px' }}>班級：{v.targetClass.name}</span>}
                      </div>
                      <div style={{ color: 'var(--text-muted)' }}>
                        種子：<code>{v.randomSeed.slice(0, 10)}</code> · {v.questionCount} 題 · {new Date(v.createdAt).toLocaleString()}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {subView === 'dispatch' && (
              <form onSubmit={handleDispatch} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div>
                  <label style={{ fontSize: '12px', fontWeight: 700, display: 'block', marginBottom: '6px' }}>選擇目標班級（可複選）：</label>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                    {classrooms.length === 0 ? (
                      <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>目前尚無班級，請先至「教學班級與學生名冊」建立班級。</span>
                    ) : classrooms.map((cls) => {
                      const checked = dispatchClassIds.includes(cls.id);
                      return (
                        <label key={cls.id} style={{ padding: '6px 10px', borderRadius: '6px', border: checked ? '2px solid var(--color-brand-deep-slate)' : '1px solid var(--border-subtle)', fontSize: '12px', cursor: 'pointer' }}>
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setDispatchClassIds((prev) =>
                                prev.includes(cls.id) ? prev.filter((id) => id !== cls.id) : [...prev, cls.id]
                              )
                            }
                            style={{ marginRight: '6px' }}
                          />
                          {cls.name} ({cls.joinCode})
                        </label>
                      );
                    })}
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '10px' }}>
                  <div>
                    <label style={{ fontSize: '12px', fontWeight: 600 }}>指定發派試卷版本</label>
                    <select className="input" value={dispatchVersionId} onChange={(e) => setDispatchVersionId(e.target.value)}>
                      {detail.versions.map((v) => (
                        <option key={v.id} value={v.id}>v{v.versionNumber} - {v.versionLabel} ({v.versionType})</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label style={{ fontSize: '12px', fontWeight: 600 }}>作業／測驗通知名稱</label>
                    <input className="input" placeholder={`${detail.paper.title} 班級測驗`} value={dispatchTitle} onChange={(e) => setDispatchTitle(e.target.value)} />
                  </div>
                  <div>
                    <label style={{ fontSize: '12px', fontWeight: 600 }}>測驗截止日期</label>
                    <input type="datetime-local" className="input" value={dispatchDeadline} onChange={(e) => setDispatchDeadline(e.target.value)} required />
                  </div>
                </div>

                <div>
                  <button type="submit" className="btn btn-primary btn-sm" disabled={classrooms.length === 0}>
                    <Send size={13} /> <span>確認派發給選定班級</span>
                  </button>
                </div>
              </form>
            )}

            {subView === 'analytics' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                {!analytics || analytics.submittedCount === 0 ? (
                  <div style={{ padding: '20px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '13px' }}>
                    此試卷目前尚無學生正式交卷作答紀錄。
                  </div>
                ) : (
                  <>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '10px' }}>
                      <div style={{ padding: '10px', borderRadius: '8px', backgroundColor: 'var(--surface-sunken)' }}>
                        <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>已繳卷人次</div>
                        <div style={{ fontSize: '18px', fontWeight: 700 }}>{analytics.submittedCount}</div>
                      </div>
                      <div style={{ padding: '10px', borderRadius: '8px', backgroundColor: 'var(--surface-sunken)' }}>
                        <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>全班平均分數</div>
                        <div style={{ fontSize: '18px', fontWeight: 700 }}>{analytics.averageScore}</div>
                      </div>
                      <div style={{ padding: '10px', borderRadius: '8px', backgroundColor: 'var(--surface-sunken)' }}>
                        <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>及格率</div>
                        <div style={{ fontSize: '18px', fontWeight: 700, color: '#2E7D32' }}>{analytics.passRatePct}%</div>
                      </div>
                      <div style={{ padding: '10px', borderRadius: '8px', backgroundColor: 'var(--surface-sunken)' }}>
                        <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>最高 / 最低分</div>
                        <div style={{ fontSize: '16px', fontWeight: 700 }}>{analytics.highestScore} / {analytics.lowestScore}</div>
                      </div>
                    </div>

                    <div style={{ overflowX: 'auto' }}>
                      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
                        <thead>
                          <tr style={{ borderBottom: '1px solid var(--border-subtle)', textAlign: 'left' }}>
                            <th style={{ padding: '8px' }}>學生</th>
                            <th style={{ padding: '8px' }}>班級</th>
                            <th style={{ padding: '8px' }}>作答版本</th>
                            <th style={{ padding: '8px' }}>分數</th>
                            <th style={{ padding: '8px' }}>對 / 錯</th>
                            <th style={{ padding: '8px' }}>結果</th>
                          </tr>
                        </thead>
                        <tbody>
                          {analytics.attempts.map((att) => (
                            <tr key={att.attemptId} style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                              <td style={{ padding: '8px' }}>{att.studentName}</td>
                              <td style={{ padding: '8px' }}>{att.className || '-'}</td>
                              <td style={{ padding: '8px' }}>{att.versionLabel || '-'}</td>
                              <td style={{ padding: '8px', fontWeight: 700 }}>{att.score}</td>
                              <td style={{ padding: '8px' }}>{att.correctCount} / {att.wrongCount}</td>
                              <td style={{ padding: '8px' }}>
                                <span className={`badge ${att.isPassed ? 'badge-success' : 'badge-neutral'}`}>
                                  {att.isPassed ? '及格' : '待加強'}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
