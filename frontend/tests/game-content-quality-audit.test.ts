import { describe, expect, it } from 'vitest';
import { ALL_OFFICIAL_THEORY_QUESTIONS } from '../src/data/questionBankAdapter';
import { BUG_HUNTER_LEVELS } from '../src/data/bugHunterData';
import { CODE_PUZZLE_LEVELS } from '../src/data/codePuzzleData';

describe('ZHIQ Game Content Quality Audit (Generic & Non-17300)', () => {
  it('verifies active generic question pool has valid 4-option structure and unique IDs', () => {
    expect(ALL_OFFICIAL_THEORY_QUESTIONS.length).toBeGreaterThan(0);
    const ids = new Set(ALL_OFFICIAL_THEORY_QUESTIONS.map((q) => q.id));
    expect(ids.size).toBe(ALL_OFFICIAL_THEORY_QUESTIONS.length);
    for (const q of ALL_OFFICIAL_THEORY_QUESTIONS) {
      expect(q.options).toHaveLength(4);
      expect(['A', 'B', 'C', 'D']).toContain(q.correctAnswer);
    }
  });

  it('verifies Bug Hunter and Code Puzzle levels remain non-empty and playable', () => {
    expect(BUG_HUNTER_LEVELS.length).toBeGreaterThan(0);
    expect(CODE_PUZZLE_LEVELS.length).toBeGreaterThan(0);
  });
});
