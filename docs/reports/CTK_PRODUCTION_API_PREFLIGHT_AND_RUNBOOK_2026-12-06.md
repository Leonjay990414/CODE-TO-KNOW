# CODE TO KNOW｜正式後端 API（Render Backend Web Service）調查與部署前檢查手冊
## CTK-PRODUCTION-BACKEND-INVESTIGATION & CTK-PRODUCTION-API-PREFLIGHT

- **日期**：2026-12-06
- **目標專案**：碼上學｜CODE TO KNOW
- **檢查狀態**：**只盤點與必要程式修補；未建立 Render 服務、未執行 Production Migration、未寫入正式資料庫、未進行正式環境部署**

---

## 一、正式環境現況實測與調查結論

1. **Render 正式服務盤點（`code-to-know-prod`）**
   - 目前 Production 專案唯一服務為靜態網站 **`code-to-know-web`**（Static Site，`https://code-to-know-web.onrender.com`，HTTP `200`）。
   - **尚未建立正式 Backend Web Service**。
   - 實測公開端點 `https://code-to-know-api.onrender.com/api/health` 回傳 **HTTP `404`**。
2. **正式前端（`code-to-know-web`）API 指向實測鑑識**
   - 實測線上載入之主程式 Bundle：`https://code-to-know-web.onrender.com/assets/index-BUeAjfzE.js`（`216,703` bytes）。
   - 編譯期設定檢查結果：
     - `isDemoMode = false`（`VITE_DEMO_MODE` 未啟用）
     - `isProduction = true`
     - `VITE_API_URL = ""`（未設定）
     - `isProductionApiMissing = true`、`configured = false`
   - **重要安全確認**：正式前端**未**指向 Staging API（`code-to-know-staging-api`），亦**未**在生產環境靜默 fallback 連向 `localhost:4001`，而是進入「未設定 Production API 時主動攔截網路請求」的 Fail-Safe 保護狀態。
