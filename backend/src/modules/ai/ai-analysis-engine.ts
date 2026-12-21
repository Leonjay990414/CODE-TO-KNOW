/**
 * 智慧題庫平台 — 統一 AI 教材分析引擎
 *
 * 契約：
 * - 所有分析結果必須保留 sourceMaterial、sourcePage、sourceSegment、confidence、provider、generatedAt。
 * - 沒有實際教材來源支持的答案，必須標示 uncertain: true，不得虛構引用。
 * - 未設定真實 AI 金鑰時，明確回報 LOCAL_RAG_FALLBACK，不得偽裝為 Gemini。
 */

import {
  generateWithAiAdapter,
  SecretProviderAdapter,
} from './providers/ai-provider.adapter.js';
import type { AiProviderCategory } from '../generic-banks/generic-bank.service.js';

export interface MaterialSourceRef {
  sourceMaterial: string;
  sourcePage?: number | null;
  sourceSegment?: string | null;
}

export interface AnalysisEnvelope<T> extends MaterialSourceRef {
  data: T;
  confidence: number;
  uncertain: boolean;
  provider: string;
  providerCategory: AiProviderCategory;
  usedFallback: boolean;
  generatedAt: string;
}

export interface MaterialInput extends MaterialSourceRef {
  text: string;
}

function inferPage(text: string, explicitPage?: number | null): number | null {
  if (explicitPage !== undefined && explicitPage !== null) return explicitPage;
  const m = text.match(/\[第\s*(\d+)\s*頁\]/);
  return m ? Number(m[1]) : null;
}

function cleanText(text: string): string {
  return text.replace(/\[第\s*\d+\s*頁\]\s*/g, '').trim();
}

export async function summarizeMaterial(
  input: MaterialInput,
  options?: { secrets?: SecretProviderAdapter; allowExternalNetwork?: boolean }
): Promise<AnalysisEnvelope<{ summary: string }>> {
  const cleaned = cleanText(input.text);
  const page = inferPage(input.text, input.sourcePage);
  const ai = await generateWithAiAdapter(
    {
      systemPrompt: '請產生精簡教材摘要，僅限依據提供的教材內容，不得虛構資訊。',
      userPrompt: cleaned.slice(0, 2000),
      contextSources: cleaned
        ? [{ id: input.sourceMaterial, title: input.sourceMaterial, snippet: cleaned.slice(0, 200) }]
        : [],
    },
    options
  );

  const summary = ai.usedFallback
    ? `【離線摘要】${cleaned.slice(0, 160)}${cleaned.length > 160 ? '...' : ''}`
    : ai.text;

  return {
    data: { summary },
    sourceMaterial: input.sourceMaterial,
    sourcePage: page,
    sourceSegment: input.sourceSegment ?? (cleaned ? cleaned.slice(0, 120) : null),
    confidence: ai.usedFallback ? 0.45 : 0.85,
    uncertain: !cleaned || ai.usedFallback,
    provider: ai.provider,
    providerCategory: ai.usedFallback ? 'LOCAL_RAG_FALLBACK' : 'REAL_AI_PROVIDER',
    usedFallback: ai.usedFallback,
    generatedAt: new Date().toISOString(),
  };
}

export async function extractKnowledgePoints(
  input: MaterialInput,
  options?: { secrets?: SecretProviderAdapter; allowExternalNetwork?: boolean }
): Promise<AnalysisEnvelope<{ points: string[] }>> {
  const cleaned = cleanText(input.text);
  const page = inferPage(input.text, input.sourcePage);
  const ai = await generateWithAiAdapter(
    {
      systemPrompt: '請擷取教材核心知識點，並標記來源。',
      userPrompt: cleaned.slice(0, 2000),
      contextSources: cleaned
        ? [{ id: input.sourceMaterial, title: input.sourceMaterial, snippet: cleaned.slice(0, 200) }]
        : [],
    },
    options
  );

  const points = cleaned
    .split(/[。！？\n]/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 6)
    .slice(0, 5);

  return {
    data: { points },
    sourceMaterial: input.sourceMaterial,
    sourcePage: page,
    sourceSegment: input.sourceSegment ?? (points[0] || null),
    confidence: points.length > 0 ? (ai.usedFallback ? 0.5 : 0.85) : 0.1,
    uncertain: points.length === 0 || ai.usedFallback,
    provider: ai.provider,
    providerCategory: ai.usedFallback ? 'LOCAL_RAG_FALLBACK' : 'REAL_AI_PROVIDER',
    usedFallback: ai.usedFallback,
    generatedAt: new Date().toISOString(),
  };
}

