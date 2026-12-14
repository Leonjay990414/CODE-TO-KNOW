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
    | 'TEACHER_REVIEW_RESULT';
  subject?: string;
  isMandatory?: boolean;
  dedupeKey: string;
  variables: Record<string, string | number | boolean>;
}

export class StandaloneEmailServiceClient {
  public isConfigured(): boolean {
    return Boolean(env.EMAIL_SERVICE_URL && env.EMAIL_SERVICE_API_KEY);
  }

  public getBaseUrl(): string | null {
    if (!env.EMAIL_SERVICE_URL) return null;
    return env.EMAIL_SERVICE_URL.trim().replace(/\/+$/, '');
  }

  public async checkHealth(): Promise<{ ok: boolean; status: string; message?: string }> {
    const baseUrl = this.getBaseUrl();
    if (!baseUrl) {
      return { ok: false, status: 'NOT_CONFIGURED', message: 'EMAIL_SERVICE_URL not set' };
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    try {
      const res = await fetch(`${baseUrl}/health`, {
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
  ): Promise<{ ok: boolean; status: string; attempts: number; errorCode?: string | null; message?: string }> {
    const baseUrl = this.getBaseUrl();
    const apiKey = env.EMAIL_SERVICE_API_KEY;
    if (!baseUrl || !apiKey) {
      return { ok: false, status: 'NOT_CONFIGURED', attempts: 0, errorCode: 'EMAIL_SERVICE_NOT_CONFIGURED' };
    }

    const timeoutMs = opts?.timeoutMs ?? 10_000;
    const maxAttempts = Math.max(1, Math.min(opts?.maxAttempts ?? 2, 3));
    const retryDelayMs = opts?.retryDelayMs ?? 250;

    let lastResult: { ok: boolean; status: string; attempts: number; errorCode?: string | null; message?: string } = {
      ok: false,
      status: 'NETWORK_ERROR',
      attempts: 0,
      errorCode: 'NETWORK_ERROR',
    };

    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const res = await fetch(`${baseUrl}/email/dispatch`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-service-api-key': apiKey,
          },
          body: JSON.stringify(input),
          signal: controller.signal,
        });

        const parsed = (await res.json().catch(() => ({}))) as {
          success?: boolean;
          data?: { log?: { status?: string; errorCode?: string | null } };
          error?: { code?: string; message?: string };
        };
        if (res.ok && parsed.success) {
          return {
            ok: true,
            status: parsed.data?.log?.status || 'ACCEPTED_BY_GAS',
            attempts: attempt,
          };
        }

        const errStatus = parsed.data?.log?.status || `HTTP_${res.status}`;
        lastResult = {
          ok: false,
          status: errStatus,
          attempts: attempt,
          errorCode: parsed.error?.code || parsed.data?.log?.errorCode || 'DISPATCH_FAILED',
          message: redactStringSecrets(parsed.error?.message || `HTTP ${res.status}`),
        };
        const retryable = res.status >= 500 || res.status === 429;
        if (!retryable || attempt >= maxAttempts) {
          return lastResult;
        }
      } catch (err) {
        const isAbort = err instanceof Error && err.name === 'AbortError';
        lastResult = {
          ok: false,
          status: isAbort ? 'TIMEOUT' : 'NETWORK_ERROR',
          attempts: attempt,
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
