import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Clock,
  CheckCircle2,
  XCircle,
  FileCheck,
  RotateCcw,
  Sparkles,
  ArrowRight,
  BookOpen,
  Award,
  AlertCircle,
  Flag,
  ChevronLeft,
  ChevronRight,
  BarChart2,
  TrendingUp,
  LayoutDashboard,
  Database,
  Grid3X3,
} from 'lucide-react';
import { Navbar } from '../../components/Navbar';
import { Footer } from '../../components/Footer';
import { GlassSurface, GlassCard, GlassPanel, GlassButton } from '../../components/common';
import {
  BottomSheet,
  ConfettiBurst,
  HoldToConfirmButton,
  NumberSlam,
  SlideToConfirm,
} from '../../components/motion';
import { useAuth } from '../../context/AuthContext';
import { useNavigation } from '../../context/NavigationContext';
import { examApi, GeneratedExamResponse } from '../../services/api';
import { useStudyTimer } from '../../hooks/useStudyTimer';
import { usePrefersReducedMotion } from '../../utils/motion';
import { StructuredExplanationCard } from '../../components/exam/StructuredExplanationCard';
import { buildNinePartExplanation } from '../../utils/structuredExplanation';
import {
  getCachedDeepExplanationById,
  loadOfficialSectionExplanationsAsync,
} from '../../data/questionBankAdapter';
import {
  MockExamSession,
  MockExamDurationMode,
  MockExamTopicScope,
  MockExamQuestionTypeFilter,
  createMockExamSession,
  getActiveMockExam,
  saveActiveMockExam,
  evaluateMockExam,
  calculateRemainingSeconds,
  syncMockExamWrongQuestions,
  clearActiveMockExam,
  getMockExamHistory,
  saveMockExamToHistory,
  getLastFirstQuestionId,
  saveLastFirstQuestionId,
} from '../../utils/mockExamStorage';
import { ALL_OFFICIAL_THEORY_QUESTIONS } from '../../data/questionBankAdapter';

const SESSION_EXAM_VIEW_KEY = 'ctk_mock_in_exam_view';

function setExamRoomActiveFlag(active: boolean) {
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) return;
    if (active) {
      window.sessionStorage.setItem(SESSION_EXAM_VIEW_KEY, '1');
    } else {
      window.sessionStorage.removeItem(SESSION_EXAM_VIEW_KEY);
    }
  } catch {
    // Ignore sessionStorage restrictions
  }
}

interface MockExamPageProps {
  onOpenTeacherApply?: () => void;
}

function mapApiExamToSession(
  data: GeneratedExamResponse,
  userId: string,
  mode: MockExamDurationMode,
  strategy: 'stratified' | 'random',
): MockExamSession {
  const startedAt = new Date(data.startedAt);
  const durationMins = data.timeLimitMinutes || (mode === 'official_100' ? 100 : 60);
  const expires = data.expiresAt
    ? new Date(data.expiresAt)
    : new Date(startedAt.getTime() + durationMins * 60 * 1000);

  const mappedQuestions = data.questions.map((q) => {
    const secCode = (q.subject.code.split('-')[1] || '01') as '01' | '02' | '03' | '04';
    const presentedOptions = q.options.map((opt, idx) => ({
      optionId: opt.optionId || `${q.id}::opt::${opt.key}`,
      displayLabel: opt.displayLabel || opt.key || String.fromCharCode(65 + idx),
      key: opt.displayLabel || opt.key || String.fromCharCode(65 + idx),
      text: opt.text,
    }));
    return {
      id: q.id,
      officialNumber: q.officialNumber,
      officialSection: secCode,
      sectionName: q.subject.title,
      category: q.subject.title,
      question: q.questionText,
      codeSnippet: q.codeSnippet || undefined,
      questionType: q.questionType || 'SINGLE_CHOICE',
      difficulty: (q.difficulty.toLowerCase() as any) || 'medium',
      options: presentedOptions.map((o) => ({ key: o.displayLabel as any, text: o.text })),
      presentedOptions,
      correctAnswer: 'A' as const, // Hidden until server submission
      explanation: '',
      officialPage: 1,
      isVerified: true,
      hasDetailedExplanation: true,
    };
  });

  return {
    schemaVersion: 2,
    sessionId: `exam_${data.attemptId}`,
    attemptId: data.attemptId,
    randomSeed: data.randomSeed,
    paperTitle: data.paperTitle,
    paperVersionId: data.paperVersionId ?? null,
    sourceVersionLabel: data.sourceVersionLabel ?? null,
    assignmentId: data.assignmentId ?? null,
    pointsPerQuestion: data.pointsPerQuestion ?? 1.25,
    passingScore: data.passingScore ?? 60,
    isLiveDatabase: true,
    userId: userId && userId.trim() !== '' ? userId.trim() : 'guest-anonymous',
    mode,
    strategy,
    durationMinutes: durationMins,
    startedAt: startedAt.toISOString(),
    expiresAt: expires.toISOString(),
    questions: mappedQuestions,
    answers: data.draftAnswers || {},
    markedForReview: data.draftMarked || {},
    isSubmitted: false,
  };
}

