# CTK 專用測試系統管理員帳號建置與雙環境安全隔離報告（2026-12-14）

## 1. 任務目標與安全原則

為 **CODE TO KNOW（碼上學）** 建立安全、可重現且嚴格隔離環境的 **專用測試系統管理員帳號機制**，讓開發與驗收人員可使用同一組登入電子郵件與密碼，分別在本機 PostgreSQL 與 Render Staging（Supabase `jgtmtlrckujfkcyoheqy`）登入管理後台，同時確保：

1. **絕對不修改既有管理員、教師與學生資料**：保留 `ak990414@apps.ntpc.edu.tw`、`local.admin@codetoknow.edu`、`admin.audit@codetoknow.edu` 及所有既有會員。
2. **禁止將任何密碼或密鑰寫死在程式碼、Git、報告或 Console**：密碼只能由使用者於本機終端機隱碼輸入，或透過 Render Staging 一次性環境變數注入並在建置後立即移除。
3. **本機與雲端嚴格分庫**：禁止複製本機資料庫至 Staging，亦嚴禁連線、寫入或異動 Production（`ypibmyfxfhsyfdwxprpi` / `main` 分支）。
4. **最小權限與職責分離（RBAC SoD）**：賦予 `PLATFORM_ADMIN`、`ADMIN`、`STUDENT` 角色，不賦予 `SYSTEM_OPERATOR`，且預設 `mustChangePassword = false` 以便直接用於前後端與 API 整合驗收。

---

## 2. 既有系統盤點與新增實作

### 2.1 既有認證與權限架構摘要

- **密碼雜湊**：`backend/src/utils/password.ts` 使用原生 Node Argon2id（若環境不支援則退回 `bcryptjs` 12 rounds），`verifyPassword` 同時相容 `$argon2id$` 與 `$2...`。
- **RBAC 模型**：`backend/src/middleware/authorize.ts` 定義 `PLATFORM_ADMIN` 向下相容 `ADMIN`；`/api/admin/overview` 需 `ADMIN`（或 `PLATFORM_ADMIN`），`/api/admin/roles` 與 `/api/admin/users/:id/role` 需 `PLATFORM_ADMIN`；`SYSTEM_OPERATOR` 與 `ADMIN` 嚴格職責分離。
- **登入與回應序列化**：`backend/src/modules/auth/auth.service.ts` 與 `auth.controller.ts` 僅回傳遮罩後的使用者資訊、`HttpOnly` Session Cookie 與輪替後的 CSRF Token，不回傳 `passwordHash`。
- **既有管理員腳本缺口**：
  - `backend/scripts/create-admin.ts`：未配發 `PLATFORM_ADMIN` 角色、未遮罩密碼輸入、缺乏 Production 防護。
  - `backend/scripts/provision-local-admin.ts`：硬編碼限本機且覆寫 `local.admin@codetoknow.edu` 為隨機密碼與 `mustChangePassword: true`。

### 2.2 本次新增與修改檔案

| 檔案 | 用途與安全控制 |
|---|---|
| `backend/src/modules/auth/admin-bootstrap.service.ts` | 共用測試管理員建置核心：嚴格阻斷 Production（`ypibmyfxfhsyfdwxprpi`、`production` profile 與正式網域）、保護保留管理員信箱、禁止對既有非管理員／`SYSTEM_OPERATOR` 帳號提權、強化密碼規則（至少 12 碼含大小寫英文與數字）、使用 `hashPassword()` 與統一 `logAuditEvent(..., tx)` 寫入稽核紀錄。支援一次性啟動檢查 `runStartupAdminBootstrapIfEnabled()`（帳號已存在時自動跳過，不覆蓋密碼）。 |
| `backend/scripts/provision-test-admin.ts` | 本機與 Render Shell 互動式 CLI（`npm run admin:provision-test`）：禁止從命令列參數傳入密碼，強制於 TTY 終端機以不回顯方式輸入並二次確認密碼，並於執行前顯示環境識別與輸入 `YES` 二次確認。 |
| `backend/src/config/env.ts` | 新增選配一次性 Bootstrap 環境變數：`ADMIN_BOOTSTRAP_ENABLED`（預設 `false`）、`ADMIN_BOOTSTRAP_EMAIL`、`ADMIN_BOOTSTRAP_PASSWORD`、`ADMIN_BOOTSTRAP_DISPLAY_NAME`。 |
| `backend/src/server.ts` | 於資料庫連線就緒後呼叫 `runStartupAdminBootstrapIfEnabled(env)`；未啟用時不執行任何資料庫寫入。 |
| `backend/.env.example` | 補充註解版範例變數說明，未包含任何真實密碼或金鑰。 |
| `backend/package.json` | 新增 `admin:provision-test` 腳本。 |
| `backend/tests/admin-bootstrap.test.ts` | 單元與安全邊界測試：涵蓋 Production 阻斷、Local／Staging 環境識別、保留帳號／弱密碼拒絕、雜湊保護與回應不外洩、一次性啟動冪等性、禁止提權既有學生帳號。 |

