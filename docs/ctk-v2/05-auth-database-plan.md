# CODE TO KNOW 2.0｜會員系統、Email、安全與資料庫規劃（Auth, Email & Database Plan）

> **環境安全原則**：嚴格區分 Local PG17 (`code_to_know`)、Staging Supabase (`jgtmtlrckujfkcyoheqy`) 與 Production Supabase (`ypibmyfxfhsyfdwxprpi`)。本階段只完成稽核與藍圖設計，**嚴禁修改 Production、執行雲端 Migration、重設資料庫密碼或清除會員資料**。

---

## 1. 現有會員認證與資安架構稽核

### 1.1 Frontend Auth (`AuthModal.tsx` / `AuthContext.tsx` / `ProtectedRoute.tsx`)
- 支援多步驟註冊（基本資料→密碼設定→6 格 OTP 驗證→成功對勾）、登入、忘記密碼、6 碼驗證碼重設密碼、强制初次變更密碼（`MustChangePasswordModal`）、個人檔案敏感欄位變更 OTP 驗證（`ProfileSettingsModal`）。
- **已發現前端待優化點**：
  - `AuthModal.tsx` 單檔高達 2,263 行且手寫內嵌密碼強度條，未複用 `ExtendedMotionKit.tsx` 的 `PasswordStrengthMeter`。
  - `ProtectedRoute.tsx:146` 載入中轉圈使用無效動畫名稱 `spin`（應改為 `ctk-spin`）。
  - `AuthModal`、`ProfileSettingsModal` 中部分固定 2 欄／3 欄 grid 在超窄手機需改為響應式。

### 1.2 Backend Auth、Cookie、Session、CSRF 與 RBAC
- **Session 與 Cookie**（`backend/src/middleware/authenticate.ts`, `auth.controller.ts`, `env.ts`）：
  - Cookie 名稱：`code_to_know_session`（`HttpOnly: true`, `Path: '/'`, `SameSite: 'none'`（Prod/HTTPS）或 `'lax'`（本機）, `Secure: production || sameSite === 'none'`）。
  - 32-byte CSPRNG Token 經 SHA-256 雜湊存於 `Session.tokenHash`，7 天 TTL，剩餘 `< 3.5 天` 自動滑動續期。
  - **缺口發現**：`backend/src/modules/auth/auth.routes.ts` 自己定義了一套本地 `optionalAuthenticate` 與 `middleware/authenticate.ts` 重複；且兩者的 `optionalAuthenticate` 都**未**檢查 `user.status === 'SUSPENDED' | 'DISABLED'` 或 `mustChangePassword`（建議 2.0 統一單一實作並過濾停權帳號）。
- **密碼雜湊**（`backend/src/utils/password.ts`）：優先使用 Node 原生 `crypto.argon2('argon2id', ...)`（19 MiB, 2 passes），不支援時退回 `bcryptjs`（12 rounds），並在登入時自動漸進升級舊 `bcrypt` 雜湊。
- **CSRF**（`backend/src/middleware/csrf.ts`）：Double-submit Cookie `XSRF-TOKEN`（`HttpOnly: false`）比對 Header `x-csrf-token`（`safeCompare`）；`x-skip-csrf` 嚴格限定僅 `NODE_ENV === 'test'` 可用。
- **Rate Limiter**（`backend/src/middleware/rate-limiter.ts`）：全域（1m/120）、登入註冊驗證（15m/10）、重寄驗證信（1m/3）、教師證件上傳（15m/10）、沙盒預覽（5m/20）；所有超限皆寫入 `SecurityEvent`。
- **RBAC 與職責分離**（`backend/src/middleware/authorize.ts`）：
  - `PLATFORM_ADMIN` 向上相容 `ADMIN`；`ADMIN` 不可升權限操作 `PLATFORM_ADMIN` 專屬路由（改角色、改系統設定）。
  - `SYSTEM_OPERATOR` 與 `ADMIN` / `PLATFORM_ADMIN` 維持職責分離（SoD）。
  - **待補齊點**：`backend/prisma/seed.ts` 僅建立 4 種預設角色，漏建 `SYSTEM_OPERATOR`（雖已列於 `schema.prisma` 與 `authorize.ts`）。

