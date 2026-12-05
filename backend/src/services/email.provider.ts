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

export function resolveConfiguredEmailProvider(): EmailProvider {
  const mode = env.EMAIL_PROVIDER;

  if (mode === 'gas') {
    if (env.GAS_WEBHOOK_URL && env.GAS_HMAC_SECRET && env.GAS_HMAC_SECRET.length >= 32) {
      return new GasEmailProvider({
        webhookUrl: env.GAS_WEBHOOK_URL,
        hmacSecret: env.GAS_HMAC_SECRET,
        environment: env.STAGING_SUPABASE_PROJECT_REF ? 'staging' : env.NODE_ENV,
        timeoutMs: env.GAS_REQUEST_TIMEOUT_MS,
      });
    }
    return new DisabledEmailProvider();
  }

  if (mode === 'gmail_oauth') {
    if (
      env.GMAIL_OAUTH_CLIENT_ID &&
      env.GMAIL_OAUTH_CLIENT_SECRET &&
      env.GMAIL_OAUTH_REFRESH_TOKEN &&
      env.GMAIL_SENDER_EMAIL
    ) {
      return new GmailOAuthEmailProvider({
        clientId: env.GMAIL_OAUTH_CLIENT_ID,
        clientSecret: env.GMAIL_OAUTH_CLIENT_SECRET,
        refreshToken: env.GMAIL_OAUTH_REFRESH_TOKEN,
        senderEmail: env.GMAIL_SENDER_EMAIL,
        senderName: env.GMAIL_SENDER_NAME,
        appBaseUrl: env.EMAIL_APP_BASE_URL || env.FRONTEND_URL,
        environment: env.STAGING_SUPABASE_PROJECT_REF ? 'staging' : env.NODE_ENV,
        timeoutMs: env.GMAIL_REQUEST_TIMEOUT_MS,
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

  return env.NODE_ENV === 'production'
    ? new DisabledEmailProvider()
    : new ConsoleEmailProvider();
}

export const emailProvider: EmailProvider = resolveConfiguredEmailProvider();
