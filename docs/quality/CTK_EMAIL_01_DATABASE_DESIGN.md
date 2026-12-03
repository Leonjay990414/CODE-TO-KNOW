# CTK-EMAIL-01｜平台郵件通知與 Google Apps Script 整合系統 — 資料庫與 RLS 設計書

- **專案代號：** `CTK-EMAIL-01`
- **目標資料庫：** 既有 Supabase Staging Project（`code-to-know-staging`，Ref：`jgtmtlrckujfkcyoheqy`）
- **核心原則：**
  1. **不建立第二套資料庫**，沿用既有 `public` Schema 與既有 Prisma 專案（`backend/prisma/schema.prisma`）。
  2. **零破壞性增量變更（Additive Only）**，完全複用既有資料表，絕不重複建立已存在之功能表。
  3. **目前進度（2026-12-03 更新）：** `schema.prisma`（41 模型）、增量 Migration SQL（`backend/prisma/migrations/20261203120000_add_ctk_email_01_notification_module/migration.sql`）、Staging RLS SQL（`scripts/database/supabase_staging_least_privilege_rls.sql`，含 `EmailDeliveryLog` 雙重 Append-Only）與 `ownership.ts` 清單已全數實作並通過 `prisma validate`、`prisma generate` 與離線測試；**Supabase Staging 雲端套用標記為 `NEEDS USER ACTION`（待使用者確認核准後執行，未自動寫入雲端）**。
  4. **嚴禁連線或修改 Production Supabase（Ref：`ypibmyfxfhsyfdwxprpi`）。**

> [!NOTE]
> **Migration SQL 審查紀錄（2026-12-03）：**
> - 檔案：[`backend/prisma/migrations/20261203120000_add_ctk_email_01_notification_module/migration.sql`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/prisma/migrations/20261203120000_add_ctk_email_01_notification_module/migration.sql)
> - 結構確認：僅含 `CREATE TYPE`（4 個 Enum）、`CREATE TABLE`（5 張新表，含 `EmailNotification.readAt` 支援站內已讀／未讀）、`CREATE UNIQUE INDEX`／`CREATE INDEX` 與 `ADD CONSTRAINT ... FOREIGN KEY`；**0 筆 `DROP`、0 筆 `TRUNCATE`、0 筆修改既有表欄位**。
> - 風險評級：**低（純增量）**；套用後須同步執行 `scripts/database/supabase_staging_least_privilege_rls.sql` 或 `SELECT public.apply_ctk_staging_rls_policies();` 以對 5 張新表啟用 RLS、移轉擁有者至 `migration_admin`，並鎖定 `EmailDeliveryLog` 雙重 Append-Only。

---

## 一、既有資料表複用對照（避免重複建表）

經完整盤點 `backend/prisma/schema.prisma`（現行 36 張業務表 + `_prisma_migrations`），任務書所列郵件與通知核心概念對照如下：

