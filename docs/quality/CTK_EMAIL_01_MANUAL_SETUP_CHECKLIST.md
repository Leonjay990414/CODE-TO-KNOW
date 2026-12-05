# CTK-EMAIL-01｜帳號擁有者手動設定與部署操作清單（Staging 專用）

- **文件版本：** `v1.0.0`（2026-12-05）
- **適用範圍：** `code-to-know-staging-api` / `code-to-know-staging-web` / `code-to-know-staging`（Supabase Ref：`jgtmtlrckujfkcyoheqy`）
- **最高安全警告：**
  1. 本清單所有操作**僅限 Staging 測試環境**，嚴禁修改 Production（`main`、正式站 `code-to-know-web`、Production Supabase `ypibmyfxfhsyfdwxprpi`）。
  2. **嚴禁將任何密碼、2FA 驗證碼、HMAC Secret、OAuth Client Secret、Refresh Token 或 GAS Web App 完整網址貼到任何聊天視窗或第三方 AI 工具（含 ChatGPT）。**
  3. 所有機密請直接由您本人於本機產生並貼入 **Google Apps Script Script Properties** 與 **Render Dashboard Environment Variables**。

---

## 一、8 步驟手動設定總覽

| 步驟 | 項目 | 操作平台 | 必要性 | 目前狀態 |
|:---:|---|---|:---:|---|
| 1 | Gmail 帳號準備（專用帳號 + 2FA） | Google Account | 必填 | `NEEDS USER ACTION` |
| 2 | Apps Script 專案建立 | Google Apps Script | GAS 路線必填 | `NEEDS USER ACTION` |
| 3 | GAS 程式碼部署（5 支原始碼檔案） | Google Apps Script | GAS 路線必填 | `NEEDS USER ACTION` |
| 4 | Script Properties 設定（6 項屬性） | Google Apps Script | GAS 路線必填 | `NEEDS USER ACTION` |
| 5 | Gmail OAuth 授權（GAS `script.send_mail`；另附選用 Direct Gmail API OAuth 2.0 路徑） | Google OAuth / Google Cloud Console | 必填（依所選路線） | `NEEDS USER ACTION` |
| 6 | GAS Web App 部署（取得 `GAS_WEBHOOK_URL`） | Google Apps Script | GAS 路線必填 | `NEEDS USER ACTION` |
| 7 | Render Staging API 環境變數設定 | Render Dashboard | 必填 | `NEEDS USER ACTION` |
| 8 | 實際郵件測試授權與受控驗收（限白名單 ≤ 10 封） | Staging Admin 介面 / 收件匣 | 必填 | `NEEDS USER ACTION` |

---

## 二、逐步詳細設定規格

### 步驟 1｜Gmail 帳號準備

- **操作平台：** Google Account（`https://accounts.google.com`）
- **具體頁面位置：** `Google 帳戶 → 安全性 → 登入 Google 的方式 → 兩步驟驗證`
- **需要填入的變數名稱：** 無（本步驟產生專用寄件信箱帳號，供後續作為 GAS 執行身分或 `GMAIL_SENDER_EMAIL`）
- **變數來源：** 由專案擁有者自行註冊專用 Staging Gmail（建議與個人日常信箱分離，例如 `ctk.staging.notify@...`）
- **是否為機密：** 帳號密碼、2FA 備用碼皆屬**高度機密**，嚴禁寫入 Git 或貼到聊天室
- **操作內容：**
  1. 建立獨立 Staging 專用 Gmail 帳號。
  2. 啟用 **兩步驟驗證（2-Step Verification）** 並離線妥善保存備用碼。
