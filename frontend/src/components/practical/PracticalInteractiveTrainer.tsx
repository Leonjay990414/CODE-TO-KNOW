import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Eye,
  Lightbulb,
  Lock,
  Pause,
  Play,
  RotateCcw,
  ArrowRight,
  ClipboardCheck,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { getPracticalCurriculum } from '../../data/practicalStepCurriculum';
import {
  applyTimeoutCheck,
  buildTrainingSummary,
  computeElapsedMs,
  computeOvertimeMs,
  computeRemainingMs,
  computeStepElapsedMs,
  createInitialTrainingSession,
  finishTrainingSession,
  loadTrainingSession,
  pauseTrainingSession,
  saveTrainingSession,
  startTrainingSession,
  validatePracticalStep,
  type TrainingMode,
  type TrainingSessionState,
} from '../../utils/practicalTrainingEngine';

interface PracticalInteractiveTrainerProps {
  taskId: number;
  onTaskChange?: (taskId: number) => void;
}

function formatDuration(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  return [hrs, mins, secs].map((n) => String(n).padStart(2, '0')).join(':');
}

export const PracticalInteractiveTrainer: React.FC<PracticalInteractiveTrainerProps> = ({
  taskId,
  onTaskChange,
}) => {
  const { user } = useAuth();
  const userScope = user?.id || 'guest';
  const curriculum = useMemo(() => getPracticalCurriculum(taskId), [taskId]);

  const [mode, setMode] = useState<TrainingMode>('practice');
  const [session, setSession] = useState<TrainingSessionState>(() =>
    loadTrainingSession(userScope, taskId, mode, curriculum.defaultExamMinutes, curriculum.steps)
  );
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [showHint, setShowHint] = useState<boolean>(false);
  const [showExample, setShowExample] = useState<boolean>(false);
  const [showSummary, setShowSummary] = useState<boolean>(false);
  const [lastValidation, setLastValidation] = useState<{ passed: boolean; errors: string[]; passedChecks: string[] } | null>(null);

  // Load isolated session on task / mode / user switch
  useEffect(() => {
    const loaded = loadTrainingSession(userScope, taskId, mode, curriculum.defaultExamMinutes, curriculum.steps);
    setSession(loaded);
    setNowMs(Date.now());
    setShowHint(false);
    setShowExample(false);
    setShowSummary(false);
    setLastValidation(null);
  }, [userScope, taskId, mode, curriculum]);

  // Persist session changes safely
  useEffect(() => {
    saveTrainingSession(userScope, session);
  }, [userScope, session]);

  // Timestamp-delta tick (immune to background tab throttling)
  useEffect(() => {
    if (!session.isRunning) return;
    const id = window.setInterval(() => {
      const t = Date.now();
      setNowMs(t);
      setSession((prev) => applyTimeoutCheck(prev, t));
    }, 500);
    return () => window.clearInterval(id);
  }, [session.isRunning]);

  const activeStep = curriculum.steps.find((s) => s.stepNumber === session.currentStepNumber) || curriculum.steps[0];
  const activeAttempt = session.steps[activeStep.stepNumber];
  const elapsedMs = computeElapsedMs(session, nowMs);
  const remainingMs = computeRemainingMs(session, nowMs);
  const overtimeMs = computeOvertimeMs(session, nowMs);
  const nearDeadline = remainingMs > 0 && remainingMs <= 10 * 60 * 1000;
  const summary = useMemo(() => buildTrainingSummary(session, curriculum.steps, nowMs), [session, curriculum.steps, nowMs]);

  const handleStart = () => {
    const t = Date.now();
    setNowMs(t);
    setSession((prev) => startTrainingSession(prev, t));
  };

  const handlePause = () => {
    const t = Date.now();
    setNowMs(t);
    setSession((prev) => pauseTrainingSession(prev, t));
  };

  const handleFinish = () => {
    const t = Date.now();
    setNowMs(t);
    setSession((prev) => finishTrainingSession(prev, t));
    setShowSummary(true);
  };

  const handleReset = () => {
    const fresh = createInitialTrainingSession(taskId, mode, session.examDurationMinutes, curriculum.steps);
    setSession(fresh);
    setNowMs(Date.now());
    setLastValidation(null);
    setShowHint(false);
    setShowExample(false);
    setShowSummary(false);
  };

  const handleSelectStep = (stepNumber: number) => {
    const t = Date.now();
    setNowMs(t);
    setSession((prev) => {
      const nextSteps = { ...prev.steps };
      const cur = nextSteps[prev.currentStepNumber];
      if (cur && prev.isRunning && cur.startedAtMs !== null && cur.completedAtMs === null) {
        nextSteps[prev.currentStepNumber] = {
          ...cur,
          accumulatedMs: cur.accumulatedMs + Math.max(0, t - cur.startedAtMs),
          startedAtMs: null,
        };
      }
      const target = nextSteps[stepNumber];
      if (target && prev.isRunning && target.completedAtMs === null) {
        nextSteps[stepNumber] = { ...target, startedAtMs: t };
      }
      return { ...prev, currentStepNumber: stepNumber, steps: nextSteps, updatedAtMs: t };
    });
    setShowHint(false);
    setShowExample(false);
    setLastValidation(null);
  };

  const handleCodeChange = (value: string) => {
    if (session.isLocked) return;
    setSession((prev) => {
      const cur = prev.steps[activeStep.stepNumber];
      if (!cur) return prev;
      return {
        ...prev,
        steps: {
          ...prev.steps,
          [activeStep.stepNumber]: {
            ...cur,
            studentCode: value,
            fixCount: cur.errorCount > 0 && value !== cur.studentCode ? cur.fixCount + 1 : cur.fixCount,
          },
        },
        updatedAtMs: Date.now(),
      };
    });
  };

  const handleUseHint = () => {
    if (mode === 'exam' && session.isLocked) return;
    setShowHint(true);
    setSession((prev) => {
      const cur = prev.steps[activeStep.stepNumber];
      if (!cur) return prev;
      return {
        ...prev,
        steps: {
          ...prev.steps,
          [activeStep.stepNumber]: { ...cur, hintCount: cur.hintCount + 1 },
        },
        updatedAtMs: Date.now(),
      };
    });
  };

  const handleCheckStep = () => {
    const t = Date.now();
    setNowMs(t);
    const result = validatePracticalStep(activeStep, activeAttempt?.studentCode || '');
    setLastValidation({ passed: result.passed, errors: result.errors, passedChecks: result.passedChecks });

    setSession((prev) => {
      const cur = prev.steps[activeStep.stepNumber];
      if (!cur) return prev;
      const stepElapsed = computeStepElapsedMs(cur, t, prev.isRunning);
      return {
        ...prev,
        steps: {
          ...prev.steps,
          [activeStep.stepNumber]: {
            ...cur,
            accumulatedMs: result.passed ? stepElapsed : cur.accumulatedMs,
            completedAtMs: result.passed ? t : cur.completedAtMs,
            startedAtMs: result.passed ? null : cur.startedAtMs ?? (prev.isRunning ? t : null),
            errorCount: result.passed ? cur.errorCount : cur.errorCount + 1,
            passed: result.passed || cur.passed,
            lastErrors: result.errors,
          },
        },
        updatedAtMs: t,
      };
    });
  };

  return (
    <section
      data-testid="practical-interactive-trainer"
      style={{
        backgroundColor: '#FFFFFF',
        border: '1px solid #D9D2C4',
        borderRadius: '18px',
        padding: '20px',
        marginTop: '20px',
      }}
    >
      {/* Header & Mode Switch */}
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '12px', marginBottom: '16px' }}>
        <div>
          <h2 style={{ fontSize: '1.15rem', fontWeight: 700, color: '#1E293B', margin: 0 }}>
            術科互動式實戰訓練 · {curriculum.title}（{curriculum.steps.length} 步驟）
          </h2>
          <p style={{ fontSize: '0.82rem', color: '#64748B', margin: '4px 0 0' }}>
            {curriculum.examTimeNote} · 採用時間戳差值計時，切換分頁不失準。
          </p>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
          {[1, 2, 3, 4, 5].map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => onTaskChange?.(id)}
              style={{
                minHeight: '44px',
                padding: '0 12px',
                borderRadius: '10px',
                border: id === taskId ? '1.5px solid #2D4E5E' : '1px solid #D9D2C4',
                backgroundColor: id === taskId ? '#D9E2EA' : '#F5F2EA',
                color: '#1E293B',
                fontWeight: id === taskId ? 700 : 500,
                cursor: 'pointer',
              }}
            >
              10430{id}
            </button>
          ))}
        </div>
      </div>

      {/* Mode + Timer Controls */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: '10px',
          alignItems: 'center',
          justifyContent: 'space-between',
          backgroundColor: '#F5F2EA',
          borderRadius: '12px',
          padding: '12px 14px',
          marginBottom: '16px',
        }}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
          <button
            type="button"
            onClick={() => setMode('practice')}
            style={{
              minHeight: '44px',
              padding: '0 14px',
              borderRadius: '10px',
              border: mode === 'practice' ? '1.5px solid #2D4E5E' : '1px solid #CBD5E1',
              backgroundColor: mode === 'practice' ? '#2D4E5E' : '#FFFFFF',
              color: mode === 'practice' ? '#FFFFFF' : '#334155',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            練習模式（可提示／超時續作）
          </button>
          <button
            type="button"
            onClick={() => setMode('exam')}
            style={{
              minHeight: '44px',
              padding: '0 14px',
              borderRadius: '10px',
              border: mode === 'exam' ? '1.5px solid #9A3412' : '1px solid #CBD5E1',
              backgroundColor: mode === 'exam' ? '#9A3412' : '#FFFFFF',
              color: mode === 'exam' ? '#FFFFFF' : '#334155',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            計時模擬模式
          </button>
          <label style={{ fontSize: '0.82rem', color: '#475569', display: 'flex', alignItems: 'center', gap: '6px' }}>
            時限(分)
            <input
              type="number"
              min={1}
              max={360}
              disabled={session.isRunning}
              value={session.examDurationMinutes}
              onChange={(e) => {
                const mins = Math.max(1, Math.min(360, Number(e.target.value) || 120));
                setSession((prev) => ({ ...prev, examDurationMinutes: mins }));
              }}
              style={{ width: '68px', minHeight: '40px', borderRadius: '8px', border: '1px solid #CBD5E1', padding: '0 8px' }}
            />
          </label>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
          <span
            data-testid="trainer-clock"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              fontFamily: 'monospace',
              fontSize: '1rem',
              fontWeight: 700,
              color: overtimeMs > 0 ? '#B91C1C' : nearDeadline ? '#B45309' : '#0F172A',
              backgroundColor: '#FFFFFF',
              padding: '8px 12px',
              borderRadius: '8px',
              border: '1px solid #CBD5E1',
            }}
          >
            <Clock size={16} />
            {mode === 'exam'
              ? overtimeMs > 0
                ? `已逾時 +${formatDuration(overtimeMs)}`
                : `剩餘 ${formatDuration(remainingMs)}`
              : `已作答 ${formatDuration(elapsedMs)}`}
          </span>

          {!session.isRunning && !session.isLocked && (
            <button
              type="button"
              onClick={handleStart}
              style={{ minHeight: '44px', padding: '0 14px', borderRadius: '10px', border: 'none', backgroundColor: '#2D4E5E', color: '#FFFFFF', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}
            >
              <Play size={16} /> 開始作答
            </button>
          )}
          {session.isRunning && (
            <button
              type="button"
              onClick={handlePause}
              style={{ minHeight: '44px', padding: '0 14px', borderRadius: '10px', border: '1px solid #94A3B8', backgroundColor: '#FFFFFF', color: '#1E293B', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}
            >
              <Pause size={16} /> 暫停
            </button>
          )}
          <button
            type="button"
            onClick={handleFinish}
            style={{ minHeight: '44px', padding: '0 14px', borderRadius: '10px', border: '1px solid #BDA77E', backgroundColor: '#FDFBF7', color: '#1E293B', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}
          >
            <ClipboardCheck size={16} /> 結束並看結果
          </button>
          <button
            type="button"
            onClick={handleReset}
            aria-label="重置本次訓練"
            style={{ minHeight: '44px', padding: '0 12px', borderRadius: '10px', border: '1px solid #CBD5E1', backgroundColor: '#FFFFFF', color: '#475569', display: 'inline-flex', alignItems: 'center', cursor: 'pointer' }}
          >
            <RotateCcw size={16} />
          </button>
        </div>
      </div>

      {/* Warning / Timeout Notice */}
      {nearDeadline && mode === 'exam' && (
        <div role="alert" style={{ padding: '10px 14px', borderRadius: '10px', backgroundColor: '#FEF3C7', color: '#92400E', marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.88rem' }}>
          <AlertTriangle size={16} /> 距離設定時限剩餘不足 10 分鐘，請注意存檔與檢查連結。
        </div>
      )}
      {session.isOvertime && (
        <div role="alert" style={{ padding: '10px 14px', borderRadius: '10px', backgroundColor: '#FEE2E2', color: '#991B1B', marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.88rem' }}>
          {session.isLocked ? <Lock size={16} /> : <AlertTriangle size={16} />}
          {session.isLocked
            ? `已超過時限 +${formatDuration(overtimeMs)}，計時模擬模式已鎖定作答並保存您的程式碼。`
            : `已超過設定時限 +${formatDuration(overtimeMs)}（練習模式可繼續作答，程式碼已保留）。`}
        </div>
      )}

      {/* Completion Summary */}
      {showSummary && (
        <div
          data-testid="trainer-summary"
          style={{ padding: '16px', borderRadius: '12px', backgroundColor: '#F8FAFC', border: '1px solid #CBD5E1', marginBottom: '16px' }}
        >
          <h3 style={{ margin: '0 0 10px', fontSize: '1rem', fontWeight: 700, color: '#0F172A' }}>
            本次作答結果（{curriculum.title}）
          </h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '10px', fontSize: '0.88rem' }}>
            <div>完成步驟：<strong>{summary.completedSteps} / {summary.totalSteps}</strong></div>
            <div>未完成步驟：<strong>{summary.remainingSteps}</strong></div>
            <div>正確率：<strong>{summary.accuracyPercent}%</strong></div>
            <div>錯誤次數：<strong>{summary.totalErrors}</strong></div>
            <div>修正次數：<strong>{summary.totalFixes}</strong></div>
            <div>提示次數：<strong>{summary.totalHints}</strong></div>
            <div>總作答時間：<strong>{formatDuration(summary.totalElapsedMs)}</strong></div>
            <div>是否逾時：<strong>{summary.isOvertime ? `是 (+${formatDuration(summary.overtimeMs)})` : '否'}</strong></div>
          </div>
          {summary.weakStepNumbers.length > 0 && (
            <p style={{ margin: '10px 0 0', fontSize: '0.84rem', color: '#475569' }}>
              建議加強步驟：第 {summary.weakStepNumbers.join('、')} 步
            </p>
          )}
        </div>
      )}

      {/* Step Grid + Editor & Preview */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '16px' }}>
        {/* Left: Step List + Instructions + Code Editor */}
        <div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '12px' }}>
            {curriculum.steps.map((s) => {
              const st = session.steps[s.stepNumber];
              const isActive = s.stepNumber === activeStep.stepNumber;
              return (
                <button
                  key={s.stepNumber}
                  type="button"
                  onClick={() => handleSelectStep(s.stepNumber)}
                  style={{
                    minWidth: '40px',
                    minHeight: '40px',
                    borderRadius: '8px',
                    border: isActive ? '2px solid #2D4E5E' : '1px solid #CBD5E1',
                    backgroundColor: st?.passed ? '#DCFCE7' : st?.errorCount ? '#FEE2E2' : isActive ? '#D9E2EA' : '#FFFFFF',
                    color: '#0F172A',
                    fontWeight: isActive || st?.passed ? 700 : 500,
                    cursor: 'pointer',
                    fontSize: '0.85rem',
                  }}
                >
                  {s.stepNumber}
                </button>
              );
            })}
          </div>

          <div style={{ padding: '14px', borderRadius: '12px', backgroundColor: '#F8FAFC', border: '1px solid #E2E8F0', marginBottom: '12px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
              <h3 style={{ margin: 0, fontSize: '0.98rem', fontWeight: 700, color: '#1E293B' }}>
                步驟 {activeStep.stepNumber}：{activeStep.title}
              </h3>
              <span style={{ fontSize: '0.75rem', padding: '2px 8px', borderRadius: '999px', backgroundColor: activeStep.manualReviewRequired ? '#FEF3C7' : '#E2E8F0', color: activeStep.manualReviewRequired ? '#92400E' : '#334155' }}>
                {activeStep.manualReviewRequired ? '需人工複核' : activeStep.fileTarget}
              </span>
            </div>
            <p style={{ margin: '6px 0 4px', fontSize: '0.84rem', color: '#475569' }}><strong>目的：</strong>{activeStep.purpose}</p>
            <p style={{ margin: 0, fontSize: '0.86rem', color: '#1E293B' }}><strong>操作：</strong>{activeStep.instructions}</p>
            {showHint && (
              <p style={{ margin: '8px 0 0', padding: '8px', borderRadius: '8px', backgroundColor: '#FEF9C3', fontSize: '0.82rem', color: '#713F12' }}>
                提示：{activeStep.referenceHint}
              </p>
            )}
            {showExample && (
              <pre style={{ margin: '8px 0 0', padding: '8px', borderRadius: '8px', backgroundColor: '#0F172A', color: '#F8FAFC', fontSize: '0.78rem', overflowX: 'auto' }}>
                {activeStep.exampleCode}
              </pre>
            )}
          </div>

          <textarea
            aria-label={`步驟 ${activeStep.stepNumber} 程式碼編輯區`}
            disabled={session.isLocked}
            value={activeAttempt?.studentCode || ''}
            onChange={(e) => handleCodeChange(e.target.value)}
            placeholder={`請在此輸入 ${activeStep.fileTarget} 對應程式碼...`}
            rows={8}
            style={{
              width: '100%',
              boxSizing: 'border-box',
              fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
              fontSize: '0.84rem',
              padding: '12px',
              borderRadius: '10px',
              border: '1px solid #CBD5E1',
              backgroundColor: session.isLocked ? '#F1F5F9' : '#FFFFFF',
            }}
          />

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '10px' }}>
            <button
              type="button"
              onClick={handleCheckStep}
              disabled={session.isLocked}
              style={{ minHeight: '44px', padding: '0 16px', borderRadius: '10px', border: 'none', backgroundColor: '#2D4E5E', color: '#FFFFFF', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}
            >
              <CheckCircle2 size={16} /> 檢查本步驟
            </button>
            <button
              type="button"
              onClick={handleUseHint}
              style={{ minHeight: '44px', padding: '0 12px', borderRadius: '10px', border: '1px solid #CBD5E1', backgroundColor: '#FFFFFF', color: '#334155', display: 'inline-flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}
            >
              <Lightbulb size={16} /> 提示
            </button>
            <button
              type="button"
              onClick={() => setShowExample((v) => !v)}
              style={{ minHeight: '44px', padding: '0 12px', borderRadius: '10px', border: '1px solid #CBD5E1', backgroundColor: '#FFFFFF', color: '#334155', display: 'inline-flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}
            >
              <Eye size={16} /> {showExample ? '隱藏範例' : '參考範例'}
            </button>
            {activeStep.stepNumber < curriculum.steps.length && (
              <button
                type="button"
                onClick={() => handleSelectStep(activeStep.stepNumber + 1)}
                style={{ minHeight: '44px', padding: '0 12px', borderRadius: '10px', border: '1px solid #BDA77E', backgroundColor: '#FDFBF7', color: '#1E293B', display: 'inline-flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}
              >
                下一步 <ArrowRight size={16} />
              </button>
            )}
          </div>

          {lastValidation && (
            <div
              role="status"
              style={{
                marginTop: '10px',
                padding: '10px 12px',
                borderRadius: '10px',
                backgroundColor: lastValidation.passed ? '#DCFCE7' : '#FEE2E2',
                color: lastValidation.passed ? '#166534' : '#991B1B',
                fontSize: '0.84rem',
              }}
            >
              {lastValidation.passed ? (
                <div>
                  <strong>檢查通過</strong>：{lastValidation.passedChecks.join('、')}
                </div>
              ) : (
                <ul style={{ margin: 0, paddingLeft: '18px' }}>
                  {lastValidation.errors.map((err, i) => (
                    <li key={i}>{err}</li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>

        {/* Right: Isolated Live Preview */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <div style={{ fontSize: '0.84rem', fontWeight: 600, color: '#475569' }}>
            即時安全預覽（隔離沙盒） · 本步驟已耗時 {formatDuration(computeStepElapsedMs(activeAttempt || { stepNumber: 1, studentCode: '', startedAtMs: null, completedAtMs: null, accumulatedMs: 0, errorCount: 0, fixCount: 0, hintCount: 0, passed: false, manualReviewed: false, lastErrors: [] }, nowMs, session.isRunning))}
          </div>
          <iframe
            title={`術科步驟 ${activeStep.stepNumber} 即時預覽`}
            sandbox="allow-scripts"
            srcDoc={activeAttempt?.studentCode || activeStep.exampleCode}
            style={{ width: '100%', minHeight: '340px', border: '1px solid #CBD5E1', borderRadius: '12px', backgroundColor: '#FFFFFF' }}
          />
        </div>
      </div>
    </section>
  );
};
