import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Award,
  BookOpen,
  Code2,
  CheckCircle2,
  FileCheck,
  Sparkles,
  Bell,
  Gamepad2,
  Users,
  Bookmark,
  Edit3,
  Database,
  ClipboardList,
  GraduationCap,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';
import { Navbar } from '../../components/Navbar';
import { AnnouncementBanner } from '../../components/AnnouncementBanner';
import { Footer } from '../../components/Footer';
import { StatCard, GlassSurface, GlassCard, GlassPanel, GlassButton } from '../../components/common';
import { DirectionalTabs, SpotlightCard } from '../../components/motion';
import { StudentClassJoinModal, getEnrolledClasses, EnrolledClass } from '../../components/StudentClassJoinModal';
import { ProfileSettingsModal } from '../../components/ProfileSettingsModal';
import { UserAvatarBadge } from '../../components/UserAvatarBadge';
import { useAuth } from '../../context/AuthContext';
import { useNavigation } from '../../context/NavigationContext';
import { useSharedLayout } from '../../context/SharedLayoutContext';
import { getPreferredDisplayName, PROFILE_UPDATED_EVENT, dispatchProfileUpdatedEvent } from '../../utils/userDisplay';
import { studentApi, StudentDashboardResponse, ClassAssignmentItem, resourceApi } from '../../services/api';
import { getWrongQuestionsStats } from '../../utils/wrongQuestionsStorage';
import { getMockExamHistory, MockExamSession } from '../../utils/mockExamStorage';
import { getPracticalProgress } from '../../utils/learningStorage';
import { getQuestionBookmarks, getAllQuestionNotes } from '../../utils/studentStudyToolsStorage';

interface StudentDashboardPageProps {
  onOpenTeacherApply?: () => void;
}

