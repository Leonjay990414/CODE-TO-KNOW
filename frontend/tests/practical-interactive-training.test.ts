import { beforeEach, describe, expect, it } from 'vitest';
import { PRACTICAL_STEP_CURRICULA, getPracticalCurriculum } from '../src/data/practicalStepCurriculum';
import {
  applyTimeoutCheck,
  buildTrainingSummary,
  computeElapsedMs,
  computeOvertimeMs,
  computeRemainingMs,
  computeStepElapsedMs,
  createInitialTrainingSession,
  loadTrainingSession,
  saveTrainingSession,
  startTrainingSession,
  validatePracticalStep,
} from '../src/utils/practicalTrainingEngine';

describe('Practical Interactive Training & Timestamp-Delta Timer System', () => {
  beforeEach(() => {
    const store = new Map<string, string>();
    (globalThis as any).window = {
      localStorage: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => { store.set(k, String(v)); },
        removeItem: (k: string) => { store.delete(k); },
        clear: () => { store.clear(); },
      },
    };
  });

  it('defines 20 real ordered steps for each of the 5 tasks (100 steps total) with unconfirmed exam duration notice', () => {
    expect(PRACTICAL_STEP_CURRICULA).toHaveLength(5);
    const total = PRACTICAL_STEP_CURRICULA.reduce((sum, c) => sum + c.steps.length, 0);
    expect(total).toBe(100);
    for (const c of PRACTICAL_STEP_CURRICULA) {
      expect(c.steps).toHaveLength(20);
      expect(c.examTimeConfirmed).toBe(false);
      expect(c.steps[0].stepNumber).toBe(1);
      expect(c.steps[19].stepNumber).toBe(20);
    }
  });

  it('starts timer immediately and calculates elapsed/remaining/overtime via timestamp delta', () => {
    const cur = getPracticalCurriculum(1);
    const init = createInitialTrainingSession(1, 'exam', 10, cur.steps);
    const t0 = 1_000_000;
    const running = startTrainingSession(init, t0);
    expect(running.isRunning).toBe(true);
    expect(running.startedAtMs).toBe(t0);
    expect(running.steps[1].startedAtMs).toBe(t0);

    // Simulate background tab sleep jump of 7 minutes
    const t7 = t0 + 7 * 60 * 1000;
    expect(computeElapsedMs(running, t7)).toBe(7 * 60 * 1000);
    expect(computeRemainingMs(running, t7)).toBe(3 * 60 * 1000);
    expect(computeOvertimeMs(running, t7)).toBe(0);
    expect(computeStepElapsedMs(running.steps[1], t7, true)).toBe(7 * 60 * 1000);
  });

  it('separates practice mode (continues after timeout) from exam mode (locks editor on timeout)', () => {
    const cur = getPracticalCurriculum(2);
    const t0 = 2_000_000;
    const tAfter = t0 + 12 * 60 * 1000; // 2 min overtime on 10 min limit

    const practice = startTrainingSession(createInitialTrainingSession(2, 'practice', 10, cur.steps), t0);
    practice.steps[1].studentCode = '<div>keep me</div>';
    const practiceTimeout = applyTimeoutCheck(practice, tAfter);
    expect(practiceTimeout.isOvertime).toBe(true);
    expect(practiceTimeout.overtimeMs).toBe(2 * 60 * 1000);
    expect(practiceTimeout.isLocked).toBe(false);
    expect(practiceTimeout.isRunning).toBe(true);
    expect(practiceTimeout.steps[1].studentCode).toBe('<div>keep me</div>');

    const exam = startTrainingSession(createInitialTrainingSession(2, 'exam', 10, cur.steps), t0);
    exam.steps[1].studentCode = '<div>exam draft</div>';
    const examTimeout = applyTimeoutCheck(exam, tAfter);
    expect(examTimeout.isOvertime).toBe(true);
    expect(examTimeout.overtimeMs).toBe(2 * 60 * 1000);
    expect(examTimeout.isLocked).toBe(true);
    expect(examTimeout.isRunning).toBe(false);
    expect(examTimeout.steps[1].studentCode).toBe('<div>exam draft</div>');
  });

  it('validates DOM/CSS/JS checks accurately and flags manual-review steps', () => {
    const task1 = getPracticalCurriculum(1);
    const step4 = task1.steps[3]; // title check
    const bad = validatePracticalStep(step4, '<html><head><title>Wrong</title></head></html>');
    expect(bad.passed).toBe(false);
    expect(bad.errors.length).toBeGreaterThan(0);

    const ok = validatePracticalStep(step4, '<html><head><title>國立科技高中─校園社團介紹網</title></head></html>');
    expect(ok.passed).toBe(true);

    const step9 = task1.steps[8]; // manual logo composite check
    expect(step9.manualReviewRequired).toBe(true);
    const manualRes = validatePracticalStep(step9, '<!-- logo done -->');
    expect(manualRes.manualReviewRequired).toBe(true);
  });

  it('persists training session and computes summary report accurately', () => {
    const cur = getPracticalCurriculum(3);
    const t0 = 5_000_000;
    const session = startTrainingSession(createInitialTrainingSession(3, 'practice', 60, cur.steps), t0);
    session.steps[1].studentCode = '<!DOCTYPE html><html><head></head><body></body></html>';
    session.steps[1].passed = true;
    session.steps[1].completedAtMs = t0 + 30_000;
    session.steps[1].accumulatedMs = 30_000;
    session.steps[2].errorCount = 2;
    session.steps[2].fixCount = 1;
    session.steps[2].hintCount = 1;

    expect(saveTrainingSession('stu-1', session)).toBe(true);
    const loaded = loadTrainingSession('stu-1', 3, 'practice', 60, cur.steps);
    expect(loaded.steps[1].studentCode).toContain('<!DOCTYPE html>');
    expect(loaded.steps[2].errorCount).toBe(2);

    const summary = buildTrainingSummary(loaded, cur.steps, t0 + 60_000);
    expect(summary.completedSteps).toBe(1);
    expect(summary.remainingSteps).toBe(19);
    expect(summary.totalErrors).toBe(2);
    expect(summary.totalFixes).toBe(1);
    expect(summary.totalHints).toBe(1);
    expect(summary.totalElapsedMs).toBe(60_000);
    expect(summary.weakStepNumbers).toContain(2);
  });
});
