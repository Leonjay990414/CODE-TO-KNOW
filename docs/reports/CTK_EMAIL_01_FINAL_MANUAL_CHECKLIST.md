# CTK-EMAIL-01｜唯一整合人工操作與部署驗收清單（Staging 專用）

> [!CAUTION]
> **最高安全與品牌／帳號鎖定規範：**
> 1. **正式統一品牌：** 品牌名稱 **`碼上學｜CODE TO KNOW`**｜英文名稱 **`CODE TO KNOW`**｜郵件寄件顯示名稱 **`CODE TO KNOW`**（不再以 `CHUANG` 作為對外品牌）。
> 2. **唯一指定官方通知信箱（不可更改、不可新建第二帳號）：** `codetoknow.notification@gmail.com`。
> 3. **唯一指定 GAS 專案名稱與說明：**
>    - 專案名稱：`CODE TO KNOW - Email Notification`
>    - 專案／部署說明：`CODE TO KNOW 官方網站郵件通知服務`
> 4. **唯一指定 GAS 專案建立入口（不可更換 Drive 資料夾、不可重複建立）：**
>    `https://script.google.com/u/0/home/projects/create?parent=1Y2wIwsAfYlk-5dQgAm-q5zkMmiHkWNesA6yJZa9z9do`
> 5. **僅限 Staging 環境：** 嚴禁連接或修改 Production（`main`、`code-to-know-web`、Production Supabase `ypibmyfxfhsyfdwxprpi`）。
> 6. **零密鑰外洩原則：** 嚴禁在任何聊天視窗、Git 或截圖中貼出密碼、2FA 驗證碼、`GAS_HMAC_SECRET`、`GAS_WEBHOOK_URL`、OAuth Client Secret 或 Refresh Token。

---

## 步驟 0｜Google 帳號、Gmail 與 OAuth 品牌名稱統一更新（移除 `CHUANG` 舊稱）

> [!IMPORTANT]
> 本步驟僅變更**顯示品牌名稱**為 `CODE TO KNOW`；**絕對不要更改電子郵件地址 `codetoknow.notification@gmail.com`、不要建立新 Gmail 帳號、不要更換 Google Drive 資料夾，也不要刪除或重建既有的 OAuth Client／憑證**（修改顯示名稱不會破壞既有 OAuth 授權或 GAS 串接）。

| 檢查項目 | 操作平台與具體路徑 | 檢查與修改動作 | 目標值 | 完成後驗證方式 |
|---|---|---|---|---|
| **0-1. Google 帳號顯示名稱** | `https://myaccount.google.com` → 左側「**個人資訊**」→「**基本資訊**」→「**名稱**」 | 以 `codetoknow.notification@gmail.com` 登入檢查；若仍顯示 `CHUANG`，請改為 **`CODE TO KNOW`**（名字填 `CODE TO KNOW`，姓氏留空或依欄位規則填寫 `CODE` / `TO KNOW`）並儲存 | `CODE TO KNOW` | 重新整理 Google 帳戶頁，頭像旁顯示名稱已更新為 `CODE TO KNOW`（信箱仍為 `codetoknow.notification@gmail.com`） |
| **0-2. Gmail 寄件者顯示名稱** | `https://mail.google.com` → 右上角「**設定（齒輪）**」→「**查看所有設定**」→「**帳戶和匯入**」→「**選擇寄件地址**」→ `codetoknow.notification@gmail.com` 旁的「**編輯資訊**」 | 若名稱欄位仍為 `CHUANG` 或「使用 Google 帳戶中的名稱（CHUANG）」，改選自訂名稱並填入 **`CODE TO KNOW`**，點擊「**儲存變更**」 | `CODE TO KNOW` | 該列顯示為 `CODE TO KNOW <codetoknow.notification@gmail.com>`，且步驟 10 收到的測試信寄件人顯示為 `CODE TO KNOW` |
| **0-3. Google OAuth 同意畫面品牌名稱（選用／若有建立 GCP OAuth 專案）** | `https://console.cloud.google.com` →「**API 和服務**」→「**OAuth 同意畫面**」（或「**Google Auth Platform → 品牌設定**」） | 檢查「**應用程式名稱（App name）**」與使用者支援信箱；若應用程式名稱仍為 `CHUANG`，僅將名稱更新為 **`CODE TO KNOW`**（支援信箱保持 `codetoknow.notification@gmail.com`）並儲存；**切勿重設或刪除既有 OAuth 用戶端 ID／密鑰** | `CODE TO KNOW` | OAuth 授權畫面頂端顯示「`CODE TO KNOW` 想要存取您的 Google 帳戶」，且無出現 `CHUANG` |

