# CODE TO KNOW｜Render Staging 部署實作規格與雲端註冊恢復操作手冊
## RENDER STAGING IMPLEMENTATION & REGISTRATION RECOVERY RUNBOOK

**任務代號：** `CTK-CORE-01-RENDER-STAGING-IMPLEMENTATION-AND-REGISTRATION-RECOVERY`
**WAVE：** `FULL WEBSITE COMPLETION`
**BATCH：** `RENDER API DEPLOYMENT PREPARATION`
**審查更新日期：** 2026-12-01
**工作分支：** `develop`
**治理規範：** 嚴格遵循 `AGENTS.md`，本文件所有環境變數、指令路徑與安全設定均與實際程式碼 100% 一致；嚴禁連線或修改 Supabase Production（AUTH-03），嚴禁未經費用確認擅自啟用付費雲端資源。

---

## 一、進度基準鎖定宣告（VERBATIM BASELINE LOCKS）

- **原 20 Phase 基準：** `49.166860% LOCKED`
- **P10 基準：** `8.00% LOCKED`
- **CTK-CORE-01 整體進度：** `UNCALCULATED`（不得自行推算）
- **Master Wave：** `UNKNOWN`（不得自行編造）
- **Preview Deployment Batch：** `UNKNOWN`（不得自行編造）
- **最終交付期限：** `2026-12-13 23:59:59`

---

## 二、Render 服務方案、費用與免費額度限制確認（部署前必讀）

在 Render Hobby Workspace（\$0 / 月）下，三項服務皆可先以 **Free Tier（\$0 / 月）** 建置，**不需先啟用付費方案**，但須清楚以下官方硬性限制：

| 服務項目 | 建議 Staging 方案 | 月費 | 核心規格 | 關鍵限制與注意事項 |
| :--- | :---: | :---: | :--- | :--- |
| **PostgreSQL (`code-to-know-staging-db`)** | **Free** | **\$0** | 256 MB RAM / 1 GB SSD / 100 連線 | 1. **建立後 30 天自動過期**（另提供 14 天升級寬限期，過後資料將被刪除）。<br/>2. 每個 Workspace 限建 **1 座**免費 PostgreSQL。<br/>3. 若需長期保留不停機，需手動升級付費方案（Basic 起約 \$6/月）。 |
| **Web Service (`code-to-know-api`)** | **Free** | **\$0** | 512 MB RAM / 共享 CPU / 750 小時/月 | 1. **閒置 15 分鐘自動休眠（Spin Down）**，喚醒冷啟動約需 **30～60 秒**。<br/>2. **Free 方案不提供 Render Shell 與 Pre-Deploy Command**，因此資料庫初始化與 Seed 須從**本機終端機**透過 Render **External Database URL** 執行。<br/>3. 若需免休眠與 Render Shell，付費 Starter 方案起價約 \$7/月。 |
| **Static Site (`code-to-know-web`)** | **Free** | **\$0** | 全球 CDN 靜態託管 | Hobby 方案含每月免費頻寬額度（超出後才計費）；無休眠限制。 |

> [!IMPORTANT]
> **費用保護原則：** 請於 Render Dashboard 建立服務時，明確選擇 **Free (\$0/month)** 實例，並確認未啟用任何付費加購項目。本機自動化工具**不會**也**無法**擅自建立付費資源。

---

## 三、本次實作前深度代碼稽核發現與已修正問題

在本次重新對照 Blueprint 與程式碼時，共查獲並於 `develop` 分支完成修復以下 **5 項**會導致雲端部署失敗或驗證異常的真實缺陷：

