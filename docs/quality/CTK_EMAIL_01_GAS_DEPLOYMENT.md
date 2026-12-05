# CTK-EMAIL-01｜Google Apps Script 模組設計與使用者建置部署清單

- **專案代號：** `CTK-EMAIL-01`（TASK 03：專用 Gmail 與 Google Apps Script 系統規格）
- **目前狀態（2026-12-03 更新）：**
  - GAS 可部署原始碼（[`gas/`](file:///c:/Users/user/Documents/CODE-TO-KNOW/gas/README_GAS_DEPLOYMENT.md)：`appsscript.json`、`Main.gs`、`Security.gs`、`Templates.gs`、`Mailer.gs`、`README_GAS_DEPLOYMENT.md`）：**`PASS`（已實作完成並通過 Node VM 跨端簽章／安全實測，零硬編碼 Secret）**
  - 專用 Gmail 帳號：**`NOT STARTED / NEEDS USER ACTION`**
  - Google Apps Script 專案建立、Script Properties 填入與 Web App 雲端部署：**`NOT STARTED / NEEDS USER ACTION`**
- **安全警告：** 帳號建立、2FA 設定、Script Properties 填入與 Web App 授權皆**必須由使用者本人在瀏覽器完成**；**嚴禁在對話中提供 Gmail 密碼、驗證碼、GAS Secret 或 Web App 完整秘密網址**。

---

## 一、GAS 專案檔案與函式模組架構設計（Phase 3 交付原始碼範本）

為保持 GAS 專案清晰、安全且易於稽核，專案固定拆分為 4 個模組（不含任何寫死之 Secret 或真實網址）：

| GAS 檔案 | 核心函式 | 職責說明 |
|---|---|---|
| `Main.gs` | `doPost(e)`、`doGet(e)` | Web App 進入點。`doGet()` 一律回傳靜態 `405 Method Not Allowed` JSON（不洩漏資訊）；`doPost(e)` 依序呼叫驗證、限額檢查、組裝樣板、寄送與回傳標準化 JSON |
| `Security.gs` | `validateRequest(rawBody)`、`verifyHmacSignature(...)`、`checkReplayCache(jobId, nonce)`、`validateRecipient(email)`、`constantTimeEqual(a, b)` | 解析 JSON、驗證版本與環境標籤（`staging`）、校驗 ±300 秒時間窗、檢查 `CacheService` 防重放（15 分鐘 TTL）、以 `Script Properties` 中的 `CTK_GAS_HMAC_SECRET` 執行常數時間 HMAC-SHA256 驗簽，並檢核單一收件人格式與選配測試白名單 |
| `Templates.gs` | `buildEmailTemplate(templateCode, variables, allowedOrigin)`、`escapeHtml(str)`、`sanitizeHeader(str)`、`buildSafeActionUrl(origin, path)` | 依嚴格白名單 `templateCode`（8 種核准樣板）產生符合碼上學 CODE TO KNOW 視覺規範（Warm Ivory `#F5F2EA` / Muted Blue Gray `#526B7B` / Champagne Gold `#BDA77E`）之 HTML 與純文字備援內容；所有動態文字強制跳脫，所有按鈕網址強制鎖定 `allowedOrigin` |
| `Mailer.gs` | `sendNotification(validatedJob)`、`checkQuotaAllowance(isMandatory)`、`recordDeliveryResult(result)`、`handleRetry(err)` | 呼叫 `MailApp.getRemainingDailyQuota()` 檢查必寄保留配額；以 `MailApp.sendEmail({ to, subject, body, htmlBody, name })` 發送；分類可重試／不可重試錯誤並產生不含機密的結構化回傳結果（交由後端寫入 `EmailDeliveryLog` 與管理重試佇列） |

> [!NOTE]
> **關於 `recordDeliveryResult()` 與 `handleRetry()` 的邊界設計：**
> GAS 執行單次 `doPost` 最長逾時且無權直連 Supabase PostgreSQL，因此：
> - GAS 端的 `recordDeliveryResult()` 負責產生標準化結構回執（含 `executionId`、`status`、`remainingDailyQuota`、`processedAt`）並寫入不含收件人明文與 Token 的精簡執行日誌（`console.info` 僅含遮罩信箱與 `jobId`），由 Render Staging API 收到回執後負責持久化寫入 `EmailDeliveryLog`。
> - GAS 端的 `handleRetry()` 負責辨識暫時性失敗（`retryable: true`，如配額保留延後、Google 暫時服務異常）與永久性失敗（`retryable: false`，如無效信箱、簽章錯誤），實際指數退避重試排程由後端持久化 `EmailQueue` 控制，確保與資料庫狀態 100% 一致且不發生重複寄信。

---

## 二、GAS Script Properties 設定規格（零硬編碼）

使用者於 Google Apps Script 專案的 **「專案設定（Project Settings）→ 指令碼屬性（Script Properties）」** 新增以下鍵值（皆由使用者自行輸入，不得提交 Git）：

| Property Key | 必填 | 建議值／格式 | 說明 |
|---|:---:|---|---|
| `CTK_GAS_HMAC_SECRET` | 是 | 64 位隨機十六進位字串（32 bytes） | 與 Render Staging API 的 `GAS_HMAC_SECRET` **完全一致** |
| `CTK_ENV` | 是 | `staging` | 鎖定環境標記，避免環境誤送 |
| `CTK_ALLOWED_ORIGIN` | 是 | `https://code-to-know-staging-web.onrender.com` | 郵件按鈕連結唯一允許之網域（阻斷外部釣魚連結） |
| `CTK_SENDER_NAME` | 是 | `CODE TO KNOW` | 統一對外寄件人顯示名稱（不得顯示 `CHUANG`） |
| `CTK_MANDATORY_RESERVE` | 是 | `15` | 當日剩餘額度 `<= 15` 時，僅放行必寄交易／安全郵件，選配通知延後 |
| `CTK_TEST_RECIPIENT_ALLOWLIST` | 建議（Staging 初期） | 以逗號分隔之測試信箱清單（空白則不限） | Staging 初期驗收防誤寄安全閥，僅允許寄給團隊測試信箱 |

> [!TIP]
> **產生高熵 `GAS_HMAC_SECRET` 指令（請於您本機 PowerShell 自行執行，切勿貼入對話）：**
> ```powershell
> node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
> ```

---

## 三、使用者端操作清單（`NEEDS USER ACTION`）

下列步驟必須由使用者本人在瀏覽器操作完成；完成後**只需回覆「已完成帳號／GAS／Render 設定」**，切勿於對話張貼任何密碼、Secret 或完整 Webhook URL（Webhook URL 與 Secret 直接填入 Render Dashboard 即可）：

### A. 前置條件：完成 Render Staging 服務建立（承接 `STAGING-02`）
- [ ] 於 Render Dashboard 建立 `code-to-know-staging-api`（分支 `develop`、Root `backend`、Health Check `/api/health`）並配置 Supabase Staging `app_runtime` 連線與基礎環境變數（詳見 [`STAGING_01_DEPLOYMENT_READINESS_REPORT.md`](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/quality/STAGING_01_DEPLOYMENT_READINESS_REPORT.md)）。
- [ ] 於 Render Dashboard 建立 `code-to-know-staging-web`（分支 `develop`、Root `frontend`、`VITE_DEMO_MODE=false`、`VITE_API_BASE_URL=https://code-to-know-staging-api.onrender.com/api`）。

### B. 確認唯一指定官方郵件帳號（不可更改）
- [ ] 使用唯一指定官方郵件帳號：**`codetoknow.notification@gmail.com`**（不可改用其他個人 Gmail，亦不可另建第二個寄件帳號）。
- [ ] 確認已開啟 **兩步驟驗證（2-Step Verification / 2FA）**，並妥善離線保存備用碼。
- [ ] 確認 Google 帳號與 Gmail 寄件者顯示名稱已更新為 **`CODE TO KNOW`**（不再顯示舊稱 `CHUANG`）。

### C. 建立並部署 Google Apps Script Web App（於指定 Drive 資料夾入口操作）
- [ ] 使用 `codetoknow.notification@gmail.com` 開啟指定建立入口：`https://script.google.com/u/0/home/projects/create?parent=1Y2wIwsAfYlk-5dQgAm-q5zkMmiHkWNesA6yJZa9z9do`，將專案命名為 **`CODE TO KNOW - Email Notification`**（說明：`CODE TO KNOW 官方網站郵件通知服務`）。
- [ ] 待 Phase 3 交付 4 支 `.gs` 檔案原始碼後，貼入 Apps Script 編輯器並儲存。
- [ ] 於 **專案設定 → 指令碼屬性（Script Properties）** 填入上述 6 項屬性（特別是高熵 `CTK_GAS_HMAC_SECRET` 與 `CTK_ALLOWED_ORIGIN`）。
- [ ] 點選右上角 **「部署（Deploy）→ 新增部署（New deployment）」**：
  - 類型：**網頁應用程式（Web app）**
  - 說明：`CODE TO KNOW 官方網站郵件通知服務`
  - **執行身分（Execute as）：** `我（codetoknow.notification@gmail.com）`
  - **誰可以存取（Who has access）：** `所有人（Anyone）`（必要條件：Render 後端伺服器以無瀏覽器 OAuth 狀態透過 HTTPS POST 呼叫，存取安全由 HMAC-SHA256 簽章 + 防重放機制完全接管）
- [ ] 依畫面完成 Google OAuth 權限同意（授權此專案寄送郵件 `script.send_mail`）。
- [ ] 複製部署產生之 **網頁應用程式網址（`https://script.google.com/macros/s/.../exec`）**，直接填入 Render Staging API 環境變數，**不貼入對話、不寫入 Git**。

### D. Render Staging API 郵件環境變數清單（僅設定於 Render Dashboard）

| 變數名稱 | 是否為 Secret | Staging 設定值 | 說明 |
|---|:---:|---|---|
| `EMAIL_PROVIDER` | 否 | `gas`（Phase 1～4 未接通前維持 `disabled` 或 `console`） | 啟用 `GasEmailProvider` |
| `GAS_WEBHOOK_URL` | **是（Secret）** | `https://script.google.com/macros/s/<deployment-id>/exec` | 僅存 Render Backend，前端絕不可見 |
| `GAS_HMAC_SECRET` | **是（Secret）** | `<與 GAS Script Properties 完全一致之 64 字元 hex>` | HMAC-SHA256 簽章共享金鑰 |
| `GAS_REQUEST_TIMEOUT_MS` | 否 | `12000` | 單次請求 GAS 逾時毫秒數（含 302 Redirect） |
| `EMAIL_APP_BASE_URL` | 否 | `https://code-to-know-staging-web.onrender.com` | 驗證／重設連結所指向之 Staging 前端 Origin |
| `EMAIL_DAILY_SOFT_LIMIT` | 否 | `85` | 後端每日警戒上限（保留 15 封緩衝給必寄交易信） |
| `EMAIL_MANDATORY_RESERVE` | 否 | `15` | 必寄安全／驗證郵件保留配額 |

---

## 四、GAS 版本更新與緊急止血程序

1. **程式碼變更重新部署：** Apps Script 每次修改 `.gs` 後，必須於 **「部署 → 管理部署 → 編輯 → 版本選『新版本』」** 更新既有 Deployment，即可維持同一個 `GAS_WEBHOOK_URL` 不需更改 Render 環境變數。
2. **緊急止血（Kill Switch）：** 若發現異常發信或金鑰疑慮，可於 30 秒內完成雙重止血：
   - 步驟 1：Render Staging API 將 `EMAIL_PROVIDER` 改為 `disabled` 並重啟服務。
   - 步驟 2：Google Apps Script 更改 `CTK_GAS_HMAC_SECRET`（立即讓所有舊簽章失效）或封存該 Web App 部署。
