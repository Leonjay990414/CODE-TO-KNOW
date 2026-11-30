# CODE TO KNOW｜Render Staging 部署規格最終安全補正報告
## PREFLIGHT FINAL REVIEW & REMEDIATION REPORT

**任務代號：** `CTK-CORE-01-RENDER-STAGING-PREFLIGHT-FINAL-REVIEW`
**WAVE：** `FULL WEBSITE COMPLETION`
**BATCH：** `RENDER API DEPLOYMENT PREPARATION`
**審查日期：** 2026-11-30
**工作分支：** `develop`  
**治理規範：** 遵循 `AGENTS.md`，落實代碼行為與規格文件 100% 吻合，絕不連線或修改 Supabase Production（AUTH-03 紅線），絕不上線未經真機驗收之設定。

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

## 二、原規劃書錯誤與修正對照表（BLUEPRINT ERROR & CORRECTION MATRIX）

在進行部署前置代碼與設定審查時，發現原規劃書存在以下四項核心錯誤與偏離，現已完成代碼與架構級全面補正：

| 項目編號 | 檢驗構面 | 原規劃書錯誤描述 (Original Blueprint Error) | 實際代碼與架構修正 (Corrected Implementation) | 修正依據與安全理由 |
| :---: | :--- | :--- | :--- | :--- |
| **ERR-01** | **PostgreSQL TLS 安全校驗** | 建議 Render Staging 資料庫連線「接受標準 cloud SSL（`{ rejectUnauthorized: false }`）」 | **嚴格禁止 `rejectUnauthorized: false`**。<br/>於 `resolveProductionSslConfig()` 新增 Render 主機辨識，使用 Node.js 系統內建公開信任 CA 進行標準驗證（`{ rejectUnauthorized: true }`），無須自簽 `prod-supabase-ca.crt`。 | 禁用憑證驗證會敞開中間人攻擊（MITM）漏洞；Render PostgreSQL 採用公開信任機構（Let's Encrypt / ZeroSSL）簽發之憑證，標準系統 CA 即可安全驗證。 |
| **ERR-02** | **資料庫主機白名單** | `validateCloudRuntimeDatabaseUrl` 硬編碼僅允許 Supabase 主機（`*.supabase.co`、`*.supabase.com`），Render 資料庫會直接報錯中斷 | 新增 `isRenderDatabaseDomain()` 判斷，允許 `*.render.com` 與內部私有網路 `dpg-*` 主機，分流 Staging 與 Production；**Supabase 正式庫的專案代碼與角色防護 100% 維持最高安全強度**。 | 解決 Staging 測試庫啟動失敗問題，同時確保 Production 模式下連線 Supabase 依然受到專案代碼（`ypibmyfxfhsyfdwxprpi`）與專用角色（`app_runtime`）嚴格保護。 |
| **ERR-03** | **Prisma 執行路徑與指令** | 規劃書 Sequence Diagram 指令混雜 `cd backend` 與 `backend/prisma/seed.ts`，未考慮 Render `Root Directory: backend` | **統一路徑基準為 Render CWD（`backend/`）**：<br/>• `npx prisma db push`<br/>• `npx tsx prisma/seed.ts`<br/>• `npx tsx prisma/seed-theory-questions.ts`<br/>• `npx tsx prisma/seed-practical-tasks.ts`<br/>• `npx tsx scripts/create-admin.ts` | 因 Render Web Service 之 `Root Directory` 設為 `backend`，工作目錄已在 `backend` 內，帶有 `backend/` 前綴會造成 `backend/backend: no such file` 崩潰。 |
| **ERR-04** | **身分驗證 JWT_SECRET 疑慮** | 規劃書備註提及 `JWT_SECRET` 為選填或需注意啟動變數 | **代碼庫完全無 JWT 依賴**。<br/>經全文檢索，本專案身分驗證 100% 採用資料庫 Session Token（`Session` 模型）與 SHA-256 tokenHash，`JWT_SECRET` 不得加入環境變數清單，避免造成維運混淆。 | 避免在環境變數注入不被程式碼讀取之廢棄設定，保持生產設定極簡與可稽核性。 |

---

## 三、Render 三層式 Staging 隔離架構（3-TIER STAGING ARCHITECTURE）

