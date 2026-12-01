# CODE TO KNOW｜Render 獨立 Staging 部署規格與正式環境隔離操作手冊
## RENDER STAGING DEPLOYMENT BLUEPRINT & PRODUCTION ISOLATION RUNBOOK

**任務代號：** `CTK-CORE-01-STAGING-PRODUCTION-ISOLATION-FIX`
**WAVE：** `FULL WEBSITE COMPLETION`
**BATCH：** `RENDER API DEPLOYMENT PREPARATION`
**審查更新日期：** 2026-12-01
**工作分支：** `develop`
**核心隔離原則：**
1. **正式靜態網站 `code-to-know-web` 維持 `main` 分支完全不動**，不得修改其分支、環境變數或觸發任何 Staging 部署覆寫。
2. **建立完全獨立的三層式 Staging 環境**：`code-to-know-staging-web`（`develop`）＋ `code-to-know-staging-api`（`develop`）＋ `code-to-know-staging-db`（Render Free PostgreSQL）。
3. **嚴格禁止連線、修改或遷移 Supabase Production（AUTH-03 紅線）**，且 Free PostgreSQL 僅供短期功能測試，**嚴禁存放任何正式或重要個人資料**。

---

## 一、進度基準鎖定宣告（VERBATIM BASELINE LOCKS）

- **原 20 Phase 基準：** `49.166860% LOCKED`
- **P10 基準：** `8.00% LOCKED`
- **CTK-CORE-01 整體進度：** `UNCALCULATED`（不得自行推算）
- **Master Wave：** `UNKNOWN`（不得自行編造）
- **Preview Deployment Batch：** `UNKNOWN`（不得自行編造）
- **最終交付期限：** `2026-12-13 23:59:59`

---

## 二、正式環境（Production）與獨立測試環境（Staging）嚴格隔離拓撲

| 構面 | 正式環境（Production — 保留不動） | 獨立測試環境（Staging — 本次建置） |
| :--- | :--- | :--- |
| **前端 Static Site** | `code-to-know-web`<br/>`https://code-to-know-web.onrender.com` | **`code-to-know-staging-web`**<br/>`https://code-to-know-staging-web.onrender.com` |
| **Git 部署分支** | **`main`（嚴禁變更）** | **`develop`** |
| **後端 Web Service** | *(不屬本次異動)* | **`code-to-know-staging-api`**<br/>`https://code-to-know-staging-api.onrender.com` |
| **資料庫** | Supabase Production (`ypibmyfxfhsyfdwxprpi`)<br/>**（嚴禁連線與異動，AUTH-03）** | **`code-to-know-staging-db`**<br/>Render PostgreSQL Free（`code_to_know_staging`） |
| **資料性質限制** | 正式資料（本任務零接觸） | **僅限短期測試假資料與題庫；嚴禁存放正式或重要個人資料** |
| **CORS / FRONTEND_URL** | 與 Staging 零交集 | 全數指向 `https://code-to-know-staging-web.onrender.com` |
| **前端 `VITE_API_URL`** | 不異動 | `https://code-to-know-staging-api.onrender.com/api` |

```mermaid
flowchart TD
    subgraph ProdZone ["正式網站區（嚴禁修改，維持現狀）"]
        ProdWeb["code-to-know-web<br>Branch: main<br>https://code-to-know-web.onrender.com"]
        ProdDB[("Supabase Production<br>ypibmyfxfhsyfdwxprpi<br>AUTH-03 禁止連線")]
    end

    subgraph StagingZone ["獨立 Staging 測試區（全套 Free \$0/月，Branch: develop）"]
        StageWeb["code-to-know-staging-web<br>Static Site / Branch: develop<br>VITE_API_URL -> staging-api"]
        StageAPI["code-to-know-staging-api<br>Web Service / Branch: develop<br>CORS & FRONTEND_URL -> staging-web<br>SameSite=None; Secure; trust proxy=1"]
        StageDB[("code-to-know-staging-db<br>Render PostgreSQL Free<br>30 天短期測試庫（無真實個資）")]
    end

    Tester["測試者瀏覽器 (Chrome / Edge)"] -->|HTTPS| StageWeb
    Tester -->|HTTPS + Cookie/CSRF| StageAPI
    StageAPI -->|TLS rejectUnauthorized=true| StageDB
    StageWeb -.->|建置期綁定 VITE_API_URL| StageAPI

    classDef prod fill:#F8E8E8,stroke:#B85C5C,stroke-width:2px;
    classDef stage fill:#EBF2EE,stroke:#5A7D6C,stroke-width:2px;
    class ProdWeb,ProdDB prod;
    class StageWeb,StageAPI,StageDB stage;
```

---

## 三、Render 服務方案、費用與免費額度限制確認（部署前必讀）