| 任務書目標模型 | 處置策略 | 實際對應 Prisma Model | 原因說明 |
|---|---|---|---|
| `EmailVerification` | **複用既有模型（不重複建表）** | 既有 `EmailVerificationToken` + `User.emailVerifiedAt` | 專案已建置完整 `EmailVerificationToken`（`id`, `userId`, `tokenHash @unique`, `expiresAt`, `createdAt`, `usedAt`）與單次原子驗證流程（`auth.service.ts`），重複建表將導致狀態分裂與安全風險 |
| 密碼重設憑證 | **複用既有模型** | 既有 `PasswordResetToken` | 已建置 `tokenHash @unique`、1 小時效期與全 Session 撤銷邏輯 |
| 系統公告來源 | **複用既有模型** | 既有 `Announcement` + `AnnouncementRead` | 公告內容與已讀狀態已存在，郵件模組僅以 `referenceType='ANNOUNCEMENT'` + `referenceId` 關聯 |
| 安全稽核主表 | **複用既有模型** | 既有 `AuditLog`（雙重 Append-Only） | 系統級安全事件（如重送驗證信、管理員測試寄信、強制重試）仍同步寫入 `AuditLog` |
| `EmailTemplate` | **新增資料表（Model #1）** | `EmailTemplate` | 管理樣板版本、主旨／分類／必寄屬性與啟用狀態（與 GAS 白名單樣板代碼對齊） |
| `NotificationPreference` | **新增資料表（Model #2）** | `NotificationPreference` | 儲存各使用者對選配通知類別的開關與靜音設定（每人一筆，`userId @unique`） |
| `EmailNotification` | **新增資料表（Model #3）** | `EmailNotification` | 記錄每筆郵件通知之業務意圖、類別、去重鍵（`dedupeKey`）、遮罩收件人、非敏感摘要 Payload 與聚合狀態 |
| `EmailQueue` | **新增資料表（Model #4）** | `EmailQueue` | 持久化的非同步派送與指數退避重試佇列（取代原本易失的記憶體佇列，抵抗 Render Free 休眠） |
| `EmailDeliveryLog` | **新增資料表（Model #5，雙重 Append-Only）** | `EmailDeliveryLog` | 每次對 GAS / Provider 派送嘗試的不可變稽核紀錄（含 `gasExecutionId`、`httpStatus`、`remainingDailyQuota` 與錯誤碼） |

---

## 二、新增 5 張 Prisma Model 設計草案（Phase 2 實作藍圖）

> [!NOTE]
> 以下 Schema 將於 Phase 2 審查核准後加入 `backend/prisma/schema.prisma`，並產生獨立增量 Migration（例如 `2026xxxx_add_ctk_email_01_notification_module`）。本階段尚未修改 `schema.prisma`。

### 1. 新增 Enums

```prisma
enum EmailNotificationCategory {
  EMAIL_VERIFICATION
  PASSWORD_RESET
  SECURITY_ALERT
  TEACHER_REVIEW
  SYSTEM_ANNOUNCEMENT
  EXAM_REMINDER
  PRACTICAL_REMINDER
  LEARNING_TASK
}

enum EmailNotificationStatus {
  PENDING
  QUEUED
  SENDING
  SENT_TO_GAS
  FAILED
  SUPPRESSED
  DEAD_LETTER
}

enum EmailQueueStatus {
  QUEUED
  LOCKED
  RETRYING
  COMPLETED
  DEAD_LETTER
}

enum EmailDeliveryAttemptStatus {
  ACCEPTED_BY_GAS
  RETRY_SCHEDULED
  FAILED
  QUOTA_EXCEEDED
  REJECTED_SIGNATURE
  SUPPRESSED
  MOCKED
  DISABLED
}
```

### 2. 新增 Models

