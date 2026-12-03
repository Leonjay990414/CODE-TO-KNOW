# CTK-EMAIL-01｜平台郵件通知與 Google Apps Script 整合系統 — 測試計畫與驗收報告（Phase 1 腳手架）

- **專案代號：** `CTK-EMAIL-01`（TASK 05：整合與安全測試規劃）
- **文件狀態：** **Phase 1 測試計畫定案（所有新增 `CTK-EMAIL-01` 測試項目誠實標記為 `NOT STARTED`，尚未執行任何真實郵件寄送或資料庫 Migration）**
- **既有前置回歸基準（非本次新測，僅作既有基線引用）：**
  - 後端既有離線全量測試（2026-12-03 基準）：**39 套件 / 514 項測試 PASS**（含既有 P10 Stage A 4 個離線郵件基礎套件：`email-service.test.ts`、`email-queue.test.ts`、`email-templates.test.ts`、`email-mock-transport.test.ts`）。
  - Supabase Staging 資料庫基礎驗收（`DB-01～DB-08`）：**8/8 PASS**（36 張既有業務表）。

---

## 一、11 大必填測試領域驗收矩陣（TASK 05）

| 編號 | 測試類別 | 對應層級 | 核心驗證目標與通過標準（Pass Criteria） | 目前狀態 | 執行階段 |
|---|---|---|---|---|---|
| **EM-01** | **資料庫 Migration 與 RLS 測試** | Staging DB + PG17 整合 | 1. 增量 Migration 套用後共 41 張業務表全數啟用 RLS（`rowsecurity=true`），擁有者為 `migration_admin`。<br>2. `anon`/`authenticated` 對 5 張新表皆零權限。<br>3. `app_runtime` 對 `EmailDeliveryLog` 可 `INSERT`/`SELECT`，但 `UPDATE`/`DELETE` 必拋 `42501`（雙重 Append-Only）。<br>4. 原 `DB-01～DB-08` 維持 8/8 PASS | **NOT STARTED** | Phase 2 |
| **EM-02** | **GAS HMAC 簽章驗證測試** | 單元 + GAS 實機 | 1. 合法 `v1` HMAC-SHA256 簽章請求通過驗證。<br>2. 竄改 `payload` 任一字元、修改 `timestamp` 或使用錯誤 Secret 必被拒絕（`INVALID_SIGNATURE`，不寄信）。<br>3. 超過 ±300 秒時間窗請求必被拒絕（`TIMESTAMP_OUT_OF_WINDOW`） | **NOT STARTED** | Phase 3 / 5 |
| **EM-03** | **未授權請求攔截與前端隔離測試** | 單元 + API + 靜態掃描 | 1. 缺少簽章、GET 呼叫 GAS Web App 一律被拒。<br>2. 檢查前端建置產物（`frontend/dist`）零出現 `GAS_WEBHOOK_URL`、`GAS_HMAC_SECRET` 或 `script.google.com`。<br>3. 未登入呼叫 `/api/notifications/*` 回 `401`；學生呼叫 `/api/admin/email/*` 回 `403` | **NOT STARTED** | Phase 3 / 4 |
| **EM-04** | **重複請求（防重放與冪等）測試** | 單元 + DB + GAS | 1. 同一組 `jobId`/`nonce` 15 分鐘內第二次送至 GAS，必回傳 `REPLAY_DETECTED` 且只寄出 1 封。<br>2. 相同業務 `dedupeKey` 併發寫入 `EmailNotification` 觸發唯一鍵保護，不產生重複佇列任務 | **NOT STARTED** | Phase 3 / 5 |
| **EM-05** | **註冊 Email 驗證信與重送流程測試** | API + Staging 受控實測 | 1. 註冊成功後寫入 `EmailVerificationToken`（僅 Hash）、建立 `EmailNotification`（`payloadJson` 無明文 Token）並受理寄出。<br>2. 使用者點擊驗證連結成功將 `emailVerifiedAt` 寫入並記 `EMAIL_VERIFIED`；同一連結重複使用回 `400`。<br>3. `POST /api/auth/resend-verification` 遵守 60 秒冷卻與每日上限，舊 Token 立即失效 | **NOT STARTED** | Phase 3 / 5 |
| **EM-06** | **忘記密碼重設郵件流程測試** | API + Staging 受控實測 | 1. 不存在／停用信箱請求皆回傳一致防列舉訊息且不寄信。<br>2. 合法帳號產生 1 小時 `PasswordResetToken`（僅 Hash）並寄出重設信。<br>3. 完成重設後撤銷所有既有 Session，並觸發必寄 `SECURITY_ALERT` 通知 | **NOT STARTED** | Phase 3 / 5 |
| **EM-07** | **通知偏好設定與必寄豁免測試** | API + 單元 | 1. 學生關閉 `emailAnnouncement` 或開啟 `isGloballyMuted=true` 後，系統公告通知記為 `SUPPRESSED` 且不送 GAS。<br>2. 即使開啟全域靜音，必寄類別（`VERIFY_EMAIL`、`PASSWORD_RESET`、`SECURITY_ALERT`、`TEACHER_REVIEW`）仍強制派送。<br>3. 嘗試帶入他人 `userId` 更新偏好（IDOR）被後端忽略或拒絕 | **NOT STARTED** | Phase 3 / 4 |
| **EM-08** | **郵件佇列重試與 Dead Letter 測試** | 單元 + DB 整合 | 1. 模擬 GAS HTTP 503 / 逾時（12s）後，`EmailQueue` 狀態轉 `RETRYING` 並依指數退避（+1m / +5m / +15m）排程，寫入 `EmailDeliveryLog`（`RETRY_SCHEDULED`）。<br>2. 達 `maxAttempts=3` 後轉 `DEAD_LETTER`，不再無限重試。<br>3. 永久錯誤（`INVALID_RECIPIENT` / `INVALID_SIGNATURE`）不重試 | **NOT STARTED** | Phase 3 |
| **EM-09** | **HTML / Header / 連結注入防禦測試** | 單元 + GAS | 1. 測試 `displayName` 含 `<script>alert(1)</script>`、`Subject` 含 `\r\nBcc:evil@x.com`、`actionPath` 含 `https://evil.phish` 或 `javascript:alert(1)`。<br>2. 確認雙端皆完整跳脫／清除控制字元／阻斷非白名單 Origin，且 GAS 拒絕非白名單 `templateCode` | **NOT STARTED** | Phase 3 / 5 |
| **EM-10** | **寄送紀錄、反幻覺狀態與 Gmail 額度保護測試** | 單元 + DB + GAS | 1. 每次嘗試皆留下不可變 `EmailDeliveryLog`（含 `gasExecutionId` 與 `remainingDailyQuota`），且狀態誠實標為 `SENT_TO_GAS`（非未經實證的 `DELIVERED`）。<br>2. 模擬 `remainingDailyQuota <= 15` 時，選配通知回傳 `QUOTA_RESERVED_DEFERRED` 延後，P0 必寄驗證信仍可寄出。<br>3. 確認 API 與日誌輸出信箱皆經遮罩處理 | **NOT STARTED** | Phase 3 / 5 |
| **EM-11** | **Staging 雲端前後端三角色整合與 RWD 驗收** | Render Staging + Chrome CDP | 1. Render Staging API `/api/health` 與 `/api/admin/email/status` 正常回報。<br>2. 學生／教師／管理員三角色於 Staging Web 實測驗證信、忘記密碼、教師審核通知、偏好設定與管理端查詢。<br>3. 新增前端通知偏好 UI 通過 10 視口（320px～1920px）0px 水平溢出實測。<br>4. Production（`main` / `code-to-know-web` / `ypibmyfxfhsyfdwxprpi`）零影響確認 | **NOT STARTED**（受 `STAGING-02` 與專用 Gmail/GAS 前置條件阻擋） | Phase 4 / 5 |

