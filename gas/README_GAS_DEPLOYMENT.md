# CTK-EMAIL-01｜Google Apps Script（GAS）部署與維運手冊

本目錄包含 **碼上學 CODE TO KNOW** Staging 郵件派送閘道（GAS Relay）之完整可部署原始碼，**不含任何密碼、Token、Secret 或真實 Webhook 網址**。

---

## 一、檔案清單

| 檔案 | 用途 |
|---|---|
| `appsscript.json` | Apps Script 專案設定（V8 Runtime、`Asia/Taipei`、最小權限 `script.send_mail` 與 `userinfo.email`） |
| `Main.gs` | `doPost(e)` 與 `doGet(e)` 進入點；支援簽章健康檢查（`action: 'health'`）與寄信（`action: 'send'`），透傳 `retryable` 狀態 |
| `Security.gs` | `v1` HMAC-SHA256 驗簽、常數時間比對、±300 秒時間窗、Fail-Closed 指定寄件帳號驗證（`codetoknow.notification@gmail.com`）、`LockService` 保護之 `CacheService` 15 分鐘防重放、單一收件人與測試白名單校驗 |
| `Templates.gs` | 8 種白名單樣板渲染、HTML 跳脫、標頭 CRLF 清理、`CTK_ALLOWED_ORIGIN` 連結鎖定（禁止任意外部網址或原始 HTML） |
| `Mailer.gs` | `MailApp.getRemainingDailyQuota()` 必寄配額保留防線、`MailApp.sendEmail()`、結構化回傳與可重試錯誤分類 |

---

## 二、建立與部署步驟（須由使用者親自於瀏覽器完成）

### 步驟 1：使用唯一指定 Gmail 帳號登入（不可更改）
1. 統一使用唯一指定郵件帳號：**`codetoknow.notification@gmail.com`**（不可改用其他個人 Gmail，亦不可另建第二個寄件帳號）。
2. 確認此帳號已開啟兩步驟驗證（2FA），且切勿於任何聊天視窗、程式碼或文件提供密碼或驗證碼。

### 步驟 2：使用指定 Google Drive 資料夾入口建立 GAS 專案並貼入原始碼
1. 先確認瀏覽器僅登入 **`codetoknow.notification@gmail.com`**，再開啟指定建立入口（不可更換 Drive 資料夾、不可重複建專案）：
   `https://script.google.com/u/0/home/projects/create?parent=1Y2wIwsAfYlk-5dQgAm-q5zkMmiHkWNesA6yJZa9z9do`
2. 將專案命名為 `CODE TO KNOW - Email Notification`（專案說明：`CODE TO KNOW 官方網站郵件通知服務`）。
3. 開啟左側「**專案設定（齒輪圖示）**」，勾選「**在編輯器中顯示 `appsscript.json` 資訊清單檔案**」。
4. 回到編輯器：
   - 將預設 `Code.gs` 更名為 `Main.gs` 並貼入 `gas/Main.gs`。
   - 新增檔案 `Security.gs`、`Templates.gs`、`Mailer.gs`，分別貼入對應原始碼。
   - 開啟 `appsscript.json` 並以 `gas/appsscript.json` 內容覆蓋。
   - 按 `Ctrl+S` 全部儲存。

### 步驟 3：產生高熵 Secret 並設定 Script Properties
1. 於您本機 PowerShell 產生 64 位十六進位亂數（**切勿貼入對話或提交 Git**）：
   ```powershell
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```
2. 於 Apps Script「**專案設定 → 指令碼屬性（Script Properties）**」逐項新增：

| Property Key | 必填 | 設定值 | 說明 |
|---|:---:|---|---|
| `CTK_GAS_HMAC_SECRET` | 是 | 剛產生的 64 字元 hex | 須與 Render Staging API 的 `GAS_HMAC_SECRET` 完全一致 |
| `CTK_ENV` | 是（Fail-Closed） | `staging` | 缺失或無效直接拒寄（`INVALID_CTK_ENV`） |
| `CTK_ALLOWED_ORIGIN` | 是（Fail-Closed） | `https://code-to-know-staging-web.onrender.com` | 驗證／重設連結唯一允許網域；Staging 明確阻擋 Production Origin |
| `CTK_SENDER_NAME` | 是 | `CODE TO KNOW` | 統一對外寄件人顯示名稱（不得顯示 `CHUANG`） |
| `CTK_EXPECTED_SENDER_EMAIL` | 是（固定值） | `codetoknow.notification@gmail.com` | Fail-Closed 驗證 GAS 執行身分為指定唯一寄件帳號 |
| `CTK_MANDATORY_RESERVE` | 是 | `15` | 剩餘額度 `<= 15` 時僅放行必寄交易／安全郵件 |
| `CTK_TEST_RECIPIENT_ALLOWLIST` | **Staging 必填（Fail-Closed）** | `your-test@example.com`（逗號分隔） | Staging 留空將全面阻斷寄信（`STAGING_ALLOWLIST_REQUIRED`） |

### 步驟 4：部署為 Web App 並完成 OAuth 授權
1. 點選右上角「**部署（Deploy）→ 新增部署（New deployment）**」。
2. 類型選擇「**網頁應用程式（Web app）**」：
   - 說明：`CTK-EMAIL-01｜Staging 郵件通知服務`
   - **執行身分（Execute as）：** `我（Me，codetoknow.notification@gmail.com）`
   - **誰可以存取（Who has access）：** `所有人（Anyone）`（後端伺服器對伺服器呼叫必需；**絕不把 Anyone 當成安全驗證**，所有請求均強制經由 `Security.gs` 的 HMAC-SHA256 簽章 + 防重放 + 白名單把關）
3. 點選「**部署**」→「**授予存取權**」→ 完成 Google OAuth 同意畫面授權（`script.send_mail`）。
4. 複製部署產生的「**網頁應用程式網址**（`https://script.google.com/macros/s/.../exec`）」，直接填入 Render Staging API 的 `GAS_WEBHOOK_URL` Secret 欄位。

---

## 三、部署後驗證方式

1. **未授權 GET 探測（應回傳 `METHOD_NOT_ALLOWED`）：**
   瀏覽器開啟或 `curl` 該 Web App URL，預期收到 JSON：
   `{"ok":false,"status":"METHOD_NOT_ALLOWED","errorCode":"METHOD_NOT_ALLOWED",...}`（不洩漏任何 Secret）。
2. **已簽章健康檢查（透過 Render Staging API 管理端點）：**
   登入 Staging Admin 後呼叫 `GET /api/admin/email/status?probeGas=true`，確認 `gasHealth.ok === true` 且回報 `remainingDailyQuota`（例如 `100`）。
3. **受控測試信（限白名單收件人，總量 ≤ 10 封）：**
   呼叫 `POST /api/admin/email/test-send` 並確認測試信箱收到品牌排版測試信且 `EmailDeliveryLog` 留下 `ACCEPTED_BY_GAS` 紀錄。

---

## 四、緊急止血（Kill Switch）與更新版本

- **更新程式碼不換網址：** 修改 `.gs` 後請選「**部署 → 管理部署 → 編輯 → 版本：新版本**」，可沿用相同 `GAS_WEBHOOK_URL`。
- **30 秒緊急止血：** 於 Render Staging API 將 `EMAIL_PROVIDER` 改為 `disabled`（立即停止派送），並於 GAS Script Properties 更換 `CTK_GAS_HMAC_SECRET`（立即讓舊簽章全面失效）。