- **完成後的驗證方式：**
  - 可透過 2FA 正常登入 [https://mail.google.com](https://mail.google.com) 與 [https://script.google.com](https://script.google.com)，且帳號「安全性」頁顯示「兩步驟驗證：已開啟」。

---

### 步驟 2｜Apps Script 專案建立

- **操作平台：** Google Apps Script（`https://script.google.com`）
- **具體頁面位置：** 左上角 `＋ 新專案` → 專案標題列改名 → 左側 `專案設定（齒輪圖示）`
- **需要填入的變數名稱：** 無
- **變數來源：** 專案名稱：`CODE TO KNOW - Email Notification`（說明：`CODE TO KNOW 官方網站郵件通知服務`）
- **是否為機密：** 否
- **操作內容：**
  1. 使用 `codetoknow.notification@gmail.com` 開啟指定建立入口：`https://script.google.com/u/0/home/projects/create?parent=1Y2wIwsAfYlk-5dQgAm-q5zkMmiHkWNesA6yJZa9z9do`。
  2. 將名稱改為 `CODE TO KNOW - Email Notification`。
  3. 開啟左側「**專案設定**」，勾選「**在編輯器中顯示 `appsscript.json` 資訊清單檔案**」。
- **完成後的驗證方式：**
  - 回到編輯器左側「檔案」清單，確認可見 `appsscript.json` 與預設 `Code.gs`。

---

### 步驟 3｜GAS 程式碼部署

- **操作平台：** Google Apps Script 編輯器
- **具體頁面位置：** 左側 `檔案` 清單（使用 `＋` 新增指令碼檔案並貼入本專案 `gas/` 目錄原始碼）
- **需要填入的變數名稱：** 無（程式碼完全零硬編碼機密）
- **變數來源：** 本機專案 `gas/` 目錄下 5 支檔案：
  1. `gas/appsscript.json` → 覆蓋編輯器中的 `appsscript.json`
  2. `gas/Main.gs` → 將預設 `Code.gs` 更名為 `Main.gs` 並貼入
  3. `gas/Security.gs` → 新增檔案 `Security.gs` 並貼入
  4. `gas/Templates.gs` → 新增檔案 `Templates.gs` 並貼入
  5. `gas/Mailer.gs` → 新增檔案 `Mailer.gs` 並貼入
- **是否為機密：** 否（`gas/` 原始碼不含任何密鑰或真實網址）
- **操作內容：**
  1. 逐一貼入上述 5 支檔案內容並按 `Ctrl + S` 儲存全部檔案。
  2. 確認編輯器內無語法錯誤紅字。
- **完成後的驗證方式：**
  - Apps Script 編輯器「檔案」清單顯示 `appsscript.json`、`Main.gs`、`Security.gs`、`Templates.gs`、`Mailer.gs` 共 5 支檔案且可正常儲存。

---

### 步驟 4｜Script Properties 設定

- **操作平台：** Google Apps Script
- **具體頁面位置：** 左側 `專案設定（齒輪圖示）` → 最下方 `指令碼屬性（Script Properties）` → `編輯指令碼屬性` → `新增指令碼屬性`
- **前置動作（本機產生高熵密鑰，切勿貼入任何對話）：**
  ```powershell
  node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
  ```
- **需要填入的變數名稱、來源與機密標記：**

| 變數名稱 | 變數來源 | 是否為機密 | 建議值／說明 |
|---|---|:---:|---|
| `CTK_GAS_HMAC_SECRET` | 本機 `crypto.randomBytes(32).toString('hex')` 產生之 64 字元 hex | **是（機密）** | 須與 Render Staging API 的 `GAS_HMAC_SECRET` **完全一致** |
| `CTK_ENV` | 固定值 | 否 | `staging` |
| `CTK_ALLOWED_ORIGIN` | Render Staging Web 實際 HTTPS 網址（無結尾斜線） | 否 | `https://code-to-know-staging-web.onrender.com` |
| `CTK_SENDER_NAME` | 固定顯示名稱 | 否 | `CODE TO KNOW`（不得顯示 `CHUANG`） |
| `CTK_MANDATORY_RESERVE` | 固定配額緩衝值 | 否 | `15`（剩餘配額 ≤ 15 僅放行必寄安全／交易信） |
| `CTK_TEST_RECIPIENT_ALLOWLIST` | 您指定之測試收件人信箱（逗號分隔） | 建議保密（個資） | 例如 `your-test-inbox@example.com`（強烈建議 Staging 初期設定，防止誤寄） |

- **完成後的驗證方式：**
  - 按下「儲存指令碼屬性」後重新整理「專案設定」頁面，確認 6 個 Key 皆正確存檔，且 `CTK_ALLOWED_ORIGIN` 以 `https://` 開頭、無結尾斜線。

---

### 步驟 5｜Gmail OAuth 授權

本專案同時支援兩種寄信路徑（**Staging 建議優先使用路徑 A：GAS Relay**；若未來改走直接 Gmail REST API 則採路徑 B）：

#### 路徑 A：Apps Script `MailApp` OAuth 授權（主要推薦路徑）
- **操作平台：** Google Apps Script + Google OAuth 同意畫面
- **具體頁面位置：** Apps Script 編輯器工具列 → 選取函式 `getSafeRemainingQuota` → 點選 `執行`（或於步驟 6 部署 Web App 時點擊 `授予存取權`）
- **需要填入的變數名稱：** 無（權限 Scope 已寫入 `gas/appsscript.json`：`https://www.googleapis.com/auth/script.send_mail`）
- **變數來源：** `gas/appsscript.json`
- **是否為機密：** OAuth 授權憑證由 Google 託管於您的帳號內（**機密**，不離開 Google）
- **操作內容：**
  1. 點擊「審查權限」→ 選擇步驟 1 的專用 Gmail 帳號。
  2. 若出現「Google 尚未驗證這個應用程式」畫面（因屬自建未公開腳本），請點選「**進階 → 前往 CODE TO KNOW - Email Notification（不安全）**」→ 確認僅請求「**代表您傳送電子郵件（`script.send_mail`）**」→ 點擊「**允許**」。
- **完成後的驗證方式：**
  - 執行紀錄顯示執行完成無錯誤，且無出現權限拒絕訊息。

#### 路徑 B（選用）：直接 Gmail REST API OAuth 2.0（對應 `EMAIL_PROVIDER=gmail_oauth`）
> 若您僅使用路徑 A（GAS Relay），**可完全略過路徑 B**。
- **操作平台：** Google Cloud Console（`https://console.cloud.google.com`）與 Google OAuth 2.0 Playground（`https://developers.google.com/oauthplayground`）
- **具體頁面位置：**
  1. `API 和服務 → 程式庫`：啟用 **Gmail API**。
  2. `API 和服務 → OAuth 同意畫面`：設定 External / Testing，並將步驟 1 專用 Gmail 加入「測試使用者」。
  3. `API 和服務 → 憑證 → 建立憑證 → OAuth 用戶端 ID（網頁應用程式）`。
  4. 授權 Scope 僅限：`https://www.googleapis.com/auth/gmail.send` 與 `https://www.googleapis.com/auth/gmail.metadata`（或 `gmail.readonly` 僅供 `/profile` 探測）。
- **需要填入的變數名稱、來源與機密標記（填入 Render Staging API）：**

| 變數名稱 | 變數來源 | 是否為機密 |
|---|---|:---:|
| `GMAIL_OAUTH_CLIENT_ID` | Google Cloud Console OAuth 用戶端 ID | 否（識別碼） |
| `GMAIL_OAUTH_CLIENT_SECRET` | Google Cloud Console OAuth 用戶端密鑰 | **是（機密）** |
| `GMAIL_OAUTH_REFRESH_TOKEN` | OAuth 2.0 授權碼交換取得之 Refresh Token | **是（高度機密）** |
| `GMAIL_SENDER_EMAIL` | 唯一指定官方信箱：`codetoknow.notification@gmail.com` | 否 |
| `GMAIL_SENDER_NAME` | `CODE TO KNOW` | 否 |

- **完成後的驗證方式：**
  - 於 Render Staging API 設定完成後，由 Admin 帳號執行 `GET /api/admin/email/status?probeGas=true`，確認 `provider === "GMAIL_OAUTH"` 且 `gasHealth.ok === true`（不會寄出任何信件）。

---

### 步驟 6｜GAS Web App 部署

- **操作平台：** Google Apps Script
- **具體頁面位置：** 右上角 `部署（Deploy）` → `新增部署（New deployment）` → 類型齒輪選擇 `網頁應用程式（Web app）`
- **需要填入的變數名稱：** 無（本步驟**產出** `GAS_WEBHOOK_URL`）
- **變數來源：** 部署完成後畫面顯示的「**網頁應用程式網址**（格式 `https://script.google.com/macros/s/<DEPLOYMENT_ID>/exec`）」
- **是否為機密：** **是（Secret）** — 僅能填入 Render Staging API 後端環境變數，嚴禁放入前端或貼到對話
- **部署欄位設定：**
  - 說明：`CODE TO KNOW 官方網站郵件通知服務`
  - **執行身分（Execute as）：** `我（codetoknow.notification@gmail.com）`
  - **誰可以存取（Who has access）：** `所有人（Anyone）`（Render 後端無瀏覽器登入態所需；安全完全由 `Security.gs` HMAC-SHA256 簽章 + ±300s 時間窗 + 15 分鐘防重放把關）
- **完成後的驗證方式：**
  - 以瀏覽器或本機終端對該網址發送 **未授權 GET 請求**，預期立即收到 JSON：
    ```json
    {"ok":false,"status":"METHOD_NOT_ALLOWED","errorCode":"METHOD_NOT_ALLOWED","retryable":false,"message":"POST with valid signed JSON envelope is required."}
    ```
    （不得出現 Google 登入跳轉頁，亦不得洩漏任何 Secret）。

---

### 步驟 7｜Render Staging API 環境變數設定

- **操作平台：** Render Dashboard（`https://dashboard.render.com`）
- **具體頁面位置：** 進入 `code-to-know-staging-api` 服務 → 左側 `Environment` → `Environment Variables`
- **需要填入的變數名稱、來源與機密標記（以 GAS 路線為準）：**

| 變數名稱 | 變數來源 | 是否為機密 | Staging 設定值 |
|---|---|:---:|---|
| `EMAIL_PROVIDER` | 固定值 | 否 | `gas`（若尚未完成步驟 1–6，先維持 `disabled`） |
| `GAS_WEBHOOK_URL` | 步驟 6 複製之 Web App 網址 | **是（機密）** | `https://script.google.com/macros/s/<YOUR_DEPLOYMENT_ID>/exec` |
| `GAS_HMAC_SECRET` | 步驟 4 本機產生之 64 字元 hex | **是（機密）** | 須與 GAS `CTK_GAS_HMAC_SECRET` 完全一致 |
| `GAS_REQUEST_TIMEOUT_MS` | 固定值 | 否 | `12000` |
| `EMAIL_APP_BASE_URL` | Staging Web 網址 | 否 | `https://code-to-know-staging-web.onrender.com` |
| `EMAIL_DAILY_SOFT_LIMIT` | 固定值 | 否 | `85` |
| `EMAIL_MANDATORY_RESERVE` | 固定值 | 否 | `15` |
| `EMAIL_TEST_RECIPIENT_ALLOWLIST` | 與步驟 4 一致之測試信箱清單 | 建議保密 | `your-test-inbox@example.com`（逗號分隔） |
| `EMAIL_QUEUE_SWEEP_INTERVAL_MS` | 選填（背景重試掃描間隔） | 否 | `0`（停用）或 `300000`（每 5 分鐘補掃一次，亦可在後台手動觸發） |

- **完成後的驗證方式：**
  1. 點擊 `Save, rebuild, and deploy`，待 Render 狀態轉為 `Live`。
  2. 檢查 `GET https://code-to-know-staging-api.onrender.com/api/health` 回傳 `200 healthy`。
  3. 以 Staging Admin 登入前端 → 進入「管理員儀表板 → **郵件通知系統 (CTK-EMAIL-01)**」分頁 → 點擊「**探測郵件閘道健康狀態**」，確認回報 `gasHealth.ok === true` 與 `remainingDailyQuota`（例如 `100`），且畫面／回應不含任何 Secret。

---

### 步驟 8｜實際郵件測試授權與受控驗收

- **操作平台：** Staging Web 管理員儀表板（`https://code-to-know-staging-web.onrender.com/#admin`）＋ 測試收件人信箱
- **具體頁面位置：** `管理員儀表板 → 郵件通知系統 (CTK-EMAIL-01) → 受控測試郵件發送`
- **需要填入的變數名稱：** 無（僅於測試表單輸入步驟 4／步驟 7 白名單內的**本人測試收件信箱**）
- **變數來源：** 專案擁有者本人可控之測試信箱（**嚴禁填寫外部或真實非授權收件人**）
- **是否為機密：** 測試信箱屬個人資料，勿提交 Git
- **驗收測試步驟（總寄送量建議 ≤ 5 封）：**
  1. **受控測試信**：於「郵件通知系統」分頁輸入白名單測試信箱，送出 1 封測試信 → 確認測試信箱收到品牌排版測試信，且下方 Delivery Logs 出現 `ACCEPTED_BY_GAS` 紀錄。
  2. **非白名單攔截測試**：輸入非白名單假信箱（如 `blocked@example.com`）→ 確認後端回傳 `403 TEST_RECIPIENT_NOT_ALLOWLISTED`，不寄出任何信件。
  3. **驗證信與密碼重設閉環（可選）**：以白名單測試信箱註冊 Staging 測試帳號，確認收到 `VERIFY_EMAIL` 並點擊連結完成驗證（`emailVerifiedAt` 更新）；再觸發忘記密碼確認收到 `PASSWORD_RESET` 且不重複寄送兩封。
  4. **緊急止血驗證（備忘）**：若需立即停用寄信，於 Render Staging API 將 `EMAIL_PROVIDER` 改回 `disabled` 即可於 30 秒內全面熔斷。
- **完成後的驗證方式：**
  - 測試收件匣實際收到郵件、連結指向 `https://code-to-know-staging-web.onrender.com/#...`（非 Production）、且 `EmailDeliveryLog` 與 `AuditLog` 皆正確紀錄（Append-Only）。
