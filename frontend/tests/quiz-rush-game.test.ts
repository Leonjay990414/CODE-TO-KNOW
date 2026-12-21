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
  calculateQuestionPoints,
  calculateRoundStars,
  drawQuizQuestions,
} from '../src/utils/quizRushEngine';
import { ALL_OFFICIAL_THEORY_QUESTIONS } from '../src/data/questionBankAdapter';
import {
  getWrongQuestionsList,
  recordCorrectAttempt,
  recordWrongAttempt,
} from '../src/utils/wrongQuestionsStorage';

describe('ZHIQ Quiz Rush & Wrong Questions Integration (Generic Pool)', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('draws unique generic questions and filters strictly by section', () => {
    const drawn = drawQuizQuestions('all', 6);
    expect(drawn.length).toBe(Math.min(6, ALL_OFFICIAL_THEORY_QUESTIONS.length));
    expect(new Set(drawn.map((q) => q.id)).size).toBe(drawn.length);

    const sec01 = drawQuizQuestions('01', 10);
    expect(sec01.length).toBeGreaterThan(0);
    for (const q of sec01) {
      expect(q.officialSection).toBe('01');
    }
  });

  it('calculates points and stars accurately and isolates wrong questions per student', () => {
    expect(calculateQuestionPoints(true, 10, 2)).toBeGreaterThan(0);
    expect(calculateQuestionPoints(false, 10, 0)).toBe(0);
    expect(calculateRoundStars(95)).toBe(3);

    const q = ALL_OFFICIAL_THEORY_QUESTIONS[0];
    recordWrongAttempt('rush-alice', {
      questionId: q.id,
      topic: q.sectionName,
      question: q.question,
      selectedAnswer: 'A',
      correctAnswer: q.correctAnswer,
      explanation: q.explanation,
    });
    expect(getWrongQuestionsList('rush-alice')).toHaveLength(1);
    expect(getWrongQuestionsList('rush-bob')).toHaveLength(0);

    const updated = recordCorrectAttempt('rush-alice', q.id);
    expect(typeof updated).toBe('boolean');
    expect(getWrongQuestionsList('rush-alice')).toHaveLength(1);
    expect(getWrongQuestionsList('rush-bob')).toHaveLength(0);
  });
});
