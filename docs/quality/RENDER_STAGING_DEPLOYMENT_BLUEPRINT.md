# CODE TO KNOW｜Render 後端部署前置準備與測試環境建置規劃書

**任務代號：** `CTK-CORE-01-RENDER-BACKEND-STAGING-DEPLOYMENT`  
**WAVE：** `FULL WEBSITE COMPLETION`  
**BATCH：** `RENDER API DEPLOYMENT PREPARATION`  
**執行日期：** 2026-11-30  
**工作分支：** `develop`  
**執行模式：** READ-ONLY ARCHITECTURAL SPECIFICATION & DEPLOYMENT RUNBOOK（本機預備與規範制定，未觸發線上生產部署）  

---

## 一、進度基準鎖定宣告（VERBATIM BASELINE LOCKS）

本專案進度數據受專案章程與法定規範嚴格約束，**絕不自行推算、內插或編造加權進度**：

- **原 20 Phase 基準：** `49.166860% LOCKED`
- **P10 基準：** `8.00% LOCKED`
- **CTK-CORE-01 整體進度：** `UNCALCULATED`（不得自行推算）
- **Master Wave：** `UNKNOWN`（不得自行編造）
- **Preview Deployment Batch：** `UNKNOWN`（不得自行編造）
- **最終交付期限：** `2026-12-13 23:59:59`

---

## 二、Render 三項服務架構圖（3-TIER STAGING ARCHITECTURE）

解決線上網站僅有前端靜態站（`code-to-know-web`）而缺乏後端 Express API 之根本缺陷，規劃於 Render 平台建置完整三層式 Staging 隔離架構：

```mermaid
flowchart TD
    subgraph Client [用戶端瀏覽器 Chrome / Safari / Edge]
        Browser[公網使用者 / 學員 / 教師]
    end

    subgraph RenderPlatform [Render 雲端服務平台]
        subgraph StaticTier [前端展示層 (Static Site)]
            Web["服務名稱：code-to-know-web<br>網址：https://code-to-know-web.onrender.com<br>靜態資源：HTML / CSS / React JS Bundle<br>編譯注入：VITE_API_URL"]
        end

        subgraph ApiTier [後端運算層 (Web Service)]
            API["服務名稱：code-to-know-api<br>網址：https://code-to-know-api.onrender.com<br>核心技術：Node.js Express / TypeScript<br>認證機制：Session Cookie / CSRF Double-Submit<br>監聽通訊埠：PORT=10000<br>健康檢查：GET /api/health"]
        end

        subgraph DataTier [資料持久層 (Managed PostgreSQL)]
            DB[("服務名稱：code-to-know-staging-db<br>引擎：PostgreSQL 16 / 17<br>用途：獨立測試沙盒資料庫<br>連線：DATABASE_URL<br>隔離：嚴禁連線 Supabase Production")]
        end
    end

    Browser -->|1. 載入前端靜態頁面 (HTTPS GET)| Web
    Browser -->|2. 發出 API 請求與 Cookie (POST /api/auth/*)| API
    API -->|3. 資料持久化與 CRUD 查詢| DB
    Web -.->|建置期環境變數綁定| API

    classDef client fill:#EBF2EE,stroke:#5A7D6C,stroke-width:2px;
    classDef static fill:#F5F2EA,stroke:#BDA77E,stroke-width:2px;
    classDef api fill:#D9E2EA,stroke:#526B7B,stroke-width:2px;
    classDef db fill:#FAF8F2,stroke:#8FA9B8,stroke-width:2px;

    class Browser client;
    class Web static;
    class API api;
    class DB db;
```

---

## 三、三項服務之詳細組態規格（SERVICE CONFIGURATION SPECIFICATIONS）

### 服務 A｜Render PostgreSQL（獨立測試資料庫）

- **服務名稱：** `code-to-know-staging-db`
- **服務類型：** PostgreSQL Database
- **執行區域：** 建議選擇與 Web Service 相同之區域（如 `Singapore` 或 `Oregon`）以取得最佳延遲（< 5ms）。
- **PostgreSQL 版本：** 16 或 17。
- **資料庫名稱：** `code_to_know_staging`
- **使用者名稱：** 由 Render 自動生成（如 `code_to_know_user`）。
- **安全隔離宣告：**
  - **嚴格禁止連線 Supabase Production（專案 `ypibmyfxfhsyfdwxprpi`，AUTH-03 紅線）**。
  - 不得複製或導入任何真實使用者個人資料。
  - 僅供本機開發完成之題庫、角色與測試帳號驗收使用。