---

## 3. 使用者操作步驟（取得本機與 Staging 共用測試帳號）

> 建議測試帳號 Email 預設為 `test.admin@codetoknow.edu`（亦可在提示時輸入您偏好的專用測試信箱），顯示名稱預設為「平台測試管理員」。密碼請自行於安全環境輸入（至少 12 碼，須包含英文大寫、小寫與數字），**切勿貼入聊天訊息或寫進任何檔案**。

### A. 本機環境建立（Local PostgreSQL）

在本機專案根目錄開啟可互動的 PowerShell 終端機執行：

```powershell
npm --prefix backend run admin:provision-test
```

1. 確認終端機顯示 `目標環境：local-development`、`資料庫目標：local-docker`。
2. 按 Enter 使用預設 Email `test.admin@codetoknow.edu`（或輸入專用測試 Email）。
3. 以不回顯方式輸入並確認密碼，輸入 `YES` 完成建立。
4. 若日後需輪替該測試帳號密碼，可加上 `-- --allow-update` 執行同一支腳本。

### B. Render Staging 環境建立（需先完成 `develop` 同步與部署）

待將本機 `develop` 變更安全審閱、提交並部署至 Render Staging（`code-to-know-staging-api`）後，**二選一**於 Staging 安全建立同一組帳號與密碼（與本機資料庫完全獨立，僅使用相同登入資訊）：

- **方式一（Render Dashboard 一次性啟動環境變數，推薦）**：
  1. 於 Render Dashboard 進入 **`code-to-know-staging-api`** → **Environment**（僅限 Staging，嚴禁對 Production 操作）。
  2. 暫時新增環境變數：
     - `ADMIN_BOOTSTRAP_ENABLED` = `true`
     - `ADMIN_BOOTSTRAP_EMAIL` = `test.admin@codetoknow.edu`（須與本機相同）
     - `ADMIN_BOOTSTRAP_PASSWORD` = `<您在本機輸入的同一組測試密碼>`
     - `ADMIN_BOOTSTRAP_DISPLAY_NAME` = `平台測試管理員`
  3. 觸發 Staging API 部署或 Restart，確認 Render Logs 出現 `[ADMIN BOOTSTRAP] action=created ... env=staging roles=PLATFORM_ADMIN,ADMIN,STUDENT`。
  4. **立即於 Render Staging Environment 刪除 `ADMIN_BOOTSTRAP_ENABLED` 與 `ADMIN_BOOTSTRAP_PASSWORD`**，再進行登入驗收。
- **方式二（Render Staging Shell 互動執行）**：
  1. 進入 **`code-to-know-staging-api`** → **Shell**。
  2. 執行 `npm run admin:provision-test`，於互動提示輸入與本機相同的 Email 與隱碼密碼並確認 `env=staging`。

---

## 4. 實際測試與驗證結果總表

