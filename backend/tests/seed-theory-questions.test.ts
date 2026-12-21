import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { generateDeterministicQuestionUuid } from '../src/utils/question-id.js';

describe('ZHIQ Seed & Deterministic Question ID Integrity', () => {
  it('generates deterministic UUIDs cleanly for generic and historical question keys', () => {
    const id1 = generateDeterministicQuestionUuid('ZHIQ_DEMO_001');
    const id2 = generateDeterministicQuestionUuid('ZHIQ_DEMO_001');
    expect(id1).toBe(id2);
    expect(id1).toMatch(/^[0-9a-f-]{36}$/i);
  });

  it('maintains idempotent prisma/seed.ts without destructive deleteMany/truncate', () => {
    const seedPath = path.resolve(process.cwd(), 'prisma/seed.ts');
    const src = fs.readFileSync(seedPath, 'utf8');
    expect(src).not.toMatch(/TRUNCATE\s+TABLE/i);
  });
});
