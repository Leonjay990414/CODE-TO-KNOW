/**
 * CODE TO KNOW — Unified Secret Provider Contracts
 *
 * Security Guarantees:
 * - Backend-only access; secrets are never serialized to frontend responses.
 * - Explicit allowlist prevents arbitrary secret enumeration.
 * - Empty secret payloads are strictly rejected (never treated as valid).
 * - Error messages never echo secret values or access tokens.
 */

export const ALLOWED_SECRET_NAMES: ReadonlySet<string> = new Set([
  'SUPABASE_STORAGE_SERVICE_KEY',
  'GOOGLE_CLIENT_SECRET',
  'GAS_HMAC_SECRET',
  'EMAIL_SERVICE_API_KEY',
  'SESSION_SECRET',
  'VERIFICATION_CODE_PEPPER',
  'ADMIN_BOOTSTRAP_TOKEN',
]);

export type SecretErrorCode =
  | 'DISABLED'
  | 'UNCONFIGURED'
  | 'NOT_ALLOWLISTED'
  | 'NOT_FOUND'
  | 'PERMISSION_DENIED'
  | 'EMPTY_SECRET'
  | 'SERVICE_UNAVAILABLE'
  | 'AUTH_ERROR'
  | 'UNKNOWN_ERROR';

export interface SecretReadSuccess {
  ok: true;
  name: string;
  version: string;
  value: string;
  source: 'env' | 'gcp-secret-manager';
  fetchedAt: string;
}

export interface SecretReadFailure {
  ok: false;
  name: string;
  code: SecretErrorCode;
  status?: number;
  message: string;
}

export type SecretReadResult = SecretReadSuccess | SecretReadFailure;

export interface SecretProvider {
  readonly name: 'env' | 'gcp-secret-manager';
  isEnabled(): boolean;
  getSecret(secretName: string, options?: { version?: string; bypassCache?: boolean }): Promise<SecretReadResult>;
}
