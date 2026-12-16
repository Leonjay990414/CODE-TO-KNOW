import { prisma } from '../../config/database.js';
import { env } from '../../config/env.js';

export type AiServiceModeSetting = 'ENABLED' | 'DISABLED' | 'OFFLINE_RULES';

export interface AiUsageLimits {
  maxPromptLength: number;
  rateLimitPerMinute: number;
}

export interface AiGovernanceConfig {
  aiEnabled: boolean;
  modeSetting: AiServiceModeSetting;
  usageLimits: AiUsageLimits;
}

export interface AiRuntimeTelemetrySnapshot {
  requestsTotal: number;
  errorsTotal: number;
  lastErrorAt: string | null;
  totalLatencyMs: number;
  averageLatencyMs: number | null;
  byEndpoint: Record<string, number>;
}

const DEFAULT_USAGE_LIMITS: AiUsageLimits = {
  maxPromptLength: 2000,
  rateLimitPerMinute: 20,
};

const CONFIG_CACHE_TTL_MS = 3_000;
let cachedConfig: { expiresAt: number; value: AiGovernanceConfig } | null = null;

// In-memory runtime telemetry
let requestsTotal = 0;
let errorsTotal = 0;
let lastErrorAt: string | null = null;
let totalLatencyMs = 0;
const byEndpoint = new Map<string, number>();

export function invalidateAiGovernanceConfigCache(): void {
  cachedConfig = null;
}

export function resetAiTelemetry(): void {
  requestsTotal = 0;
  errorsTotal = 0;
  lastErrorAt = null;
  totalLatencyMs = 0;
  byEndpoint.clear();
}

export function recordAiTelemetry(endpoint: string, durationMs: number, isError: boolean): void {
  requestsTotal += 1;
  const safeDuration = Number.isFinite(durationMs) && durationMs >= 0 ? Math.round(durationMs) : 0;
  totalLatencyMs += safeDuration;
  byEndpoint.set(endpoint, (byEndpoint.get(endpoint) ?? 0) + 1);
  if (isError) {
    errorsTotal += 1;
    lastErrorAt = new Date().toISOString();
  }
}

export function getAiTelemetrySnapshot(): AiRuntimeTelemetrySnapshot {
  const endpointCounts: Record<string, number> = {};
  for (const [key, count] of byEndpoint.entries()) {
    endpointCounts[key] = count;
  }

  return {
    requestsTotal,
    errorsTotal,
    lastErrorAt,
    totalLatencyMs,
    averageLatencyMs: requestsTotal > 0 ? Math.round((totalLatencyMs / requestsTotal) * 10) / 10 : null,
    byEndpoint: endpointCounts,
  };
}

function parseModeSetting(rawJson: unknown): { aiEnabled: boolean; modeSetting: AiServiceModeSetting } {
  if (!rawJson || typeof rawJson !== 'object') {
    return { aiEnabled: true, modeSetting: 'ENABLED' };
  }
  const obj = rawJson as { mode?: unknown; aiEnabled?: unknown };
  if (obj.aiEnabled === false || obj.mode === 'DISABLED') {
    return { aiEnabled: false, modeSetting: 'DISABLED' };
  }
  if (obj.mode === 'OFFLINE_RULES') {
    return { aiEnabled: true, modeSetting: 'OFFLINE_RULES' };
  }
  return { aiEnabled: true, modeSetting: 'ENABLED' };
}

function parseUsageLimits(rawJson: unknown): AiUsageLimits {
  if (!rawJson || typeof rawJson !== 'object') {
    return { ...DEFAULT_USAGE_LIMITS };
  }
  const obj = rawJson as { maxPromptLength?: unknown; rateLimitPerMinute?: unknown };
  const maxPromptLength =
    typeof obj.maxPromptLength === 'number' && Number.isFinite(obj.maxPromptLength) && obj.maxPromptLength >= 100
      ? Math.min(8000, Math.round(obj.maxPromptLength))
      : DEFAULT_USAGE_LIMITS.maxPromptLength;
  const rateLimitPerMinute =
    typeof obj.rateLimitPerMinute === 'number' &&
    Number.isFinite(obj.rateLimitPerMinute) &&
    obj.rateLimitPerMinute >= 1
      ? Math.min(1000, Math.round(obj.rateLimitPerMinute))
      : DEFAULT_USAGE_LIMITS.rateLimitPerMinute;

  return { maxPromptLength, rateLimitPerMinute };
}

/**
 * Reads optional `SystemSetting` keys `ai_service_mode` and `ai_usage_limits` safely.
 * Gracefully falls back to defaults when PostgreSQL is offline or unseeded (e.g. unit tests).
 */
export async function getAiGovernanceConfig(options?: {
  bypassCache?: boolean;
}): Promise<AiGovernanceConfig> {
  const now = Date.now();
  const useCache = env.NODE_ENV !== 'test' && !options?.bypassCache;
  if (useCache && cachedConfig && now < cachedConfig.expiresAt) {
    return cachedConfig.value;
  }

  let modeRaw: unknown = null;
  let limitsRaw: unknown = null;

  try {
    const repo = (prisma as any)?.systemSetting;
    if (repo && typeof repo.findUnique === 'function') {
      const [modeRow, limitsRow] = await Promise.all([
        repo.findUnique({ where: { key: 'ai_service_mode' } }).catch(() => null),
        repo.findUnique({ where: { key: 'ai_usage_limits' } }).catch(() => null),
      ]);
      modeRaw = modeRow?.valueJson ?? null;
      limitsRaw = limitsRow?.valueJson ?? null;
    }
  } catch {
    // Gracefully tolerate offline / unseeded DB in unit tests
  }

  const parsedMode = parseModeSetting(modeRaw);
  const usageLimits = parseUsageLimits(limitsRaw);
  const config: AiGovernanceConfig = {
    aiEnabled: parsedMode.aiEnabled,
    modeSetting: parsedMode.modeSetting,
    usageLimits,
  };

  if (env.NODE_ENV !== 'test') {
    cachedConfig = {
      expiresAt: now + CONFIG_CACHE_TTL_MS,
      value: config,
    };
  }

  return config;
}