---

### 服務 B｜Render Web Service（Express 後端 API）

- **服務名稱：** `code-to-know-api`
- **服務類型：** `Web Service`
- **Runtime 環境：** `Node`
- **倉庫分支（Branch）：** `develop`
- **Root Directory：** `backend`
  > [!IMPORTANT]
  > **路徑防呆規範：** 因 `Root Directory` 已指定為 `backend`，Render 建置腳本會自動以該目錄為工作目錄（CWD），**嚴禁在指令中再次輸入 `cd backend`**，否則會觸發 `backend/backend: no such file or directory` 錯誤。
- **Build Command：**
  ```bash
  npm ci --include=dev && npx prisma generate && npm run build
  ```
  > [!NOTE]
  > 在 Render 生產建置環境中，`NODE_ENV=production` 會導致預設 `npm ci` 自動省略 `devDependencies`。因 `prisma` 與 `typescript (tsc)` 位於 `devDependencies`，必須加上 `--include=dev` 以確保 Prisma Client 與 TypeScript 能順利編譯至 `dist/`。
- **Start Command：**
  ```bash
  npm run start
  ```
  （實際執行 `node dist/server.js`）
- **Health Check Path：**
  ```
  /api/health
  ```
  （此端點實機回傳 HTTP 200 及 `{"status":"healthy","database":{"status":"connected"}}`）
- **Auto-Deploy：** 建議 Staging 階段設為 `No`（手動觸發部署），待審核通過再啟用。

---

### 服務 C｜Render Static Site（前端靜態站台）

- **服務名稱：** `code-to-know-web`
- **服務類型：** `Static Site`
- **倉庫分支（Branch）：** `develop`（預備驗收）
- **Root Directory：** `frontend`
- **Build Command：**
  ```bash
  npm ci && npm run build
  ```
- **Publish Directory：** `dist`
- **Route Rewrite Rules（SPA 單頁式應用路由支援）：**
  - **Source：** `/*`
  - **Destination：** `/index.html`
  - **Action：** `Rewrite`

---

## 四、必要環境變數清單與用途（無敏感金鑰輸出）

### 1. 後端 `code-to-know-api` 必要環境變數

| 環境變數名稱 | 必要性 | 格式規範 / 範例說明（無 Secret） | 系統用途說明 |
| :--- | :---: | :--- | :--- |
| `NODE_ENV` | **必填** | `production` | 開啟生產安全機制（嚴格限流、HTTPS Cookie、遮罩錯誤） |
| `PORT` | Render 注入 | `10000` | Render Web Service 內部監聽通訊埠（程式已使用 `z.coerce.number()` 自動轉型） |
| `DATABASE_URL` | **必填** | `postgresql://<user>:<password>@<render-db-host>:5432/code_to_know_staging?ssl=true` | 指向服務 A（Render Staging PostgreSQL）之連線字串 |
| `SESSION_SECRET` | **必填** | 長度至少 32 字元之高強度隨機字串 | 用於簽署與驗證 Session Cookie，防止身分偽造（禁用含 `dev-insecure` 字樣） |
| `COOKIE_SECRET` | 選填 | 長度至少 32 字元之高強度隨機字串 | Cookie 雜湊輔助金鑰 |
| `COOKIE_SAME_SITE` | **必填** | `none` | **Render 跨子網域通訊關鍵設定**（使 `onrender.com` 跨站 fetch 能正常攜帶 Cookie） |
| `COOKIE_DOMAIN` | **留空** | *(不設定，保持 undefined)* | **禁止設為 `.onrender.com`**（因 `onrender.com` 位於 Public Suffix List） |
| `CORS_ORIGIN` | **必填** | `https://code-to-know-web.onrender.com` | 限制跨來源請求僅允許前端正式站網域，**不可帶結尾斜線** |
| `FRONTEND_URL` | **必填** | `https://code-to-know-web.onrender.com` | 系統重設密碼與通知信件之基底連結網址 |
| `EMAIL_FROM` | 選填 | `noreply@codetoknow.edu` | 系統寄發郵件之預設發件人標頭 |

