import React, { useEffect, useState, useCallback, useMemo } from 'react';
import {
  FilePlus2,
  Copy,
  Send,
  BarChart3,
  Shuffle,
  Eye,
  GitBranch,
  RefreshCw,
  Download,
  FileText,
  FileSpreadsheet,
  ArrowUp,
  ArrowDown,
  BookmarkCheck,
  Archive,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  Printer,
} from 'lucide-react';
import {
  ClassroomItem,
  teacherExamApi,
  TeacherExamPaperDetailResponse,
  TeacherExamPaperSummary,
  TeacherPaperAnalyticsResponse,
} from '../../services/api';
import { StepProgressBar } from '../motion';
import { FileDropUpload } from '../common/FileDropUpload';
import { useToast } from '../common/ToastProvider';

interface TeacherExamPaperCenterPanelProps {
  classrooms: ClassroomItem[];
  preselectedQuestionIds: string[];
  onClearPreselected: () => void;
  onDispatched?: () => void;
}

const WIZARD_STEPS = [
  { key: 'basic', label: '01 基本資料' },
  { key: 'source', label: '02 題庫來源' },
  { key: 'scoring', label: '03 選題與配分' },
  { key: 'rules', label: '04 試卷規則' },
  { key: 'preview', label: '05 預覽確認' },
  { key: 'publish', label: '06 儲存發布匯出' },
];

const DRAFT_STORAGE_KEY = 'ctk_teacher_exam_draft_v2';
const TEMPLATE_STORAGE_KEY = 'ctk_teacher_exam_templates_v2';

interface SavedTemplate {
  id: string;
  name: string;
  drawStrategy: 'STRATIFIED' | 'RANDOM' | 'MANUAL';
  pointsPerQuestion: number;
  passingScore: number;
  timeLimitMinutes: number;
  sec01: number;
  sec02: number;
  sec03: number;
  sec04: number;
  totalQuestions: number;
}

interface ExportLogEntry {
  fileName: string;
  format: string;
  at: string;
}

type ExamCertSource = '17300' | 'COMMON_ALL' | '90006' | '90007' | '90008' | '90009' | '90011';

const CERT_SOURCE_OPTIONS: Array<{ value: ExamCertSource; label: string }> = [
  { value: '17300', label: '17300 網頁設計丙級學科（已入庫 605 題）' },
  { value: 'COMMON_ALL', label: '共同／共用科目 90006–90011 綜合（已入庫 519 題）' },
  { value: '90006', label: '90006 職業安全衛生共同科目（已入庫 99 題）' },
  { value: '90007', label: '90007 工作倫理與職業道德共同科目（已入庫 100 題）' },
  { value: '90008', label: '90008 環境保護共同科目（已入庫 100 題）' },
  { value: '90009', label: '90009 節能減碳共同科目（已入庫 100 題）' },
  { value: '90011', label: '90011 資訊相關職類共用工作項目（已入庫 120 題）' },
];

