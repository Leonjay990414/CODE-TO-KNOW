# CODE TO KNOW — Google Cloud Setup Checklist (Staging Only)

> **Important**: Never paste secrets, private keys, or database URLs into chat or Git. Do **not** activate paid services or the $300 trial without reviewing billing limits first.

## 1. Create Project (Staging Only)
- [ ] Create a dedicated GCP project (e.g. `code-to-know-staging`). Do **not** mix with Production.
- [ ] Record the **Project ID** (set later as `GCS_PROJECT_ID` / `GCP_SECRET_MANAGER_PROJECT_ID`).

## 2. Create Private GCS Backup Bucket
- [ ] Enable **Cloud Storage API**.
- [ ] Create a **private** bucket (e.g. `ctk-staging-learning-resources-backup`) in an appropriate region (e.g. `asia-east1` or `asia-northeast1`).
- [ ] Enable **Uniform bucket-level access**.
- [ ] Verify **Public access prevention** is enforced (`Enforced`).
- [ ] Do **not** grant `allUsers` or `allAuthenticatedUsers`.

## 3. Configure Workload Identity Federation (No Long-Lived JSON Keys)
- [ ] Confirm whether your Render plan supports **Managed OIDC / Workload Identity**.
- [ ] Create a **Workload Identity Pool** and **OIDC Provider** restricted strictly to your Staging service identity.
- [ ] Create a dedicated **Service Account** (e.g. `ctk-staging-storage-backup`).
- [ ] Grant minimal IAM roles only:
  - `roles/storage.objectViewer` (read/verify)
  - `roles/storage.objectCreator` (create-only backup sync; avoids overwrite/delete)
- [ ] If using Secret Manager later, grant `roles/secretmanager.secretAccessor` only on allowlisted secrets.

## 4. Secret Manager (Optional — Later Phase)
- [ ] Enable **Secret Manager API** only when ready to migrate off Render env vars.
- [ ] Create secrets using the exact allowlisted names in `backend/src/services/secrets/secret-provider.types.ts`:
  - `SUPABASE_STORAGE_SERVICE_KEY`
  - `GOOGLE_CLIENT_SECRET`
  - `GAS_HMAC_SECRET`
  - `EMAIL_SERVICE_API_KEY`
  - `SESSION_SECRET`
  - `VERIFICATION_CODE_PEPPER`
  - `ADMIN_BOOTSTRAP_TOKEN`
- [ ] Keep `GCP_SECRET_MANAGER_ENABLED="false"` until tested end-to-end in Staging.

## 5. Enable Staging Environment Variables (Render Dashboard)
- [ ] Set `GCS_PROJECT_ID`
- [ ] Set `GCS_BUCKET`
- [ ] Set `GCP_WORKLOAD_IDENTITY_PROVIDER`
- [ ] Set `GCP_SERVICE_ACCOUNT_EMAIL`
- [ ] Keep `GCS_BACKUP_ENABLED="false"` and `GCS_READ_FALLBACK_ENABLED="false"` until initial `--dry-run` passes.
- [ ] Do **not** touch Production Render or Production Supabase (`ypibmyfxfhsyfdwxprpi`).

## 6. First Replica Verification
- [ ] Run `sync-storage-replicas.ts` in `--dry-run` mode and review eligible PDF/MP3 count.
- [ ] Run `--apply` to copy only missing objects (`ifGenerationMatch=0`).
- [ ] Run `--verify` and confirm `conflicts: 0`, `failed: 0`, and 100% SHA-256 match.
- [ ] Enable `GCS_BACKUP_ENABLED="true"` and `GCS_READ_FALLBACK_ENABLED="true"` in Staging and test Range `206` / `HEAD` / PDF / MP3 playback.