> [!CAUTION]
> **JWT_SECRET 規範：** 本專案身分驗證架構係基於安全資料庫 Session Token（`Session` 模型）運作，`JWT_SECRET` **並非必要環境變數**，程式啟動不會因缺少 `JWT_SECRET` 而崩潰。

---

### 2. 前端 `code-to-know-web` 必要環境變數

| 環境變數名稱 | 必要性 | 設定值 | 系統用途說明 |
| :--- | :---: | :--- | :--- |
| `VITE_API_URL` | **必填** | `https://code-to-know-api.onrender.com/api` | **前端建置期注入之 API 進入點**，確保瀏覽器請求直連後端 Web Service |
| `VITE_DEMO_MODE` | **必填** | `false` | **強制關閉前端純展示模式**，讓登入與註冊真正打入後端資料庫 |

---

## 五、Prisma Migration 與 Seed 安全執行方案

在 Render PostgreSQL 測試庫建立後，資料表初始化與基礎資料播種須按以下嚴格順序執行：

```mermaid
sequenceDiagram
    autonumber
    participant DevOps as 系統維運者 (CLI)
    participant StagingDB as Render PostgreSQL (Staging)
    participant Backend as code-to-know-api

    Note over DevOps,StagingDB: 階段一：資料庫結構初始化 (Schema Sync)
    DevOps->>StagingDB: npx prisma db push --schema=backend/prisma/schema.prisma
    Note right of StagingDB: 建立 37 張業務資料表，包含 WrongQuestionRecord 之 4 個最新欄位

    Note over DevOps,StagingDB: 階段二：角色與身分基準播種 (Roles Seed)
    DevOps->>StagingDB: tsx backend/prisma/seed.ts
    Note right of StagingDB: 建立 STUDENT, TEACHER, ADMIN 三大核心安全角色

    Note over DevOps,StagingDB: 階段三：官方檢定真題與題庫播種 (Theory Seed)
    DevOps->>StagingDB: tsx backend/prisma/seed-theory-questions.ts
    Note right of StagingDB: 匯入 17300 網頁設計丙級證照、4 工作項目、605 題題庫及 2,420 選項

    Note over DevOps,StagingDB: 階段四：術科題組與檢核步驟播種 (Practical Seed)
    DevOps->>StagingDB: tsx backend/prisma/seed-practical-tasks.ts
    Note right of StagingDB: 匯入五大術科題組及 71 個檢核步驟

    Note over DevOps,StagingDB: 階段五：初始管理員建立 (Admin Provisioning)
    DevOps->>StagingDB: tsx backend/scripts/create-admin.ts
    Note right of StagingDB: 建立初始管理員帳號 (供教師資質審核驗收使用)

    Note over Backend,StagingDB: 階段六：啟動後端服務
    Backend->>StagingDB: GET /api/health (SELECT 1 驗證連線)
    StagingDB-->>Backend: 200 OK (Latency < 5ms)
```

> [!WARNING]
> **Schema 結構漂移防範對策：**
> 由於既有 migration 檔案 `20261108000000_add_business_models` 尚未包含 Phase 6 新增之 `WrongQuestionRecord.masteryStatus` 等 4 欄位，在初始部署至全新 Render Staging 資料庫時，**強烈建議透過 `npx prisma db push` 確保 37 張資料表與最新 schema 100% 同步**，避免直接跑舊 migration 導致欄位缺失。

---

## 六、跨網域 Cookie、Session、CSRF 與 CORS 深度規格分析

針對 `https://code-to-know-web.onrender.com`（前端）與 `https://code-to-know-api.onrender.com`（後端）跨主機連線，需特別處理瀏覽器之同源與 Cookie 政策：

### 1. Public Suffix List (PSL) 與 Cookie Domain 限制
- **核心原理：** `onrender.com` 是被收錄於 Mozilla **Public Suffix List (公共後綴清單)** 的通用網域（類似 `.com`、`.co.uk` 或 `github.io`）。
- **關鍵限制：** 任何伺服器皆**被瀏覽器嚴格禁止在 Public Suffix 上設定萬用 Cookie**（例如設定 `domain=.onrender.com` 會被 Chrome 與 Safari 視為非法超範圍 Cookie 並直接拒絕收錄）。
- **正確設定：** `COOKIE_DOMAIN` 必須**保持未設定（undefined）**，讓 Cookie 自動成為 Host-Only Cookie（僅綁定於 `code-to-know-api.onrender.com`）。

