import crypto from 'node:crypto';
import { prisma } from '../../config/database.js';
import { env } from '../../config/env.js';
import { verifyPassword } from '../../utils/password.js';
import { generateSecureToken, hashToken } from '../../utils/tokens.js';
import { logAuditEvent } from '../../utils/audit.js';
import { recordSecurityEventSafely } from '../../utils/security-events.js';
import {
  AppError,
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
} from '../../utils/errors.js';
import { verificationCodeService } from './verification-code.service.js';
import { bidirectionalSyncService } from '../sync/bidirectional-sync.service.js';

export const GOOGLE_OAUTH_TX_COOKIE_NAME = 'ctk_google_oauth_tx';
export const GOOGLE_OIDC_SCOPES = 'openid email profile';
export const GOOGLE_AUTHORIZATION_ENDPOINT = 'https://accounts.google.com/o/oauth2/v2/auth';
export const GOOGLE_TOKEN_ENDPOINT = 'https://oauth2.googleapis.com/token';
export const GOOGLE_JWKS_URI = 'https://www.googleapis.com/oauth2/v3/certs';
const ALLOWED_GOOGLE_ISSUERS = new Set([
  'https://accounts.google.com',
  'accounts.google.com',
]);

const TX_TTL_MS = 10 * 60 * 1000; // 10 minutes
const JWKS_CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const CLOCK_SKEW_SECONDS = 60;

export type GoogleOAuthIntent = 'login' | 'link';

export interface GoogleOAuthTransaction {
  txId: string;
  state: string;
  nonce: string;
  codeVerifier: string;
  intent: GoogleOAuthIntent;
  linkUserId?: string;
  returnTo: string;
  issuedAt: number;
  expiresAt: number;
}

export interface VerifiedGoogleIdTokenClaims {
  sub: string;
  email: string;
  emailVerified: boolean;
  name?: string;
  givenName?: string;
  familyName?: string;
  picture?: string;
  iss: string;
  aud: string;
  exp: number;
  iat: number;
  nonce: string;
}

export interface GoogleJwk {
  kty: string;
  kid: string;
  use?: string;
  alg?: string;
  n?: string;
  e?: string;
}

export interface GoogleOAuthHttpAdapters {
  exchangeCodeForTokens: (params: {
    code: string;
    codeVerifier: string;
    redirectUri: string;
    clientId: string;
    clientSecret: string;
  }) => Promise<{ id_token?: string; token_type?: string; error?: string; error_description?: string }>;
  fetchGoogleJwks: () => Promise<{ keys: GoogleJwk[] }>;
}

export interface SafeUserIdentityDto {
  id: string;
  provider: string;
  providerEmail: string | null;
  providerEmailVerified: boolean;
  displayName: string | null;
  avatarUrl: string | null;
  linkedAt: string;
  lastLoginAt: string | null;
}

export interface AuthIdentitiesSummary {
  email: string;
  emailVerified: boolean;
  emailVerifiedAt: string | null;
  hasLocalPassword: boolean;
  authProviders: Array<'EMAIL' | 'GOOGLE'>;
  googleLinked: boolean;
  googleEmailVerified: boolean;
  canUnlinkGoogle: boolean;
  googleOAuthConfigured: boolean;
  identities: SafeUserIdentityDto[];
}