---

## 步驟 1｜GAS 專案建立入口

- **操作平台：** Google Apps Script（連結至指定 Google Drive 資料夾 `1Y2wIwsAfYlk-5dQgAm-q5zkMmiHkWNesA6yJZa9z9do`）
- **指定入口網址（直接開啟，勿另開其他資料夾）：**
  `https://script.google.com/u/0/home/projects/create?parent=1Y2wIwsAfYlk-5dQgAm-q5zkMmiHkWNesA6yJZa9z9do`
- **操作要求：**
  1. 先完成步驟 0 與步驟 2 確認瀏覽器登入身分後，再點開上方連結。
  2. 將專案命名為：**`CODE TO KNOW - Email Notification`**。
  3. 專案說明（於部署與專案資訊填入）：**`CODE TO KNOW 官方網站郵件通知服務`**。
  4. 若該指定 Drive 資料夾內**已存在**先前建立的郵件通知 GAS 專案，請直接開啟該專案將名稱改為 `CODE TO KNOW - Email Notification` 並更新原始碼，**不要建立第二份重複專案**。
- **驗證方式：** 在 Apps Script 左上角點擊專案名稱旁的資料夾圖示，確認專案位於指定 Drive 資料夾內、名稱為 `CODE TO KNOW - Email Notification` 且僅有一份。

---

## 步驟 2｜指定 Gmail 登入確認

- **操作平台：** Google 瀏覽器右上角帳號頭像 / Google Account（`https://accounts.google.com`）
- **指定帳號（唯一允許）：** `codetoknow.notification@gmail.com`
- **操作要求：**
  1. 建議開啟無痕視窗或獨立 Chrome 設定檔，**僅登入 `codetoknow.notification@gmail.com`**（避免瀏覽器 `/u/0/` 多帳號混淆而誤以個人 Gmail 建立或部署 GAS）。
  2. 確認 `codetoknow.notification@gmail.com` 已啟用 **兩步驟驗證（2FA）**。
  3. 程式碼安全保護：`gas/Security.gs` 內建 `CTK_DESIGNATED_SENDER_EMAIL = 'codetoknow.notification@gmail.com'` 檢查；若誤用其他 Gmail 帳號部署，GAS 執行時會自動回傳 `SENDER_ACCOUNT_MISMATCH` 並阻斷寄信。
- **驗證方式：** 在 Apps Script 編輯器右上角點擊帳號頭像，確認顯示 `codetoknow.notification@gmail.com`。

---

## 步驟 3｜GAS 原始碼貼上／匯入方式

- **操作平台：** Google Apps Script 編輯器
- **前置設定：**
  1. 點擊左側選單「**專案設定（齒輪圖示）**」。
  2. 勾選「**在編輯器中顯示 `appsscript.json` 資訊清單檔案**」。
- **逐檔貼入本專案 `gas/` 目錄下 5 支原始碼（完全零硬編碼機密）：**

| 編輯器檔案名稱 | 本專案對應原始碼檔案 | 操作動作 |
|---|---|---|
| `appsscript.json` | `gas/appsscript.json` | 全選覆蓋（設定 V8、`Asia/Taipei`、最小 OAuth Scope `script.send_mail` 與 `userinfo.email`） |
| `Main.gs` | `gas/Main.gs` | 將預設 `Code.gs` 重新命名為 `Main.gs` 後全選貼入 |
| `Security.gs` | `gas/Security.gs` | 點擊「檔案」旁 `＋ → 指令碼`，命名 `Security`（系統自動加 `.gs`）後貼入 |
| `Templates.gs` | `gas/Templates.gs` | 點擊 `＋ → 指令碼`，命名 `Templates` 後貼入 |
| `Mailer.gs` | `gas/Mailer.gs` | 點擊 `＋ → 指令碼`，命名 `Mailer` 後貼入 |