在 Render Hobby Workspace（\$0 / 月）下，三項獨立 Staging 服務皆選用 **Free Tier（\$0 / 月）**，**不得擅自建立付費資源**：

| Staging 服務名稱 | 方案 | 月費 | 核心規格 | 關鍵限制與安全注意事項 |
| :--- | :---: | :---: | :--- | :--- |
| **`code-to-know-staging-db`**（PostgreSQL） | **Free** | **\$0** | 256 MB RAM / 1 GB SSD / 100 連線 | 1. **建立後 30 天自動過期**（含 14 天寬限期，過後自動刪除）。<br/>2. 每個 Workspace 限建 **1 座**免費 PostgreSQL。<br/>3. **僅供短期測試使用，嚴禁存放正式資料或任何真實重要個人資料**。 |
| **`code-to-know-staging-api`**（Web Service） | **Free** | **\$0** | 512 MB RAM / 共享 CPU / 750 小時/月 | 1. **閒置 15 分鐘自動休眠**，冷啟動約需 **30～60 秒**。<br/>2. **Free 方案不提供 Render Shell 與 Pre-Deploy Command**，資料庫初始化與 Seed 須由**本機終端機**透過 External Database URL 執行。 |
| **`code-to-know-staging-web`**（Static Site） | **Free** | **\$0** | 全球 CDN 靜態託管 | 獨立於正式站 `code-to-know-web`；無休眠限制。 |

---

## 四、已於 `develop` 完成驗證的部署前程式碼與安全防護清單

1. **反向代理與限流防護（[`backend/src/app.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/app.ts#L24-L28)）：** `NODE_ENV === 'production'` 時自動啟用 `app.set('trust proxy', 1)`，確保 `express-rate-limit` v7 正確解析 Render 訪客真實 IP，避免全站觸發限流鎖死。
2. **Staging 資料庫與 TLS 雙重防護（[`db-validation.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/config/db-validation.ts)、[`database.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/config/database.ts)）：**
   - 允許 Render Staging 主機（`*.render.com` / `dpg-*`），維持 `rejectUnauthorized: true` 嚴格 TLS 驗證（嚴禁 `rejectUnauthorized: false`）。
   - `validateSeedDatabaseUrl()` **硬性阻斷所有 `*.supabase.co` / `*.supabase.com` 網域（AUTH-03）**，確保題庫與術科 Seed 絕不會誤寫入 Supabase Production。
   - 為配合 Render External TLS 憑證並全程維持 `rejectUnauthorized: true`，Staging `DATABASE_URL` 請統一使用 Render **External Database URL**（結尾加 `?sslmode=require`）。
3. **跨站 Cookie / CSRF / CORS 機制（[`env.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/config/env.ts)、[`csrf.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/middleware/csrf.ts)、[`auth.controller.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/modules/auth/auth.controller.ts)）：**
   - Session Cookie 實際名稱為 `code_to_know_session`（`HttpOnly=true`、`Secure=true`、`SameSite=None`）。
   - `COOKIE_DOMAIN` 必須**留空不設**（因 `onrender.com` 位於 Mozilla PSL，設定 `.onrender.com` 會遭瀏覽器拒絕）。
   - `CORS_ORIGIN` 與 `FRONTEND_URL` 精準鎖定為 `https://code-to-know-staging-web.onrender.com`（不可帶結尾斜線）。
