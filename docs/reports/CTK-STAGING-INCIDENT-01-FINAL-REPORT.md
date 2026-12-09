# CTK-STAGING-INCIDENT-01｜Staging 登入逾時與 HTML 唯讀預覽異常診斷修復報告

- **執行日期**：2026-12-09
- **工作分支**：`develop`（修補前遠端基線 `46bb7b3646dbc0262434a35dd2e18805b091c81f` → 程式碼修補提交：`6d8057e4a177bcd1843d4caba1d330e5625cab98`）
- **Staging 前端**：`https://code-to-know-staging-web.onrender.com`
- **Staging API**：`https://code-to-know-staging-api.onrender.com`

---

## 一、兩大故障之真正根因（Root Cause Analysis）

### 1. 登入等待超過 10 秒後顯示連線失敗（`BLOCKED` 於線上基礎設施 + 前端/後端程式碼已修補 `PASS`）

1. **雲端 Staging API 實際服務無回應／冷啟動逾時（線上實測證據）**：
   - 於本任務實測 `https://code-to-know-staging-api.onrender.com/api/health` 與根路徑 `/`：DNS 解析與 TCP+TLS 握手於 `35ms` 內完成，但隨後伺服器無回應逾 `70,000ms`（`TimeoutError`），且在無頭瀏覽器開啟 Staging 頁面的網路攔截中收到 **HTTP 503** Render 黑底啟動畫面（`INCOMING HTTP REQUEST DETECTED ... SERVICE WAKING UP ...`）。
   - 當 Render 邊緣代理回傳 HTTP `503` 喚醒頁給跨網域前端 `code-to-know-staging-web.onrender.com` 時，該代理回應未附帶 CORS `Access-Control-Allow-Origin` 標頭，瀏覽器會直接阻斷並拋出 `TypeError: Failed to fetch`（前端顯示連線失敗）。