export const StudentDashboardPage: React.FC<StudentDashboardPageProps> = ({ onOpenTeacherApply }) => {
  const { user, openAuth, refreshUser, openProfileSettings, isDemoMode } = useAuth();
  const { hasShellProfileModal } = useSharedLayout();
  const { goToHome, goToTheoryPractice, goToStudentPractical, goToMockExam, goToLearningProgress, goToGameCenter, navigate } = useNavigation();

  const userId = user?.id || 'guest-anonymous';
  const [dashboardData, setDashboardData] = useState<StudentDashboardResponse | null>(null);
  const [isLoadingDashboard, setIsLoadingDashboard] = useState(true);
  const [dashboardError, setDashboardError] = useState<string | null>(null);
  const [isProfileOpen, setIsProfileOpen] = useState(false);

  const [wrongStats, setWrongStats] = useState(() => getWrongQuestionsStats(userId));
  const [mockExamHistory, setMockExamHistory] = useState<MockExamSession[]>(() => getMockExamHistory(userId));
  const [enrolledClasses, setEnrolledClasses] = useState<EnrolledClass[]>(() => getEnrolledClasses(userId));
  const [bookmarksCount, setBookmarksCount] = useState<number>(() => getQuestionBookmarks(userId).size);
  const [notesCount, setNotesCount] = useState<number>(() => Object.keys(getAllQuestionNotes(userId)).length);
  const [isJoinClassOpen, setIsJoinClassOpen] = useState(false);
  const [myAssignments, setMyAssignments] = useState<ClassAssignmentItem[]>([]);
  const [activeTab, setActiveTab] = useState<'overview' | 'classroom' | 'shortcuts'>('overview');

  const dashboardRequestSeqRef = useRef(0);
  const loadedUserIdRef = useRef<string | null>(null);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const refreshLocalDashboardData = useCallback(() => {
    setWrongStats(getWrongQuestionsStats(userId));
    setMockExamHistory(getMockExamHistory(userId));
    setEnrolledClasses(getEnrolledClasses(userId));
    setBookmarksCount(getQuestionBookmarks(userId).size);
    setNotesCount(Object.keys(getAllQuestionNotes(userId)).length);
  }, [userId]);

  const fetchStudentDashboard = useCallback(
    async (options?: { silent?: boolean; preserveExistingOnError?: boolean }) => {
      const seq = ++dashboardRequestSeqRef.current;
      const isSameUser = loadedUserIdRef.current === userId;
      if (!options?.silent) {
        setIsLoadingDashboard(true);
      }

      try {
        const res = await studentApi.getDashboard();
        if (!isMountedRef.current || seq !== dashboardRequestSeqRef.current) return;
        if (res.success && res.data) {
          loadedUserIdRef.current = userId;
          setDashboardData(res.data);
          setDashboardError(null);
        } else {
          if (options?.preserveExistingOnError && isSameUser) {
            setDashboardError(res.error?.message || '重新載入儀表板資料失敗，已暫時保留既有學習紀錄。');
          } else {
            loadedUserIdRef.current = null;
            setDashboardData(null);
            if (user && !isDemoMode && user.id !== 'demo-student' && user.id !== 'demo-teacher') {
              setDashboardError(res.error?.message || '暫時無法連線讀取雲端學習儀表板，目前顯示本機快取。');
            } else {
              setDashboardError(null);
            }
            refreshLocalDashboardData();
          }
        }
      } catch {
        if (!isMountedRef.current || seq !== dashboardRequestSeqRef.current) return;
        if (options?.preserveExistingOnError && isSameUser) {
          setDashboardError('重新載入儀表板資料失敗，已暫時保留既有學習紀錄。');
        } else {
          loadedUserIdRef.current = null;
          setDashboardData(null);
          if (user && !isDemoMode && user.id !== 'demo-student' && user.id !== 'demo-teacher') {
            setDashboardError('暫時無法連線讀取雲端學習儀表板，目前顯示本機快取。');
          }
          refreshLocalDashboardData();
        }
      } finally {
        if (isMountedRef.current && seq === dashboardRequestSeqRef.current) {
          setIsLoadingDashboard(false);
        }
      }
    },
    [userId, user, isDemoMode, refreshLocalDashboardData]
  );

  // Fetch real database records from studentApi
  useEffect(() => {
    void fetchStudentDashboard({ silent: false, preserveExistingOnError: loadedUserIdRef.current === userId });

    studentApi
      .getMyAssignments()
      .then((res) => {
        if (!isMountedRef.current) return;
        if (res.success && res.data?.assignments) {
          setMyAssignments(res.data.assignments);
        }
      })
      .catch(() => {});

    if (user && user.id !== 'demo-student' && user.id !== 'demo-teacher' && !isDemoMode) {
      resourceApi
        .getState()
        .then((res) => {
          if (!isMountedRef.current || !res?.success || !res.data) return;
          const theoryRows = (res.data.annotations || []).filter((a) => a.assetKey.startsWith('theory-q::'));
          if (theoryRows.length > 0) {
            setBookmarksCount(theoryRows.filter((a) => a.bookmarked).length);
            setNotesCount(theoryRows.filter((a) => Boolean(a.personalNote?.trim())).length);
          }
        })
        .catch(() => {});
    }
  }, [fetchStudentDashboard, userId, isJoinClassOpen, user, isDemoMode]);

  useEffect(() => {
    const handleProfileUpdated = () => {
      void fetchStudentDashboard({ silent: true, preserveExistingOnError: true });
    };
    window.addEventListener(PROFILE_UPDATED_EVENT, handleProfileUpdated);
    return () => {
      window.removeEventListener(PROFILE_UPDATED_EVENT, handleProfileUpdated);
    };
  }, [fetchStudentDashboard]);

  // 計算已進行實作題組數量
  const practicalStartedCount = dashboardData
    ? dashboardData.overview.startedPracticalTasksCount
    : [1, 2, 3, 4, 5].filter((taskId) => {
        const pA = getPracticalProgress(userId, taskId, 'A');
        const pB = getPracticalProgress(userId, taskId, 'B');
        return (pA.completedSteps && pA.completedSteps.length > 0) || (pB.completedSteps && pB.completedSteps.length > 0);
      }).length;

  const progressPercent = isLoadingDashboard
    ? 0
    : dashboardData
    ? Math.min(
        100,
        Math.round(
          (dashboardData.overview.startedPracticalTasksCount / 5) * 50 +
            (dashboardData.overview.totalExamsTaken > 0 ? 50 : 0)
        )
      )
    : Math.min(
        100,
        Math.round(
          (practicalStartedCount / 5) * 50 +
            (mockExamHistory.length > 0 ? 50 : 0)
        )
      );

  const preferredStudentName = getPreferredDisplayName(
    user,
    getPreferredDisplayName(dashboardData?.student, '學員示範帳號')
  );

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', backgroundColor: 'var(--surface-base)' }}>
      <Navbar onOpenAuth={openAuth} onOpenTeacherApply={onOpenTeacherApply} />

      <main style={{ flex: 1, paddingBottom: 'var(--space-16)' }}>
        <AnnouncementBanner audience="STUDENT" />
        {/* Header Breadcrumbs */}
        <section style={{ backgroundColor: 'var(--surface-base)', borderBottom: '1px solid var(--border-subtle)', padding: 'var(--space-8) 0' }}>
          <div className="container-workspace">
            <nav className="breadcrumb-nav" aria-label="導覽路徑" style={{ marginBottom: '12px' }}>
              <a href="#hero" onClick={(e) => { e.preventDefault(); goToHome(); }}>首頁</a>
              <span>/</span>
              <span style={{ color: 'var(--text-primary)', fontWeight: 600 }}>學生中心 (Student Hub)</span>
            </nav>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '16px', minWidth: 0, flex: '1 1 240px', maxWidth: '100%' }}>
                <UserAvatarBadge
                  avatarUrl={user?.avatarUrl ?? dashboardData?.student.avatarUrl}
                  avatarType={user?.avatarType ?? dashboardData?.student.avatarType}
                  avatarPresetId={user?.avatarPresetId ?? dashboardData?.student.avatarPresetId}
                  displayName={preferredStudentName}
                  size={56}
                />
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '4px' }}>
                    <h1 data-testid="student-dashboard-display-name" style={{ fontSize: '24px', fontWeight: 700, margin: 0, wordBreak: 'break-word' }}>
                      {preferredStudentName}
                    </h1>
                    <span className="badge badge-gold" style={{ whiteSpace: 'nowrap', flexShrink: 0 }}>
                      {dashboardData?.student.roles.includes('TEACHER')
                        ? '認證教師'
                        : dashboardData?.student.roles.includes('ADMIN')
                        ? '平台管理員'
                        : '一般學員'}
                    </span>
                    {dashboardData ? (
                      <span className="badge badge-gold" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', whiteSpace: 'nowrap', flexShrink: 0 }}>
                        <Database size={12} />
                        <span>雲端資料庫連線正常</span>
                      </span>
                    ) : (
                      <span className="badge badge-neutral" style={{ whiteSpace: 'nowrap', flexShrink: 0 }}>離線示範模式</span>
                    )}
                  </div>
                  <p style={{ fontSize: '13px', color: 'var(--text-muted)', margin: 0, overflowWrap: 'anywhere', wordBreak: 'break-word' }}>
                    登入信箱：{dashboardData ? dashboardData.student.email : user ? user.email : 'student.demo@codetoknow.edu'}
                  </p>
                </div>
              </div>

              <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
                {user && (
                  <GlassButton
                    tone="ivory"
                    data-testid="student-profile-settings-btn"
                    onClick={() => {
                      if (hasShellProfileModal) {
                        openProfileSettings();
                      } else {
                        setIsProfileOpen(true);
                      }
                    }}
                    className="btn btn-outline btn-sm"
                    style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
                  >
                    <Edit3 size={14} />
                    <span>個人資料與密碼</span>
                  </GlassButton>
                )}
                {user && (user.roles.includes('TEACHER') || user.roles.includes('ADMIN') || user.roles.includes('PLATFORM_ADMIN')) && (
                  <GlassButton
                    tone="ivory"
                    onClick={() => { window.location.hash = '#teacher'; }}
                    className="btn btn-outline btn-sm"
                    style={{ display: 'flex', alignItems: 'center', gap: '6px', borderColor: 'var(--color-brand-deep-slate)' }}
                  >
                    <GraduationCap size={14} />
                    <span>前往教師工作台</span>
                  </GlassButton>
                )}
                <GlassButton
                  tone="slate"
                  onClick={() => setIsJoinClassOpen(true)}
                  className="btn btn-primary btn-sm"
                  style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
                >
                  <Users size={14} />
                  <span>我的班級／加入班級</span>
                </GlassButton>
                <GlassButton
                  tone="gold"
                  onClick={() =>
                    window.dispatchEvent(
                      new CustomEvent('ctk:open-ai-assistant', { detail: { role: 'LEARNING_ANALYST' } })
                    )
                  }
                  className="btn btn-outline btn-sm"
                  style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
                >
                  <Sparkles size={14} />
                  <span>AI 學習分析師</span>
                </GlassButton>
                <GlassButton
                  tone="ivory"
                  onClick={goToLearningProgress}
                  className="btn btn-outline btn-sm"
                >
                  檢視詳細學習數據
                </GlassButton>
              </div>
            </div>
          </div>
        </section>

        {/* Real Database Connection Notice & Error Recovery Banner */}
        <div className="container-workspace" style={{ marginTop: '20px', display: 'grid', gap: '10px' }}>
          {dashboardError && (
            <div
              role="alert"
              data-testid="student-dashboard-error-banner"
              className="demo-banner"
              style={{
                backgroundColor: '#FEF2F2',
                borderColor: '#FCA5A5',
                color: '#991B1B',
                justifyContent: 'space-between',
                gap: '12px',
                flexWrap: 'wrap',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <AlertCircle size={16} />
                <span>{dashboardError}</span>
              </div>
              <button
                type="button"
                data-testid="student-dashboard-retry-btn"
                className="btn btn-outline btn-sm"
                onClick={() => void fetchStudentDashboard({ silent: false, preserveExistingOnError: Boolean(dashboardData) })}
                disabled={isLoadingDashboard}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', backgroundColor: '#FFFFFF', color: '#991B1B', borderColor: '#FCA5A5' }}
              >
                <RefreshCw size={13} className={isLoadingDashboard ? 'animate-spin' : ''} />
                <span>重試載入</span>
              </button>
            </div>
          )}
          {dashboardData ? (
            <div className="demo-banner" style={{ backgroundColor: '#F0FDF4', borderColor: '#BBF7D0' }}>
              <Database size={16} color="#15803D" />
              <span style={{ color: '#166534' }}>
                <strong>已連線 PostgreSQL 資料庫：</strong>目前呈現您個人的真實學習數據。模擬考 80 題歷程、錯題本掌握度及五大官方術科進度皆由後端伺服器安全持久化。
              </span>
            </div>
          ) : (
            <div className="demo-banner">
              <Sparkles size={16} />
              <span>
                <strong>學生中心示範模式：</strong>在此管理您目前準備中的技能檢定、各項作業評分與模擬考歷程。於登入後將自動同步您的個人專屬進度。
              </span>
            </div>
          )}
        </div>

        {/* Summary KPI Cards + DirectionalTabs */}
        <div className="container-workspace" style={{ marginTop: '20px' }}>
          <div className="stats-row" style={{ marginBottom: '22px' }}>
            <StatCard
              index={0}
              className="ctk-glass-card"
              label="整體準備進度"
              value={isLoadingDashboard ? '--' : `${progressPercent}%`}
              icon={Award}
              iconColor="var(--color-brand-deep-slate)"
              subText="依術科實作與模擬考計算"
            />
            <StatCard
              index={1}
              className="ctk-glass-card"
              label="術科題組演練"
              value={practicalStartedCount}
              unit="/ 5 題組"
              icon={Code2}
              iconColor="var(--color-brand-gold-text)"
              subText="104301～104305 官方題組"
            />
            <StatCard
              index={2}
              className="ctk-glass-card"
              label="待複習錯題"
              value={dashboardData ? dashboardData.wrongStats.unresolved : wrongStats.unresolvedCount}
              unit="題"
              icon={BookOpen}
              iconColor="#C62828"
              subText={`已攻克 ${dashboardData ? dashboardData.wrongStats.mastered : wrongStats.resolvedCount} 題`}
            />
            <StatCard
              index={3}
              className="ctk-glass-card"
              label="近次模擬考成績"
              value={
                isLoadingDashboard
                  ? '--'
                  : dashboardData
                  ? dashboardData.overview.recentScore !== null
                    ? dashboardData.overview.recentScore
                    : '--'
                  : mockExamHistory.length > 0
                  ? (mockExamHistory[0].score ?? 0)
                  : '--'
              }
              unit={
                !isLoadingDashboard &&
                ((dashboardData && dashboardData.overview.recentScore !== null) ||
                  (!dashboardData && mockExamHistory.length > 0))
                  ? '分'
                  : '尚無測驗'
              }
              icon={FileCheck}
              iconColor="#5A7D6C"
              subText={`已收藏 ${bookmarksCount} 題 · 筆記 ${notesCount} 則`}
            />
          </div>

          <GlassPanel style={{ marginBottom: '20px', padding: '8px 12px', display: 'inline-flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
            <DirectionalTabs
              ariaLabel="學生中心功能切換"
              activeId={activeTab}
              onChange={setActiveTab}
              items={[
                { id: 'overview', label: '總覽與近期進度' },
                {
                  id: 'classroom',
                  label: '班級作業與公告',
                  badge: myAssignments.length > 0 ? String(myAssignments.length) : undefined,
                },
                { id: 'shortcuts', label: '學習捷徑' },
              ]}
            />
          </GlassPanel>
        </div>

        {/* Main Dashboard Grid */}
        <div className="container-workspace" style={{ marginTop: '8px' }}>
          {activeTab === 'overview' && (
          <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 0.8fr', gap: '24px', alignItems: 'stretch' }} className="student-grid">
            {/* Left Column: Current Target Cert & Actions */}
            <div>
              {/* Primary Target Certificate Card */}
              <SpotlightCard className="card ctk-glass-card" style={{ padding: '28px', marginBottom: '24px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '16px' }}>
                  <div>
                    <span className="badge badge-slate" style={{ fontSize: '11px', marginBottom: '6px' }}>目標檢定項目</span>
                    <h2 style={{ fontSize: '20px', fontWeight: 700, color: 'var(--color-brand-charcoal)' }}>
                      17300 網頁設計丙級技術士
                    </h2>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>近次模擬考成績</div>
                    <div style={{ fontSize: '18px', fontWeight: 800, color: 'var(--color-brand-gold-text)' }}>
                      {isLoadingDashboard
                        ? '載入中…'
                        : dashboardData
                        ? dashboardData.overview.recentScore !== null
                          ? `${dashboardData.overview.recentScore} 分`
                          : '0 次測驗'
                        : mockExamHistory.length > 0
                        ? `${mockExamHistory[0].score ?? 0} 分`
                        : '0 次測驗'}
                    </div>
                  </div>
                </div>

                <div style={{ marginBottom: '20px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', marginBottom: '6px' }}>
                    <span>整體準備進度</span>
                    <strong style={{ color: 'var(--color-brand-deep-slate)' }}>
                      {isLoadingDashboard ? '載入中…' : `${progressPercent}%`}
                    </strong>
                  </div>
                  {isLoadingDashboard && !dashboardData ? (
                    <div
                      aria-label="載入學習進度中"
                      style={{
                        height: '10px',
                        borderRadius: '999px',
                        backgroundColor: 'var(--color-brand-ice-slate)',
                        opacity: 0.7,
                      }}
                    />
                  ) : (
                    <div className="progress-track">
                      <div
                        className="progress-bar"
                        style={{
                          width: `${progressPercent}%`,
                        }}
                      />
                    </div>
                  )}
                </div>

                {/* 4 Action Shortcuts */}
                <div className="ctk-grid-2-responsive" style={{ gap: '12px' }}>
                  <button
                    type="button"
                    onClick={() => goToTheoryPractice('web-design-c')}
                    style={{
                      padding: '16px',
                      borderRadius: 'var(--radius-sm)',
                      border: '1px solid var(--border-default)',
                      backgroundColor: 'var(--surface-sunken)',
                      textAlign: 'left',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '12px',
                    }}
                  >
                    <BookOpen size={20} color="var(--color-brand-deep-slate)" />
                    <div>
                      <div style={{ fontSize: '14px', fontWeight: 700 }}>繼續學科練習</div>
                      <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                        官方 605 題庫 ｜ 待複習 {dashboardData ? dashboardData.wrongStats.unresolved : wrongStats.unresolvedCount} 題
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => goToStudentPractical(1, 'home')}
                    style={{
                      padding: '16px',
                      borderRadius: 'var(--radius-sm)',
                      border: '1px solid var(--border-default)',
                      backgroundColor: 'var(--surface-sunken)',
                      textAlign: 'left',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '12px',
                    }}
                  >
                    <Code2 size={20} color="var(--color-brand-gold)" />
                    <div>
                      <div style={{ fontSize: '14px', fontWeight: 700 }}>術科題組實作</div>
                      <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                        已演練 {practicalStartedCount} / 5 題組
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => goToMockExam('web-design-c')}
                    style={{
                      padding: '16px',
                      borderRadius: 'var(--radius-sm)',
                      border: '1px solid var(--border-default)',
                      backgroundColor: 'var(--surface-sunken)',
                      textAlign: 'left',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '12px',
                    }}
                  >
                    <FileCheck size={20} color="#2E7D32" />
                    <div>
                      <div style={{ fontSize: '14px', fontWeight: 700 }}>參加全真模擬考</div>
                      <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                        {dashboardData && dashboardData.overview.totalExamsTaken > 0
                          ? `累計 ${dashboardData.overview.totalExamsTaken} 次測驗（最高 ${dashboardData.overview.highestScore ?? 0} 分）`
                          : '限時 60 分鐘驗收'}
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={goToLearningProgress}
                    style={{
                      padding: '16px',
                      borderRadius: 'var(--radius-sm)',
                      border: '1px solid var(--border-default)',
                      backgroundColor: 'var(--surface-sunken)',
                      textAlign: 'left',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '12px',
                    }}
                  >
                    <Award size={20} color="var(--color-brand-deep-slate)" />
                    <div>
                      <div style={{ fontSize: '14px', fontWeight: 700 }}>錯題本與弱點複習</div>
                      <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                        待複習 {dashboardData ? dashboardData.wrongStats.unresolved : wrongStats.unresolvedCount} 題 ｜ 已攻克 {dashboardData ? dashboardData.wrongStats.mastered : wrongStats.resolvedCount} 題
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => goToTheoryPractice('web-design-c')}
                    style={{
                      padding: '16px',
                      borderRadius: 'var(--radius-sm)',
                      border: '1px solid var(--border-default)',
                      backgroundColor: 'var(--surface-sunken)',
                      textAlign: 'left',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '12px',
                    }}
                  >
                    <Bookmark size={20} color="var(--color-brand-gold)" />
                    <div>
                      <div style={{ fontSize: '14px', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <span>收藏題目與學習筆記</span>
                        <Edit3 size={12} color="var(--text-muted)" />
                      </div>
                      <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                        已收藏 {bookmarksCount} 題 ｜ 已記錄 {notesCount} 則筆記
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={goToGameCenter}
                    style={{
                      padding: '16px',
                      borderRadius: 'var(--radius-sm)',
                      border: '1px solid var(--border-default)',
                      backgroundColor: 'var(--surface-sunken)',
                      textAlign: 'left',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '12px',
                    }}
                  >
                    <Gamepad2 size={20} color="var(--color-brand-gold)" />
                    <div>
                      <div style={{ fontSize: '14px', fontWeight: 700 }}>互動遊戲與 Code Puzzle</div>
                      <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>寓教於樂邏輯挑戰</div>
                    </div>
                  </button>
                </div>
              </SpotlightCard>

              {/* Mock Exam History Table */}
              <GlassSurface variant="surface" padding="10px">
              <div className="card" style={{ padding: '24px', backgroundColor: '#FFFFFF' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                  <h3 style={{ fontSize: '16px', fontWeight: 700, margin: 0 }}>
                    近期全真模擬考成績紀錄
                  </h3>
                  <button
                    type="button"
                    className="btn btn-outline btn-xs"
                    onClick={() => goToMockExam('web-design-c')}
                  >
                    參加模擬測驗
                  </button>
                </div>

                {/* Mock Exam History Rendering */}
                {(!dashboardData && mockExamHistory.length === 0) || (dashboardData && dashboardData.examHistory.length === 0) ? (
                  <div style={{ textAlign: 'center', padding: '36px 16px', backgroundColor: 'var(--surface-sunken)', borderRadius: 'var(--radius-sm)' }}>
                    <FileCheck size={36} color="var(--color-brand-gold)" style={{ margin: '0 auto 10px', opacity: 0.7 }} />
                    <div style={{ fontSize: '15px', fontWeight: 700, color: 'var(--color-brand-charcoal)', marginBottom: '6px' }}>
                      尚無全真模擬考成績紀錄
                    </div>
                    <p style={{ fontSize: '13px', color: 'var(--text-muted)', maxWidth: '380px', margin: '0 auto 16px', lineHeight: 1.6 }}>
                      隨機抽取 80 題官方試題，60 分鐘真實倒數計時與及格判定，立即驗收您的學科實力！
                    </p>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => goToMockExam('web-design-c')}
                    >
                      立即開始全真模擬測驗
                    </button>
                  </div>
                ) : (
                  <div style={{ overflowX: 'auto' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                      <thead>
                        <tr style={{ borderBottom: '1px solid var(--border-default)', textAlign: 'left', color: 'var(--text-muted)' }}>
                          <th style={{ padding: '10px 8px' }}>測驗日期</th>
                          <th style={{ padding: '10px 8px' }}>測驗科目</th>
                          <th style={{ padding: '10px 8px' }}>耗時</th>
                          <th style={{ padding: '10px 8px' }}>得分</th>
                          <th style={{ padding: '10px 8px' }}>判定結果</th>
                        </tr>
                      </thead>
                      <tbody>
                        {dashboardData
                          ? dashboardData.examHistory.slice(0, 5).map((exam) => {
                              const dateStr = exam.submittedAt
                                ? new Date(exam.submittedAt).toLocaleDateString('zh-TW')
                                : '-';
                              const durationStr = exam.durationSeconds
                                ? `${Math.ceil(exam.durationSeconds / 60)} 分鐘`
                                : '60 分鐘';
                              const scoreVal = exam.score ?? 0;
                              const isPassed = exam.isPassed;

                              return (
                                <tr key={exam.id} style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                                  <td style={{ padding: '12px 8px' }}>{dateStr}</td>
                                  <td style={{ padding: '12px 8px', fontWeight: 600 }}>
                                    {exam.paperTitle || '17300 網頁設計丙級 (80題全真)'}
                                  </td>
                                  <td style={{ padding: '12px 8px' }}>{durationStr}</td>
                                  <td style={{ padding: '12px 8px', fontWeight: 700, color: isPassed ? '#2E7D32' : '#C62828' }}>
                                    {scoreVal} 分
                                  </td>
                                  <td style={{ padding: '12px 8px' }}>
                                    <span style={{ color: isPassed ? '#2E7D32' : '#C62828', fontWeight: 700 }}>
                                      {isPassed ? '✓ 及格' : '✕ 未及格'}
                                    </span>
                                  </td>
                                </tr>
                              );
                            })
                          : mockExamHistory.slice(0, 5).map((exam) => {
                              const dateStr = exam.submittedAt
                                ? new Date(exam.submittedAt).toLocaleDateString('zh-TW')
                                : (exam.startedAt ? new Date(exam.startedAt).toLocaleDateString('zh-TW') : '-');
                              const durationStr = exam.durationMinutes ? `${exam.durationMinutes} 分鐘` : '60 分鐘';
                              const scoreVal = exam.score ?? 0;
                              const isPassed = exam.isPassed ?? (scoreVal >= 60);

                              return (
                                <tr key={exam.sessionId} style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                                  <td style={{ padding: '12px 8px' }}>{dateStr}</td>
                                  <td style={{ padding: '12px 8px', fontWeight: 600 }}>
                                    {exam.mode === 'official_100' ? '17300 網頁設計丙級 (100題)' : '17300 網頁設計丙級 (80題全真)'}
                                  </td>
                                  <td style={{ padding: '12px 8px' }}>{durationStr}</td>
                                  <td style={{ padding: '12px 8px', fontWeight: 700, color: isPassed ? '#2E7D32' : '#C62828' }}>
                                    {scoreVal} 分
                                  </td>
                                  <td style={{ padding: '12px 8px' }}>
                                    <span style={{ color: isPassed ? '#2E7D32' : '#C62828', fontWeight: 700 }}>
                                      {isPassed ? '✓ 及格' : '✕ 未及格'}
                                    </span>
                                  </td>
                                </tr>
                              );
                            })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
              </GlassSurface>
            </div>

            {/* Right Column: Teacher Notifications & Next Recommended Actions */}
            <aside>
              {/* Enrolled Classes Card */}
              <GlassCard interactive={false} style={{ padding: '24px', marginBottom: '20px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
                  <h3 style={{ fontSize: '15px', fontWeight: 700, margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Users size={16} color="var(--color-brand-deep-slate)" />
                    <span>
                      已加入班級 ({dashboardData ? dashboardData.enrolledClasses.length : enrolledClasses.length})
                    </span>
                  </h3>
                  <button
                    type="button"
                    onClick={() => setIsJoinClassOpen(true)}
                    style={{ color: 'var(--color-brand-gold-text)', background: 'none', border: 'none', cursor: 'pointer', fontSize: '13px', fontWeight: 600, minHeight: '44px', padding: '10px 14px', display: 'inline-flex', alignItems: 'center' }}
                  >
                    管理 / 加入 →
                  </button>
                </div>

                {(!dashboardData && enrolledClasses.length === 0) || (dashboardData && dashboardData.enrolledClasses.length === 0) ? (
                  <div style={{ backgroundColor: 'var(--surface-sunken)', padding: '14px', borderRadius: '4px', fontSize: '12px', lineHeight: 1.6, color: 'var(--text-secondary)' }}>
                    尚未加入任何教學班級。點擊「管理 / 加入」輸入教師提供的 6 位代碼即可綁定班級並接收專屬公告。
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    {dashboardData
                      ? dashboardData.enrolledClasses.map((item) => (
                          <div
                            key={item.enrollmentId}
                            style={{
                              backgroundColor: 'var(--surface-sunken)',
                              padding: '12px 14px',
                              borderRadius: '6px',
                              border: '1px solid var(--border-subtle)',
                            }}
                          >
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                              <span style={{ fontWeight: 700, fontSize: '13px', color: 'var(--color-brand-deep-slate)' }}>
                                {item.class.name}
                              </span>
                              <span className="badge badge-slate" style={{ fontSize: '10px' }}>
                                {item.class.joinCode}
                              </span>
                            </div>
                            <div style={{ fontSize: '11px', color: 'var(--text-muted)', display: 'flex', justifyContent: 'space-between' }}>
                              <span>指導教師：{item.class.teacherName || '任課教師'}</span>
                              <span>加入時間：{new Date(item.joinedAt).toLocaleDateString('zh-TW')}</span>
                            </div>
                          </div>
                        ))
                      : enrolledClasses.map((cls) => (
                          <div
                            key={cls.id}
                            style={{
                              backgroundColor: 'var(--surface-sunken)',
                              padding: '12px 14px',
                              borderRadius: '6px',
                              border: '1px solid var(--border-subtle)',
                            }}
                          >
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                              <span style={{ fontWeight: 700, fontSize: '13px', color: 'var(--color-brand-deep-slate)' }}>
                                {cls.name}
                              </span>
                              <span className="badge badge-slate" style={{ fontSize: '10px' }}>
                                {cls.code}
                              </span>
                            </div>
                            <div style={{ fontSize: '11px', color: 'var(--text-muted)', display: 'flex', justifyContent: 'space-between' }}>
                              <span>指導教師：{cls.teacherName || '任課教師'}</span>
                              <span>{cls.semester || '本學期'}</span>
                            </div>
                          </div>
                        ))}
                  </div>
                )}
              </GlassCard>

              {/* Classroom Assignments Card (PostgreSQL 17 Sandbox) */}
              <GlassCard interactive={false} style={{ padding: '24px', marginBottom: '20px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
                  <h3 style={{ fontSize: '15px', fontWeight: 700, margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <ClipboardList size={16} color="var(--color-brand-deep-slate)" />
                    <span>班級作業與檢定任務 ({myAssignments.length})</span>
                  </h3>
                  <span className="badge badge-slate" style={{ fontSize: '10px' }}>
                    PostgreSQL 17
                  </span>
                </div>

                {myAssignments.length === 0 ? (
                  <div style={{ backgroundColor: 'var(--surface-sunken)', padding: '14px', borderRadius: '4px', fontSize: '12px', lineHeight: 1.6, color: 'var(--text-secondary)' }}>
                    目前無待完成的班級指派作業。教師指派全真模擬考或術科題組後將自動顯示於此。
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    {myAssignments.map((a) => {
                      const isOverdue = new Date(a.deadline).getTime() < Date.now();
                      const deadlineText = new Date(a.deadline).toLocaleDateString('zh-TW', {
                        month: '2-digit',
                        day: '2-digit',
                        hour: '2-digit',
                        minute: '2-digit',
                      });
                      return (
                        <div
                          key={a.id}
                          style={{
                            backgroundColor: 'var(--surface-sunken)',
                            padding: '12px 14px',
                            borderRadius: '6px',
                            border: '1px solid var(--border-subtle)',
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '6px' }}>
                            <strong style={{ fontSize: '13px', color: 'var(--color-brand-charcoal)' }}>{a.title}</strong>
                            <span
                              className="badge"
                              style={{
                                fontSize: '10px',
                                backgroundColor: a.type === 'MOCK_EXAM' ? '#EFF6FF' : '#FEF3C7',
                                color: a.type === 'MOCK_EXAM' ? '#1E40AF' : '#92400E',
                                border: `1px solid ${a.type === 'MOCK_EXAM' ? '#BFDBFE' : '#FDE68A'}`,
                              }}
                            >
                              {a.type === 'MOCK_EXAM' ? '學科模擬考' : '術科實作'}
                            </span>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '11px', color: 'var(--text-muted)', marginBottom: '8px' }}>
                            <span>班級：{a.class?.name || '所屬班級'}</span>
                            <span style={{ color: isOverdue ? '#DC2626' : 'inherit' }}>
                              截止：{deadlineText} {isOverdue && '(已逾期)'}
                            </span>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <div style={{ fontSize: '11px' }}>
                              {a.submission?.isCompleted ? (
                                <span style={{ color: a.submission.isPassed ? '#15803D' : '#DC2626', fontWeight: 600 }}>
                                  ✓ 已完成：{a.submission.score ?? 0} 分 ({a.submission.isPassed ? '及格' : '未及格'})
                                </span>
                              ) : (
                                <span style={{ color: 'var(--text-muted)' }}>
                                  及格門檻：<strong>{a.passingScore}</strong> 分
                                </span>
                              )}
                            </div>
                            <button
                              type="button"
                              className={`btn ${a.submission?.isCompleted ? 'btn-outline' : 'btn-primary'} btn-xs`}
                              onClick={() => {
                                if (a.type === 'MOCK_EXAM') {
                                  navigate(`#mock-exam?assignmentId=${encodeURIComponent(a.id)}`);
                                } else {
                                  goToStudentPractical(1, 'home');
                                }
                              }}
                              style={{ fontSize: '11px', padding: '3px 8px' }}
                            >
                              {a.submission?.isCompleted
                                ? (a.type === 'MOCK_EXAM' ? '再次測驗' : '重新演練')
                                : (a.type === 'MOCK_EXAM' ? '前往測驗 →' : '開始實作 →')}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </GlassCard>

              {/* Teacher Messages Card */}
              <GlassCard interactive={false} style={{ padding: '24px', marginBottom: '20px' }}>
                <h3 style={{ fontSize: '15px', fontWeight: 700, marginBottom: '14px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Bell size={16} color="var(--color-brand-gold)" />
                  <span>指導教師回饋與通知</span>
                </h3>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  <div style={{ backgroundColor: 'var(--surface-sunken)', padding: '12px', borderRadius: '4px', fontSize: '12px', lineHeight: 1.6 }}>
                    <div style={{ fontWeight: 700, color: 'var(--color-brand-deep-slate)', marginBottom: '4px' }}>
                      【題組一實作作業已批核】
                    </div>
                    <p style={{ color: 'var(--text-secondary)', margin: 0 }}>
                      黃老師：「你的跑馬燈與置中排版很標準，但記得在考場檢查圖片 alt 屬性是否有遺漏，這項每漏一張會扣 5 分喔！」
                    </p>
                    <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '6px' }}>2 小時前</div>
                  </div>

                  <div style={{ backgroundColor: 'var(--surface-sunken)', padding: '12px', borderRadius: '4px', fontSize: '12px', lineHeight: 1.6 }}>
                    <div style={{ fontWeight: 700, color: 'var(--color-brand-deep-slate)', marginBottom: '4px' }}>
                      【班級模擬考公告】
                    </div>
                    <p style={{ color: 'var(--text-secondary)', margin: 0 }}>
                      本週六將進行全班「網頁設計丙級第二次聯合模考」，請提前完成工作項目 03 複習。
                    </p>
                    <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '6px' }}>昨天</div>
                  </div>
                </div>
              </GlassCard>

              {/* Study Streak & Motivation */}
              <GlassCard interactive={false} style={{ padding: '24px' }}>
                <h4 style={{ fontSize: '14px', fontWeight: 700, marginBottom: '10px' }}>
                  今日推薦學習任務
                </h4>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '13px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <CheckCircle2 size={16} color="#2E7D32" />
                    <span>完成 10 題 CSS 盒模型錯題複習</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <div style={{ width: '16px', height: '16px', borderRadius: '50%', border: '2px solid var(--border-default)' }} />
                    <span>在沙盒演練題組二「運動廣場圖文切換」</span>
                  </div>
                </div>
              </GlassCard>
            </aside>
          </div>
          )}

          {activeTab === 'classroom' && (
            <div className="ctk-grid-2-responsive" style={{ gap: '24px', alignItems: 'start' }}>
              <div className="card" style={{ padding: '24px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
                  <h3 style={{ fontSize: '16px', fontWeight: 700, margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <ClipboardList size={18} color="var(--color-brand-deep-slate)" />
                    <span>班級作業與檢定任務 ({myAssignments.length})</span>
                  </h3>
                  <span className="badge badge-slate" style={{ fontSize: '10px' }}>
                    PostgreSQL 17
                  </span>
                </div>
                {myAssignments.length === 0 ? (
                  <div style={{ backgroundColor: 'var(--surface-sunken)', padding: '18px', borderRadius: '6px', fontSize: '13px', lineHeight: 1.7, color: 'var(--text-secondary)' }}>
                    目前無待完成的班級指派作業。教師指派全真模擬考或術科題組後將自動顯示於此。
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    {myAssignments.map((a) => {
                      const isOverdue = new Date(a.deadline).getTime() < Date.now();
                      return (
                        <div
                          key={a.id}
                          style={{
                            backgroundColor: 'var(--surface-sunken)',
                            padding: '14px',
                            borderRadius: '8px',
                            border: '1px solid var(--border-subtle)',
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px', gap: '8px' }}>
                            <strong style={{ fontSize: '14px', color: 'var(--color-brand-charcoal)' }}>{a.title}</strong>
                            <span className="badge badge-gold" style={{ fontSize: '11px' }}>
                              {a.type === 'MOCK_EXAM' ? '學科模擬考' : '術科實作'}
                            </span>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', color: 'var(--text-muted)', marginBottom: '10px' }}>
                            <span>班級：{a.class?.name || '所屬班級'}</span>
                            <span style={{ color: isOverdue ? '#DC2626' : 'inherit' }}>
                              及格門檻：{a.passingScore} 分 {isOverdue ? '(已逾期)' : ''}
                            </span>
                          </div>
                          <button
                            type="button"
                            className={`btn ${a.submission?.isCompleted ? 'btn-outline' : 'btn-primary'} btn-xs`}
                            onClick={() => {
                              if (a.type === 'MOCK_EXAM') {
                                navigate(`#mock-exam?assignmentId=${encodeURIComponent(a.id)}`);
                              } else {
                                goToStudentPractical(1, 'home');
                              }
                            }}
                          >
                            {a.submission?.isCompleted ? '再次練習' : '立即前往'}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                <div className="card" style={{ padding: '24px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
                    <h3 style={{ fontSize: '16px', fontWeight: 700, margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <Users size={18} color="var(--color-brand-deep-slate)" />
                      <span>已加入班級 ({dashboardData ? dashboardData.enrolledClasses.length : enrolledClasses.length})</span>
                    </h3>
                    <button
                      type="button"
                      className="btn btn-outline btn-xs"
                      onClick={() => setIsJoinClassOpen(true)}
                    >
                      管理 / 加入
                    </button>
                  </div>
                  <p className="text-pretty" style={{ fontSize: '13px', color: 'var(--text-secondary)', lineHeight: 1.7, margin: 0 }}>
                    加入教師提供的 6 位數班級代碼後，可接收班級專屬公告、模擬考指派與術科回饋。
                  </p>
                </div>

                <div className="card" style={{ padding: '24px' }}>
                  <h3 style={{ fontSize: '16px', fontWeight: 700, marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Bell size={18} color="var(--color-brand-gold)" />
                    <span>指導教師回饋與班級公告</span>
                  </h3>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '13px', color: 'var(--text-secondary)' }}>
                    <div style={{ backgroundColor: 'var(--surface-sunken)', padding: '12px', borderRadius: '6px' }}>
                      <strong>【題組一實作建議】</strong> 請注意圖片 alt 屬性與 iframe target 名稱一致性檢查。
                    </div>
                    <div style={{ backgroundColor: 'var(--surface-sunken)', padding: '12px', borderRadius: '6px' }}>
                      <strong>【班級學習提醒】</strong> 建議完成工作項目 03 複習後進行 80 題計時模擬測驗。
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'shortcuts' && (
            <div className="ctk-grid-3-responsive" style={{ gap: '18px' }}>
              {[
                {
                  title: '學科題庫練習 (1,124 題)',
                  desc: '含 605 題專業學科與 519 題共同科目，支援 6 段詳解與 PDF 原題頁碼對照。',
                  actionLabel: '進入學科練習',
                  onClick: () => goToTheoryPractice('web-design-c'),
                  icon: BookOpen,
                },
                {
                  title: '五大術科實作沙盒',
                  desc: '演練 104301～104305 題組切版、即時預覽與 35 項考場靜態規範查核。',
                  actionLabel: '開啟術科實作',
                  onClick: () => goToStudentPractical(1, 'home'),
                  icon: Code2,
                },
                {
                  title: '80 題全真模擬考',
                  desc: '依工作項目權重分層抽題，提供 100／60 分鐘倒數與完整考後複盤。',
                  actionLabel: '開始模擬測驗',
                  onClick: () => goToMockExam('web-design-c'),
                  icon: FileCheck,
                },
                {
                  title: '個人學習歷程中心',
                  desc: '檢視弱點四軸雷達圖、模擬考分數趨勢與艾賓浩斯錯題複習排程。',
                  actionLabel: '查看學習數據',
                  onClick: goToLearningProgress,
                  icon: Award,
                },
                {
                  title: '互動遊戲與邏輯挑戰',
                  desc: '透過 Code Puzzle、CSS 切版與限時問答鞏固 HTML5 與 CSS3 記憶。',
                  actionLabel: '前往遊戲中心',
                  onClick: goToGameCenter,
                  icon: Gamepad2,
                },
                {
                  title: 'AI 學習分析師',
                  desc: '喚醒站內 RAG ＋ 蘇格拉底學習助教，針對錯題與弱點進行四階引導分析。',
                  actionLabel: '開啟 AI 助教',
                  onClick: () =>
                    window.dispatchEvent(
                      new CustomEvent('ctk:open-ai-assistant', { detail: { role: 'LEARNING_ANALYST' } })
                    ),
                  icon: Sparkles,
                },
              ].map((shortcut) => {
                const IconComp = shortcut.icon;
                return (
                  <SpotlightCard key={shortcut.title} className="card ctk-glass-card" style={{ padding: '22px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <span className="icon-box icon-box-md" style={{ backgroundColor: 'var(--color-brand-ice-slate)', color: 'var(--color-brand-deep-slate)' }}>
                        <IconComp size={18} />
                      </span>
                      <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 700, color: 'var(--color-brand-charcoal)' }}>
                        {shortcut.title}
                      </h3>
                    </div>
                    <p className="text-pretty" style={{ margin: 0, fontSize: '13px', color: 'var(--text-secondary)', lineHeight: 1.65 }}>
                      {shortcut.desc}
                    </p>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      style={{ marginTop: 'auto', alignSelf: 'flex-start' }}
                      onClick={shortcut.onClick}
                    >
                      {shortcut.actionLabel}
                    </button>
                  </SpotlightCard>
                );
              })}
            </div>
          )}
        </div>

        <StudentClassJoinModal
          isOpen={isJoinClassOpen}
          onClose={() => setIsJoinClassOpen(false)}
          userId={userId}
        />
        {!hasShellProfileModal && (
          <ProfileSettingsModal
            isOpen={isProfileOpen}
            user={user}
            onClose={() => setIsProfileOpen(false)}
            onProfileUpdated={async () => {
              const fresh = await refreshUser({ silent: true });
              dispatchProfileUpdatedEvent(fresh);
              await fetchStudentDashboard({ silent: true, preserveExistingOnError: true });
            }}
          />
        )}
      </main>

      <Footer />
    </div>
  );
};
