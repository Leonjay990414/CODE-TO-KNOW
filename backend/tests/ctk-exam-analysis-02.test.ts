import { describe, expect, it } from 'vitest';
import { generateWithAiAdapter } from '../src/modules/ai/providers/ai-provider.adapter.js';

describe('ZHIQ Exam Analysis & AI Provider Fallback Integrity', () => {
  it('returns honest LOCAL_RAG_FALLBACK metadata when external Gemini API key is absent', async () => {
    const res = await generateWithAiAdapter(
      {
        systemPrompt: '你是學習助教',
        userPrompt: '請解釋什麼是雜湊表？',
      },
      { allowExternalNetwork: false }
    );
    expect(res.usedFallback).toBe(true);
    expect(res.provider).toBe('LOCAL_RAG_FALLBACK');
    expect(res.text.length).toBeGreaterThan(0);
  });
});
