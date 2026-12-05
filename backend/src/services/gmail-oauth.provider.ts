import crypto from 'node:crypto';
import type { EmailNotificationCategory } from '@prisma/client';
import type { EmailProvider } from './email.provider.js';
import type { GasDispatchResponse, GasHealthResponse } from './gas-email.provider.js';
import { EmailTemplateCode, isAllowedTemplateCode } from './gas-signing.js';
import { renderOfficialTemplate, sanitizeHeader } from './email.templates.js';

export interface GmailOAuthProviderConfig {
  clientId: string;
  clientSecret: string;
  refreshToken: string;
  senderEmail: string;
  senderName?: string;
  appBaseUrl: string;
  environment?: string;
  timeoutMs?: number;
  tokenEndpoint?: string;
  gmailApiBaseUrl?: string;
  fetchImpl?: typeof fetch;
}

const DEFAULT_OAUTH_TOKEN_ENDPOINT = 'https://oauth2.googleapis.com/token';
const DEFAULT_GMAIL_API_BASE_URL = 'https://gmail.googleapis.com/gmail/v1';

function redactGmailError(raw: string): string {
  return raw
    .replace(/Bearer\s+[A-Za-z0-9._~+/-]+=*/gi, 'Bearer [REDACTED]')
    .replace(/refresh_token=[^&\s"']+/gi, 'refresh_token=[REDACTED]')
    .replace(/client_secret=[^&\s"']+/gi, 'client_secret=[REDACTED]')
    .replace(/ya29\.[A-Za-z0-9._-]+/g, '[REDACTED_ACCESS_TOKEN]')
    .replace(/1\/\/[A-Za-z0-9._-]+/g, '[REDACTED_REFRESH_TOKEN]')
    .slice(0, 500);
}

function encodeMimeWordUtf8(value: string): string {
  const clean = sanitizeHeader(value);
  return `=?UTF-8?B?${Buffer.from(clean, 'utf8').toString('base64')}?=`;
}

function toBase64Url(input: string | Buffer): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

/**
 * Builds a strict RFC 2822 multipart/alternative MIME message encoded in base64url for Gmail API v1.
 * Enforces single recipient and CRLF header-injection neutralization.
 */
export function buildGmailRawMimeMessage(params: {
  fromEmail: string;
  fromName?: string;
  toEmail: string;
  subject: string;
  textBody: string;
  htmlBody: string;
  jobId: string;
}): string {
  const cleanTo = params.toEmail.trim().toLowerCase();
  if (/[\r\n,;\s<>]/.test(cleanTo) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanTo)) {
    throw new Error('INVALID_RECIPIENT');
  }

  const cleanFromEmail = params.fromEmail.trim().toLowerCase();
  if (/[\r\n,;\s<>]/.test(cleanFromEmail) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanFromEmail)) {
    throw new Error('INVALID_SENDER');
  }

  const fromHeader = params.fromName
    ? `${encodeMimeWordUtf8(params.fromName)} <${cleanFromEmail}>`
    : cleanFromEmail;
  const subjectHeader = encodeMimeWordUtf8(params.subject);
  const boundary = `ctk_alt_${crypto.randomBytes(12).toString('hex')}`;
  const dateHeader = new Date().toUTCString();
  const safeJobId = sanitizeHeader(params.jobId).replace(/[^A-Za-z0-9._-]/g, '').slice(0, 64);

  const lines = [
    `From: ${fromHeader}`,
    `To: ${cleanTo}`,
    `Subject: ${subjectHeader}`,
    `Date: ${dateHeader}`,
    `MIME-Version: 1.0`,
    `X-CTK-Job-Id: ${safeJobId}`,
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
    '',
    `--${boundary}`,
    'Content-Type: text/plain; charset="UTF-8"',
    'Content-Transfer-Encoding: base64',
    '',
    Buffer.from(params.textBody, 'utf8').toString('base64'),
    '',
    `--${boundary}`,
    'Content-Type: text/html; charset="UTF-8"',
    'Content-Transfer-Encoding: base64',
    '',
    Buffer.from(params.htmlBody, 'utf8').toString('base64'),
    '',
    `--${boundary}--`,
    '',
  ];

  return toBase64Url(lines.join('\r\n'));
}

/**
 * Direct Gmail REST API + OAuth 2.0 Refresh Token Email Provider.
 * - Uses native fetch (zero extra third-party SDK dependencies).
 * - Never embeds or logs OAuth client secrets, refresh tokens, or access tokens.
 * - Renders strictly from allowlisted 8 official CODE TO KNOW templates with origin-locked links.
 */
export class GmailOAuthEmailProvider implements EmailProvider {
  public readonly name = 'GMAIL_OAUTH';
  private readonly clientId: string;
  private readonly clientSecret: string;
  private readonly refreshToken: string;
  private readonly senderEmail: string;
  private readonly senderName: string;
  private readonly appBaseUrl: string;
  private readonly environment: string;
  private readonly timeoutMs: number;
  private readonly tokenEndpoint: string;
  private readonly gmailApiBaseUrl: string;
  private readonly fetchImpl: typeof fetch;

  private cachedAccessToken: string | null = null;
  private accessTokenExpiresAtMs: number = 0;

  constructor(config: GmailOAuthProviderConfig) {
    if (
      !config.clientId?.trim() ||
      !config.clientSecret?.trim() ||
      !config.refreshToken?.trim() ||
      !config.senderEmail?.trim()
    ) {
      throw new Error(
        '[GMAIL_OAUTH_CONFIG_ERROR] clientId, clientSecret, refreshToken, and senderEmail are required.'
      );
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(config.senderEmail.trim())) {
      throw new Error('[GMAIL_OAUTH_CONFIG_ERROR] senderEmail must be a valid email address.');
    }

    this.clientId = config.clientId.trim();
    this.clientSecret = config.clientSecret.trim();
    this.refreshToken = config.refreshToken.trim();
    this.senderEmail = config.senderEmail.trim().toLowerCase();
    this.senderName = (config.senderName || '碼上學 CODE TO KNOW（測試環境）').trim();
    this.appBaseUrl = config.appBaseUrl.trim().replace(/\/+$/, '');
    this.environment = config.environment || 'staging';
    this.timeoutMs = config.timeoutMs ?? 12_000;
    this.tokenEndpoint = config.tokenEndpoint ?? DEFAULT_OAUTH_TOKEN_ENDPOINT;
    this.gmailApiBaseUrl = (config.gmailApiBaseUrl ?? DEFAULT_GMAIL_API_BASE_URL).replace(/\/+$/, '');
    this.fetchImpl = config.fetchImpl ?? fetch;
  }

  public clearCachedToken(): void {
    this.cachedAccessToken = null;
    this.accessTokenExpiresAtMs = 0;
  }

  private async fetchWithTimeout(url: string, init: RequestInit): Promise<Response> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      return await this.fetchImpl(url, { ...init, signal: controller.signal });
    } finally {
      clearTimeout(timer);
    }
  }

  /**
   * Exchanges the configured OAuth 2.0 refresh token for a short-lived Gmail access token.
   */
  public async getAccessToken(forceRefresh: boolean = false): Promise<string> {
    if (!forceRefresh && this.cachedAccessToken && Date.now() < this.accessTokenExpiresAtMs) {
      return this.cachedAccessToken;
    }

    const formBody = new URLSearchParams({
      client_id: this.clientId,
      client_secret: this.clientSecret,
      refresh_token: this.refreshToken,
      grant_type: 'refresh_token',
    });

    const res = await this.fetchWithTimeout(this.tokenEndpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Accept: 'application/json',
      },
      body: formBody.toString(),
    });

    const rawText = await res.text();
    let parsed: Record<string, unknown> = {};
    try {
      parsed = JSON.parse(rawText);
    } catch {
      parsed = {};
    }

    if (!res.ok || typeof parsed.access_token !== 'string' || !parsed.access_token) {
      const oauthErr = typeof parsed.error === 'string' ? parsed.error : `HTTP_${res.status}`;
      const err = new Error(`GMAIL_OAUTH_TOKEN_ERROR:${oauthErr}`);
      (err as Error & { httpStatus?: number; retryable?: boolean; errorCode?: string }).httpStatus =
        res.status;
      (err as Error & { httpStatus?: number; retryable?: boolean; errorCode?: string }).retryable =
        res.status >= 500 || res.status === 429;
      (err as Error & { httpStatus?: number; retryable?: boolean; errorCode?: string }).errorCode =
        oauthErr === 'invalid_grant' ? 'GMAIL_OAUTH_INVALID_GRANT' : 'GMAIL_OAUTH_TOKEN_FAILED';
      throw err;
    }

    const expiresInSec = typeof parsed.expires_in === 'number' && parsed.expires_in > 120
      ? parsed.expires_in
      : 3500;
    this.cachedAccessToken = parsed.access_token;
    // Refresh 60 seconds before expiration
    this.accessTokenExpiresAtMs = Date.now() + (expiresInSec - 60) * 1000;
    return this.cachedAccessToken;
  }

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

    let rawMime: string;
    try {
      const rendered = renderOfficialTemplate({
        templateCode: params.templateCode,
        variables: params.variables,
        allowedOrigin: this.appBaseUrl,
        customSubject: params.subject,
      });

      rawMime = buildGmailRawMimeMessage({
        fromEmail: this.senderEmail,
        fromName: this.senderName,
        toEmail: params.to,
        subject: rendered.subject,
        textBody: rendered.text,
        htmlBody: rendered.html,
        jobId: params.jobId,
      });
    } catch (err) {
      const code = err instanceof Error ? err.message : 'TEMPLATE_RENDER_ERROR';
      return {
        ok: false,
        status: 'FAILED',
        jobId: params.jobId,
        latencyMs: Date.now() - start,
        errorCode: code.slice(0, 64),
        errorMessage: `Failed to build Gmail MIME payload (${code}).`,
        retryable: false,
      };
    }

    try {
      let token = await this.getAccessToken(false);
      let res = await this.postGmailSend(token, rawMime);

      // Single transparent refresh if cached access token expired early (HTTP 401)
      if (res.status === 401) {
        this.clearCachedToken();
        token = await this.getAccessToken(true);
        res = await this.postGmailSend(token, rawMime);
      }

      const latencyMs = Date.now() - start;
      const rawText = await res.text();
      let data: Record<string, unknown> = {};
      try {
        data = JSON.parse(rawText);
      } catch {
        data = {};
      }

      if (res.ok && typeof data.id === 'string' && data.id) {
        return {
          ok: true,
          status: 'ACCEPTED_BY_GAS',
          jobId: params.jobId,
          executionId: `gmail_${data.id}`,
          httpStatus: res.status,
          remainingDailyQuota: null,
          latencyMs,
          retryable: false,
        };
      }

      const apiError = (data.error as { message?: string; status?: string } | undefined) || {};
      const isQuota = res.status === 429 || /quota|rateLimitExceeded|userRateLimitExceeded/i.test(rawText);
      const isAuth = res.status === 401 || res.status === 403;
      const retryable = !isAuth && (res.status >= 500 || isQuota);

      return {
        ok: false,
        status: isQuota ? 'QUOTA_EXCEEDED' : isAuth ? 'REJECTED_SIGNATURE' : retryable ? 'RETRY_SCHEDULED' : 'FAILED',
        jobId: params.jobId,
        httpStatus: res.status,
        remainingDailyQuota: null,
        latencyMs,
        errorCode: isQuota
          ? 'QUOTA_EXCEEDED'
          : isAuth
            ? 'GMAIL_OAUTH_UNAUTHORIZED'
            : retryable
              ? 'GMAIL_TRANSIENT_ERROR'
              : 'GMAIL_SEND_FAILED',
        errorMessage: redactGmailError(apiError.message || `Gmail API rejected request (HTTP ${res.status}).`),
        retryable,
      };
    } catch (err: unknown) {
      const latencyMs = Date.now() - start;
      const isAbort = err instanceof Error && err.name === 'AbortError';
      const typedErr = err as Error & { httpStatus?: number; retryable?: boolean; errorCode?: string };
      const retryable = isAbort ? true : typedErr.retryable ?? true;
      const isAuthErr = typedErr.errorCode === 'GMAIL_OAUTH_INVALID_GRANT' || typedErr.errorCode === 'GMAIL_OAUTH_TOKEN_FAILED';

      return {
        ok: false,
        status: isAuthErr ? 'REJECTED_SIGNATURE' : retryable ? 'RETRY_SCHEDULED' : 'FAILED',
        jobId: params.jobId,
        httpStatus: typedErr.httpStatus,
        latencyMs,
        errorCode: isAbort ? 'GMAIL_TIMEOUT' : typedErr.errorCode || 'GMAIL_NETWORK_ERROR',
        errorMessage: isAbort
          ? `Gmail API request timed out after ${this.timeoutMs}ms.`
          : redactGmailError(err instanceof Error ? err.message : 'Network error calling Gmail API'),
        retryable: isAuthErr ? false : retryable,
      };
    }
  }

  private async postGmailSend(accessToken: string, rawMime: string): Promise<Response> {
    return this.fetchWithTimeout(`${this.gmailApiBaseUrl}/users/me/messages/send`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json; charset=utf-8',
        Accept: 'application/json',
      },
      body: JSON.stringify({ raw: rawMime }),
    });
  }

  /**
   * Non-sending OAuth + Gmail profile health check (GET /users/me/profile).
   */
  public async checkHealth(): Promise<GasHealthResponse> {
    const start = Date.now();
    try {
      const token = await this.getAccessToken(false);
      const res = await this.fetchWithTimeout(`${this.gmailApiBaseUrl}/users/me/profile`, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/json',
        },
      });

      const rawText = await res.text();
      let parsed: Record<string, unknown> = {};
      try {
        parsed = JSON.parse(rawText);
      } catch {
        parsed = {};
      }

      if (res.ok && typeof parsed.emailAddress === 'string') {
        return {
          ok: true,
          httpStatus: res.status,
          environment: this.environment,
          remainingDailyQuota: null,
          mandatoryReserve: null,
          latencyMs: Date.now() - start,
        };
      }

      return {
        ok: false,
        httpStatus: res.status,
        environment: this.environment,
        latencyMs: Date.now() - start,
        errorCode: res.status === 401 || res.status === 403 ? 'GMAIL_OAUTH_UNAUTHORIZED' : 'GMAIL_PROFILE_ERROR',
      };
    } catch (err: unknown) {
      const isAbort = err instanceof Error && err.name === 'AbortError';
      const typedErr = err as Error & { errorCode?: string; httpStatus?: number };
      return {
        ok: false,
        httpStatus: typedErr.httpStatus,
        environment: this.environment,
        latencyMs: Date.now() - start,
        errorCode: isAbort ? 'GMAIL_TIMEOUT' : typedErr.errorCode || 'GMAIL_NETWORK_ERROR',
      };
    }
  }
}
