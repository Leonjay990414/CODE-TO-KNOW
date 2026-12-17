# CODE TO KNOW 2.0 全系統會員與雲端整合修復暨驗收報告

- **報告日期**：2026-12-17
- **目標分支**：Local `develop`（嚴格遵守不 Push、不異動 `main`、不部署 Render、不連線或修改 Production、不執行未授權雲端資料庫遷移之安全規範）
- **專案目錄**：`C:\Users\user\Documents\CODE-TO-KNOW`

---

## 一、執行範圍與安全邊界總覽

本次依照「CODE TO KNOW 2.0 全系統會員與雲端整合修復計畫」並行推進各工作流（A 身分與個人資料同步、B 頭像雲端儲存體、C 真實姓名身分隔離、D 郵件派送可靠性 D6–D8、E 多裝置階段管理與 Production 上線架構規劃、F 全套自動化測試、G 本機實機 Chrome 瀏覽器驗收），嚴格遵循以下環境邊界：

- **Local Development**：`localhost:3000` (Vite Frontend) + `localhost:4001` (Express Backend) + 本機 PostgreSQL 17 (`127.0.0.1:5432/code_to_know`) — **已實作、已執行本地 Schema Migration、已完整測試與瀏覽器實機驗收**。
- **GitHub Push / Render Staging Deploy**：**NEEDS USER ACTION / 未執行**（依本輪規範僅完成本機 `develop` 變更與測試驗證，不得執行 `git push` 或雲端部署）。
- **Staging Supabase (Ref: `jgtmtlrckujfkcyoheqy`)**：**NEEDS USER ACTION**（已產生增量 Migration 檔案 `20261216000000_add_user_private_identity_and_legal_name`、Rollback SQL 與私有 Storage Bucket SQL `scripts/database/supabase_staging_avatar_storage.sql`，未對雲端執行 SQL）。
- **Production (`main` / Render Prod / Production Supabase Ref: `ypibmyfxfhsyfdwxprpi`)**：**BLOCKED / 嚴格隔離零異動**（程式碼端點於 `AvatarService`、`TeacherDocumentStorage` 與同步模組皆內建 Fail-Closed Ref 檢核阻斷 `ypibmyfxfhsyfdwxprpi`）。

---

## 二、各工作流實作結果（Workstream A–E）

### 1. Workstream A：全站身分與個人資料即時同步（含 A1–A4）

| 項目 | 狀態 | 實作重點與檔案位置 |
|---|---|---|
| A1. `AuthContext` 快照比對 | **PASS** | `frontend/src/context/AuthContext.tsx`：`hasProfileSnapshotChanged` 完整比對 `displayName`、`gender`、`birthday`、`avatarUrl`、`avatarType`、`avatarPresetId` 及 `profile.*`（`nickname`、`bio`、`educationLevel`、`timezone`、`language`）。 |
| A2. 全站名稱顯示邏輯一致化 | **PASS** | `frontend/src/utils/userDisplay.ts`：`getPreferredDisplayName` 統一遵循 `UserProfile.nickname \|\| User.displayName \|\| fallback`。 |
| A3. 修改後即時回饋與局部更新保護 | **PASS** | `frontend/src/components/ProfileSettingsModal.tsx` 與各 Dashboard（學生／教師／管理員）在更新完成後觸發 `refreshUser()` 與 `dispatchProfileUpdatedEvent`，儲存失敗或重抓錯誤保留既有頁面狀態不清空資料。 |
| A4. 跨角色共用與權限隔離 | **PASS** | 學生（Navbar / StudentDashboard）、教師（TeacherDashboard）、管理員（AdminLayout header pill 與按鈕），以及補齊 **`SYSTEM_OPERATOR`** 在 `frontend/src/pages/system-ops/SystemOpsDashboardPage.tsx` 之 `UserAvatarBadge` 與 `個人資料設定` 入口（`data-testid="system-ops-profile-settings-btn"`）。 |

