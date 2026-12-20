/**
 * CODE TO KNOW (碼上學) - 術科互動式實戰訓練與可靠計時引擎
 *
 * 設計重點：
 * 1. 使用時間戳差值（Date.now() - startedAtMs）計算總時間與步驟時間，避免分頁切換／休眠造成計時漂移。
 * 2. 嚴格區分「練習模式 (practice)」與「正式計時模擬模式 (exam)」。
 *    - 練習模式：允許提示、逾時後仍可繼續作答且保留程式碼。
 *    - 模擬模式：依可設定時限（預設標示「尚待教師確認」）倒數，時間到後記錄逾時秒數並鎖定編輯。
 * 3. 使用 DOMParser 與規則檢查 DOM 結構／屬性／CSS／JS；無法安全自動判斷的項目明確標示 manualReviewRequired。
 * 4. 以 localStorage 依 user / taskId / mode 隔離保存，重新整理不遺失程式碼與計時狀態。
 */

export type TrainingMode = 'practice' | 'exam';

export type StepCheckType =
  | 'dom-selector'
  | 'dom-attr-equals'
  | 'dom-attr-contains'
  | 'dom-text-includes'
  | 'css-rule'
  | 'js-pattern'
  | 'manual-review';

export interface PracticalStepCheck {
  type: StepCheckType;
  label: string;
  selector?: string;
  attr?: string;
  expected?: string;
  pattern?: string;
}

export interface PracticalTrainingStep {
  stepNumber: number; // 1..20
  title: string;
  purpose: string;
  instructions: string;
  referenceHint: string;
  exampleCode: string;
  fileTarget: string; // e.g. 'index.html'
  manualReviewRequired?: boolean;
  checks: PracticalStepCheck[];
}

export interface PracticalTaskCurriculum {
  taskId: number;
  taskCode: string; // '104301'..'104305'
  examCode: string; // '17300-104301'..
  title: string;
  defaultExamMinutes: number;
  examTimeConfirmed: boolean; // False until confirmed by official teacher specification
  examTimeNote: string;
  steps: PracticalTrainingStep[];
}

export interface StepAttemptState {
  stepNumber: number;
  studentCode: string;
  startedAtMs: number | null;
  completedAtMs: number | null;
  accumulatedMs: number;
  errorCount: number;
  fixCount: number;
  hintCount: number;
  passed: boolean;
  manualReviewed: boolean;
  lastErrors: string[];
}

export interface TrainingSessionState {
  taskId: number;
  mode: TrainingMode;
  examDurationMinutes: number;
  startedAtMs: number | null;
  endedAtMs: number | null;
  accumulatedMs: number;
  isRunning: boolean;
  isLocked: boolean;
  isOvertime: boolean;
  overtimeMs: number;
  currentStepNumber: number;
  steps: Record<number, StepAttemptState>;
  updatedAtMs: number;
}

export interface StepValidationResult {
  passed: boolean;
  manualReviewRequired: boolean;
  passedChecks: string[];
  errors: string[];
}

export interface TrainingSummaryReport {
  taskId: number;
  mode: TrainingMode;
  totalSteps: number;
  completedSteps: number;
  remainingSteps: number;
  accuracyPercent: number;
  totalErrors: number;
  totalFixes: number;
  totalHints: number;
  totalElapsedMs: number;
  isOvertime: boolean;
  overtimeMs: number;
  stepDurations: Array<{ stepNumber: number; title: string; elapsedMs: number; errors: number; passed: boolean }>;
  weakStepNumbers: number[];
}

const STORAGE_PREFIX = 'ctk_practical_training_v1';

export function buildTrainingStorageKey(userScope: string, taskId: number, mode: TrainingMode): string {
  return `${STORAGE_PREFIX}:${userScope || 'guest'}:${taskId}:${mode}`;
}

export function createInitialTrainingSession(
  taskId: number,
  mode: TrainingMode,
  examDurationMinutes: number,
  steps: PracticalTrainingStep[]
): TrainingSessionState {
  const stepMap: Record<number, StepAttemptState> = {};
  for (const s of steps) {
    stepMap[s.stepNumber] = {
      stepNumber: s.stepNumber,
      studentCode: '',
      startedAtMs: null,
      completedAtMs: null,
      accumulatedMs: 0,
      errorCount: 0,
      fixCount: 0,
      hintCount: 0,
      passed: false,
      manualReviewed: false,
      lastErrors: [],
    };
  }
  return {
    taskId,
    mode,
    examDurationMinutes: Math.max(1, Math.floor(examDurationMinutes || 120)),
    startedAtMs: null,
    endedAtMs: null,
    accumulatedMs: 0,
    isRunning: false,
    isLocked: false,
    isOvertime: false,
    overtimeMs: 0,
    currentStepNumber: 1,
    steps: stepMap,
    updatedAtMs: Date.now(),
  };
}

