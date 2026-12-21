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
  createMockExamSession,
  drawMockExamQuestions,
  getLastFirstQuestionId,
} from '../src/utils/mockExamStorage';
import { ALL_OFFICIAL_THEORY_QUESTIONS } from '../src/data/questionBankAdapter';

describe('ZHIQ Learning UX: Mock Exam Draw & First-Question Rotation', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('draws unique questions up to available pool size without duplicates', () => {
    const poolSize = ALL_OFFICIAL_THEORY_QUESTIONS.length;
    const drawn = drawMockExamQuestions({ count: 80, mode: 'random' });
    expect(drawn.length).toBe(Math.min(80, poolSize));
    const ids = new Set(drawn.map((q) => q.id));
    expect(ids.size).toBe(drawn.length);
  });

  it('persists lastFirstQuestionId and excludes it cleanly on consecutive sessions when pool >= 2', () => {
    const s1 = createMockExamSession('ux-user-1', { count: 4, mode: 'random' });
    const firstId = s1.questions[0]?.id;
    expect(firstId).toBeTruthy();
    expect(getLastFirstQuestionId('ux-user-1')).toBe(firstId);

    const s2 = drawMockExamQuestions({
      count: 4,
      mode: 'random',
      excludeFirstQuestionId: firstId,
    });
    if (ALL_OFFICIAL_THEORY_QUESTIONS.length >= 2) {
      expect(s2[0]?.id).not.toBe(firstId);
    }
  });
});