export async function classifyMaterial(
  input: MaterialInput
): Promise<AnalysisEnvelope<{ category: string; tags: string[] }>> {
  const cleaned = cleanText(input.text);
  const page = inferPage(input.text, input.sourcePage);

  let category = '一般學科';
  if (/安全|加密|驗證|密碼|權限|網路/.test(cleaned)) category = '資訊安全';
  else if (/資料|表格|正規化|資料庫|SQL/.test(cleaned)) category = '資料處理';
  else if (/程式|函式|演算法|變數/.test(cleaned)) category = '程式設計';

  return {
    data: { category, tags: [category, '教材分析'] },
    sourceMaterial: input.sourceMaterial,
    sourcePage: page,
    sourceSegment: input.sourceSegment ?? (cleaned.slice(0, 80) || null),
    confidence: cleaned ? 0.65 : 0.1,
    uncertain: !cleaned,
    provider: 'LOCAL_RULE_CLASSIFIER',
    providerCategory: 'LOCAL_RAG_FALLBACK',
    usedFallback: true,
    generatedAt: new Date().toISOString(),
  };
}

export async function explainQuestion(
  input: MaterialInput & { question: string; correctAnswer: string },
  options?: { secrets?: SecretProviderAdapter; allowExternalNetwork?: boolean }
): Promise<AnalysisEnvelope<{ explanation: string }>> {
  const cleaned = cleanText(input.text);
  const page = inferPage(input.text, input.sourcePage);
  const ai = await generateWithAiAdapter(
    {
      systemPrompt: '請依教材原文解釋題目與正確答案，無來源時不得虛構。',
      userPrompt: `題目：${input.question}\n答案：${input.correctAnswer}\n教材：${cleaned.slice(0, 1200)}`,
      contextSources: cleaned
        ? [{ id: input.sourceMaterial, title: input.sourceMaterial, snippet: cleaned.slice(0, 200) }]
        : [],
    },
    options
  );

  return {
    data: { explanation: ai.text },
    sourceMaterial: input.sourceMaterial,
    sourcePage: page,
    sourceSegment: input.sourceSegment ?? (cleaned.slice(0, 120) || null),
    confidence: ai.usedFallback ? 0.45 : 0.85,
    uncertain: !cleaned || ai.usedFallback,
    provider: ai.provider,
    providerCategory: ai.usedFallback ? 'LOCAL_RAG_FALLBACK' : 'REAL_AI_PROVIDER',
    usedFallback: ai.usedFallback,
    generatedAt: new Date().toISOString(),
  };
}

export function detectDuplicateQuestions(
  candidateText: string,
  existingQuestions: string[]
): { isDuplicate: boolean; matchedIndex: number | null } {
  const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ');
  const target = norm(candidateText);
  const idx = existingQuestions.findIndex((q) => norm(q) === target);
  return { isDuplicate: idx >= 0, matchedIndex: idx >= 0 ? idx : null };
}

export function validateAnswerWithSource(
  input: MaterialInput & { proposedAnswer: string }
): AnalysisEnvelope<{ hasSourceSupport: boolean; reason: string }> {
  const cleaned = cleanText(input.text).toLowerCase();
  const ans = input.proposedAnswer.trim().toLowerCase();
  const page = inferPage(input.text, input.sourcePage);

  if (!cleaned || !ans) {
    return {
      data: { hasSourceSupport: false, reason: '教材內容或答案為空，無法驗證來源支持度。' },
      sourceMaterial: input.sourceMaterial,
      sourcePage: page,
      sourceSegment: null,
      confidence: 0,
      uncertain: true,
      provider: 'LOCAL_SOURCE_VALIDATOR',
      providerCategory: 'LOCAL_RAG_FALLBACK',
      usedFallback: true,
      generatedAt: new Date().toISOString(),
    };
  }

  const tokens = ans.split(/[\s,，。；;]+/).filter((t) => t.length >= 2);
  const matchedTokens = tokens.filter((t) => cleaned.includes(t));
  const hasSourceSupport =
    cleaned.includes(ans) || (tokens.length > 0 && matchedTokens.length / tokens.length >= 0.5);

  return {
    data: {
      hasSourceSupport,
      reason: hasSourceSupport
        ? '教材原文中包含與答案一致之關鍵概念或敘述。'
        : '教材原文未找到足夠支持此答案的依據，系統標示為不確定。',
    },
    sourceMaterial: input.sourceMaterial,
    sourcePage: page,
    sourceSegment: hasSourceSupport ? cleaned.slice(0, 120) : null,
    confidence: hasSourceSupport ? 0.8 : 0.15,
    uncertain: !hasSourceSupport,
    provider: 'LOCAL_SOURCE_VALIDATOR',
    providerCategory: 'LOCAL_RAG_FALLBACK',
    usedFallback: true,
    generatedAt: new Date().toISOString(),
  };
}