export function startTrainingSession(session: TrainingSessionState, nowMs = Date.now()): TrainingSessionState {
  if (session.isLocked || session.isRunning) return session;
  const activeStep = session.steps[session.currentStepNumber];
  const nextSteps = { ...session.steps };
  if (activeStep && activeStep.startedAtMs === null) {
    nextSteps[session.currentStepNumber] = {
      ...activeStep,
      startedAtMs: nowMs,
    };
  }
  return {
    ...session,
    startedAtMs: nowMs,
    endedAtMs: null,
    isRunning: true,
    steps: nextSteps,
    updatedAtMs: nowMs,
  };
}

export function computeElapsedMs(session: TrainingSessionState, nowMs = Date.now()): number {
  const runningDelta = session.isRunning && session.startedAtMs !== null ? Math.max(0, nowMs - session.startedAtMs) : 0;
  return session.accumulatedMs + runningDelta;
}

export function computeRemainingMs(session: TrainingSessionState, nowMs = Date.now()): number {
  const limitMs = session.examDurationMinutes * 60 * 1000;
  return Math.max(0, limitMs - computeElapsedMs(session, nowMs));
}

export function computeOvertimeMs(session: TrainingSessionState, nowMs = Date.now()): number {
  const limitMs = session.examDurationMinutes * 60 * 1000;
  return Math.max(0, computeElapsedMs(session, nowMs) - limitMs);
}

export function applyTimeoutCheck(session: TrainingSessionState, nowMs = Date.now()): TrainingSessionState {
  if (!session.isRunning) return session;
  const overtimeMs = computeOvertimeMs(session, nowMs);
  if (overtimeMs <= 0) return session;

  if (session.mode === 'exam') {
    const totalElapsed = computeElapsedMs(session, nowMs);
    return {
      ...session,
      accumulatedMs: totalElapsed,
      startedAtMs: null,
      endedAtMs: nowMs,
      isRunning: false,
      isLocked: true,
      isOvertime: true,
      overtimeMs,
      updatedAtMs: nowMs,
    };
  }

  // Practice mode: flag overtime, never delete student code or lock editor
  if (session.isOvertime && Math.abs(session.overtimeMs - overtimeMs) < 500) {
    return session;
  }
  return {
    ...session,
    isOvertime: true,
    overtimeMs,
    updatedAtMs: nowMs,
  };
}

export function pauseTrainingSession(session: TrainingSessionState, nowMs = Date.now()): TrainingSessionState {
  if (!session.isRunning) return session;
  const elapsed = computeElapsedMs(session, nowMs);
  const overtimeMs = computeOvertimeMs(session, nowMs);
  return {
    ...session,
    accumulatedMs: elapsed,
    startedAtMs: null,
    isRunning: false,
    isOvertime: overtimeMs > 0,
    overtimeMs,
    updatedAtMs: nowMs,
  };
}

export function finishTrainingSession(session: TrainingSessionState, nowMs = Date.now()): TrainingSessionState {
  const elapsed = computeElapsedMs(session, nowMs);
  const overtimeMs = computeOvertimeMs(session, nowMs);
  return {
    ...session,
    accumulatedMs: elapsed,
    startedAtMs: null,
    endedAtMs: nowMs,
    isRunning: false,
    isLocked: session.mode === 'exam' ? true : session.isLocked,
    isOvertime: overtimeMs > 0,
    overtimeMs,
    updatedAtMs: nowMs,
  };
}

export function computeStepElapsedMs(step: StepAttemptState, nowMs = Date.now(), sessionRunning = true): number {
  if (step.completedAtMs !== null) return step.accumulatedMs;
  if (!sessionRunning || step.startedAtMs === null) return step.accumulatedMs;
  return step.accumulatedMs + Math.max(0, nowMs - step.startedAtMs);
}