| 驗證項目 | 狀態 | 實測證據與說明 |
|---|---|---|
| 1. 本機專用測試管理員帳號建置與存在確認 | NEEDS USER ACTION | `provisionDedicatedTestAdmin` 與互動 CLI `admin:provision-test` 已實作並通過暫時 QA 帳號實機建立驗證（驗證後已刪除暫時測試帳號，還原 37 筆既有資料）；最終持久帳號與密碼須由使用者於本機 TTY 終端機親自隱碼輸入。 |
| 2. 本機管理員登入與後台 API 驗收 | PASS | 對執行中本機後端 `http://localhost:4001/api` 使用暫時 QA 測試管理員實測：`POST /api/auth/login` 回傳 `200`（回應不含 `passwordHash` 或明文密碼）、`GET /api/admin/overview` 回傳 `200`、`GET /api/admin/roles` 回傳 `200`。 |
| 3. 本機一般學生帳號權限隔離（403）與登出撤銷（401） | PASS | 實測暫時 `STUDENT` 帳號登入 `200` 後呼叫 `GET /api/admin/overview` 回傳 `403 INSUFFICIENT_PERMISSIONS`；管理員以輪替後 CSRF Token 呼叫 `POST /api/auth/logout` 回傳 `200` 後，舊 Cookie 再呼叫 `GET /api/admin/overview` 回傳 `401`。 |
| 4. 本機既有管理員／會員資料保護 | PASS | 驗證前後比對既有管理員（`local.admin@codetoknow.edu`、`admin.audit@codetoknow.edu`、`e2e.adm.1796813121303_8905@codetoknow.edu`）之 `updatedAt`、`passwordHash` 與 `status` 完全未變動，本機 `User` 總筆數維持 37 筆。 |
| 5. Render Staging 帳號建置與存在確認 | NEEDS USER ACTION | 須先將本次 `develop` 更新推送並部署至 `code-to-know-staging-api`，再由使用者於 Render Staging 設定一次性 Bootstrap 環境變數或於 Render Shell 執行 `npm run admin:provision-test`。 |
| 6. Render Staging 管理員登入與後台 API 驗收 | NEEDS USER ACTION | 待 Staging 完成帳號建置後實測登入與 `/api/admin/overview`；目前唯讀檢查 `https://code-to-know-staging-api.onrender.com/api/health` 回傳 `200 healthy`（`database.status=connected`、`latencyMs=719`）。 |
| 7. Production 安全隔離與不異動確認 | PASS | `assertNonProductionBootstrapAllowed` 單元測試驗證會強制阻斷 `ypibmyfxfhsyfdwxprpi`、`production` 環境與正式網域；`main` 分支維持 `857ebc8` 零異動，未觸碰任何 Production 資料庫或服務。 |
| 8. 密碼雜湊、不外洩與離線／建置安全檢查 | PASS | 實測 DB `passwordHash` 為 Argon2id 格式且不等於明文；後端 `tsc`、CLI script `tsc`、後端離線 `75` 檔／`707` 項、前端 `tsc`／`49` 檔／`472` 項／`vite build`、機密掃描 `8,134` 檔 0 項外洩全數通過。 |

---

## 5. 本次完整檢查數據紀錄

- **Backend Build**：`npm --prefix backend run build` → `exit 0`
- **CLI Script Typecheck**：`npx tsc --noEmit --strict scripts/provision-test-admin.ts` → `exit 0`
- **Backend 離線測試**：`npm --prefix backend run test:offline` → `75` 個測試檔、`707` 項測試全數通過（含新增 `tests/admin-bootstrap.test.ts`）
- **本機即時 HTTP E2E 驗證**（`http://localhost:4001/api`，暫時 QA 帳號於驗證後立即清除）：
  - `provisionAction`: `created`（角色 `PLATFORM_ADMIN`, `ADMIN`, `STUDENT`）
  - `hashIsProtected`: `true`（`$argon2id$...`）
  - `POST /api/auth/login`（Admin）：`200`（`loginHasNoHash: true`）
  - `GET /api/admin/overview`（Admin）：`200`
  - `GET /api/admin/roles`（`PLATFORM_ADMIN`）：`200`
  - `GET /api/admin/overview`（Student）：`403`
  - `POST /api/auth/logout`（Admin + CSRF）：`200`
  - `GET /api/admin/overview`（登出後舊 Cookie）：`401`
  - `existingAdminsUntouched`: `true`
- **Frontend TypeScript／Vitest／Vite Build**：`npx tsc --noEmit`（`exit 0`）、`npm test`（`49` 檔／`472` 項全數通過）、`npm run build`（`exit 0`）
- **機密掃描**：`node scripts/security/scan-secrets.mjs` → `PASS`（`8,134` 檔，0 項發現）

---

## 6. 後續部署提醒（依統一部署規範）

1. 本機工作區目前包含本次專用測試管理員機制檔案，以及先前尚未提交之 Staging 音檔／Preview 安全修補與保留中的 `frontend/src/pages/public/AdminDashboardPage.tsx` 既有空白差異（本輪未更動）。
2. 待確認可提交至 `develop` 並部署 Render Staging 後，請依上列「B. Render Staging 環境建立」於 `code-to-know-staging-api` 建立同帳密測試管理員並立即刪除一次性環境變數，再於 Staging 網站實測登入、管理後台、登出與 403 權限隔離。