- **驗證方式：** 按 `Ctrl + S` 儲存所有檔案，確認左側清單正好有 `appsscript.json`、`Main.gs`、`Security.gs`、`Templates.gs`、`Mailer.gs` 共 5 檔且無語法紅字。

---

## 步驟 4｜Script Properties 完整設定表

- **操作平台：** Google Apps Script → 左側「**專案設定（齒輪圖示）**」→ 最下方「**指令碼屬性（Script Properties）**」→「**編輯指令碼屬性**」
- **本機產生 64 字元高熵共享密鑰（於您本機 PowerShell 執行，切勿貼到聊天室）：**
  ```powershell
  node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
  ```
- **必須填入之 Script Properties（100% 對應 `gas/Security.gs` 實際讀取鍵名）：**

| Property Key | 必填 | 是否為機密 | 來源與設定值 | 用途說明 |
|---|:---:|:---:|---|---|
| `CTK_GAS_HMAC_SECRET` | **是** | **是（機密）** | 上方本機指令產生之 64 字元 hex | 與 Render Staging API 的 `GAS_HMAC_SECRET` **必須完全一致** |
| `CTK_ENV` | **是（Fail-Closed）** | 否 | `staging` | 鎖定環境標記；缺失、空白或非 `staging`/`production` 立即拒絕（`INVALID_CTK_ENV`） |
| `CTK_ALLOWED_ORIGIN` | **是（Fail-Closed）** | 否 | `https://code-to-know-staging-web.onrender.com` | 驗證／重設連結唯一允許網域（無結尾斜線）；`CTK_ENV=staging` 時明確阻擋 Production Origin（`PRODUCTION_ORIGIN_BLOCKED_IN_STAGING`） |
| `CTK_SENDER_NAME` | **是** | 否 | `CODE TO KNOW` | 收件匣顯示之統一對外寄件人名稱（嚴禁顯示 `CHUANG`） |
| `CTK_EXPECTED_SENDER_EMAIL` | **是（固定值）** | 否 | `codetoknow.notification@gmail.com` | 驗證 GAS 執行身分為指定唯一帳號，無法驗證或誤用他帳號自動 Fail-Closed 拒絕 |
| `CTK_MANDATORY_RESERVE` | **是** | 否 | `15` | 當日剩餘額度 ≤ 15 時僅放行必寄驗證／重設／安全／教師審核信 |
| `CTK_TEST_RECIPIENT_ALLOWLIST` | **Staging 必填（Fail-Closed）** | 建議保密 | 您的測試收件信箱（逗號分隔，不可留空） | `CTK_ENV=staging` 時**空白即全面拒寄（`STAGING_ALLOWLIST_REQUIRED`）**，僅放行白名單收件人 |
| `CTK_GAS_HMAC_SECRET_PREVIOUS` | 選填（僅輪替金鑰時使用） | **是（機密）** | 留空 | 未來零停機輪替密鑰時暫放舊密鑰 |

- **驗證方式：** 點擊「儲存指令碼屬性」後重新整理頁面，確認所有必填 Key 已保存，且 `CTK_ALLOWED_ORIGIN` 以 `https://` 開頭、無結尾斜線。

---

## 步驟 5｜Gmail OAuth 授權步驟

### A. 主要路線：Apps Script `MailApp` OAuth 授權（對應 `EMAIL_PROVIDER=gas`）
- **操作平台：** Google Apps Script 編輯器 + Google OAuth 同意畫面
- **操作步驟：**
  1. 在 Apps Script 編輯器上方函式下拉選單選擇 `getSafeRemainingQuota`（位於 `Mailer.gs`），點擊「**執行**」（或於步驟 6 部署時按「授予存取權」）。
  2. 跳出「需要授權」→ 點選「**審查權限**」。
  3. 確認選擇帳號為 **`codetoknow.notification@gmail.com`**。
  4. 若出現「Google 尚未驗證這個應用程式」（自建私人腳本正常現象）→ 點選「**進階**」→ 點選「**前往 CODE TO KNOW - Email Notification（不安全）**」（授權畫面應顯示 `CODE TO KNOW - Email Notification`，不可顯示 `CHUANG`）。
  5. 核對僅請求最小權限：`代表您傳送電子郵件（https://www.googleapis.com/auth/script.send_mail）` 與 `查看您的主要 Google 帳戶電子郵件地址（https://www.googleapis.com/auth/userinfo.email，供 Fail-Closed 驗證執行身分為 codetoknow.notification@gmail.com）` → 點擊「**允許**」。
