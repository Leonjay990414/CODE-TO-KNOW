# CODE TO KNOW — Google Cloud Storage Backup & Integration Architecture

> **Status**: Local groundwork implemented & unit-tested (zero live GCP resources provisioned yet; all `GCS_*` / `GCP_*` flags default to `false`).  
> **Scope**: Staging only (`develop`, `jgtmtlrckujfkcyoheqy`). Production (`main`, `ypibmyfxfhsyfdwxprpi`) is strictly untouched.

## 1. Existing Storage Architecture
- Frontend loads curated教材 via backend proxy: `GET /api/resources/assets/:assetKey/content` (never holding Storage keys).
- Primary storage is Supabase Storage private bucket `learning-resources` (`jgtmtlrckujfkcyoheqy`), authenticated via `buildSupabaseStorageAuthHeaders()` (`apikey`-only for `sb_secret_` opaque keys).
- Prior sync report (`tmp/storage-sync-final.json`, 2026-12-19) recorded 116 uploaded & SHA-256 verified objects, 1 identical skipped, 1 >50 MiB `.7z` skipped, and 1 CJK-filename GIF blocked.

## 2. Supabase Primary Design
- Implemented in `backend/src/services/storage/supabase-storage.provider.ts`.
- Normalizes trailing `/storage/v1` to avoid doubled paths.
- Strictly blocks Production Supabase project ref (`ypibmyfxfhsyfdwxprpi`).
- Maps HTTP `401`/`403` to `AUTH_ERROR` (never disguised as `NOT_FOUND`).

## 3. Google Cloud Storage Backup Design
- Implemented in `backend/src/services/storage/gcs-storage.provider.ts` (GCS JSON API v1, zero extra SDK bloat).
- Private bucket only (Uniform Bucket-Level Access; no `allUsers` or `allAuthenticatedUsers`).
- Scoped strictly to `THEORY_AUDIO`, `PRACTICAL_AUDIO`, `HANDOUT_PDF`, `OFFICIAL_PDF` (`isBackupEligibleAssetKey`). Excludes `.zip`, `.7z`, `.gif`, `.html`, `.m4a` raw sources, and user-uploaded private files.
- Uploads send `ifGenerationMatch=0` so existing objects are never overwritten.

## 4. Primary / Backup Fallback Flow
- Implemented in `backend/src/services/storage/storage-fallback.service.ts`.
- Reads Primary (`supabase`) first.
- Falls back to Backup (`gcs`) **only** on `NOT_FOUND` (404), `SERVICE_UNAVAILABLE` (5xx), `TIMEOUT`, or `NETWORK_ERROR`, and only when `GCS_BACKUP_ENABLED=true` and `GCS_READ_FALLBACK_ENABLED=true`.
- **Never** masks `AUTH_ERROR` (401/403) or `PRODUCTION_BLOCKED`.

## 5. File Replication / Sync Flow
- CLI helper: `backend/scripts/sync-storage-replicas.ts` (`--dry-run`, `--apply`, `--verify`, `--report`).
- Checks backup metadata first:
  - Identical SHA-256 -> `SKIPPED_IDENTICAL`
  - Existing object with different or missing SHA-256 -> `CONFLICT` (no overwrite)
  - Missing -> copy verified bytes from Primary, upload with `ifGenerationMatch=0`, re-read & verify SHA-256 -> `VERIFIED`.
- Never deletes any remote object.

## 6. SHA-256 Verification Flow
- Full `GET` reads compute SHA-256 of downloaded bytes and compare against manifest `expectedSha256`.
- Backup metadata SHA-256 mismatch aborts before serving (`VERSION_MISMATCH`).
- Payload checksum mismatch rejects response (`HASH_MISMATCH`).

## 7. Secret Manager Integration
- Implemented in `backend/src/services/secrets/gcp-secret-manager.provider.ts` with explicit allowlist (`ALLOWED_SECRET_NAMES`).
- Defaults to `GCP_SECRET_MANAGER_ENABLED=false` (preserves existing Render environment variables).
- Rejects empty/whitespace secret payloads (`EMPTY_SECRET`), supports TTL caching and version rotation, never echoes secret values in errors or logs.

## 8. Workload Identity Federation (WIF)
- Preferred auth mechanism for Render / external workloads (short-lived OIDC tokens, **no** long-lived Service Account JSON private keys committed to Git).
- If current Render plan does not support Managed OIDC, keep existing Render env vars and mark WIF provisioning `BLOCKED`.
- Local development uses ADC (`gcloud auth application-default login`) or injectable mocks.

## 9. Firebase Authentication Compatibility Evaluation
- **Current system already has**: Email/password auth, Email OTP, Google OAuth 2.0/OIDC with PKCE S256 + state + nonce + JWKS RS256, `UserIdentity`, HttpOnly Cookie Session, CSRF protection, RBAC, and profile/learning records.
- **Recommendation**: **Do NOT adopt Firebase Authentication.**
- **Reasons**:
  - Duplicates existing Google OAuth & member identity system.
  - High risk of duplicate member accounts, Email/Subject conflicts, and broken `Session`/CSRF/RBAC assumptions.
  - Zero net product value over the already-deployed custom + Google OIDC implementation.
- **If ever reconsidered**: would require migrating `UserIdentity` mappings, bridging Firebase ID tokens to server-side `Session` cookies, and auditing every Auth/Admin/RBAC route and test suite.

## 10. Cost & Resource Limits
- Keep within free/minimal tiers until approved; do **not** enable paid services or $300 trial without explicit user consent.
- Oversized `archives/173003B13-official.7z` (~91 MB) remains outside Supabase Free 50 MiB limit and excluded from this PDF/MP3 replica scope.

## 11. Current Blockers (Pre-GCP Project)
- No Google Cloud Project, GCS Bucket, WIF Pool, or Secret Manager provisioned yet.
- GCS Backup & Secret Manager live execution remain `BLOCKED` / `NEEDS USER ACTION` until the user completes the console checklist.

## 12. Upgrading GCS to Primary (Future)
- Once live replication reaches 100% `VERIFIED` and passes Staging Range/HEAD/PDF/MP3 acceptance:
  1. Swap `primary` and `backup` instances in `StorageFallbackService`.
  2. Keep Supabase as read fallback during a rollback window.
  3. Update monitoring/health summary labels.

## 13. Fault Recovery & Rollback
- Flip `GCS_READ_FALLBACK_ENABLED=false` and `GCS_BACKUP_ENABLED=false` (or `GCP_SECRET_MANAGER_ENABLED=false`) to revert immediately to Supabase + Render env vars with zero data loss.

## 14. Staging Acceptance Checklist
- Verify Primary Supabase signed URL / Range `206` / `416` / `HEAD` for all 13 PDF/MP3 resources.
- Run `sync-storage-replicas.ts --dry-run` -> `--apply` -> `--verify`.
- Verify induced Primary 404/5xx falls back cleanly to GCS with matching SHA-256.
- Verify induced Primary 401/403 surfaces `AUTH_ERROR` and does **not** fall back silently.