2. **前端 CSRF 預取缺乏超時控制與喚醒頁辨識（[`frontend/src/services/api.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/services/api.ts#L112-L280)）**：
   - 登入請求 `POST /api/auth/login` 在啟動 `request()` 的 45 秒 `AbortController` **之前**，會先呼叫 `getCsrfToken()` 請求 `GET /api/auth/csrf-token`，而原版 `getCsrfToken()` **完全沒有 `AbortController` 超時機制**。
   - 一旦 API 連線卡死，瀏覽器會在進入 `POST /api/auth/login` 前先卡死數十秒至底層 TCP timeout；若 `getCsrfToken()` 收到 `503` 或非 JSON 回應，原程式碼僅印出警告後仍繼續等待第二次 `45_000ms` 逾時。
3. **後端 PostgreSQL 連線池缺乏連線與查詢超時上限（[`backend/src/config/database.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/config/database.ts#L61-L78)）**：
   - `new pg.Pool(poolConfig)` 原先未設定 `connectionTimeoutMillis`（`node-postgres` 預設為 `0`＝無限期等待）、`idleTimeoutMillis`、`query_timeout` 與 `statement_timeout`。若雲端 Supabase Free Tier 休眠、網路阻斷或 Pooler 卡住，`/api/health` 及 `/api/auth/login` 查詢將永久掛起直至代理強制斷線。

---

### 2. 教材中心 HTML 唯讀預覽（`index.html`、`main.html` 等子頁面）顯示 Render 啟動畫面

1. **預設預覽路徑未驗證即直接掛載冷啟動中的後端 API（[`frontend/src/components/resources/PracticalAnswerPreviewPanel.tsx`](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/resources/PracticalAnswerPreviewPanel.tsx#L38-L165)）**：
   - 原版在非 Demo 模式將 `sourceMode` 預設為 `'api'`，使 `<IsolatedHtmlPreviewPane>` 於元件初次渲染、**尚未等待** `verifyEntryEndpoint()` 完成前，即把 `<iframe src>` 指向 `https://code-to-know-staging-api.onrender.com/api/resources/preview/answer/1/index.html`（及所有子頁按鈕 `subUrl`）。
   - 當 Staging API 處於休眠或回傳 `503` Render 喚醒畫面時，該 503 HTML 直接被 `<iframe src>` 渲染成黑底 Render 啟動畫面（如本次重現截圖 `staging_incident_preview_probe.png` 所見）。
2. **`IsolatedHtmlPreviewPane` 在 `loadStatus === 'loading'` 期間仍掛載 `<iframe>`（[`frontend/src/components/common/IsolatedHtmlPreviewPane.tsx`](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/common/IsolatedHtmlPreviewPane.tsx#L180-L215)）**：
   - 即使外層正在檢查預覽端點，元件仍提前渲染 `<iframe>`，導致瞬間載入 503 錯誤畫面。
3. **`verifyEntryEndpoint()` 缺少超時中斷與 Render 喚醒頁／SPA 回退特徵過濾**：
   - 原版 `fetch(apiPreviewUrl)` 沒有 `AbortController`，且只要 `resp.ok` 就放行，未檢查 `Content-Type: text/html` 及排除 `SERVICE WAKING UP`、`INCOMING HTTP REQUEST DETECTED`、`<div id="root">` 等錯誤 HTML。
   - **事實補充**：針對 `hindex` 關鍵字，已於全域 `frontend/src`、`backend/src`、`frontend/public/practical` 及 `backend/data/practical-ref` 搜尋確認專案內無 `hindex.html` 檔案，判定為提報文字中對 `index.html` 之誤植；而 Staging 前端網站本身已完整部署五大題組共 120 個靜態官方原版答案檔於 `/practical/104301`～`/practical/104305`（實測 HTTP `200 text/html`）。
4. **程式碼檢視器與工作區的原版預覽連結亦未優先使用同源靜態鏡像（[`frontend/src/components/resources/PracticalCodeExplorerPanel.tsx`](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/resources/PracticalCodeExplorerPanel.tsx#L243-L249)、[`frontend/src/components/resources/PracticalResourcesWorkspace.tsx`](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/resources/PracticalResourcesWorkspace.tsx#L127-L133)）**：
   - 原版僅在整個程式碼包請求失敗時才退回 `./practical/...`，使「原版參考解答」仍直接連往後端 `/api/resources/preview/...`。

---

## 二、故障發生的完整請求流程

```text
[修復前 Staging HTML 預覽]
使用者開啟 #resources/practical/1 -> 切換至「標準答案即時預覽」
  └─> PracticalAnswerPreviewPanel 預設 sourceMode = 'api'
  └─> IsolatedHtmlPreviewPane 未等驗證即建立 <iframe src="https://code-to-know-staging-api.onrender.com/api/resources/preview/answer/1/index.html">
  └─> Render Staging API 尚未喚醒 / 無回應 -> Edge Proxy 回傳 HTTP 503 text/html（Render SERVICE WAKING UP 畫面）
  └─> <iframe> 直接顯示 Render 黑底啟動畫面；切換 index.html / main.html 等所有子頁面亦指向同一個冷啟動 API URL，全部顯示 Render 畫面。

[修復前 Staging 登入]
使用者輸入帳密點擊登入
  └─> api.ts request('/auth/login') 先呼叫 await getCsrfToken()（無 AbortController 超時）
  └─> GET https://code-to-know-staging-api.onrender.com/api/auth/csrf-token
      ├─ 若 API TCP/TLS 握手後掛死 -> 等待超過 10~60 秒直至網路逾時失敗
      └─ 若 Render 回傳跨網域 503 HTML（無 CORS 標頭）-> Chrome 拋出 Failed to fetch -> 顯示通用連線失敗
```

---

## 三、本次實際修改的檔案與程式碼位置

| 檔案 | 修改重點 | 狀態 |
|---|---|---|
| [`backend/src/config/database.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/config/database.ts#L65-L76) | 為 `pg.Pool` 新增 `connectionTimeoutMillis`（Formal `8000ms` / Local `5000ms`）、`idleTimeoutMillis: 20000`、`max` 連線數上限、`query_timeout: 15000`、`statement_timeout: 15000`，避免資料庫不可達時 `/api/health` 與查詢永久卡死。 | PASS |
| [`frontend/src/services/api.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/services/api.ts#L133-L295) | 1. 為 `getCsrfToken()` 補上 `8,000ms` `AbortController` 超時與 `HTTP 503` / 錯誤分類（`SERVICE_WAKING_UP`、`REQUEST_TIMEOUT`、`NETWORK_ERROR`）。<br>2. 當預取 CSRF 已逾時或收到 503 時立即回傳明確錯誤，不再接續空等第二輪 45 秒。<br>3. `/auth/*` 請求超時調整為 `12,000ms`（其餘 `25,000ms`），且可辨識 Render 503 喚醒 HTML 回應並給予可行動提示。 | PASS |
| [`frontend/src/components/resources/PracticalAnswerPreviewPanel.tsx`](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/resources/PracticalAnswerPreviewPanel.tsx#L38-L195) | 1. `answer`（官方原版答案）優先驗證並使用同源靜態安全鏡像（`/practical/10430x/answer/...`），在嚴格 `CSP sandbox`（不含 `allow-same-origin`）下隔離載入，徹底消除後端喚醒依賴。<br>2. `teaching`（教學勘誤對照版）以 `4,000ms` `AbortController` 先行驗證 `apiPreviewUrl`，嚴格檢查 `text/html` 並拒絕 `<div id="root">` 與 Render `SERVICE WAKING UP` / `INCOMING HTTP REQUEST DETECTED` HTML，失敗或 503 時自動安全降級至同源靜態鏡像。<br>3. 僅於 `loadStatus === 'ready'` 後才綁定 `iframeSrc` 與 `fullPageUrl`。 | PASS |
| [`frontend/src/components/common/IsolatedHtmlPreviewPane.tsx`](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/common/IsolatedHtmlPreviewPane.tsx#L180-L199) | 新增 `loadStatus === 'loading'` 保護區塊，在來源驗證完成前顯示驗證載入狀態，絕不提前掛載未驗證 URL 之 `<iframe>`。 | PASS |
| [`frontend/src/components/resources/PracticalCodeExplorerPanel.tsx`](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/resources/PracticalCodeExplorerPanel.tsx#L245-L248) | 原版程式碼（`edition === 'answer'`）並排預覽與開啟完整頁面直接優先使用 `./practical/10430x/answer/...`。 | PASS |
| [`frontend/src/components/resources/PracticalResourcesWorkspace.tsx`](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/resources/PracticalResourcesWorkspace.tsx#L128-L131) | 教材中心「新分頁開啟隔離預覽」於 `original` 版本直接指向同源靜態鏡像 `./practical/10430x/answer/index.html`。 | PASS |

---

## 四、測試與驗收結果明細

### 1. 本機編譯與後端自動化測試（於最終修改後執行）
- **Frontend Production Build**（`npm --prefix frontend run build`）：`PASS`（`tsc` + Vite `1744 modules` 建置成功，exit 0）。
- **Frontend Demo Build**（`npm --prefix frontend run build:demo`）：`PASS`（`tsc` + Vite demo build exit 0）。
- **Backend TypeScript Build**（`npm --prefix backend run build`）：執行過且 `PASS`（於 `database.ts` 定版後執行，`tsc` exit 0；最終只補過前端錯誤字串微調，未再改動後端程式）。
- **Backend Offline Test Suite**（`npm --prefix backend run test:offline`）：`PASS`（**61 / 61 測試檔案通過，646 / 646 測試案例通過**，含 CSP sandbox 預覽隔離測試與 CSRF/Session 測試）。

### 2. 本機實機瀏覽器（Chrome CDP）與 API 整合驗證（`ALL_E2E_CHECKS_PASSED`）

| 驗收項目 | 實測結果 | 狀態 |
|---|---|---|
| `GET http://localhost:4001/api/health` | `HTTP 200`，`database.status === "connected"`（`latencyMs: 2ms`） | PASS |
| 題組一 `index.html` 標準答案即時預覽 | 使用 `./practical/104301/answer/index.html`，`sandbox="allow-scripts allow-forms allow-modals allow-popups allow-downloads"`（不含 `allow-same-origin`），無 Render 畫面 | PASS |
| `main.html`、`guitar_history.html` 子頁面切換 | `iframe src` 分別正確切換至 `./practical/104301/answer/main.html` 與 `guitar_history.html`，實測背景圖與子頁內容完整呈現 | PASS |
| CSS / 圖片 / JS / 404 不存在檔案處理 | `style.css` (`200 text/css`)、`0101.jpg` (`200`, `946 bytes`)、`jquery-2.1.4.min.js` (`200`)、不存在檔案 API `nonexistent_file.html` 回傳明確 `HTTP 404` | PASS |
| 模擬 API 回傳 HTTP `503 SERVICE WAKING UP`（教學勘誤對照版） | 自動拒絕 503 Render 畫面並切換回 `./practical/104301/answer/guitar_history.html`，顯示切換提示徽章，iframe 正常繪製網頁內容（已截圖留存） | PASS |
| 後端正常下切換至 `教學勘誤對照版` | 成功載入 `http://localhost:4001/api/resources/preview/teaching/1/guitar_history.html?v=1` | PASS |
| 模擬登入 API 回傳 HTTP `503 SERVICE WAKING UP` | 前端於 `253ms` 內停止等待並顯示明確提示：「`雲端後端服務正在冷啟動喚醒中 (HTTP 503)，請稍候 15–30 秒後重試`」，未卡死逾 10 秒 | PASS |
| 錯誤帳密登入驗證 | `254ms` 回應「`帳號或密碼錯誤`」 | PASS |
| 完整認證鏈路（CSRF → 註冊 → 登入 → `/auth/me` → 登出 → `/auth/me`） | CSRF `200` → 註冊 `201` → 登入 `200`（`XSRF-TOKEN` + `sid` 雙 Cookie）→ `/auth/me` `200` → 登出 `200` → 登出後 `/auth/me` `401` | PASS |

### 3. Staging 線上實況驗收（實測證據）

| 項目 | 目前線上實測狀態 | 狀態 |
|---|---|---|
| `https://code-to-know-staging-web.onrender.com/` | `HTTP 200`（`1176ms`）；靜態解答頁 `/practical/104301/answer/{index,main,guitar_history}.html` 皆回傳 `HTTP 200 text/html` | PASS |
| `https://code-to-know-staging-api.onrender.com/api/health` | DNS + TLS 完成（`35ms`），但連線掛死逾 `70s`（最新檢查仍回傳 `TimeoutError`）；瀏覽器開啟預覽端點時收到 `HTTP 503` Render 喚醒頁 | FAIL / BLOCKED |
| Staging 線上登入與預覽更新後重測 | 本機 `develop` 修補尚未推送／觸發 Render Staging 重新部署，且 Render Staging API 目前持續掛死／無法存取 Render Dashboard 日誌 | NOT VERIFIED / NEEDS USER ACTION |

---

## 五、NEEDS USER ACTION（需使用者於雲端平台協助操作項目）

因本環境無 Render Dashboard 登入工作階段與權限，亦無 Staging Supabase 密碼或 GAS 帳號權限，無法直接檢視 Render 雲端日誌或手動重啟雲端服務。請至以下兩處確認：

1. **Render Dashboard（`code-to-know-staging-api`）**：
   - 登入 Render 檢查 `code-to-know-staging-api` 是否處於 `Suspended`、構建／啟動失敗或 `503` 異常，並檢視 **Application Logs / Deploy Logs**。
   - 確認下列 Staging 必填環境變數名稱均已正確存在於 Render（見 [`backend/src/config/env.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/config/env.ts#L160-L355)，缺少或格式不符會導致程式啟動直接 `process.exit(1)`）：
     - `DATABASE_URL`、`SESSION_SECRET`（>=32 字元）、`CORS_ORIGIN`（必須為 HTTPS origin 且無結尾路徑）、`FRONTEND_URL`、`COOKIE_SAME_SITE=none`
     - 若 `EMAIL_PROVIDER=gas`：`EMAIL_FROM=codetoknow.notification@gmail.com`、`GMAIL_SENDER_NAME`、`GAS_ENVIRONMENT=staging`、`STAGING_SUPABASE_PROJECT_REF=jgtmtlrckujfkcyoheqy`、`GAS_WEBHOOK_URL`、`GAS_HMAC_SECRET`、`EMAIL_TEST_RECIPIENT_ALLOWLIST`
2. **Supabase Dashboard（Staging 專案 `jgtmtlrckujfkcyoheqy`）**：
   - 確認 Staging Supabase 資料庫未處於 Free Tier Paused（休眠／暫停）狀態，且 `DATABASE_URL` 之 Pooler Port / SSL 設定可由 Render 連線。
3. **部署推送後線上驗收**：
   - 待本次 `develop` 修復推送至 GitHub 且 Render `code-to-know-staging-web` 與 `code-to-know-staging-api` 完成重新部署後，執行：
     `npx tsx backend/scripts/verify-staging-deployment.ts --api-url https://code-to-know-staging-api.onrender.com --origin https://code-to-know-staging-web.onrender.com`

---

## 六、關鍵問題誠實總結

1. **使用者現在能不能正常登入？**
   - **本機開發環境**：`PASS`（登入、錯誤提示、Session 維持、登出失效均已實測通過）。
   - **Staging 線上環境**：目前 `FAIL / BLOCKED` — `code-to-know-staging-api.onrender.com` 仍於遠端發生 `TimeoutError` / `503` 無回應，需使用者檢查 Render API 服務與 Supabase Staging 狀態並重新部署本次 `develop` 修補後再測。
2. **HTML 標準答案預覽是否已能正常使用？**
   - **本機修補後版本**：`PASS`（官方原版答案直接採用嚴格 `CSP sandbox` 隔離之同源靜態鏡像；教學勘誤對照版亦已實測可於 API 503 時自動安全降級，不會再顯示 Render 畫面）。
   - **目前線上 Staging 舊部署**：仍為修補前前端束（`index-Cgn1884k.js`），尚未取得本次 `develop` 修正，故線上目前仍呈現 Render `503` 畫面，待推送並部署 Staging Web 後即可生效。
3. **index、main（含提報所稱 hindex）等子頁面是否正常？**
   - **本機修補後版本**：`PASS`（專案中無 `hindex.html`，`index.html`、`main.html`、`guitar_history.html` 及 CSS/圖檔/JS 已全部驗證可正確切換與開啟）。
4. **Staging API 和資料庫是否穩定？**
   - 目前線上 Staging API **不穩定（`FAIL / BLOCKED`）**，實際探測持續逾時。程式碼層面已於 `backend/src/config/database.ts` 補上連線與查詢超時上限以防永久卡死，實際雲端連線仍需於 Render／Supabase 後台確認。
5. **是否已完成 Staging 線上驗收？**
   - **尚未完成（`NOT VERIFIED / NEEDS USER ACTION`）** — 已完成故障重現與根因驗證（實測截圖確認 HTTP 503 Render 畫面與 >20s 掛死），並完成本機完整修補與 E2E 回歸驗證；待推送 `develop` 與重啟／確認 Render Staging API 後始可執行線上驗收腳本。
