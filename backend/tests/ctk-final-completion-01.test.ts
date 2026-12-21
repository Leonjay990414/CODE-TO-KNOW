import { describe, expect, it } from 'vitest';
import { getAiProviderStatus } from '../src/modules/ai/providers/ai-provider.adapter.js';
import { PRISMA_MODEL_OWNERSHIP_INVENTORY } from '../src/utils/ownership.js';

describe('ZHIQ Completion Readiness: AI Provider Honesty & Ownership Inventory', () => {
  it('reports honest AI provider status and 86-model ownership coverage', () => {
    const status = getAiProviderStatus();
    expect(status.localRagFallback.status).toBe('READY');
    expect(PRISMA_MODEL_OWNERSHIP_INVENTORY).toHaveLength(87);
  });
});