```mermaid
flowchart TD
    subgraph Client [用戶端瀏覽器 Chrome / Safari / Edge]
        Browser[公網使用者 / 學員 / 教師 / 管理員]
    end

    subgraph RenderPlatform [Render 雲端服務平台]
        subgraph StaticTier [前端展示層 (Static Site)]
            Web["服務名稱：code-to-know-web<br>網址：https://code-to-know-web.onrender.com<br>靜態資源：HTML / CSS / React JS Bundle<br>建置注入：VITE_API_URL, VITE_DEMO_MODE=false"]
        end

        subgraph ApiTier [後端運算層 (Web Service)]
            API["服務名稱：code-to-know-api<br>網址：https://code-to-know-api.onrender.com<br>核心技術：Node.js Express / TypeScript<br>認證機制：Database Session Cookie / CSRF Double-Submit<br>Cookie 設定：SameSite=None; Secure; Host-Only<br>監聽通訊埠：PORT=10000<br>健康檢查：GET /api/health"]
        end

        subgraph DataTier [資料持久層 (Managed PostgreSQL)]
            DB[("服務名稱：code-to-know-staging-db<br>引擎：PostgreSQL 16 / 17<br>用途：獨立測試沙盒資料庫<br>連線：DATABASE_URL (內部/外部)<br>隔離：嚴禁連線 Supabase Production (AUTH-03)")]
        end
    end

    Browser -->|1. 載入前端靜態頁面 (HTTPS GET)| Web
    Browser -->|2. 發出 API 請求與 Cookie (POST /api/auth/*)| API
    API -->|3. 資料持久化與 CRUD 查詢 (TLS 嚴格驗證)| DB
    Web -.->|建置期環境變數綁定 API 進入點| API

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

## 四、三項服務之詳細組態規格（SERVICE CONFIGURATION SPECIFICATIONS）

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

## 五、必要環境變數清單與用途（無敏感金鑰輸出）

### 1. 後端 `code-to-know-api` 必要環境變數

| 環境變數名稱 | 必要性 | 格式規範 / 範例說明（無 Secret） | 系統用途說明 |
| :--- | :---: | :--- | :--- |
| `NODE_ENV` | **必填** | `production` | 開啟生產安全機制（嚴格限流、HTTPS Cookie、遮罩錯誤） |
| `PORT` | Render 注入 | `10000` | Render Web Service 內部監聽通訊埠（程式已使用 `z.coerce.number()` 自動轉型） |
| `DATABASE_URL` | **必填** | `postgresql://<user>:<password>@<render-db-host>:5432/code_to_know_staging?sslmode=require` | 指向服務 A（Render Staging PostgreSQL）之連線字串 |
| `SESSION_SECRET` | **必填** | 長度至少 32 字元之高強度隨機字串 | 用於簽署與驗證 Session Cookie，防止身分偽造（禁用含 `dev-insecure` 字樣） |
| `COOKIE_SECRET` | 選填 | 長度至少 32 字元之高強度隨機字串 | Cookie 雜湊輔助金鑰 |
| `COOKIE_SAME_SITE` | **必填** | `none` | **Render 跨子網域通訊關鍵設定**（使 `onrender.com` 跨站 fetch 能正常攜帶 Cookie） |
| `COOKIE_DOMAIN` | **留空** | *(不設定，保持 undefined)* | **禁止設為 `.onrender.com`**（因 `onrender.com` 位於 Public Suffix List） |
| `CORS_ORIGIN` | **必填** | `https://code-to-know-web.onrender.com` | 限制跨來源請求僅允許前端正式站網域，**不可帶結尾斜線** |
| `FRONTEND_URL` | **必填** | `https://code-to-know-web.onrender.com` | 系統重設密碼與通知信件之基底連結網址 |
| `EMAIL_FROM` | 選填 | `noreply@codetoknow.edu` | 系統寄發郵件之預設發件人標頭 |

> [!CAUTION]
> **JWT_SECRET 禁忌：** 全站代碼稽核已確認本專案身分驗證 100% 依賴資料庫 Session Token（`Session` 模型），完全無 JWT 依賴。**請勿配置 `JWT_SECRET`**。

---

### 2. 前端 `code-to-know-web` 必要環境變數

