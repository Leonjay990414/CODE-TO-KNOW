import crypto from 'node:crypto';
import type { EmailProvider } from './email.provider.js';
import {
  GasSendPayload,
  GasHealthPayload,
  signGasRequest,
  EmailTemplateCode,
  isAllowedTemplateCode,
} from './gas-signing.js';
import type { EmailNotificationCategory } from '@prisma/client';

export const ALLOWED_GAS_ENVIRONMENTS = ['staging', 'production', 'development', 'test'] as const;
export type GasEnvironmentName = (typeof ALLOWED_GAS_ENVIRONMENTS)[number];

const SIGNATURE_REJECTED_ERROR_CODES = new Set([
  'EMPTY_BODY',
  'INVALID_JSON',
  'INVALID_ENVELOPE',
  'INVALID_VERSION',
  'ENVIRONMENT_MISMATCH',
  'INVALID_TIMESTAMP',
  'TIMESTAMP_OUT_OF_WINDOW',
  'MISSING_REPLAY_FIELDS',
  'INVALID_SIGNATURE',
]);

const PERMANENT_NON_RETRYABLE_ERROR_CODES = new Set([
  ...SIGNATURE_REJECTED_ERROR_CODES,
  'METHOD_NOT_ALLOWED',
  'PAYLOAD_TOO_LARGE',
  'INVALID_PAYLOAD',
  'INVALID_CTK_ENV',
  'GAS_SECRET_NOT_CONFIGURED',
  'SENDER_ACCOUNT_MISMATCH',
  'SENDER_ACCOUNT_UNVERIFIABLE',
  'UNSUPPORTED_ACTION',
  'INVALID_TEMPLATE',
  'INVALID_RECIPIENT',
  'STAGING_ALLOWLIST_REQUIRED',
  'RECIPIENT_NOT_IN_TEST_ALLOWLIST',
  'INVALID_ALLOWED_ORIGIN',
  'PRODUCTION_ORIGIN_BLOCKED_IN_STAGING',
  'INVALID_ACTION_PATH',
  'REPLAY_DETECTED',
]);

const QUOTA_RETRYABLE_ERROR_CODES = new Set(['QUOTA_EXCEEDED', 'QUOTA_RESERVED_DEFERRED']);

const TRANSIENT_RETRYABLE_ERROR_CODES = new Set([
  'REPLAY_LOCK_UNAVAILABLE',
  'REPLAY_LOCK_ERROR',
  'REPLAY_LOCK_TIMEOUT',
  'REPLAY_CACHE_UNAVAILABLE',
  'REPLAY_CACHE_ERROR',
  'REPLAY_CACHE_WRITE_FAILED',
  'MAILAPP_TRANSIENT_ERROR',
]);

