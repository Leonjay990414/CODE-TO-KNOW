import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  TrendingUp,
  Clock,
  BookOpen,
  Award,
  CheckCircle2,
  Sparkles,
  BookmarkCheck,
  Calendar,
  AlertCircle,
  RefreshCw,
  X,
  CheckCircle,
  Loader2,
} from 'lucide-react';
import { Navbar } from '../../components/Navbar';
import { Footer } from '../../components/Footer';
import { StatCard, GlassSurface, GlassCard, GlassPanel, GlassButton } from '../../components/common';
import {
  BarChartGrow,
  CircularProgressRing,
  DirectionalTabs,
  DonutChartSegments,
  LineChartDraw,
  PickerWheel,
  SegmentedControl,
} from '../../components/motion';
import { getMockExamHistory } from '../../utils/mockExamStorage';
import { useAuth } from '../../context/AuthContext';
import { useNavigation } from '../../context/NavigationContext';
import {
  studentApi,
  wrongQuestionApi,
  StudentProgressAnalyticsResponse,
  WrongQuestionRecordItem,
  isDemoMode,
  WeaknessAnalysisResponseDto,
  ExamHistoryResponseDto,
  ExamGrowthAnalyticsDto,
  ExamAttemptStatus,
} from '../../services/api';
import {
  WeaknessRadarChart,
  WeaknessSubjectCard,
  AdaptiveActionCard,
  WeaknessSummaryBanner,
  evaluateRecalculateError,
} from '../../components/weakness';
import {
  ExamGrowthChart,
  ExamHistoryList,
} from '../../components/exam-history';
import {
  getWrongQuestionsStats,
  getWrongQuestionsList,
  WrongQuestionItem as LocalWrongQuestionItem,
} from '../../utils/wrongQuestionsStorage';
import { usePrefersReducedMotion } from '../../utils/motion';

interface LearningProgressPageProps {
  onOpenTeacherApply?: () => void;
}

