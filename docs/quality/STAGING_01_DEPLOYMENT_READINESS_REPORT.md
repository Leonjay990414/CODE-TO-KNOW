# CODE TO KNOW｜Staging 雲端部署準備與整合測試計畫書
## WAVE: STAGING-DEPLOYMENT ｜ BATCH: STAGING-01

**更新日期：** 2026-12-03
**工作分支：** `develop`（**正式分支 `main`、正式站 `code-to-know-web` 與 Supabase Production `ypibmyfxfhsyfdwxprpi` 全程零異動**）
**前置門檻狀態：** Supabase Staging（`code-to-know-staging` / `jgtmtlrckujfkcyoheqy`）`DB-01～DB-08` **8/8 PASS**、Schema／RLS／AuditLog **PASS**、STAGING-DB-VERIFY-04 **PASS**。
**進度基準（嚴格分開）：**
- **CTK-CORE-01 整體進度：** `UNCALCULATED`（尚未建立正式加權公式）
- **原 20 階段基準：** `49.166860%（LOCKED，獨立計算）`

---

## 一、Staging 部署設定檢查報告（2026-12-03 實查）

| 檢查項目 | 檢查對象 | 實查結果 | 狀態 |
| :--- | :--- | :--- | :---: |
| **1. Render Blueprint 與部署結構** | `render.yaml`（無根目錄自動 Blueprint）、[`docs/RENDER_STAGING_DEPLOYMENT_BLUEPRINT.md`](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/RENDER_STAGING_DEPLOYMENT_BLUEPRINT.md)、[`backend/package.json`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/package.json)、[`frontend/package.json`](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/package.json) | 採獨立 Dashboard 服務隔離部署：後端 `code-to-know-staging-api`（Web Service, Free, `develop`, Root `backend`）＋前端 `code-to-know-staging-web`（Static Site, Free, `develop`, Root `frontend`），完全獨立於正式站 `code-to-know-web`（`main`）。 | **PASS** |
| **2. Render Build `prisma generate` 實機模擬** | [`backend/prisma.config.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/prisma.config.ts) 於 `NODE_ENV=production` 且無 `DIRECT_URL`/`MIGRATION_DATABASE_URL` 下實跑 `npx prisma generate` | `PRISMA_GEN_EXIT=0`（311ms 生成 Prisma Client v7.10.1）；因 `datasource.url` 為 lazy getter，Render Build 不需也不應設定 `DIRECT_URL` 或 `MIGRATION_DATABASE_URL`。 | **PASS** |
| **3. 後端 `DATABASE_URL`、Session Pooler 與嚴格 TLS** | [`backend/src/config/database.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/config/database.ts)、[`supabase-ca.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/config/supabase-ca.ts)、[`db-validation.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/config/db-validation.ts) | `createDatabasePool()` 強制先執行 `validateCloudRuntimeDatabaseUrl()`（確認 `app_runtime.jgtmtlrckujfkcyoheqy`、Pooler `aws-1-ap-northeast-1.pooler.supabase.com:5432`、`postgres`、`sslmode=verify-full`），再以 `stripSslQueryParamsForPg()` 移除 query param 避免 `pg` 覆寫 `ssl.ca`，全程保持 `rejectUnauthorized: true` + `prod-supabase-ca.crt`（`CN=Supabase Root 2021 CA`）+ RFC 6125 主機名校驗。 | **PASS** |
| **4. Production 隔離紅線（AUTH-03）** | [`env.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/config/env.ts)、[`db-validation.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/config/db-validation.ts) | `STAGING_SUPABASE_PROJECT_REF` 與 `DATABASE_URL` 若指向 Production Ref `ypibmyfxfhsyfdwxprpi` 將於啟動時立即 Fail-Fast 中止；`postgres` 與 `migration_admin` 亦嚴禁於 Runtime 連線使用。 | **PASS** |
| **5. 前端 Staging API Base URL 與反 Demo 漏網防護** | [`frontend/src/services/api.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/services/api.ts)、[`AuthContext.tsx`](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/context/AuthContext.tsx)、[`AuthModal.tsx`](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/AuthModal.tsx) | 設定 `VITE_DEMO_MODE=false` 與 `VITE_API_URL=https://code-to-know-staging-api.onrender.com/api` 後，`resolveApiConfiguration()` 進入正式 API 模式、`loginAsDemo()` 物理停用、所有變更請求自動攜帶 `credentials: 'include'` 與 `x-csrf-token`。 | **PASS** |
| **6. Git 機密與憑證衛生檢查** | `.gitignore`、`git ls-files` | 零 `.env`／`.env.local`／`.env.staging`／`.pem`／`.p12`／密碼檔納入版控；僅包含 `.env.example` 與公開 Root CA 信託錨點 `backend/certs/prod-supabase-ca.crt`（非私鑰）。 | **PASS** |
| **7. 雲端 Render Staging 服務建置** | Render Dashboard（`code-to-know-staging-api`、`code-to-know-staging-web`） | 須由使用者於 Render Dashboard 建立兩項 Free Tier 服務並填入下方環境變數。 | **NEEDS USER ACTION** |

---

## 二、Render Staging 環境變數清單（零機密值）

### 2.1 後端 Web Service：`code-to-know-staging-api`（Render Free, \$0/月）

- **Repository：** `Leonjay990414/CODE-TO-KNOW`｜**Branch：** `develop`｜**Root Directory：** `backend`
- **Region：** `Singapore`（最接近 Supabase Staging `ap-northeast-1` 東京區）
- **Build Command：** `npm ci --include=dev && npx prisma generate && npm run build`
- **Start Command：** `npm run start`
- **Health Check Path：** `/api/health`

| 環境變數名稱 | 設定值 / 格式（嚴禁於 Git 寫入真實密碼） | 必要性與用途說明 |
| :--- | :--- | :--- |
| `NODE_ENV` | `production` | 啟用生產級安全檢查、`trust proxy`、嚴格 TLS 與 HTTPS Cookie。 |
| `STAGING_SUPABASE_PROJECT_REF` | `jgtmtlrckujfkcyoheqy` | 鎖定 Staging 白名單並啟用 AUTH-03 Production 永久阻斷。 |
| `STAGING_SUPABASE_POOLER_HOST` | `aws-1-ap-northeast-1.pooler.supabase.com` | 鎖定 Staging IPv4 Session Pooler 主機（Port 5432）。 |
| `DATABASE_URL` | `postgresql://app_runtime.jgtmtlrckujfkcyoheqy:<URL_ENCODED_APP_RUNTIME_PASSWORD>@aws-1-ap-northeast-1.pooler.supabase.com:5432/postgres?sslmode=verify-full` | 僅使用最小權限 `app_runtime` 角色（`NOBYPASSRLS`）；密碼須於 Render Dashboard Secret 欄位設定，切勿貼入對話或 Git。 |
| `SESSION_SECRET` | `<本機以 node -e "console.log(require('crypto').randomBytes(48).toString('hex'))" 產生之 96 字元亂數>` | 用於 Cookie 簽章與安全加密（`env.ts` 強制 ≥32 字元且禁用開發預設值）。 |
| `COOKIE_SAME_SITE` | `none` | 必設：`*.onrender.com` 屬於 Public Suffix List，前後端分屬跨站，需搭配 `Secure=true` 傳送 `HttpOnly` Session Cookie 與 CSRF Cookie。 |
| `CORS_ORIGIN` | `https://code-to-know-staging-web.onrender.com` | 僅填 Origin（**不可有尾端斜線 `/` 或路徑**）；若 Render 分配了隨機後綴網址，須同步更新為實際 Staging Web Origin。 |
| `FRONTEND_URL` | `https://code-to-know-staging-web.onrender.com` | 與 `CORS_ORIGIN` 一致，供認證流程連結參考。 |
| `BCRYPT_ROUNDS` | `12` *(選配，預設 12)* | 密碼雜湊強度。 |
| `EMAIL_FROM` | `noreply@codetoknow.edu` *(選配)* | 寄件者識別。 |

> [!CAUTION]
> **明確禁止於 Render `code-to-know-staging-api` 設定之變數：**
> - ❌ **不得設定 `DIRECT_URL` 或 `MIGRATION_DATABASE_URL`**：Web Service 僅供 Runtime 執行，嚴禁持有 `postgres` 或 `migration_admin` 憑證。
> - ❌ **不得設定 `COOKIE_DOMAIN`**：`onrender.com` 為 PSL 公開後綴，設定 Domain 會導致瀏覽器拒絕儲存 Cookie。
> - ❌ **不得設定 `NODE_TLS_REJECT_UNAUTHORIZED=0`**：嚴禁關閉 TLS 驗證。
> - ❌ **不得指向 `ypibmyfxfhsyfdwxprpi` 或 `https://code-to-know-web.onrender.com`**。

### 2.2 前端 Static Site：`code-to-know-staging-web`（Render Free, \$0/月）

- **Repository：** `Leonjay990414/CODE-TO-KNOW`｜**Branch：** `develop`｜**Root Directory：** `frontend`
- **Build Command：** `npm ci && npm run build`｜**Publish Directory：** `dist`
- **Redirects / Rewrites：** Source `/*` → Destination `/index.html`（Action: `Rewrite`）

| 環境變數名稱 | 設定值 | 說明 |
| :--- | :--- | :--- |
| `VITE_API_URL` | `https://code-to-know-staging-api.onrender.com/api` | 指向 Staging API（若 Render 產生後綴網址則同步調整並加 `/api`）。 |
| `VITE_DEMO_MODE` | `false` | 強制停用 Demo 模擬登入與假資料，所有操作皆連線真實 Staging API。 |

> [!IMPORTANT]
> 前端環境變數會被 Vite 內嵌至靜態 JS bundle，**嚴禁在前端設定任何資料庫密碼、`SESSION_SECRET` 或後端金鑰**。

---

## 三、前後端與資料庫連線架構確認

```mermaid
flowchart LR
  User["Browser (360px - 1920px)"] -->|HTTPS| Web["Render Static Site\ncode-to-know-staging-web\n(branch: develop, VITE_DEMO_MODE=false)"]
  User -->|"HTTPS fetch (credentials: include + x-csrf-token)\nCookie: code_to_know_session (HttpOnly, Secure, SameSite=None)"| Api["Render Web Service\ncode-to-know-staging-api\n(branch: develop, trust proxy=1)"]
  Api -->|"TLS verify-full (rejectUnauthorized=true)\nCA: prod-supabase-ca.crt + RFC 6125\nRole: app_runtime.jgtmtlrckujfkcyoheqy (NOBYPASSRLS)"| Pooler["Supabase Session Pooler\naws-1-ap-northeast-1.pooler.supabase.com:5432"]
  Pooler --> Db[("Supabase Staging PostgreSQL\ncode-to-know-staging\n36 Business Tables + RLS + AuditLog Append-Only")]

  ProdWeb["Production Static Site\ncode-to-know-web (main)\nISOLATED - UNTOUCHED"]
  ProdDb[("Supabase Production\nypibmyfxfhsyfdwxprpi\nAUTH-03 PERMANENTLY BLOCKED")]
```

- **連線關鍵確認：**
  1. **Cross-Site Cookie：** `code-to-know-staging-web.onrender.com` → `code-to-know-staging-api.onrender.com` 採 `SameSite=None; Secure; HttpOnly; Path=/`（不設 `Domain`），搭配精確單一來源 `CORS_ORIGIN` 與 `credentials: true`。
  2. **雙層 CSRF 防護：** 前端於寫入請求前呼叫 `GET /api/auth/csrf-token`，將 Token 透過 `x-csrf-token` 標頭回傳，由後端 Double-Submit Cookie 中介層檢核。
  3. **免費方案冷啟動注意事項：** Render Web Service Free 閒置 15 分鐘自動休眠，首次喚醒約需 30–60 秒；Supabase Free 連續 7 天零流量會自動 Pause（可於 Dashboard 一鍵喚醒不遺失資料）。

---

## 四、Seed 與題庫匯入計畫（PLAN ONLY — 本階段尚未執行）

> [!WARNING]
> 依安全限制，本階段僅提交匯入計畫與前置檢核，**未執行任何 Seed、題庫匯入或帳號建立**，待使用者明確核准後方執行。

### 4.1 執行身分與隔離規則
- **執行目標：** 僅限 `STAGING_SUPABASE_PROJECT_REF=jgtmtlrckujfkcyoheqy` + `STAGING_SUPABASE_POOLER_HOST=aws-1-ap-northeast-1.pooler.supabase.com`。
- **執行角色：** 全程使用最小權限 **`app_runtime.jgtmtlrckujfkcyoheqy`**（`validateSeedDatabaseUrl()` 強制禁止 `postgres` 超級使用者執行 Staging Seed）。
- **TLS 模式：** 嚴格 `rejectUnauthorized: true` + `prod-supabase-ca.crt` + `stripSslQueryParamsForPg()`。
- **資料來源：** 僅使用專案版控內經核實之官方題庫 JSON（`frontend/src/data/officialTheoryQuestionBank.json`，V115100817）與五大官方術科題組腳本，**絕不從 Production 複製任何資料或真實使用者**。

### 4.2 核准後之執行順序與預期筆數（全數冪等可重跑）

| 順序 | 腳本 / 指令（工作目錄 `backend/`） | 寫入目標與冪等策略 | 預期結果筆數 |
| :---: | :--- | :--- | :--- |
| **1** | `npx tsx prisma/seed.ts` | `Role`（`upsert` by `name`） | `Role` = 3 筆（`STUDENT`, `TEACHER`, `ADMIN`） |
| **2** | `npm run seed:theory:staging` | `Certification`, `Subject`, `Question`, `QuestionOption`（先以 `--dry-run` 驗證，再執行 `--execute --use-database-url`） | `Certification` = 1、`Subject` = 4、`Question` = **605**、`QuestionOption` = **2,420** |
| **3** | `npm run seed:practical:staging` | `PracticalTask`, `PracticalStep`（`--execute --use-database-url`） | `PracticalTask` = **5**（104301–104305）、`PracticalStep` = **71** |
| **4** | `npx tsx scripts/create-admin.ts` | 僅建立 1 組 **Staging 專用測試管理員**（透過環境變數 `ADMIN_EMAIL` / `ADMIN_PASSWORD` 安全傳入，絕不使用正式密碼或寫入程式碼） | `User` ≥ 1（具 `ADMIN` 角色） |
| **5** | `npm run verify:staging:db`（完整模式，不帶 `--schema-only`） | 驗證 `DB-01～DB-08` 含全部 Seed 精確筆數 | **8/8 PASS**（含 `DB-08` 605/2420/5/71 全數命中） |

### 4.3 風險防護與備註
- 執行前可確認 Staging 仍為空表快照（0 正式資料）。
- `create-admin.ts` 互動提示目前 `hide = false`，核准執行時建議透過 `bootstrap-supabase-staging.ps1` 或 PowerShell `Read-Host -AsSecureString` 寫入暫時性記憶體環境變數 `$env:ADMIN_PASSWORD` 後立即清除，避免螢幕明文顯示。

---

## 五、Staging 部署前檢查清單（Pre-Deploy Checklist）

- [x] Supabase Staging (`jgtmtlrckujfkcyoheqy`) `DB-01～DB-08` 8/8 PASS
- [x] Prisma Migration 3/3 套用完成且 Schema up to date
- [x] `npx prisma generate` 於 `NODE_ENV=production`（無 `DIRECT_URL`）實機通過
- [x] 後端離線測試 39 套件 / 514 項測試 PASS、後端 `tsc` PASS、前端 `tsc && vite build` PASS
- [x] Git 倉庫無任何 `.env`、密碼、連線字串或私鑰
- [x] Production `main`（`857ebc87`）、`code-to-know-web`、`ypibmyfxfhsyfdwxprpi` 全程未異動
- [ ] **（NEEDS USER ACTION）** 核准並執行第 4 節 Staging Seed 與題庫匯入計畫（`DB-08` 605 題 / 2,420 選項 / 5 術科 / 71 步驟 / 1 測試管理員）
- [ ] **（NEEDS USER ACTION）** 於 Render Dashboard 建立 `code-to-know-staging-api`（`develop`）並確認 `/api/health` 回傳 HTTP 200 `{ "status": "healthy", "database": { "status": "connected" } }`
- [ ] **（NEEDS USER ACTION）** 於 Render Dashboard 建立 `code-to-know-staging-web`（`develop`）並確認 SPA Rewrite 與環境變數正確

---

## 六、Staging 上線後整合測試計畫（Integration Test Plan）

服務皆達 Live 後，依以下兩層順序執行完整驗收（專用測試帳號 `@ctk-staging-e2e.invalid`，驗收後清理）：

### Layer 1｜自動化 API 10 步合約與安全驗收
執行指令：
```powershell
cd c:\Users\user\Documents\CODE-TO-KNOW\backend
npm run verify:staging -- --api-url https://code-to-know-staging-api.onrender.com --origin https://code-to-know-staging-web.onrender.com
```
涵蓋檢核：
1. `GET /api/health`（HTTP 200 + DB `connected` + 延遲回報）
2. `OPTIONS /api/auth/register`（CORS 精確允許 Staging Web Origin，拒絕非法 Origin）
3. `GET /api/auth/csrf-token`（CSRF Cookie 與 Token 簽發）
4. `POST /api/auth/register` 無 CSRF 標頭（強制阻斷 HTTP 403）
5. `POST /api/auth/register` 學習者真實註冊（HTTP 201、原子建立 Session、`HttpOnly; Secure; SameSite=None`、無 `passwordHash`/`sessionToken` 洩漏）
6. `GET /api/auth/me` 與登出後舊 Session 撤銷（`401`）
7. `POST /api/auth/login` 重新登入與滑動 Session 檢核
8. `PATCH /api/auth/profile` 個人資料更新與 `POST /api/auth/change-password` 密碼變更
9. `TEACHER` 申請 (`POST /api/teachers/applications`) → `ADMIN` 核准 → 角色晉升為 `TEACHER`
10. 未授權越權阻擋（`STUDENT` 存取 `/api/admin/*` 與 `/api/announcements` POST 皆回傳 `403`）

### Layer 2｜瀏覽器實機 E2E、功能與 RWD 驗收（Chrome，非 Demo 模式）
1. **首頁與公告橫幅：** 確認 `VITE_DEMO_MODE=false`（無一鍵示範登入按鈕），Admin 建立公告後首頁／學員／教師端即時顯示。
2. **學習者完整流程：** 註冊 → 605 題學科篩選與作答 → 80 題模擬考交卷與分數 → 錯題本與學習進度 → 5 術科沙盒儲存進度 → 個人資料與密碼變更 → 登出重登。
3. **教師完整流程：** 提交申請 → Admin 核准 → 建立班級與取得加入代碼 → 學員加入 → 派發作業與檢視繳交狀態。
4. **管理員完整流程：** 帳號治理、教師審核、學科題庫 CRUD（建立／編輯／軟封存）、官方 5 大術科狀態管理、平台公告 CRUD、稽核日誌檢視（驗證 AuditLog 不可竄改）。
5. **AI Coach 誠實標示檢查：** 確認明確標示「AI 鷹架教學展示版／本機離線教學規則」，未宣稱連接外部 LLM。
6. **跨裝置 RWD 檢查：** `360px`、`375px`、`390px`、`768px`、`1280px`、`1920px` 全數 0px 水平溢出、零 Console Error、零失敗網路請求。
7. **Production 零影響覆檢：** 再次探測 `https://code-to-know-web.onrender.com` 回應 HTTP 200 且 `main` SHA 未變。
