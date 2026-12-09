# CTK-FULL-PLATFORM-AUDIT-AND-RELEASE-02 Final Report

- **Timestamp**: `2026-12-09T20:12:00+08:00`
- **Workspace**: `C:\Users\user\Documents\CODE-TO-KNOW`
- **Git Branch & Unified HEAD**: `develop` @ `0134a0a` *(contains both `313185e` fixes and safe `--no-ff` merge of `origin/main` @ `857ebc8`)*
- **Overall Platform Verification Status**:
  - **Local Fullstack, DB (`5432` / `5433` / `5434`), Security & Governance**: **PASS**
  - **Cloud Staging API, Cloud Supabase & Production Deployment**: **BLOCKED / NEEDS USER ACTION** *(No local `gh`/`render`/`supabase` CLI, no Chrome remote debugging `DevToolsActivePort`, Staging API unresponsive @ 20s, Production API Web Service not provisioned @ 404)*

---

## Executive Readiness Summary (Go / No-Go)

| Gate | Status | Evidence & Summary |
|---|---|---|
| Local Backend Build & Offline Suite | **PASS** | `tsc` clean + `test:offline`: **62 files passed (62), 650 tests passed (650)** |
| Isolated PG17 `test:db` (`127.0.0.1:5434`) | **PASS** | All **14** Prisma migrations applied on `code_to_know_test`; `test:db`: **2 files passed (2), 4 tests passed (4)** as `c2k_test_app_runtime` |
| Frontend TypeScript + Vite Build | **PASS** | `tsc && vite build` clean in `8.38s` + `ctk-learning-ux-01.test.ts`: **1 file passed (1), 3 tests passed (3)** |
| Live Browser E2E (`1440px` / `390px`) | **PASS** | All **14** verified routes loaded with `0px` desktop/mobile overflow, `0` console errors, `0` unexpected `5xx` |
| Platform Maintenance Mode Enforcement | **PASS** | Added `maintenanceModeGuard`, `GET /api/system/status`, Admin UI inline message + toggle, Global Banner + Route Gate (`503 PLATFORM_MAINTENANCE`), tested live & unit (`3/3` PASS) |
| Multi-Environment Local DB Telemetry | **PASS** | PG16 `5432` (`70` models / `71` tables, `605` questions, `0` orphans), PG17 `5433` untouched, PG17 `5434` isolated & verified |
| GitHub `develop` & `main` Safe Integration | **PASS (Local)** / **NEEDS USER ACTION (PR)** | Merged `origin/main` (`857ebc8`, `b499222`) into `develop` cleanly (`0` conflicts, `0` code diffs, `0` ahead on `main`); push to `origin/develop` & create GitHub PR `develop -> main` |
| Cloud Staging (`web` / `api` / `GAS` / `Supabase`) | **BLOCKED / NEEDS USER ACTION** | Staging Web HTTP `200` (`sha: 460a604`); Staging API `/api/health` timed out (`20s`); Supabase & Render Dashboards inaccessible from CLI/browser |
| Cloud Production Deployment | **NEEDS USER ACTION (NO-GO YET)** | Production Web HTTP `200` (older build); `https://code-to-know-api.onrender.com/api/health` returned **`404 Not Found`** |

---

## Stage 1 — Workspace, Git Divergence & Environment Baseline

