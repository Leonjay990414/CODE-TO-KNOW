/**
 * Builds Supabase Storage REST / TUS authentication headers.
 *
 * Supabase's new opaque API keys (sb_secret_...) are not JWTs and must be
 * sent through the apikey header only. Sending them as Bearer tokens can
 * trigger JWT validation failures in downstream services.
 *
 * Legacy service_role keys are JWTs and remain compatible with both headers.
 */
export function buildSupabaseStorageAuthHeaders(secretOrJwt: string): Record<string, string> {
  const token = secretOrJwt.trim();
  if (!token) return {};

  if (token.startsWith('sb_secret_')) {
    return { apikey: token };
  }

  return {
    Authorization: `Bearer ${token}`,
    apikey: token,
  };
}
