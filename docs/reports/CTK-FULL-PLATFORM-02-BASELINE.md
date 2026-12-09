# CTK-FULL-PLATFORM-02 Baseline Report

- **Timestamp**: `2026-12-09T19:29:01+08:00`
- **Workspace**: `C:\Users\user\Documents\CODE-TO-KNOW`
- **Current Branch / HEAD**: `develop` @ `460a604ca24a73620a363a19d80bdf1ac971132d`

---

## 1. Git Branch & Remote Divergence Inventory

| Branch | SHA | Status vs Merge Base |
|---|---|---|
| `HEAD` / `develop` / `origin/develop` | `460a604ca24a73620a363a19d80bdf1ac971132d` | **78 commits ahead** of `origin/main` |
| `main` / `origin/main` | `857ebc8770b1dcce06ba9b6c550531642ce02918` | **2 commits ahead** (`b499222` merge + `857ebc8` merge `97b2df5`) |

- **`origin/main` unique commits (`origin/develop..origin/main`)**:
  - `857ebc8` (*docs(production): sync daily closeout documentation to main*): touches `docs/master/CTK_CORE_01_TASK_REGISTER.md` and `docs/quality/DAILY_WRAP_UP_DEPLOYMENT_2026-11-29.md`.
  - `b499222` (*release(production): merge develop into main for CTK-CORE-01 INT-009-B*): earlier snapshot of `develop` at `2026-11-29`.
- **Preserved Pre-existing Working Tree Files (7 files kept untouched)**:
  - `M frontend/src/components/AIScaffoldingDemo.tsx`
  - `M frontend/src/components/Hero.tsx`
  - `M frontend/src/components/Navbar.tsx`
  - `M scripts/database/backup-supabase-staging.ps1`
  - `M scripts/database/rollout-supabase-staging.ps1`
  - `M 新增 文字文件.txt` *(tracked by git history despite `.gitignore` rule; must NEVER be committed/pushed)*
  - `?? docs/reports/CTK_AI_01_AUDIT_2026-12-05.md`

---

## 2. Local Toolchain, Docker & PostgreSQL Inventory

| Component | Observed Baseline |
|---|---|
| Node.js / npm | `v24.19.0` / `11.17.0` |
| Prisma | `7.10.1` (`@prisma/client`) |
| Docker `code_to_know_postgres` | `postgres:16-alpine`, `Up 2 hours (healthy)`, `127.0.0.1:5432->5432/tcp` |
| Docker `code_to_know_pg17_restore_sandbox` | Image `3540c0362c80`, `Up 2 hours`, `127.0.0.1:5433->5432/tcp` |
| Docker `code_to_know_pg17_phase3c18_audit` | `postgres:17-alpine`, **`Exited (255)`**, `127.0.0.1:5434->5432/tcp` |
| CLIs (`gh`, `render`, `supabase`, `psql`) | Not installed locally (`not installed`) |

---

## 3. Environment Variable Keys Present (No Secrets Printed)

- `backend/.env`: `NODE_ENV`, `PORT`, `DATABASE_URL`, `SESSION_SECRET`, `COOKIE_SECRET`, `JWT_SECRET`, `BCRYPT_ROUNDS`, `CORS_ORIGIN`, `FRONTEND_URL`, `COOKIE_DOMAIN`, `EMAIL_FROM`, `POSTGRES_PASSWORD`.
- `frontend/.env`: `VITE_API_URL`.
- `.env.example`: `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, `POSTGRES_PORT`, `PORT`, `NODE_ENV`, `DATABASE_URL`, `FRONTEND_URL`, `COOKIE_SECRET`, `JWT_SECRET`.

---

## 4. Initial Cloud Live Endpoint Probes

| Endpoint | HTTP / Network Result | Observation |
|---|---|---|
| `https://code-to-know-web.onrender.com/` | `200` (`2728ms`, `text/html`) | Older deployed build (`/version.json` returned `404 Not Found`) |
| `https://code-to-know-staging-web.onrender.com/` | `200` (`1008ms`, `text/html`) | Live build on latest `develop` (`version.json` = `sha: "460a604"`) |
| `https://code-to-know-staging-api.onrender.com/api/health` | **Timeout (`AbortError` @ `12003ms`)** | Staging API unresponsive / hung on health check |
| `https://code-to-know-staging-api.onrender.com/health` | **Timeout (`AbortError` @ `12005ms`)** | Unresponsive / hung |
| `https://code-to-know-api.onrender.com/api/health` | **`404 Not Found`** (`979ms`, `text/plain`) | Service URL either does not exist or wrong service/route on Render |