| 編號 | 發現問題 (Root Cause) | 影響程度 | 程式碼修正內容 | 檔案依據 |
| :---: | :--- | :---: | :--- | :--- |
| **FIX-01** | `backend/src/app.ts` 缺少 `app.set('trust proxy', 1)` | **高（會觸發全站限流鎖死）** | Render 反向代理會注入 `X-Forwarded-For`，`express-rate-limit` v7 若未設定 `trust proxy` 會報錯且將所有訪客歸為同一 IP（`authRateLimiter` 生產限 10 次/15 分鐘將導致全站鎖定）。已於 `NODE_ENV === 'production'` 自動啟用 `app.set('trust proxy', 1)`。 | [`backend/src/app.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/app.ts) |
| **FIX-02** | `seed-theory-questions.ts` 與 `seed-practical-tasks.ts` 硬編碼連向 `127.0.0.1:5433/ctk_core01_db001_scratch` 且預設為 `--dry-run` | **高（Render 題庫無法入庫）** | 新增 `validateSeedDatabaseUrl()` 安全白名單（允許 Render Staging `*.render.com`/`dpg-*` 與本機核准庫，**硬性阻斷所有 Supabase 網域以落實 AUTH-03**），兩支腳本新增 `--execute --use-database-url` 參數，並於 `backend/package.json` 新增 `seed:theory:staging` 與 `seed:practical:staging`。 | [`db-validation.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/config/db-validation.ts)<br/>[`seed-theory-questions.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/prisma/seed-theory-questions.ts)<br/>[`seed-practical-tasks.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/prisma/seed-practical-tasks.ts) |
| **FIX-03** | Render Internal vs External PostgreSQL TLS 憑證行為差異 | **高（TLS 握手失敗）** | Render 官方文件明確指出 Internal URL 使用自簽憑證（不支援嚴格 CA 驗證），而 **External URL 使用 Render 託管 TLS 憑證**。為遵守「絕不關閉 TLS（禁用 `rejectUnauthorized: false`）」紅線，Staging `DATABASE_URL` 應優先使用 **External Database URL（附帶 `?sslmode=require`）**。 | [`backend/src/config/database.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/config/database.ts) |
| **FIX-04** | Blueprint 與 `.env.example` 殘留未使用之 `COOKIE_SECRET` / `JWT_SECRET` 且 Session Cookie 名稱誤植為 `sid` | **中（設定與驗收誤導）** | 逐行稽核 `env.ts`、`app.ts` 與 `authenticate.ts`：後端實際 Session Cookie 名稱為 `code_to_know_session`，且未使用 `COOKIE_SECRET` 與 `JWT_SECRET`。已同步修正 `.env.example`、Blueprint 與自動化驗收腳本。 | [`backend/src/config/env.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/config/env.ts)<br/>[`backend/src/middleware/authenticate.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/middleware/authenticate.ts)<br/>[`backend/.env.example`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/.env.example) |
| **FIX-05** | 缺少部署後自動化驗收工具 | **中（驗收耗時易漏項）** | 新增零硬編碼機密之全鏈路驗收腳本 `backend/scripts/verify-staging-deployment.ts`（`npm run verify:staging`），可一鍵驗證 Health、CORS、Cookie 屬性、CSRF 防護、學習者註冊/登入/Session/登出、教育者申請與（選配）管理員核准。 | [`verify-staging-deployment.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/scripts/verify-staging-deployment.ts) |

---

## 四、Render Dashboard 逐步建立操作手冊（須由使用者於控制台執行）

### 步驟 A｜建立 Staging PostgreSQL（`code-to-know-staging-db`）

1. 登入 Render Dashboard -> 點擊右上角 **New +** -> 選擇 **PostgreSQL**。
2. 填寫設定：
   - **Name：** `code-to-know-staging-db`
   - **Database：** `code_to_know_staging`
   - **User：** *(維持 Render 自動產生即可，例如 `code_to_know_user`)*
   - **Region：** 選擇與 Web Service 相同的區域（建議 **Singapore**，對台灣使用者延遲最低）
   - **PostgreSQL Version：** `16` 或 `17`
   - **Instance Type：** **Free (\$0 / month)**（請確認費用欄位為 \$0）
3. 點擊 **Create Database**，等待狀態轉為 **Available**。
4. 進入該資料庫頁面 -> **Connections** 區塊 -> 複製 **External Database URL**（格式為 `postgresql://<user>:<pass>@dpg-xxxx-a.<region>-postgres.render.com/code_to_know_staging`），並於結尾加上 `?sslmode=require` 暫存於本機安全備忘（**嚴禁寫入 Git 或專案檔案**）。

---

### 步驟 B｜從本機執行 Prisma Schema 初始化、題庫播種與初始管理員建立

