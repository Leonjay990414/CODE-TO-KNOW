# Database and API audit — 2026-12-10

Scope: local and `develop`/Staging only. Production, email/GAS, destructive database operations, and data resets were excluded.

## Results

| Area | Result | Evidence / limitation |
| --- | --- | --- |
| Game session identity and authorization | PASS (code review and API tests) | `POST /api/announcements/game-configs/sessions` derives `userId` from the authenticated session, blocks caller-supplied `userId`/`id`, validates game type and score fields, and checks disabled games. Administrative configuration and session analytics require `ADMIN` (inherited by `PLATFORM_ADMIN`); `SYSTEM_OPERATOR` is excluded. |
| Game config completeness | FIXED (regression test added; execution blocked) | Default seeding now checks required game types by identity and restores a missing default even when an unrelated legacy type keeps the row count unchanged. |
| Study time concurrent writes | FIXED (regression coverage updated; execution blocked) | Uses Prisma upsert with a SQL-side increment on the unique user/date/module key, then caps totals at 86,400 seconds. This prevents read/modify/write lost updates and first-write unique races without a migration. |
| Frontend study-time unload save | FIXED (test added; execution blocked) | Sends to the configured API origin with credentials and the cached CSRF token; the old relative URL targeted the frontend host and the sendBeacon fallback could not satisfy CSRF. |
| Local game progress isolation | PASS (existing tests) | Browser progress is keyed by user and game; PostgreSQL telemetry failure is non-blocking, preserving local progress. No Digital Archipelago source or API integration exists in this checkout. |
| Prisma schema | PASS | `npx prisma validate` succeeded. No schema or migration changes were needed. |
| Migration state / Staging DB | PASS (read-only) | Confirmed the independent `code-to-know-staging` Supabase PostgreSQL 17 project is `ACTIVE_HEALTHY`; all 14 Prisma migrations are applied with no rollback marker. All listed public tables have RLS enabled. `GameConfigSetting` has 5 rows and `GamePlaySession` has 0. No Staging writes were performed. |
| Local DB persistence | BLOCKED | Docker is unavailable and isolated PG17 test credentials are not configured. Local container restart and data-survival checks could not be performed. |
| Staging curriculum/game prerequisites | FAIL (data absent; writes withheld) | Read-only inspection found zero `Certification`, `Subject`, `Question`, `QuestionOption`, `PracticalTask`, and `PracticalStep` rows; five game configurations exist, but no game play sessions yet. The documented seed datasets are needed for DB-backed theory/practical flows. No seed/import was run because no verified current backup and safe rollback proof were available, and an application seed could affect existing Staging rows. |
| Full backend suite | PARTIAL | Previous full run: 59 files passed, 1 skipped; 650 tests passed, 4 skipped, and 5 tests failed. The isolated live-DB suite correctly refused to run without `TEST_DATABASE_URL`; resource streaming tests lack expected local media. The seed test's temp-file path depended on a missing repo `scratch` directory; it now uses an isolated OS temp directory. Re-running Vitest is currently blocked by workspace access restrictions (the runner cannot load `vitest.config.ts` without escalated access). Some non-DB API tests also logged failed local `codetoknow` DB authentication, so local DB-backed behavior is not verified by those assertions. |
| Staging deploy | PASS (deployment state only) | Render reports the `develop` API service live at commit `7abe6b0197bbaefc0b66db1e0e1a6e8d468e0089`; the latest build and deploy events succeeded. |
| Staging HTTP health | BLOCKED | The API health URL could not be reached with the available read-only browser request, no `/api/health` request logs appeared in the last week, and the Render service has no configured health-check path. The database itself is healthy. |
| Supabase advisory findings | INFO | Security check reports RLS enabled without a policy only on `public._prisma_migrations` (system migration metadata). Performance check reports 23 foreign keys without covering indexes and unused indexes. These are low-severity advisory findings; no live schema change was made without a verified current backup and rollback plan. |

## Repair made

The existing Staging rollout automation test requires UTF-8 BOM and LF line endings. Both Staging backup and rollout PowerShell scripts had CRLF endings. Normalized them to LF and added `.gitattributes` rules to keep them that way. This changes no SQL, schema, or database data and is reversible as a text-format change.