### 2. SameSite=None 與 Secure 規範
- **核心原理：** 前端在 `code-to-know-web.onrender.com` 呼叫 `code-to-know-api.onrender.com` 屬於 **Cross-Site（跨站）** 請求。
- **關鍵限制：** 若 Cookie 採用 `SameSite=Lax`，瀏覽器在次級資源（fetch / XHR）跨站發送時會主動丟棄 Cookie，導致註冊或登入後隨即遺失工作階段。
- **代碼優化對策：**
  - 本次任務已於 `backend/src/config/env.ts` 引入 `COOKIE_SAME_SITE` 環境變數（預設 `lax`）。
  - 在 Render Staging 上部署時，配置 `COOKIE_SAME_SITE=none`，配合 `NODE_ENV=production` 自動啟用 `secure: true`。
  - 符合現代瀏覽器規範：`SameSite=None; Secure; Path=/; HttpOnly`。

### 3. CSRF 雙重比對防禦（Double Submit Cookie）
- 後端回傳 `XSRF-TOKEN` Cookie（`httpOnly: false`，允許前端 JS 讀取）。
- 前端 API 客戶端（`frontend/src/services/api.ts`）在所有變更狀態之請求（POST/PUT/PATCH/DELETE）標頭中自動夾帶 `x-csrf-token: <token>`。
- 後端 `csrfProtection` 中介軟體比對 Header 與 Cookie 之一致性，保障跨站安全。

### 4. CORS 白名單機制
- 後端 `cors` 中介軟體嚴格限制 `origin: env.CORS_ORIGIN`（`https://code-to-know-web.onrender.com`）。
- 啟用 `credentials: true`，允許攜帶 Cookie。
- 允許之標頭：`Content-Type`, `Authorization`, `x-csrf-token`, `x-skip-csrf`。

---

## 七、部署後 10 步真機驗收操作程序（STAGING VERIFICATION CHECKLIST）

完成 Render 三項服務部署後，依照以下步驟驗證線上環境：

1. **健康檢查檢驗：**
   - 瀏覽器訪問 `https://code-to-know-api.onrender.com/api/health`。
   - 預期結果：HTTP 200，`status: "healthy"`，`database.status: "connected"`。
2. **前端站台載入：**
   - 訪問 `https://code-to-know-web.onrender.com`。
   - 預期結果：首頁正常呈現，無白屏，Console 無 404 或未捕捉錯誤。
3. **API 配置檢核：**
   - 開啟 Chrome DevTools -> Console -> 輸入 `window.location.origin`。
   - 檢查 Network 分頁，確認心跳請求 `GET /api/auth/me` 直連 `https://code-to-know-api.onrender.com`（回傳 401 Unauthenticated 為正常）。
4. **學習者註冊實測：**
   - 點擊「註冊」-> 填寫全新信箱（如 `student.staging.01@codetoknow.edu`）與密碼。
   - 預期結果：收到 `201 Created`，介面顯示「註冊成功，自動登入中」，無「無法連線至伺服器」報錯。
5. **Session Cookie 檢查：**
   - DevTools -> Application -> Cookies -> `https://code-to-know-api.onrender.com`。
   - 預期結果：存在 `code_to_know_session`（HttpOnly, Secure, SameSite=None）與 `XSRF-TOKEN`。
6. **學生中心儀表板：**
   - 自動跳轉至 `#student`。
   - 預期結果：`GET /api/student/dashboard` 回傳 200，成功渲染學員姓名與學習概況。
7. **Session 持久化檢驗：**
   - 執行 F5 強制重新整理。
   - 預期結果：維持登入狀態，不出現「請先登入」阻擋。
8. **登出與重登：**
   - 點擊「登出」，確認 Cookie 清除；再次使用原帳密登入，確認 200 登入成功。