### 1.3 OTP 驗證碼與忘記密碼流程
- `backend/src/modules/auth/verification-code.service.ts`：
  - 使用 6–8 位數字 CSPRNG + HMAC-SHA256 Pepper 雜湊，綁定 `email|purpose|code`（`REGISTER`, `PASSWORD_RESET`, `PASSWORD_CHANGE`, `PROFILE_UPDATE`, `EMAIL_CHANGE_OLD`, `EMAIL_CHANGE_NEW`）。
  - 15 分鐘失效、60 秒冷卻、同目的每日 10 次上限、最多試錯 5 次、`updateMany({ where: { id, usedAt: null } })` 原子鎖定消耗。
  - 發送失敗立即撤銷/作廢 challenge（Fail-closed），避免產生可重複使用之幽靈驗證碼。
  - 重設密碼完成後立即撤銷所有有效 `Session` 並補發 `SECURITY_ALERT`。

---

## 2. 唯一指定 Email 與雙專案對齊計畫

- **政策規定**：唯一指定官方聯絡與通知 Email 為 **`codetoknow.notification@gmail.com`**，不得建立或保留其他對外聯絡信箱。
- **現況差異**：
  1. 前台 `frontend/src/components/Footer.tsx:94` 與 `frontend/src/utils/marketingUtils.ts:43` 仍殘留 `contact@codetoknow.edu` → **Phase 2/3 必須統一改為 `codetoknow.notification@gmail.com`**。
  2. `backend/src/services/gas-signing.ts` 與主專案 `gas/Templates.gs` 只列 **9** 種模板，而 `persistent-email.service.ts`、`email-service-client.ts` 與獨立專案 `C:\Users\user\Documents\CODE-TO-KNOW-EMAIL-SERVICE\gas\Templates.gs` 支援 **11** 種（多出 `PASSWORD_RESET_SUCCESS`、`ADMIN_NOTIFICATION`）→ **Phase 3 對齊同步為 11 種**。
  3. `gas-email.provider.ts` 允許 `GAS_ENVIRONMENT` 含 `development`/`test`，但獨立專案 `GasWebhookRelay` 與 `gas/Security.gs` 僅允 `staging`/`production` → 明確以 `NODE_ENV` 與 `GAS_ENVIRONMENT` 規範對齊。
  4. 主專案內舊式記憶體版 `services/email.service.ts` 與 `emailQueueService.ts` 已被 `persistent-email.service.ts` + 獨立 Email Service 取代，可於 Phase 3 標記棄用或移除。

---

## 3. 資料庫結構、16 支 Migration 與 Staging 同步藍圖

### 3.1 現有結構總覽
- `backend/prisma/schema.prisma`（1,887 行）：共 **81 個 Model**、**9 個 Enum**。
- 共有 **16 支 Migrations**（`20261103000000_init` ～ `20261215000000_add_first_party_cookie_analytics`）。
- 經靜態檢核，**全部 16 支 Migration 均為加法式（Additive）或含安全預設值／限定破損標題修補（#13 僅修 `paper-17300-official-80` 亂碼），不含 `DROP TABLE`、`TRUNCATE` 或刪除會員欄位之破壞性 SQL**。

### 3.2 三環境現況與已知缺口
| 環境 | 資料庫目標 | 角色與連線策略 | 當前已知狀態與缺口 |
|---|---|---|---|
| **Local PG17** | `localhost:5432/code_to_know` | 本地 Docker PostgreSQL 17 | 具備完整本機測試結構；開發測試可驗證全部 16 Migrations |
| **Staging Supabase** | Project Ref: `jgtmtlrckujfkcyoheqy`（Pooler `aws-1-ap-northeast-1.pooler.supabase.com:5432`） | `app_runtime`（Render API 執行期間使用，無 DDL 權限）<br>`migration_admin` / `postgres.jgtmtlrckujfkcyoheqy`（僅限維運備份與 Migration） | **1. `DB_SCHEMA_MIGRATION_PENDING`**：Migration #15/#16 尚待於安全備份後套用（導致 Analytics events 503／新欄位查詢 P2022）。<br>**2. RLS 未覆蓋 #8–#16 新表**：`supabase_staging_least_privilege_rls.sql` 註解停留在 43 models，且 `apply_ctk_staging_rls_policies()` append-only 保護未納入 #10/#12/#14/#16 新建稽核表（`QuestionRevision`、`HtmlMaterialRevision`、`DeploymentLog`、`analytics_retention_logs`）。<br>**3. 驗收腳本停在 #15**：`verify-supabase-staging-db.ts` 僅驗證 `DB-01..DB-10`，缺 `DB-11`（Migration #16 表檢查）。<br>**4. Staging 備份阻擋**：先前執行 `backup-supabase-staging.ps1` 出現 `FATAL: password authentication failed for user "postgres"`（需使用者先核對 Supabase Staging `postgres` Database Password）。 |
| **Production Supabase** | Project Ref: `ypibmyfxfhsyfdwxprpi` | 嚴格隔離凍結 | **嚴禁本階段及 Staging 測試期間連線、變更或覆蓋** |