function base64UrlEncode(input: Buffer | string): string {
  const buf = Buffer.isBuffer(input) ? input : Buffer.from(input, 'utf8');
  return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlDecode(input: string): Buffer {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  return Buffer.from(padded + '='.repeat(padLen), 'base64');
}

function deriveOAuthCookieKey(): Buffer {
  return crypto
    .createHmac('sha256', env.SESSION_SECRET)
    .update('ctk-google-oauth-tx-aes256gcm-v1')
    .digest();
}

export function sanitizeReturnToHash(raw?: string): string {
  if (!raw || typeof raw !== 'string') return '#hero';
  const trimmed = raw.trim();
  // Only permit internal hash fragments like #student-dashboard or #hero; block external URLs or protocol-relative redirects
  if (/^#[a-zA-Z0-9/_-]{1,80}$/.test(trimmed)) {
    return trimmed;
  }
  return '#hero';
}

export function sanitizeGoogleDisplayName(name?: string, email?: string): string {
  const raw = (name || '').replace(/[\x00-\x1f\x7f<>]/g, '').trim();
  if (raw.length >= 2) {
    return raw.slice(0, 50);
  }
  const localPart = (email || '學習者').split('@')[0].replace(/[\x00-\x1f\x7f<>]/g, '').trim();
  if (localPart.length >= 2) {
    return localPart.slice(0, 50);
  }
  return '碼上學會員';
}

export function sanitizeGoogleAvatarUrl(url?: string): string | null {
  if (!url || typeof url !== 'string') return null;
  try {
    const parsed = new URL(url.trim());
    if (parsed.protocol !== 'https:') return null;
    if (url.trim().length > 1000) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

export function encryptOAuthTransaction(tx: GoogleOAuthTransaction): string {
  const key = deriveOAuthCookieKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const plaintext = Buffer.from(JSON.stringify(tx), 'utf8');
  const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `${base64UrlEncode(iv)}.${base64UrlEncode(authTag)}.${base64UrlEncode(encrypted)}`;
}

export function decryptOAuthTransaction(token?: string): GoogleOAuthTransaction | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  try {
    const [ivB64, tagB64, cipherB64] = parts;
    const key = deriveOAuthCookieKey();
    const iv = base64UrlDecode(ivB64);
    const authTag = base64UrlDecode(tagB64);
    const ciphertext = base64UrlDecode(cipherB64);
    if (iv.length !== 12 || authTag.length !== 16) return null;
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(authTag);
    const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
    const parsed = JSON.parse(decrypted.toString('utf8')) as GoogleOAuthTransaction;
    if (
      !parsed ||
      typeof parsed.txId !== 'string' ||
      typeof parsed.state !== 'string' ||
      typeof parsed.nonce !== 'string' ||
      typeof parsed.codeVerifier !== 'string' ||
      (parsed.intent !== 'login' && parsed.intent !== 'link') ||
      typeof parsed.expiresAt !== 'number'
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function timingSafeStringEqual(a: string, b: string): boolean {
  const aBuf = Buffer.from(a, 'utf8');
  const bBuf = Buffer.from(b, 'utf8');
  if (aBuf.length !== bBuf.length) return false;
  return crypto.timingSafeEqual(aBuf, bBuf);
}

const defaultHttpAdapters: GoogleOAuthHttpAdapters = {
  async exchangeCodeForTokens({ code, codeVerifier, redirectUri, clientId, clientSecret }) {
    const body = new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: redirectUri,
      grant_type: 'authorization_code',
      code_verifier: codeVerifier,
    });

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12_000);
    try {
      const response = await fetch(GOOGLE_TOKEN_ENDPOINT, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          Accept: 'application/json',
        },
        body: body.toString(),
        signal: controller.signal,
      });
      const json = (await response.json().catch(() => ({}))) as {
        id_token?: string;
        token_type?: string;
        error?: string;
        error_description?: string;
      };
      if (!response.ok) {
        return {
          error: json.error || `HTTP_${response.status}`,
          error_description: json.error_description || 'Token exchange rejected by Google',
        };
      }
      return json;
    } finally {
      clearTimeout(timer);
    }
  },

  async fetchGoogleJwks() {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10_000);
    try {
      const response = await fetch(GOOGLE_JWKS_URI, {
        method: 'GET',
        headers: { Accept: 'application/json' },
        signal: controller.signal,
      });
      if (!response.ok) {
        throw new Error(`Failed to fetch Google JWKS (HTTP ${response.status})`);
      }
      const data = (await response.json()) as { keys?: GoogleJwk[] };
      if (!data || !Array.isArray(data.keys)) {
        throw new Error('Malformed Google JWKS payload');
      }
      return { keys: data.keys };
    } finally {
      clearTimeout(timer);
    }
  },
};

export class GoogleOAuthService {
  private adapters: GoogleOAuthHttpAdapters = defaultHttpAdapters;
  private jwksCache: { keys: GoogleJwk[]; fetchedAt: number } | null = null;
  private consumedTxIds = new Map<string, number>();

  /** Test-only injection hook for deterministic offline OIDC / JWKS tests */
  setHttpAdapters(custom?: Partial<GoogleOAuthHttpAdapters>) {
    this.adapters = {
      ...defaultHttpAdapters,
      ...(custom || {}),
    };
    this.jwksCache = null;
  }

  resetRuntimeCaches() {
    this.jwksCache = null;
    this.consumedTxIds.clear();
  }

  isConfigured(): boolean {
    return Boolean(
      env.GOOGLE_CLIENT_ID &&
        env.GOOGLE_CLIENT_SECRET &&
        env.GOOGLE_CALLBACK_URL
    );
  }

  getPublicStatus() {
    return {
      configured: this.isConfigured(),
      provider: 'GOOGLE',
      scopes: ['openid', 'email', 'profile'],
    };
  }

  getTxCookieOptions() {
    const effectiveSameSite = env.COOKIE_SAME_SITE === 'strict' ? 'lax' : env.COOKIE_SAME_SITE;
    return {
      httpOnly: true,
      secure: env.NODE_ENV === 'production' || effectiveSameSite === 'none',
      sameSite: effectiveSameSite as 'lax' | 'none',
      path: '/api/auth/google',
      maxAge: TX_TTL_MS,
      domain: env.COOKIE_DOMAIN || undefined,
    };
  }

  private assertConfigured() {
    if (!this.isConfigured()) {
      throw new AppError(
        503,
        'Google 第三方登入尚未於此環境完成設定，請確認 GOOGLE_CLIENT_ID、GOOGLE_CLIENT_SECRET 與 GOOGLE_CALLBACK_URL',
        'GOOGLE_OAUTH_NOT_CONFIGURED'
      );
    }
  }

  private pruneConsumedTxCache(nowMs: number) {
    for (const [txId, exp] of this.consumedTxIds.entries()) {
      if (exp < nowMs) {
        this.consumedTxIds.delete(txId);
      }
    }
  }

  private markTxConsumedOrThrow(tx: GoogleOAuthTransaction, nowMs: number) {
    this.pruneConsumedTxCache(nowMs);
    if (this.consumedTxIds.has(tx.txId)) {
      throw new BadRequestError('此 OAuth 授權請求已被使用，請重新發起 Google 登入', 'OAUTH_STATE_REPLAYED');
    }
    this.consumedTxIds.set(tx.txId, tx.expiresAt + 60_000);
  }