3. **前後端啟動與路由契約確認**
   - 後端入口為 [`backend/src/server.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/server.ts) + [`backend/src/app.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/app.ts)（Node `dist/server.js`，`PrismaClient` + `@prisma/adapter-pg` + `pg.Pool`）。
   - [`backend/src/config/env.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/config/env.ts) 在 `NODE_ENV=production` 強制執行 Fail-Closed 檢查（`DATABASE_URL`、`SESSION_SECRET >= 32`、HTTPS `CORS_ORIGIN` / `FRONTEND_URL`、`EMAIL_FROM=codetoknow.notification@gmail.com` 等），缺任一必要環境變數將直接終止啟動（`process.exit(1)`）。

---

## 二、Render 正式後端服務（`code-to-know-api`）可直接照做設定規範

> [!IMPORTANT]
> **嚴格前置條件**：必須先完成 `code-to-know-staging-api`（`develop` 分支 + `jgtmtlrckujfkcyoheqy` Staging DB）全部線上驗收與 Smoke Test，且經人工確認後，才可於 Render `code-to-know-prod` 建立以下正式後端服務。**嚴禁把 Staging Database 或 `develop` 接到 Production。**

### 1. Render Web Service 基礎組態

| 設定欄位 | 建議設定值（正式環境） |
| :--- | :--- |
| **Service Name** | `code-to-know-api` |
| **Project / Environment** | `code-to-know-prod` |
| **Service Type** | Web Service |
| **Repository** | `Leonjay990414/CODE-TO-KNOW` |
| **Branch** | `main`（Staging 驗收通過並 PR/Merge 後） |
| **Root Directory** | `backend` |
| **Runtime** | `Node`（Node 20+） |
| **Build Command** | `npm ci && npx prisma generate && npm run build` |
| **Start Command** | `npm start`（執行 `node dist/server.js`） |
| **Health Check Path** | `/api/health` |

### 2. Staging API 與 Production API 環境變數比對表（嚴禁輸出或提交真實密碼）

| 環境變數 | Staging API（`code-to-know-staging-api`） | Production API（`code-to-know-api`） | 用途與注意事項 |
| :--- | :--- | :--- | :--- |
| `NODE_ENV` | `production` | `production` | 啟用 `trust proxy = 1`、TLS 嚴格驗證與 HTTPS Cookie |
| `PORT` | Render 自動注入（或 `4001`） | Render 自動注入（或 `10000`） | Express `env.PORT` 自動綁定 |
| `DATABASE_URL` | `postgresql://app_runtime.<staging_ref>:<PW>@aws-0-<region>.pooler.supabase.com:5432/postgres?sslmode=verify-full` | `postgresql://app_runtime.ypibmyfxfhsyfdwxprpi:<PROD_PW>@aws-0-ap-southeast-2.pooler.supabase.com:5432/postgres?sslmode=verify-full` | **Runtime 最小權限專用（`app_runtime` + `NOBYPASSRLS`）；禁止填 `postgres` 或 `migration_admin`** |
| `DIRECT_URL` / `MIGRATION_DATABASE_URL` | 本機或 CI 執行 `prisma:deploy` 時使用（`migration_admin.<staging_ref>` Port `5432`） | 本機安全終端機執行 `prisma:deploy` 時使用（`migration_admin.ypibmyfxfhsyfdwxprpi` Port `5432`） | **不應放進 Web Service Runtime**；[`prisma.config.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/prisma.config.ts) 強制於遷移時使用此直連/5432 角色 |
| `STAGING_SUPABASE_PROJECT_REF` | `jgtmtlrckujfkcyoheqy` | **不可設定 / 留空** | Staging 隔離閘門；Production 絕不可填寫 Staging Ref |
| `SESSION_SECRET` | `>=32` 字元 Staging 專用隨機密鑰 | **`>=32` 字元 Production 獨立高強度密鑰** | 不可與 Staging 共用 |
| `CORS_ORIGIN` | `https://code-to-know-staging-web.onrender.com` | `https://code-to-know-web.onrender.com` | **不可帶結尾斜線 `/`；不可含路徑** |
| `FRONTEND_URL` | `https://code-to-know-staging-web.onrender.com` | `https://code-to-know-web.onrender.com` | 用於信件驗證與重設密碼連結組裝 |
| `COOKIE_SAME_SITE` | `none` | `none` | 跨子網域前後端分離（`*.onrender.com`）必設 `none`（搭配 `Secure`） |
| `COOKIE_DOMAIN` | **留空（不設定）** | **留空（不設定）** | `.onrender.com` 屬 Public Suffix List，設定 `Domain` 會導致瀏覽器拒收 Cookie |
| `EMAIL_FROM` | `codetoknow.notification@gmail.com` | `codetoknow.notification@gmail.com` | 唯一核准寄件信箱 |
| `GMAIL_SENDER_NAME` | `CODE TO KNOW` | `CODE TO KNOW` | 不可修改或含舊品牌名稱 |
| `GAS_ENVIRONMENT` | `staging` | `production`（或未設完 GAS 前先設 `EMAIL_PROVIDER=disabled`） | Fail-Closed 防誤發機制 |
| `EMAIL_PROVIDER` | `gas`（或 `disabled`） | `gas`（或 `disabled` 先驗證核心 API） | 若設 `gas`，需同時配齊獨立 Prod GAS URL 與 HMAC Secret |
| `EMAIL_TEST_RECIPIENT_ALLOWLIST` | 受控測試信箱（非空） | 留空或正式規則 | Staging 強制非空；Production 上線前先確認 |
| `SUPABASE_STORAGE_URL` / `SERVICE_KEY` | Staging `https://jgtmtlrckujfkcyoheqy.supabase.co` | Production `https://ypibmyfxfhsyfdwxprpi.supabase.co` | 教師證明文件與教學資源私有儲存 |
| `TEACHER_DOCS_BUCKET` | `teacher-verification-docs` | `teacher-verification-docs` | 私有審核證件桶 |
| `LEARNING_RESOURCES_BUCKET` | `learning-resources` | `learning-resources` | 教材與 MP3 音檔私有桶 |

---

## 三、CORS、Cookie、CSRF、Session 與 Rate Limit 正式相容性檢查

1. **CORS (`app.ts:46-51`)**：`origin: env.CORS_ORIGIN`、`credentials: true`、`allowedHeaders` 包含 `Content-Type`, `Authorization`, `x-csrf-token`, `x-skip-csrf`, `x-file-name`。Production API 與 `code-to-know-web` 同開 HTTPS 時完全相容。
2. **Session Cookie (`authenticate.ts`)**：`httpOnly: true`、`secure: env.NODE_ENV === 'production' || env.COOKIE_SAME_SITE === 'none'`、7 天滑動展延（`< 3.5` 天自動刷新）。`TRUST_PROXY` 已於 `env.NODE_ENV === 'production'` 自動啟用 `app.set('trust proxy', 1)`。
3. **CSRF (`csrf.ts`)**：`XSRF-TOKEN`（`httpOnly: false`, `sameSite: env.COOKIE_SAME_SITE`）搭配 `x-csrf-token` Header；`env.NODE_ENV === 'production'` 下全面忽略 `x-skip-csrf` 標頭，杜絕繞過風險。
4. **Rate Limit (`rate-limiter.ts`)**：於 `NODE_ENV=production` 強制生效（Auth `10 req / 15m`、General `120 req / 1m`、Resend Email `3 req / 1m`、Admin Test Email `5 req / 1m`、Teacher Doc Upload `10 req / 15m`），並已修補觸發時自動寫入 `SecurityEvent (RATE_LIMITED)`。

---

## 四、Prisma Migration 與正式資料庫檢查（不可逆操作前必讀）

- **Schema 狀態**：`backend/prisma/schema.prisma` 含 **50 Models / 9 Enums**，`prisma validate` 已於本機通過；共有 **7 個 Migrations**（#1~#7）。
- **Production 不可逆操作防線**：在實際連線 Supabase Production（`ypibmyfxfhsyfdwxprpi`）執行 `npx prisma migrate deploy` 與 RLS SQL 前，必須先：
  1. 在 Supabase Production 建立完整手動備份（pg_dump / Snapshot）。
  2. 以人工確認正式環境目前已套用到哪一版 `_prisma_migrations`。
  3. 套用 `#6`/`#7` 後，在 Supabase SQL Editor 同步執行最新 RLS（含 `apply_ctk_staging_rls_policies()` 同等 `NOBYPASSRLS` + Append-Only ACL/RLS 保護，涵蓋所有 50 張表）。
  4. 確認 `code-to-know-api` `/api/health` 回傳 `200` 且已執行必要種子資料（605 學科 + 題組 1~5），再將 **`code-to-know-web`** 環境變數設為 `VITE_API_URL=https://code-to-know-api.onrender.com/api` 與 `VITE_DEMO_MODE=false` 並重新部署前端。

---

## 五、正式部署後端 API 必備驗證清單（上線後依序逐項實測）

- [ ] `GET https://code-to-know-api.onrender.com/api/health` 回傳 `200` 且 `database.status === "connected"`
- [ ] `GET https://code-to-know-api.onrender.com/api/auth/csrf-token` 正確回傳 `Set-Cookie: XSRF-TOKEN=...; SameSite=None; Secure`（無 `Domain`）
- [ ] 註冊 → 登入 → `GET /api/auth/me` → CSRF 阻斷無 Header POST（`403`）→ 登出完整驗證
- [ ] 學生端：`GET /api/questions`、`GET /api/certifications`、`GET /api/student/bookmarks`、`GET /api/practical-tasks`、`GET /api/ai/status`
- [ ] 教師端：`GET /api/classrooms/my-teaching`、`GET /api/classrooms/:id/hotspots`（跨教師 IDOR `403`）
- [ ] 管理與維運端：`/api/admin/overview`（`ADMIN` / `PLATFORM_ADMIN` = `200`；`SYSTEM_OPERATOR` = `403`）、`/api/admin/roles`（`ADMIN` = `403`；`PLATFORM_ADMIN` = `200`）、`/api/admin/system/health`（`SYSTEM_OPERATOR` = `200`）
- [ ] 郵件通知 API（確認 GAS Deployment 對應 Production 且寄件帳號為 `codetoknow.notification@gmail.com`）
- [ ] 前端 `code-to-know-web` Live JS Bundle 已綁定 `https://code-to-know-api.onrender.com/api` 且無連向 Staging 或 `localhost`。