```prisma
model EmailTemplate {
  id              String                    @id @default(cuid())
  code            String                    @unique // 與 GAS 白名單對齊，如 VERIFY_EMAIL, PASSWORD_RESET
  name            String
  category        EmailNotificationCategory
  isMandatory     Boolean                   @default(false)
  subjectTemplate String
  previewText     String?
  version         Int                       @default(1)
  isActive        Boolean                   @default(true)
  createdAt       DateTime                  @default(now())
  updatedAt       DateTime                  @updatedAt

  notifications   EmailNotification[]

  @@index([category, isActive])
}

model NotificationPreference {
  id                     String   @id @default(cuid())
  userId                 String   @unique
  emailAnnouncement      Boolean  @default(true)
  emailExamReminder      Boolean  @default(true)
  emailPracticalReminder Boolean  @default(true)
  emailLearningTask      Boolean  @default(true)
  emailTeacherNotice     Boolean  @default(true)
  isGloballyMuted        Boolean  @default(false)
  updatedAt              DateTime @updatedAt
  createdAt              DateTime @default(now())

  user                   User     @relation(fields: [userId], references: [id], onDelete: Cascade)
}

model EmailNotification {
  id              String                    @id @default(cuid())
  userId          String?
  templateId      String?
  templateCode    String
  category        EmailNotificationCategory
  isMandatory     Boolean                   @default(false)
  recipientEmail  String                    // 僅供後端派送與管理者稽核，API 輸出預設遮罩
  recipientMasked String                    // 預先計算之遮罩信箱，如 a***@example.com
  subject         String
  payloadJson     Json                      // 嚴禁保存明文驗證/重設 Token、密碼或任何 Secret
  referenceType   String?                   // 如 TEACHER_APPLICATION, ANNOUNCEMENT, ASSIGNMENT
  referenceId     String?
  dedupeKey       String                    @unique // 冪等防重送鍵
  status          EmailNotificationStatus   @default(PENDING)
  suppressedReason String?
  sentAt          DateTime?
  createdAt       DateTime                  @default(now())
  updatedAt       DateTime                  @updatedAt

  user            User?                     @relation(fields: [userId], references: [id], onDelete: SetNull)
  template        EmailTemplate?            @relation(fields: [templateId], references: [id], onDelete: SetNull)
  queueItem       EmailQueue?
  deliveryLogs    EmailDeliveryLog[]

  @@index([userId, createdAt])
  @@index([status, createdAt])
  @@index([category, createdAt])
  @@index([referenceType, referenceId])
}

model EmailQueue {
  id             String           @id @default(cuid())
  notificationId String           @unique
  jobId          String           @unique // UUID，傳給 GAS 作為防重放鍵
  priority       Int              @default(50) // 10=P0必寄, 30=P1教師審核, 50=P2提醒, 80=P3摘要
  status         EmailQueueStatus @default(QUEUED)
  attempts       Int              @default(0)
  maxAttempts    Int              @default(3)
  nextRetryAt    DateTime         @default(now())
  lockedAt       DateTime?
  lockedBy       String?
  lastErrorCode  String?
  lastError      String?
  createdAt      DateTime         @default(now())
  updatedAt      DateTime         @updatedAt

  notification   EmailNotification @relation(fields: [notificationId], references: [id], onDelete: Cascade)

  @@index([status, nextRetryAt, priority])
  @@index([lockedAt])
}

model EmailDeliveryLog {
  id                  String                     @id @default(cuid())
  notificationId      String
  queueId             String?
  jobId               String
  provider            String                     // GAS_GMAIL | MOCK | CONSOLE | DISABLED
  attemptNumber       Int
  status              EmailDeliveryAttemptStatus
  gasExecutionId      String?
  httpStatus          Int?
  remainingDailyQuota Int?
  latencyMs           Int?
  errorCode           String?
  errorMessage        String?                    // 限 500 字內且經脫敏處理，嚴禁記錄 Header/Secret
  createdAt           DateTime                   @default(now())

  notification        EmailNotification          @relation(fields: [notificationId], references: [id], onDelete: Cascade)

  @@index([notificationId, attemptNumber])
  @@index([createdAt])
  @@index([status, createdAt])
}
```

### 3. 既有 `User` 模型之反向關聯（僅增關聯屬性，不改既有欄位）

於 Phase 2 僅在 `User` model 新增兩條虛擬關聯屬性（資料庫 `User` 表結構零欄位異動）：
- `notificationPreference NotificationPreference?`
- `emailNotifications     EmailNotification[]`

---

## 三、敏感資料與狀態語意約束

1. **嚴禁於資料庫儲存明文一次性憑證：**
   - `EmailNotification.payloadJson` **絕對不得**存放 `rawToken`、`resetUrl` 含明文 Token 參數、`password`、`GAS_HMAC_SECRET` 或 `Session` Token。
   - 針對 `VERIFY_EMAIL` 與 `PASSWORD_RESET`，資料庫僅儲存 `{ displayName, expiresMinutes, tokenRefId }`；實際驗證連結僅於請求當下在後端記憶體組裝並直接透過 `GasEmailProvider` 派送，若因暫時性錯誤失敗且無法重用明文 Token，則標記 `FAILED` 並引導使用者重新觸發 `resend-verification` 或 `requestPasswordReset` 產生全新 Token。