> [!NOTE]
> 因 Render Free Web Service 不提供 Web Shell，請於本機 PowerShell 執行以下指令（工作目錄為 `backend/`）。以下指令皆僅操作您於步驟 A 建立之 Staging 資料庫，程式碼內建 **AUTH-03 硬性防護**，若偵測到任何 Supabase 網域會立即拒絕執行。

```powershell
cd c:\Users\user\Documents\CODE-TO-KNOW\backend

# 1. 僅於當前終端機工作階段設定 Staging 連線字串（不寫入檔案）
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

# 6. 建立 Staging 初始系統管理員帳號（互動式輸入 Email 與密碼，供教師審核驗收）
npx tsx scripts/create-admin.ts
```

---

### 步驟 C｜建立後端 Web Service（`code-to-know-api`）

1. 回到 Render Dashboard -> 點擊 **New +** -> 選擇 **Web Service**。
2. 連接 GitHub 倉庫 `Leonjay990414/CODE-TO-KNOW`。
3. 填寫基本設定：
   - **Name：** `code-to-know-api`
   - **Region：** 與資料庫相同（建議 **Singapore**）
   - **Branch：** `develop`
   - **Root Directory：** `backend` *(請勿在 Build/Start Command 再寫 `cd backend`)*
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
4. 展開 **Advanced**：
   - **Health Check Path：** `/api/health`
   - **Auto-Deploy：** 建議先設為 `No`（驗收穩定後再改為 `Yes`）
5. 設定 **Environment Variables**（每項均對應實際程式碼）：

