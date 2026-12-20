import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  Clock,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  Timer,
} from 'lucide-react';

interface PracticalTimerWidgetProps {
  groupLabel: string;
  taskCode: string;
}

type TimerMode = 'practice' | 'exam';

function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  return [hrs, mins, secs].map((v) => String(v).padStart(2, '0')).join(':');
}

export const PracticalTimerWidget: React.FC<PracticalTimerWidgetProps> = ({
  groupLabel,
  taskCode,
}) => {
  const [mode, setMode] = useState<TimerMode>('practice');

  // Practice Timer (timestamp-delta count-up to prevent background tab drift)
  const [practiceSeconds, setPracticeSeconds] = useState<number>(0);
  const [practiceRunning, setPracticeRunning] = useState<boolean>(false);
  const practiceStartedAtRef = React.useRef<number | null>(null);
  const practiceAccumulatedMsRef = React.useRef<number>(0);

  // Exam Simulation Timer (timestamp-delta countdown)
  const [examMinutes, setExamMinutes] = useState<number>(240);
  const [examRemainingSeconds, setExamRemainingSeconds] = useState<number>(240 * 60);
  const [examRunning, setExamRunning] = useState<boolean>(false);
  const [examTimeUp, setExamTimeUp] = useState<boolean>(false);
  const [confirmExamReset, setConfirmExamReset] = useState<boolean>(false);
  const examStartedAtRef = React.useRef<number | null>(null);
  const examAccumulatedMsRef = React.useRef<number>(0);

  useEffect(() => {
    if (!practiceRunning) {
      if (practiceStartedAtRef.current !== null) {
        practiceAccumulatedMsRef.current += Math.max(0, Date.now() - practiceStartedAtRef.current);
        practiceStartedAtRef.current = null;
      }
      return;
    }
    if (practiceStartedAtRef.current === null) {
      practiceStartedAtRef.current = Date.now();
    }
    const syncPractice = () => {
      const elapsedMs =
        practiceAccumulatedMsRef.current +
        (practiceStartedAtRef.current !== null ? Math.max(0, Date.now() - practiceStartedAtRef.current) : 0);
      setPracticeSeconds(Math.floor(elapsedMs / 1000));
    };
    syncPractice();
    const id = window.setInterval(syncPractice, 500);
    return () => window.clearInterval(id);
  }, [practiceRunning]);

  useEffect(() => {
    if (!examRunning) {
      if (examStartedAtRef.current !== null) {
        examAccumulatedMsRef.current += Math.max(0, Date.now() - examStartedAtRef.current);
        examStartedAtRef.current = null;
      }
      return;
    }
    if (examStartedAtRef.current === null) {
      examStartedAtRef.current = Date.now();
    }
    const limitMs = examMinutes * 60 * 1000;
    const syncExam = () => {
      const elapsedMs =
        examAccumulatedMsRef.current +
        (examStartedAtRef.current !== null ? Math.max(0, Date.now() - examStartedAtRef.current) : 0);
      const remainingMs = Math.max(0, limitMs - elapsedMs);
      setExamRemainingSeconds(Math.ceil(remainingMs / 1000));
      if (remainingMs <= 0) {
        examStartedAtRef.current = null;
        examAccumulatedMsRef.current = limitMs;
        setExamRunning(false);
        setExamTimeUp(true);
      }
    };
    syncExam();
    const id = window.setInterval(syncExam, 500);
    return () => window.clearInterval(id);
  }, [examRunning, examMinutes]);

  const handleSelectExamMinutes = (mins: number) => {
    if (examRunning) return;
    examStartedAtRef.current = null;
    examAccumulatedMsRef.current = 0;
    setExamMinutes(mins);
    setExamRemainingSeconds(mins * 60);
    setExamTimeUp(false);
    setConfirmExamReset(false);
  };

  const handleResetExam = () => {
    if (examRunning && !confirmExamReset) {
      setConfirmExamReset(true);
      return;
    }
    examStartedAtRef.current = null;
    examAccumulatedMsRef.current = 0;
    setExamRunning(false);
    setExamRemainingSeconds(examMinutes * 60);
    setExamTimeUp(false);
    setConfirmExamReset(false);
  };

  const examPct =
    examMinutes > 0
      ? Math.max(0, Math.min(100, Math.round((examRemainingSeconds / (examMinutes * 60)) * 100)))
      : 0;
  const isFinalTenMinutes = examRemainingSeconds > 0 && examRemainingSeconds <= 600;

  return (
    <section
      aria-label={`${groupLabel} 實作練習與模擬考計時器`}
      style={{
        backgroundColor: '#FFFFFF',
        border: '1px solid var(--border-default)',
        borderRadius: '16px',
        padding: '18px 22px',
        marginBottom: '18px',
      }}
    >
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '12px',
          marginBottom: '14px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Timer size={18} color="#3D6B58" />
          <div>
            <div style={{ fontSize: '15px', fontWeight: 800, color: '#26343D' }}>
              {groupLabel}（{taskCode}）自主計時器（練習模式／模擬考模式）
            </div>
            <div style={{ fontSize: '12px', color: '#64748B' }}>
              練習模式可自由暫停紀錄花費時間；模擬考模式採強制倒數且進行中不可隨意暫停。
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '6px' }}>
          <button
            type="button"
            data-testid="timer-mode-practice"
            className={`btn btn-sm ${mode === 'practice' ? 'btn-primary' : 'btn-outline'}`}
            onClick={() => setMode('practice')}
          >
            <Clock size={14} />
            <span style={{ marginLeft: '4px' }}>練習計時器</span>
          </button>
          <button
            type="button"
            data-testid="timer-mode-exam"
            className={`btn btn-sm ${mode === 'exam' ? 'btn-primary' : 'btn-outline'}`}
            onClick={() => setMode('exam')}
          >
            <ShieldAlert size={14} />
            <span style={{ marginLeft: '4px' }}>模擬考倒數計時器</span>
          </button>
        </div>
      </div>

      {mode === 'practice' ? (
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '14px',
            padding: '14px 16px',
            borderRadius: '12px',
            backgroundColor: '#F5F2EA',
            border: '1px solid #D9D2C4',
          }}
        >
          <div>
            <div style={{ fontSize: '12px', fontWeight: 700, color: '#526B7B' }}>
              練習累計用時（碼表正數）
            </div>
            <div
              data-testid="practice-timer-display"
              style={{
                fontSize: '30px',
                fontWeight: 800,
                fontFamily: 'ui-monospace, SFMono-Regular, monospace',
                color: '#26343D',
                letterSpacing: '0.04em',
              }}
            >
              {formatClock(practiceSeconds)}
            </div>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
            {!practiceRunning ? (
              <button
                type="button"
                data-testid="practice-timer-start"
                className="btn btn-primary btn-sm"
                onClick={() => setPracticeRunning(true)}
              >
                <Play size={14} />
                <span style={{ marginLeft: '4px' }}>
                  {practiceSeconds > 0 ? '繼續計時' : '開始練習計時'}
                </span>
              </button>
            ) : (
              <button
                type="button"
                data-testid="practice-timer-pause"
                className="btn btn-outline btn-sm"
                onClick={() => setPracticeRunning(false)}
              >
                <Pause size={14} />
                <span style={{ marginLeft: '4px' }}>暫停</span>
              </button>
            )}
            <button
              type="button"
              data-testid="practice-timer-reset"
              className="btn btn-outline btn-sm"
              onClick={() => {
                setPracticeRunning(false);
                setPracticeSeconds(0);
              }}
            >
              <RotateCcw size={14} />
              <span style={{ marginLeft: '4px' }}>重設</span>
            </button>
          </div>
        </div>
      ) : (
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '12px',
            padding: '14px 16px',
            borderRadius: '12px',
            backgroundColor: examTimeUp ? '#FEF2F2' : isFinalTenMinutes ? '#FFFBEB' : '#F8FAFC',
            border: `1px solid ${examTimeUp ? '#FECACA' : isFinalTenMinutes ? '#FDE68A' : '#CBD5E1'}`,
          }}
        >
          {examTimeUp && (
            <div
              role="alert"
              data-testid="exam-timer-timeup-banner"
              style={{
                padding: '10px 14px',
                borderRadius: '8px',
                backgroundColor: '#DC2626',
                color: '#FFFFFF',
                fontSize: '13px',
                fontWeight: 700,
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
              }}
            >
              <Bell size={16} />
              <span>
                模擬考計時已結束（00:00:00）！請立即停止修改並使用下方檢核清單檢查「首頁檔案、超連結與背景音樂」等關鍵必檢項。
              </span>
            </div>
          )}

          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '14px' }}>
            <div>
              <div style={{ fontSize: '12px', fontWeight: 700, color: examTimeUp ? '#991B1B' : '#526B7B' }}>
                模擬考剩餘時間（設定：{examMinutes} 分鐘 · {examRunning ? '進行中已鎖定暫停' : '待機中'}）
              </div>
              <div
                data-testid="exam-timer-display"
                style={{
                  fontSize: '30px',
                  fontWeight: 800,
                  fontFamily: 'ui-monospace, SFMono-Regular, monospace',
                  color: examTimeUp ? '#991B1B' : isFinalTenMinutes ? '#B45309' : '#26343D',
                  letterSpacing: '0.04em',
                }}
              >
                {formatClock(examRemainingSeconds)}
              </div>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', alignItems: 'center' }}>
              {[240, 120, 90, 5].map((mins) => (
                <button
                  key={mins}
                  type="button"
                  disabled={examRunning}
                  className={`btn btn-sm ${examMinutes === mins ? 'btn-primary' : 'btn-outline'}`}
                  onClick={() => handleSelectExamMinutes(mins)}
                >
                  {mins === 240 ? '240 分（全場）' : `${mins} 分`}
                </button>
              ))}
            </div>
          </div>

          <div style={{ height: '7px', borderRadius: '999px', backgroundColor: '#E2E8F0', overflow: 'hidden' }}>
            <div
              style={{
                width: `${examPct}%`,
                height: '100%',
                backgroundColor: examTimeUp ? '#DC2626' : isFinalTenMinutes ? '#D97706' : '#3D6B58',
                transition: 'width 400ms linear',
              }}
            />
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '10px' }}>
            <div style={{ fontSize: '11px', color: '#64748B', display: 'flex', alignItems: 'center', gap: '5px' }}>
              <AlertTriangle size={13} color="#D97706" />
              <span>模擬考計時一旦開始即不可暫停（符合考場連續計時限制）。</span>
            </div>

            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
              <button
                type="button"
                data-testid="exam-timer-start"
                disabled={examRunning || examRemainingSeconds === 0}
                className="btn btn-primary btn-sm"
                onClick={() => {
                  setExamTimeUp(false);
                  setConfirmExamReset(false);
                  setExamRunning(true);
                }}
              >
                <Play size={14} />
                <span style={{ marginLeft: '4px' }}>
                  {examRunning ? '倒數進行中' : '開始模擬考計時'}
                </span>
              </button>
              <button
                type="button"
                data-testid="exam-timer-reset"
                className="btn btn-outline btn-sm"
                onClick={handleResetExam}
              >
                <RotateCcw size={14} />
                <span style={{ marginLeft: '4px' }}>
                  {confirmExamReset ? '再次點擊確認放棄並重設' : '重設計時'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