- **驗證方式：** 編輯器下方「執行紀錄」顯示「執行已完成」且無權限錯誤。

### B. 選用路線：直接 Gmail REST API OAuth 2.0（僅當未來改用 `EMAIL_PROVIDER=gmail_oauth` 時才需操作）
> 若採用主要路線 A（GAS Relay），**可完全略過此小節**。
- **操作平台：** Google Cloud Console（以 `codetoknow.notification@gmail.com` 登入）
- **步驟摘要：** 啟用 Gmail API → 設定 OAuth 同意畫面（加入 `codetoknow.notification@gmail.com` 為測試使用者）→ 建立 OAuth 用戶端 ID → 僅授權 `gmail.send` 與 `gmail.metadata` 並取得 Refresh Token → 直接填入 Render Staging API 的 `GMAIL_OAUTH_CLIENT_ID`、`GMAIL_OAUTH_CLIENT_SECRET`、`GMAIL_OAUTH_REFRESH_TOKEN`、`GMAIL_SENDER_EMAIL=codetoknow.notification@gmail.com`。

---

## 步驟 6｜GAS Web App 部署設定

- **操作平台：** Google Apps Script 編輯器
- **具體頁面位置：** 右上角「**部署（Deploy）**」→「**新增部署（New deployment）**」→ 類型齒輪選「**網頁應用程式（Web app）**」
- **欄位設定：**
  - **說明（Description）：** `CTK-EMAIL-01｜Staging 郵件通知服務`
  - **環境（Environment）：** `Staging`（對應 Script Property `CTK_ENV=staging`）
  - **執行身分（Execute as）：** `我（Me，codetoknow.notification@gmail.com）`
  - **誰可以存取（Who has access）：** `所有人（Anyone）`（後端伺服器對伺服器呼叫必需；**絕不把 Anyone 當成安全驗證**，所有 POST 請求仍強制經過 `Security.gs` 的 `v1` HMAC-SHA256 + ±300s 時間窗 + LockService／CacheService 防重放 + 指定帳號鎖定 + Origin 與白名單檢核）
- **後續更新提醒：** 未來修改 `.gs` 程式時，請用「**部署 → 管理部署 → 編輯 → 版本：新版本**」以沿用同一網址。
- **驗證方式：** 部署完成視窗顯示狀態為作用中且執行身分為 `codetoknow.notification@gmail.com`。

---

## 步驟 7｜部署後需要複製的 URL

- **來源位置：** 步驟 6 部署完成視窗中的「**網頁應用程式 → 網址**」
- **格式範例：** `https://script.google.com/macros/s/<DEPLOYMENT_ID>/exec`
- **機密與安全規則：**
  - 此 URL 屬 **Secret**，請直接複製貼入步驟 8 的 Render Staging API `GAS_WEBHOOK_URL` 欄位。
  - **嚴禁貼入聊天視窗、嚴禁寫入前端程式碼、嚴禁提交 Git。**
- **立即驗證（未授權 GET 探測）：**
  以瀏覽器開啟或於本機執行：
  ```powershell
  curl.exe -s "<您剛複製的_GAS_WEB_APP_URL>"
  ```
  **預期結果（必須回傳 JSON，不可跳轉 Google 登入頁）：**
  ```json
  {"ok":false,"status":"METHOD_NOT_ALLOWED","errorCode":"METHOD_NOT_ALLOWED","retryable":false,"message":"POST with valid signed JSON envelope is required."}
  ```

---

## 步驟 8｜Render Staging 環境變數設定表

