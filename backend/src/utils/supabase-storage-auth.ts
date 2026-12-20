export type SupabaseStorageKeyKind =
  | 'empty'
  | 'legacy_jwt'
  | 'sb_secret'
  | 'sb_publishable'
  | 'opaque';

const COMPACT_JWS_REGEX = /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;
export const BLOCKED_PROD_SUPABASE_REF = 'ypibmyfxfhsyfdwxprpi';

export class SupabaseStorageAuthConfigError extends Error {
  readonly code:
    | 'MISSING_STORAGE_KEY'
    | 'INVALID_OPAQUE_STORAGE_KEY'
    | 'PUBLISHABLE_KEY_FORBIDDEN'
    | 'AUTHORIZATION_JWT_REQUIRED'
    | 'INVALID_AUTHORIZATION_JWT'
    | 'PRODUCTION_KEY_BLOCKED'
    | 'PROJECT_REF_MISMATCH'
    | 'ANON_JWT_FORBIDDEN';

  constructor(
    code: SupabaseStorageAuthConfigError['code'],
    message: string
  ) {
    super(message);
    this.name = 'SupabaseStorageAuthConfigError';
    this.code = code;
  }
}

/**
 * Strips accidental wrapping quotes, whitespace/BOM, or a leading "Bearer " prefix
 * from an environment-supplied Supabase key without mutating the underlying token.
 */
export function normalizeSupabaseStorageToken(rawSecretOrJwt: string): string {
  let token = (rawSecretOrJwt || '').replace(/^\uFEFF/, '').trim();
  if (
    (token.startsWith('"') && token.endsWith('"') && token.length >= 2) ||
    (token.startsWith("'") && token.endsWith("'") && token.length >= 2)
  ) {
    token = token.slice(1, -1).trim();
  }
  if (/^bearer\s+/i.test(token)) {
    token = token.replace(/^bearer\s+/i, '').trim();
  }
  return token;
}

/**
 * Classifies a Supabase key format safely for redacted diagnostics (never returns key content).
 */
export function classifySupabaseStorageKey(rawSecretOrJwt: string): SupabaseStorageKeyKind {
  const token = normalizeSupabaseStorageToken(rawSecretOrJwt);
  if (!token) return 'empty';
  if (token.startsWith('sb_secret_')) return 'sb_secret';
  if (token.startsWith('sb_publishable_')) return 'sb_publishable';
  if (COMPACT_JWS_REGEX.test(token)) return 'legacy_jwt';
  return 'opaque';
}

/**
 * Safely decodes JWT payload claims ONLY for project/role guard checks (never logs the token).
 */
export function inspectSupabaseJwtClaims(
  jwtToken: string
): { ref?: string; role?: string; iss?: string } | null {
  const normalized = normalizeSupabaseStorageToken(jwtToken);
  if (!COMPACT_JWS_REGEX.test(normalized)) return null;
  try {
    const payloadPart = normalized.split('.')[1];
    const json = JSON.parse(Buffer.from(payloadPart, 'base64url').toString('utf8')) as {
      ref?: unknown;
      role?: unknown;
      iss?: unknown;
    };
    return {
      ref: typeof json.ref === 'string' ? json.ref.toLowerCase() : undefined,
      role: typeof json.role === 'string' ? json.role.toLowerCase() : undefined,
      iss: typeof json.iss === 'string' ? json.iss.toLowerCase() : undefined,
    };
  } catch {
    return null;
  }
}

export function assertValidSupabaseAuthorizationJwt(
  rawJwt: string,
  expectedProjectRef?: string
): string {
  const jwt = normalizeSupabaseStorageToken(rawJwt);
  if (!COMPACT_JWS_REGEX.test(jwt)) {
    throw new SupabaseStorageAuthConfigError(
      'INVALID_AUTHORIZATION_JWT',
      'SUPABASE_STORAGE_AUTHORIZATION_JWT must be a valid 3-segment legacy service_role JWT.'
    );
  }
  const claims = inspectSupabaseJwtClaims(jwt);
  if (claims) {
    if (
      claims.ref === BLOCKED_PROD_SUPABASE_REF ||
      (claims.iss && claims.iss.includes(BLOCKED_PROD_SUPABASE_REF))
    ) {
      throw new SupabaseStorageAuthConfigError(
        'PRODUCTION_KEY_BLOCKED',
        'Refusing to use a Production Supabase service_role JWT.'
      );
    }
    if (claims.role === 'anon') {
      throw new SupabaseStorageAuthConfigError(
        'ANON_JWT_FORBIDDEN',
        'Supabase anon JWT cannot be used as backend Storage authorization.'
      );
    }
    if (expectedProjectRef && claims.ref && claims.ref !== expectedProjectRef.toLowerCase()) {
      throw new SupabaseStorageAuthConfigError(
        'PROJECT_REF_MISMATCH',
        `Supabase authorization JWT project ref does not match expected project '${expectedProjectRef}'.`
      );
    }
  }
  return jwt;
}

export interface SupabaseStorageAuthHeaderOptions {
  authorizationJwt?: string;
  expectedProjectRef?: string;
  strict?: boolean;
}

/**
 * Builds Supabase Storage REST / TUS authentication headers.
 *
 * - Legacy JWT service_role keys (3-segment Compact JWS) are sent in both
 *   `Authorization: Bearer` and `apikey` (after Production/anon/ref checks).
 * - New opaque API keys (`sb_secret_...`) are sent ONLY in `apikey`; if
 *   `authorizationJwt` is supplied, that validated legacy JWT is placed in
 *   `Authorization: Bearer`.
 * - In `strict: true` mode, unknown `opaque` or `sb_publishable_` keys are
 *   explicitly rejected with `SupabaseStorageAuthConfigError`.
 */
export function buildSupabaseStorageAuthHeaders(
  secretOrJwt: string,
  options: SupabaseStorageAuthHeaderOptions = {}
): Record<string, string> {
  const token = normalizeSupabaseStorageToken(secretOrJwt);
  if (!token) {
    if (options.strict) {
      throw new SupabaseStorageAuthConfigError(
        'MISSING_STORAGE_KEY',
        'SUPABASE_STORAGE_SERVICE_KEY is missing.'
      );
    }
    return {};
  }

  const kind = classifySupabaseStorageKey(token);

  if (kind === 'legacy_jwt') {
    const validatedJwt = assertValidSupabaseAuthorizationJwt(token, options.expectedProjectRef);
    return {
      Authorization: `Bearer ${validatedJwt}`,
      apikey: validatedJwt,
    };
  }

  if (kind === 'sb_publishable') {
    if (options.strict) {
      throw new SupabaseStorageAuthConfigError(
        'PUBLISHABLE_KEY_FORBIDDEN',
        'sb_publishable_ key cannot be used for backend private Storage operations.'
      );
    }
    return { apikey: token };
  }

  if (kind === 'opaque' && options.strict && !options.authorizationJwt?.trim()) {
    throw new SupabaseStorageAuthConfigError(
      'INVALID_OPAQUE_STORAGE_KEY',
      'Unknown opaque SUPABASE_STORAGE_SERVICE_KEY is rejected; use sb_secret_ or a valid legacy service_role JWT.'
    );
  }

  const headers: Record<string, string> = { apikey: token };
  if (options.authorizationJwt?.trim()) {
    const validatedJwt = assertValidSupabaseAuthorizationJwt(
      options.authorizationJwt,
      options.expectedProjectRef
    );
    headers.Authorization = `Bearer ${validatedJwt}`;
  }
  return headers;
}