9. **教育者註冊與資質審核：**
   - 註冊新教育者帳號 -> 進入 `#teacher` 填寫學校與教學科目送出申請（201 PENDING）。
   - 以管理員登入並核准申請（200 OK）。
   - 教師端重新整理，解鎖完整教師中心。
10. **班級建立與加入代碼：**
    - 教師建立班級，確認後端成功回傳 8 碼加入邀請碼。

---

## 八、九大潛在部署失敗風險與預防清單（POTENTIAL FAILURE RISKS）

| 編號 | 潛在失敗風險 (Failure Risk) | 觸發成因 (Root Cause) | 預防與排除方案 (Remediation) |
| :---: | :--- | :--- | :--- |
| **01** | **`db-validation.ts` 阻斷 Render 資料庫** | `validateCloudRuntimeDatabaseUrl` 內含硬編碼白名單，限定生產主機必須為 Supabase（`*.supabase.co`） | **關鍵防護：** 若使用 Render PostgreSQL，需在治理核准下擴充白名單接受 `*.render.com` 或 `dpg-*.render.com` 主機，否則程式啟動會直接 exit(1)。 |
| **02** | **SSL CA 憑證缺失錯誤** | `resolveProductionSslConfig()` 在 `NODE_ENV=production` 下強制尋找 `certs/prod-supabase-ca.crt` | **關鍵防護：** Render PostgreSQL 使用雲端標準 TLS，若無 Supabase CA 檔案會報錯。需確保 Staging 環境可接受標準 cloud SSL（`{ rejectUnauthorized: false }`）。 |
| **03** | **Render `npm ci` 漏裝 devDependencies** | Render 在 `NODE_ENV=production` 下，預設 `npm ci` 會帶有 `--omit=dev`，導致 `prisma` 與 `tsc` 未安裝 | **關鍵防護：** Build Command 明確寫入 `npm ci --include=dev`。 |
| **04** | **`backend/backend` 重複路徑** | 設定了 Root Directory `backend` 後，Build Command 又寫 `cd backend && npm ...` | **關鍵防護：** Root Directory 設為 `backend` 時，所有 Command 直接以 `npm ...` 開始，不寫 `cd`。 |
| **05** | **`onrender.com` 跨站 Cookie 遭丟棄** | Cookie 採用 `SameSite=Lax`，跨子域 fetch 無法攜帶 Session Cookie | **關鍵防護：** Staging 環境環境變數明確設定 `COOKIE_SAME_SITE=none`。 |
| **06** | **Cookie Domain 設定錯誤** | 誤在 `COOKIE_DOMAIN` 填入 `.onrender.com`，遭瀏覽器依 PSL 規則拒絕 | **關鍵防護：** `COOKIE_DOMAIN` 必須留空不設，維持 Host-Only Cookie。 |
| **07** | **CORS Origin 斜線問題** | `CORS_ORIGIN` 結尾帶有多餘斜線（如 `https://...onrender.com/`） | **關鍵防護：** `env.ts` 嚴格校驗 Origin，結尾不可有斜線，必須完全等於 `https://code-to-know-web.onrender.com`。 |
| **08** | **Prisma Schema Drift 遺漏欄位** | 直接執行舊版 migration，導致 `masteryStatus` 等 4 個欄位未建立 | **關鍵防護：** 初始測試庫使用 `npx prisma db push` 直接同步 37 張資料表完整定義。 |
| **09** | **前端打包誤連 localhost** | 前端 Build 時未設定 `VITE_API_URL`，導致回退至預設值 | **關鍵防護：** Render Static Site 之 Environment Variables 必須明確配置 `VITE_API_URL`。 |

---

## 九、停止條件達成與後續執行建議

依據本次任務指令要求：
1. **未建立或修改任何正式資料庫**。
2. **未存取或連線 Supabase Production**。
3. **未觸發任何線上 Render Production 部署**。
4. **未修改 `main` 分支**，工作成果均保留於 `develop`。
5. **代碼庫預先完成 Staging 相容優化**（`COOKIE_SAME_SITE` 配置支援），且本機全量離線測試（35 套件 467 測試）維持 100% 綠燈通過。

**下一步決策建議：**
等待使用者檢閱本規劃書，確認是否批准針對 Render 測試資料庫網域微調 `db-validation.ts` 白名單，或決定是否正式推進建立 Staging 三項服務！
