const mem = new Map<string, string>();
if (typeof globalThis.window === 'undefined') {
  (globalThis as any).window = {
    localStorage: {
      getItem: (k: string) => mem.get(k) ?? null,
      setItem: (k: string, v: string) => mem.set(k, String(v)),
      removeItem: (k: string) => mem.delete(k),
      clear: () => mem.clear(),
    },
  };
}
import { beforeEach, describe, expect, it } from 'vitest';
import {
  calculateRemainingSeconds,
  clearActiveMockExam,
  createMockExamSession,
  drawMockExamQuestions,
  evaluateMockExam,
  getActiveMockExam,
  saveActiveMockExam,
  syncMockExamWrongQuestions,
} from '../src/utils/mockExamStorage';
import { ALL_OFFICIAL_THEORY_QUESTIONS } from '../src/data/questionBankAdapter';
import { getWrongQuestionsList } from '../src/utils/wrongQuestionsStorage';

describe('ZHIQ Mock Exam System (Generic Question Pool)', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('draws unique questions without mutating source pool', () => {
    const snapshotIds = ALL_OFFICIAL_THEORY_QUESTIONS.map((q) => q.id);
    const drawn = drawMockExamQuestions({ count: 80, mode: 'stratified' });
    expect(drawn.length).toBe(Math.min(80, snapshotIds.length));
    expect(new Set(drawn.map((q) => q.id)).size).toBe(drawn.length);
    expect(ALL_OFFICIAL_THEORY_QUESTIONS.map((q) => q.id)).toEqual(snapshotIds);
  });

  it('tracks remaining seconds, evaluates answers accurately without mutation, and syncs wrong questions per user', () => {
    const s = createMockExamSession('student-a', { count: 4, mode: 'random' });
    expect(calculateRemainingSeconds(s)).toBeGreaterThan(0);

    // Answer first question correctly, second incorrectly, leave rest unanswered
    const q0 = s.questions[0];
    const q1 = s.questions[1];
    s.answers[q0.id] = q0.correctAnswer;
    const wrongOpt = (['A', 'B', 'C', 'D'] as const).find((k) => k !== q1.correctAnswer) || 'A';
    s.answers[q1.id] = wrongOpt;
    saveActiveMockExam(s);

    const restored = getActiveMockExam('student-a');
    expect(restored?.questions.length).toBe(s.questions.length);

    const evaluated = evaluateMockExam(restored!);
    expect(evaluated.isSubmitted).toBe(true);
    expect(evaluated.correctCount).toBe(1);

    const synced = syncMockExamWrongQuestions('student-a', evaluated);
    expect(synced).toBe(s.questions.length - 1);
    expect(getWrongQuestionsList('student-a').some((w) => w.questionId === q1.id)).toBe(true);
    expect(getWrongQuestionsList('student-b')).toHaveLength(0);

    clearActiveMockExam('student-a');
    expect(getActiveMockExam('student-a')).toBeNull();
  });
});