| 環境變數名稱 | 必要性 | 設定值 | 系統用途說明 |
| :--- | :---: | :--- | :--- |
| `VITE_API_URL` | **必填** | `https://code-to-know-api.onrender.com/api` | **前端建置期注入之 API 進入點**，確保瀏覽器請求直連後端 Web Service |
| `VITE_DEMO_MODE` | **必填** | `false` | **強制關閉前端純展示模式**，讓登入與註冊真正打入後端資料庫 |

---

## 六、Prisma Migration 與 Seed 安全執行方案（CWD=backend）

在 Render PostgreSQL 測試庫建立後，資料表初始化與基礎資料播種須按以下嚴格順序執行。所有指令皆以 `backend` 為工作目錄（CWD）：

```mermaid
sequenceDiagram
    autonumber
    participant DevOps as 系統維運者 (CLI @ backend/)
    participant StagingDB as Render PostgreSQL (Staging)
    participant Backend as code-to-know-api

    Note over DevOps,StagingDB: 階段一：資料庫結構初始化 (Schema Sync)
    DevOps->>StagingDB: npx prisma db push
    Note right of StagingDB: 建立 37 張業務資料表，包含 WrongQuestionRecord 之 4 個最新欄位

    Note over DevOps,StagingDB: 階段二：角色與身分基準播種 (Roles Seed - 冪等)
    DevOps->>StagingDB: npx tsx prisma/seed.ts
    Note right of StagingDB: 建立 STUDENT, TEACHER, ADMIN 三大核心安全角色 (upsert)

    Note over DevOps,StagingDB: 階段三：官方檢定真題與題庫播種 (Theory Seed - 冪等)
    DevOps->>StagingDB: npx tsx prisma/seed-theory-questions.ts
    Note right of StagingDB: 匯入 17300 網頁設計丙級證照、4 工作項目、605 題題庫及 2,420 選項 (upsert)

    Note over DevOps,StagingDB: 階段四：術科題組與檢核步驟播種 (Practical Seed - 冪等)
    DevOps->>StagingDB: npx tsx prisma/seed-practical-tasks.ts
    Note right of StagingDB: 匯入五大術科題組及 71 個檢核步驟 (upsert)

    Note over DevOps,StagingDB: 階段五：初始管理員建立 (Admin Provisioning - 冪等)
    DevOps->>StagingDB: npx tsx scripts/create-admin.ts
    Note right of StagingDB: 建立初始管理員帳號 (供教師資質審核驗收使用)

    Note over Backend,StagingDB: 階段六：啟動後端服務
    Backend->>StagingDB: GET /api/health (SELECT 1 驗證連線)
    StagingDB-->>Backend: 200 OK (Latency < 5ms)
```

### 種子腳本冪等性分析清單（Seed Idempotency Matrix）

| 腳本路徑（相對於 `backend/`） | 播種內容 | 冪等性機制 | 重複執行行為 |
| :--- | :--- | :--- | :--- |
| `prisma/seed.ts` | 系統三主角色（STUDENT, TEACHER, ADMIN） | Prisma `upsert`（以 `name` 為 unique 鍵） | 更新已存在角色，不拋出重複鍵錯誤 |
| `prisma/seed-theory-questions.ts` | 605 題學科檢定真題、科目、章節、選項 | 決定性 UUID + `upsert` | 存在則跳過/更新，保證筆數精確為 605 題 |
| `prisma/seed-practical-tasks.ts` | 5 大術科題組、71 項步驟檢核 | `upsert`（以 `taskCode` 與 `stepNumber` 為鍵） | 更新最新題組描述，不重複插入 |
| `scripts/create-admin.ts` | 平台預設系統管理員帳號 | 依 `email` 檢查 `findUnique` | 若已存在則輸出提示並略過建立，安全冪等 |

---

## 七、跨網域 Cookie、Session、CSRF 與 CORS 深度規格分析

針對 `https://code-to-know-web.onrender.com`（前端）與 `https://code-to-know-api.onrender.com`（後端）跨主機連線，瀏覽器之同源與 Cookie 政策處理如下：

