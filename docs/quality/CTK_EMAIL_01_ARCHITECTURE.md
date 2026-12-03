# CTK-EMAIL-01｜平台郵件通知與 Google Apps Script 整合系統 — 系統架構設計書

- **專案代號：** `CTK-EMAIL-01`（隸屬於 `CTK-CORE-01`）
- **品牌名稱：** 碼上學 CODE TO KNOW（`碼上學，學無止境。` / `Learn Beyond Limits.`）
- **文件版本：** `v1.0.0`（第一階段：現況盤點、架構與安全規格設計）
- **設計日期：** `2026-12-03`
- **目標分支：** `develop`（嚴禁影響正式分支 `main` 與正式站 `code-to-know-web`）
- **目標資料庫：** 既有 Supabase Staging Project（`code-to-know-staging`，Ref：`jgtmtlrckujfkcyoheqy`，不建立第二套資料庫，嚴禁連接或修改 Production Ref：`ypibmyfxfhsyfdwxprpi`）
- **進度基準說明（嚴格獨立，不可混用）：**
  - 原 20 階段基準：`49.166860%`（LOCKED，獨立計算）
  - 原 P10 基準：`8.00%`（LOCKED）
  - `CTK-CORE-01` 整體進度：`UNCALCULATED`（尚無正式權重公式）
- **第一階段執行範圍宣告：** 本文件為第一階段（Phase 1）現況盤點與設計規格，**未執行資料庫 Migration、未修改 Production、未寄送任何真實郵件、未假設 Google 帳號／GAS／Render Staging 已建立**。

---

## 一、TASK 01 既有系統與程式碼完整盤點

### 1. 雲端基礎設施與環境現況（實證基準日：2026-12-03）

| 項目 | 識別資訊 | 目前狀態 | 說明 |
|---|---|---|---|
| Git 工作分支 | `develop` (`7f7d24b1`) | **PASS** | 與 `origin/develop` 同步；`main` 維持 `857ebc87` 未動 |
| Supabase Staging DB | `code-to-know-staging` (`jgtmtlrckujfkcyoheqy`) | **PASS** | Prisma 3/3 Migrations 已套用、36 張業務表 + `_prisma_migrations`、`DB-01～DB-08` **8/8 PASS**、RLS 與 `app_runtime` 最小權限驗證通過 |
| Supabase Production DB | `ypibmyfxfhsyfdwxprpi` | **LOCKED / 禁止存取** | 嚴格隔離，`db-validation.ts` 已具 Production Ref 阻斷防線 |
| Render Staging API | `code-to-know-staging-api` | **NEEDS USER ACTION** | 2026-12-03 實測 HTTP 404，尚未於 Render Dashboard 建立 |
| Render Staging Web | `code-to-know-staging-web` | **NEEDS USER ACTION** | 2026-12-03 實測 HTTP 404，尚未於 Render Dashboard 建立 |
| Render Production Web | `code-to-know-web` | **UNTOUCHED (HTTP 200)** | 正式環境禁止修改 |
| Staging 專用 Gmail 帳號 | 尚未建立 | **NOT STARTED / NEEDS USER ACTION** | 須由使用者親自建立並啟用 2FA，嚴禁於對話提供帳密或驗證碼 |
| Google Apps Script Web App | 尚未建立 | **NOT STARTED / NEEDS USER ACTION** | 須由使用者於專用 Gmail 下建立專案、設定 Script Properties 與部署 |

### 2. 既有後端郵件與認證程式碼盤點（複用優先，避免重複造輪）