---

## 二、受控真實測試郵件安全規則（僅限 Phase 5 執行）

1. **Phase 1～4 嚴禁寄送任何真實郵件**：所有開發與單元測試均使用既有 `MockEmailProvider` / 本地 Mock HTTP Server。
2. **Phase 5 受控實測規則**：
   - 僅於使用者確認 Render Staging API/Web 與專用 Gmail/GAS 部署完成，並設定 `CTK_TEST_RECIPIENT_ALLOWLIST`（僅包含團隊自有測試信箱）後執行。
   - 實測寄信總量控制在 **≤ 10 封**（避免消耗免費 Gmail 每日 100 封配額）。
   - 實測結果、脫敏後之 `EmailDeliveryLog` 證據與通過時間將逐項回填本報告並更新狀態為 `PASS` 或 `FAIL`。

---

## 三、Phase 1 測試紀錄摘要（2026-12-03）

| 測試項目 | 結果 | 備註 |
|---|---|---|
| Phase 1 設計規格完整性審查（架構／DB／安全／GAS／測試 5 份文件） | **PASS** | 僅文件產出，未動程式碼、未跑 Migration、未寄真信 |
| `EM-01` ～ `EM-11`（`CTK-EMAIL-01` 實作與整合測試） | **NOT STARTED** | 待 Phase 1 核准後依 Phase 2～5 序貫執行 |
| 既有後端離線回歸基準（39 套件 / 514 項測試） | **PASS（既有基準）** | Phase 1 未修改程式碼，沿用 `7f7d24b1` 驗證基準 |
| Production 隔離保護確認 | **PASS** | `main`、`code-to-know-web`、`ypibmyfxfhsyfdwxprpi` 均零變更 |