### 1. Public Suffix List (PSL) 與 Cookie Domain 限制
- **核心原理：** `onrender.com` 是被收錄於 Mozilla **Public Suffix List (公共後綴清單)** 的通用網域（類似 `.com`、`.co.uk` 或 `github.io`）。
- **關鍵限制：** 任何伺服器皆**被瀏覽器嚴格禁止在 Public Suffix 上設定萬用 Cookie**（例如設定 `domain=.onrender.com` 會被 Chrome 與 Safari 視為非法超範圍 Cookie 並直接拒絕收錄）。
- **正確設定：** `COOKIE_DOMAIN` 必須**保持未設定（undefined）**，讓 Cookie 自動成為 Host-Only Cookie（僅綁定於 `code-to-know-api.onrender.com`）。

### 2. SameSite=None 與 Secure 規範
- **核心原理：** 前端在 `code-to-know-web.onrender.com` 呼叫 `code-to-know-api.onrender.com` 屬於 **Cross-Site（跨站）** 請求。
- **關鍵限制：** 若 Cookie 採用 `SameSite=Lax`，瀏覽器在次級資源（fetch / XHR）跨站發送時會主動丟棄 Cookie，導致註冊或登入後隨即遺失工作階段。
- **代碼優化對策：**
  - 代碼庫已於 `backend/src/config/env.ts` 引入 `COOKIE_SAME_SITE` 環境變數（預設 `lax`）。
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

## 八、PostgreSQL TLS 安全校驗規格（PostgreSQL TLS Specification）

本專案實裝之 `resolveProductionSslConfig()` 函式具備精準的環境分流與高標準憑證安全防護：

```mermaid
flowchart TD
    Start[連線初始化 createDatabasePool] --> CheckEnv{NODE_ENV === 'production'?}
    CheckEnv -->|否 (test / dev)| NoSSL[不啟用 SSL / 直連本機 5432]
    CheckEnv -->|是| ParseHost[解析 DATABASE_URL Hostname]

    ParseHost --> CheckRender{isRenderDatabaseDomain?}
    CheckRender -->|是 (*.render.com 或 dpg-*)| RenderSSL["套用 Render TLS 設定<br>• rejectUnauthorized: true (嚴格校驗)<br>• 使用 Node.js 系統 Mozilla Root CAs<br>• 無須 certs/prod-supabase-ca.crt"]
    CheckRender -->|否 (Supabase 或其他雲端)| SupabaseSSL["套用 Supabase TLS 設定<br>• rejectUnauthorized: true (嚴格校驗)<br>• 強制載入 certs/prod-supabase-ca.crt<br>• 比對 X509 Subject 與 Issuer"]

    RenderSSL --> ConnectDB[(建立 pg.Pool 連線池)]
    SupabaseSSL --> ConnectDB
```

- **杜絕中間人攻擊：** 無論 Render 還是 Supabase，`rejectUnauthorized` 永遠設定為 `true`，**嚴禁設為 `false`**。
- **系統 CA 驗證相容性：** Render PostgreSQL 的憑證由公開受信任 CA 發行，Node.js 內建之根憑證清單可無縫直接信任並完成 TLS Handshake。
- **Supabase 生產防線不降級：** 當連線目標非 Render 時，依然強制要求載入並校驗 `prod-supabase-ca.crt`，維持正式資料庫的最高安全要求。

---

## 九、部署後 10 步真機驗收操作程序（STAGING VERIFICATION CHECKLIST）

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
   - 預期結果：存在 `sid` Cookie，屬性包含 `SameSite=None`、`Secure=true`、`HttpOnly=true`。
6. **重新整理工作階段保持：**
   - 按下 F5 重新整理頁面。
   - 預期結果：直接維持登入狀態，進入學習者 Dashboard，用戶名與角色徽章正常顯示。
7. **登出與重新登入：**
   - 點擊「登出」-> 確認返回未登入首頁。
   - 使用剛註冊的帳號密碼登入 -> 確認順利通過並進入儀表板。
8. **題庫測驗功能實測：**
   - 進入學科模擬考或題庫練習 -> 進行 3 題作答並送出。
   - 預期結果：測驗紀錄成功寫入資料庫，錯題正確進入錯題本。
9. **教育者註冊與資質審核：**
   - 註冊新教育者帳號 -> 進入 `#teacher` 填寫學校與教學科目送出申請（201 PENDING）。
   - 以管理員登入並核准申請（200 OK）。
   - 教師端重新整理，解鎖完整教師中心。
10. **班級建立與加入代碼：**
    - 教師建立班級，確認後端成功回傳 8 碼加入邀請碼。

---

