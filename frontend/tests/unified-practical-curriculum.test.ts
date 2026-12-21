import { describe, expect, it } from 'vitest';
import {
  UNIFIED_PRACTICAL_TASKS,
  UNIFIED_QUESTION_BANK,
} from '../src/data/unifiedQuestionBankData';

describe('ZHIQ Legacy Unified 17300/11900 Purge Verification', () => {
  it('confirms static 17300/11900 unified arrays are empty and decoupled', () => {
    expect(UNIFIED_QUESTION_BANK).toEqual([]);
    expect(UNIFIED_PRACTICAL_TASKS).toEqual([]);
  });
});