4. **自動化驗收防護（[`verify-staging-deployment.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/scripts/verify-staging-deployment.ts)）：** 預設指向 Staging 網址，並內建 `[ISOLATION GUARD]` 禁止誤以正式站 Origin `https://code-to-know-web.onrender.com` 執行 Staging 寫入測試。

---

## 五、Render Dashboard 逐步建立操作手冊（不更動任何正式站設定）

> [!CAUTION]
> **操作前確認：** 請絕對不要修改既有正式 Static Site `code-to-know-web`（保留 `main` 分支與原設定）。以下四個步驟僅建立全新獨立的 Staging 服務。

### 步驟 A｜建立獨立 Staging PostgreSQL（`code-to-know-staging-db`）

1. 登入 Render Dashboard -> 點擊右上角 **New +** -> 選擇 **PostgreSQL**。
2. 填寫設定：
   - **Name：** `code-to-know-staging-db`
   - **Database：** `code_to_know_staging`
   - **User：** *(維持 Render 自動產生即可)*
   - **Region：** 建議 **Singapore**（與 Staging API 同區）
   - **PostgreSQL Version：** `16` 或 `17`
   - **Instance Type：** **Free (\$0 / month)**（請確認費用欄位為 \$0）
3. 點擊 **Create Database**，等待狀態轉為 **Available**。
4. 進入 **Connections** 區塊 -> 複製 **External Database URL**（格式：`postgresql://<user>:<pass>@dpg-xxxx-a.<region>-postgres.render.com/code_to_know_staging`），於結尾加上 `?sslmode=require` 暫存於本機安全備忘（**嚴禁寫入 Git 或文件**）。

---

### 步驟 B｜從本機初始化 Staging 資料庫與題庫 Seed（工作目錄：`backend/`）

> [!NOTE]
> 因 Render Free Web Service 不含 Web Shell，請於本機 PowerShell 執行。以下連線僅設定於當前終端機工作階段記憶體，不寫入任何檔案；若誤貼 Supabase 連線字串，程式將觸發 AUTH-03 安全攔截並立即中止。

```powershell
cd c:\Users\user\Documents\CODE-TO-KNOW\backend

# 1. 僅於目前 PowerShell 工作階段注入 Staging 連線字串（不寫入檔案、不提交 Git）
$env:NODE_ENV = "production"
$env:DATABASE_URL = "postgresql://<USER>:<PASS>@dpg-xxxx-a.<region>-postgres.render.com:5432/code_to_know_staging?sslmode=require"

# 2. 同步 37 張 Prisma 資料表結構
npx prisma db push

# 3. 播種三大系統角色 (STUDENT, TEACHER, ADMIN) — 冪等
npx tsx prisma/seed.ts

# 4. 播種 17300 官方學科 605 題與 2,420 選項 — 冪等
npm run seed:theory:staging

# 5. 播種 17300 官方五大術科題組與 71 檢核步驟 — 冪等
npm run seed:practical:staging

# 6. 建立 Staging 測試管理員帳號（僅供測試用假帳密，嚴禁使用真實個資或正式密碼）
npx tsx scripts/create-admin.ts
```

---

### 步驟 C｜建立獨立 Staging 後端 Web Service（`code-to-know-staging-api`）

1. 回到 Render Dashboard -> **New +** -> **Web Service** -> 選擇倉庫 `Leonjay990414/CODE-TO-KNOW`。
2. 填寫基本設定：
   - **Name：** `code-to-know-staging-api`
   - **Region：** **Singapore**（與步驟 A 相同）
   - **Branch：** `develop`
   - **Root Directory：** `backend` *(Build/Start Command 切勿再寫 `cd backend`)*
   - **Runtime：** `Node`
   - **Build Command：**
     ```bash
     npm ci --include=dev && npx prisma generate && npm run build
     ```
   - **Start Command：**
     ```bash
     npm run start
     ```
   - **Instance Type：** **Free (\$0 / month)**
3. 展開 **Advanced**：
   - **Health Check Path：** `/api/health`
   - **Auto-Deploy：** 建議設為 `No`（確認測試穩定後再決定）
4. 設定 **Environment Variables**（每項皆對應實際程式碼，**切勿新增 `JWT_SECRET`、`COOKIE_SECRET` 或 `COOKIE_DOMAIN`**）：

| 環境變數名稱 | 必要性 | Staging 設定值（無 Secret 輸出） | 程式碼依據 |
| :--- | :---: | :--- | :--- |
| `NODE_ENV` | **必填** | `production` | [`env.ts#L7,L43`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/config/env.ts#L7), [`app.ts#L25`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/app.ts#L25) |
| `DATABASE_URL` | **必填** | 步驟 A 的 Render **External Database URL**（結尾加 `?sslmode=require`） | [`env.ts#L11,L71`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/config/env.ts#L11), [`database.ts#L77`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/config/database.ts#L77) |
| `SESSION_SECRET` | **必填** | 以 `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` 產生之 >= 32 字元隨機字串（禁用 `dev-insecure`） | [`env.ts#L15,L62`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/config/env.ts#L15), [`app.ts#L53`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/app.ts#L53) |
| `COOKIE_SAME_SITE` | **必填** | `none` | [`env.ts#L27`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/config/env.ts#L27), [`auth.controller.ts#L45`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/modules/auth/auth.controller.ts#L45), [`csrf.ts#L14`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/middleware/csrf.ts#L14) |
| `COOKIE_DOMAIN` | **留空（勿新增）** | *(不設定，保持 undefined)* | [`env.ts#L25`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/config/env.ts#L25), [`auth.controller.ts#L48`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/modules/auth/auth.controller.ts#L48) |
| `CORS_ORIGIN` | **必填** | `https://code-to-know-staging-web.onrender.com` *(指向獨立 Staging 前端，不可帶結尾斜線)* | [`env.ts#L21,L90`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/config/env.ts#L21), [`app.ts#L43`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/app.ts#L43) |
| `FRONTEND_URL` | **必填** | `https://code-to-know-staging-web.onrender.com` *(指向獨立 Staging 前端)* | [`env.ts#L23,L82`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/config/env.ts#L23) |
| `BCRYPT_ROUNDS` | 選填 | `12`（預設值） | [`env.ts#L19`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/config/env.ts#L19) |
| `EMAIL_FROM` | 選填 | `noreply@codetoknow.edu`（預設值） | [`env.ts#L29`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/config/env.ts#L29) |
| `PORT` | Render 注入 | *(無須手動設定，Render 自動提供)* | [`env.ts#L9`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/config/env.ts#L9), [`server.ts#L6`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/server.ts#L6) |

5. 點擊 **Create Web Service**，待狀態為 **Live** 後，訪問 `https://code-to-know-staging-api.onrender.com/api/health` 確認回傳 HTTP 200 及 `"status":"healthy"`、`"database":{"status":"connected"}`。

---

### 步驟 D｜建立獨立 Staging 前端 Static Site（`code-to-know-staging-web`）

> [!IMPORTANT]
> **切勿修改既有的 `code-to-know-web`（正式站維持 `main`）！** 請點選 **New + -> Static Site** 建立全新的 `code-to-know-staging-web`。

1. 回到 Render Dashboard -> **New +** -> **Static Site** -> 選擇倉庫 `Leonjay990414/CODE-TO-KNOW`。
2. 填寫設定：
   - **Name：** `code-to-know-staging-web`
   - **Branch：** `develop`
   - **Root Directory：** `frontend`
   - **Build Command：**
     ```bash
     npm ci && npm run build
     ```
   - **Publish Directory：** `dist`
3. 設定 **Environment Variables**（依據 [`frontend/src/services/api.ts#L13-L25`](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/services/api.ts#L13-L25)）：
   - `VITE_API_URL` = `https://code-to-know-staging-api.onrender.com/api` *(結尾不可加斜線，須包含 `/api`；若 Render 自動幫服務名稱加隨機後綴，請改填實際 Staging API 網址 + `/api`)*
   - `VITE_DEMO_MODE` = `false`
4. 點擊 **Create Static Site**。
5. 建立完成後進入 **Redirects/Rewrites** 新增 SPA 規則：
   - **Source：** `/*`
   - **Destination：** `/index.html`
   - **Action：** `Rewrite`
6. *(若 Render 為 `code-to-know-staging-web` 產生了帶隨機後綴的實際網址，請記得同步更新步驟 C 的 `CORS_ORIGIN` 與 `FRONTEND_URL` 為該實際網址並重新部署 API。)*

---

## 六、Staging 部署後自動化與瀏覽器真機驗收程序

### 1. 自動化 API 全鏈路驗收（步驟 1～10）

```powershell
cd c:\Users\user\Documents\CODE-TO-KNOW\backend

# 基礎 9 項驗收（Health, CORS, CSRF Cookie/攔截, 學習者註冊/登入/Session/登出, 教育者申請）
npm run verify:staging -- --api-url https://code-to-know-staging-api.onrender.com --origin https://code-to-know-staging-web.onrender.com

# 若同時帶入步驟 B 建立的 Staging 測試管理員帳密，將完成第 10 項「管理員核准教師與角色開通」驗收
$env:VERIFY_ADMIN_EMAIL = "<staging-test-admin-email>"
$env:VERIFY_ADMIN_PASSWORD = "<staging-test-admin-password>"
npm run verify:staging -- --api-url https://code-to-know-staging-api.onrender.com --origin https://code-to-know-staging-web.onrender.com
```

### 2. 瀏覽器真機驗收（Chrome / Edge 一般視窗）

> [!WARNING]
> 因 `code-to-know-staging-web.onrender.com` 與 `code-to-know-staging-api.onrender.com` 屬不同 PSL 子網域，請使用 **Chrome / Edge 一般視窗**（勿用阻擋第三方 Cookie 之無痕視窗或 Safari ITP），並僅輸入**測試用假信箱與假資料**。

1. 開啟 `https://code-to-know-staging-web.onrender.com`（若 Staging API 休眠中，首次請求請等待 30～60 秒冷啟動）。
2. 測試學習者註冊 -> 自動登入 -> DevTools **Application -> Cookies -> `https://code-to-know-staging-api.onrender.com`** 確認存在 `code_to_know_session`（`HttpOnly=✓`, `Secure=✓`, `SameSite=None`）與 `XSRF-TOKEN`。
3. 按下 **F5 重新整理** -> 驗證 Session 持續有效。
4. 測試登出與重新登入 -> 驗證通過。
5. 測試教育者註冊 -> 送出教師資格申請（`PENDING`）-> 以 Staging 管理員核准 -> 教育者重新整理確認解鎖教師中心。
6. 最後檢查正式站 `https://code-to-know-web.onrender.com`：確認完全未受 Staging 影響。