  private createAuthorizationFlow(params: {
    intent: GoogleOAuthIntent;
    linkUserId?: string;
    returnTo?: string;
  }): { authorizationUrl: string; encryptedTxCookie: string; tx: GoogleOAuthTransaction } {
    this.assertConfigured();

    const now = Date.now();
    const txId = crypto.randomUUID();
    const state = base64UrlEncode(crypto.randomBytes(24));
    const nonce = base64UrlEncode(crypto.randomBytes(24));
    const codeVerifier = base64UrlEncode(crypto.randomBytes(32));
    const codeChallenge = base64UrlEncode(
      crypto.createHash('sha256').update(codeVerifier, 'ascii').digest()
    );

    const tx: GoogleOAuthTransaction = {
      txId,
      state,
      nonce,
      codeVerifier,
      intent: params.intent,
      ...(params.linkUserId ? { linkUserId: params.linkUserId } : {}),
      returnTo: sanitizeReturnToHash(params.returnTo),
      issuedAt: now,
      expiresAt: now + TX_TTL_MS,
    };

    const url = new URL(GOOGLE_AUTHORIZATION_ENDPOINT);
    url.searchParams.set('client_id', env.GOOGLE_CLIENT_ID!);
    url.searchParams.set('redirect_uri', env.GOOGLE_CALLBACK_URL!);
    url.searchParams.set('response_type', 'code');
    url.searchParams.set('scope', GOOGLE_OIDC_SCOPES);
    url.searchParams.set('state', state);
    url.searchParams.set('nonce', nonce);
    url.searchParams.set('code_challenge', codeChallenge);
    url.searchParams.set('code_challenge_method', 'S256');
    url.searchParams.set('prompt', 'select_account');

    return {
      authorizationUrl: url.toString(),
      encryptedTxCookie: encryptOAuthTransaction(tx),
      tx,
    };
  }

  startLoginFlow(returnTo?: string) {
    return this.createAuthorizationFlow({
      intent: 'login',
      returnTo,
    });
  }

  async startLinkFlow(params: {
    userId: string;
    currentPassword?: string;
    verificationCode?: string;
    returnTo?: string;
    ipAddress?: string;
    userAgent?: string;
  }) {
    this.assertConfigured();

    const user = await prisma.user.findUnique({
      where: { id: params.userId },
      include: { identities: true },
    });

    if (!user || user.deletedAt !== null) {
      throw new NotFoundError('找不到使用者帳號');
    }
    if (user.status === 'SUSPENDED' || user.status === 'DISABLED') {
      throw new ForbiddenError('此帳號已停用或凍結，無法執行連結操作', 'ACCOUNT_DISABLED');
    }

    const existingGoogle = (user.identities || []).find((i) => i.provider === 'GOOGLE');
    if (existingGoogle) {
      throw new ConflictError('此帳號已連結 Google 帳號，無需重複連結', 'GOOGLE_ALREADY_LINKED');
    }

    // Require explicit re-authentication before initiating Google account linking
    if (params.currentPassword) {
      if (!user.passwordHash) {
        throw new BadRequestError(
          '此帳號尚未設定本機密碼，請改用 Email 驗證碼完成安全驗證',
          'LOCAL_PASSWORD_NOT_SET'
        );
      }
      const passwordOk = await verifyPassword(params.currentPassword, user.passwordHash);
      if (!passwordOk) {
        throw new BadRequestError('目前密碼不正確，無法啟動 Google 帳號連結', 'INVALID_CREDENTIALS');
      }
    } else if (params.verificationCode) {
      await verificationCodeService.verifyAndConsumeChallenge({
        targetEmail: user.email,
        purpose: 'GOOGLE_LINK',
        code: params.verificationCode,
        userId: user.id,
        ipAddress: params.ipAddress,
      });
    } else {
      throw new BadRequestError(
        '連結 Google 帳號前，請先提供目前密碼或 Email 驗證碼以確認身分',
        'REAUTH_REQUIRED'
      );
    }

    void recordSecurityEventSafely({
      eventType: 'GOOGLE_LINK_INITIATED',
      severity: 'INFO',
      userId: user.id,
      email: user.email,
      ipAddress: params.ipAddress,
      userAgent: params.userAgent,
      details: { reauthMethod: params.currentPassword ? 'PASSWORD' : 'EMAIL_OTP' },
    });

    return this.createAuthorizationFlow({
      intent: 'link',
      linkUserId: user.id,
      returnTo: params.returnTo || '#hero',
    });
  }

  private async getSigningKey(kid: string): Promise<GoogleJwk | null> {
    const now = Date.now();
    if (!this.jwksCache || now - this.jwksCache.fetchedAt > JWKS_CACHE_TTL_MS) {
      const fresh = await this.adapters.fetchGoogleJwks();
      this.jwksCache = { keys: fresh.keys, fetchedAt: now };
    }
    let match = this.jwksCache.keys.find((k) => k.kid === kid && k.kty === 'RSA');
    if (!match) {
      // Force single cache refresh for key rotation
      const fresh = await this.adapters.fetchGoogleJwks();
      this.jwksCache = { keys: fresh.keys, fetchedAt: Date.now() };
      match = this.jwksCache.keys.find((k) => k.kid === kid && k.kty === 'RSA');
    }
    return match || null;
  }