export interface GasProviderConfig {
  webhookUrl: string;
  hmacSecret: string;
  environment: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

export interface GasDispatchResponse {
  ok: boolean;
  status:
    | 'ACCEPTED_BY_GAS'
    | 'RETRY_SCHEDULED'
    | 'QUOTA_EXCEEDED'
    | 'REJECTED_SIGNATURE'
    | 'FAILED';
  jobId: string;
  executionId?: string;
  httpStatus?: number;
  remainingDailyQuota?: number | null;
  latencyMs: number;
  errorCode?: string;
  errorMessage?: string;
  retryable: boolean;
}

export interface GasHealthResponse {
  ok: boolean;
  httpStatus?: number;
  environment?: string;
  remainingDailyQuota?: number | null;
  mandatoryReserve?: number | null;
  latencyMs: number;
  errorCode?: string;
}

function redactErrorMessage(raw: string): string {
  return raw
    .replace(/https?:\/\/script\.google\.com\/macros\/s\/[^\s"']+/gi, '[REDACTED_GAS_URL]')
    .replace(/([a-f0-9]{32,})/gi, '[REDACTED_HEX]')
    .slice(0, 500);
}

/**
 * Google Apps Script (GAS) Signed Webhook Email Provider.
 * - Signs every request with v1 HMAC-SHA256 + timestamp + jobId + nonce.
 * - Never sends arbitrary raw HTML; uses strict templateCode allowlist + plain variables.
 * - Never logs webhook URL, HMAC secret, or plaintext verification/reset tokens.
 */
export class GasEmailProvider implements EmailProvider {
  public readonly name = 'GAS_GMAIL';
  private readonly webhookUrl: string;
  private readonly hmacSecret: string;
  private readonly environment: string;
  private readonly timeoutMs: number;
  private readonly fetchImpl: typeof fetch;

  constructor(config: GasProviderConfig) {
    if (!config.webhookUrl || !config.webhookUrl.trim()) {
      throw new Error('[GAS_CONFIG_ERROR] GAS_WEBHOOK_URL is required.');
    }
    const parsedUrl = new URL(config.webhookUrl);
    if (parsedUrl.protocol !== 'https:' && parsedUrl.hostname !== '127.0.0.1' && parsedUrl.hostname !== 'localhost') {
      throw new Error('[GAS_CONFIG_ERROR] GAS_WEBHOOK_URL must use HTTPS.');
    }
    if (!config.hmacSecret || config.hmacSecret.length < 32) {
      throw new Error('[GAS_CONFIG_ERROR] GAS_HMAC_SECRET must be at least 32 characters.');
    }
    const normalizedEnv = (config.environment || '').trim().toLowerCase();
    if (
      !normalizedEnv ||
      !(ALLOWED_GAS_ENVIRONMENTS as readonly string[]).includes(normalizedEnv)
    ) {
      throw new Error(
        `[GAS_CONFIG_ERROR] GAS_ENVIRONMENT is required and must be one of: ${ALLOWED_GAS_ENVIRONMENTS.join(', ')}.`
      );
    }

    this.webhookUrl = config.webhookUrl.trim();
    this.hmacSecret = config.hmacSecret;
    this.environment = normalizedEnv;
    this.timeoutMs = config.timeoutMs ?? 12_000;
    this.fetchImpl = config.fetchImpl ?? fetch;
  }

  public getEnvironment(): string {
    return this.environment;
  }

  /**
   * Backward-compatible EmailProvider interface implementation.
   */
  public async sendVerificationEmail(email: string, token: string): Promise<boolean> {
    const result = await this.sendTemplate({
      jobId: crypto.randomUUID(),
      to: email,
      templateCode: 'VERIFY_EMAIL',
      isMandatory: true,
      category: 'EMAIL_VERIFICATION',
      variables: {
        actionPath: `/#verify-email?token=${encodeURIComponent(token)}`,
        expiresMinutes: 1440,
      },
    });
    return result.ok;
  }

  public async sendPasswordResetEmail(email: string, token: string): Promise<boolean> {
    const result = await this.sendTemplate({
      jobId: crypto.randomUUID(),
      to: email,
      templateCode: 'PASSWORD_RESET',
      isMandatory: true,
      category: 'PASSWORD_RESET',
      variables: {
        actionPath: `/#reset-password?token=${encodeURIComponent(token)}`,
        expiresMinutes: 60,
      },
    });
    return result.ok;
  }

  public async sendTemplate(params: {
    jobId: string;
    to: string;
    templateCode: EmailTemplateCode;
    isMandatory: boolean;
    category: EmailNotificationCategory;
    subject?: string;
    variables: Record<string, string | number | boolean>;
  }): Promise<GasDispatchResponse> {
    const start = Date.now();

    if (!isAllowedTemplateCode(params.templateCode)) {
      return {
        ok: false,
        status: 'FAILED',
        jobId: params.jobId,
        latencyMs: Date.now() - start,
        errorCode: 'INVALID_TEMPLATE',
        errorMessage: 'Template code is not in allowlist.',
        retryable: false,
      };
    }

    const payload: GasSendPayload = {
      action: 'send',
      to: params.to.trim().toLowerCase(),
      templateCode: params.templateCode,
      isMandatory: params.isMandatory,
      category: params.category,
      ...(params.subject ? { subject: params.subject } : {}),
      variables: params.variables,
    };

    const envelope = signGasRequest({
      environment: this.environment,
      jobId: params.jobId,
      payload,
      secret: this.hmacSecret,
    });

    return this.postSignedEnvelope(envelope, params.jobId, start);
  }

  public async checkHealth(): Promise<GasHealthResponse> {
    const start = Date.now();
    const jobId = `health-${crypto.randomUUID()}`;
    const payload: GasHealthPayload = { action: 'health' };
    const envelope = signGasRequest({
      environment: this.environment,
      jobId,
      payload,
      secret: this.hmacSecret,
    });

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const res = await this.fetchImpl(this.webhookUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          Accept: 'application/json',
        },
        body: JSON.stringify(envelope),
        redirect: 'follow',
        signal: controller.signal,
      });

      const text = await res.text();
      let parsed: Record<string, unknown> = {};
      try {
        parsed = JSON.parse(text);
      } catch {
        return {
          ok: false,
          httpStatus: res.status,
          latencyMs: Date.now() - start,
          errorCode: 'INVALID_GAS_JSON_RESPONSE',
        };
      }

      return {
        ok: Boolean(res.ok && parsed.ok === true),
        httpStatus: res.status,
        environment: typeof parsed.environment === 'string' ? parsed.environment : undefined,
        remainingDailyQuota:
          typeof parsed.remainingDailyQuota === 'number' ? parsed.remainingDailyQuota : null,
        mandatoryReserve:
          typeof parsed.mandatoryReserve === 'number' ? parsed.mandatoryReserve : null,
        latencyMs: Date.now() - start,
        errorCode: typeof parsed.errorCode === 'string' ? parsed.errorCode : undefined,
      };
    } catch (err: unknown) {
      const isAbort = err instanceof Error && err.name === 'AbortError';
      return {
        ok: false,
        latencyMs: Date.now() - start,
        errorCode: isAbort ? 'GAS_TIMEOUT' : 'GAS_NETWORK_ERROR',
      };
    } finally {
      clearTimeout(timer);
    }
  }