### 2. Workstream B：頭像雲端儲存體升級（Supabase Storage Ready + 安全防線）

- **程式升級**：`backend/src/modules/students/avatar.service.ts`、`backend/src/modules/students/student.controller.ts`、`backend/src/config/env.ts`（新增 `AVATAR_STORAGE_BUCKET`，預設 `user-avatars`）。
- **Adapter 架構**：
  - `SupabaseAvatarStorageAdapter`：設定 `SUPABASE_STORAGE_URL` 與 `SUPABASE_STORAGE_SERVICE_KEY` 後自動啟用；使用僅限後端持有的 Service Role Key 透過 `/storage/v1/object/...` 存取私有 Bucket，**絕對不向前端回傳或暴露 Service Key**；啟動時執行 `assertSafeAvatarStorageUrl()`，若包含 `ypibmyfxfhsyfdwxprpi` 直接拋出 `ForbiddenError` 阻斷誤連 Production。
  - `LocalDiskAvatarStorageAdapter`：本機未設定雲端儲存參數時的開發降級模式（儲存於 `storage/avatars/<safeUserSeg>/<fileId>.<ext>`）。
  - `InMemoryAvatarStorageAdapter`：供離線單元與跨裝置讀取測試確定性驗證。
- **跨裝置讀取與資安防護**：
  - 統一由 `/api/student/avatar/file/:avatarKey` 串流輸出位元組並附加 `X-Content-Type-Options: nosniff` 與 `Content-Security-Policy: default-src 'none'; sandbox`。
  - 嚴格檢查 MIME 白名單（PNG / JPEG / WEBP）、Magic Bytes 二進位檔頭（阻斷 SVG / HTML / PE Executable / ELF / Shebang 偽裝）、2 MB 上限與 `parseAvatarKeyParts` 路徑遍歷阻斷。
  - `deletePreviousUserAvatar(userId, previousAvatarUrl)` 嚴格校驗 `userSeg === sanitizeAvatarUserSegment(userId)`，徹底杜絕跨使用者刪除或覆寫。
- **雲端設定檔產出**：`scripts/database/supabase_staging_avatar_storage.sql`（定義 Private Bucket `user-avatars`、2 MB 上限、MIME 限制與 Fail-Closed 零 `anon`/`authenticated` RLS 策略，待人工套用至 Staging Supabase）。

### 3. Workstream C：真實姓名（Legal Identity）與對外顯示名稱隱私隔離

- **資料表徹底隔離**：
  - `backend/prisma/schema.prisma` 新增獨立模型 `UserPrivateIdentity`（`userId @unique`、`legalName`、`legalNameVerifiedAt`、`legalNameSource`、`updatedByUserId`），與公開 `User` / `UserProfile` 表分離。
  - `backend/prisma/migrations/20261216000000_add_user_private_identity_and_legal_name/migration.sql`：已完成本機 PostgreSQL 17 `prisma migrate deploy` 與 `prisma generate`（共 **17** 支 Migration、**82** 個 Prisma Model，`backend/src/utils/ownership.ts` 的 `PRISMA_MODEL_OWNERSHIP_INVENTORY` 已同步納管 `UserPrivateIdentity`）。
  - 明確回滾檔案：`scripts/database/rollback_20261216000000_user_private_identity.sql`。