- **操作平台：** Render Dashboard（`https://dashboard.render.com`）
- **具體頁面位置：** `code-to-know-staging-api` 服務 → 左側「**Environment**」→「**Environment Variables**」
- **嚴格隔離確認：** 切勿開啟或修改 Production 服務；`code-to-know-staging-web` **不需要、也禁止**填入任何 GAS／Gmail 變數。
- **完整環境變數對照表（100% 對齊 `backend/src/config/env.ts` 實際變數名稱）：**

| 變數名稱（精確鍵名） | 必填 | 是否為機密 | Staging 設定值／來源 | 用途說明 |
|---|:---:|:---:|---|---|
| `EMAIL_PROVIDER` | **是** | 否 | `gas`（未完成步驟 1–7 前維持 `disabled`） | 切換啟用 `GasEmailProvider`（停用止血請改回 `disabled`） |
| `GAS_ENVIRONMENT` | **是（Fail-Closed）** | 否 | `staging` | **明確環境標籤，禁止依 `NODE_ENV` 推導**；缺漏時後端直接啟動 Fail-Closed（停用寄信） |
| `EMAIL_FROM` | **是（Fail-Closed）** | 否 | `codetoknow.notification@gmail.com` | 指定官方寄件信箱（`env.ts` 與 `email.provider.ts` 啟動 Fail-Closed 檢核，非指定值即自動停用寄信） |
| `GAS_EXPECTED_SENDER_EMAIL` | 選填（對齊鎖定） | 否 | `codetoknow.notification@gmail.com` | 後端預期 GAS 寄件者檢查變數（若設定則必須等於 `codetoknow.notification@gmail.com`） |
| `GMAIL_SENDER_NAME` | **是（Fail-Closed）** | 否 | `CODE TO KNOW` | 統一對外寄件人顯示名稱（`env.ts` / `email.provider.ts` 嚴格阻斷非 `CODE TO KNOW` 或 `CHUANG`） |
| `GAS_WEBHOOK_URL` | **是** | **是（機密）** | 步驟 7 複製之 GAS Web App URL | 後端呼叫 GAS Relay 之 HTTPS 端點 |
| `GAS_HMAC_SECRET` | **是** | **是（機密）** | 步驟 4 本機產生之 64 字元 hex | 必須與 GAS `CTK_GAS_HMAC_SECRET` 完全一致 |
| `GAS_REQUEST_TIMEOUT_MS` | 建議明填 | 否 | `12000` | 單次請求 GAS 逾時毫秒數（預設 `12000`） |
| `EMAIL_APP_BASE_URL` | **是** | 否 | `https://code-to-know-staging-web.onrender.com` | 驗證／重設連結所指向之 Staging 前端 Origin（Staging 明確阻擋 Production Origin） |
| `EMAIL_DAILY_SOFT_LIMIT` | 建議明填 | 否 | `85` | 後端每日警戒上限（預設 `85`） |
| `EMAIL_MANDATORY_RESERVE` | 建議明填 | 否 | `15` | 必寄安全／驗證郵件保留額度（預設 `15`） |
| `EMAIL_TEST_RECIPIENT_ALLOWLIST` | **Staging 必填（Fail-Closed）** | 建議保密 | 與步驟 4 一致之測試收件信箱（逗號分隔，不可留空） | Staging 空白時後端啟動 Fail-Closed（`STAGING_ALLOWLIST_REQUIRED`）全面阻斷寄信 |
| `EMAIL_QUEUE_SWEEP_INTERVAL_MS` | 選填 | 否 | `0`（手動觸發）或 `300000`（每 5 分鐘補掃到期佇列） | 控制背景自動補掃重試間隔（單位毫秒） |

> **部署前本機自動檢查（BATCH 05）：** 在正式切換 `EMAIL_PROVIDER=gas` 前，請於專案根目錄執行 `npm --prefix backend run verify:email:predeploy`（透過本機暫時環境變數，切勿把密鑰貼進聊天室）完成 10 項部署前自動檢核。

