import { env } from '../config/env.js';
import { redactStringSecrets } from '../utils/redaction.js';

export interface StandaloneEmailDispatchInput {
  userId?: string | null;
  recipientEmail: string;
  templateCode:
    | 'VERIFICATION_CODE'
    | 'VERIFY_EMAIL'
    | 'PASSWORD_RESET'
    | 'PASSWORD_RESET_SUCCESS'
    | 'SECURITY_ALERT'
    | 'TEACHER_APPLICATION_SUBMITTED'
    | 'TEACHER_REVIEW_RESULT'
    | 'ADMIN_NOTIFICATION'
    | 'SYSTEM_ANNOUNCEMENT'
    | 'EXAM_PRACTICAL_REMINDER'
    | 'LEARNING_TASK';
  subject?: string;
  isMandatory?: boolean;
  dedupeKey: string;
  variables: Record<string, string | number | boolean>;
}

export interface StandaloneEmailDispatchResult {
  ok: boolean;
  status: string;
  attempts: number;
  executionId?: string;
  httpStatus?: number;
  remainingDailyQuota?: number | null;
  latencyMs?: number;
  retryable?: boolean;
  errorCode?: string | null;
  message?: string;
}

export class StandaloneEmailServiceClient {
  public isConfigured(): boolean {
    return Boolean(env.EMAIL_SERVICE_URL && env.EMAIL_SERVICE_API_KEY);
  }

  public getBaseUrl(): string | null {
    if (!env.EMAIL_SERVICE_URL) return null;
    return env.EMAIL_SERVICE_URL.trim().replace(/\/+$/, '');
  }

  /**
   * Resolve the Email Service `/api` base URL whether `EMAIL_SERVICE_URL`
   * includes a trailing `/api` suffix or is provided as a bare service origin.
   */
  public getApiBaseUrl(): string | null {
    const base = this.getBaseUrl();
    if (!base) return null;
    return /\/api$/i.test(base) ? base : `${base}/api`;
  }

  public async checkHealth(): Promise<{ ok: boolean; status: string; message?: string }> {
    const apiBaseUrl = this.getApiBaseUrl();
    if (!apiBaseUrl) {
      return { ok: false, status: 'NOT_CONFIGURED', message: 'EMAIL_SERVICE_URL not set' };
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    try {
      const res = await fetch(`${apiBaseUrl}/health`, {
        method: 'GET',
        signal: controller.signal,
      });
      if (!res.ok) {
        return { ok: false, status: `HTTP_${res.status}` };
      }
      const data = (await res.json()) as { status?: string };
      return { ok: true, status: data?.status || 'ok' };
    } catch (err) {
      return {
        ok: false,
        status: 'UNREACHABLE',
        message: redactStringSecrets(err instanceof Error ? err.message : 'Health probe failed'),
      };
    } finally {
      clearTimeout(timer);
    }
  }

  public async dispatchTemplate(
    input: StandaloneEmailDispatchInput,
    opts?: { timeoutMs?: number; maxAttempts?: number; retryDelayMs?: number }
  ): Promise<StandaloneEmailDispatchResult> {
    const apiBaseUrl = this.getApiBaseUrl();
    const apiKey = env.EMAIL_SERVICE_API_KEY;
    if (!apiBaseUrl || !apiKey) {
      return {
        ok: false,
        status: 'NOT_CONFIGURED',
        attempts: 0,
        retryable: false,
        errorCode: 'EMAIL_SERVICE_NOT_CONFIGURED',
      };
    }

    const timeoutMs = opts?.timeoutMs ?? 10_000;
    const maxAttempts = Math.max(1, Math.min(opts?.maxAttempts ?? 2, 3));
    const retryDelayMs = opts?.retryDelayMs ?? 250;

    let lastResult: StandaloneEmailDispatchResult = {
      ok: false,
      status: 'NETWORK_ERROR',
      attempts: 0,
      retryable: true,
      errorCode: 'NETWORK_ERROR',
    };

    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      const startedAt = Date.now();
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const res = await fetch(`${apiBaseUrl}/email/dispatch`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-service-api-key': apiKey,
          },
          body: JSON.stringify(input),
          signal: controller.signal,
        });

        const latencyMs = Date.now() - startedAt;
        const parsed = (await res.json().catch(() => ({}))) as {
          success?: boolean;
          data?: {
            log?: {
              status?: string;
              errorCode?: string | null;
              gasExecutionId?: string | null;
              remainingDailyQuota?: number | null;
            };
          };
          error?: { code?: string; message?: string };
        };
        const logStatus = parsed.data?.log?.status;
        if (res.ok && parsed.success && logStatus === 'ACCEPTED_BY_GAS') {
          return {
            ok: true,
            status: 'ACCEPTED_BY_GAS',
            attempts: attempt,
            executionId: parsed.data?.log?.gasExecutionId ?? undefined,
            httpStatus: res.status,
            remainingDailyQuota: parsed.data?.log?.remainingDailyQuota ?? null,
            latencyMs,
            retryable: false,
          };
        }

        const errStatus = logStatus || `HTTP_${res.status}`;
        const retryable =
          res.status >= 500 ||
          res.status === 429 ||
          errStatus === 'RETRY_SCHEDULED' ||
          errStatus === 'QUOTA_EXCEEDED';
        lastResult = {
          ok: false,
          status: errStatus,
          attempts: attempt,
          httpStatus: res.status,
          remainingDailyQuota: parsed.data?.log?.remainingDailyQuota ?? null,
          latencyMs,
          retryable,
          errorCode: parsed.error?.code || parsed.data?.log?.errorCode || 'DISPATCH_FAILED',
          message: redactStringSecrets(parsed.error?.message || `HTTP ${res.status}`),
        };
        if (!retryable || attempt >= maxAttempts) {
          return lastResult;
        }
      } catch (err) {
        const isAbort = err instanceof Error && err.name === 'AbortError';
        lastResult = {
          ok: false,
          status: isAbort ? 'TIMEOUT' : 'NETWORK_ERROR',
          attempts: attempt,
          latencyMs: Date.now() - startedAt,
          retryable: true,
          errorCode: isAbort ? 'TIMEOUT' : 'NETWORK_ERROR',
          message: redactStringSecrets(err instanceof Error ? err.message : 'Email service request failed'),
        };
        if (attempt >= maxAttempts) {
          return lastResult;
        }
      } finally {
        clearTimeout(timer);
      }

      if (retryDelayMs > 0) {
        await new Promise((r) => setTimeout(r, retryDelayMs * attempt));
      }
    }

    return lastResult;
  }
}

export const standaloneEmailServiceClient = new StandaloneEmailServiceClient();
