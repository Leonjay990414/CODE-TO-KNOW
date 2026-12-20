export type SupabaseStorageKeyKind =
  | 'empty'
  | 'legacy_jwt'
  | 'sb_secret'
  | 'sb_publishable'
  | 'opaque';

const COMPACT_JWS_REGEX = /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;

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
 * Builds Supabase Storage REST / TUS authentication headers.
 *
 * - Legacy JWT service_role keys (3-segment Compact JWS) are sent in both
 *   `Authorization: Bearer` and `apikey`.
 * - New opaque API keys (`sb_secret_...` or any non-JWT string) are sent via
 *   `apikey` header ONLY so Supabase Storage never fails with
 *   `403:Unauthorized:Invalid Compact JWS`.
 */
export function buildSupabaseStorageAuthHeaders(secretOrJwt: string): Record<string, string> {
  const token = normalizeSupabaseStorageToken(secretOrJwt);
  if (!token) return {};

  const kind = classifySupabaseStorageKey(token);
  if (kind === 'legacy_jwt') {
    return {
      Authorization: `Bearer ${token}`,
      apikey: token,
    };
  }

  return { apikey: token };
}