- **套用方式：** 確認填入無誤後點擊「**Save, rebuild, and deploy**」，等待 `code-to-know-staging-api` 狀態轉為 `Live`（與最新 `origin/develop` SHA 一致）。
- **前置確認（資料庫 Migration）：** 部署最新 `develop` 至 Staging（`jgtmtlrckujfkcyoheqy`）前，請確認 Staging DB 已執行 **`npx prisma migrate deploy`** 套用全部遷移（包含 Migration #4 郵件模組、Migration #6 `CTK-RESOURCE-01` 與 Migration #7 `CTK-ADMIN-01`），並依 [`scripts/database/supabase_staging_least_privilege_rls.sql`](file:///c:/Users/user/Documents/CODE-TO-KNOW/scripts/database/supabase_staging_least_privilege_rls.sql) 完成最小權限 RLS 與 Append-Only 同步。

---

## 步驟 9｜測試收件者設定

- **防誤寄雙重鎖定原則：**
  1. 在 GAS Script Properties 的 `CTK_TEST_RECIPIENT_ALLOWLIST` 與 Render Staging API 的 `EMAIL_TEST_RECIPIENT_ALLOWLIST` 填入**相同且僅限您本人可控的測試收件信箱**（例如您個人測驗用信箱，多筆以英文逗號 `,` 分隔、無空白）。
  2. **嚴禁**在 Staging 測試階段輸入任何真實外部使用者、學生或未授權收件人之信箱。
  3. 雙重防線確保即使發生操作失誤，非白名單收件人會在後端與 GAS 兩端同時遭到攔截（`RECIPIENT_NOT_IN_TEST_ALLOWLIST`），零外寄風險。

---

## 步驟 10｜最終寄信驗證方式

完成步驟 1–9 且 `code-to-know-staging-api` 上線為 `Live` 後，依下列順序執行 4 項受控驗收（總測試寄信量建議 ≤ 5 封）：

1. **驗證 1｜API 健康與無密鑰洩漏：**
   開啟 `https://code-to-know-staging-api.onrender.com/api/health`，確認 HTTP `200` 且 `status: "healthy"`、`database.status: "connected"`。
2. **驗證 2｜簽章健康探測（零寄信）：**
   以 Staging Admin 登入 `https://code-to-know-staging-web.onrender.com/#admin` → 切換至「**郵件通知系統 (CTK-EMAIL-01)**」分頁 → 點擊「**探測郵件閘道健康狀態**」。
   - **預期結果：** `provider: "GAS_GMAIL"`、`gasHealth.ok === true`、`service === "CODE TO KNOW - Email Notification"`、`senderName === "CODE TO KNOW"`、`designatedSenderEmail === "codetoknow.notification@gmail.com"`、`senderAccountVerified === true`，並顯示 `remainingDailyQuota`（例如 `100`）。
3. **驗證 3｜非白名單攔截測試：**
   於同頁「受控測試郵件發送」輸入非白名單假信箱（如 `blocked@example.com`）送出 → **預期結果：** 後端回傳 `403 TEST_RECIPIENT_NOT_ALLOWLISTED`，不寄出任何信件。
4. **驗證 4｜白名單受控真實收件驗證：**
   於「受控測試郵件發送」輸入步驟 9 設定的本人白名單測試信箱送出 1 封測試信：
   - **預期結果：**
     - 收件匣收到寄件人為 **`CODE TO KNOW <codetoknow.notification@gmail.com>`** 的品牌排版測試信（確認寄件人名稱、主旨、內文與頁尾皆顯示 `CODE TO KNOW`／`碼上學｜CODE TO KNOW`，完全不出現 `CHUANG`）。
     - 信內按鈕連結指向 `https://code-to-know-staging-web.onrender.com/...`（絕非 Production）。
     - 管理員面板「不可變郵件發送與錯誤紀錄」顯示 `ACCEPTED_BY_GAS`、`gasExecutionId` 與扣減後的 `remainingDailyQuota`。
   - **進階閉環驗證（可選）：** 以白名單測試信箱註冊 Staging 帳號並觸發驗證信與忘記密碼，確認各僅收到 **1 封**（無重複寄送）且點擊連結可完成驗證／重設。
5. **緊急止血備忘（30 秒熔斷）：** 若驗收發現任何異常，於 Render Staging API 將 `EMAIL_PROVIDER` 改回 `disabled` 即可立即停止全部外部寄信。
