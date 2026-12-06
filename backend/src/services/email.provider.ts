export interface EmailProvider {
  sendVerificationEmail(email: string, token: string): Promise<boolean>;
  sendPasswordResetEmail(email: string, token: string): Promise<boolean>;
}

/**
 * Development-only mock provider.
 * Never logs email addresses, verification links, or raw tokens.
 */
export class ConsoleEmailProvider implements EmailProvider {
  async sendVerificationEmail(
    _email: string,
    _token: string
  ): Promise<boolean> {
    console.info('[EMAIL MOCK] Verification email is not actually sent.');
    return false;
  }

  async sendPasswordResetEmail(
    _email: string,
    _token: string
  ): Promise<boolean> {
    console.info('[EMAIL MOCK] Password reset email is not actually sent.');
    return false;
  }
}

/**
 * Production provider.
 * Email delivery remains disabled until a real provider is implemented.
 */
export class DisabledEmailProvider implements EmailProvider {
  async sendVerificationEmail(
    _email: string,
    _token: string
  ): Promise<boolean> {
    console.warn('[EMAIL DISABLED] Verification email service is unavailable.');
    return false;
  }

  async sendPasswordResetEmail(
    _email: string,
    _token: string
  ): Promise<boolean> {
    console.warn('[EMAIL DISABLED] Password reset email service is unavailable.');
    return false;
  }
}

/**
 * Test & isolated mock provider.
 * Allows simulating success, failures, rejections and tracking dispatched mock emails.
 * Never connects to external network.
 */
export class MockEmailProvider implements EmailProvider {
  public sentMails: { email: string; token: string; type: 'verification' | 'password_reset' }[] = [];
  public shouldSucceed: boolean = true;
  public simulateDelayMs: number = 0;
  public failureError?: Error;

  async sendVerificationEmail(email: string, token: string): Promise<boolean> {
    if (this.simulateDelayMs > 0) {
      await new Promise((r) => setTimeout(r, this.simulateDelayMs));
    }
    if (this.failureError) {
      throw this.failureError;
    }
    if (!this.shouldSucceed) {
      return false;
    }
    this.sentMails.push({ email, token, type: 'verification' });
    return true;
  }

  async sendPasswordResetEmail(email: string, token: string): Promise<boolean> {
    if (this.simulateDelayMs > 0) {
      await new Promise((r) => setTimeout(r, this.simulateDelayMs));
    }
    if (this.failureError) {
      throw this.failureError;
    }
    if (!this.shouldSucceed) {
      return false;
    }
    this.sentMails.push({ email, token, type: 'password_reset' });
    return true;
  }

  clear(): void {
    this.sentMails = [];
    this.shouldSucceed = true;
    this.simulateDelayMs = 0;
    this.failureError = undefined;
  }
}

import { env } from '../config/env.js';
import { GasEmailProvider } from './gas-email.provider.js';
import { GmailOAuthEmailProvider } from './gmail-oauth.provider.js';

export interface EmailProviderResolutionEnv {
  NODE_ENV?: string;
  EMAIL_PROVIDER?: string;
  GAS_ENVIRONMENT?: string;
  GAS_WEBHOOK_URL?: string;
  GAS_HMAC_SECRET?: string;
  GAS_REQUEST_TIMEOUT_MS?: number;
  STAGING_SUPABASE_PROJECT_REF?: string;
  GMAIL_OAUTH_CLIENT_ID?: string;
  GMAIL_OAUTH_CLIENT_SECRET?: string;
  GMAIL_OAUTH_REFRESH_TOKEN?: string;
  GMAIL_SENDER_EMAIL?: string;
  GMAIL_SENDER_NAME?: string;
  EMAIL_APP_BASE_URL?: string;
  FRONTEND_URL?: string;
  GMAIL_REQUEST_TIMEOUT_MS?: number;
}

export function resolveConfiguredEmailProvider(
  runtimeEnv: EmailProviderResolutionEnv = env
): EmailProvider {
  const mode = runtimeEnv.EMAIL_PROVIDER;

  if (mode === 'gas') {
    const explicitGasEnv = (runtimeEnv.GAS_ENVIRONMENT || '').trim().toLowerCase();
    // Fail-Closed: NEVER derive GAS email environment from NODE_ENV or Staging DB ref.
    if (!explicitGasEnv) {
      console.warn(
        '[EMAIL CONFIG] EMAIL_PROVIDER=gas requires explicit GAS_ENVIRONMENT; falling back to DisabledEmailProvider (fail-closed).'
      );
      return new DisabledEmailProvider();
    }
    if (runtimeEnv.STAGING_SUPABASE_PROJECT_REF && explicitGasEnv !== 'staging') {
      console.warn(
        '[EMAIL CONFIG] Staging database context forbids non-staging GAS_ENVIRONMENT; falling back to DisabledEmailProvider (fail-closed).'
      );
      return new DisabledEmailProvider();
    }
    if (
      runtimeEnv.GAS_WEBHOOK_URL &&
      runtimeEnv.GAS_HMAC_SECRET &&
      runtimeEnv.GAS_HMAC_SECRET.length >= 32
    ) {
      try {
        return new GasEmailProvider({
          webhookUrl: runtimeEnv.GAS_WEBHOOK_URL,
          hmacSecret: runtimeEnv.GAS_HMAC_SECRET,
          environment: explicitGasEnv,
          timeoutMs: runtimeEnv.GAS_REQUEST_TIMEOUT_MS,
        });
      } catch {
        console.warn(
          '[EMAIL CONFIG] Invalid GasEmailProvider configuration; falling back to DisabledEmailProvider (fail-closed).'
        );
        return new DisabledEmailProvider();
      }
    }
    return new DisabledEmailProvider();
  }

  if (mode === 'gmail_oauth') {
    const explicitEnv = (runtimeEnv.GAS_ENVIRONMENT || '').trim().toLowerCase();
    if (
      explicitEnv &&
      runtimeEnv.GMAIL_OAUTH_CLIENT_ID &&
      runtimeEnv.GMAIL_OAUTH_CLIENT_SECRET &&
      runtimeEnv.GMAIL_OAUTH_REFRESH_TOKEN &&
      runtimeEnv.GMAIL_SENDER_EMAIL
    ) {
      return new GmailOAuthEmailProvider({
        clientId: runtimeEnv.GMAIL_OAUTH_CLIENT_ID,
        clientSecret: runtimeEnv.GMAIL_OAUTH_CLIENT_SECRET,
        refreshToken: runtimeEnv.GMAIL_OAUTH_REFRESH_TOKEN,
        senderEmail: runtimeEnv.GMAIL_SENDER_EMAIL,
        senderName: runtimeEnv.GMAIL_SENDER_NAME || 'CODE TO KNOW',
        appBaseUrl: runtimeEnv.EMAIL_APP_BASE_URL || runtimeEnv.FRONTEND_URL || '',
        environment: explicitEnv,
        timeoutMs: runtimeEnv.GMAIL_REQUEST_TIMEOUT_MS,
      });
    }
    return new DisabledEmailProvider();
  }

  if (mode === 'mock') {
    return new MockEmailProvider();
  }

  if (mode === 'console') {
    return new ConsoleEmailProvider();
  }

  if (mode === 'disabled') {
    return new DisabledEmailProvider();
  }

  return runtimeEnv.NODE_ENV === 'production'
    ? new DisabledEmailProvider()
    : new ConsoleEmailProvider();
}

export const emailProvider: EmailProvider = resolveConfiguredEmailProvider();