  async verifyIdToken(idToken: string, expectedNonce: string): Promise<VerifiedGoogleIdTokenClaims> {
    this.assertConfigured();

    if (!idToken || typeof idToken !== 'string') {
      throw new UnauthorizedError('Google 未回傳有效的 ID Token', 'INVALID_ID_TOKEN');
    }

    const parts = idToken.split('.');
    if (parts.length !== 3) {
      throw new UnauthorizedError('Google ID Token 格式錯誤', 'INVALID_ID_TOKEN');
    }

    const [headerB64, payloadB64, signatureB64] = parts;
    let header: { alg?: string; kid?: string; typ?: string };
    let payload: Record<string, unknown>;

    try {
      header = JSON.parse(base64UrlDecode(headerB64).toString('utf8'));
      payload = JSON.parse(base64UrlDecode(payloadB64).toString('utf8'));
    } catch {
      throw new UnauthorizedError('無法解析 Google ID Token 內容', 'INVALID_ID_TOKEN');
    }

    if (header.alg !== 'RS256' || !header.kid) {
      throw new UnauthorizedError('不支援的 ID Token 簽章演算法或缺少金鑰識別碼', 'INVALID_ID_TOKEN_HEADER');
    }

    const jwk = await this.getSigningKey(header.kid);
    if (!jwk) {
      throw new UnauthorizedError('找不到對應的 Google 公鑰以驗證簽章', 'INVALID_ID_TOKEN_SIGNATURE');
    }

    let signatureValid = false;
    try {
      const publicKey = crypto.createPublicKey({ key: jwk as unknown as crypto.JsonWebKey, format: 'jwk' });
      const signingInput = Buffer.from(`${headerB64}.${payloadB64}`, 'ascii');
      const signature = base64UrlDecode(signatureB64);
      signatureValid = crypto.verify('RSA-SHA256', signingInput, publicKey, signature);
    } catch {
      signatureValid = false;
    }

    if (!signatureValid) {
      throw new UnauthorizedError('Google ID Token 簽章驗證失敗', 'INVALID_ID_TOKEN_SIGNATURE');
    }

    const iss = typeof payload.iss === 'string' ? payload.iss : '';
    if (!ALLOWED_GOOGLE_ISSUERS.has(iss)) {
      throw new UnauthorizedError('Google ID Token 發行者 (iss) 驗證失敗', 'INVALID_ID_TOKEN_ISSUER');
    }

    const aud = typeof payload.aud === 'string' ? payload.aud : '';
    if (!aud || !timingSafeStringEqual(aud, env.GOOGLE_CLIENT_ID!)) {
      throw new UnauthorizedError('Google ID Token 對象 (aud) 驗證失敗', 'INVALID_ID_TOKEN_AUDIENCE');
    }

    const nowSec = Math.floor(Date.now() / 1000);
    const exp = typeof payload.exp === 'number' ? payload.exp : 0;
    const iat = typeof payload.iat === 'number' ? payload.iat : 0;
    if (!exp || nowSec > exp + CLOCK_SKEW_SECONDS) {
      throw new UnauthorizedError('Google ID Token 已過期，請重新登入', 'ID_TOKEN_EXPIRED');
    }
    if (iat && iat > nowSec + 300) {
      throw new UnauthorizedError('Google ID Token 發行時間異常', 'INVALID_ID_TOKEN_IAT');
    }

    const tokenNonce = typeof payload.nonce === 'string' ? payload.nonce : '';
    if (!tokenNonce || !timingSafeStringEqual(tokenNonce, expectedNonce)) {
      throw new UnauthorizedError('Google ID Token Nonce 驗證失敗', 'INVALID_OAUTH_NONCE');
    }

    const sub = typeof payload.sub === 'string' ? payload.sub.trim() : '';
    if (!sub) {
      throw new UnauthorizedError('Google ID Token 缺少唯一識別碼 (sub)', 'MISSING_GOOGLE_SUB');
    }

    const rawEmail = typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : '';
    const emailVerified = payload.email_verified === true;
    if (!rawEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail)) {
      throw new UnauthorizedError('Google 帳號未提供有效的電子郵件地址', 'MISSING_GOOGLE_EMAIL');
    }
    if (!emailVerified) {
      throw new ForbiddenError(
        '您的 Google 電子郵件尚未通過 Google 驗證，為保護帳號安全無法登入',
        'GOOGLE_EMAIL_NOT_VERIFIED'
      );
    }

