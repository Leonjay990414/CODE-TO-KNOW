import { describe, expect, it } from 'vitest';
import { PRISMA_MODEL_OWNERSHIP_INVENTORY } from '../src/utils/ownership.js';

describe('ZHIQ Ownership & Access Rules Integrity', () => {
  it('covers all 86 Prisma models including generic question banks', () => {
    expect(PRISMA_MODEL_OWNERSHIP_INVENTORY).toHaveLength(87);
    const names = new Set(PRISMA_MODEL_OWNERSHIP_INVENTORY.map((m) => m.model));
    expect(names.has('QuestionBank')).toBe(true);
    expect(names.has('QuestionBankItem')).toBe(true);
    expect(names.has('QuestionBankCandidate')).toBe(true);
  });
});