- **API 與權限矩陣**：
  - `GET /api/auth/identity/legal` & `PATCH /api/auth/identity/legal`（`auth.routes.ts` / `auth.controller.ts` / `auth.service.ts`）：僅限已登入本人讀寫；`rejectForgedOwnerFields` 嚴格阻斷偽造 `legalNameVerifiedAt` / `legalNameSource` / `userId` / `updatedByUserId`；個人編輯後強制設為 `legalNameSource: 'SELF_DECLARED'` 與 `legalNameVerifiedAt: null`，**絕對不自動將 `displayName` 複製或當作已驗證真實姓名**；每次讀寫皆寫入 `AuditLog` 與 `ProfileChangeLog`。
  - `GET /api/admin/users/:id/legal-identity`（`admin.routes.ts` / `admin.controller.ts` / `admin-governance.service.ts`）：受 `requireRoles(['ADMIN'])` 保護（僅 `ADMIN` / `PLATFORM_ADMIN` 可讀取，阻斷 `STUDENT` / `TEACHER` / `SYSTEM_OPERATOR`），且強制寫入 `ADMIN_LEGAL_IDENTITY_VIEWED` 稽核紀錄。
  - 公開 API、排行榜、班級清單、`getUserDetail` 預設不回傳 `userPrivateIdentity.legalName`。
- **前端介面**：`frontend/src/components/ProfileSettingsModal.tsx` 於基本資料分頁清楚區分「顯示暱稱／名稱（公開）」與「真實姓名與身分隔離區（不對外公開）」，附驗證狀態徽章（`已實名驗證` / `自行申報（未驗證）` / `尚未填寫`）。

### 4. Workstream D：郵件與驗證系統修復（D1–D8）

- **D6 孤兒驗證 Token 修復**（`backend/src/modules/auth/auth.service.ts`）：
  - `resendVerificationEmail()` 與 `requestPasswordReset()` 於呼叫 `persistentEmailService.notifySafely()` 後，若回傳 `null`、`'FAILED'`、`'SUPPRESSED'` 或 `attemptStatus === 'DISABLED'`，立即將剛產生的 `emailVerificationToken` / `passwordResetToken` 透過 `updateMany` 標記 `usedAt: new Date()` 撤銷並寫入 `EMAIL_VERIFICATION_DISPATCH_ABORTED` / `PASSWORD_RESET_DISPATCH_ABORTED` 稽核日誌。
  - `resendVerificationEmail` 對真實使用者明確回傳 `dispatched: false`、`tokenRevoked: true` 與真實 `deliveryStatus`（不再將未配置/失敗誤回傳為 `PENDING`）；`requestPasswordReset` 維持一致防枚舉公開訊息同時確保內部無殘留有效 Reset Token。
- **D7 佇列重試與併發保護**（`backend/src/services/persistent-email.service.ts`）：
  - `processDueQueue()` 加入程序內重入互斥鎖 `dueQueueSweepInFlight` 防止背景定時器與手動觸發重疊執行，並於逐筆派送前優先透過 `emailQueue.updateMany({ where: { id, status: { in: ['QUEUED', 'RETRYING'] } }, data: { status: 'LOCKED', ... } })` 進行跨 Worker 原子搶鎖；一次性驗證碼與密碼重設信維持 `NON_RETRYABLE_ONE_TIME_CATEGORIES` 不重試（直接 `DEAD_LETTER`）。
- **D8 投遞階段清楚區分**：
  - `getAdminDeliveryLogs()` 針對每筆記錄回傳語意明確的 `deliveryStageLabel`（將 `ACCEPTED_BY_GAS` 明確標註為 `已由 GAS／郵件閘道受理（尚未代表收件匣最終送達）`），區分 `QUEUED`、閘道受理、`FAILED`、`RETRY_SCHEDULED`、`QUOTA_EXCEEDED`、`REJECTED_SIGNATURE`。

### 5. Workstream E：多裝置階段管理與三環境對照／Production 上線規劃

- **多裝置 Session 控制**：
  - 後端新增 `GET /api/auth/sessions`（回傳本人有效階段、遮罩 IP `maskSessionIp`、`isCurrent` 標記）、`DELETE /api/auth/sessions/:sessionId`（嚴格所有權校驗防 IDOR）、`POST /api/auth/logout-all`（支援 `includeCurrent` 選擇登出其他所有裝置或全面登出）。
  - 前端於 `ProfileSettingsModal.tsx` 密碼與安全分頁整合「有效登入裝置與階段管理」清單與「登出其他所有裝置」操作按鈕。