- **Baseline Deliverable**: [CTK-FULL-PLATFORM-02-BASELINE.md](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/reports/CTK-FULL-PLATFORM-02-BASELINE.md) — **PASS**
- **Original Remote State (`git fetch origin`)**:
  - `develop` / `origin/develop`: `460a604ca24a73620a363a19d80bdf1ac971132d` (`78` commits ahead of `origin/main`).
  - `main` / `origin/main`: `857ebc8770b1dcce06ba9b6c550531642ce02918` (`2` commits ahead: `b499222` PR #1 merge + `857ebc8` merge of `97b2df5`).
- **Pre-existing Working Tree Preservation (7 User Files Untouched)**:
  1. `M frontend/src/components/AIScaffoldingDemo.tsx`
  2. `M frontend/src/components/Hero.tsx`
  3. `M frontend/src/components/Navbar.tsx`
  4. `M scripts/database/backup-supabase-staging.ps1`
  5. `M scripts/database/rollout-supabase-staging.ps1`
  6. `M 新增 文字文件.txt` *(kept local & explicitly excluded from staging/commits)*
  7. `?? docs/reports/CTK_AI_01_AUDIT_2026-12-05.md`
- **Toolchain Verified**: Node `v24.19.0`, npm `11.17.0`, Prisma `7.10.1`. External CLIs (`gh`, `render`, `supabase`, `psql` host binary) are not installed locally; Chrome MCP remote debugging (`DevToolsActivePort`) was unavailable (`ENOENT`).

---

## Stage 2 — Isolated PG17 `test:db` Resolution

- **Status**: **PASS**
- **Root Cause Identified**:
  1. Dedicated container `code_to_know_pg17_phase3c18_audit` (`postgres:17-alpine`, `127.0.0.1:5434->5432/tcp`) was stopped (`Exited 255`) with only `2/14` migrations applied.
  2. `validateTestDatabaseUrl()` in [db-validation.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/config/db-validation.ts) restricted `NODE_ENV=test` to port `5432`, blocking Prisma Migrate and runtime test connections on isolated port `5434`.
- **Implemented Fix**:
  - Updated [db-validation.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/config/db-validation.ts) so `validateTestDatabaseUrl()` permits whitelisted isolated ports `5432` and `5434` (`ALLOWED_ISOLATED_TEST_PORTS`) while still strictly blocking PG17 restore sandbox (`5433`), Supabase pooler (`6543`), and any non-local host.
  - Added regression case `[3.5.16]` in [db-config-safety.test.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/tests/db-config-safety.test.ts).
  - Started `code_to_know_pg17_phase3c18_audit`, deployed all **14** Prisma migrations via `c2k_test_migration_admin`, verified least-privilege runtime grants for `c2k_test_app_runtime` (`AuditLog` `SELECT, INSERT` only; `_prisma_migrations` denied), and left `5432` and `5433` untouched.
- **Verification**:
  - `npm --prefix backend run test:db` (`TEST_DATABASE_URL` + `TEST_APP_RUNTIME_URL` targeting `c2k_test_app_runtime@127.0.0.1:5434/code_to_know_test`): **2 test files passed (2), 4 tests passed (4)**.

---

## Stage 3 — Frontend Full Route Sweep & Dual-Viewport RWD

- **Status**: **PASS**
- **Execution Evidence** (Headless Chrome CDP against live Vite `:3000` + rebuilt Express `:4001` + PG16 `:5432` as authenticated Student session):
  - **All 14 real routes tested at `1440x960` (Desktop) & `390x844` (Mobile) with `0px` horizontal overflow**:
    - `#hero` (`textLen: 9993`), `#user-guide` (`6812`), `#certifications` (`2721`), `#theory` (`1300`), `#mock-exam` (`1193`), `#certifications/web-design-c/practical` (`1513`), `#code-editor` (`1618`), `#resources` (`1948`), `#resources/pdf` (`778`), `#games` (`2120`), `#ai-coach` (`1511`), `#legal` (`1436`), `#student` (`1445`), `#progress` (`2318`).
  - Browser Console / Page Runtime Errors: **`0`** (`runtimeErrors: []`).
  - Unexpected HTTP `5xx` Network Responses: **`0`** (`server5xxUnexpected: []`).
- **UX01 Unit Check**: `.\backend\node_modules\.bin\vitest.cmd run --root frontend tests/ctk-learning-ux-01.test.ts` — **1 file passed (1), 3 tests passed (3)**.

---

## Stage 4 — Governance Gap Closure, RBAC & Maintenance Mode Enforcement

- **Status**: **PASS**
- **Gap Discovered & Fixed**:
  - `SystemSetting` (`maintenance_notice`) previously existed only as a metadata JSON row in `admin-governance.service.ts` with no Admin UI controls and no API/UI enforcement gate.
- **Implemented Fix**:
  - Added [maintenance.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/middleware/maintenance.ts) (`getPublicMaintenanceStatus`, `invalidateMaintenanceCache`, `maintenanceModeGuard` returning HTTP `503 PLATFORM_MAINTENANCE` for non-admin traffic while exempting `/health`, `/system/status`, `/auth/csrf-token`, `/auth/login`, `/auth/logout`, `/auth/me`, `/admin*`, `/resources/preview/*`, and allowing `PLATFORM_ADMIN` / `ADMIN` / `SYSTEM_OPERATOR` bypass).
  - Exposed `GET /api/system/status` and mounted `maintenanceModeGuard` in [app.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/app.ts); invalidated cache on `maintenance_notice` update in [admin-governance.service.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/modules/admin/admin-governance.service.ts).
  - Wired `systemApi.getStatus` in [api.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/services/api.ts), Admin inline controls (`[data-testid="admin-maintenance-message-input"]`, `[data-testid="admin-maintenance-toggle-btn"]`) in [AdminTelemetrySecurityGovernancePanels.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/admin/AdminTelemetrySecurityGovernancePanels.tsx), and global banner + non-admin learning route gate (`[data-testid="platform-maintenance-banner"]`, `[data-testid="platform-maintenance-gate"]`) in [App.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/app/App.tsx).
  - Added offline unit suite [maintenance-mode.test.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/tests/maintenance-mode.test.ts) (**3/3 tests PASSED**).
- **Live E2E Governance & RBAC Verification**:
  - Student RBAC boundaries: `GET /api/admin/overview` -> **`403`**, `GET /api/teacher/question-bank` -> **`403`**.
  - Teacher `NEEDS_REVISION` resubmission (`PATCH /api/teachers/applications/:id/resubmit`) -> **`200`** (`status: "RESUBMITTED"`, `revisionCount: 1`); Document UUID view probe (`GET /api/teachers/applications/:id/documents/:docId/view`) -> **`404`** (safe fail-closed non-existent doc).
  - Teacher workflow: `POST /api/classrooms` -> **`201 Created`**, `GET /api/teacher/question-bank` -> **`200`** (`605` total questions), `PATCH /api/teachers/profile` -> **`200`**, Teacher -> `GET /api/admin/overview` -> **`403`**.
  - Admin Maintenance Flow: Visual UI toggle ON persisted `maintenance_notice` -> public `/api/system/status` returned `maintenanceMode: true` -> Admin retained access on `#system-ops`, `/api/admin/system/health` (`200`), `/api/admin/audit-logs` (`200`) -> Guest/non-admin `GET /api/questions` blocked with **`503 PLATFORM_MAINTENANCE`** + `#theory` rendered `[data-testid="platform-maintenance-gate"]` -> UI toggle OFF restored `GET /api/questions?limit=1` to **`200`**. *(Note: E2E probe to `POST /api/admin/system/backups` returned `400` due to script body omitting required backup schema fields; endpoint exists and is covered in backend offline tests).*
  - Visual evidence inspected via Chrome CDP screenshots (`s34_admin_dashboard.png`, `s34_maintenance_gate.png`): Warm Ivory / Champagne Gold / Deep Slate styling intact, zero overlapping text.

---

## Stage 5 — Backend Build, Offline Security & Regression Suite

- **Status**: **PASS**
- `npm --prefix backend run build`: **PASS** (`tsc` exited `0`).
- `npm --prefix backend run test:offline -- --no-file-parallelism`: **62 test files passed (62), 650 tests passed (650), 0 failed, 0 skipped**.
- `npm --prefix frontend run build`: **PASS** (`tsc && vite build` exited `0` in `8.38s`).
- `.\backend\node_modules\.bin\vitest.cmd run --root frontend tests/ctk-learning-ux-01.test.ts`: **1 file passed (1), 3 tests passed (3)**.
- Source Secret Scan (`backend/src`, `frontend/src`): **0** matches for private keys, tokens, or plaintext PostgreSQL passwords.

---

## Stage 6 — Multi-Environment Database Parity & Integrity

| Environment / Target | Status | Observed Telemetry & Integrity Notes |
|---|---|---|
| **Local PG16 Dev (`127.0.0.1:5432/code_to_know`)** | **PASS** | `70` Prisma models / `71` public tables; `14` distinct Prisma migrations complete (`16` historical `_prisma_migrations` rows including 2 resolved earlier retries); `Question`: **`605`**, `QuestionOption`: **`2,420`**, `QuestionExplanationRecord`: **`605`** (`590 VERIFIED`, `15 NEEDS_REVIEW`), `PracticalTask`: **`5`**, `PdfResource`: **`21`**, `PdfQuestionLink`: **`1,121`**, `commonTheoryQuestionBank.json`: **`519`** items; Roles: `ADMIN` (`4`), `PLATFORM_ADMIN` (`3`), `STUDENT` (`39`), `SYSTEM_OPERATOR` (`1`), `TEACHER` (`13`); **0** orphan options/PDF links; local PG16 RLS disabled (`0/71`, expected since RLS scripts target Supabase). |
| **Local PG17 Restore Sandbox (`127.0.0.1:5433`)** | **PASS (Untouched)** | Verified 8 databases intact (`code_to_know_c2kb_prod_restore_clean_v2`, `code_to_know_c2kb_prod_restore_test`, `code_to_know_cloud_restore_test`, `ctk_core01_db001_scratch`, `ctk_core01_int005_restore_verify`, plus `postgres`/`template0`/`template1`). |
| **Local PG17 Isolated Test DB (`127.0.0.1:5434/code_to_know_test`)** | **PASS** | All **14** Prisma migrations applied (`0` incomplete); `71` public tables; `c2k_test_app_runtime` verified with `AuditLog` (`INSERT, SELECT` only) and `test:db` **2/2 files, 4/4 tests PASSED**. |
| **Supabase Staging (`jgtmtlrckujfkcyoheqy`)** | **BLOCKED / NEEDS USER ACTION** | Cloud DB credentials / Supabase Dashboard access not available in local sandbox. |
| **Supabase Production (`ypibmyfxfhsyfdwxprpi`)** | **BLOCKED / NEEDS USER ACTION** | Production DB untouched (`0` writes, `0` migrations run); requires backup confirmation & Staging pass first. |

---

## Stage 7 — GitHub Synchronization, Branch Integration & Security Audit

- **Status**: **PASS (Local Branch Unified)** / **NEEDS USER ACTION (Remote Push Verified / GitHub PR Merge)**
- Committed our 10 Stage 2/4 files + Baseline onto `develop` at `313185e`.
- Verified `origin/main` unique commits (`b499222`, `857ebc8`) inside isolated worktree `tmp/int-main-develop-02` via `git merge --no-ff origin/main`:
  - **0 merge conflicts**, **0 code diffs** (`git diff --stat 313185e HEAD` was empty because `develop` already superseded `857ebc8` docs while preserving history).
  - Fast-forwarded `develop` to `0134a0a`; removed temporary worktree and branch (`git rev-list --left-right --count origin/main...develop` = **`0  80`**).
- Large-file & `.gitignore` check: All files > 50 MB (`*.mp3` > 100 MB, `*.7z`, `tmp/`, `graphify-out/`, `.env*`, `新增 文字文件.txt`) remain excluded by `.gitignore`. `173003B13` largest tracked files are `<= 32.43 MB` (< 50 MB GitHub warning).
- GitHub Workflows inspected: `.github/workflows/deploy-pages.yml`, `.github/workflows/deploy-preview.yml`.

---

## Stage 8 & 9 — Staging & Production Live Diagnostics + `NEEDS USER ACTION` Runbook

- **Observed Live HTTP Probes (`task-48354`)**:
  - `https://code-to-know-staging-web.onrender.com/` -> **HTTP `200`** (`version.json`: `sha: "460a604"`, `builtAt: "2026-12-09T11:41:51.409Z"`, `mode: "production"`). **PASS** (will update once `develop` push triggers deploy).
  - `https://code-to-know-staging-api.onrender.com/api/health` -> **Operation Timed Out (20s)**. **FAIL / BLOCKED**
  - `https://code-to-know-web.onrender.com/` -> **HTTP `200`** (older build without `/version.json`). **PASS (Online, Stale)**
  - `https://code-to-know-api.onrender.com/api/health` -> **HTTP `404 Not Found`**. **FAIL / BLOCKED** (`code-to-know-api` Web Service not provisioned on Render).
- **Exact `NEEDS USER ACTION` Checklist Before Production Release**:
  1. **GitHub PR `develop -> main`**: Open PR on `https://github.com/Leonjay990414/CODE-TO-KNOW`, verify CI green after `origin/develop` push, and merge PR `develop -> main` ONLY after Steps 2–4 below pass.
  2. **Recover Staging API (`code-to-know-staging-api`)**: Open Render Dashboard -> inspect Staging API Deploy/Runtime Logs & confirm `DATABASE_URL` / `DIRECT_URL` / Supabase Staging (`jgtmtlrckujfkcyoheqy`) active state (unpause if Free-tier paused), verify `GET /api/health` returns `200` and `/api/resources/catalog` returns `200`.
  3. **Verify Staging GAS Email**: With Staging API healthy and `codetoknow.notification@gmail.com` OAuth/Script Properties active, run `npm --prefix backend run verify:email:predeploy -- --probe-gas` and confirm allowlisted `EmailDeliveryLog` = `SENT`.
  4. **Provision Production Infrastructure & Backups**:
     - Verify Supabase Production (`ypibmyfxfhsyfdwxprpi`) logical backup + readability, review all 14 Prisma migrations, then run `prisma migrate deploy` + idempotent seeds (`seed:theory:staging` / `seed:practical:staging` / `seed:resources:staging` against Production URL as approved) + apply private storage buckets & least-privilege RLS SQL.
     - Create Render Production Web Service `code-to-know-api` (`Root Directory: backend`, `Branch: main`), set all required secrets (`DATABASE_URL`, `SESSION_SECRET`, `CORS_ORIGIN=https://code-to-know-web.onrender.com`, `FRONTEND_URL`, `EMAIL_FROM=codetoknow.notification@gmail.com`, GAS/Supabase storage vars).
     - Update Static Site `code-to-know-web` `VITE_API_URL` to `https://code-to-know-api.onrender.com` (once live) and trigger deploy from merged `main`.

---

## Direct Answers (A – H)

- **A (Git & Workspace Sync)**: **PASS (Local) / NEEDS USER ACTION (GitHub PR)**. `develop` cleanly integrates `origin/main` at `0134a0a` (`0` conflicts, `0` ahead on `main`, `7` dirty user files preserved). GitHub PR merge to `main` requires authenticated GitHub Web UI / token.
- **B (Isolated PG17 `test:db`)**: **PASS**. Fixed `5434` port whitelist in `db-validation.ts`, migrated all 14 migrations onto `code_to_know_test` (`5434`), enforced `c2k_test_app_runtime` privileges, verified `test:db` **2/2 files, 4/4 tests PASSED**.
- **C (Frontend Pages, UX01 & Dual-Viewport RWD)**: **PASS**. All 14 real routes verified (`1440px` & `390px`) with `0px` horizontal overflow, `0` console errors, `0` unexpected `5xx`; `ctk-learning-ux-01.test.ts` **3/3 PASSED**; frontend build clean (`8.38s`).
- **D (Admin Console, Teacher Workflow, RBAC & Maintenance Mode)**: **PASS**. Maintenance Mode UI toggle + `GET /api/system/status` + `503 PLATFORM_MAINTENANCE` guard + admin bypass verified both E2E and in `maintenance-mode.test.ts` (**3/3 PASSED**); Student (`403`), Teacher (`201` classroom, `200` profile/bank, `403` admin), and Admin endpoints verified.
- **E (Backend Build & Offline Test Suite)**: **PASS**. Backend `tsc` build + `test:offline`: **62/62 files, 650/650 tests PASSED**; 0 hardcoded secret leaks in source.
- **F (Database Parity)**: **PASS (Local `5432` / `5433` / `5434`) / BLOCKED (Cloud `Supabase`)**. Local PG16 (`70` models, `14` migrations, `605` questions, `605` explanations, `21` PDFs, `5` practicals, `0` orphans) and PG17 (`5433` untouched, `5434` tested) passed; Cloud Supabase requires direct dashboard/connection access.
- **G (Staging Web / API & GAS Email)**: **PARTIAL / BLOCKED**. Staging Web HTTP `200`; Staging API `/api/health` timed out (`20s`) and GAS real probe could not run against live Staging (`NEEDS USER ACTION`).
- **H (Production Deployment Decision)**: **NO-GO / NEEDS USER ACTION**. Production Web is online (`200`) on an older build while Production API returns `404 Not Found`. Do not deploy Production until Staging API, GAS verification, Supabase Production backup/migration, and `develop -> main` PR review are completed.