export const MockExamPage: React.FC<MockExamPageProps> = ({ onOpenTeacherApply }) => {
  const { user, isLoading: authLoading, openAuth } = useAuth();
  const { goToHome, goToCertifications, goToTheoryPractice, goToStudentDashboard, goToLearningProgress, route } = useNavigation();

  const userId = user?.id || 'guest-anonymous';

  // Config options for pre-exam setup (never auto-start exam until user clicks Start)
  const [selectedDuration, setSelectedDuration] = useState<MockExamDurationMode>('official_100');
  const [selectedStrategy, setSelectedStrategy] = useState<'stratified' | 'random'>('stratified');
  const [selectedTopicScope, setSelectedTopicScope] = useState<MockExamTopicScope>('all');
  const [selectedQuestionCount, setSelectedQuestionCount] = useState<80 | 40 | 20>(80);
  const [selectedQuestionType, setSelectedQuestionType] = useState<MockExamQuestionTypeFilter>('single_choice');
  const [shuffleOptions, setShuffleOptions] = useState<boolean>(true);

  const selectedDurationMinutes = selectedDuration === 'official_100' ? 100 : selectedDuration === 'practice_60' ? 60 : 30;
  const scopedAvailableCount = useMemo(() => {
    if (selectedTopicScope === 'all') return ALL_OFFICIAL_THEORY_QUESTIONS.length;
    return ALL_OFFICIAL_THEORY_QUESTIONS.filter((q) => q.officialSection === selectedTopicScope).length;
  }, [selectedTopicScope]);
  const effectivePreviewCount = Math.min(selectedQuestionCount, scopedAvailableCount);

  // Exam session state (MUST stay null on entry until explicit user action)
  const [session, setSession] = useState<MockExamSession | null>(null);

  // Track active study time during mock exam
  useStudyTimer({ moduleType: 'MOCK_EXAM', enabled: Boolean(session && !session.isSubmitted) });
  const [activeQuestionIdx, setActiveQuestionIdx] = useState<number>(0);
  const [secondsRemaining, setSecondsRemaining] = useState<number>(6000);
  const [showConfirmModal, setShowConfirmModal] = useState<boolean>(false);
  const [reviewFilter, setReviewFilter] = useState<'all' | 'wrong' | 'unanswered'>('all');
  const [syncedWrongCount, setSyncedWrongCount] = useState<number | null>(null);
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [examErrorMsg, setExamErrorMsg] = useState<string | null>(null);
  const [resumableSession, setResumableSession] = useState<MockExamSession | null>(null);
  const [isMobilePaletteOpen, setIsMobilePaletteOpen] = useState<boolean>(false);
  const [, setLazyExamExpTick] = useState<number>(0);
  const prefersReducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    if (!session?.isSubmitted) return;
    let active = true;
    void Promise.all(['01', '02', '03', '04'].map((sec) => loadOfficialSectionExplanationsAsync(sec))).then(() => {
      if (active) setLazyExamExpTick((v) => v + 1);
    });
    return () => {
      active = false;
    };
  }, [session?.isSubmitted]);

  const drawFreshExamSession = useCallback(
    async (
      modeVal: MockExamDurationMode,
      strategyVal: 'stratified' | 'random',
      avoidFirstId?: string,
      opts?: {
        topicScope?: MockExamTopicScope;
        questionCount?: number;
        questionType?: MockExamQuestionTypeFilter;
        shuffleOptions?: boolean;
      }
    ): Promise<MockExamSession> => {
      const effectiveAvoidId = avoidFirstId || getLastFirstQuestionId(userId);
      const topicScope = opts?.topicScope ?? 'all';
      const questionCount = opts?.questionCount ?? 80;
      const shouldShuffleOpts = opts?.shuffleOptions ?? true;
      const usesOfficialServerProfile =
        topicScope === 'all' &&
        questionCount === 80 &&
        shouldShuffleOpts &&
        (modeVal === 'official_100' || modeVal === 'practice_60');

      if (usesOfficialServerProfile) {
        try {
          const res = await examApi.generateExam({
            mode: modeVal,
            strategy: strategyVal,
            excludeFirstQuestionId: effectiveAvoidId,
          });
          if (res.success && res.data?.questions && res.data.questions.length > 0) {
            const mapped = mapApiExamToSession(res.data, userId, modeVal, strategyVal);
            saveActiveMockExam(mapped);
            saveLastFirstQuestionId(userId, mapped.questions[0]?.id);
            return mapped;
          }
        } catch (err) {
          console.warn('[MockExam] Online paper generation failed, using local offline generator:', err);
        }
      }

      const offlineSession = createMockExamSession(userId, modeVal, strategyVal, effectiveAvoidId, {
        questionCount,
        topicScope,
        shuffleOptions: shouldShuffleOpts,
        questionType: opts?.questionType,
        durationMinutes: modeVal === 'official_100' ? 100 : modeVal === 'practice_60' ? 60 : 30,
      });
      saveLastFirstQuestionId(userId, offlineSession.questions[0]?.id);
      return offlineSession;
    },
    [userId]
  );

  // Restore Pre-Exam Setup on mount/route entry (NEVER auto-enter exam room or auto-start timer without explicit click)
  useEffect(() => {
    if (authLoading) return;
    let cancelled = false;

    async function initPreExamSetup() {
      setExamErrorMsg(null);
      setExamRoomActiveFlag(false);
      const rawHash = route.hash || window.location.hash || '';
      const qIdx = rawHash.indexOf('?');
      const params = qIdx >= 0 ? new URLSearchParams(rawHash.slice(qIdx + 1)) : null;
      const assignmentId = params?.get('assignmentId') || undefined;
      const paperVersionId = params?.get('paperVersionId') || undefined;
      const examPaperId = params?.get('examPaperId') || undefined;

      // Explicit assigned teacher exam launch via deep link query params
      if (user?.id && (assignmentId || paperVersionId || examPaperId)) {
        setIsGenerating(true);
        try {
          const genRes = await examApi.generateExam({
            mode: 'official_100',
            strategy: 'stratified',
            assignmentId,
            paperVersionId,
            examPaperId,
          });
          if (!cancelled && genRes.success && genRes.data) {
            const restored = mapApiExamToSession(genRes.data, userId, 'official_100', 'stratified');
            saveActiveMockExam(restored);
            saveLastFirstQuestionId(userId, restored.questions[0]?.id);
            setExamRoomActiveFlag(true);
            setResumableSession(null);
            setSession(restored);
            setSecondsRemaining(calculateRemainingSeconds(restored));
            setIsGenerating(false);
            return;
          }
        } catch (err: any) {
          if (!cancelled) {
            setExamErrorMsg(err?.message || '無法開啟指定測驗試卷');
          }
        } finally {
          if (!cancelled) setIsGenerating(false);
        }
      }

      // Always land on Pre-Exam Setup Screen; surface resumable banner ONLY if prior unfinished work has progress
      let candidateSession: MockExamSession | null = null;
      if (user?.id) {
        try {
          const activeRes = await examApi.getActiveAttempt();
          if (!cancelled && activeRes.success && activeRes.data) {
            const localCached = getActiveMockExam(userId);
            const restored = mapApiExamToSession(activeRes.data, userId, 'official_100', 'stratified');
            if (localCached && localCached.attemptId === restored.attemptId && !localCached.isSubmitted) {
              restored.answers = { ...restored.answers, ...localCached.answers };
              restored.markedForReview = { ...restored.markedForReview, ...localCached.markedForReview };
            }
            candidateSession = restored;
          }
        } catch {
          // Graceful fallback to local cache if API unavailable
        }
      }

      if (!candidateSession) {
        candidateSession = getActiveMockExam(userId);
      }

      if (cancelled) return;

      if (candidateSession && !candidateSession.isSubmitted) {
        const answeredCountInCandidate = Object.values(candidateSession.answers || {}).filter(
          (v) => String(v || '').trim() !== ''
        ).length;
        const markedCountInCandidate = Object.values(candidateSession.markedForReview || {}).filter(Boolean).length;
        const hasRealProgress = answeredCountInCandidate > 0 || markedCountInCandidate > 0;

        if (hasRealProgress) {
          setResumableSession(candidateSession);
          setSession(null);
          return;
        }
      }

      if (candidateSession?.isSubmitted || (candidateSession && !candidateSession.isSubmitted)) {
        const prevFirstId = candidateSession.questions[0]?.id || getLastFirstQuestionId(userId);
        if (prevFirstId) saveLastFirstQuestionId(userId, prevFirstId);
        clearActiveMockExam(userId);
      }

      setResumableSession(null);
      setSession(null);
    }

    void initPreExamSetup();
    return () => {
      cancelled = true;
      setExamRoomActiveFlag(false);
    };
  }, [authLoading, userId, user?.id, route.hash]);

  const formatTime = (secs: number) => {
    const h = Math.floor(secs / 3600);
    const m = Math.floor((secs % 3600) / 60);
    const s = secs % 60;
    if (h > 0) {
      return `${h}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
    }
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const handleStartExam = async () => {
    setIsGenerating(true);
    setExamErrorMsg(null);
    const avoidFirstId =
      resumableSession?.questions[0]?.id ||
      session?.questions[0]?.id ||
      getLastFirstQuestionId(userId);
    clearActiveMockExam(userId);
    const newSession = await drawFreshExamSession(selectedDuration, selectedStrategy, avoidFirstId, {
      topicScope: selectedTopicScope,
      questionCount: selectedQuestionCount,
      questionType: selectedQuestionType,
      shuffleOptions,
    });
    setResumableSession(null);
    setSession(newSession);
    setActiveQuestionIdx(0);
    setSecondsRemaining(calculateRemainingSeconds(newSession));
    setShowConfirmModal(false);
    setSyncedWrongCount(null);
    setExamRoomActiveFlag(true);
    setIsGenerating(false);
  };

  const handleResumePreviousExam = () => {
    if (!resumableSession) return;
    saveActiveMockExam(resumableSession);
    setSession(resumableSession);
    setResumableSession(null);
    setActiveQuestionIdx(0);
    setSecondsRemaining(calculateRemainingSeconds(resumableSession));
    setExamRoomActiveFlag(true);
  };

  const handleSelectOption = (questionId: string, optionId: string, questionType = 'SINGLE_CHOICE') => {
    if (!session || session.isSubmitted) return;

    let nextValue = optionId;
    if (questionType === 'MULTIPLE_CHOICE') {
      const currentTokens = (session.answers[questionId] || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const exists = currentTokens.includes(optionId);
      const updated = exists
        ? currentTokens.filter((id) => id !== optionId)
        : [...currentTokens, optionId];
      nextValue = updated.sort().join(',');
    }

    const updatedAnswers = { ...session.answers };
    if (nextValue) {
      updatedAnswers[questionId] = nextValue;
    } else {
      delete updatedAnswers[questionId];
    }

    const updatedSession: MockExamSession = {
      ...session,
      answers: updatedAnswers,
    };
    setSession(updatedSession);
    saveActiveMockExam(updatedSession);

    if (session.attemptId && session.isLiveDatabase && user?.id) {
      void examApi.saveDraftProgress(session.attemptId, {
        answers: { [questionId]: nextValue },
      }).catch(() => {});
    }
  };

  const handleToggleMarkReview = (questionId: string) => {
    if (!session || session.isSubmitted) return;
    const currentMarked = !!session.markedForReview[questionId];
    const nextMarkedVal = !currentMarked;
    const updatedMarked = { ...session.markedForReview, [questionId]: nextMarkedVal };
    const updatedSession: MockExamSession = {
      ...session,
      markedForReview: updatedMarked,
    };
    setSession(updatedSession);
    saveActiveMockExam(updatedSession);

    if (session.attemptId && session.isLiveDatabase && user?.id) {
      void examApi.saveDraftProgress(session.attemptId, {
        markedForReview: { [questionId]: nextMarkedVal },
      }).catch(() => {});
    }
  };

  const handleSubmitExam = useCallback(async () => {
    if (!session || isSubmitting) return;
    setShowConfirmModal(false);
    setIsSubmitting(true);

    if (session.attemptId && session.isLiveDatabase) {
      try {
        const durationSecs = Math.max(0, session.durationMinutes * 60 - secondsRemaining);
        const res = await examApi.submitExam(session.attemptId, {
          answers: session.answers,
          durationSeconds: durationSecs,
        });

        if (res.success && res.data) {
          const report = res.data;
          const snapshotMap = new Map(report.snapshots.map((s) => [s.questionId, s]));
          const updatedQuestions = session.questions.map((q) => {
            const snap = snapshotMap.get(q.id);
              if (snap) {
                return {
                  ...q,
                  officialNumber: snap.officialNumber ?? q.officialNumber,
                  subjectCode: snap.subjectCode ?? q.subjectCode,
                  subjectTitle: snap.subjectTitle ?? q.sectionName,
                  chapter: snap.chapter ?? null,
                  categoryTag: snap.categoryTag ?? null,
                  sourceName: snap.sourceName ?? q.sourceDoc ?? null,
                  explanationStatus: snap.explanationStatus ?? null,
                  structuredExplanation: snap.structuredExplanation ?? null,
                  questionType: snap.questionType || q.questionType,
                  presentedOptions: snap.options.map((opt, idx) => ({
                    optionId: opt.optionId || `${q.id}::opt::${opt.key}`,
                    displayLabel: opt.displayLabel || String.fromCharCode(65 + idx),
                    key: opt.key,
                    originalKey: opt.originalKey || opt.key,
                    text: opt.text,
                  })),
                  correctOptionIds: snap.correctOptionIds || [],
                  selectedOptionIds: snap.selectedOptionIds || [],
                  correctAnswer: (snap.correctAnswer || 'A') as any,
                  explanation: snap.explanation || '',
                };
              }
            return q;
          });

          const breakdownMap: Record<string, any> = {};
          report.sectionBreakdown.forEach((sec) => {
            breakdownMap[sec.sectionCode] = {
              sectionId: sec.sectionCode,
              sectionName: sec.sectionTitle,
              total: sec.total,
              correct: sec.correct,
              percentage: sec.percentage,
            };
          });

          const evaluated: MockExamSession = {
            ...session,
            questions: updatedQuestions,
            isSubmitted: true,
            submittedAt: report.submittedAt,
            score: report.score,
            correctCount: report.correctCount,
            wrongCount: report.wrongCount,
            unansweredCount: report.unansweredCount,
            isPassed: report.isPassed,
            sectionBreakdown: breakdownMap,
            wrongSynced: true,
          };

          setSession(evaluated);
          saveActiveMockExam(evaluated);
          saveMockExamToHistory(evaluated);
          setExamRoomActiveFlag(false);
          const synced = syncMockExamWrongQuestions(userId, evaluated);
          setSyncedWrongCount(synced);
          setIsSubmitting(false);
          return;
        }
      } catch (err) {
        console.warn('[MockExam] Online submit failed, falling back to local scoring:', err);
      }
    }

    // Local evaluation fallback
    const evaluated = evaluateMockExam(session);
    setSession(evaluated);
    setExamRoomActiveFlag(false);
    const synced = syncMockExamWrongQuestions(userId, evaluated);
    setSyncedWrongCount(synced);
    setIsSubmitting(false);
  }, [session, userId, secondsRemaining, isSubmitting]);

  // Countdown timer based on actual expiry time
  useEffect(() => {
    if (!session || session.isSubmitted) return;

    const interval = setInterval(() => {
      const remaining = calculateRemainingSeconds(session);
      setSecondsRemaining(remaining);

      if (remaining <= 0) {
        clearInterval(interval);
        // Time is up: auto-submit
        handleSubmitExam();
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [session, handleSubmitExam]);

  const handleResetExam = () => {
    const prevFirstId = session?.questions[0]?.id || getLastFirstQuestionId(userId);
    if (prevFirstId) saveLastFirstQuestionId(userId, prevFirstId);
    clearActiveMockExam(userId);
    setExamRoomActiveFlag(false);
    setResumableSession(null);
    setSession(null);
    setActiveQuestionIdx(0);
    setSyncedWrongCount(null);
    setIsMobilePaletteOpen(false);
  };

  // Metrics calculation
  const totalQuestions = session?.questions.length || 80;
  const answeredCount = session ? Object.keys(session.answers).length : 0;
  const currentQ = session?.questions[activeQuestionIdx];
  const isCurrentMarked = currentQ ? !!session?.markedForReview[currentQ.id] : false;

  // Review filtered list
  const filteredReviewQuestions = useMemo(() => {
    if (!session || !session.isSubmitted) return [];
    return session.questions.filter((q) => {
      const userAns = session.answers[q.id];
      const presented = q.presentedOptions || [];
      const optById = new Map(presented.map((o) => [o.optionId, o]));
      const tokens = userAns ? userAns.split(',').map((s) => s.trim()).filter(Boolean) : [];
      const resolvedCanonical = tokens
        .map((t) => optById.get(t)?.originalKey || t.toUpperCase())
        .sort()
        .join(',');
      const expectedCanonical = String(q.correctAnswer || '')
        .split(',')
        .map((s) => s.trim().toUpperCase())
        .filter(Boolean)
        .sort()
        .join(',');
      const isRight = Boolean(userAns && resolvedCanonical === expectedCanonical);

      if (reviewFilter === 'wrong') {
        return Boolean(userAns) && !isRight;
      }
      if (reviewFilter === 'unanswered') {
        return !userAns;
      }
      return true;
    });
  }, [session, reviewFilter]);

  // Exam history count
  const examHistory = useMemo(() => getMockExamHistory(userId), [userId, session?.isSubmitted]);

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', backgroundColor: 'var(--surface-base)' }}>
      <Navbar onOpenAuth={openAuth} onOpenTeacherApply={onOpenTeacherApply} />

      <main style={{ flex: 1, paddingBottom: 'var(--space-16)' }}>
        {/* Header Breadcrumbs & Status Bar */}
        <section style={{ backgroundColor: 'var(--surface-base)', borderBottom: '1px solid var(--border-subtle)', padding: 'var(--space-6) 0' }}>
          <div className="container-workspace">
            <nav className="breadcrumb-nav" aria-label="導覽路徑" style={{ marginBottom: '8px' }}>
              <a href="#hero" onClick={(e) => { e.preventDefault(); goToHome(); }}>首頁</a>
              <span>/</span>
              <a href="#student" onClick={(e) => { e.preventDefault(); goToStudentDashboard(); }}>學生中心</a>
              <span>/</span>
              <a href="#certifications" onClick={(e) => { e.preventDefault(); goToCertifications(); }}>證照中心</a>
              <span>/</span>
              <span style={{ color: 'var(--text-primary)', fontWeight: 600 }}>17300 網頁設計丙級 · 全真模擬測驗</span>
            </nav>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px', flexWrap: 'wrap' }}>
                  <span className="badge badge-gold">官方考綱 605 題全庫模擬</span>
                  <span className="badge badge-neutral">正式規格 80 題單選 · 每題 1.25 分 · 及格 60 分</span>
                </div>
                <h1 className="text-h2" style={{ fontSize: '24px', margin: 0 }}>
                  17300 網頁設計丙級 · 學科全真模擬考場
                </h1>
              </div>

              {/* In-exam Header Timer & Action */}
              {session && !session.isSubmitted && (
                <GlassPanel style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap', padding: '6px 10px' }}>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      backgroundColor: secondsRemaining < 300 ? 'rgba(198, 40, 40, 0.12)' : '#FFFFFF',
                      padding: '8px 16px',
                      borderRadius: 'var(--radius-full)',
                      border: secondsRemaining < 300 ? '1px solid #C62828' : '1px solid var(--border-default)',
                      fontWeight: 700,
                      color: secondsRemaining < 300 ? '#C62828' : 'var(--color-brand-deep-slate)',
                      fontSize: '15px',
                    }}
                  >
                    <Clock size={18} />
                    <span>倒數計時：{formatTime(secondsRemaining)}</span>
                  </div>

                  <GlassButton
                    tone="ivory"
                    className="btn btn-outline btn-sm mock-mobile-palette-trigger"
                    onClick={() => setIsMobilePaletteOpen(true)}
                    data-testid="mock-mobile-palette-btn"
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                  >
                    <Grid3X3 size={15} />
                    <span>快速跳題卡</span>
                  </GlassButton>

                  <GlassButton
                    tone="slate"
                    className="btn btn-primary btn-sm"
                    onClick={() => setShowConfirmModal(true)}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                  >
                    <FileCheck size={16} />
                    <span>交卷結算 ({answeredCount}/{totalQuestions})</span>
                  </GlassButton>
                </GlassPanel>
              )}
            </div>
          </div>
        </section>

        {/* Demo Mode & Official Notice Banner */}
        <div className="container-workspace" style={{ marginTop: '16px' }}>
          <div className="demo-banner">
            <Sparkles size={16} />
            <span>
              <strong>勞動部技能檢定中心官方考綱查證說明：</strong>正式檢定測試時間為 100 分鐘、共 80 題單選題、及格標準為 60 分。本考場題目全數源自 <code>173003A17.pdf</code> 605 題有效題庫，抽題比例採依工作項目題目權重分層抽樣（非官方公告之絕對固定配額，屬模擬考配置）。
            </span>
          </div>
        </div>

        {/* ========================================================================= */}
        {/* VIEW 1: Pre-Exam Welcome Screen                                            */}
        {/* ========================================================================= */}
        {!session && (
          <div className="container-workspace" style={{ marginTop: '28px' }}>
            <GlassSurface variant="surface" padding="12px" style={{ maxWidth: '1080px', margin: '0 auto' }}>
            <div className="card" style={{ padding: '32px', backgroundColor: '#FFFFFF' }}>
              <div
                style={{
                  width: '64px',
                  height: '64px',
                  borderRadius: '50%',
                  backgroundColor: 'var(--surface-sunken)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  margin: '0 auto 16px auto',
                  color: 'var(--color-brand-deep-slate)',
                }}
              >
                <Award size={32} />
              </div>

              <h2 style={{ fontSize: '22px', fontWeight: 700, marginBottom: '8px', textAlign: 'center' }}>
                考前設定｜17300 網頁設計丙級學科全真模擬測驗
              </h2>

              <p style={{ fontSize: '14px', color: 'var(--text-secondary)', lineHeight: 1.8, marginBottom: '20px', textAlign: 'center' }}>
                請先確認本次題目範圍、考試題數、測驗時間與抽題選項。確認後點擊「開始考試」，系統才進行抽卷、題序與選項洗牌並啟動倒數計時。
              </p>

              {/* Dynamic Specs Summary Bar */}
              <div
                data-testid="mock-setup-spec-summary"
                style={{ backgroundColor: 'var(--surface-sunken)', borderRadius: '10px', padding: '14px 18px', marginBottom: '20px', fontSize: '13px', border: '1px solid rgba(217, 210, 196, 0.7)' }}
              >
                <div style={{ fontWeight: 700, marginBottom: '8px', color: 'var(--color-brand-deep-slate)', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                  <span>【本次考場即時規格預覽】</span>
                  <span style={{ color: '#7C663D' }}>
                    實際將抽取 {effectivePreviewCount} 題 · 時限 {selectedDurationMinutes} 分鐘
                  </span>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))', gap: '10px' }}>
                  <div>• 題庫範圍：<strong>{selectedTopicScope === 'all' ? '全範圍 4 項目' : `工作項目 ${selectedTopicScope}`}</strong></div>
                  <div>• 預計題數：<strong>{effectivePreviewCount} 題單選</strong></div>
                  <div>• 每題配分：<strong>{(100 / Math.max(1, effectivePreviewCount)).toFixed(2)} 分</strong></div>
                  <div>• 及格標準：<strong>60.00 分（不倒扣）</strong></div>
                </div>
              </div>

              {examErrorMsg && (
                <div style={{ marginBottom: '18px', padding: '12px 16px', borderRadius: '8px', backgroundColor: '#FEF2F2', border: '1px solid #FCA5A5', color: '#991B1B', fontSize: '13px' }}>
                  <strong>無法開啟指派試卷：</strong>{examErrorMsg}
                </div>
              )}

              {resumableSession && (
                <div
                  data-testid="mock-resume-banner"
                  style={{
                    marginBottom: '20px',
                    padding: '16px 18px',
                    borderRadius: '10px',
                    backgroundColor: '#FFFBEB',
                    border: '1px solid #FCD34D',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '12px',
                    flexWrap: 'wrap',
                    animation: prefersReducedMotion ? 'none' : 'ctkFadeReveal 0.25s ease-out both',
                  }}
                >
                  <div style={{ fontSize: '13px', color: '#78350F', lineHeight: 1.6 }}>
                    <strong style={{ display: 'block', fontSize: '14px', marginBottom: '2px' }}>
                      偵測到尚未交卷的模擬測驗進度（已作答 {Object.keys(resumableSession.answers || {}).length} / {resumableSession.questions.length} 題）
                    </strong>
                    <span>您可以選擇繼續原本未完成的試卷與題序，或依下方設定重新抽取 {effectivePreviewCount} 題全新隨機試卷。</span>
                  </div>
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={handleResumePreviousExam}
                      data-testid="mock-resume-previous-btn"
                    >
                      繼續上次作答
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={handleStartExam}
                      data-testid="mock-discard-start-fresh-btn"
                    >
                      重新抽出全新試卷
                    </button>
                    <HoldToConfirmButton
                      label="長按清除草稿"
                      holdingLabel="長按確認清除..."
                      completedLabel="已清除草稿"
                      holdDurationMs={1000}
                      onConfirm={handleResetExam}
                      testId="mock-draft-hold-reset"
                    />
                  </div>
                </div>
              )}

              {/* Pre-Exam Setup Options (4 Configurable Dimensions) */}
              <div className="ctk-grid-2-responsive" data-testid="mock-pre-exam-setup" style={{ gap: '14px', marginBottom: '26px' }}>
                <GlassCard interactive={false} style={{ padding: '16px' }}>
                  <label style={{ fontSize: '13px', fontWeight: 700, display: 'block', marginBottom: '8px', color: '#26343D' }}>
                    1. 題目範圍：
                  </label>
                  <select
                    aria-label="選擇題目範圍"
                    data-testid="mock-setup-scope-select"
                    className="input"
                    value={selectedTopicScope}
                    onChange={(e) => setSelectedTopicScope(e.target.value as MockExamTopicScope)}
                    style={{ width: '100%', padding: '8px 10px', fontSize: '13px', borderRadius: '8px', border: '1px solid var(--border-default)', marginBottom: '10px', backgroundColor: '#FFFFFF' }}
                  >
                    <option value="all">全範圍官方題庫（工作項目 01～04 · {ALL_OFFICIAL_THEORY_QUESTIONS.length} 題）</option>
                    <option value="01">工作項目 01：作業準備</option>
                    <option value="02">工作項目 02：應用軟體安裝及使用</option>
                    <option value="03">工作項目 03：系統軟體安裝及使用</option>
                    <option value="04">工作項目 04：資訊及安全</option>
                  </select>
                  <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                    選定範圍可用試題：{scopedAvailableCount} 題
                  </div>
                </GlassCard>

                <GlassCard interactive={false} style={{ padding: '16px' }}>
                  <label style={{ fontSize: '13px', fontWeight: 700, display: 'block', marginBottom: '8px', color: '#26343D' }}>
                    2. 考試題數：
                  </label>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '7px' }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', cursor: 'pointer' }}>
                      <input
                        type="radio"
                        name="questionCount"
                        checked={selectedQuestionCount === 80}
                        onChange={() => setSelectedQuestionCount(80)}
                      />
                      <span><strong>80 題</strong>（官方正式檢定題數 · 1.25 分/題）</span>
                    </label>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', cursor: 'pointer' }}>
                      <input
                        type="radio"
                        name="questionCount"
                        checked={selectedQuestionCount === 40}
                        onChange={() => setSelectedQuestionCount(40)}
                      />
                      <span><strong>40 題</strong>（中階半程模擬 · 2.5 分/題）</span>
                    </label>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', cursor: 'pointer' }}>
                      <input
                        type="radio"
                        name="questionCount"
                        checked={selectedQuestionCount === 20}
                        onChange={() => setSelectedQuestionCount(20)}
                      />
                      <span><strong>20 題</strong>（快速精選檢核 · 5.0 分/題）</span>
                    </label>
                  </div>
                </GlassCard>

                <GlassCard interactive={false} style={{ padding: '16px' }}>
                  <label style={{ fontSize: '13px', fontWeight: 700, display: 'block', marginBottom: '8px', color: '#26343D' }}>
                    3. 考試時間配置：
                  </label>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '7px' }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', cursor: 'pointer' }}>
                      <input
                        type="radio"
                        name="duration"
                        checked={selectedDuration === 'official_100'}
                        onChange={() => setSelectedDuration('official_100')}
                      />
                      <span><strong>100 分鐘</strong>（官方標準檢定時限）</span>
                    </label>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', cursor: 'pointer' }}>
                      <input
                        type="radio"
                        name="duration"
                        checked={selectedDuration === 'practice_60'}
                        onChange={() => setSelectedDuration('practice_60')}
                      />
                      <span><strong>60 分鐘</strong>（高效自修速測模式）</span>
                    </label>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', cursor: 'pointer' }}>
                      <input
                        type="radio"
                        name="duration"
                        checked={selectedDuration === 'sprint_30'}
                        onChange={() => setSelectedDuration('sprint_30')}
                      />
                      <span><strong>30 分鐘</strong>（重點衝刺演練）</span>
                    </label>
                  </div>
                </GlassCard>

                <GlassCard interactive={false} style={{ padding: '16px' }}>
                  <label style={{ fontSize: '13px', fontWeight: 700, display: 'block', marginBottom: '8px', color: '#26343D' }}>
                    4. 題目類型與抽題選項：
                  </label>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '7px' }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', cursor: 'pointer' }}>
                      <input
                        type="radio"
                        name="strategy"
                        checked={selectedStrategy === 'stratified'}
                        onChange={() => setSelectedStrategy('stratified')}
                      />
                      <span><strong>分層權重抽樣</strong>（依 4 大工作項目比例）</span>
                    </label>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', cursor: 'pointer' }}>
                      <input
                        type="radio"
                        name="strategy"
                        checked={selectedStrategy === 'random'}
                        onChange={() => setSelectedStrategy('random')}
                      />
                      <span><strong>指定範圍全隨機抽題</strong></span>
                    </label>
                    <div style={{ display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'wrap', paddingTop: '4px', borderTop: '1px dashed rgba(217, 210, 196, 0.7)' }}>
                      <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12.5px', cursor: 'pointer' }}>
                        <input
                          type="checkbox"
                          checked={shuffleOptions}
                          onChange={(e) => setShuffleOptions(e.target.checked)}
                        />
                        <span>選項亂數重排</span>
                      </label>
                      <select
                        aria-label="題目類型"
                        value={selectedQuestionType}
                        onChange={(e) => setSelectedQuestionType(e.target.value as MockExamQuestionTypeFilter)}
                        style={{ padding: '4px 8px', fontSize: '12px', borderRadius: '6px', border: '1px solid var(--border-default)', backgroundColor: '#FFFFFF' }}
                      >
                        <option value="single_choice">題型：官方單選題</option>
                        <option value="all_types">題型：全收錄題型</option>
                      </select>
                    </div>
                  </div>
                </GlassCard>
              </div>

              {/* Action Buttons */}
              <div style={{ display: 'flex', justifyContent: 'center', gap: '16px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  data-testid="mock-start-exam-btn"
                  className="btn btn-primary btn-lg"
                  onClick={handleStartExam}
                  disabled={isGenerating}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', opacity: isGenerating ? 0.7 : 1 }}
                >
                  {isGenerating ? (
                    <>
                      <span>題庫抽卷中...</span>
                      <Sparkles size={18} className="animate-spin" />
                    </>
                  ) : (
                    <>
                      <span>開始考試（抽取 {effectivePreviewCount} 題 · {selectedDurationMinutes} 分鐘）</span>
                      <ArrowRight size={18} />
                    </>
                  )}
                </button>
                <button
                  type="button"
                  className="btn btn-outline btn-lg"
                  onClick={() => goToTheoryPractice('web-design-c')}
                >
                  <BookOpen size={18} />
                  <span>前往章節練習</span>
                </button>
              </div>

              {/* Past history quick summary */}
              {examHistory.length > 0 && (
                <div style={{ marginTop: '32px', borderTop: '1px solid var(--border-subtle)', paddingTop: '20px' }}>
                  <h4 style={{ fontSize: '14px', fontWeight: 700, marginBottom: '10px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <TrendingUp size={16} />
                    <span>本機過往測驗紀錄 (最近 {examHistory.length} 場)</span>
                  </h4>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {examHistory.slice(0, 3).map((item, idx) => (
                      <div
                        key={item.sessionId || idx}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          padding: '10px 14px',
                          backgroundColor: 'var(--surface-sunken)',
                          borderRadius: '6px',
                          fontSize: '12px',
                        }}
                      >
                        <div>
                          <strong>{new Date(item.startedAt).toLocaleDateString()} {new Date(item.startedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</strong>
                          <span style={{ marginLeft: '8px', color: 'var(--text-muted)' }}>
                            ({item.durationMinutes || (item.mode === 'official_100' ? 100 : item.mode === 'practice_60' ? 60 : 30)} 分鐘 · {item.questions?.length || 80} 題 · {item.strategy === 'stratified' ? '分層' : '隨機'})
                          </span>
                        </div>
                        <div>
                          <span style={{ fontWeight: 700, color: item.isPassed ? '#2E7D32' : '#C62828', fontSize: '14px', marginRight: '12px' }}>
                            {item.score} 分
                          </span>
                          <span className={`badge ${item.isPassed ? 'badge-primary' : 'badge-neutral'}`} style={{ fontSize: '11px' }}>
                            {item.isPassed ? '及格' : '未達標'}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
            </GlassSurface>
          </div>
        )}

        {/* ========================================================================= */}
        {/* VIEW 2: In-Progress Exam Room Screen                                      */}
        {/* ========================================================================= */}
        {session && !session.isSubmitted && currentQ && (
          <div className="container-workspace" style={{ marginTop: '20px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 280px', gap: '24px', alignItems: 'stretch' }} className="exam-grid">
              {/* Left Column: Active Question Workspace */}
              <GlassSurface variant="surface" padding="10px">
              <div
                key={`q-card-${activeQuestionIdx}`}
                className="card"
                data-testid="mock-active-question-card"
                data-question-id={currentQ.id}
                style={{
                  padding: '24px',
                  backgroundColor: '#FFFFFF',
                  animation: prefersReducedMotion ? 'none' : 'ctkFadeReveal 0.22s ease-out both',
                }}
              >
                {/* Question Info Bar */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '8px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span className="badge badge-slate" style={{ fontSize: '13px', fontWeight: 700 }}>
                      第 {activeQuestionIdx + 1} 題 / 共 {totalQuestions} 題
                    </span>
                    {currentQ.questionType === 'MULTIPLE_CHOICE' && (
                      <span className="badge badge-gold" style={{ fontSize: '11px' }}>多選題</span>
                    )}
                    {currentQ.questionType === 'TRUE_FALSE' && (
                      <span className="badge badge-neutral" style={{ fontSize: '11px' }}>是非題</span>
                    )}
                    <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                      【{currentQ.sectionName}】{session.randomSeed ? `· 種子 ${session.randomSeed.slice(0, 8)}` : ''}
                    </span>
                    {session.isLiveDatabase && (
                      <span className="badge badge-success" style={{ fontSize: '11px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                        <Database size={11} />
                        資料庫連線
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => handleToggleMarkReview(currentQ.id)}
                    style={{
                      background: 'none',
                      border: 'none',
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      fontSize: '12px',
                      color: isCurrentMarked ? '#E65100' : 'var(--text-muted)',
                      fontWeight: isCurrentMarked ? 700 : 500,
                    }}
                  >
                    <Flag size={15} fill={isCurrentMarked ? '#E65100' : 'none'} />
                    <span>{isCurrentMarked ? '已標記待複查' : '標記此題待查'}</span>
                  </button>
                </div>

                {/* Question Text */}
                <div className="container-prose" style={{ marginLeft: 0 }}>
                  <h2 className="text-pretty" style={{ fontSize: '17px', lineHeight: 1.7, marginBottom: '20px', fontWeight: 600, color: 'var(--color-brand-charcoal)' }}>
                    {currentQ.question}
                  </h2>
                </div>

                {/* Optional Code Snippet */}
                {currentQ.codeSnippet && (
                  <pre
                    style={{
                      backgroundColor: 'var(--surface-sunken)',
                      padding: '12px 16px',
                      borderRadius: 'var(--radius-sm)',
                      fontFamily: 'Consolas, monospace',
                      fontSize: '13px',
                      marginBottom: '20px',
                      overflowX: 'auto',
                    }}
                  >
                    <code>{currentQ.codeSnippet}</code>
                  </pre>
                )}

                {/* Answer Options (Shuffled order with original Option IDs preserved) */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '28px' }}>
                  {(currentQ.presentedOptions ||
                    currentQ.options.map((o) => ({
                      optionId: `${currentQ.id}::opt::${o.key}`,
                      displayLabel: o.key,
                      key: o.key,
                      text: o.text,
                    }))
                  ).map((opt) => {
                    const currentAnswerRaw = session.answers[currentQ.id] || '';
                    const selectedSet = new Set(currentAnswerRaw.split(',').map((s) => s.trim()).filter(Boolean));
                    const isSelected = selectedSet.has(opt.optionId) || selectedSet.has(opt.key);
                    return (
                      <button
                        key={opt.optionId}
                        type="button"
                        data-testid={`mock-option-${opt.displayLabel}`}
                        data-option-id={opt.optionId}
                        onClick={() => handleSelectOption(currentQ.id, opt.optionId, currentQ.questionType || 'SINGLE_CHOICE')}
                        style={{
                          display: 'flex',
                          alignItems: 'flex-start',
                          gap: '12px',
                          padding: '12px 16px',
                          borderRadius: 'var(--radius-sm)',
                          border: isSelected ? '2px solid var(--color-brand-deep-slate)' : '1px solid var(--border-default)',
                          backgroundColor: isSelected ? 'var(--surface-sunken)' : 'var(--surface-base)',
                          cursor: 'pointer',
                          textAlign: 'left',
                          transition: 'all 0.15s ease',
                        }}
                      >
                        <span
                          style={{
                            width: '24px',
                            height: '24px',
                            borderRadius: currentQ.questionType === 'MULTIPLE_CHOICE' ? '5px' : '50%',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontSize: '13px',
                            fontWeight: 700,
                            backgroundColor: isSelected ? 'var(--color-brand-deep-slate)' : 'var(--surface-sunken)',
                            color: isSelected ? '#FFFFFF' : 'var(--text-secondary)',
                            flexShrink: 0,
                          }}
                        >
                          {opt.displayLabel}
                        </span>
                        <span style={{ fontSize: '14px', lineHeight: 1.6, color: 'var(--text-primary)' }}>
                          {opt.text}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Navigation Prev / Next */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid var(--border-subtle)', paddingTop: '16px' }}>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    disabled={activeQuestionIdx === 0}
                    onClick={() => setActiveQuestionIdx((prev) => Math.max(0, prev - 1))}
                    style={{ opacity: activeQuestionIdx === 0 ? 0.4 : 1, display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                  >
                    <ChevronLeft size={16} />
                    <span>上一題</span>
                  </button>

                  <span style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
                    已作答：<strong>{answeredCount}</strong> / {totalQuestions}
                  </span>

                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    disabled={activeQuestionIdx === totalQuestions - 1}
                    onClick={() => setActiveQuestionIdx((prev) => Math.min(totalQuestions - 1, prev + 1))}
                    style={{ opacity: activeQuestionIdx === totalQuestions - 1 ? 0.4 : 1, display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                  >
                    <span>下一題</span>
                    <ChevronRight size={16} />
                  </button>
                </div>
              </div>
              </GlassSurface>

              {/* Right Column: 80 Questions Jump Navigator Card */}
              <GlassPanel className="mock-desktop-palette-card" style={{ padding: '16px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                  <h4 style={{ fontSize: '14px', fontWeight: 700, margin: 0 }}>
                    答題進度卡 ({totalQuestions} 題)
                  </h4>
                  <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                    點擊題號快速跳轉
                  </span>
                </div>

                {/* Responsive Question Palette Grid */}
                <div
                  className="ctk-exam-palette-grid"
                  style={{
                    gap: '4px',
                    maxHeight: '340px',
                    overflowY: 'auto',
                    padding: '4px',
                    marginBottom: '12px',
                    backgroundColor: 'var(--surface-sunken)',
                    borderRadius: '6px',
                  }}
                >
                  {session.questions.map((q, idx) => {
                    const isAnswered = !!session.answers[q.id];
                    const isCurrent = idx === activeQuestionIdx;
                    const isMarked = !!session.markedForReview[q.id];

                    let bg = 'var(--surface-base)';
                    let color = 'var(--text-primary)';
                    let border = '1px solid var(--border-subtle)';

                    if (isAnswered) {
                      bg = 'var(--color-brand-deep-slate)';
                      color = '#FFFFFF';
                    }
                    if (isCurrent) {
                      border = '2px solid var(--color-brand-gold)';
                    } else if (isMarked) {
                      border = '2px solid #E65100';
                    }

                    return (
                      <button
                        key={q.id}
                        type="button"
                        onClick={() => setActiveQuestionIdx(idx)}
                        title={`第 ${idx + 1} 題 ${isAnswered ? '(已作答)' : '(未作答)'}${isMarked ? ' [待複查]' : ''}`}
                        style={{
                          height: '28px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          borderRadius: '3px',
                          backgroundColor: bg,
                          color,
                          border,
                          fontSize: '11px',
                          fontWeight: 700,
                          cursor: 'pointer',
                          padding: 0,
                          position: 'relative',
                        }}
                      >
                        {idx + 1}
                        {isMarked && (
                          <span
                            style={{
                              position: 'absolute',
                              top: '1px',
                              right: '1px',
                              width: '4px',
                              height: '4px',
                              borderRadius: '50%',
                              backgroundColor: '#E65100',
                            }}
                          />
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Legend */}
                <div style={{ fontSize: '11px', color: 'var(--text-muted)', lineHeight: 1.8, borderTop: '1px solid var(--border-subtle)', paddingTop: '8px', marginBottom: '16px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <div style={{ width: '8px', height: '8px', backgroundColor: 'var(--color-brand-deep-slate)', borderRadius: '2px' }} />
                    <span>深色：已作答 ({answeredCount})</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <div style={{ width: '8px', height: '8px', backgroundColor: 'var(--surface-base)', border: '1px solid var(--border-subtle)', borderRadius: '2px' }} />
                    <span>淺色：尚未作答 ({totalQuestions - answeredCount})</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <div style={{ width: '8px', height: '8px', border: '2px solid #E65100', borderRadius: '2px' }} />
                    <span>橘框：標記待複查</span>
                  </div>
                </div>

                {/* Submit button */}
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => setShowConfirmModal(true)}
                  style={{ width: '100%' }}
                >
                  確認送出交卷
                </button>
                <div style={{ marginTop: '10px', display: 'flex', justifyContent: 'center' }}>
                  <HoldToConfirmButton
                    label="長按清除草稿並重設"
                    holdingLabel="長按確認重設..."
                    completedLabel="已重設試卷"
                    holdDurationMs={1100}
                    onConfirm={handleResetExam}
                    testId="mock-active-hold-reset"
                    className="btn btn-outline btn-xs"
                  />
                </div>
              </GlassPanel>
            </div>

            {/* Mobile Quick 80-Question Navigator BottomSheet (<768px) */}
            <BottomSheet
              isOpen={isMobilePaletteOpen}
              onClose={() => setIsMobilePaletteOpen(false)}
              title={`快速跳題導覽 (${answeredCount} / ${totalQuestions})`}
            >
              <div
                className="ctk-exam-palette-grid"
                style={{
                  gap: '6px',
                  marginBottom: '14px',
                }}
              >
                {session.questions.map((q, idx) => {
                  const isAnswered = !!session.answers[q.id];
                  const isCurrent = idx === activeQuestionIdx;
                  const isMarked = !!session.markedForReview[q.id];
                  return (
                    <button
                      key={`sheet-${q.id}`}
                      type="button"
                      onClick={() => {
                        setActiveQuestionIdx(idx);
                        setIsMobilePaletteOpen(false);
                      }}
                      style={{
                        height: '36px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        borderRadius: '6px',
                        backgroundColor: isAnswered ? 'var(--color-brand-deep-slate)' : 'var(--surface-base)',
                        color: isAnswered ? '#FFFFFF' : 'var(--text-primary)',
                        border: isCurrent
                          ? '2px solid var(--color-brand-gold)'
                          : isMarked
                            ? '2px solid #E65100'
                            : '1px solid var(--border-subtle)',
                        fontSize: '12px',
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      {idx + 1}
                    </button>
                  );
                })}
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', paddingTop: '10px', borderTop: '1px solid var(--border-subtle)' }}>
                <HoldToConfirmButton
                  label="長按清除草稿"
                  holdingLabel="長按確認重設..."
                  completedLabel="已重設"
                  holdDurationMs={1100}
                  onConfirm={handleResetExam}
                  testId="mock-sheet-hold-reset"
                />
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => {
                    setIsMobilePaletteOpen(false);
                    setShowConfirmModal(true);
                  }}
                >
                  送出交卷 ({answeredCount}/{totalQuestions})
                </button>
              </div>
            </BottomSheet>
          </div>
        )}

        {/* ========================================================================= */}
        {/* VIEW 3: Post-Exam Scorecard & Detailed Review Screen                       */}
        {/* ========================================================================= */}
        {session && session.isSubmitted && (
          <div className="container-workspace" style={{ marginTop: '24px' }}>
            <GlassSurface variant="surface" padding="12px" style={{ maxWidth: '1080px', margin: '0 auto' }}>
            <div className="card" style={{ padding: '32px', backgroundColor: '#FFFFFF' }}>
              {/* Scorecard Header */}
              <div style={{ textAlign: 'center', marginBottom: '28px' }}>
                <div
                  style={{
                    width: '72px',
                    height: '72px',
                    borderRadius: '50%',
                    backgroundColor: session.isPassed ? 'rgba(46, 125, 50, 0.1)' : 'rgba(198, 40, 40, 0.1)',
                    color: session.isPassed ? '#2E7D32' : '#C62828',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    margin: '0 auto 16px auto',
                  }}
                >
                  {session.isPassed ? <CheckCircle2 size={40} /> : <XCircle size={40} />}
                </div>

                <h2 style={{ fontSize: '24px', fontWeight: 700, marginBottom: '6px' }}>
                  {session.isPassed ? '恭喜通過！達到國家檢定 60 分及格標準' : '本次測驗未達 60 分及格門檻，請再接再厲！'}
                </h2>
                <p style={{ fontSize: '13px', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <span>勞動部 17300 網頁設計丙級學科全真模擬考成績單 ｜ 測驗時間：{session.submittedAt ? new Date(session.submittedAt).toLocaleString() : ''}</span>
                  {session.isLiveDatabase && (
                    <span className="badge badge-success" style={{ fontSize: '11px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                      <Database size={11} />
                      伺服器端核分認證 (防竄改快照)
                    </span>
                  )}
                </p>
              </div>

              {/* Score Metrics 3-card grid */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '16px', marginBottom: '28px' }}>
                <GlassCard interactive={false} style={{ padding: '20px', textAlign: 'center' }}>
                  <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '4px' }}>測驗總成績</div>
                  <div style={{ fontSize: '36px', fontWeight: 800, color: session.isPassed ? '#2E7D32' : '#C62828' }}>
                    {session.score} <span style={{ fontSize: '14px', fontWeight: 500 }}>分</span>
                  </div>
                  <div style={{ fontSize: '11px', color: 'var(--text-secondary)', marginTop: '4px' }}>
                    及格標準：60.00 分
                  </div>
                </GlassCard>

                <GlassCard interactive={false} style={{ padding: '20px', textAlign: 'center' }}>
                  <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '4px' }}>答題表現</div>
                  <div style={{ fontSize: '28px', fontWeight: 800, color: 'var(--color-brand-deep-slate)', marginTop: '4px' }}>
                    {session.correctCount} <span style={{ fontSize: '13px', fontWeight: 500 }}>答對 / {session.wrongCount} 答錯</span>
                  </div>
                  <div style={{ fontSize: '11px', color: 'var(--text-secondary)', marginTop: '6px' }}>
                    未作答：{session.unansweredCount} 題 ｜ 正確率：{session.correctCount !== undefined ? Math.round((session.correctCount / totalQuestions) * 100) : 0}%
                  </div>
                </GlassCard>

                <GlassCard interactive={false} style={{ padding: '20px', textAlign: 'center' }}>
                  <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '4px' }}>工作項目分層</div>
                  <div style={{ fontSize: '28px', fontWeight: 800, color: 'var(--color-brand-charcoal)', marginTop: '4px' }}>
                    4 大項
                  </div>
                  <div style={{ fontSize: '11px', color: 'var(--text-secondary)', marginTop: '6px' }}>
                    抽題模式：{session.strategy === 'stratified' ? '權重分層 (31/31/9/9)' : '全庫隨機抽樣'}
                  </div>
                </GlassCard>
              </div>

              {/* Section Breakdown Radar/Bar */}
              {session.sectionBreakdown && (
                <div style={{ marginBottom: '28px', padding: '16px 20px', backgroundColor: 'var(--surface-sunken)', borderRadius: '8px' }}>
                  <h4 style={{ fontSize: '13px', fontWeight: 700, marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <BarChart2 size={16} />
                    <span>各工作項目落點與答對率分析</span>
                  </h4>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px' }}>
                    {Object.values(session.sectionBreakdown).map((sec) => (
                      <div key={sec.sectionId} style={{ backgroundColor: 'var(--surface-base)', padding: '10px 12px', borderRadius: '6px', border: '1px solid var(--border-subtle)' }}>
                        <div style={{ fontSize: '12px', fontWeight: 600, marginBottom: '4px' }}>
                          項目 {sec.sectionId}
                        </div>
                        <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginBottom: '6px' }}>
                          答對 {sec.correct} / {sec.total} 題
                        </div>
                        <div style={{ height: '6px', backgroundColor: 'var(--surface-sunken)', borderRadius: '3px', overflow: 'hidden' }}>
                          <div
                            style={{
                              width: `${sec.percentage}%`,
                              height: '100%',
                              backgroundColor: sec.percentage >= 60 ? '#2E7D32' : '#C62828',
                            }}
                          />
                        </div>
                        <div style={{ textAlign: 'right', fontSize: '11px', fontWeight: 700, marginTop: '4px', color: sec.percentage >= 60 ? '#2E7D32' : '#C62828' }}>
                          {sec.percentage}%
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Wrong sync notice */}
              {syncedWrongCount !== null && (
                <div style={{ marginBottom: '24px', padding: '12px 16px', backgroundColor: 'rgba(230, 81, 0, 0.08)', borderRadius: '6px', border: '1px solid rgba(230, 81, 0, 0.3)', fontSize: '13px', color: '#E65100', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <AlertCircle size={16} />
                  <span>
                    已為您自動同步 <strong>{syncedWrongCount}</strong> 題答錯/未作答題目至「本機錯題本」，切換帳號或刷新頁面將持續保留。
                  </span>
                </div>
              )}

              {/* Review Filter Controls */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '10px' }}>
                <h3 style={{ fontSize: '16px', fontWeight: 700, margin: 0 }}>
                  題目作答複盤與核對 (共 {filteredReviewQuestions.length} 題)
                </h3>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button
                    type="button"
                    className={`btn btn-xs ${reviewFilter === 'all' ? 'btn-primary' : 'btn-outline'}`}
                    onClick={() => setReviewFilter('all')}
                  >
                    全部試題 ({session.questions.length})
                  </button>
                  <button
                    type="button"
                    className={`btn btn-xs ${reviewFilter === 'wrong' ? 'btn-primary' : 'btn-outline'}`}
                    onClick={() => setReviewFilter('wrong')}
                  >
                    僅看答錯 ({session.wrongCount || 0})
                  </button>
                  <button
                    type="button"
                    className={`btn btn-xs ${reviewFilter === 'unanswered' ? 'btn-primary' : 'btn-outline'}`}
                    onClick={() => setReviewFilter('unanswered')}
                  >
                    未作答 ({session.unansweredCount || 0})
                  </button>
                </div>
              </div>

              {/* Question By Question List */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginBottom: '32px' }}>
                {filteredReviewQuestions.map((q, idx) => {
                  const userAnswerRaw = session.answers[q.id] || '';
                  const presented =
                    q.presentedOptions ||
                    q.options.map((o) => ({
                      optionId: `${q.id}::opt::${o.key}`,
                      displayLabel: o.key,
                      key: o.key,
                      originalKey: o.key,
                      text: o.text,
                    }));
                  const userTokens = new Set(userAnswerRaw.split(',').map((s) => s.trim()).filter(Boolean));
                  const correctOptIds = new Set(q.correctOptionIds || []);
                  const canonicalCorrectSet = new Set(
                    String(q.correctAnswer || '')
                      .split(',')
                      .map((s) => s.trim().toUpperCase())
                      .filter(Boolean)
                  );
                  const userDisplayLabels = presented
                    .filter((o) => userTokens.has(o.optionId) || userTokens.has(o.originalKey || o.key))
                    .map((o) => o.displayLabel);
                  const stdDisplayLabels = presented
                    .filter((o) => correctOptIds.has(o.optionId) || canonicalCorrectSet.has((o.originalKey || o.key).toUpperCase()))
                    .map((o) => `${o.displayLabel}(原${o.originalKey || o.key})`);

                  const resolvedUserCanonical = presented
                    .filter((o) => userTokens.has(o.optionId) || userTokens.has(o.originalKey || o.key))
                    .map((o) => (o.originalKey || o.key).toUpperCase())
                    .sort()
                    .join(',');
                  const expectedCanonical = Array.from(canonicalCorrectSet).sort().join(',');
                  const isCorrect = Boolean(userAnswerRaw && resolvedUserCanonical === expectedCanonical);

                  return (
                    <div
                      key={q.id}
                      style={{
                        padding: '16px',
                        borderRadius: 'var(--radius-sm)',
                        border: isCorrect ? '1px solid #D9E2EA' : '1px solid rgba(198, 40, 40, 0.4)',
                        backgroundColor: isCorrect ? 'var(--surface-base)' : 'rgba(198, 40, 40, 0.02)',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', flexWrap: 'wrap', gap: '6px' }}>
                        <span style={{ fontSize: '13px', fontWeight: 700 }}>
                          #{idx + 1} 官方題號 {q.officialNumber} ｜ {isCorrect ? <span style={{ color: '#2E7D32' }}>✓ 答對</span> : <span style={{ color: '#C62828' }}>✗ 答錯/未答</span>}
                        </span>
                        <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                          您的選擇：<strong style={{ color: isCorrect ? '#2E7D32' : '#C62828' }}>{userDisplayLabels.length ? userDisplayLabels.join(', ') : '未作答'}</strong> ｜ 標準答案：<strong style={{ color: '#2E7D32' }}>{stdDisplayLabels.length ? stdDisplayLabels.join(', ') : q.correctAnswer}</strong>
                        </span>
                      </div>

                      <div className="container-prose" style={{ marginLeft: 0 }}>
                        <p className="text-pretty" style={{ fontSize: '13px', color: 'var(--text-primary)', marginBottom: '10px', lineHeight: 1.6 }}>
                          {q.question}
                        </p>
                      </div>

                      {/* Options preview in the exact presented shuffled order */}
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '6px', marginBottom: '10px', fontSize: '12px' }}>
                        {presented.map((opt) => {
                          const origK = (opt.originalKey || opt.key).toUpperCase();
                          const isStd = correctOptIds.has(opt.optionId) || canonicalCorrectSet.has(origK);
                          const isUser = userTokens.has(opt.optionId) || userTokens.has(origK);
                          return (
                            <div
                              key={opt.optionId}
                              style={{
                                padding: '6px 10px',
                                borderRadius: '4px',
                                border: isStd ? '1px solid #2E7D32' : isUser ? '1px solid #C62828' : '1px solid var(--border-subtle)',
                                backgroundColor: isStd ? 'rgba(46, 125, 50, 0.08)' : isUser ? 'rgba(198, 40, 40, 0.08)' : 'var(--surface-sunken)',
                                color: isStd ? '#2E7D32' : isUser ? '#C62828' : 'var(--text-primary)',
                              }}
                            >
                              <strong>({opt.displayLabel})</strong> {opt.text}
                              {opt.originalKey && opt.originalKey !== opt.displayLabel && (
                                <span style={{ fontSize: '10px', opacity: 0.7, marginLeft: '4px' }}>[原{opt.originalKey}]</span>
                              )}
                            </div>
                          );
                        })}
                      </div>

                      {/* Full 9-part Structured Pedagogical Explanation */}
                      <StructuredExplanationCard
                        testId={`mock-structured-explanation-${q.id}`}
                        defaultExpanded={true}
                        prefersReducedMotion={prefersReducedMotion}
                        data={buildNinePartExplanation({
                          questionId: q.id,
                          officialNumber: q.officialNumber,
                          officialSection: q.officialSection,
                          sectionName: q.sectionName,
                          subjectCode: (q as any).subjectCode,
                          subjectTitle: (q as any).subjectTitle || q.sectionName,
                          chapter: (q as any).chapter,
                          categoryTag: (q as any).categoryTag,
                          category: q.category,
                          questionText: q.question,
                          correctAnswer: q.correctAnswer,
                          presentedOptions: presented,
                          explanationText: q.explanation,
                          sourceName: (q as any).sourceName || q.sourceDoc,
                          officialPage: q.officialPage,
                          explanationStatus: (q as any).explanationStatus,
                          deepExplanation:
                            (q as any).structuredExplanation ||
                            q.deepExplanation ||
                            getCachedDeepExplanationById(
                              `q17300-${String(q.officialSection || '01').padStart(2, '0')}-${String(q.officialNumber || 0).padStart(3, '0')}`
                            ),
                        })}
                      />
                    </div>
                  );
                })}
              </div>

              {/* Action Buttons */}
              <div style={{ display: 'flex', justifyContent: 'center', gap: '14px', flexWrap: 'wrap', borderTop: '1px solid var(--border-subtle)', paddingTop: '24px' }}>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleResetExam}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                >
                  <RotateCcw size={16} />
                  <span>再抽取一次新試卷測驗</span>
                </button>
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => goToTheoryPractice('web-design-c')}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                >
                  <BookOpen size={16} />
                  <span>前往錯題本精熟複習</span>
                </button>
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={goToStudentDashboard}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                >
                  <LayoutDashboard size={16} />
                  <span>返回學生儀表板</span>
                </button>
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={goToLearningProgress}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                >
                  <TrendingUp size={16} />
                  <span>檢視完整學習進度</span>
                </button>
              </div>
            </div>
            </GlassSurface>
          </div>
        )}

        {/* Submit Confirmation Modal */}
        {showConfirmModal && session && (
          <div
            style={{
              position: 'fixed',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              backgroundColor: 'rgba(38, 52, 61, 0.6)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              zIndex: 9999,
              padding: '16px',
            }}
          >
            <div className="card" style={{ maxWidth: '460px', width: '100%', padding: '24px' }}>
              <h3 style={{ fontSize: '18px', fontWeight: 700, marginBottom: '12px' }}>
                確認送出交卷？
              </h3>
              <p style={{ fontSize: '14px', color: 'var(--text-secondary)', lineHeight: 1.6, marginBottom: '16px' }}>
                您已完成 <strong>{answeredCount}</strong> 題作答，尚有 <strong style={{ color: totalQuestions - answeredCount > 0 ? '#C62828' : 'inherit' }}>{totalQuestions - answeredCount}</strong> 題未作答。
                {Object.values(session.markedForReview).filter(Boolean).length > 0 && (
                  <span style={{ display: 'block', marginTop: '6px', color: '#E65100' }}>
                    提示：您尚有 {Object.values(session.markedForReview).filter(Boolean).length} 題標記待複查。
                  </span>
                )}
              </p>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => setShowConfirmModal(false)}
                >
                  繼續作答
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={handleSubmitExam}
                  disabled={isSubmitting}
                >
                  {isSubmitting ? '正在核算成績...' : '確認結算成績'}
                </button>
              </div>
              <div style={{ marginTop: '12px' }}>
                <SlideToConfirm
                  label="滑動確認立即交卷（或按右側鍵盤鈕）"
                  confirmedLabel="已送出交卷"
                  onConfirm={handleSubmitExam}
                  disabled={isSubmitting}
                />
              </div>
            </div>
          </div>
        )}

        <div className="container-workspace" style={{ marginTop: '16px', marginBottom: '20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
          <div style={{ fontSize: '13px', color: '#475569' }}>
            模擬測驗及格門檻：<NumberSlam value="60" label="及格分數" /> 分（滿分 100 分）
          </div>
          <ConfettiBurst
            active={Boolean(session?.isSubmitted && (session?.score ?? 0) >= (session?.passingScore ?? 60))}
            label="模擬考及格達標！"
          />
        </div>
      </main>

      <Footer />

      <style>{`
        .mock-mobile-palette-trigger {
          display: none !important;
        }
        @media (max-width: 767px) {
          .mock-mobile-palette-trigger {
            display: inline-flex !important;
          }
          .mock-desktop-palette-card {
            display: none !important;
          }
        }
      `}</style>
    </div>
  );
};