- **三環境現況與界線**：
  - **Local (`localhost:3000` -> `localhost:4001` -> Local PG17 `127.0.0.1:5432/code_to_know`)**：全部 17 支 Migration 已套用、連線健康。
  - **Staging (`code-to-know-staging-web` -> `code-to-know-staging-api` -> Staging Supabase `jgtmtlrckujfkcyoheqy`)**：需人工執行 Git Push 至 `develop`、觸發 Render Staging 自動部署、在 Staging Supabase 套用 Migration #17（`20261216000000_add_user_private_identity_and_legal_name`）與 `supabase_staging_avatar_storage.sql` 並配置 Render 環境變數。
  - **Production 獨立規劃（尚未建立 Render Prod API，嚴禁於本輪部署）**：
    1. **Render Service 建立**：獨立建立 `code-to-know-production-api`（Root: `backend`、`npm ci && npm run build && npm run start`）與 `code-to-know-production-web`（Root: `frontend`、Vite `VITE_API_URL=https://<prod-api-domain>/api`），綁定穩定版 `main` 分支（Staging `develop` 需經完整回歸與核准後才 PR 合併至 `main`）。
    2. **Supabase Production (`ypibmyfxfhsyfdwxprpi`)**：獨立維護資料庫 Schema 遷移（必須先執行只讀檢核與完整加密備份再套用 `prisma migrate deploy`）、建立私有 Storage Buckets（`user-avatars`、`teacher-verification-docs`、`learning-resources`）並啟用 Fail-Closed RLS（零 `anon` 讀寫，全部由後端 Service Role Key 經 RBAC 代理）。
    3. **正式必要 Secrets 清單（僅存於 Render Prod Secret Env）**：`NODE_ENV=production`、`DATABASE_URL`（專用最低權限連線角色 `app_runtime` + `?sslmode=require`）、高熵 `SESSION_SECRET`、`CORS_ORIGIN`（精確 HTTPS 來源，無斜線）、`COOKIE_SAME_SITE=none`（若前後端跨網域）或同網域 `lax`、`SUPABASE_STORAGE_URL` / `SUPABASE_STORAGE_SERVICE_KEY`、`AVATAR_STORAGE_BUCKET=user-avatars`、`EMAIL_PROVIDER=gas`（或獨立 Email Service）、`GAS_ENVIRONMENT=production`、`GAS_WEBHOOK_URL`、`GAS_HMAC_SECRET`、`EMAIL_FROM=codetoknow.notification@gmail.com`、`EMAIL_QUEUE_SWEEP_INTERVAL_MS=60000`、`VERIFICATION_CODE_PEPPER`。
    4. **上線前後檢查清單**：確認健康探針 `/api/health`、`dbTarget` 為 production、CORS / Cookie `Secure+HttpOnly`、GAS Production 環境真實寄信簽章測試通過、以及建立排程自動備份驗證。

---

## 三、本輪實機測試與驗證結果（最新執行證據）