  private async postSignedEnvelope(
    envelope: ReturnType<typeof signGasRequest>,
    jobId: string,
    startMs: number
  ): Promise<GasDispatchResponse> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const res = await this.fetchImpl(this.webhookUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          Accept: 'application/json',
        },
        body: JSON.stringify(envelope),
        redirect: 'follow',
        signal: controller.signal,
      });

      const latencyMs = Date.now() - startMs;
      const rawText = await res.text();
      let data: Record<string, unknown> | null = null;
      try {
        data = JSON.parse(rawText);
      } catch {
        data = null;
      }

      if (!data) {
        const retryable = res.status >= 500 || res.status === 429;
        return {
          ok: false,
          status: retryable ? 'RETRY_SCHEDULED' : 'FAILED',
          jobId,
          httpStatus: res.status,
          latencyMs,
          errorCode: 'INVALID_GAS_RESPONSE',
          errorMessage: `GAS returned non-JSON payload (HTTP ${res.status}).`,
          retryable,
        };
      }

      const remainingDailyQuota =
        typeof data.remainingDailyQuota === 'number' ? data.remainingDailyQuota : null;

      if (res.ok && data.ok === true) {
        return {
          ok: true,
          status: 'ACCEPTED_BY_GAS',
          jobId,
          executionId: typeof data.executionId === 'string' ? data.executionId : undefined,
          httpStatus: res.status,
          remainingDailyQuota,
          latencyMs,
          retryable: false,
        };
      }

      const errorCode = typeof data.errorCode === 'string' ? data.errorCode : 'GAS_ERROR';

      let retryable: boolean;
      if (PERMANENT_NON_RETRYABLE_ERROR_CODES.has(errorCode)) {
        retryable = false;
      } else if (
        QUOTA_RETRYABLE_ERROR_CODES.has(errorCode) ||
        TRANSIENT_RETRYABLE_ERROR_CODES.has(errorCode)
      ) {
        retryable = true;
      } else if (typeof data.retryable === 'boolean') {
        retryable = data.retryable;
      } else {
        retryable = res.status >= 500 || res.status === 429;
      }

      let status: GasDispatchResponse['status'] = 'FAILED';
      if (SIGNATURE_REJECTED_ERROR_CODES.has(errorCode)) {
        status = 'REJECTED_SIGNATURE';
      } else if (QUOTA_RETRYABLE_ERROR_CODES.has(errorCode)) {
        status = 'QUOTA_EXCEEDED';
      } else if (retryable) {
        status = 'RETRY_SCHEDULED';
      }

      const errorMessage =
        typeof data.message === 'string'
          ? redactErrorMessage(data.message)
          : `GAS rejected request (${errorCode})`;

      return {
        ok: false,
        status,
        jobId,
        httpStatus: res.status,
        remainingDailyQuota,
        latencyMs,
        errorCode,
        errorMessage,
        retryable,
      };
    } catch (err: unknown) {
      const latencyMs = Date.now() - startMs;
      const isAbort = err instanceof Error && err.name === 'AbortError';
      return {
        ok: false,
        status: 'RETRY_SCHEDULED',
        jobId,
        latencyMs,
        errorCode: isAbort ? 'GAS_TIMEOUT' : 'GAS_NETWORK_ERROR',
        errorMessage: isAbort
          ? `GAS request timed out after ${this.timeoutMs}ms.`
          : redactErrorMessage(err instanceof Error ? err.message : 'Network error calling GAS'),
        retryable: true,
      };
    } finally {
      clearTimeout(timer);
    }
  }
}