export function validatePracticalStep(step: PracticalTrainingStep, rawCode: string): StepValidationResult {
  const code = rawCode || '';
  const passedChecks: string[] = [];
  const errors: string[] = [];

  if (!code.trim()) {
    return {
      passed: false,
      manualReviewRequired: Boolean(step.manualReviewRequired),
      passedChecks: [],
      errors: ['請先輸入程式碼後再進行檢查。'],
    };
  }

  let doc: Document | null = null;
  if (typeof DOMParser !== 'undefined') {
    try {
      doc = new DOMParser().parseFromString(code, 'text/html');
    } catch {
      doc = null;
    }
  }

  for (const check of step.checks) {
    if (check.type === 'manual-review') {
      passedChecks.push(`${check.label}（需人工視覺複核）`);
      continue;
    }

    if (check.type === 'dom-selector' && check.selector) {
      const ok = doc ? Boolean(doc.querySelector(check.selector)) : new RegExp(`<${check.selector}\\b`, 'i').test(code);
      if (ok) passedChecks.push(check.label);
      else errors.push(`缺少必要 DOM 元素：${check.label}（選擇器：${check.selector}）`);
      continue;
    }

    if (check.type === 'dom-attr-equals' && check.selector && check.attr && check.expected !== undefined) {
      const el = doc ? doc.querySelector(check.selector) : null;
      const val = el?.getAttribute(check.attr) ?? '';
      const ok = doc
        ? val.trim().toLowerCase() === check.expected.trim().toLowerCase()
        : new RegExp(`${check.attr}\\s*=\\s*["']${check.expected}["']`, 'i').test(code);
      if (ok) passedChecks.push(check.label);
      else errors.push(`屬性不符：${check.label}（預期 ${check.attr}="${check.expected}"）`);
      continue;
    }

    if (check.type === 'dom-attr-contains' && check.selector && check.attr && check.expected !== undefined) {
      const el = doc ? doc.querySelector(check.selector) : null;
      const val = el?.getAttribute(check.attr) ?? '';
      const ok = doc
        ? val.toLowerCase().includes(check.expected.toLowerCase())
        : code.toLowerCase().includes(check.expected.toLowerCase());
      if (ok) passedChecks.push(check.label);
      else errors.push(`屬性內容缺漏：${check.label}（${check.attr} 應包含 "${check.expected}"）`);
      continue;
    }

    if (check.type === 'dom-text-includes' && check.expected !== undefined) {
      const targetText =
        check.selector && doc ? doc.querySelector(check.selector)?.textContent || '' : doc?.body?.textContent || code;
      const ok =
        targetText.includes(check.expected) || code.includes(check.expected);
      if (ok) passedChecks.push(check.label);
      else errors.push(`文字內容不符：${check.label}（應包含「${check.expected}」）`);
      continue;
    }

    if (check.type === 'css-rule' && check.pattern) {
      const ok = new RegExp(check.pattern, 'i').test(code);
      if (ok) passedChecks.push(check.label);
      else errors.push(`CSS 樣式未達要求：${check.label}`);
      continue;
    }

    if (check.type === 'js-pattern' && check.pattern) {
      const ok = new RegExp(check.pattern, 'i').test(code);
      if (ok) passedChecks.push(check.label);
      else errors.push(`JavaScript 語法或互動缺漏：${check.label}`);
    }
  }

  return {
    passed: errors.length === 0,
    manualReviewRequired: Boolean(step.manualReviewRequired),
    passedChecks,
    errors,
  };
}

export function buildTrainingSummary(
  session: TrainingSessionState,
  steps: PracticalTrainingStep[],
  nowMs = Date.now()
): TrainingSummaryReport {
  let completedSteps = 0;
  let totalErrors = 0;
  let totalFixes = 0;
  let totalHints = 0;
  const weakStepNumbers: number[] = [];
  const stepDurations: TrainingSummaryReport['stepDurations'] = [];

  for (const s of steps) {
    const state = session.steps[s.stepNumber];
    const elapsedMs = state ? computeStepElapsedMs(state, nowMs, session.isRunning) : 0;
    const errors = state?.errorCount ?? 0;
    const passed = Boolean(state?.passed);
    if (passed) completedSteps++;
    else weakStepNumbers.push(s.stepNumber);
    if (passed && errors >= 2 && !weakStepNumbers.includes(s.stepNumber)) {
      weakStepNumbers.push(s.stepNumber);
    }
    totalErrors += errors;
    totalFixes += state?.fixCount ?? 0;
    totalHints += state?.hintCount ?? 0;
    stepDurations.push({ stepNumber: s.stepNumber, title: s.title, elapsedMs, errors, passed });
  }

  const totalSteps = steps.length;
  const attempts = completedSteps + totalErrors;
  const accuracyPercent = attempts > 0 ? Math.round((completedSteps / attempts) * 100) : 0;

  return {
    taskId: session.taskId,
    mode: session.mode,
    totalSteps,
    completedSteps,
    remainingSteps: Math.max(0, totalSteps - completedSteps),
    accuracyPercent,
    totalErrors,
    totalFixes,
    totalHints,
    totalElapsedMs: computeElapsedMs(session, nowMs),
    isOvertime: session.isOvertime || computeOvertimeMs(session, nowMs) > 0,
    overtimeMs: Math.max(session.overtimeMs, computeOvertimeMs(session, nowMs)),
    stepDurations,
    weakStepNumbers,
  };
}

export function loadTrainingSession(
  userScope: string,
  taskId: number,
  mode: TrainingMode,
  examDurationMinutes: number,
  steps: PracticalTrainingStep[]
): TrainingSessionState {
  const fallback = createInitialTrainingSession(taskId, mode, examDurationMinutes, steps);
  if (typeof window === 'undefined' || !window.localStorage) return fallback;
  try {
    const raw = window.localStorage.getItem(buildTrainingStorageKey(userScope, taskId, mode));
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<TrainingSessionState>;
    if (!parsed || parsed.taskId !== taskId || parsed.mode !== mode) return fallback;
    return {
      ...fallback,
      ...parsed,
      steps: {
        ...fallback.steps,
        ...(parsed.steps || {}),
      },
    };
  } catch {
    return fallback;
  }
}

export function saveTrainingSession(userScope: string, session: TrainingSessionState): boolean {
  if (typeof window === 'undefined' || !window.localStorage) return false;
  try {
    window.localStorage.setItem(
      buildTrainingStorageKey(userScope, session.taskId, session.mode),
      JSON.stringify(session)
    );
    return true;
  } catch {
    return false;
  }
}
