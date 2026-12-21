import { describe, expect, it } from 'vitest';
import {
  OFFICIAL_THEORY_TOTAL_QUESTIONS,
  SAMPLE_THEORY_QUESTIONS,
} from '../src/data/theoryQuestionsData';

describe('ZHIQ Legacy 17300 Theory Purge Verification', () => {
  it('confirms static 17300 theory pool is cleared in favor of PostgreSQL generic banks', () => {
    expect(OFFICIAL_THEORY_TOTAL_QUESTIONS).toBe(0);
    expect(SAMPLE_THEORY_QUESTIONS).toEqual([]);
  });
});