export const TeacherExamPaperCenterPanel: React.FC<TeacherExamPaperCenterPanelProps> = ({
  classrooms,
  preselectedQuestionIds,
  onClearPreselected,
  onDispatched,
}) => {
  const { showToast } = useToast();
  const [papers, setPapers] = useState<TeacherExamPaperSummary[]>([]);
  const [selectedPaperId, setSelectedPaperId] = useState<string | null>(null);
  const [detail, setDetail] = useState<TeacherExamPaperDetailResponse | null>(null);
  const [analytics, setAnalytics] = useState<TeacherPaperAnalyticsResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // 6-Step Wizard State
  const [wizardStep, setWizardStep] = useState<number>(0);

  // Builder Form States (Step 1 - 4)
  const [title, setTitle] = useState<string>('網頁設計丙級 階段測驗卷');
  const [paperCodeTag, setPaperCodeTag] = useState<string>(() => `CTK-17300-${new Date().toISOString().slice(2, 10).replace(/-/g, '')}`);
  const [certSource, setCertSource] = useState<ExamCertSource>('17300');
  const [examCategory, setExamCategory] = useState<'QUIZ' | 'MIDTERM' | 'MOCK'>('MOCK');
  const [description, setDescription] = useState<string>('');
  const [drawStrategy, setDrawStrategy] = useState<'STRATIFIED' | 'RANDOM' | 'MANUAL'>(
    preselectedQuestionIds.length > 0 ? 'MANUAL' : 'STRATIFIED'
  );
  const [manualIds, setManualIds] = useState<string[]>(preselectedQuestionIds);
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
  const [c90006, setC90006] = useState<number>(8);
  const [c90007, setC90007] = useState<number>(8);
  const [c90008, setC90008] = useState<number>(8);
  const [c90009, setC90009] = useState<number>(8);
  const [c90011, setC90011] = useState<number>(8);
  const [includeOfficialNumber, setIncludeOfficialNumber] = useState<boolean>(false);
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

  // Templates & Export History
  const [templates, setTemplates] = useState<SavedTemplate[]>(() => {
    try {
      const raw = localStorage.getItem(TEMPLATE_STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [exportLogs, setExportLogs] = useState<ExportLogEntry[]>([]);
  const [exportingKey, setExportingKey] = useState<string | null>(null);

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
  const [subView, setSubView] = useState<'preview' | 'versions' | 'dispatch' | 'analytics' | 'attachments'>('preview');

  // Restore saved draft on mount if available and no preselected override
  useEffect(() => {
    if (preselectedQuestionIds.length > 0) return;
    try {
      const raw = localStorage.getItem(DRAFT_STORAGE_KEY);
      if (raw) {
        const d = JSON.parse(raw);
        if (d.title) setTitle(d.title);
        if (d.description !== undefined) setDescription(d.description);
        if (typeof d.pointsPerQuestion === 'number') setPointsPerQuestion(d.pointsPerQuestion);
        if (typeof d.passingScore === 'number') setPassingScore(d.passingScore);
        if (typeof d.timeLimitMinutes === 'number') setTimeLimitMinutes(d.timeLimitMinutes);
      }
    } catch {
      // ignore local storage read errors
    }
  }, [preselectedQuestionIds.length]);

  // Auto-save draft silently to prevent accidental loss
  useEffect(() => {
    try {
      localStorage.setItem(
        DRAFT_STORAGE_KEY,
        JSON.stringify({
          title,
          description,
          drawStrategy,
          pointsPerQuestion,
          passingScore,
          timeLimitMinutes,
          sec01,
          sec02,
          sec03,
          sec04,
          totalQuestions,
          savedAt: new Date().toISOString(),
        })
      );
    } catch {
      // ignore storage quota errors
    }
  }, [title, description, drawStrategy, pointsPerQuestion, passingScore, timeLimitMinutes, sec01, sec02, sec03, sec04, totalQuestions]);

  useEffect(() => {
    if (preselectedQuestionIds.length > 0) {
      const uniqueIds = Array.from(new Set(preselectedQuestionIds));
      setManualIds(uniqueIds);
      setDrawStrategy('MANUAL');
      setTotalQuestions(uniqueIds.length);
      setPointsPerQuestion(Number((100 / uniqueIds.length).toFixed(2)));
      setWizardStep(2);
    }
  }, [preselectedQuestionIds]);

  const effectiveTotalQuestions = useMemo(() => {
    if (drawStrategy === 'MANUAL' && manualIds.length > 0) return manualIds.length;
    if (drawStrategy === 'STRATIFIED' && !useTypeRatio) {
      if (certSource === 'COMMON_ALL') return c90006 + c90007 + c90008 + c90009 + c90011;
      if (certSource === '17300') return sec01 + sec02 + sec03 + sec04;
    }
    if (drawStrategy === 'RANDOM' && useTypeRatio) return singleRatio + multiRatio + tfRatio;
    return totalQuestions;
  }, [drawStrategy, manualIds.length, useTypeRatio, certSource, sec01, sec02, sec03, sec04, c90006, c90007, c90008, c90009, c90011, singleRatio, multiRatio, tfRatio, totalQuestions]);

  const calculatedMaxScore = useMemo(
    () => Math.round(effectiveTotalQuestions * pointsPerQuestion * 100) / 100,
    [effectiveTotalQuestions, pointsPerQuestion]
  );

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

  const validateWizardStep = (targetStep: number): string | null => {
    if (targetStep >= 1) {
      if (!title.trim()) return '請先填寫「試卷名稱」再繼續下一步';
    }
    if (targetStep >= 3) {
      if (effectiveTotalQuestions <= 0) return '試卷總題數必須至少大於 0 題';
      if (pointsPerQuestion <= 0) return '每題配分不得為零或負數';
      if (passingScore < 0 || passingScore > calculatedMaxScore) {
        return `及格分數 (${passingScore}) 不可大於試卷總分 (${calculatedMaxScore})`;
      }
      if (timeLimitMinutes < 5) return '測驗時間必須至少 5 分鐘以上';
    }
    return null;
  };

  const goWizardStep = (nextIdx: number) => {
    if (nextIdx > wizardStep) {
      const err = validateWizardStep(nextIdx);
      if (err) {
        setError(err);
        showToast({ type: 'warning', title: '請先完成必要檢核', message: err });
        return;
      }
    }
    setError(null);
    setWizardStep(Math.max(0, Math.min(WIZARD_STEPS.length - 1, nextIdx)));
  };

  const handleMoveManualId = (index: number, delta: -1 | 1) => {
    const nextIdx = index + delta;
    if (nextIdx < 0 || nextIdx >= manualIds.length) return;
    setManualIds((prev) => {
      const arr = [...prev];
      const [moved] = arr.splice(index, 1);
      arr.splice(nextIdx, 0, moved);
      return arr;
    });
  };

  const handleSaveTemplate = () => {
    const item: SavedTemplate = {
      id: `tpl-${Date.now()}`,
      name: `${title.trim() || '自訂組卷範本'} (${effectiveTotalQuestions}題)`,
      drawStrategy,
      pointsPerQuestion,
      passingScore,
      timeLimitMinutes,
      sec01,
      sec02,
      sec03,
      sec04,
      totalQuestions,
    };
    const next = [item, ...templates].slice(0, 8);
    setTemplates(next);
    try {
      localStorage.setItem(TEMPLATE_STORAGE_KEY, JSON.stringify(next));
    } catch {}
    showToast({ type: 'success', title: '已儲存試卷範本', message: item.name });
  };

  const applyTemplate = (tpl: SavedTemplate) => {
    setDrawStrategy(tpl.drawStrategy);
    setPointsPerQuestion(tpl.pointsPerQuestion);
    setPassingScore(tpl.passingScore);
    setTimeLimitMinutes(tpl.timeLimitMinutes);
    setSec01(tpl.sec01);
    setSec02(tpl.sec02);
    setSec03(tpl.sec03);
    setSec04(tpl.sec04);
    setTotalQuestions(tpl.totalQuestions);
    showToast({ type: 'info', title: '已套用組卷範本', message: tpl.name });
  };

  const handleCreatePaper = async () => {
    const errCheck = validateWizardStep(5);
    if (errCheck) {
      setError(errCheck);
      showToast({ type: 'error', title: '試卷設定檢核未通過', message: errCheck, persistent: true });
      return;
    }

    setCreating(true);
    setError(null);
    setMessage(null);
    try {
      const sectionRatio: Record<string, number> | undefined =
        drawStrategy === 'STRATIFIED' && !useTypeRatio
          ? certSource === '17300'
            ? { '01': sec01, '02': sec02, '03': sec03, '04': sec04 }
            : certSource === 'COMMON_ALL'
              ? { '90006': c90006, '90007': c90007, '90008': c90008, '90009': c90009, '90011': c90011 }
              : undefined
          : undefined;

      const resolvedDrawStrategy =
        drawStrategy === 'STRATIFIED' && certSource !== '17300' && certSource !== 'COMMON_ALL'
          ? 'RANDOM'
          : drawStrategy;

      const res = await teacherExamApi.createExamPaper({
        title: title.trim(),
        description: description.trim() || null,
        certificationCode: certSource,
        totalQuestions: effectiveTotalQuestions,
        pointsPerQuestion,
        passingScore,
        timeLimitMinutes,
        drawStrategy: resolvedDrawStrategy,
        questionOrderMode,
        optionOrderMode,
        sectionRatio,
        typeRatio: useTypeRatio
          ? { SINGLE_CHOICE: singleRatio, MULTIPLE_CHOICE: multiRatio, TRUE_FALSE: tfRatio }
          : undefined,
        questionIds: drawStrategy === 'MANUAL' && manualIds.length > 0 ? manualIds : undefined,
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
        const okMsg = `試卷「${res.data.paper.title}」已保存至 PostgreSQL 並建立 v1 版本（共 ${res.data.summary.totalItems} 題）！`;
        setMessage(okMsg);
        showToast({ type: 'success', title: '試卷建立成功', message: okMsg });
        setDetail(res.data);
        setSelectedPaperId(res.data.paper.id);
        onClearPreselected();
        await loadPapers();
      } else {
        const failMsg = res.error?.message || res.message || '建立試卷失敗';
        setError(failMsg);
        showToast({ type: 'error', title: '建立試卷失敗', message: failMsg, persistent: true });
      }
    } catch (err: any) {
      const failMsg = err?.message || '建立試卷失敗（請檢查題數配比與可用題庫數量）';
      setError(failMsg);
      showToast({ type: 'error', title: '建立試卷異常', message: failMsg, persistent: true });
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
        const msg = `已複製為新試卷「${res.data.paper.title}」`;
        setMessage(msg);
        showToast({ type: 'success', title: '快速複製組卷成功', message: msg });
        setSelectedPaperId(res.data.paper.id);
        setDetail(res.data);
        await loadPapers();
      }
    } catch (err: any) {
      const msg = err?.message || '複製試卷失敗';
      setError(msg);
      showToast({ type: 'error', title: '複製失敗', message: msg, persistent: true });
    }
  };

  const handleTogglePaperArchive = async () => {
    if (!detail) return;
    const nextStatus = detail.paper.status === 'ARCHIVED' ? 'ACTIVE' : 'ARCHIVED';
    try {
      const res = await teacherExamApi.updateExamPaper(detail.paper.id, { status: nextStatus });
      if (res.success && res.data) {
        setDetail(res.data);
        await loadPapers();
        showToast({
          type: 'info',
          title: nextStatus === 'ARCHIVED' ? '已封存試卷' : '已重新啟用試卷',
          message: `${detail.paper.title}（保留既有學生作答紀錄）`,
        });
      }
    } catch (err: any) {
      showToast({ type: 'error', title: '切換試卷狀態失敗', message: err?.message || '請稍後再試', persistent: true });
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
        const msg = `已建立新版本 v${res.data.versionNumber}：${res.data.versionLabel}（不覆蓋舊版作答紀錄）`;
        setMessage(msg);
        showToast({ type: 'success', title: '試卷版本已建立', message: msg });
        await loadPaperDetail(detail.paper.id);
      }
    } catch (err: any) {
      const msg = err?.message || '產生試卷版本失敗';
      setError(msg);
      showToast({ type: 'error', title: '版本建立失敗', message: msg, persistent: true });
    }
  };

  const handleDispatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detail) return;
    if (dispatchClassIds.length === 0) {
      setError('請至少勾選一個班級進行發派');
      showToast({ type: 'warning', title: '尚未勾選班級', message: '請先勾選至少一個目標班級。' });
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
        const msg = `已發派至 ${res.data.length} 個班級！學生可於學生儀表板啟動測驗。`;
        setMessage(msg);
        showToast({ type: 'success', title: '班級測驗發派成功', message: msg });
        await loadPaperDetail(detail.paper.id);
        onDispatched?.();
      }
    } catch (err: any) {
      const msg = err?.message || '派發試卷至班級失敗';
      setError(msg);
      showToast({ type: 'error', title: '發派失敗', message: msg, persistent: true });
    }
  };

  const runPaperExport = async (format: 'docx' | 'pdf', edition: 'student' | 'teacher') => {
    if (!detail) return;
    const key = `${format}-${edition}`;
    setExportingKey(key);
    const res = await teacherExamApi.downloadExamExport(detail.paper.id, format, edition, includeOfficialNumber);
    setExportingKey(null);
    if (res.success && res.fileName) {
      setExportLogs((prev) => [{ fileName: res.fileName!, format: format.toUpperCase(), at: new Date().toLocaleTimeString() }, ...prev].slice(0, 8));
      showToast({ type: 'success', title: `試卷 ${format.toUpperCase()} 匯出成功`, message: res.fileName });
    } else {
      showToast({ type: 'error', title: '試卷匯出失敗', message: res.error || '請確認後端服務與教師權限', persistent: true });
    }
  };

  const runAnalyticsExport = async (format: 'xlsx' | 'csv' | 'pdf') => {
    if (!detail) return;
    const key = `ana-${format}`;
    setExportingKey(key);
    const res = await teacherExamApi.downloadAnalyticsExport(detail.paper.id, format);
    setExportingKey(null);
    if (res.success && res.fileName) {
      setExportLogs((prev) => [{ fileName: res.fileName!, format: format.toUpperCase(), at: new Date().toLocaleTimeString() }, ...prev].slice(0, 8));
      showToast({ type: 'success', title: `成績報表 ${format.toUpperCase()} 匯出成功`, message: res.fileName });
    } else {
      showToast({ type: 'error', title: '成績匯出失敗', message: res.error || '請確認連線與權限', persistent: true });
    }
  };

  const inputStyle: React.CSSProperties = {
    minHeight: '44px',
    fontSize: '14px',
    padding: '10px 14px',
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '22px' }} data-testid="teacher-paper-center-panel">
      {/* 6-Step Guided Exam Builder Card */}
      <div className="card" style={{ padding: 'clamp(20px, 2.5vw, 28px)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '12px', marginBottom: '18px' }}>
          <div>
            <span className="badge badge-gold" style={{ marginBottom: '6px' }}>CTK-TEACHER-EXAM-02 · 六階段組卷與發布匯出中心</span>
            <h2 style={{ fontSize: '21px', fontWeight: 800, margin: 0, color: 'var(--color-brand-charcoal)' }}>
              教師專屬組卷精靈（支援草稿保存・配分試算・Word/PDF/Excel 匯出・版本治理）
            </h2>
          </div>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
            <button type="button" className="btn btn-outline btn-sm" onClick={handleSaveTemplate}>
              <BookmarkCheck size={14} /> <span>存為範本</span>
            </button>
            {templates.length > 0 && (
              <select
                className="input"
                aria-label="套用已儲存範本"
                defaultValue=""
                onChange={(e) => {
                  const found = templates.find((t) => t.id === e.target.value);
                  if (found) applyTemplate(found);
                }}
                style={{ minHeight: '36px', fontSize: '12.5px', width: 'auto' }}
              >
                <option value="" disabled>套用組卷範本 ({templates.length})</option>
                {templates.map((t) => (
                  <option key={t.id} value={t.id}>{t.name}</option>
                ))}
              </select>
            )}
          </div>
        </div>

        {/* Step Progress Bar (6 Steps) */}
        <div style={{ marginBottom: '22px', padding: '12px 14px', borderRadius: '14px', backgroundColor: '#FAF8F2', border: '1px solid #E2DDD0' }}>
          <StepProgressBar
            steps={WIZARD_STEPS}
            currentStepIndex={wizardStep}
            onSelectStep={(idx) => goWizardStep(idx)}
          />
        </div>

        {manualIds.length > 0 && (
          <div style={{ marginBottom: '16px', padding: '12px 14px', borderRadius: '10px', backgroundColor: '#EDF3F7', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', fontSize: '13px' }}>
            <span>已從題庫挑選 <strong>{manualIds.length}</strong> 道不重複指定題目。</span>
            <button
              type="button"
              className="btn btn-ghost btn-xs"
              onClick={() => {
                setManualIds([]);
                setDrawStrategy('STRATIFIED');
                onClearPreselected();
              }}
            >
              改回依工作項目比例自動抽題
            </button>
          </div>
        )}

        {/* Spacious Builder Workspace + Live Right Summary Sidebar */}
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(240px, 290px)', gap: '20px', alignItems: 'start' }} className="ctk-builder-split">
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', minWidth: 0 }}>
            {/* Step 1: 基本資料設定 */}
            {wizardStep === 0 && (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '16px' }} data-testid="exam-wizard-step-0">
                <div>
                  <label style={{ fontSize: '13px', fontWeight: 700, display: 'block', marginBottom: '6px' }}>
                    試卷名稱 <span style={{ color: '#DC2626' }}>*</span>
                  </label>
                  <input className="input" style={inputStyle} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="例：114學年度網頁設計丙級第一次模考" required />
                </div>
                <div>
                  <label style={{ fontSize: '13px', fontWeight: 700, display: 'block', marginBottom: '6px' }}>試卷識別代碼</label>
                  <input className="input" style={inputStyle} value={paperCodeTag} onChange={(e) => setPaperCodeTag(e.target.value)} />
                </div>
                <div>
                  <label style={{ fontSize: '13px', fontWeight: 700, display: 'block', marginBottom: '6px' }}>考試類型</label>
                  <select className="input" style={inputStyle} value={examCategory} onChange={(e) => setExamCategory(e.target.value as any)}>
                    <option value="MOCK">全真模擬測驗 (MOCK)</option>
                    <option value="MIDTERM">期中／單元複習考 (MIDTERM)</option>
                    <option value="QUIZ">課堂隨堂小考 (QUIZ)</option>
                  </select>
                </div>
                <div>
                  <label style={{ fontSize: '13px', fontWeight: 700, display: 'block', marginBottom: '6px' }}>題庫科目來源</label>
                  <select
                    className="input"
                    data-testid="exam-cert-source-select"
                    style={inputStyle}
                    value={certSource}
                    onChange={(e) => {
                      const next = e.target.value as ExamCertSource;
                      setCertSource(next);
                      if (next !== '17300' && next !== 'COMMON_ALL' && drawStrategy === 'STRATIFIED') {
                        setDrawStrategy('RANDOM');
                      }
                    }}
                  >
                    {CERT_SOURCE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>{opt.label}</option>
                    ))}
                  </select>
                </div>
                <div style={{ gridColumn: '1 / -1' }}>
                  <label style={{ fontSize: '13px', fontWeight: 700, display: 'block', marginBottom: '6px' }}>試卷備註與作答須知（選填）</label>
                  <textarea className="input" rows={3} style={{ padding: '10px 14px', fontSize: '14px' }} value={description} onChange={(e) => setDescription(e.target.value)} />
                </div>
              </div>
            )}

            {/* Step 2: 選擇題庫及題組來源 */}
            {wizardStep === 1 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }} data-testid="exam-wizard-step-1">
                <div>
                  <label style={{ fontSize: '13px', fontWeight: 700, display: 'block', marginBottom: '6px' }}>抽題與選題策略</label>
                  <select className="input" style={inputStyle} value={drawStrategy} onChange={(e) => setDrawStrategy(e.target.value as any)}>
                    {certSource === '17300' && <option value="STRATIFIED">依 17300 四大工作項目配比自動抽題</option>}
                    {certSource === 'COMMON_ALL' && <option value="STRATIFIED">依共同科目各科配比自動抽題（90006–90011）</option>}
                    <option value="RANDOM">全庫不重複隨機抽題（可依題型配比）</option>
                    <option value="MANUAL">僅使用從教師題庫挑選入卷之指定題目 ({manualIds.length} 題)</option>
                  </select>
                </div>

                {drawStrategy === 'STRATIFIED' && certSource === '17300' && (
                  <div style={{ padding: '16px', borderRadius: '12px', backgroundColor: 'var(--surface-sunken)', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '14px' }}>
                    <div>
                      <label style={{ fontSize: '12px', fontWeight: 700, display: 'block', marginBottom: '6px' }}>工作項目 01（作業準備 / 236 題）</label>
                      <input type="number" min="0" max="236" className="input" style={inputStyle} value={sec01} onChange={(e) => setSec01(Number(e.target.value))} />
                    </div>
                    <div>
                      <label style={{ fontSize: '12px', fontWeight: 700, display: 'block', marginBottom: '6px' }}>工作項目 02（應用軟體 / 233 題）</label>
                      <input type="number" min="0" max="233" className="input" style={inputStyle} value={sec02} onChange={(e) => setSec02(Number(e.target.value))} />
                    </div>
                    <div>
                      <label style={{ fontSize: '12px', fontWeight: 700, display: 'block', marginBottom: '6px' }}>工作項目 03（系統軟體 / 71 題）</label>
                      <input type="number" min="0" max="71" className="input" style={inputStyle} value={sec03} onChange={(e) => setSec03(Number(e.target.value))} />
                    </div>
                    <div>
                      <label style={{ fontSize: '12px', fontWeight: 700, display: 'block', marginBottom: '6px' }}>工作項目 04（資訊安全 / 65 題）</label>
                      <input type="number" min="0" max="65" className="input" style={inputStyle} value={sec04} onChange={(e) => setSec04(Number(e.target.value))} />
                    </div>
                  </div>
                )}

                {drawStrategy === 'STRATIFIED' && certSource === 'COMMON_ALL' && (
                  <div style={{ padding: '16px', borderRadius: '12px', backgroundColor: 'var(--surface-sunken)', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '14px' }}>
                    <div>
                      <label style={{ fontSize: '12px', fontWeight: 700, display: 'block', marginBottom: '6px' }}>90006 職業安全衛生（99 題）</label>
                      <input type="number" min="0" max="99" className="input" style={inputStyle} value={c90006} onChange={(e) => setC90006(Number(e.target.value))} />
                    </div>
                    <div>
                      <label style={{ fontSize: '12px', fontWeight: 700, display: 'block', marginBottom: '6px' }}>90007 工作倫理道德（100 題）</label>
                      <input type="number" min="0" max="100" className="input" style={inputStyle} value={c90007} onChange={(e) => setC90007(Number(e.target.value))} />
                    </div>
                    <div>
                      <label style={{ fontSize: '12px', fontWeight: 700, display: 'block', marginBottom: '6px' }}>90008 環境保護（100 題）</label>
                      <input type="number" min="0" max="100" className="input" style={inputStyle} value={c90008} onChange={(e) => setC90008(Number(e.target.value))} />
                    </div>
                    <div>
                      <label style={{ fontSize: '12px', fontWeight: 700, display: 'block', marginBottom: '6px' }}>90009 節能減碳（100 題）</label>
                      <input type="number" min="0" max="100" className="input" style={inputStyle} value={c90009} onChange={(e) => setC90009(Number(e.target.value))} />
                    </div>
                    <div>
                      <label style={{ fontSize: '12px', fontWeight: 700, display: 'block', marginBottom: '6px' }}>90011 資訊共用（120 題）</label>
                      <input type="number" min="0" max="120" className="input" style={inputStyle} value={c90011} onChange={(e) => setC90011(Number(e.target.value))} />
                    </div>
                  </div>
                )}

                {drawStrategy === 'RANDOM' && (
                  <div style={{ padding: '16px', borderRadius: '12px', backgroundColor: 'var(--surface-sunken)', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    <div style={{ maxWidth: '240px' }}>
                      <label style={{ fontSize: '12px', fontWeight: 700, display: 'block', marginBottom: '6px' }}>隨機抽取總題數 (1–200)</label>
                      <input type="number" min="1" max="200" className="input" style={inputStyle} value={totalQuestions} onChange={(e) => setTotalQuestions(Number(e.target.value))} />
                    </div>
                    <label style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', fontSize: '13px', cursor: 'pointer' }}>
                      <input type="checkbox" checked={useTypeRatio} onChange={(e) => setUseTypeRatio(e.target.checked)} />
                      啟用題型配比設定 (單選 / 多選 / 是非)
                    </label>
                    {useTypeRatio && (
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '10px' }}>
                        <div><label style={{ fontSize: '12px' }}>單選題數</label><input type="number" min="0" className="input" style={inputStyle} value={singleRatio} onChange={(e) => setSingleRatio(Number(e.target.value))} /></div>
                        <div><label style={{ fontSize: '12px' }}>多選題數</label><input type="number" min="0" className="input" style={inputStyle} value={multiRatio} onChange={(e) => setMultiRatio(Number(e.target.value))} /></div>
                        <div><label style={{ fontSize: '12px' }}>是非題數</label><input type="number" min="0" className="input" style={inputStyle} value={tfRatio} onChange={(e) => setTfRatio(Number(e.target.value))} /></div>
                      </div>
                    )}
                  </div>
                )}

                {drawStrategy === 'MANUAL' && manualIds.length === 0 && (
                  <div style={{ padding: '16px', borderRadius: '10px', backgroundColor: '#FFFBEB', border: '1px solid #FDE68A', fontSize: '13px', color: '#92400E' }}>
                    尚未從「教師題庫管理中心」選題入卷。請先切換至上方「教師題庫管理中心」勾選題目後按「帶入組卷」，或改選自動配比抽題。
                  </div>
                )}
              </div>
            )}

            {/* Step 3: 選擇題目排序及配分設定 */}
            {wizardStep === 2 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }} data-testid="exam-wizard-step-2">
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '14px' }}>
                  <div>
                    <label style={{ fontSize: '13px', fontWeight: 700, display: 'block', marginBottom: '6px' }}>每題統一配分</label>
                    <input type="number" step="0.25" min="0.5" max="100" className="input" style={inputStyle} value={pointsPerQuestion} onChange={(e) => setPointsPerQuestion(Number(e.target.value))} />
                  </div>
                  <div>
                    <label style={{ fontSize: '13px', fontWeight: 700, display: 'block', marginBottom: '6px' }}>及格門檻分數（分）</label>
                    <input type="number" min="0" max={calculatedMaxScore || 100} className="input" style={inputStyle} value={passingScore} onChange={(e) => setPassingScore(Number(e.target.value))} />
                  </div>
                  <div>
                    <label style={{ fontSize: '13px', fontWeight: 700, display: 'block', marginBottom: '6px' }}>作答時限（分鐘）</label>
                    <input type="number" min="5" max="240" className="input" style={inputStyle} value={timeLimitMinutes} onChange={(e) => setTimeLimitMinutes(Number(e.target.value))} />
                  </div>
                </div>

                {manualIds.length > 0 && (
                  <div style={{ border: '1px solid var(--border-default)', borderRadius: '12px', padding: '14px', maxHeight: '260px', overflowY: 'auto' }}>
                    <div style={{ fontSize: '13px', fontWeight: 700, marginBottom: '8px' }}>
                      已選自訂題目順序調整（{manualIds.length} 題，每題 {pointsPerQuestion} 分）
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                      {manualIds.map((qid, idx) => (
                        <div key={qid} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 10px', borderRadius: '8px', backgroundColor: 'var(--surface-sunken)', fontSize: '12.5px' }}>
                          <span>第 {idx + 1} 題 · ID <code>{qid.slice(0, 12)}...</code></span>
                          <div style={{ display: 'flex', gap: '4px' }}>
                            <button type="button" className="btn btn-outline btn-xs" disabled={idx === 0} onClick={() => handleMoveManualId(idx, -1)} aria-label="上移"><ArrowUp size={12} /></button>
                            <button type="button" className="btn btn-outline btn-xs" disabled={idx === manualIds.length - 1} onClick={() => handleMoveManualId(idx, 1)} aria-label="下移"><ArrowDown size={12} /></button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Step 4: 試卷規則與考試設定 */}
            {wizardStep === 3 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }} data-testid="exam-wizard-step-3">
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '14px' }}>
                  <div>
                    <label style={{ fontSize: '13px', fontWeight: 700, display: 'block', marginBottom: '6px' }}>題目排列模式</label>
                    <select className="input" style={inputStyle} value={questionOrderMode} onChange={(e) => setQuestionOrderMode(e.target.value as any)}>
                      <option value="RANDOM">隨機洗牌題目順序</option>
                      <option value="OFFICIAL_ORDER">官方原始順序</option>
                      <option value="NUMBER_ASC">題號正序</option>
                      <option value="NUMBER_DESC">題號倒序</option>
                      <option value="CUSTOM">自訂保留順序</option>
                    </select>
                  </div>
                  <div>
                    <label style={{ fontSize: '13px', fontWeight: 700, display: 'block', marginBottom: '6px' }}>選項排列模式</label>
                    <select className="input" style={inputStyle} value={optionOrderMode} onChange={(e) => setOptionOrderMode(e.target.value as any)}>
                      <option value="RANDOM">選項獨立隨機重排（保留原 ID）</option>
                      <option value="ORIGINAL_ORDER">選項維持原始順序</option>
                    </select>
                  </div>
                  <div>
                    <label style={{ fontSize: '13px', fontWeight: 700, display: 'block', marginBottom: '6px' }}>開放作答時間（選填）</label>
                    <input type="datetime-local" className="input" style={inputStyle} value={availableFrom} onChange={(e) => setAvailableFrom(e.target.value)} />
                  </div>
                  <div>
                    <label style={{ fontSize: '13px', fontWeight: 700, display: 'block', marginBottom: '6px' }}>截止作答時間（選填）</label>
                    <input type="datetime-local" className="input" style={inputStyle} value={availableUntil} onChange={(e) => setAvailableUntil(e.target.value)} />
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '10px', padding: '14px', borderRadius: '10px', backgroundColor: 'var(--surface-sunken)', fontSize: '13px' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}><input type="checkbox" checked={randomizeDraw} onChange={(e) => setRandomizeDraw(e.target.checked)} /> 隨機抽題生成</label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}><input type="checkbox" checked={randomizeQuestions} onChange={(e) => setRandomizeQuestions(e.target.checked)} /> 隨機排列題序</label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}><input type="checkbox" checked={randomizeOptions} onChange={(e) => setRandomizeOptions(e.target.checked)} /> 隨機排列選項</label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}><input type="checkbox" checked={showCorrectAnswer} onChange={(e) => setShowCorrectAnswer(e.target.checked)} /> 交卷顯示標準答案</label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}><input type="checkbox" checked={showExplanation} onChange={(e) => setShowExplanation(e.target.checked)} /> 交卷顯示完整解析</label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}><input type="checkbox" checked={allowRetry} onChange={(e) => setAllowRetry(e.target.checked)} /> 允許學生重複作答</label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      data-testid="wizard-include-official-number"
                      checked={includeOfficialNumber}
                      onChange={(e) => setIncludeOfficialNumber(e.target.checked)}
                    />{' '}
                    Word／PDF 列印顯示官方題號（預設關閉）
                  </label>
                </div>
              </div>
            )}

            {/* Step 5: 試卷預覽與發布前確認 */}
            {wizardStep === 4 && (
              <div style={{ padding: '18px', borderRadius: '12px', backgroundColor: '#FFFFFF', border: '1px solid var(--border-default)' }} data-testid="exam-wizard-step-4">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                  <h3 style={{ margin: 0, fontSize: '17px', fontWeight: 800 }}>試卷發布前規格與封面預覽</h3>
                  <span className="badge badge-success" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                    <CheckCircle2 size={13} /> 檢核就緒
                  </span>
                </div>
                <div style={{ padding: '16px', borderRadius: '10px', backgroundColor: '#FAF8F2', border: '1px dashed #BDA77E', fontSize: '13.5px', lineHeight: 1.8 }}>
                  <div style={{ fontWeight: 800, fontSize: '16px', textAlign: 'center', marginBottom: '6px' }}>{title}</div>
                  <div style={{ textAlign: 'center', fontWeight: 700, marginBottom: '6px' }}>
                    班級：__________________　座號：________　姓名：__________________　得分：________
                  </div>
                  <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                    系統摘要（不列入列印正文）：來源 {CERT_SOURCE_OPTIONS.find((o) => o.value === certSource)?.label || certSource} ｜ 總題數 <strong>{effectiveTotalQuestions} 題</strong> ｜ 滿分 <strong>{calculatedMaxScore} 分</strong> ｜ 及格 <strong>{passingScore} 分</strong> ｜ 時限 <strong>{timeLimitMinutes} 分鐘</strong>
                  </div>
                  <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                    排版政策：中文標楷體（DFKai-SB）／英數 Times New Roman ｜ 選項橫向優先排列 ｜ 官方題號：{includeOfficialNumber ? '顯示' : '隱藏（預設）'}
                  </div>
                </div>
              </div>
            )}

            {/* Step 6: 儲存、發布與即時匯出 */}
            {wizardStep === 5 && (
              <div style={{ padding: '18px', borderRadius: '12px', backgroundColor: '#F2F7F4', border: '1px solid #B7D4C3', display: 'flex', flexDirection: 'column', gap: '14px' }} data-testid="exam-wizard-step-5">
                <div style={{ fontSize: '14px', fontWeight: 700, color: '#1F3D2E' }}>
                  最後確認後點擊下方按鈕將試卷正式寫入 PostgreSQL 並鎖定初始版本 v1：
                </div>
                <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', alignItems: 'center' }}>
                  <button
                    type="button"
                    data-testid="create-exam-paper-submit"
                    className="ctk-btn-rotate-border"
                    disabled={creating}
                    onClick={() => void handleCreatePaper()}
                  >
                    <FilePlus2 size={16} />
                    <span>{creating ? '寫入資料庫並生成 v1 中...' : '正式建立試卷並儲存 v1 版本'}</span>
                  </button>
                  {detail && (
                    <button type="button" className="btn btn-outline btn-sm" onClick={() => setSubView('dispatch')}>
                      <Send size={14} /> <span>立即前往發派給班級</span>
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Wizard Navigation Footer */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '10px', borderTop: '1px solid var(--border-subtle)', flexWrap: 'wrap', gap: '10px' }}>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                disabled={wizardStep === 0}
                onClick={() => goWizardStep(wizardStep - 1)}
              >
                <ChevronLeft size={14} /> <span>上一步</span>
              </button>
              <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                自動草稿已啟用 · 第 {wizardStep + 1} / {WIZARD_STEPS.length} 步
              </div>
              {wizardStep < WIZARD_STEPS.length - 1 ? (
                <button
                  type="button"
                  data-testid="exam-wizard-next-btn"
                  className="btn btn-primary btn-sm"
                  onClick={() => goWizardStep(wizardStep + 1)}
                >
                  <span>下一步</span> <ChevronRight size={14} />
                </button>
              ) : (
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => goWizardStep(0)}
                >
                  重新編修設定
                </button>
              )}
            </div>
          </div>

          {/* Right: Live Paper Specs Summary */}
          <aside style={{ padding: '16px', borderRadius: '14px', backgroundColor: '#FAF8F2', border: '1px solid #E2DDD0', display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div style={{ fontSize: '12px', fontWeight: 800, color: '#7C663D', letterSpacing: '0.06em' }}>LIVE SPEC // 即時組卷摘要</div>
            <div style={{ fontSize: '15px', fontWeight: 800, color: '#26343D' }}>{title || '（未命名試卷）'}</div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', fontSize: '12.5px' }}>
              <div style={{ padding: '8px 10px', borderRadius: '8px', backgroundColor: '#FFFFFF', border: '1px solid #E5DFD2' }}>
                <div style={{ fontSize: '11px', color: '#64748B' }}>總題數</div>
                <strong style={{ fontSize: '16px' }}>{effectiveTotalQuestions} 題</strong>
              </div>
              <div style={{ padding: '8px 10px', borderRadius: '8px', backgroundColor: '#FFFFFF', border: '1px solid #E5DFD2' }}>
                <div style={{ fontSize: '11px', color: '#64748B' }}>計算滿分</div>
                <strong style={{ fontSize: '16px' }}>{calculatedMaxScore} 分</strong>
              </div>
              <div style={{ padding: '8px 10px', borderRadius: '8px', backgroundColor: '#FFFFFF', border: '1px solid #E5DFD2' }}>
                <div style={{ fontSize: '11px', color: '#64748B' }}>及格門檻</div>
                <strong>{passingScore} 分</strong>
              </div>
              <div style={{ padding: '8px 10px', borderRadius: '8px', backgroundColor: '#FFFFFF', border: '1px solid #E5DFD2' }}>
                <div style={{ fontSize: '11px', color: '#64748B' }}>測驗時間</div>
                <strong>{timeLimitMinutes} 分鐘</strong>
              </div>
            </div>
            <div style={{ fontSize: '12px', color: '#475569', lineHeight: 1.55 }}>
              配比：項目01({sec01}) · 02({sec02}) · 03({sec03}) · 04({sec04})
            </div>
          </aside>
        </div>

        {message && (
          <div style={{ marginTop: '14px', padding: '12px 14px', borderRadius: '8px', backgroundColor: '#F2F7F4', border: '1px solid #C8D9D0', color: '#1E3A2F', fontSize: '13px' }}>
            {message}
          </div>
        )}
        {error && (
          <div role="alert" style={{ marginTop: '14px', padding: '12px 14px', borderRadius: '8px', backgroundColor: '#FEF2F2', border: '1px solid #FCA5A5', color: '#991B1B', fontSize: '13px' }}>
            {error}
          </div>
        )}
      </div>

      {/* Saved Papers & Export / Versioning / Class Dispatch / Analytics */}
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(260px, 320px) minmax(0, 1fr)', gap: '18px', alignItems: 'start' }} className="ctk-paper-grid">
        {/* Left: Saved Papers */}
        <div className="card" style={{ padding: '18px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
            <strong style={{ fontSize: '14px' }}>已儲存試卷 ({papers.length})</strong>
            <button type="button" className="btn btn-ghost btn-xs" onClick={() => void loadPapers()} disabled={loading}>
              <RefreshCw size={12} />
            </button>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '560px', overflowY: 'auto' }}>
            {papers.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setSelectedPaperId(p.id)}
                style={{
                  textAlign: 'left',
                  padding: '12px',
                  borderRadius: '10px',
                  border: selectedPaperId === p.id ? '2px solid var(--color-brand-deep-slate)' : '1px solid var(--border-subtle)',
                  backgroundColor: selectedPaperId === p.id ? 'var(--surface-sunken)' : 'var(--surface-base)',
                  cursor: 'pointer',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', marginBottom: '4px' }}>
                  <span style={{ fontSize: '13.5px', fontWeight: 700 }}>{p.title}</span>
                  {p.status === 'ARCHIVED' && <span className="badge badge-neutral" style={{ fontSize: '10px' }}>已封存</span>}
                </div>
                <div style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>
                  {p.totalQuestions} 題 · {p.timeLimitMinutes} 分 · {p.counts.versions} 版本 · {p.counts.attempts} 次作答
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Right: Active Paper Actions, Export Bar & Views */}
        {detail && (
          <div className="card" style={{ padding: '22px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '12px', marginBottom: '14px' }}>
              <div>
                <h3 style={{ fontSize: '19px', fontWeight: 800, margin: 0 }}>{detail.paper.title}</h3>
                <div style={{ fontSize: '12.5px', color: 'var(--text-muted)', marginTop: '4px' }}>
                  共 {detail.summary.totalItems} 題 · 總分 {detail.summary.maxTotalScore} 分 · 及格 {detail.paper.passingScore} 分 · {detail.paper.timeLimitMinutes} 分鐘
                </div>
              </div>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <button type="button" className="btn btn-outline btn-xs" onClick={() => void handleClonePaper(detail.paper.id)}>
                  <Copy size={13} /> <span>複製組卷</span>
                </button>
                {detail.paper.paperMode !== 'OFFICIAL_MOCK' && (
                  <button type="button" className="btn btn-outline btn-xs" onClick={() => void handleTogglePaperArchive()}>
                    <Archive size={13} /> <span>{detail.paper.status === 'ARCHIVED' ? '恢復啟用' : '封存試卷'}</span>
                  </button>
                )}
              </div>
            </div>

            {/* Real DOCX / PDF Export Toolbar */}
            <div
              style={{
                padding: '12px 14px',
                borderRadius: '10px',
                backgroundColor: '#FAF8F2',
                border: '1px solid #E2DDD0',
                marginBottom: '16px',
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '10px',
              }}
              data-testid="paper-export-toolbar"
            >
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <span style={{ fontSize: '12.5px', fontWeight: 700, color: '#26343D', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                  <Printer size={14} color="#7C663D" /> 正式試卷匯出（中文標楷體／英數 Times New Roman・受教師權限保護）：
                </span>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: '#475569', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    data-testid="toggle-include-official-number"
                    checked={includeOfficialNumber}
                    onChange={(e) => setIncludeOfficialNumber(e.target.checked)}
                  />
                  <span>顯示官方題庫題號（預設關閉）</span>
                </label>
              </div>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  data-testid="export-docx-student"
                  className="btn btn-outline btn-xs"
                  disabled={exportingKey !== null}
                  onClick={() => void runPaperExport('docx', 'student')}
                >
                  <FileText size={13} /> <span>Word 學生作答卷 (.docx)</span>
                </button>
                <button
                  type="button"
                  data-testid="export-pdf-student"
                  className="btn btn-outline btn-xs"
                  disabled={exportingKey !== null}
                  onClick={() => void runPaperExport('pdf', 'student')}
                >
                  <Download size={13} /> <span>PDF 學生作答卷 (.pdf)</span>
                </button>
                <button
                  type="button"
                  data-testid="export-docx-teacher"
                  className="ctk-btn-rotate-border"
                  style={{ padding: '5px 12px', fontSize: '12px', borderRadius: '8px' }}
                  disabled={exportingKey !== null}
                  onClick={() => void runPaperExport('docx', 'teacher')}
                >
                  <Download size={13} /> <span>Word 教師解答版 (.docx)</span>
                </button>
                <button
                  type="button"
                  data-testid="export-pdf-teacher"
                  className="btn btn-primary btn-xs"
                  disabled={exportingKey !== null}
                  onClick={() => void runPaperExport('pdf', 'teacher')}
                >
                  <Download size={13} /> <span>PDF 教師解答版 (.pdf)</span>
                </button>
              </div>
            </div>

            {exportLogs.length > 0 && (
              <div style={{ marginBottom: '12px', fontSize: '11.5px', color: '#475569' }}>
                最近匯出紀錄：{exportLogs.map((l) => `${l.fileName} (${l.at})`).join(' · ')}
              </div>
            )}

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
                <BarChart3 size={12} /> <span>成績分析與 Excel 匯出</span>
              </button>
              <button type="button" data-testid="paper-subtab-attachments" className={`btn btn-xs ${subView === 'attachments' ? 'btn-primary' : 'btn-outline'}`} onClick={() => setSubView('attachments')}>
                <Download size={12} /> <span>試卷附件拖放上傳</span>
              </button>
            </div>

            {subView === 'preview' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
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
                    <div key={it.itemId} style={{ padding: '12px 14px', borderRadius: '10px', border: '1px solid var(--border-subtle)', fontSize: '13.5px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px', gap: '6px' }}>
                        <strong>
                          第 {it.displayOrder} 題（{it.points} 分{includeOfficialNumber && it.officialNumber ? `・官方第 ${it.officialNumber} 題` : ''}）
                        </strong>
                        <span style={{ color: '#2E7D32', fontWeight: 700 }}>正解：{it.correctAnswer}</span>
                      </div>
                      <div style={{ marginBottom: '6px' }}>{it.questionText}</div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', fontSize: '12.5px', color: 'var(--text-secondary)' }}>
                        {it.options.map((o) => (
                          <span key={o.optionId} style={{ fontWeight: o.isCorrect ? 700 : 400, color: o.isCorrect ? '#2E7D32' : 'inherit' }}>
                            （{o.key}）{o.text}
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
                <form onSubmit={handleCreateVersion} style={{ padding: '14px', borderRadius: '10px', backgroundColor: 'var(--surface-sunken)', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px', alignItems: 'end' }}>
                  <div>
                    <label style={{ fontSize: '12px', fontWeight: 700, display: 'block', marginBottom: '4px' }}>版本類型</label>
                    <select className="input" style={inputStyle} value={versionType} onChange={(e) => setVersionType(e.target.value as any)}>
                      <option value="FIXED_ORDER">固定題序與固定選項版</option>
                      <option value="RANDOM_QUESTION_ORDER">隨機題序版本</option>
                      <option value="RANDOM_OPTION_ORDER">隨機選項順序版本</option>
                      <option value="CLASS_SCOPED">指定班級獨立排列版本</option>
                    </select>
                  </div>
                  <div>
                    <label style={{ fontSize: '12px', fontWeight: 700, display: 'block', marginBottom: '4px' }}>版本標籤名稱</label>
                    <input className="input" style={inputStyle} value={versionLabel} onChange={(e) => setVersionLabel(e.target.value)} required />
                  </div>
                  <div>
                    <label style={{ fontSize: '12px', fontWeight: 700, display: 'block', marginBottom: '4px' }}>適用特定班級（選填）</label>
                    <select className="input" style={inputStyle} value={versionClassId} onChange={(e) => setVersionClassId(e.target.value)}>
                      <option value="">不限班級（通用版本）</option>
                      {classrooms.map((c) => (
                        <option key={c.id} value={c.id}>{c.name} ({c.joinCode})</option>
                      ))}
                    </select>
                  </div>
                  <button type="submit" className="btn btn-primary btn-sm" style={{ minHeight: '44px' }}>
                    <Shuffle size={14} /> <span>建立新版本（保留舊版作答）</span>
                  </button>
                </form>

                {detail.versions.length >= 2 && (
                  <div style={{ padding: '10px 14px', borderRadius: '8px', backgroundColor: '#EDF3F7', fontSize: '12px', color: '#26343D' }}>
                    <strong>版本差異比較：</strong>
                    最新 <strong>v{detail.versions[0].versionNumber}</strong>（{detail.versions[0].versionType} / 種子 <code>{detail.versions[0].randomSeed.slice(0, 8)}</code>）相較於 <strong>v{detail.versions[1].versionNumber}</strong>（{detail.versions[1].versionType} / 種子 <code>{detail.versions[1].randomSeed.slice(0, 8)}</code>）採用獨立隨機種子重新排列。
                  </div>
                )}

                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {detail.versions.map((v) => (
                    <div key={v.id} style={{ padding: '12px 14px', borderRadius: '10px', border: '1px solid var(--border-subtle)', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px', fontSize: '12.5px' }}>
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
              <form onSubmit={handleDispatch} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <div>
                  <label style={{ fontSize: '13px', fontWeight: 700, display: 'block', marginBottom: '6px' }}>選擇目標班級（可複選）：</label>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                    {classrooms.length === 0 ? (
                      <span style={{ fontSize: '12.5px', color: 'var(--text-muted)' }}>目前尚無班級，請先至「教學班級與學生名冊」建立班級。</span>
                    ) : classrooms.map((cls) => {
                      const checked = dispatchClassIds.includes(cls.id);
                      return (
                        <label key={cls.id} style={{ padding: '8px 12px', borderRadius: '8px', border: checked ? '2px solid var(--color-brand-deep-slate)' : '1px solid var(--border-subtle)', fontSize: '12.5px', cursor: 'pointer' }}>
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

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px' }}>
                  <div>
                    <label style={{ fontSize: '12.5px', fontWeight: 700, display: 'block', marginBottom: '4px' }}>指定發派試卷版本</label>
                    <select className="input" style={inputStyle} value={dispatchVersionId} onChange={(e) => setDispatchVersionId(e.target.value)}>
                      {detail.versions.map((v) => (
                        <option key={v.id} value={v.id}>v{v.versionNumber} - {v.versionLabel} ({v.versionType})</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label style={{ fontSize: '12.5px', fontWeight: 700, display: 'block', marginBottom: '4px' }}>作業／測驗通知名稱</label>
                    <input className="input" style={inputStyle} placeholder={`${detail.paper.title} 班級測驗`} value={dispatchTitle} onChange={(e) => setDispatchTitle(e.target.value)} />
                  </div>
                  <div>
                    <label style={{ fontSize: '12.5px', fontWeight: 700, display: 'block', marginBottom: '4px' }}>測驗截止日期</label>
                    <input type="datetime-local" className="input" style={inputStyle} value={dispatchDeadline} onChange={(e) => setDispatchDeadline(e.target.value)} required />
                  </div>
                </div>

                <div>
                  <button type="submit" className="ctk-btn-rotate-border" disabled={classrooms.length === 0}>
                    <Send size={14} /> <span>確認派發給選定班級</span>
                  </button>
                </div>
              </form>
            )}

            {subView === 'analytics' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                  <button type="button" className="btn btn-outline btn-xs" onClick={() => void runAnalyticsExport('xlsx')}>
                    <FileSpreadsheet size={13} /> <span>匯出成績 Excel (.xlsx)</span>
                  </button>
                  <button type="button" className="btn btn-outline btn-xs" onClick={() => void runAnalyticsExport('csv')}>
                    <Download size={13} /> <span>匯出 CSV</span>
                  </button>
                  <button type="button" className="btn btn-outline btn-xs" onClick={() => void runAnalyticsExport('pdf')}>
                    <Download size={13} /> <span>匯出 PDF 成績報表</span>
                  </button>
                </div>

                {!analytics || analytics.submittedCount === 0 ? (
                  <div style={{ padding: '24px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '13.5px', borderRadius: '10px', backgroundColor: 'var(--surface-sunken)' }}>
                    此試卷目前尚無學生正式交卷作答紀錄（真實資料庫查詢為 0 筆，不顯示模擬分數）。
                  </div>
                ) : (
                  <>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '10px' }}>
                      <div style={{ padding: '12px', borderRadius: '8px', backgroundColor: 'var(--surface-sunken)' }}>
                        <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>已繳卷人次</div>
                        <div style={{ fontSize: '18px', fontWeight: 700 }}>{analytics.submittedCount}</div>
                      </div>
                      <div style={{ padding: '12px', borderRadius: '8px', backgroundColor: 'var(--surface-sunken)' }}>
                        <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>全班平均分數</div>
                        <div style={{ fontSize: '18px', fontWeight: 700 }}>{analytics.averageScore}</div>
                      </div>
                      <div style={{ padding: '12px', borderRadius: '8px', backgroundColor: 'var(--surface-sunken)' }}>
                        <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>及格率</div>
                        <div style={{ fontSize: '18px', fontWeight: 700, color: '#2E7D32' }}>{analytics.passRatePct}%</div>
                      </div>
                      <div style={{ padding: '12px', borderRadius: '8px', backgroundColor: 'var(--surface-sunken)' }}>
                        <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>最高 / 最低分</div>
                        <div style={{ fontSize: '16px', fontWeight: 700 }}>{analytics.highestScore} / {analytics.lowestScore}</div>
                      </div>
                    </div>

                    <div style={{ overflowX: 'auto' }}>
                      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px' }}>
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

            {subView === 'attachments' && (
              <FileDropUpload
                paperId={detail.paper.id}
                title={`「${detail.paper.title}」教師私人補充講義／試卷附件上傳`}
              />
            )}
          </div>
        )}
      </div>

      <style>{`
        @media (max-width: 960px) {
          .ctk-builder-split {
            grid-template-columns: 1fr !important;
          }
          .ctk-paper-grid {
            grid-template-columns: 1fr !important;
          }
        }
      `}</style>
    </div>
  );
};
