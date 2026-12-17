/**
 * Builds Supabase Storage REST / TUS authentication headers.
 *
 * - New opaque Secret Keys (`sb_secret_...`) are NOT JWTs and MUST only be sent
 *   via the `apikey` header (sending them in `Authorization: Bearer` fails JWT validation).
 * - Legacy `service_role` JWTs (`eyJ...`) are valid JWTs and are sent via both
 *   `Authorization: Bearer <jwt>` and `apikey: <jwt>`.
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
