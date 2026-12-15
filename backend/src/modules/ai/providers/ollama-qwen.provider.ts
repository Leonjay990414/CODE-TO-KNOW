export interface OllamaProbeStatus {
  ollamaReachable: boolean;
  qwenModelReady: boolean;
  ollamaModel: string;
  availableModels: string[];
  baseUrl: string;
  error?: string;
}

export interface OllamaGenerateInput {
  systemPrompt: string;
  userPrompt: string;
  temperature?: number;
  maxTokens?: number;
}

export type OllamaGenerateResult =
  | {
      ok: true;
      content: string;
      model: string;
      evalCount?: number;
      promptEvalCount?: number;
    }
  | {
      ok: false;
      reason: string;
      model: string;
    };

const PROBE_TIMEOUT_MS = 1500;
const CHAT_TIMEOUT_MS = 15_000;
const PROBE_CACHE_TTL_MS = 5000;

interface ProbeCacheEntry {
  key: string;
  expiresAt: number;
  value: OllamaProbeStatus;
}

let probeCache: ProbeCacheEntry | null = null;

export function getOllamaConfig(): { baseUrl: string; model: string } {
  const rawBase = (process.env.OLLAMA_BASE_URL || 'http://127.0.0.1:11434').trim();
  const baseUrl = rawBase.replace(/\/+$/, '') || 'http://127.0.0.1:11434';
  const model = (process.env.OLLAMA_MODEL || 'qwen2.5:7b').trim() || 'qwen2.5:7b';
  return { baseUrl, model };
}

export function clearOllamaProbeCache(): void {
  probeCache = null;
}

function createTimeoutSignal(ms: number): { signal: AbortSignal; cleanup: () => void } {
  if (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function') {
    return { signal: AbortSignal.timeout(ms), cleanup: () => {} };
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  return {
    signal: controller.signal,
    cleanup: () => clearTimeout(timer),
  };
}

function isModelReady(availableModels: string[], configuredModel: string): boolean {
  const targetLower = configuredModel.toLowerCase();
  const prefix = targetLower.split(':')[0] || targetLower;
  return availableModels.some((name) => {
    const lower = name.toLowerCase();
    return lower === targetLower || lower.startsWith(`${prefix}:`) || lower === prefix || lower.includes('qwen');
  });
}

export async function probeOllamaStatus(options?: { bypassCache?: boolean }): Promise<OllamaProbeStatus> {
  const { baseUrl, model } = getOllamaConfig();
  const cacheKey = `${baseUrl}|${model}`;
  const now = Date.now();

  if (!options?.bypassCache && probeCache && probeCache.key === cacheKey && now < probeCache.expiresAt) {
    return probeCache.value;
  }

  const { signal, cleanup } = createTimeoutSignal(PROBE_TIMEOUT_MS);
  try {
    const response = await fetch(`${baseUrl}/api/tags`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal,
    });

    if (!response.ok) {
      const result: OllamaProbeStatus = {
        ollamaReachable: false,
        qwenModelReady: false,
        ollamaModel: model,
        availableModels: [],
        baseUrl,
        error: `HTTP_${response.status}`,
      };
      probeCache = { key: cacheKey, expiresAt: now + PROBE_CACHE_TTL_MS, value: result };
      return result;
    }

    const payload = (await response.json()) as {
      models?: Array<{ name?: string; model?: string }>;
    };

    const availableModels = Array.isArray(payload?.models)
      ? payload.models
          .map((item) => (typeof item?.name === 'string' ? item.name : item?.model || '').trim())
          .filter(Boolean)
      : [];

    const result: OllamaProbeStatus = {
      ollamaReachable: true,
      qwenModelReady: isModelReady(availableModels, model),
      ollamaModel: model,
      availableModels,
      baseUrl,
    };
    probeCache = { key: cacheKey, expiresAt: now + PROBE_CACHE_TTL_MS, value: result };
    return result;
  } catch (err) {
    const message = err instanceof Error ? err.message : 'OLLAMA_UNREACHABLE';
    const result: OllamaProbeStatus = {
      ollamaReachable: false,
      qwenModelReady: false,
      ollamaModel: model,
      availableModels: [],
      baseUrl,
      error: message,
    };
    probeCache = { key: cacheKey, expiresAt: now + PROBE_CACHE_TTL_MS, value: result };
    return result;
  } finally {
    cleanup();
  }
}

export async function generateWithOllamaQwen(input: OllamaGenerateInput): Promise<OllamaGenerateResult> {
  const { baseUrl, model } = getOllamaConfig();
  const { signal, cleanup } = createTimeoutSignal(CHAT_TIMEOUT_MS);

  try {
    const response = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      signal,
      body: JSON.stringify({
        model,
        stream: false,
        options: {
          temperature: input.temperature ?? 0.3,
          num_predict: input.maxTokens ?? 900,
        },
        messages: [
          { role: 'system', content: input.systemPrompt },
          { role: 'user', content: input.userPrompt },
        ],
      }),
    });

    if (!response.ok) {
      return {
        ok: false,
        model,
        reason: `OLLAMA_HTTP_${response.status}`,
      };
    }

    const payload = (await response.json()) as {
      message?: { content?: string };
      response?: string;
      model?: string;
      eval_count?: number;
      prompt_eval_count?: number;
    };

    const rawContent =
      typeof payload?.message?.content === 'string'
        ? payload.message.content
        : typeof payload?.response === 'string'
          ? payload.response
          : '';

    const content = rawContent.trim();
    if (!content) {
      return {
        ok: false,
        model: payload?.model || model,
        reason: 'OLLAMA_EMPTY_RESPONSE',
      };
    }

    return {
      ok: true,
      content,
      model: payload?.model || model,
      evalCount: payload?.eval_count,
      promptEvalCount: payload?.prompt_eval_count,
    };
  } catch (err) {
    const reason = err instanceof Error ? err.message : 'OLLAMA_REQUEST_FAILED';
    return {
      ok: false,
      model,
      reason,
    };
  } finally {
    cleanup();
  }
}
