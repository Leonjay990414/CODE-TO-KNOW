export { WeaknessRadarChart } from './WeaknessRadarChart';
export { WeaknessSubjectCard } from './WeaknessSubjectCard';
export { AdaptiveActionCard } from './AdaptiveActionCard';
export { WeaknessSummaryBanner } from './WeaknessSummaryBanner';

export interface RecalculateCooldownResult {
  cooldownSeconds: number;
  isRateLimited: boolean;
  errorMessage: string;
}

/**
 * Evaluates whether an error response from recalculateWeaknessAnalysis is a 429 rate limit
 * and extracts exact remaining seconds.
 * Strictly adheres to ISS-007C-03:
 * 1. Only HTTP 429 or TOO_MANY_REQUESTS initiates server cooldown.
 * 2. If 429 has parseable seconds, use that value.
 * 3. If 429 has no parseable seconds, do NOT fake 10 seconds (cooldown = 0).
 * 4. 401, 403, 500, network errors strictly produce cooldown = 0.
 */
export function evaluateRecalculateError(err: {
  code?: string;
  message?: string;
  status?: number;
  [key: string]: any;
} | null | undefined): RecalculateCooldownResult {
  if (!err) {
    return {
      cooldownSeconds: 0,
      isRateLimited: false,
      errorMessage: '重新診斷失敗，請稍後重試',
    };
  }

  const code = (err.code || '').toUpperCase();
  const message = err.message || '';
  const status = typeof err.status === 'number' ? err.status : undefined;

  const isRateLimited = code === 'TOO_MANY_REQUESTS' || status === 429;

  if (isRateLimited) {
    const match = message.match(/剩餘\s*(\d+)\s*秒/);
    if (match) {
      const parsed = parseInt(match[1], 10);
      return {
        cooldownSeconds: parsed > 0 ? parsed : 0,
        isRateLimited: true,
        errorMessage: message,
      };
    }
    // Rule 3: 429 without parseable seconds -> cooldown = 0, no fake 10s
    return {
      cooldownSeconds: 0,
      isRateLimited: true,
      errorMessage: message || '請求過於頻繁，請稍後再試',
    };
  }

  // Rule 4 & 5: 401, 403, 500, Network error -> cooldown = 0
  return {
    cooldownSeconds: 0,
    isRateLimited: false,
    errorMessage: message || '重新診斷失敗，請稍後重試',
  };
}