## 十、九大潛在部署失敗風險與預防清單（POTENTIAL FAILURE RISKS）

| 編號 | 潛在失敗風險 (Failure Risk) | 觸發成因 (Root Cause) | 預防與排除方案 (Remediation) | 查核狀態 |
| :---: | :--- | :--- | :--- | :---: |
| **01** | **`db-validation.ts` 阻斷 Render 資料庫** | `validateCloudRuntimeDatabaseUrl` 內含硬編碼白名單，限定生產主機必須為 Supabase（`*.supabase.co`） | **代碼已修正：** 擴充 `isRenderDatabaseDomain` 白名單，允許 `*.render.com` 與 `dpg-*` 主機，維持 Supabase 隔離。 | **RESOLVED** |
| **02** | **SSL CA 憑證缺失錯誤** | `resolveProductionSslConfig()` 在 `NODE_ENV=production` 下強制尋找 `certs/prod-supabase-ca.crt` | **代碼已修正：** Render 主機自動套用系統 Root CA（`rejectUnauthorized: true`），不強制尋找 Supabase 憑證。 | **RESOLVED** |
| **03** | **Render `npm ci` 漏裝 devDependencies** | Render 在 `NODE_ENV=production` 下，預設 `npm ci` 會帶有 `--omit=dev`，導致 `prisma` 與 `tsc` 未安裝 | **規格已鎖定：** Build Command 明確寫入 `npm ci --include=dev`。 | **LOCKED** |
| **04** | **`backend/backend` 重複路徑** | 設定了 Root Directory `backend` 後，Build Command 又寫 `cd backend && npm ...` | **規格已鎖定：** Root Directory 設為 `backend` 時，所有 Command 直接以 `npm ...` 開始，不寫 `cd`。 | **LOCKED** |
| **05** | **`onrender.com` 跨站 Cookie 遭丟棄** | Cookie 採用 `SameSite=Lax`，跨子域 fetch 無法攜帶 Session Cookie | **代碼已修正：** `backend/src/config/env.ts` 引入 `COOKIE_SAME_SITE`，Staging 配置 `none`。 | **RESOLVED** |
| **06** | **Cookie Domain 設定錯誤** | 誤在 `COOKIE_DOMAIN` 填入 `.onrender.com`，遭瀏覽器依 PSL 規則拒絕 | **規格已鎖定：** `COOKIE_DOMAIN` 必須留空不設，維持 Host-Only Cookie。 | **LOCKED** |
| **07** | **CORS Origin 斜線問題** | `CORS_ORIGIN` 結尾帶有多餘斜線（如 `https://...onrender.com/`） | **規格已鎖定：** `env.ts` 嚴格校驗 Origin，結尾不可有斜線，必須完全等於 `https://code-to-know-web.onrender.com`。 | **LOCKED** |
| **08** | **Prisma Schema Drift 遺漏欄位** | 直接執行舊版 migration，導致 `masteryStatus` 等 4 個欄位未建立 | **規格已鎖定：** 初始測試庫使用 `npx prisma db push` 直接同步 37 張資料表完整定義。 | **LOCKED** |
| **09** | **前端打包誤連 localhost** | 前端 Build 時未設定 `VITE_API_URL`，導致回退至預設值 | **規格已鎖定：** Render Static Site 之 Environment Variables 必須明確配置 `VITE_API_URL`。 | **LOCKED** |

---

## 十一、停止條件達成與執行總結

依據本次任務指令要求：
1. **未建立或修改任何正式資料庫**。
2. **未存取或連線 Supabase Production（AUTH-03 紅線 100% 遵守）**。
3. **未觸發任何線上 Render Production 部署**。
4. **未修改 `main` 分支**，工作成果均保留於 `develop` 分支。
5. **本地模擬建置 100% 通過：**
   - 後端編譯：`tsc` 成功，產出 `backend/dist/server.js`。
   - 前端編譯：`tsc && vite build` 成功（2.25s），產出 `frontend/dist/`。
   - 健康檢查端點實測：`/api/health` 正常回傳 HTTP 200 與資料庫連線指標。
   - 離線全量測試：**35 個測試套件、476 項測試 100% 通過（0 失敗）**。
   - 安全閘門測試：`db-config-safety.test.ts`（76 項通過）與 `database-ssl-config.test.ts`（9 項通過）。
