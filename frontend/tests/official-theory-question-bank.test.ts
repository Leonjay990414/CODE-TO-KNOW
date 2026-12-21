import { describe, expect, it } from 'vitest';
import {
  ALL_OFFICIAL_THEORY_QUESTIONS,
  OFFICIAL_SECTIONS_LIST,
} from '../src/data/questionBankAdapter';
import { DEMO_GENERIC_QUESTIONS } from '../src/data/genericQuestionBank';

describe('ZHIQ Generic Question Bank Adapter (Replaces Legacy 17300 Static Pool)', () => {
  it('provides demo generic questions cleanly marked isDemo=true with zero 17300 static dependency', () => {
    expect(DEMO_GENERIC_QUESTIONS.length).toBeGreaterThan(0);
    expect(ALL_OFFICIAL_THEORY_QUESTIONS.length).toBe(DEMO_GENERIC_QUESTIONS.length);
    for (const q of ALL_OFFICIAL_THEORY_QUESTIONS) {
      expect(q.id).not.toMatch(/^q17300/i);
      expect(q.options).toHaveLength(4);
      expect(['A', 'B', 'C', 'D']).toContain(q.correctAnswer);
      expect(q.isDemo).toBe(true);
    }
  });

  it('groups generic demo questions into sections cleanly', () => {
    expect(OFFICIAL_SECTIONS_LIST.length).toBeGreaterThan(0);
    expect(OFFICIAL_SECTIONS_LIST.every((s) => s.count >= 0)).toBe(true);
  });
});