| 檢查項目 | 指令 / 工具 | 結果 | 備註 |
|---|---|---|---|
| Prisma Schema 驗證與本機遷移 | `npx prisma validate` / `npx prisma migrate deploy` / `npx prisma generate` | **PASS** | Local PG17 套用 `20261216000000_add_user_private_identity_and_legal_name`，17 支遷移完成、Prisma Client 產出（82 模型） |
| 後端 TypeScript 編譯 | `npm --prefix backend run build` (`tsc`) | **PASS** | 0 錯誤 |
| 後端完整離線測試 | `npm --prefix backend run test:offline` | **PASS** | **80 個測試檔、767 項測試全數通過**（含新增 `ctk-v2-membership-avatar-privacy-email-e2e.test.ts` 5 項測試與 82 模型 `idor-ownership` 校驗） |
| 前端 TypeScript 型別檢查 | `npm --prefix frontend run typecheck` (`tsc --noEmit`) | **PASS** | 0 錯誤 |
| 前端 Vitest 單元／整合測試 | `npm --prefix frontend test` | **PASS** | **55 個測試檔、520 項測試全數通過**（含新增 `ctk-v2-profile-legal-sessions.test.tsx` 3 項測試） |
| 前端 Vite 正式建置 | `npm --prefix frontend run build` | **PASS** | 順利產出完整 `dist/` bundle |
| 敏感機密掃描 | `node scripts\security\scan-secrets.mjs` | **PASS** | 掃描 **8,194** 個追蹤檔案，**0 項機密外洩發現** |
| 實機 Chrome DevTools 瀏覽器驗收 | `cdp_membership_qa_round8.mjs`（連接 `localhost:3000` + `localhost:4001` + PG17） | **PASS** | `/api/health` 正常 (`healthy`, DB `connected`)；未登入存取 `/api/auth/identity/legal` 與 `/api/auth/sessions` 回傳 **401**；首頁及 `#system-ops` 於 `1440×900`、`1366×768`、`768×1024`、`390×844` 皆 **0px 水平溢出**；`consoleErrors: []`、`networkFailures: []`；`ProfileSettingsModal` 真實身分隔離區與多裝置階段列表及「登出其他所有裝置」互動正常 |
| GitHub `develop` Push & Render Staging 部署 | — | **NEEDS USER ACTION** | 依規則嚴禁自動執行 `git push` 或雲端部署 |
| Staging Supabase 雲端 Migration & Storage SQL | `scripts/database/supabase_staging_avatar_storage.sql` | **NEEDS USER ACTION** | 須由授權管理員於 Staging Supabase 執行 |
| Real Gmail 信箱收件端對端驗證 | — | **NOT VERIFIED** | 本機開發環境 `EMAIL_PROVIDER` 為 `console`（未載入 GAS／Email Service 私密憑證），已由離線單元與簽章整合測試驗證邏輯；真實 Gmail 收信須待 Staging 部署後實測 |
| Production `main` 與正式環境 | — | **BLOCKED (保護規範)** | 依最高安全規範嚴禁觸碰 |

---

## 四、本輪主要異動檔案清單

- `backend/prisma/schema.prisma`（新增 `UserPrivateIdentity` 隔離資料模型）
- `backend/prisma/migrations/20261216000000_add_user_private_identity_and_legal_name/migration.sql`
- `scripts/database/rollback_20261216000000_user_private_identity.sql`
- `scripts/database/supabase_staging_avatar_storage.sql`
- `backend/src/config/env.ts`、`backend/.env.example`
- `backend/src/modules/students/avatar.service.ts`、`backend/src/modules/students/student.controller.ts`
- `backend/src/modules/auth/auth.schema.ts`、`backend/src/modules/auth/auth.service.ts`、`backend/src/modules/auth/auth.controller.ts`、`backend/src/modules/auth/auth.routes.ts`
- `backend/src/modules/admin/admin-governance.service.ts`、`backend/src/modules/admin/admin.controller.ts`、`backend/src/modules/admin/admin.routes.ts`
- `backend/src/services/persistent-email.service.ts`
- `backend/src/utils/ownership.ts`
- `backend/tests/idor-ownership.test.ts`、`backend/tests/ctk-v2-backend-hardening.test.ts`、`backend/tests/ctk-v2-membership-avatar-privacy-email-e2e.test.ts`
- `frontend/src/services/api.ts`、`frontend/src/components/ProfileSettingsModal.tsx`、`frontend/src/pages/system-ops/SystemOpsDashboardPage.tsx`、`frontend/src/components/motion/HomeUsageStatsSection.tsx`、`frontend/src/components/admin/AdminTelemetrySecurityGovernancePanels.tsx`
- `frontend/tests/ctk-v2-profile-legal-sessions.test.tsx`
- `docs/reports/CTK_2.0_FULL_MEMBERSHIP_EMAIL_INTEGRATION_REPORT.md`