| 環境變數名稱 | 必要性 | 設定值 / 規範（無 Secret 輸出） | 程式碼依據 |
| :--- | :---: | :--- | :--- |
| `NODE_ENV` | **必填** | `production` | [`env.ts#L7,L43`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/config/env.ts#L7), [`app.ts#L25`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/app.ts#L25) |
| `DATABASE_URL` | **必填** | 步驟 A 的 Render **External Database URL**（結尾加 `?sslmode=require`） | [`env.ts#L11,L71`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/config/env.ts#L11), [`database.ts#L77`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/config/database.ts#L77) |
| `SESSION_SECRET` | **必填** | 以 `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` 產生之 >= 32 字元高強度隨機字串（禁用 `dev-insecure`） | [`env.ts#L15,L62`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/config/env.ts#L15), [`app.ts#L53`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/app.ts#L53) |
| `COOKIE_SAME_SITE` | **必填** | `none`（使 `*.onrender.com` 跨站 fetch 正常攜帶 Cookie） | [`env.ts#L27`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/config/env.ts#L27), [`auth.controller.ts#L45`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/modules/auth/auth.controller.ts#L45), [`csrf.ts#L14`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/middleware/csrf.ts#L14) |
| `COOKIE_DOMAIN` | **留空（勿新增）** | *(不設定，保持 undefined，因 `onrender.com` 在 Mozilla PSL 上)* | [`env.ts#L25`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/config/env.ts#L25), [`auth.controller.ts#L48`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/modules/auth/auth.controller.ts#L48) |
| `CORS_ORIGIN` | **必填** | `https://code-to-know-web.onrender.com`（**不可有結尾斜線**） | [`env.ts#L21,L90`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/config/env.ts#L21), [`app.ts#L43`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/app.ts#L43) |
| `FRONTEND_URL` | **必填** | `https://code-to-know-web.onrender.com` | [`env.ts#L23,L82`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/config/env.ts#L23) |
| `BCRYPT_ROUNDS` | 選填 | `12`（預設 12，容許 10～14） | [`env.ts#L19`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/config/env.ts#L19) |
| `EMAIL_FROM` | 選填 | `noreply@codetoknow.edu`（預設值） | [`env.ts#L29`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/config/env.ts#L29) |
| `PORT` | Render 自動注入 | *(無須手動設定，Render 自動提供 `10000`)* | [`env.ts#L9`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/config/env.ts#L9), [`server.ts#L6`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/server.ts#L6) |

> [!CAUTION]
> **切勿新增無效環境變數：** 經全文稽核，`JWT_SECRET` 與 `COOKIE_SECRET` 均未被後端程式碼讀取，請勿加入 Render 環境變數清單。

6. 點擊 **Create Web Service**，觀察 Build & Deploy 日誌至顯示 `Live`。
7. 驗證健康端點：`https://code-to-know-api.onrender.com/api/health` 應回傳 HTTP 200 及 `{"status":"healthy","database":{"status":"connected"}}`。

---

### 步驟 D｜更新前端 Static Site（`code-to-know-web`）環境變數並重新建置

1. 進入 Render Dashboard 既有的 Static Site `code-to-know-web`。
2. 確認 **Settings**：
   - **Branch：** `develop`（Staging 驗收期間）
   - **Root Directory：** `frontend`
   - **Build Command：** `npm ci && npm run build`
   - **Publish Directory：** `dist`
   - **Redirects/Rewrites：** `Source: /*` -> `Destination: /index.html` (`Rewrite`)
3. 進入 **Environment** 頁籤，設定以下兩項建置期變數（依據 [`frontend/src/services/api.ts#L13-L25`](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/services/api.ts#L13-L25)）：
   - `VITE_API_URL` = `https://code-to-know-api.onrender.com/api` *(結尾不可加斜線，須包含 `/api`)*
   - `VITE_DEMO_MODE` = `false`
4. 點擊 **Manual Deploy** -> **Clear build cache & deploy**（因 Vite 在編譯期將 `VITE_*` 內嵌至靜態 JS，修改環境變數後必須重新建置）。

---

## 五、部署後自動化與瀏覽器真機驗收程序

### 1. 自動化 API 全鏈路驗收（步驟 1～10）

待 `code-to-know-api` 狀態為 `Live` 後，於本機執行：

```powershell
cd c:\Users\user\Documents\CODE-TO-KNOW\backend

# 基礎 9 項驗收（Health, CORS, CSRF Cookie/攔截, 學習者註冊/登入/Session/登出, 教育者申請）
npm run verify:staging -- --api-url https://code-to-know-api.onrender.com --origin https://code-to-know-web.onrender.com

# 若同時帶入步驟 B 建立的 Staging 管理員帳密，將自動完成第 10 項「管理員核准教師與角色開通」驗收
$env:VERIFY_ADMIN_EMAIL = "<your-staging-admin-email>"
$env:VERIFY_ADMIN_PASSWORD = "<your-staging-admin-password>"
npm run verify:staging -- --api-url https://code-to-know-api.onrender.com --origin https://code-to-know-web.onrender.com
```

### 2. 瀏覽器真機操作驗收（Chrome / Edge 一般視窗）

> [!WARNING]
> **瀏覽器第三方 Cookie 注意事項（僅限 `*.onrender.com` Staging）：**
> 因 `code-to-know-web.onrender.com` 與 `code-to-know-api.onrender.com` 跨 PSL 子網域，請使用 **Chrome / Edge 一般視窗**進行驗收（Chrome 無痕視窗預設阻擋第三方 Cookie，Safari ITP 亦會攔截跨站 Cookie）。待正式營運綁定同一主網域（例如 `codetoknow.edu` 與 `api.codetoknow.edu`）後即可升級為同站 `SameSite=Lax`。

1. 開啟 `https://code-to-know-web.onrender.com`（若 API 休眠中，首次請求請等待約 30～60 秒冷啟動）。
2. 點擊「註冊」-> 建立新學習者帳號 -> 驗證收到 `201 Created` 並自動登入。
3. 開啟 Chrome DevTools -> **Application -> Cookies -> `https://code-to-know-api.onrender.com`** -> 確認存在 `code_to_know_session`（`HttpOnly=✓`, `Secure=✓`, `SameSite=None`）與 `XSRF-TOKEN`。
4. 按下 **F5 重新整理頁面** -> 驗證維持登入狀態。
5. 點擊「登出」並以剛註冊帳號重新登入 -> 驗證通過。
6. 註冊新教育者帳號 -> 前往教師中心送出資格申請（`PENDING`）-> 以管理員登入並核准 -> 教育者端重新整理確認解鎖完整教師中心功能。
