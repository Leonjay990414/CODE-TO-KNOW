/**
 * Builds Supabase Storage REST / TUS authentication headers.
 *
 * Opaque Supabase Secret API keys are not JWTs, but the Supabase API gateway
 * recognizes them in both `apikey` and `Authorization: Bearer` headers and
 * substitutes its internal service-role JWT before forwarding to Storage.
 * Sending only `apikey` can leave Storage without service-role authorization
 * and produce ERR_JWS_INVALID.
 *
 * Legacy service_role JWTs are sent via both headers unchanged.
 */
export function buildSupabaseStorageAuthHeaders(secretOrJwt: string): Record<string, string> {
  const token = secretOrJwt.trim();
  if (!token) return {};
  return {
    Authorization: `Bearer ${token}`,
    apikey: token,
  };
}