2. **反幻覺狀態語意（承襲 P10 Stage A 治理原則）：**
   - GAS 回傳 HTTP 200 且 `{ ok: true, executionId }` 時，僅代表 Gmail API / `MailApp` 已受理發送，狀態記為 `SENT_TO_GAS`（`EmailDeliveryLog.status = ACCEPTED_BY_GAS`），**不得誇稱使用者信箱 100% 必達收件匣**（因外部信箱退信或垃圾信分類無法由 `MailApp` 即時回報）。
3. **收件人隱私遮罩：**
   - 一般前端歷史列表與系統日誌一律輸出 `recipientMasked`（例如 `st***@example.com`），僅後端派送邏輯於記憶體使用 `recipientEmail`。

---

## 四、Supabase Staging RLS 與最小權限同步計畫（Phase 2 執行）

為確保新增 5 張表 100% 符合既有 Staging 資料庫驗收標準（`DB-01～DB-08`），Phase 2 套用 Migration 後必須依序執行下列權限加固：

### 1. 角色與擁有者隔離（沿用 `scripts/database/supabase_staging_least_privilege_rls.sql`）

- **DDL 執行角色：** 僅能以 `migration_admin`（或 Staging 維護角色後移轉擁有權給 `migration_admin`）執行 `npx prisma migrate deploy`。
- **Runtime 執行角色：** Render Staging API 僅使用 `app_runtime`（`rolsuper=f, rolcreatedb=f, rolcreaterole=f, rolcanlogin=t, rolbypassrls=f`）。
- **PostgREST 零存取防線：** 對新增 5 張表全數撤銷 `PUBLIC`、`anon`、`authenticated` 所有權限，並強制 `ENABLE ROW LEVEL SECURITY`。

### 2. `EmailDeliveryLog` 雙重 Append-Only 加固（比照 `AuditLog`）

更新 `scripts/database/supabase_staging_least_privilege_rls.sql` 中之 `public.apply_ctk_staging_rls_policies()`，將原本僅針對 `AuditLog` 的 Append-Only 條件擴充為 `IN ('AuditLog', 'EmailDeliveryLog')`：

1. **Table ACL 層：**
   ```sql
   REVOKE UPDATE, DELETE, TRUNCATE ON TABLE public."EmailDeliveryLog" FROM app_runtime;
   ```
2. **RLS Policy 層：**
   - 僅建立 `FOR SELECT TO app_runtime USING (true)` 與 `FOR INSERT TO app_runtime WITH CHECK (true)`，不提供 `UPDATE` / `DELETE` Policy。
3. **其餘 4 張新表（`EmailTemplate`、`NotificationPreference`、`EmailNotification`、`EmailQueue`）：**
   - 啟用 RLS，建立 `app_runtime_rw` Policy 供 `app_runtime` 透過後端 RBAC 與所有權驗證（`req.user.id`）進行受控讀寫；`anon` / `authenticated` 維持零權限。

### 3. Phase 2 Migration 執行後必跑驗證（擴充 `verify-supabase-staging-db.ts`）

Phase 2 套用完成後，除原 `DB-01～DB-08` 須維持 **8/8 PASS** 外，並增驗：
- 業務資料表總數由 `36` 張成長為 `41` 張（含 `_prisma_migrations` 共 42 張），且 **41/41 全部 `rowsecurity = true`**。
- 5 張新表擁有者皆為 `migration_admin`。
- `app_runtime` 對 `EmailDeliveryLog` 執行 `INSERT` / `SELECT` 成功，執行 `UPDATE` / `DELETE` 必定拋出 PostgreSQL `42501 permission denied`（實證雙重 Append-Only）。
- 絕不影響 Production Supabase（`ypibmyfxfhsyfdwxprpi`）。