### 3.3 資料庫程式端清理建議（Phase 3 / Phase 4）
1. 更新 `backend/src/utils/ownership.ts`（目前註解仍寫 36 models，且誤將已實作之 `UnitProgress`、`StudyTimeLog`、`StudentWeaknessAnalysis` 標為 `NOT_IMPLEMENTED`）。
2. 補齊 `supabase_staging_least_privilege_rls.sql` 對 #8–#16 所有新資料表之 `app_runtime` 權限與 log 表 append-only RLS，並擴充 `verify-supabase-staging-db.ts` 加入 `DB-11`。
3. 確認 `pg_dump` 備份流程完成後，再執行 `rollout-supabase-staging.ps1` 同步 Staging Migration #15、#16 與 RLS。

---

## 4. 專用系統管理員寫入帳號建置規範

針對「本機與 Staging 共用識別帳號，但密碼與資料庫徹底隔離」之需求：
1. **帳號設計**：沿用已具安全防呆的 `backend/scripts/provision-test-admin.ts`（`npm run admin:provision-test`），建立專屬帳號（如 `test.admin@codetoknow.edu`，賦予 `PLATFORM_ADMIN` + `ADMIN` + `STUDENT` 角色）。
2. **秘密保護**：兩邊由管理員於本機終端機互動遮罩輸入密碼，分別透過 Argon2id/Bcrypt 獨立雜湊寫入 Local DB 與 Staging DB，絕不把明文密碼寫入程式碼、`.env.example`、Git、Log 或共用同一個 DB。
3. **強制防護**：任何時候均不修改既有正式管理員帳號，且 Production 管理員保持完全獨立凍結。

---

## 5. 【高風險變更專案】會員資料清理規劃（High-Risk Change Proposal）

> **警示**：本階段（Phase 0）及未取得明確授權與已驗證備份前，**絕對禁止執行任何會員資料清除或重設**。若未來進入實作前確定需要針對測試/舊有會員執行清理，必須依下列獨立高風險方案推進：

1. **受影響範圍與關聯風險**：
   - 主表：`User`、`UserProfile`、`UserRole`、`Session`、`VerificationChallenge`、`EmailVerificationToken`、`PasswordResetToken`。
   - Cascade 連動刪除風險：刪除 `User` 會級聯清除學生學習歷程（`UnitProgress`、`WrongQuestionRecord`、`QuestionBookmark`、`StudyTimeLog`、`ExamAttempt`、`ExamAnswerSnapshot`、`AIChatSession`、`StudentWeaknessAnalysis`、`UserResourceAnnotation`、`UserPracticalChecklist`、`PdfBookmark`、`PdfReadingProgress`）及教師資料（`TeacherProfile`、`Class`、`ClassEnrollment`）。
   - Audit 保存：`AuditLog`、`SecurityEvent`、`EmailNotification` 為 `SetNull` 保留歷史。
2. **前置強制條件（缺一不可）**：
   - [ ] 明確列舉清理範圍（僅限白名單測試 Email 前綴／指定測試環境，**嚴禁對 Production 與正式教學帳號進行無條件清理**）。
   - [ ] 於目標環境執行完整 `pg_dump -Fc` 備份，並通過 SHA-256 校驗＋`pg_restore --list` 驗證非零 TOC＋PG17 本地沙盒還原演練成功。
   - [ ] 優先採用**軟刪除（`User.deletedAt` 設定時間戳記 ＋ 撤銷所有 `Session`）**，保留復原窗口後再行確認是否實體 Purge。
   - [ ] 取得使用者正式簽核並留下 `AuditLog` 紀錄與 Rollback SQL / `.dump` 回復點。