    return {
      sub,
      email: rawEmail,
      emailVerified: true,
      name: typeof payload.name === 'string' ? payload.name : undefined,
      givenName: typeof payload.given_name === 'string' ? payload.given_name : undefined,
      familyName: typeof payload.family_name === 'string' ? payload.family_name : undefined,
      picture: typeof payload.picture === 'string' ? payload.picture : undefined,
      iss,
      aud,
      exp,
      iat,
      nonce: tokenNonce,
    };
  }

  async handleCallback(params: {
    code?: string;
    state?: string;
    error?: string;
    encryptedTxCookie?: string;
    authenticatedUserId?: string;
    ipAddress?: string;
    userAgent?: string;
  }): Promise<
    | {
        mode: 'login';
        isNewUser: boolean;
        sessionToken: string;
        expiresAt: Date;
        returnTo: string;
        user: {
          id: string;
          email: string;
          displayName: string;
          roles: string[];
        };
      }
    | {
        mode: 'link';
        alreadyLinked: boolean;
        returnTo: string;
        providerEmail: string;
      }
  > {
    this.assertConfigured();

    if (params.error) {
      const normalizedErr = params.error.trim();
      void recordSecurityEventSafely({
        eventType: 'GOOGLE_OAUTH_CANCELLED_OR_ERROR',
        severity: 'INFO',
        userId: params.authenticatedUserId,
        ipAddress: params.ipAddress,
        userAgent: params.userAgent,
        details: { providerError: normalizedErr },
      });
      if (normalizedErr === 'access_denied') {
        throw new BadRequestError('您已取消 Google 帳號授權登入', 'OAUTH_ACCESS_DENIED');
      }
      throw new BadRequestError('Google 授權過程發生錯誤，請重新嘗試', 'OAUTH_PROVIDER_ERROR');
    }

    if (!params.code || !params.state) {
      console.warn('[GOOGLE OAUTH] stage=callback_received status=missing_params');
      throw new BadRequestError('缺少 OAuth 授權碼或狀態參數', 'INVALID_OAUTH_CALLBACK');
    }

    const tx = decryptOAuthTransaction(params.encryptedTxCookie);
    if (!tx) {
      console.warn(
        `[GOOGLE OAUTH] stage=tx_cookie status=missing_or_invalid hasCookie=${Boolean(params.encryptedTxCookie)}`
      );
      throw new BadRequestError('OAuth 驗證狀態遺失或已失效，請重新點擊 Google 登入', 'INVALID_OAUTH_STATE');
    }

    const nowMs = Date.now();
    if (tx.expiresAt < nowMs) {
      console.warn(`[GOOGLE OAUTH] stage=tx_expiry status=expired intent=${tx.intent}`);
      throw new BadRequestError('Google 授權逾時，請重新發起登入', 'OAUTH_STATE_EXPIRED');
    }

    if (!timingSafeStringEqual(params.state, tx.state)) {
      console.warn(`[GOOGLE OAUTH] stage=state_verify status=mismatch intent=${tx.intent}`);
      void recordSecurityEventSafely({
        eventType: 'OAUTH_STATE_MISMATCH',
        severity: 'HIGH',
        userId: params.authenticatedUserId,
        ipAddress: params.ipAddress,
        userAgent: params.userAgent,
        details: { intent: tx.intent },
      });
      throw new BadRequestError('OAuth State 安全驗證失敗，請重新嘗試', 'OAUTH_STATE_MISMATCH');
    }

    // Consume single-use transaction ID immediately to prevent replay attacks
    this.markTxConsumedOrThrow(tx, nowMs);

    // Exchange authorization code with PKCE code_verifier
    const tokenRes = await this.adapters.exchangeCodeForTokens({
      code: params.code,
      codeVerifier: tx.codeVerifier,
      redirectUri: env.GOOGLE_CALLBACK_URL!,
      clientId: env.GOOGLE_CLIENT_ID!,
      clientSecret: env.GOOGLE_CLIENT_SECRET!,
    });

    if (tokenRes.error || !tokenRes.id_token) {
      console.warn(
        `[GOOGLE OAUTH] stage=token_exchange status=failed intent=${tx.intent} providerError=${String(tokenRes.error || 'NO_ID_TOKEN').slice(0, 64)}`
      );
      void recordSecurityEventSafely({
        eventType: 'GOOGLE_TOKEN_EXCHANGE_FAILED',
        severity: 'WARNING',
        userId: params.authenticatedUserId,
        ipAddress: params.ipAddress,
        userAgent: params.userAgent,
        details: { error: tokenRes.error || 'NO_ID_TOKEN', intent: tx.intent },
      });
      throw new UnauthorizedError(
        '無法向 Google 換取身分憑證，請重新嘗試登入',
        'OAUTH_TOKEN_EXCHANGE_FAILED'
      );
    }

    // Verify Google ID token signature, iss, aud, exp, nonce, sub, email_verified
    const claims = await this.verifyIdToken(tokenRes.id_token, tx.nonce);
    console.info(`[GOOGLE OAUTH] stage=id_token_verified status=ok intent=${tx.intent}`);

    if (tx.intent === 'link') {
      return this.completeAccountLinking({
        tx,
        claims,
        authenticatedUserId: params.authenticatedUserId,
        ipAddress: params.ipAddress,
        userAgent: params.userAgent,
      });
    }

    return this.completeGoogleLoginOrRegister({
      tx,
      claims,
      ipAddress: params.ipAddress,
      userAgent: params.userAgent,
    });
  }

  private async completeGoogleLoginOrRegister(params: {
    tx: GoogleOAuthTransaction;
    claims: VerifiedGoogleIdTokenClaims;
    ipAddress?: string;
    userAgent?: string;
  }) {
    const { tx, claims, ipAddress, userAgent } = params;
    const now = new Date();
    const safeDisplayName = sanitizeGoogleDisplayName(claims.name, claims.email);
    const safeAvatarUrl = sanitizeGoogleAvatarUrl(claims.picture);

    // 1. Check existing Google identity by immutable (provider, sub)
    let existingIdentity;
    try {
      existingIdentity = await (prisma as any).userIdentity.findUnique({
        where: {
          provider_providerSubject: {
            provider: 'GOOGLE',
            providerSubject: claims.sub,
          },
        },
        include: {
          user: {
            include: {
              roles: { include: { role: true } },
              profile: true,
            },
          },
        },
      });
    } catch (dbErr) {
      const code = (dbErr as { code?: string })?.code;
      if (code === 'P2021' || code === 'P2022') {
        console.warn(`[GOOGLE OAUTH] stage=identity_lookup status=schema_pending prismaCode=${code}`);
        throw new AppError(
          503,
          '資料庫結構尚未完成 Google 登入升級（Migration #23），請通知系統管理員完成升級後再試',
          'DB_SCHEMA_MIGRATION_PENDING'
        );
      }
      throw dbErr;
    }

    if (existingIdentity && existingIdentity.user) {
      const user = existingIdentity.user;
      if (user.deletedAt !== null || user.status === 'SUSPENDED' || user.status === 'DISABLED') {
        void recordSecurityEventSafely({
          eventType: 'LOGIN_FAILED',
          severity: 'HIGH',
          userId: user.id,
          email: user.email,
          ipAddress,
          userAgent,
          details: { provider: 'GOOGLE', reason: 'Account suspended or disabled', status: user.status },
        });
        throw new ForbiddenError('此帳號已停用或凍結，請聯繫管理員', 'ACCOUNT_DISABLED');
      }

      const rawSessionToken = generateSecureToken(32);
      const tokenHash = hashToken(rawSessionToken);
      const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

      await prisma.$transaction(async (txPrisma) => {
        await (txPrisma as any).userIdentity.update({
          where: { id: existingIdentity.id },
          data: {
            providerEmail: claims.email,
            providerEmailVerified: true,
            displayName: safeDisplayName,
            ...(safeAvatarUrl ? { avatarUrl: safeAvatarUrl } : {}),
            lastLoginAt: now,
          },
        });

        if (user.status === 'PENDING_VERIFICATION' || !user.emailVerifiedAt) {
          await txPrisma.user.update({
            where: { id: user.id },
            data: {
              emailVerifiedAt: user.emailVerifiedAt ?? now,
              ...(user.status === 'PENDING_VERIFICATION' ? { status: 'ACTIVE' } : {}),
            },
          });
        }

        const session = await txPrisma.session.create({
          data: {
            userId: user.id,
            tokenHash,
            expiresAt,
            ipAddress,
            userAgent,
          },
        });

        await logAuditEvent(
          {
            userId: user.id,
            action: 'USER_LOGIN_GOOGLE',
            details: { sessionId: session.id, provider: 'GOOGLE' },
            ipAddress,
            userAgent,
          },
          txPrisma
        );
      });

      void recordSecurityEventSafely({
        eventType: 'LOGIN_SUCCESS',
        severity: 'INFO',
        userId: user.id,
        email: user.email,
        ipAddress,
        userAgent,
        details: { provider: 'GOOGLE' },
      });

      return {
        mode: 'login' as const,
        isNewUser: false,
        sessionToken: rawSessionToken,
        expiresAt,
        returnTo: tx.returnTo,
        user: {
          id: user.id,
          email: user.email,
          displayName: user.displayName,
          roles: (user.roles || []).map((r: any) => r.role.name),
        },
      };
    }

    // 2. No Google identity for this sub yet -> check if an existing User already owns this email.
    // SECURITY POLICY: NEVER auto-merge an existing local account solely by matching email.
    const existingEmailUser = await prisma.user.findUnique({
      where: { email: claims.email },
    });

    if (existingEmailUser) {
      void recordSecurityEventSafely({
        eventType: 'GOOGLE_AUTO_MERGE_BLOCKED',
        severity: 'WARNING',
        userId: existingEmailUser.id,
        email: claims.email,
        ipAddress,
        userAgent,
        details: { reason: 'Existing local account requires authenticated manual linking' },
      });
      await logAuditEvent({
        userId: existingEmailUser.id,
        action: 'GOOGLE_AUTO_MERGE_BLOCKED',
        details: { provider: 'GOOGLE' },
        ipAddress,
        userAgent,
      }).catch(() => {});

      throw new ConflictError(
        '此電子郵件已註冊為既有會員帳號。為保護帳號安全，系統不會自動合併帳號，請先使用原本的 Email 與密碼登入後，於「個人設定 → 帳號安全」完成 Google 帳號連結。',
        'GOOGLE_ACCOUNT_LINK_REQUIRED'
      );
    }

    // 3. First-time Google registration -> create User, UserProfile, STUDENT UserRole, UserIdentity, Session atomically
    const rawSessionToken = generateSecureToken(32);
    const tokenHash = hashToken(rawSessionToken);
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    try {
      const created = await prisma.$transaction(async (txPrisma) => {
        let studentRole = await txPrisma.role.findUnique({ where: { name: 'STUDENT' } });
        if (!studentRole) {
          studentRole = await txPrisma.role.create({
            data: { name: 'STUDENT', description: '一般學習會員' },
          });
        }

        const newUser = await txPrisma.user.create({
          data: {
            email: claims.email,
            passwordHash: null,
            displayName: safeDisplayName,
            avatarUrl: safeAvatarUrl,
            avatarType: safeAvatarUrl ? 'URL' : 'PRESET',
            avatarPresetId: 'preset-scholar',
            status: 'ACTIVE',
            emailVerifiedAt: now,
            mustChangePassword: false,
            lastOriginEnv: env.SYNC_ENV_NAME,
            roles: {
              create: {
                roleId: studentRole.id,
              },
            },
            profile: {
              create: {
                nickname: safeDisplayName,
                timezone: 'Asia/Taipei',
                language: 'zh-TW',
              },
            },
          },
          include: {
            roles: { include: { role: true } },
            profile: true,
          },
        });

        await (txPrisma as any).userIdentity.create({
          data: {
            userId: newUser.id,
            provider: 'GOOGLE',
            providerSubject: claims.sub,
            providerEmail: claims.email,
            providerEmailVerified: true,
            displayName: safeDisplayName,
            avatarUrl: safeAvatarUrl,
            linkedAt: now,
            lastLoginAt: now,
          },
        });

        const session = await txPrisma.session.create({
          data: {
            userId: newUser.id,
            tokenHash,
            expiresAt,
            ipAddress,
            userAgent,
          },
        });

        await logAuditEvent(
          {
            userId: newUser.id,
            action: 'USER_REGISTER_GOOGLE',
            details: {
              provider: 'GOOGLE',
              defaultRole: 'STUDENT',
              sessionId: session.id,
            },
            ipAddress,
            userAgent,
          },
          txPrisma
        );

        return newUser;
      });

      void recordSecurityEventSafely({
        eventType: 'USER_REGISTERED_GOOGLE',
        severity: 'INFO',
        userId: created.id,
        email: created.email,
        ipAddress,
        userAgent,
        details: { provider: 'GOOGLE', defaultRole: 'STUDENT' },
      });

      void bidirectionalSyncService
        .enqueueOutboxEvent({
          entityType: 'USER_PROFILE',
          entityId: created.id,
          opType: 'UPSERT',
          baseVersion: 0,
          newVersion: (created as any).syncVersion ?? 1,
          payload: {
            id: created.id,
            email: created.email,
            displayName: created.displayName,
            status: created.status,
            emailVerifiedAt: created.emailVerifiedAt,
          },
        })
        .catch(() => {});

      return {
        mode: 'login' as const,
        isNewUser: true,
        sessionToken: rawSessionToken,
        expiresAt,
        returnTo: tx.returnTo,
        user: {
          id: created.id,
          email: created.email,
          displayName: created.displayName,
          roles: (created.roles || []).map((r: any) => r.role.name),
        },
      };
    } catch (error: any) {
      if (error?.code === 'P2002') {
        throw new ConflictError(
          '此 Google 帳號或電子郵件已完成註冊，請重新嘗試登入或手動連結帳號',
          'GOOGLE_ACCOUNT_LINK_REQUIRED'
        );
      }
      throw error;
    }
  }

  private async completeAccountLinking(params: {
    tx: GoogleOAuthTransaction;
    claims: VerifiedGoogleIdTokenClaims;
    authenticatedUserId?: string;
    ipAddress?: string;
    userAgent?: string;
  }) {
    const { tx, claims, authenticatedUserId, ipAddress, userAgent } = params;
    const now = new Date();

    if (!authenticatedUserId || !tx.linkUserId || authenticatedUserId !== tx.linkUserId) {
      throw new UnauthorizedError(
        '登入階段與連結申請不一致，請重新登入後再連結 Google 帳號',
        'OAUTH_LINK_SESSION_MISMATCH'
      );
    }

    const user = await prisma.user.findUnique({
      where: { id: authenticatedUserId },
      include: { identities: true },
    });

    if (!user || user.deletedAt !== null || user.status === 'SUSPENDED' || user.status === 'DISABLED') {
      throw new ForbiddenError('此帳號目前無法執行 Google 連結', 'ACCOUNT_DISABLED');
    }

    // Check if this Google sub is already linked anywhere
    const existingBySub = await (prisma as any).userIdentity.findUnique({
      where: {
        provider_providerSubject: {
          provider: 'GOOGLE',
          providerSubject: claims.sub,
        },
      },
    });

    if (existingBySub) {
      if (existingBySub.userId === user.id) {
        return {
          mode: 'link' as const,
          alreadyLinked: true,
          returnTo: tx.returnTo,
          providerEmail: claims.email,
        };
      }
      throw new ConflictError(
        '此 Google 帳號已連結至其他會員帳號，無法重複連結',
        'GOOGLE_SUBJECT_ALREADY_LINKED'
      );
    }

    const existingGoogleForUser = (user.identities || []).find((i) => i.provider === 'GOOGLE');
    if (existingGoogleForUser) {
      throw new ConflictError('您的帳號已連結其他 Google 帳號，請先解除連結後再操作', 'GOOGLE_ALREADY_LINKED');
    }

    const safeDisplayName = sanitizeGoogleDisplayName(claims.name, claims.email);
    const safeAvatarUrl = sanitizeGoogleAvatarUrl(claims.picture);

    try {
      await prisma.$transaction(async (txPrisma) => {
        await (txPrisma as any).userIdentity.create({
          data: {
            userId: user.id,
            provider: 'GOOGLE',
            providerSubject: claims.sub,
            providerEmail: claims.email,
            providerEmailVerified: true,
            displayName: safeDisplayName,
            avatarUrl: safeAvatarUrl,
            linkedAt: now,
            lastLoginAt: null,
          },
        });

        await logAuditEvent(
          {
            userId: user.id,
            action: 'GOOGLE_IDENTITY_LINKED',
            details: {
              provider: 'GOOGLE',
              providerEmail: claims.email,
            },
            ipAddress,
            userAgent,
          },
          txPrisma
        );
      });
    } catch (error: any) {
      if (error?.code === 'P2002') {
        throw new ConflictError('此 Google 帳號已連結至其他會員帳號', 'GOOGLE_SUBJECT_ALREADY_LINKED');
      }
      throw error;
    }

    void recordSecurityEventSafely({
      eventType: 'GOOGLE_IDENTITY_LINKED',
      severity: 'INFO',
      userId: user.id,
      email: user.email,
      ipAddress,
      userAgent,
      details: { provider: 'GOOGLE' },
    });

    return {
      mode: 'link' as const,
      alreadyLinked: false,
      returnTo: tx.returnTo,
      providerEmail: claims.email,
    };
  }

  async listIdentities(userId: string): Promise<AuthIdentitiesSummary> {
    let user: any;
    try {
      user = await prisma.user.findUnique({
        where: { id: userId },
        include: {
          identities: {
            orderBy: { linkedAt: 'asc' },
          },
        },
      });
    } catch (error: any) {
      if (error?.code === 'P2021' || error?.code === 'P2022') {
        user = await prisma.user.findUnique({
          where: { id: userId },
        });
      } else {
        throw error;
      }
    }

    if (!user || user.deletedAt !== null) {
      throw new NotFoundError('找不到使用者資料');
    }

    const identities: SafeUserIdentityDto[] = (user.identities || []).map((item: any) => ({
      id: item.id,
      provider: item.provider,
      providerEmail: item.providerEmail ?? null,
      providerEmailVerified: Boolean(item.providerEmailVerified),
      displayName: item.displayName ?? null,
      avatarUrl: item.avatarUrl ?? null,
      linkedAt: item.linkedAt.toISOString(),
      lastLoginAt: item.lastLoginAt ? item.lastLoginAt.toISOString() : null,
    }));

    const hasLocalPassword = Boolean(user.passwordHash);
    const googleIdentity = identities.find((i: SafeUserIdentityDto) => i.provider === 'GOOGLE');
    const authProviders: Array<'EMAIL' | 'GOOGLE'> = [];
    if (hasLocalPassword) authProviders.push('EMAIL');
    if (googleIdentity) authProviders.push('GOOGLE');
    if (authProviders.length === 0) authProviders.push('EMAIL');

    const otherExternalCount = identities.filter((i: SafeUserIdentityDto) => i.provider !== 'GOOGLE').length;
    const canUnlinkGoogle = Boolean(googleIdentity) && (hasLocalPassword || otherExternalCount > 0);

    return {
      email: user.email,
      emailVerified: Boolean(user.emailVerifiedAt),
      emailVerifiedAt: user.emailVerifiedAt ? user.emailVerifiedAt.toISOString() : null,
      hasLocalPassword,
      authProviders,
      googleLinked: Boolean(googleIdentity),
      googleEmailVerified: Boolean(googleIdentity?.providerEmailVerified),
      canUnlinkGoogle,
      googleOAuthConfigured: this.isConfigured(),
      identities,
    };
  }

  async unlinkGoogleIdentity(userId: string, ipAddress?: string, userAgent?: string) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: { identities: true },
    });

    if (!user || user.deletedAt !== null) {
      throw new NotFoundError('找不到使用者資料');
    }
    if (user.status === 'SUSPENDED' || user.status === 'DISABLED') {
      throw new ForbiddenError('此帳號已停用或凍結，無法執行此操作', 'ACCOUNT_DISABLED');
    }

    const identities = user.identities || [];
    const googleIdentity = identities.find((i) => i.provider === 'GOOGLE');
    if (!googleIdentity) {
      throw new NotFoundError('此帳號尚未連結 Google 帳號', 'GOOGLE_NOT_LINKED');
    }

    const hasLocalPassword = Boolean(user.passwordHash);
    const hasOtherExternal = identities.some((i) => i.provider !== 'GOOGLE');
    if (!hasLocalPassword && !hasOtherExternal) {
      throw new BadRequestError(
        '為避免無法登入帳號，解除 Google 連結前請先設定一組本機登入密碼。',
        'CANNOT_UNLINK_LAST_LOGIN_METHOD'
      );
    }

    await prisma.$transaction(async (txPrisma) => {
      await (txPrisma as any).userIdentity.delete({
        where: { id: googleIdentity.id },
      });

      await logAuditEvent(
        {
          userId: user.id,
          action: 'GOOGLE_IDENTITY_UNLINKED',
          details: {
            provider: 'GOOGLE',
            providerEmail: googleIdentity.providerEmail ?? null,
          },
          ipAddress,
          userAgent,
        },
        txPrisma
      );
    });

    void recordSecurityEventSafely({
      eventType: 'GOOGLE_IDENTITY_UNLINKED',
      severity: 'INFO',
      userId: user.id,
      email: user.email,
      ipAddress,
      userAgent,
      details: { provider: 'GOOGLE' },
    });

    return {
      unlinked: true,
      provider: 'GOOGLE',
      message: '已成功解除 Google 帳號連結，您仍可使用原本的 Email 與密碼登入。',
    };
  }
}

export const googleOAuthService = new GoogleOAuthService();
