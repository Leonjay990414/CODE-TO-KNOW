export interface OllamaProbeStatus {
  ollamaReachable: boolean;
  qwenModelReady: boolean;
  ollamaModel: string;
  availableModels: string[];
  baseUrl: string;
  error?: string;
}

export interface SanitizedOllamaModel {
  name: string;
  sizeBytes: number | null;
  family: string | null;
  license: 'Apache-2.0';
}

export interface OllamaGenerateInput {
  systemPrompt: string;
  userPrompt: string;
  temperature?: number;
  maxTokens?: number;
  model?: string;
  signal?: AbortSignal;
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
const CHAT_TIMEOUT_MS = 40_000;
const PROBE_CACHE_TTL_MS = 5000;

interface ProbeCacheEntry {
  key: string;
  expiresAt: number;
  value: OllamaProbeStatus;
  modelsMeta: SanitizedOllamaModel[];
}

let probeCache: ProbeCacheEntry | null = null;

export function getOllamaConfig(): { baseUrl: string; model: string } {
  const rawBase = (process.env.OLLAMA_BASE_URL || 'http://127.0.0.1:11434').trim();
  const baseUrl = rawBase.replace(/\/+$/, '') || 'http://127.0.0.1:11434';
  const model = (process.env.OLLAMA_MODEL || 'qwen3:1.7b').trim() || 'qwen3:1.7b';
  return { baseUrl, model };
}

export function clearOllamaProbeCache(): void {
  probeCache = null;
}

function createTimeoutSignal(
  ms: number,
  callerSignal?: AbortSignal
): { signal: AbortSignal; cleanup: () => void } {
  let timeoutSignal: AbortSignal;
  let cleanupTimeout = () => {};

  if (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function') {
    timeoutSignal = AbortSignal.timeout(ms);
  } else {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), ms);
    timeoutSignal = controller.signal;
    cleanupTimeout = () => clearTimeout(timer);
  }

  if (!callerSignal) {
    return { signal: timeoutSignal, cleanup: cleanupTimeout };
  }

  if (typeof AbortSignal !== 'undefined' && typeof AbortSignal.any === 'function') {
    return {
      signal: AbortSignal.any([timeoutSignal, callerSignal]),
      cleanup: cleanupTimeout,
    };
  }

  const combined = new AbortController();
  const onAbort = () => combined.abort();

  if (callerSignal.aborted || timeoutSignal.aborted) {
    combined.abort();
    return { signal: combined.signal, cleanup: cleanupTimeout };
  }

  callerSignal.addEventListener('abort', onAbort, { once: true });
  timeoutSignal.addEventListener('abort', onAbort, { once: true });

  return {
    signal: combined.signal,
    cleanup: () => {
      cleanupTimeout();
      callerSignal.removeEventListener('abort', onAbort);
      timeoutSignal.removeEventListener('abort', onAbort);
    },
  };
}

function isModelReady(availableModels: string[], configuredModel: string): boolean {
  const targetLower = configuredModel.toLowerCase();
  const prefix = targetLower.split(':')[0] || targetLower;
  return availableModels.some((name) => {
    const lower = name.toLowerCase();
    return (
      lower === targetLower ||
      lower.startsWith(`${prefix}:`) ||
      lower === prefix ||
      lower.startsWith('qwen3') ||
      lower.startsWith('qwen2.5') ||
      lower.includes('qwen')
    );
  });
}

export function resolveActiveQwenModel(
  availableModels: string[],
  configuredModel: string
): string {
  const targetLower = configuredModel.toLowerCase();
  const exact = availableModels.find((m) => m.toLowerCase() === targetLower);
  if (exact) return exact;

  const prefix = targetLower.split(':')[0] || targetLower;
  const byPrefix = availableModels.find((m) => {
    const lower = m.toLowerCase();
    return lower.startsWith(`${prefix}:`) || lower === prefix;
  });
  if (byPrefix) return byPrefix;

  const byQwen3 = availableModels.find((m) => m.toLowerCase().startsWith('qwen3'));
  if (byQwen3) return byQwen3;

  const byQwen25 = availableModels.find((m) => m.toLowerCase().startsWith('qwen2.5'));
  if (byQwen25) return byQwen25;

  const byAnyQwen = availableModels.find((m) => m.toLowerCase().includes('qwen'));
  return byAnyQwen || configuredModel;
}

function inferFamilyFromName(name: string): string | null {
  const base = name.split(':')[0]?.trim().toLowerCase() || '';
  if (!base) return null;
  if (base.startsWith('qwen3')) return 'qwen3';
  if (base.startsWith('qwen2.5') || base.startsWith('qwen2')) return 'qwen2';
  return base;
}

export async function probeOllamaStatus(options?: {
  bypassCache?: boolean;
}): Promise<OllamaProbeStatus> {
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
      probeCache = {
        key: cacheKey,
        expiresAt: now + PROBE_CACHE_TTL_MS,
        value: result,
        modelsMeta: [],
      };
      return result;
    }

    const payload = (await response.json()) as {
      models?: Array<{
        name?: string;
        model?: string;
        size?: number;
        details?: { family?: string; families?: string[] };
      }>;
    };

    const rawModels = Array.isArray(payload?.models) ? payload.models : [];
    const modelsMeta: SanitizedOllamaModel[] = [];
    const availableModels: string[] = [];

    for (const item of rawModels) {
      const name = (typeof item?.name === 'string' ? item.name : item?.model || '').trim();
      if (!name) continue;
      availableModels.push(name);
      const rawFamily =
        typeof item?.details?.family === 'string' && item.details.family.trim()
          ? item.details.family.trim()
          : inferFamilyFromName(name);
      modelsMeta.push({
        name,
        sizeBytes: typeof item?.size === 'number' && Number.isFinite(item.size) ? item.size : null,
        family: rawFamily,
        license: 'Apache-2.0',
      });
    }

    const result: OllamaProbeStatus = {
      ollamaReachable: true,
      qwenModelReady: isModelReady(availableModels, model),
      ollamaModel: model,
      availableModels,
      baseUrl,
    };
    probeCache = {
      key: cacheKey,
      expiresAt: now + PROBE_CACHE_TTL_MS,
      value: result,
      modelsMeta,
    };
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
    probeCache = {
      key: cacheKey,
      expiresAt: now + PROBE_CACHE_TTL_MS,
      value: result,
      modelsMeta: [],
    };
    return result;
  } finally {
    cleanup();
  }
}

export async function listSanitizedModels(options?: {
  bypassCache?: boolean;
}): Promise<SanitizedOllamaModel[]> {
  const status = await probeOllamaStatus(options);
  if (!status.ollamaReachable) {
    return [];
  }
  if (probeCache && probeCache.modelsMeta.length > 0) {
    return probeCache.modelsMeta.map((m) => ({ ...m }));
  }
  return status.availableModels.map((name) => ({
    name,
    sizeBytes: null,
    family: inferFamilyFromName(name),
    license: 'Apache-2.0',
  }));
}

export async function generateWithOllamaQwen(
  input: OllamaGenerateInput
): Promise<OllamaGenerateResult> {
  const { baseUrl, model: configuredModel } = getOllamaConfig();
  const model = (input.model || configuredModel).trim() || configuredModel;
  const { signal, cleanup } = createTimeoutSignal(CHAT_TIMEOUT_MS, input.signal);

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
        ...(model.toLowerCase().includes('qwen3') ? { think: false } : {}),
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