The seed validation test now creates its temporary input in a unique OS temp directory and cleans up only that directory, removing its dependency on an absent repository `scratch` folder. The change is not yet test-verified because Vitest cannot load its config under current workspace access restrictions.

Verification: `tests/staging-rollout-automation.test.ts` — 4 passed after the line-ending repair. The schema validator and backend TypeScript build passed. The previous full run passed the game API/RBAC suites, but its API tests logged local database authentication failures; therefore Staging read/write behavior has not been exercised by HTTP.

## Follow-up needed for complete sign-off

Provide/restore the isolated local PG17 test environment (`127.0.0.1:5434/code_to_know_test`, role `c2k_test_app_runtime`) and Docker availability; run approved reversible local test writes and a restart persistence check. Restore Vitest workspace access to rerun the seed and game API regression tests. Configure a Render health-check path for `/api/health` through the deployment settings, then verify Staging API health and end-to-end read/write. Do not change live schema until a current verified backup and tested rollback path are confirmed.

## Follow-up verification — 2026-12-11

| Check | Result | Evidence / limitation |
| --- | --- | --- |
| Backend TypeScript build | PASS | `npm --prefix backend run build` completed. |
| Prisma schema validation | PASS | `npx prisma validate --schema prisma/schema.prisma` from `backend/` completed. |
| Focused regression set | PASS (104 tests) | Twelve focused suites for PDF export, authentication lifecycle, admin hardening, admin core, student analytics, theory seed, API resilience/configuration, mobile navigation, admin dashboard, mock exam, and teacher dashboard passed. The analytics suite logged connection-authentication failures for the absent local DB; therefore this is unit/API behavior coverage, not local DB integration validation. |
| API error-copy assertion | FIXED | Updated the stale expected message in `frontend/tests/api-integration-resilience.test.ts` to match the current backend-connectivity message; the focused suite passed afterward. |
| Local default API port assertion | FIXED | Updated `frontend/tests/production-api-safety.test.ts` to expect the configured local backend port 4001; all 11 tests in that file passed. |
| Full offline suite | BLOCKED / INVALID INVOCATION | Invoking from the repository root made tests resolve paths relative to the wrong directory, producing unrelated missing-file and dependency errors. Invoking the standard backend command from `backend/` was blocked while esbuild attempted to read outside the permitted workspace. Do not treat the root invocation's failures as a verified product regression count. |
| Frontend TypeScript check | PASS | Installed the lockfile-pinned frontend packages and ran `tsc --noEmit` successfully. `package-lock.json` was not changed. |
| Frontend production bundle | BLOCKED | Vite 5.4 config loading invokes esbuild, which attempted to read beyond the permitted workspace and was denied. This remains an environment boundary; TypeScript itself passed. |
| Responsive/auth/navigation tests | PASS (6 suites, 60 tests) | Targeted UI suite passed after restoring the hamburger line classes that the CSS animation depends on. Other tests in the 104-test set also cover student, teacher and admin screens. These are component tests, not 10-viewport browser verification. |
| Local server and Docker PostgreSQL | BLOCKED | No health response was available on local ports 3000, 4001, or 5173; Docker CLI is unavailable. No container restart or persistence write test was run. |
| Staging API deployment | PASS (existing deployed revision only) | Render reports `code-to-know-staging-api` on `develop`, live at commit `7abe6b0197bbaefc0b66db1e0e1a6e8d468e0089`. No new commit was pushed by this follow-up. |
| Staging health endpoint | BLOCKED | Render service has no configured HTTP health-check path. The read-only request tool could not access the endpoint, and no `/api/health` request logs were present for its returned window. This is not evidence that the API is healthy or unhealthy. |
| Staging administrator reset | BLOCKED | The guarded reset script exists and requires explicit Staging confirmation, a validated Staging `DATABASE_URL`, and hidden interactive password input. No `.env` file or required reset environment variables are present in this workspace process, so the script was not run and the admin login was not verified. |
| Diff formatting | PASS | `git diff --check` completed with no whitespace errors. |

No Staging database writes, migrations, password resets, production operations, or destructive database commands were performed during this follow-up.