export const LearningProgressPage: React.FC<LearningProgressPageProps> = ({ onOpenTeacherApply }) => {
  const { user, openAuth } = useAuth();
  const prefersReducedMotion = usePrefersReducedMotion();
  const { goToHome, goToStudentDashboard, goToCertifications, goToTheoryPractice, goToMockExam } = useNavigation();

  const userId = user?.id || 'guest-anonymous';
  const isGuestOrDemo = !user || user.id === 'demo-student' || isDemoMode;

  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [analytics, setAnalytics] = useState<StudentProgressAnalyticsResponse | null>(null);
  const [weaknessData, setWeaknessData] = useState<WeaknessAnalysisResponseDto | null>(null);
  const [selectedSubjectId, setSelectedSubjectId] = useState<string | null>(null);
  const [recalculating, setRecalculating] = useState<boolean>(false);
  const [cooldownSeconds, setCooldownSeconds] = useState<number>(0);
  const [trendRange, setTrendRange] = useState<'7d' | '30d' | 'all'>('30d');
  const [activeProgressTab, setActiveProgressTab] = useState<'overview' | 'weakness' | 'exams-wrong'>('overview');

  // Wrong questions state
  const [backendWrongItems, setBackendWrongItems] = useState<WrongQuestionRecordItem[]>([]);
  const [localWrongStats, setLocalWrongStats] = useState(() => getWrongQuestionsStats(userId));
  const [localUnresolved, setLocalUnresolved] = useState<LocalWrongQuestionItem[]>(() =>
    getWrongQuestionsList(userId, true)
  );

  // Cooldown countdown timer effect
  useEffect(() => {
    if (cooldownSeconds <= 0) return;
    const timer = setInterval(() => {
      setCooldownSeconds((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldownSeconds]);

  // INT-008 Exam History & Growth Analytics State
  const [examHistory, setExamHistory] = useState<ExamHistoryResponseDto | null>(null);
  const [examGrowth, setExamGrowth] = useState<ExamGrowthAnalyticsDto | null>(null);
  const [examHistoryLoading, setExamHistoryLoading] = useState<boolean>(true);
  const [examGrowthLoading, setExamGrowthLoading] = useState<boolean>(true);
  const [examHistoryError, setExamHistoryError] = useState<string | null>(null);
  const [examGrowthError, setExamGrowthError] = useState<string | null>(null);
  const [examHistoryPage, setExamHistoryPage] = useState<number>(1);
  const [examHistoryStatus, setExamHistoryStatus] = useState<ExamAttemptStatus | 'ALL'>('SUBMITTED');

  // Fetch Exam History
  const fetchExamHistory = useCallback(async (page: number, status: ExamAttemptStatus | 'ALL') => {
    setExamHistoryLoading(true);
    setExamHistoryError(null);
    try {
      const res = await studentApi.getExamHistory({ page, pageSize: 5, status });
      if (res.success && res.data) {
        setExamHistory(res.data);
      } else {
        setExamHistoryError(res.error?.message || '無法取得模考歷程紀錄');
      }
    } catch (err: any) {
      setExamHistoryError(err?.message || '取得模考歷程發生異常');
    } finally {
      setExamHistoryLoading(false);
    }
  }, []);

  // Fetch Exam Growth Analytics
  const fetchExamGrowth = useCallback(async () => {
    setExamGrowthLoading(true);
    setExamGrowthError(null);
    try {
      const res = await studentApi.getExamGrowthAnalytics({ limit: 10 });
      if (res.success && res.data) {
        setExamGrowth(res.data);
      } else {
        setExamGrowthError(res.error?.message || '無法取得模考成長分析數據');
      }
    } catch (err: any) {
      setExamGrowthError(err?.message || '取得成長分析發生異常');
    } finally {
      setExamGrowthLoading(false);
    }
  }, []);

  // Initial load and filter change effects
  useEffect(() => {
    fetchExamHistory(examHistoryPage, examHistoryStatus);
  }, [fetchExamHistory, examHistoryPage, examHistoryStatus]);

  useEffect(() => {
    fetchExamGrowth();
  }, [fetchExamGrowth]);

  // Review modal state for in-place quick practice
  const [activeReviewItem, setActiveReviewItem] = useState<WrongQuestionRecordItem | null>(null);
  const [reviewAnswer, setReviewAnswer] = useState<string>('');
  const [reviewSubmitting, setReviewSubmitting] = useState<boolean>(false);
  const [reviewResult, setReviewResult] = useState<{
    isCorrect: boolean;
    explanation: string;
    masteryStatus: string;
    consecutiveCorrectCount: number;
  } | null>(null);

  const fetchProgressData = useCallback(async () => {
    setLoading(true);
    setError(null);

    // If guest or demo mode, provide standard sample baseline
    if (isGuestOrDemo) {
      setLocalWrongStats(getWrongQuestionsStats(userId));
      setLocalUnresolved(getWrongQuestionsList(userId, true));
      // Load Demo Weakness Data
      try {
        const demoWeakness = await studentApi.getWeaknessAnalysis();
        if (demoWeakness.success && demoWeakness.data) {
          setWeaknessData(demoWeakness.data);
        }
      } catch {
        // ignore demo weakness failure
      }
      setLoading(false);
      return;
    }

    try {
      const [analyticsRes, wrongRes, weaknessRes] = await Promise.all([
        studentApi.getProgressAnalytics(),
        wrongQuestionApi.getWrongQuestions({ status: 'UNRESOLVED', limit: 5 }),
        studentApi.getWeaknessAnalysis(),
      ]);

      if (analyticsRes.success && analyticsRes.data) {
        setAnalytics(analyticsRes.data);
      } else {
        throw new Error(analyticsRes.error?.message || '無法載入學習數據');
      }

      if (wrongRes.success && wrongRes.data) {
        setBackendWrongItems(wrongRes.data.items);
      }

      if (weaknessRes.success && weaknessRes.data) {
        setWeaknessData(weaknessRes.data);
      }
    } catch (err: any) {
      console.error('載入學習歷程數據失敗：', err);
      setError(err?.message || '伺服器連線異常，請稍後再試');
    } finally {
      setLoading(false);
    }
  }, [isGuestOrDemo, userId]);

  // Handler for manual weakness diagnosis recalculation with 10s cooldown guard and debounce (ISS-007C-03)
  const handleRecalculateWeakness = async () => {
    if (recalculating || cooldownSeconds > 0) return;
    setRecalculating(true);

    try {
      const res = await studentApi.recalculateWeaknessAnalysis();
      if (res.success && res.data) {
        if ('summary' in res.data) {
          setWeaknessData(res.data as WeaknessAnalysisResponseDto);
        }
        setCooldownSeconds(10);
        setError(null);
      } else {
        const evaluation = evaluateRecalculateError(res.error);
        setCooldownSeconds(evaluation.cooldownSeconds);
        setError(evaluation.errorMessage);
      }
    } catch (err: any) {
      console.error('重新診斷失敗：', err);
      const evaluation = evaluateRecalculateError(err);
      setCooldownSeconds(evaluation.cooldownSeconds);
      setError(evaluation.errorMessage);
    } finally {
      setRecalculating(false);
    }
  };

  useEffect(() => {
    void fetchProgressData();
  }, [fetchProgressData]);

  // Handle wrong question quick review submission
  const handleReviewSubmit = async () => {
    if (!activeReviewItem || !reviewAnswer) return;
    setReviewSubmitting(true);

    try {
      const res = await wrongQuestionApi.practiceReview(activeReviewItem.id, reviewAnswer);
      if (res.success && res.data) {
        setReviewResult({
          isCorrect: res.data.isCorrect,
          explanation: res.data.explanation,
          masteryStatus: res.data.masteryStatus,
          consecutiveCorrectCount: res.data.consecutiveCorrectCount,
        });

        // If mastered, remove from unresolved list
        if (res.data.isResolved) {
          setBackendWrongItems((prev) => prev.filter((it) => it.id !== activeReviewItem.id));
        }
      }
    } catch (err: any) {
      alert(err?.message || '作答失敗，請重試');
    } finally {
      setReviewSubmitting(false);
    }
  };

  const closeReviewModal = () => {
    setActiveReviewItem(null);
    setReviewAnswer('');
    setReviewResult(null);
    void fetchProgressData();
  };

  // Aggregated display numbers
  const totalStudyHours = analytics
    ? analytics.overview.totalStudyHours
    : isGuestOrDemo
      ? 0
      : 0;

  const weeklyStudyHours = analytics
    ? analytics.overview.weeklyStudyHours
    : isGuestOrDemo
      ? 0
      : 0;

  const totalAttempted = analytics
    ? analytics.overview.totalAttempted
    : 0;

  const totalOfficialQuestions = analytics
    ? analytics.overview.totalOfficialQuestions
    : 605;

  const completionRate = analytics
    ? analytics.overview.completionRate
    : 0;

  const highestExamScore = analytics?.overview.highestExamScore ?? null;
  const practicalTasksVA = analytics?.overview.practicalTasksCompletedVA ?? 0;

  const wrongCountUnresolved = analytics
    ? analytics.wrongStats.unresolved
    : localWrongStats.unresolvedCount;

  const wrongCountTotal = analytics
    ? analytics.wrongStats.total
    : localWrongStats.totalRecorded;

  const wrongCountMastered = analytics
    ? analytics.wrongStats.mastered
    : localWrongStats.resolvedCount;

  // Real derived exam score trend filtered by SegmentedControl window (no fabricated data)
  const localExamHistory = useMemo(() => getMockExamHistory(userId), [userId]);

  const examTrendPoints = useMemo(() => {
    const nowMs = Date.now();
    const cutoffMs =
      trendRange === '7d'
        ? nowMs - 7 * 86400000
        : trendRange === '30d'
          ? nowMs - 30 * 86400000
          : 0;

    if (examGrowth?.timeline && examGrowth.timeline.length > 0) {
      return examGrowth.timeline
        .filter((pt) => {
          if (!cutoffMs) return true;
          const t = pt.submittedAt ? new Date(pt.submittedAt).getTime() : 0;
          return Number.isFinite(t) && t >= cutoffMs;
        })
        .map((pt) => {
          const d = pt.submittedAt ? new Date(pt.submittedAt) : null;
          const label =
            d && !Number.isNaN(d.getTime())
              ? `${d.getMonth() + 1}/${d.getDate()}`
              : `#${pt.attemptOrder}`;
          return {
            label,
            value: Number((pt.totalScore ?? 0).toFixed(1)),
          };
        });
    }

    if (localExamHistory.length > 0) {
      return [...localExamHistory]
        .reverse()
        .filter((item) => {
          if (!cutoffMs) return true;
          const rawDate = item.submittedAt || item.startedAt;
          const t = rawDate ? new Date(rawDate).getTime() : 0;
          return Number.isFinite(t) && t >= cutoffMs;
        })
        .map((item, idx) => {
          const rawDate = item.submittedAt || item.startedAt;
          const d = rawDate ? new Date(rawDate) : null;
          const label =
            d && !Number.isNaN(d.getTime())
              ? `${d.getMonth() + 1}/${d.getDate()}`
              : `#${idx + 1}`;
          return {
            label,
            value: Number((item.score ?? 0).toFixed(1)),
          };
        });
    }

    return [];
  }, [examGrowth, localExamHistory, trendRange]);

  // Real derived donut chart segments (錯題／科目分佈)
  const distributionDonut = useMemo(() => {
    if (analytics?.subjects && analytics.subjects.some((s) => s.completedQuestions > 0)) {
      const palette = ['#526B7B', '#7C663D', '#5A7D6C', '#8FA9B8'];
      return {
        title: '四大工作項目已練習分佈',
        totalLabel: '已練題數',
        segments: analytics.subjects.map((sub, idx) => ({
          label: sub.title,
          value: sub.completedQuestions,
          color: palette[idx % palette.length],
        })),
      };
    }

    return {
      title: '錯題掌握狀態分佈',
      totalLabel: '累計錯題',
      segments: [
        { label: '待攻克錯題', value: wrongCountUnresolved, color: '#C62828' },
        { label: '已攻克掌握', value: wrongCountMastered, color: '#5A7D6C' },
      ],
    };
  }, [analytics, wrongCountUnresolved, wrongCountMastered]);

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', backgroundColor: 'var(--surface-base)' }}>
      <Navbar onOpenAuth={openAuth} onOpenTeacherApply={onOpenTeacherApply} />

      <main style={{ flex: 1, paddingBottom: 'var(--space-16)' }}>
        {/* Header Breadcrumbs */}
        <section style={{ backgroundColor: 'var(--surface-base)', borderBottom: '1px solid var(--border-subtle)', padding: 'var(--space-8) 0' }}>
          <div className="container-workspace">
            <nav className="breadcrumb-nav" aria-label="導覽路徑" style={{ marginBottom: '12px' }}>
              <a href="#hero" onClick={(e) => { e.preventDefault(); goToHome(); }}>首頁</a>
              <span>/</span>
              <a href="#student" onClick={(e) => { e.preventDefault(); goToStudentDashboard(); }}>學生中心</a>
              <span>/</span>
              <a href="#certifications" onClick={(e) => { e.preventDefault(); goToCertifications(); }}>證照中心</a>
              <span>/</span>
              <span style={{ color: 'var(--text-primary)', fontWeight: 600 }}>個人學習歷程與數據儀表板</span>
            </nav>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                  <span className="badge badge-gold">官方 17300 網頁設計丙級</span>
                  <span className="badge badge-neutral">艾賓浩斯遺忘曲線 · 伺服器動態核算</span>
                </div>
                <h1 className="text-h2" style={{ fontSize: '28px' }}>
                  個人學習歷程與真實數據中心
                </h1>
              </div>

              <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                <GlassButton
                  tone="ivory"
                  className="btn btn-outline btn-sm"
                  onClick={fetchProgressData}
                  disabled={loading}
                >
                  <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
                  <span>整理數據</span>
                </GlassButton>
                <GlassButton
                  tone="ivory"
                  className="btn btn-outline btn-sm"
                  onClick={goToStudentDashboard}
                >
                  返回學生中心
                </GlassButton>
                <GlassButton
                  tone="slate"
                  className="btn btn-primary btn-sm"
                  onClick={() => goToMockExam('web-design-c')}
                >
                  前往模考驗收
                </GlassButton>
              </div>
            </div>
          </div>
        </section>

        {/* Demo Mode Notice Banner (Only shown in demo mode or when unauthenticated) */}
        {isGuestOrDemo && (
          <div className="container-workspace" style={{ marginTop: '20px' }}>
            <div className="demo-banner">
              <Sparkles size={16} />
              <span>
                <strong>示範訪客模式：</strong>目前您尚未登入或處於示範環境。請登入您的正式學員帳號，系統將即時同步您在 PostgreSQL 雲端資料庫的真實研讀時長、四大工作項目刷題紀錄與個人錯題本。
              </span>
            </div>
          </div>
        )}

        {/* Error Alert with Retry */}
        {error && (
          <div className="container-workspace" style={{ marginTop: '20px' }}>
            <div
              style={{
                backgroundColor: 'rgba(198, 40, 40, 0.08)',
                border: '1px solid rgba(198, 40, 40, 0.3)',
                padding: '16px 20px',
                borderRadius: '8px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                color: '#C62828',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <AlertCircle size={20} />
                <span>{error}</span>
              </div>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={fetchProgressData}
                style={{ borderColor: '#C62828', color: '#C62828' }}
              >
                重試
              </button>
            </div>
          </div>
        )}

        {/* Loading Skeleton */}
        {loading && (
          <div className="container-workspace" style={{ marginTop: '30px', textAlign: 'center', padding: '60px 0' }}>
            <Loader2 size={36} className="animate-spin" style={{ margin: '0 auto 16px', color: 'var(--color-brand-deep-slate)' }} />
            <p style={{ color: 'var(--text-secondary)' }}>正在自資料庫同步最新學習數據與考題分析...</p>
          </div>
        )}

        {!loading && !error && (
          <>
            {/* Overview Stat Cards */}
            <div className="container-workspace" style={{ marginTop: '24px' }}>
              <div className="stats-row">
                <StatCard
                  className="ctk-glass-card"
                  label="累計研讀時數"
                  value={totalStudyHours.toFixed(1)}
                  unit="小時"
                  icon={Clock}
                  iconColor="var(--color-brand-deep-slate)"
                  trendText={`近 7 天累計 ${weeklyStudyHours.toFixed(1)} 小時`}
                  trendType="positive"
                />

                <StatCard
                  className="ctk-glass-card"
                  label="官方學科完成率"
                  value={`${completionRate}%`}
                  unit={`/ ${totalOfficialQuestions} 題`}
                  icon={BookOpen}
                  iconColor="var(--color-brand-gold)"
                  subText={`已練習 ${totalAttempted} 題 (${totalOfficialQuestions - totalAttempted} 題待練習)`}
                />

                <StatCard
                  className="ctk-glass-card"
                  label="模擬考最高成績"
                  value={highestExamScore !== null ? String(highestExamScore) : '--'}
                  unit={highestExamScore !== null ? '分' : '無紀錄'}
                  icon={Award}
                  iconColor={highestExamScore !== null && highestExamScore >= 60 ? '#2E7D32' : 'var(--color-brand-deep-slate)'}
                  trendText={
                    highestExamScore !== null
                      ? highestExamScore >= 60
                        ? '達及格標準 60 分（安全達標）'
                        : '尚未達 60 分及格標準，請持續衝刺'
                      : '尚未參加模擬考'
                  }
                  trendType={highestExamScore !== null && highestExamScore >= 60 ? 'positive' : 'neutral'}
                />

                <StatCard
                  className="ctk-glass-card"
                  label="術科題組完成度"
                  value={String(practicalTasksVA)}
                  unit="/ 5 題組"
                  icon={CheckCircle2}
                  iconColor="var(--color-brand-gold)"
                  subText="涵蓋官方題組一至題組五實作驗證"
                />
              </div>

              {/* Phase 3 Spatial Controls: DirectionalTabs + SegmentedControl */}
              <GlassPanel
                style={{
                  marginTop: '24px',
                  marginBottom: '22px',
                  padding: '10px 14px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '12px',
                }}
              >
                <DirectionalTabs
                  ariaLabel="學習歷程分頁切換"
                  activeId={activeProgressTab}
                  onChange={setActiveProgressTab}
                  items={[
                    { id: 'overview', label: '總覽與圖表趨勢' },
                    { id: 'weakness', label: '弱點診斷與雷達' },
                    {
                      id: 'exams-wrong',
                      label: '模考與錯題本',
                      badge: wrongCountUnresolved > 0 ? String(wrongCountUnresolved) : undefined,
                    },
                  ]}
                />

                <SegmentedControl
                  ariaLabel="趨勢時間區間切換"
                  value={trendRange}
                  onChange={setTrendRange}
                  options={[
                    { value: '7d', label: '7 日趨勢' },
                    { value: '30d', label: '30 日趨勢' },
                    { value: 'all', label: '全期總覽' },
                  ]}
                />
              </GlassPanel>

              {/* Overview Spatial Charts Row (DonutChartSegments + LineChartDraw) */}
              {activeProgressTab === 'overview' && (
                <section
                  aria-label="學習趨勢與科目分佈圖表"
                  className="ctk-grid-2-responsive"
                  style={{ gap: '20px', marginBottom: '28px', alignItems: 'stretch' }}
                >
                  <GlassCard interactive={false} style={{ padding: '10px' }}>
                    <div className="card" style={{ padding: '20px', backgroundColor: '#FFFFFF', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '12px', height: '100%' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                        <h3 style={{ fontSize: '15px', fontWeight: 700, margin: 0, color: 'var(--text-primary)' }}>
                          模擬考成績變化趨勢 ({trendRange === '7d' ? '近 7 日' : trendRange === '30d' ? '近 30 日' : '全部紀錄'})
                        </h3>
                        <span className="badge badge-neutral" style={{ fontSize: '11px' }}>
                          {examTrendPoints.length > 0 ? `共 ${examTrendPoints.length} 筆測驗` : '尚無測驗數據'}
                        </span>
                      </div>
                      <LineChartDraw
                        points={examTrendPoints}
                        height={180}
                        strokeColor="#526B7B"
                        title="模考得分軌跡"
                      />
                    </div>
                  </GlassCard>

                  <GlassCard interactive={false} style={{ padding: '10px' }}>
                    <div className="card" style={{ padding: '20px', backgroundColor: '#FFFFFF', display: 'flex', flexDirection: 'column', justifyContent: 'center', height: '100%' }}>
                      <DonutChartSegments
                        title={distributionDonut.title}
                        totalLabel={distributionDonut.totalLabel}
                        segments={distributionDonut.segments}
                      />
                    </div>
                  </GlassCard>
                </section>
              )}

              {/* INT-007 Weakness Diagnostic Analytics & Adaptive Recommendation Closed-Loop */}
              {(activeProgressTab === 'overview' || activeProgressTab === 'weakness') && weaknessData && (
                <section style={{ marginTop: '28px', marginBottom: '32px' }} aria-label="學生弱點診斷與智慧推薦專區">
                  {/* Summary Banner with Recalculate Cooldown */}
                  <WeaknessSummaryBanner
                    summary={weaknessData.summary}
                    isFresh={weaknessData.subjects[0]?.isFresh ?? true}
                    isDegraded={weaknessData.subjects[0]?.isDegraded ?? false}
                    recalculating={recalculating}
                    cooldownSeconds={cooldownSeconds}
                    onRecalculate={handleRecalculateWeakness}
                  />

                  {/* Dual Column: Native SVG 4-Axis Radar Chart + Primary Focus Adaptive Card */}
                  <div className="weakness-dual-grid" style={{ marginBottom: '24px' }}>
                    {/* Left: Native SVG Radar Chart Card */}
                    <GlassCard
                      interactive={false}
                      style={{
                        padding: '10px',
                      }}
                    >
                      <div
                        className="card"
                        style={{
                          padding: '22px',
                          backgroundColor: '#FFFFFF',
                          borderRadius: 'var(--radius-sm)',
                          border: '1px solid var(--border-default)',
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                      <div
                        style={{
                          width: '100%',
                          marginBottom: '12px',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          flexWrap: 'wrap',
                          gap: '8px',
                        }}
                      >
                        <h4 style={{ fontSize: '15px', fontWeight: 700, margin: 0, color: 'var(--text-primary)' }}>
                          官方考科掌握度四軸雷達圖
                        </h4>
                        <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                          點選各軸點切換焦點
                        </span>
                      </div>
                      <WeaknessRadarChart
                        subjects={weaknessData.subjects}
                        selectedSubjectId={selectedSubjectId}
                        onSelectSubject={(id) => setSelectedSubjectId((prev) => (prev === id ? null : id))}
                      />
                      </div>
                    </GlassCard>

                    {/* Right: Adaptive Personalized Recommendation Closed-Loop Card */}
                    <AdaptiveActionCard
                      primaryFocus={
                        selectedSubjectId
                          ? (() => {
                              const s = weaknessData.subjects.find((sub) => sub.subjectId === selectedSubjectId);
                              if (!s) return weaknessData.summary.primaryFocusSubject;
                              return {
                                id: s.subjectId,
                                code: s.subjectCode,
                                name: s.subjectName,
                                status: s.status,
                                weaknessIndex: s.weaknessIndex,
                                suggestedAction: s.suggestedAction,
                              };
                            })()
                          : weaknessData.summary.primaryFocusSubject
                      }
                      onActionClick={() => goToTheoryPractice('web-design-c')}
                    />
                  </div>

                  {/* Quad Grid: 4 Official Work Item Subject Diagnosis Cards (Two-Stage Sorted) */}
                  <div>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        marginBottom: '14px',
                        flexWrap: 'wrap',
                        gap: '8px',
                      }}
                    >
                      <h4 style={{ fontSize: '15px', fontWeight: 700, margin: 0, color: 'var(--text-primary)' }}>
                        四大考科弱點指標明細 (兩階段排序)
                      </h4>
                      <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                        依重大弱點與弱點指數優先排列 · 點擊卡片與雷達圖聯動
                      </span>
                    </div>

                    <div className="weakness-subjects-grid">
                      {weaknessData.subjects.map((sub, idx) => (
                        <WeaknessSubjectCard
                          key={sub.subjectId}
                          subject={sub}
                          isSelected={selectedSubjectId === sub.subjectId}
                          revealDelayMs={idx * 70}
                          onSelect={() => setSelectedSubjectId((prev) => (prev === sub.subjectId ? null : sub.subjectId))}
                          onPractice={() => goToTheoryPractice('web-design-c')}
                        />
                      ))}
                    </div>
                  </div>
                </section>
              )}

              {/* INT-008 Exam Growth Analytics & Exam History Sections */}
              {(activeProgressTab === 'overview' || activeProgressTab === 'exams-wrong') && (
              <section aria-label="模考學習成長與歷程分析" style={{ marginBottom: '40px' }}>
                <ExamGrowthChart
                  data={examGrowth}
                  loading={examGrowthLoading}
                  error={examGrowthError}
                  onRetry={fetchExamGrowth}
                  onTakeMockExam={() => goToMockExam('web-design-c')}
                />

                <ExamHistoryList
                  data={examHistory}
                  loading={examHistoryLoading}
                  error={examHistoryError}
                  currentPage={examHistoryPage}
                  selectedStatus={examHistoryStatus}
                  onStatusChange={(newStatus) => {
                    setExamHistoryStatus(newStatus as ExamAttemptStatus | 'ALL');
                    setExamHistoryPage(1);
                  }}
                  onPageChange={(newPage) => setExamHistoryPage(newPage)}
                  onRetry={() => fetchExamHistory(examHistoryPage, examHistoryStatus)}
                  onTakeExam={() => goToMockExam('web-design-c')}
                />
              </section>
              )}

              {/* Chapter Mastery Breakdown & Review Recommendations */}
              {(activeProgressTab === 'overview' || activeProgressTab === 'exams-wrong') && (
              <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.2fr) minmax(0, 0.8fr)', gap: '24px', alignItems: 'stretch' }} className="progress-dual-grid">
                {/* Left: Chapter Mastery Progress Bars */}
                <GlassSurface variant="surface" padding="10px">
                <div className="card" style={{ padding: '24px', backgroundColor: '#FFFFFF' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                    <h3 style={{ fontSize: '16px', fontWeight: 700, margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <TrendingUp size={18} color="var(--color-brand-deep-slate)" />
                      <span>官方四大工作項目掌握度分析 (真實數據)</span>
                    </h3>
                    <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                      共 605 題官方全量考題
                    </span>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '22px' }}>
                    {analytics?.subjects.map((sub) => {
                      const pct = Math.min(100, Math.max(0, sub.masteryRate));
                      let barColor = 'var(--color-brand-deep-slate)';
                      let statusText = '未開始';

                      if (sub.status === 'MASTERED' || pct >= 80) {
                        barColor = '#2E7D32';
                        statusText = '熟練掌握';
                      } else if (sub.status === 'IN_PROGRESS' && pct >= 50) {
                        barColor = 'var(--color-brand-gold)';
                        statusText = '良好進展';
                      } else if (sub.status === 'IN_PROGRESS') {
                        barColor = '#E65100';
                        statusText = '需加強練習';
                      }

                      return (
                        <div key={sub.id}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', marginBottom: '6px' }}>
                            <span style={{ fontWeight: 600 }}>
                              {sub.title} ({sub.completedQuestions}/{sub.totalQuestions} 題)
                            </span>
                            <span style={{ fontWeight: 700, color: barColor }}>
                              {pct.toFixed(1)}% ({statusText})
                            </span>
                          </div>
                          <div className="progress-track" style={{ height: '8px', backgroundColor: 'var(--surface-sunken)', borderRadius: '4px', overflow: 'hidden' }}>
                            <div
                              className="progress-bar"
                              style={{
                                width: `${pct}%`,
                                backgroundColor: barColor,
                                height: '100%',
                                transition: prefersReducedMotion ? 'none' : 'width 0.55s cubic-bezier(0.22, 1, 0.36, 1)',
                              }}
                            />
                          </div>
                        </div>
                      );
                    })}

                    {(!analytics?.subjects || analytics.subjects.length === 0) && (
                      <div style={{ textAlign: 'center', padding: '30px 0', color: 'var(--text-muted)' }}>
                        暫無考科進度紀錄，請前往學科刷題開始練習！
                      </div>
                    )}
                  </div>

                  {/* Recommendation Action Bar */}
                  {analytics?.recommendedFocus && (
                    <div style={{ marginTop: '28px', borderTop: '1px solid var(--border-subtle)', paddingTop: '20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
                      <span style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
                        系統建議強化：<strong>{analytics.recommendedFocus.subjectTitle}</strong>（{analytics.recommendedFocus.reason}）
                      </span>
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={() => goToTheoryPractice('web-design-c')}
                      >
                        立即前往練習
                      </button>
                    </div>
                  )}
                </div>
                </GlassSurface>

                {/* Right: Spaced Repetition & Real Wrong Questions Notebook */}
                <aside>
                  {/* Spaced Repetition Card */}
                  <GlassCard interactive={false} style={{ padding: '24px', marginBottom: '20px' }}>
                    <h3 style={{ fontSize: '15px', fontWeight: 700, marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <Calendar size={16} color="var(--color-brand-gold)" />
                      <span>艾賓浩斯遺忘曲線 · 今日複習推播</span>
                    </h3>
                    <p style={{ fontSize: '13px', color: 'var(--text-secondary)', lineHeight: 1.7, marginBottom: '16px' }}>
                      根據您在練習中答錯的題目動態推算，當前有 <strong>{wrongCountUnresolved} 題</strong> 待攻克。連續 2 次在複習中答對即可升級為「已掌握」。
                    </p>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => goToTheoryPractice('web-design-c')}
                      style={{ width: '100%' }}
                    >
                      開始複習錯題 ({wrongCountUnresolved} 題)
                    </button>
                  </GlassCard>

                  {/* Real Server Wrong Questions Notebook */}
                  <GlassSurface variant="surface" padding="10px">
                  <div className="card" style={{ padding: '20px', backgroundColor: '#FFFFFF' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
                      <h3 style={{ fontSize: '15px', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '8px', margin: 0 }}>
                        <BookmarkCheck size={16} color="var(--color-brand-deep-slate)" />
                        <span>個人錯題本 ({wrongCountUnresolved} 題待攻克)</span>
                      </h3>
                      <button
                        type="button"
                        onClick={() => goToTheoryPractice('web-design-c')}
                        style={{ fontSize: '13px', color: 'var(--color-brand-gold-text)', background: 'none', border: 'none', cursor: 'pointer', fontWeight: 600, minHeight: '44px', padding: '10px 14px', display: 'inline-flex', alignItems: 'center' }}
                      >
                        進入錯題庫 →
                      </button>
                    </div>

                    <div style={{ display: 'flex', gap: '8px', marginBottom: '16px' }}>
                      <div style={{ flex: 1, padding: '10px', backgroundColor: 'var(--surface-sunken)', borderRadius: '6px', textAlign: 'center' }}>
                        <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>累計收錄</div>
                        <div style={{ fontSize: '18px', fontWeight: 700 }}>{wrongCountTotal} 題</div>
                      </div>
                      <div style={{ flex: 1, padding: '10px', backgroundColor: 'var(--surface-sunken)', borderRadius: '6px', textAlign: 'center' }}>
                        <div style={{ fontSize: '11px', color: '#2E7D32' }}>已成功攻克</div>
                        <div style={{ fontSize: '18px', fontWeight: 700, color: '#2E7D32' }}>{wrongCountMastered} 題</div>
                      </div>
                    </div>

                    {/* Unresolved wrong questions list */}
                    {backendWrongItems.length > 0 ? (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                        {backendWrongItems.map((item) => (
                          <div
                            key={item.id}
                            style={{
                              background: 'var(--surface-sunken)',
                              padding: '12px',
                              borderRadius: '6px',
                              fontSize: '13px',
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              gap: '12px',
                            }}
                          >
                            <div style={{ minWidth: 0, flex: 1 }}>
                              <div
                                style={{
                                  fontWeight: 600,
                                  color: 'var(--text-primary)',
                                  marginBottom: '3px',
                                  whiteSpace: 'nowrap',
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis',
                                }}
                              >
                                {item.officialNumber ? `第 ${item.officialNumber} 題：` : ''}
                                {item.questionText}
                              </div>
                              <div style={{ display: 'flex', gap: '8px', color: 'var(--text-muted)', fontSize: '11px' }}>
                                <span>{item.sectionTitle}</span>
                                <span style={{ color: '#C62828' }}>錯誤 {item.wrongCount || 1} 次</span>
                                {item.consecutiveCorrectCount > 0 && (
                                  <span style={{ color: '#2E7D32' }}>連續答對 {item.consecutiveCorrectCount} 次</span>
                                )}
                              </div>
                            </div>
                            <button
                              type="button"
                              className="btn btn-outline btn-xs"
                              onClick={() => {
                                setActiveReviewItem(item);
                                setReviewAnswer('');
                                setReviewResult(null);
                              }}
                              style={{ whiteSpace: 'nowrap', padding: '4px 8px', fontSize: '12px' }}
                            >
                              複習此題
                            </button>
                          </div>
                        ))}
                      </div>
                    ) : localUnresolved.length > 0 ? (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                        {localUnresolved.slice(0, 3).map((item) => (
                          <div key={item.questionId} style={{ background: 'var(--surface-sunken)', padding: '10px 12px', borderRadius: '4px', fontSize: '12px' }}>
                            <div style={{ fontWeight: 600, color: 'var(--text-primary)', marginBottom: '2px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                              {item.question}
                            </div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-muted)', fontSize: '11px' }}>
                              <span>{item.topic}</span>
                              <span style={{ color: '#C62828' }}>錯誤 {item.wrongCount} 次</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div style={{ fontSize: '13px', color: 'var(--text-muted)', textAlign: 'center', padding: '16px' }}>
                        <CheckCircle size={28} color="#2E7D32" style={{ margin: '0 auto 8px', display: 'block' }} />
                        目前無待攻克錯題，太棒了！
                      </div>
                    )}
                  </div>
                  </GlassSurface>
                </aside>
              </div>
              )}
            </div>
          </>
        )}

        {/* Quick Review Modal */}
        {activeReviewItem && (
          <div
            style={{
              position: 'fixed',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              backgroundColor: 'rgba(0, 0, 0, 0.5)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              zIndex: 9999,
              padding: '16px',
            }}
          >
            <div
              className="card"
              style={{
                width: '100%',
                maxWidth: '600px',
                maxHeight: '90vh',
                overflowY: 'auto',
                padding: '24px',
                position: 'relative',
              }}
            >
              <button
                type="button"
                onClick={closeReviewModal}
                style={{
                  position: 'absolute',
                  top: '16px',
                  right: '16px',
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  color: 'var(--text-muted)',
                }}
              >
                <X size={20} />
              </button>

              <div style={{ marginBottom: '16px' }}>
                <span className="badge badge-gold" style={{ marginRight: '8px' }}>
                  {activeReviewItem.sectionTitle}
                </span>
                <span className="badge badge-neutral">
                  錯誤累計：{activeReviewItem.wrongCount} 次
                </span>
              </div>

              <h3 style={{ fontSize: '16px', fontWeight: 700, marginBottom: '16px', lineHeight: 1.6 }}>
                {activeReviewItem.officialNumber ? `第 ${activeReviewItem.officialNumber} 題：` : ''}
                {activeReviewItem.questionText}
              </h3>

              {activeReviewItem.codeSnippet && (
                <pre
                  style={{
                    backgroundColor: 'var(--surface-sunken)',
                    padding: '12px',
                    borderRadius: '6px',
                    fontSize: '13px',
                    marginBottom: '16px',
                    overflowX: 'auto',
                  }}
                >
                  <code>{activeReviewItem.codeSnippet}</code>
                </pre>
              )}

              {/* Options */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '20px' }}>
                {activeReviewItem.options.map((opt) => {
                  const isSelected = reviewAnswer === opt.key;
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      disabled={reviewResult !== null}
                      onClick={() => setReviewAnswer(opt.key)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '12px',
                        padding: '12px 16px',
                        borderRadius: '6px',
                        border: isSelected ? '2px solid var(--color-brand-gold)' : '1px solid var(--border-subtle)',
                        backgroundColor: isSelected ? 'rgba(189, 167, 126, 0.1)' : 'var(--surface-base)',
                        cursor: reviewResult !== null ? 'default' : 'pointer',
                        textAlign: 'left',
                        fontSize: '14px',
                      }}
                    >
                      <span
                        style={{
                          fontWeight: 700,
                          width: '24px',
                          height: '24px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          borderRadius: '50%',
                          backgroundColor: isSelected ? 'var(--color-brand-gold)' : 'var(--surface-sunken)',
                          color: isSelected ? '#FFFFFF' : 'var(--text-primary)',
                          fontSize: '12px',
                        }}
                      >
                        {opt.key}
                      </span>
                      <span style={{ flex: 1 }}>{opt.text}</span>
                    </button>
                  );
                })}
              </div>

              {/* Review Result Feedback */}
              {reviewResult && (
                <div
                  style={{
                    padding: '16px',
                    borderRadius: '8px',
                    marginBottom: '20px',
                    backgroundColor: reviewResult.isCorrect ? 'rgba(46, 125, 50, 0.08)' : 'rgba(198, 40, 40, 0.08)',
                    border: `1px solid ${reviewResult.isCorrect ? 'rgba(46, 125, 50, 0.3)' : 'rgba(198, 40, 40, 0.3)'}`,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                    {reviewResult.isCorrect ? (
                      <CheckCircle2 size={18} color="#2E7D32" />
                    ) : (
                      <AlertCircle size={18} color="#C62828" />
                    )}
                    <span style={{ fontWeight: 700, color: reviewResult.isCorrect ? '#2E7D32' : '#C62828' }}>
                      {reviewResult.isCorrect ? '回答正確！' : '回答錯誤！'}
                    </span>
                    <span className="badge badge-neutral" style={{ marginLeft: 'auto' }}>
                      狀態：{reviewResult.masteryStatus === 'MASTERED' ? '已掌握 (攻克)' : reviewResult.masteryStatus === 'REVIEWING' ? '複習中 (1/2次)' : '待加強'}
                    </span>
                  </div>

                  {reviewResult.explanation && (
                    <p style={{ fontSize: '13px', color: 'var(--text-secondary)', lineHeight: 1.6, margin: 0 }}>
                      <strong>官方解析：</strong>{reviewResult.explanation}
                    </p>
                  )}
                </div>
              )}

              {/* Action Buttons */}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                {reviewResult === null ? (
                  <>
                    <button type="button" className="btn btn-outline btn-sm" onClick={closeReviewModal}>
                      取消
                    </button>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={handleReviewSubmit}
                      disabled={!reviewAnswer || reviewSubmitting}
                    >
                      {reviewSubmitting ? '核分中...' : '確認提交答案'}
                    </button>
                  </>
                ) : (
                  <button type="button" className="btn btn-primary btn-sm" onClick={closeReviewModal}>
                    完成並關閉
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        <section className="container-workspace" style={{ marginTop: '24px', marginBottom: '28px', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '16px' }}>
          <GlassCard interactive={false} style={{ padding: '10px' }}>
            <div style={{ padding: '16px', borderRadius: '14px', border: '1px solid #E2E8F0', backgroundColor: '#FFFFFF', display: 'flex', alignItems: 'center', gap: '16px', height: '100%' }}>
              <CircularProgressRing percent={highestExamScore ?? 0} label="最高模考" />
              <div style={{ flex: 1 }}>
                <BarChartGrow
                  title="學習領域掌握指標"
                  items={[
                    { label: '模擬考最高分', value: Math.round(highestExamScore ?? 0), max: 100 },
                    { label: '術科完成比例', value: Math.min(100, Math.round(practicalTasksVA * 20)), max: 100, color: '#526B7B' },
                  ]}
                />
              </div>
            </div>
          </GlassCard>
          <GlassCard interactive={false} style={{ padding: '10px' }}>
            <PickerWheel
              title="每日學習排程目標設定"
              selectedId={typeof window !== 'undefined' ? (window.localStorage.getItem('ctk_daily_goal_min') || '30') : '30'}
              items={[
                { id: '15', label: '15 分鐘／日' },
                { id: '30', label: '30 分鐘／日' },
                { id: '45', label: '45 分鐘／日' },
                { id: '60', label: '60 分鐘／日' },
              ]}
              onSelect={(id) => {
                try { window.localStorage.setItem('ctk_daily_goal_min', id); } catch { /* ignore */ }
              }}
            />
          </GlassCard>
        </section>
      </main>

      <Footer />
    </div>
  );
};