| 模組路徑 | 既有能力 | 目前缺口（CTK-EMAIL-01 需補齊） |
|---|---|---|
| [`backend/src/services/email.service.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/services/email.service.ts) | P10 Stage A 已建置 `EmailService`、`DeliveryStatus` 狀態機（`QUEUED \| ACCEPTED \| MOCKED \| SUPPRESSED \| RETRYING \| FAILED \| DISABLED`）、Email 遮罩與反幻覺守衛（防止將 `QUEUED/MOCKED` 誤標為 `DELIVERED`），支援 `sendVerificationEmail`、`sendPasswordResetEmail`、`sendSecurityLoginAlert` | 尚未持久化寫入資料庫（`EmailNotification` / `EmailQueue` / `EmailDeliveryLog`）；尚未支援 `GasEmailProvider` 與其餘 5 類通知情境（教師審核、公告、模擬考／術科提醒、學習任務等） |
| [`backend/src/services/email.provider.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/services/email.provider.ts) | 已定義 `EmailProvider` 介面與 `ConsoleEmailProvider`、`DisabledEmailProvider`、`MockEmailProvider` | 尚未實作 `GasEmailProvider`（HMAC-SHA256 簽章、逾時控制、Quota 解析與標準化錯誤碼） |
| [`backend/src/services/email.templates.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/services/email.templates.ts) | 已實作 `escapeHtml`、`sanitizeUrl`、`sanitizeHeader` 與品牌 HTML 樣板（`#F5F2EA` / `#526B7B` / `#BDA77E`），含驗證信、重設密碼、登入安全警示三種樣板 | 需擴充支援資料庫 `EmailTemplate` 版本對應、GAS 端白名單樣板代碼對齊，以及教師審核、系統公告、測驗／術科與學習任務樣板 |
| [`backend/src/services/emailQueueService.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/services/emailQueueService.ts) | 具備指數退避重試、Dead Letter Queue、退信抑制名單與每日額度 80% 告警邏輯 | **目前為純記憶體（In-Memory）實作**，在 Render Free 服務休眠或重啟時佇列與額度紀錄會完全流失；必須改由 Supabase Staging PostgreSQL 持久化（`EmailQueue` + `EmailDeliveryLog`） |
| [`backend/src/modules/auth/auth.service.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/modules/auth/auth.service.ts) | `register()` 已建立 24 小時 `EmailVerificationToken` 並呼叫 `emailService.sendVerificationEmail()`；`verifyEmail()` 已具單次原子認領與 `EMAIL_VERIFIED` 稽核；`requestPasswordReset()` 已具防列舉回應、1 小時 `PasswordResetToken` 與 `emailService.sendPasswordResetEmail()`；`resetPassword()` 已會撤銷全部 Session | 尚缺「重新寄送驗證信」端點（`POST /api/auth/resend-verification` 含冷卻限流）；`resetPassword()` / `changePassword()` 成功後尚未寄送密碼變更安全通知；註冊流程尚未與非阻塞持久佇列整合 |
| [`backend/prisma/schema.prisma`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/prisma/schema.prisma) | 既有 36 張業務表，已含 `User`（含 `emailVerifiedAt`、`status`）、`EmailVerificationToken`、`PasswordResetToken`、`Announcement`、`AnnouncementRead`、`AuditLog` | 尚無 `EmailTemplate`、`NotificationPreference`、`EmailNotification`、`EmailQueue`、`EmailDeliveryLog` 等 5 張郵件持久化資料表 |
| [`backend/tests/email-*.test.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/tests/email-service.test.ts) | 已有 4 個 P10 離線單元測試套件（`email-service`、`email-queue`、`email-templates`、`email-mock-transport`）全數包含於 39 套件 / 514 項 PASS 測試內 | 尚未涵蓋 GAS 簽章驗證、DB 持久佇列、通知偏好過濾、API RBAC/IDOR 與 Staging 實機測試 |
| [`frontend/src/components/NotificationCenterModal.tsx`](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/NotificationCenterModal.tsx) | 已有站內通知中心彈窗，但目前由 `frontend/src/utils/notificationStorage.ts` 讀寫 `localStorage` | Phase 4 需銜接後端 `/api/notifications/*` 與通知偏好設定介面，以及「重新寄送驗證信」與「忘記密碼」回饋狀態 |

---

## 二、端對端系統架構設計

### 1. 模組分層原則（嚴格分離前端、後端、資料庫與 GAS 權責）

1. **Frontend（Render Staging Web：`code-to-know-staging-web`）**
   - **禁止直接呼叫 Google Apps Script Web App URL**，亦不得包含任何 `GAS_WEBHOOK_URL` 或 `GAS_HMAC_SECRET`。
   - 僅能透過已驗證 Session + CSRF Token 呼叫 Render Staging API（`/api/auth/*`、`/api/notifications/*`、`/api/admin/email/*`）。
2. **Backend API（Render Staging API：`code-to-know-staging-api`）**
   - 統一由 `EmailService` 作為單一發信入口，封裝：
     - **偏好與強制性判定（Preference Gate）**：必寄安全／認證郵件一律放行；選配學習／公告郵件依 `NotificationPreference` 判定是否抑制（`SUPPRESSED`）。
     - **冪等去重（Idempotency Gate）**：透過 `dedupeKey` 防止重複點擊或重送造成多封重複郵件。
     - **持久佇列（Persistent Queue）**：寫入 `EmailNotification` 與 `EmailQueue`（`app_runtime` 權限），確保 Render 休眠或短暫網路中斷不遺失任務。
     - **額度防線（Quota Guard）**：根據近期 `EmailDeliveryLog` 與 GAS 回報之 `remainingDailyQuota`，實作「免費 Gmail 100 封／日保留機制」（保留安全緩衝給必寄交易信）。
     - **簽章傳輸層（`GasEmailProvider`）**：以 HMAC-SHA256 簽章 + `timestamp` + `jobId` + `nonce` 透過 HTTPS POST 呼叫 GAS Web App。
     - **不可變寄送稽核（`EmailDeliveryLog`）**：每次嘗試皆以 Append-Only 寫入結果（`ACCEPTED_BY_GAS`、`RETRY_SCHEDULED`、`QUOTA_EXCEEDED`、`FAILED` 等）。
3. **Database（既有 Supabase Staging PostgreSQL）**
   - 沿用既有 `code-to-know-staging` 資料庫、TLS 憑證驗證（`prod-supabase-ca.crt` + `rejectUnauthorized: true`）、`migration_admin`（DDL）與 `app_runtime`（最小 DML + RLS）分離模型。
4. **GAS Relay（專用 Gmail + Google Apps Script Web App）**
   - 僅作為「受簽章保護的受控寄信閘道」，不做業務授權判斷，亦不直接連線資料庫。
   - 驗證簽章、時間窗（±300 秒）、防重放（`CacheService` 15 分鐘快取 `jobId`/`nonce`）、收件人格式、樣板白名單後，透過 `MailApp.sendEmail()` 寄出並回傳 JSON 結果與 `MailApp.getRemainingDailyQuota()`。

### 2. 端對端資料流架構圖

```mermaid
flowchart LR
    U["使用者瀏覽器 (Staging Web)"] -->|"HTTPS + Session Cookie + XSRF"| API["Render Staging API (Express)"]
    API -->|"1. 業務觸發 (Auth / Teacher / Admin / Exam)"| ES["EmailService (偏好檢查 + 去重 + 額度守衛)"]
    ES -->|"2. 建立通知與佇列 (app_runtime)"| DB["Supabase Staging PostgreSQL (EmailNotification / EmailQueue)"]
    ES -->|"3. 排程/即時派送 (Worker / Dispatcher)"| GP["GasEmailProvider (HMAC-SHA256 簽章 + jobId + nonce)"]
    GP -->|"4. HTTPS POST (JSON Body Signed)"| GAS["Google Apps Script Web App (doPost)"]
    GAS -->|"5. 驗簽 + 防重放 + 樣板白名單 + 額度檢查"| GMAIL["專用 Gmail (MailApp.sendEmail)"]
    GMAIL -->|"6. 郵件投遞"| INBOX["收件者信箱"]
    GAS -->|"7. 回傳 executionId + remainingDailyQuota + status"| GP
    GP -->|"8. Append-Only 寫入 EmailDeliveryLog + 更新 Queue"| DB
```

---

## 三、TASK 04 平台郵件通知情境分類與優先級規劃

系統嚴格區分「**必寄交易／安全郵件（Mandatory Transactional）**」與「**使用者可設定選配通知（Optional Configurable）**」：

| 優先級 | 情境代碼 (`templateCode`) | 通知情境 | 類別 | 必寄／選配 | 觸發來源 | 冪等去重鍵設計 (`dedupeKey`) | 敏感資料防護 |
|:---:|---|---|---|---|---|---|---|
| **P0** | `VERIFY_EMAIL` | 註冊 Email 驗證信 / 重新寄送驗證信 | `EMAIL_VERIFICATION` | **必寄（不可關閉）** | `auth.service.register`、`resendVerification` | `verify:{userId}:{tokenId}` | DB `payloadJson` **不存明文 Token**，僅於派送瞬間組裝驗證連結 |
| **P0** | `PASSWORD_RESET` | 忘記密碼重設郵件 | `PASSWORD_RESET` | **必寄（不可關閉）** | `auth.service.requestPasswordReset` | `pwreset:{userId}:{tokenId}` | DB `payloadJson` **不存明文 Token**；API 回應維持防帳號列舉 |
| **P0** | `SECURITY_ALERT` | 密碼已變更／異常登入安全提醒 | `SECURITY_ALERT` | **必寄（不可關閉）** | `auth.service.resetPassword`、`changePassword`、異常登入偵測 | `sec:{userId}:{eventType}:{hourBucket}` | 僅含時間、裝置摘要與遮罩 IP，不含 Session Token |
| **P1** | `TEACHER_APPLICATION_SUBMITTED` | 教師申請已送出回執（寄給申請者） | `TEACHER_REVIEW` | **必寄（不可關閉）** | 教師申請模組提交成功 | `tapp_sub:{applicationId}` | 僅含申請編號與審核狀態 |
| **P1** | `TEACHER_REVIEW_RESULT` | 教師審核通過／退回結果通知 | `TEACHER_REVIEW` | **必寄（不可關閉）** | Admin 審核核准或退回 | `tapp_rev:{applicationId}:{status}` | 退回理由經跳脫處理，限制長度 ≤ 500 字 |
| **P2** | `SYSTEM_ANNOUNCEMENT` | 系統重要公告通知 | `SYSTEM_ANNOUNCEMENT` | **選配**（受 `emailAnnouncement` 與靜音控制） | Admin 發布勾選寄信之 `Announcement` | `ann:{announcementId}:{userId}` | 僅含公告標題、摘要與站內連結，不傳原始 HTML |
| **P2** | `EXAM_PRACTICAL_REMINDER` | 模擬考／術科任務／班級作業提醒 | `EXAM_REMINDER` / `PRACTICAL_REMINDER` | **選配**（受 `emailExamReminder` / `emailPracticalReminder` 控制） | 教師發布作業或系統排程提醒 | `rem:{resourceType}:{resourceId}:{userId}` | 嚴格驗證班級成員資格，防 IDOR 越權寄送 |
| **P3** | `LEARNING_TASK` | 個人化學習進度與每週任務摘要 | `LEARNING_TASK` | **選配**（受 `emailLearningTask` 控制） | 學習歷程排程摘要 | `learn:{userId}:{isoWeek}` | 低優先級，額度不足時優先降級延後 |

> [!IMPORTANT]
> **免費 Gmail 每日額度保護策略（100 封／日上限）：**
> 消費型 `@gmail.com` 帳號透過 Google Apps Script `MailApp` 每日寄送上限通常為 **100 位收件人／日**（Google Workspace 帳號為 1,500 位／日）。因此本系統設計三段式水位保護：
> 1. **0～70%（正常水位）：** P0～P3 正常派送。
> 2. **70%～85%（警戒水位）：** 發出系統告警紀錄，暫停 P3 批次摘要，僅放行 P0～P2。
> 3. **> 85% 或 `remainingDailyQuota <= 15`（必寄保留水位）：** 僅放行 **P0（驗證、重設密碼、安全通知）與 P1（教師審核）**；P2／P3 自動延後至下一個額度週期（`nextRetryAt`），避免選配公告耗盡認證信額度。

---

## 四、後端 API 介面規劃（Phase 3 實作範圍，Phase 1 僅定案契約）

所有端點皆受現有 `requireAuth`、DB-backed HttpOnly Session、CSRF Double-Submit Cookie（`X-CSRF-Token`）與 `requireRoles` 保護：

| 端點 | 允許角色 | 用途 | 安全與防濫用規則 |
|---|---|---|---|
| `POST /api/auth/resend-verification` | `STUDENT` / `TEACHER` / `ADMIN`（已登入未驗證） | 重新寄送 Email 驗證信 | 每帳號 60 秒冷卻 + 每日最多 3 次；立即使舊未用驗證 Token 失效並產生新 Token |
| `GET /api/notifications/preferences` | 已登入本人 | 查詢個人通知偏好設定 | 僅能存取 `req.user.id`，回傳可選項目與必寄項目唯讀鎖定標記 |
| `PATCH /api/notifications/preferences` | 已登入本人 | 更新個人通知偏好（公告／模考／術科／學習任務／全域靜音） | Zod 白名單驗證；忽略前端偽造之 `userId`（`rejectForgedOwnerFields`）；必寄類別不可關閉 |
| `GET /api/notifications/history` | 已登入本人 | 查詢本人近 30 天郵件通知紀錄（遮罩後摘要） | 僅回傳 `userId === req.user.id`，絕不回傳明文 Token 或原始 Payload |
| `GET /api/admin/email/status` | `ADMIN` | 檢視郵件系統健康狀態、佇列積壓數、近期 `remainingDailyQuota` 與失敗統計 | 嚴格 `requireRoles('ADMIN')`；絕不回傳 `GAS_WEBHOOK_URL` 或 `GAS_HMAC_SECRET` |
| `GET /api/admin/email/logs` | `ADMIN` | 分頁查詢 `EmailDeliveryLog` 與 `EmailNotification` 狀態 | 僅支援遮罩 Email 搜尋與狀態篩選，強制 `limit <= 100` |
| `POST /api/admin/email/test-send` | `ADMIN` | 於 Staging 觸發單筆受控測試郵件（僅允許寄送至管理員本人驗證信箱或白名單測試信箱） | 受每分鐘頻率限制 + `AuditLog` 稽核紀錄 + 白名單收件人驗證 |
| `POST /api/admin/email/retry/:notificationId` | `ADMIN` | 手動重試 `FAILED` / `DEAD_LETTER` 通知 | 禁止重試已含過期一次性驗證 Token 之舊紀錄；寫入 `AuditLog` |

---

## 五、整合依賴分析與分階段實作路線圖

### 1. 關鍵前置依賴鏈

```mermaid
flowchart TD
    S0["既有完成：Supabase Staging DB 8/8 PASS (jgtmtlrckujfkcyoheqy)"] --> P1["Phase 1 (本次)：盤點 + 5份設計規格書 + 登記簿更新"]
    P1 --> U1["前置使用者動作 A：建立 Render Staging API + Web (STAGING-02)"]
    P1 --> U2["前置使用者動作 B：建立專用 Gmail (2FA) + GAS Web App + Script Properties"]
    P1 --> P2["Phase 2 (待核准)：Prisma Additive Migration + Staging RLS 同步 (EmailDeliveryLog Append-Only)"]
    P2 --> P3["Phase 3 (待核准)：後端 GasEmailProvider + DB Queue + Notification API + 單元/安全測試"]
    P3 --> P4["Phase 4 (待核准)：前端驗證信重送 / 忘記密碼回饋 / 通知偏好設定 UI + RWD 驗證"]
    U1 --> P5["Phase 5 (待核准)：Staging 雲端整合與受控真實測試信驗收 (TASK 05 + 06)"]
    U2 --> P5
    P4 --> P5
```

### 2. 分階段執行路線圖與現況狀態（2026-12-03 實作更新）

| 階段 | 對應任務 | 內容摘要 | 前置依賴 | 目前狀態 |
|---|---|---|---|---|
| **Phase 1** | `TASK 01` + `TASK 02~05 (設計)` | 現況盤點、5 份設計規格書與登記簿建檔 | 無 | **PASS** |
| **Phase 2（程式碼）** | `TASK 02 (Schema / SQL)` | `schema.prisma` 新增 5 表 + 4 Enum、產出純增量 Migration SQL、更新 Staging RLS 腳本（`EmailDeliveryLog` 雙重 Append-Only）、更新 `ownership.ts`（41 模型）並通過 `prisma validate/generate` | Phase 1 完成 | **PASS（程式碼與 SQL 就緒）／ 雲端套用 `NEEDS USER ACTION`** |
| **Phase 3（後端＋GAS）** | `TASK 03` + `TASK 04 (後端)` | 實作 `gas-signing.ts`、`gas-email.provider.ts`、`persistent-email.service.ts`、`/api/notifications/*`、`/api/admin/email/*`、`/api/auth/resend-verification`、業務掛鉤與 `gas/` 6 支可部署原始碼，全量 43 套件 / 539 項離線測試 PASS | Phase 2 程式碼完成 | **PASS（程式碼與 VM/單元實測完成）／ GAS 雲端部署 `NEEDS USER ACTION`** |
| **Phase 4（前端）** | `TASK 04 (前端)` | 升級 `NotificationCenterModal`（雲端清單、未讀同步、已讀／全部已讀、通知偏好面板、Email 驗證狀態與 60s 冷卻重送）、`Navbar` 未讀同步與 `api.ts` 串接，`tsc && vite build` PASS 且 `dist` 零 GAS 機密洩漏 | Phase 3 完成 | **PASS（建置與靜態隔離完成）／ 雲端實機 RWD 驗收待 Staging 上線** |
| **Phase 5（雲端整合）** | `TASK 05` + `TASK 06` | 套用 Supabase Staging Migration + RLS、部署專用 Gmail & GAS Web App、部署 Render Staging API/Web 並設定環境變數、執行受控真實測試信（限白名單 ≤ 10 封）與三角色整合驗收 | 使用者完成雲端操作與核准 | **NEEDS USER ACTION / NOT STARTED** |

---

## 六、風險與限制揭露

1. **Render Free 方案休眠特性：** Render Free Web Service 閒置 15 分鐘會進入休眠，純記憶體排程或背景 `setInterval` 可能中斷。解法：所有寄信任務必須在 API 回應前先寫入 PostgreSQL `EmailNotification` + `EmailQueue`，並採「交易後立即非同步觸發派送 + 啟動／請求時補掃到期重試佇列（bounded batch）」雙保險設計。
2. **Gmail 寄信速率與每日額度上限：** 免費 `@gmail.com` 帳號每日配額僅 100 封且不適合大量行銷群發。本系統嚴格定位為「教育平台交易與重點學習通知」，批次公告須受節流與必寄配額保留機制約束；未來正式環境高併發階段可透過既有 `EmailProvider` 介面無縫切換至專屬網域 SMTP / Resend / SES（無須改動業務層）。
3. **一次性 Token 絕對不入佇列明文欄位：** `EmailVerificationToken` 與 `PasswordResetToken` 在 DB 僅存 SHA-256 Hash；`EmailNotification.payloadJson` 嚴禁保存原始 Token，驗證信與重設信在建立當下立即以記憶體暫時傳遞組裝簽章請求並記錄狀態，過期或失敗時僅引導使用者重新申請新 Token，避免資料庫外洩導致帳號接管風險。
