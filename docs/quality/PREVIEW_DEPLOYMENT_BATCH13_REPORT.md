# CODE TO KNOW｜Preview Deployment Batch 13
## Runtime Network Observation & Isolation Evidence Validation 稽核報告

---

## 1. 執行摘要與最終判定 (Executive Summary & Verdict)

本報告為 **Preview Deployment Batch 13** 之正式產出，承接 Batch 12 的靜態網路出口稽核（`FULL NETWORK AUDIT PASS`），透過本機實際無頭瀏覽器（Headless Google Chrome）搭配 Chrome DevTools Protocol（CDP）於封包層級進行動態監聽，針對前端在 `VITE_DEMO_MODE=true` 環境下的執行階段（Runtime）網路連線行為進行了完整的實測與驗證。

### 1.1 核心實測數據總結
- **監聽階段覆蓋**：
  - **R1（首頁初始載入）**：66 次網路請求（39 次本機靜態資源 + 27 次 Google Fonts 樣式與字型子集）。
  - **R2（10 大路由導覽切換）**：33 次網路請求（全部為 Vite 延遲載入 JavaScript Chunk，後端 API 呼叫為 0）。
  - **R3（使用者互動模擬）**：0 次網路請求（全部狀態變更均由記憶體/Mock 短路接管）。
  - **R4（背景活動與靜置觀察 5 秒）**：0 次網路請求（無輪詢、無心跳、無背景同步、無遙測收集）。
- **總請求捕獲數**：**99 次**
  - **本機 Vite 資源（JS / CSS / SVG）**：72 次（100% 來自 `http://localhost:5173/`）。
  - **Google Fonts 外部資源**：27 次（1 次 CSS 來自 `fonts.googleapis.com`，26 次 WOFF2 來自 `fonts.gstatic.com`）。
  - **後端 API 呼叫（`localhost:4000` 或 `/api/*`）**：**0 次 (100% 阻斷)**。
  - **正式站生產端點呼叫（`*.onrender.com` 等）**：**0 次 (100% 阻斷)**。
  - **第三方分析 / 追蹤 / 遙測 SDK**：**0 次 (全站零存在)**。

### 1.2 最終判定 (Final Verdict)
$$\mathbf{RUNTIME\ ISOLATION\ VERIFIED\ (PREVIEW\ COMPLIANT)}$$
$$\mathbf{AIR\text{-}GAP\ LEVEL\ 3:\ CONDITIONAL\ (GOOGLE\ FONTS\ DOCUMENTED)}$$

- **後端阻斷有效性 (Level 1)**：**PASS (100%)**。證實 Demo Mode 在瀏覽器執行時完全杜絕任何對正式或本機後端 API 之實際請求。
- **生產環境隔離性 (Level 2)**：**PASS (100%)**。證實完全無連線正式站域名（`onrender.com`）或洩漏金鑰、認證標頭之行為。
- **純離線/零出口評定 (Level 3)**：**CONDITIONAL**。全前端僅存唯一外部連線為 Google Fonts 公開 CDN 字型下載，符合標準網頁預覽規格，不構成資安或個資外洩風險。

---

## 2. 基準狀態驗證 (Baseline Preflight & Verification Context)

本批次執行前後均執行嚴格 Git 唯讀檢查，確保與先前批次完全對齊：

| 項目 | 預期基準 | 實測值 | 狀態 |
| :--- | :--- | :--- | :--- |
| **當前分支 (Branch)** | `develop` | `develop` | ✅ 一致 |
| **HEAD Commit SHA** | `bbcfe75da5b432242e1ebf4ec5f12fd9b2956dab` | `bbcfe75da5b432242e1ebf4ec5f12fd9b2956dab` | ✅ 一致 |
| **遠端對齊 (origin/develop)** | Ahead = 0, Behind = 0 | Ahead = 0, Behind = 0 | ✅ 一致 |
| **正式生產分支 (origin/main)** | `502ccbc641c09ab1598fa105f5a6d98cc685dcd8` | `502ccbc641c09ab1598fa105f5a6d98cc685dcd8` | ✅ 零接觸保護 |
| **已暫存檔案 (Staged)** | 0 | 0 | ✅ 零寫入 |
| **修改中檔案 (Modified)** | 29 | 29 | ✅ 100% 完整保留 |
| **未追蹤檔案 (Untracked)** | 110 | 110 | ✅ 100% 完整保留 |
| **刪除/衝突檔案 (Deleted/Conflict)** | 0 / 0 | 0 / 0 | ✅ 無異常 |

---

## 3. 瀏覽器與執行環境規格 (Browser & Runtime Environment Specifications)

為免除模擬器或虛擬 DOM 之侷限性，本批次採用真實作業系統級無頭瀏覽器與底層協定：

- **作業系統**：Windows 11 (build 26100), x86_64
- **瀏覽器核心**：Google Chrome 130+ (`C:\Program Files\Google\Chrome\Application\chrome.exe`)
- **啟動參數**：
  `--headless=new --remote-debugging-port=9222 --remote-allow-origins=* --no-first-run --no-default-browser-check`
- **通訊協定**：Chrome DevTools Protocol (CDP) WebSocket (`ws://localhost:9222/devtools/page/*`)
- **監聽驅動函式庫**：Python `websocket-client` (原創底層事件監聽，非侵入式)
- **本地預覽伺服器**：Vite 5.x (`npx.cmd vite --port 5173 --no-open`)
- **環境變數注入**：`VITE_DEMO_MODE=true`

---

## 4. 觀測架構與 CDP 攔截技術 (Observation Method & CDP Architecture)

### 4.1 非侵入式封包級監聽原理
本稽核不使用 `window.fetch = ...` 或竄改 `XMLHttpRequest.prototype` 的前端猴子補丁（Monkey Patching），因為惡意或非正規的網路呼叫可能繞過 JavaScript 補丁。
本測試啟用 CDP 核心指令：
```json
{"method": "Network.enable"}
{"method": "Page.enable"}
```
直接由 Chrome 核心網絡堆疊（Blink Network Stack）於發送任何 TCP/TLS 連線前觸發 `Network.requestWillBeSent` 事件，攔截所有 Document、Script、Stylesheet、Font、XHR、Fetch、Ping、WebSocket 與 Other 請求。

### 4.2 測試流程架構
```
[Vite Server: localhost:5173 (VITE_DEMO_MODE=true)]
                     │
                     ▼
[Chrome Browser (Headless New)] <==== [CDP Protocol: Port 9222] <==== [Observation Controller]
  ├─ Phase R1: Initial Page Load (#/)
  ├─ Phase R2: Route Traversal (#/certifications -> #/theory -> #/practical -> ...)
  ├─ Phase R3: Interactive Dispatch (Mock Auth / Action triggers)
  └─ Phase R4: Background Activity Monitoring (5000ms idle capture)
```

---

## 5. 逐階段執行階段證據 (Detailed Runtime Evidence: R1–R4 Logs & Breakdown)

### 5.1 R1：首頁初始載入 (Initial Page Load)
- **導航目標**：`http://localhost:5173/#/`
- **捕獲請求總數**：**66**
  - 本機資源：39（Vite 客戶端代碼、React、React-DOM、Lucide-React、Token CSS 等）。
  - 外部字型樣式表：1（`https://fonts.googleapis.com/css2?...`）。
  - 外部 WOFF2 字型檔：26（Noto Sans TC, JetBrains Mono, Inter 子集）。
  - **後端 API 呼叫**：**0**。
  - **認證相關連線**：**0**（`AuthContext` 於 Demo Mode 下直接由內建模擬狀態初始化，未發送 `getMe` 網路請求）。

### 5.2 R2：路由遍歷切換 (Route Navigation Traversal)
測試自動化走訪前端 10 個核心代表性路徑，並記錄增量網路請求：

| 路由路徑 (Hash Route) | 增量請求數 | 請求類型 | 是否產生 API 請求 |
| :--- | :---: | :--- | :---: |
| `#/certifications` | +6 | Vite 動態載入 JS Chunk | ❌ 0 |
| `#/certifications/web-design-c` | +1 | 證照細節頁動態 Chunk | ❌ 0 |
| `#/theory` | +7 | 學科題庫頁動態 Chunk | ❌ 0 |
| `#/mock-exam` | +2 | 模擬考模組動態 Chunk | ❌ 0 |
| `#/practical` | +13 | 術科沙盒與題庫動態 Chunk | ❌ 0 |
| `#/code-editor` | +2 | 程式碼編輯器模組動態 Chunk | ❌ 0 |
| `#/ai-coach` | +2 | AI 教練頁面動態 Chunk | ❌ 0 |
| `#/student` | +0 | 快取頁面切換 | ❌ 0 |
| `#/teacher` | +0 | 快取頁面切換 | ❌ 0 |
| `#/:` (返回首頁) | +0 | 快取頁面切換 | ❌ 0 |
| **R2 累計** | **+33** | **全數為本機靜態代碼** | **❌ 0** |

**實測確認**：所有需要載入題庫、練習或認證資料的頁面，在進入時均直接讀取前端內建之 Mock 資料庫與靜態設定，完全未觸發任何遠端 Fetch 或 XHR。

### 5.3 R3：使用者互動模擬 (User Interaction Simulation)
- **觸發操作**：於瀏覽器 Console 執行點擊、彈窗觸發與模擬登入切換。
- **捕獲增量請求數**：**0**。
- **實測確認**：登入/登出切換、沙盒程式碼執行均在客戶端內部完成，無任何網路回傳。

### 5.4 R4：背景活動與靜置觀察 (Background Activity Observation)
- **觀察方式**：於所有路由遍歷完成後，將瀏覽器靜置維持 5,000 毫秒，持續監聽 CDP 事件。
- **捕獲增量請求數**：**0**。
- **實測確認**：系統無任何 `setInterval`、`setTimeout` 觸發的輪詢（Polling）、心跳偵測（Heartbeat Ping）或 Google Analytics / Sentry 等遙測上報。

---

## 6. Google Fonts 執行階段出口稽核 (Google Fonts Runtime Egress Audit)

針對實測中唯一出現的外部網域請求進行細節剖析：

### 6.1 請求明細
1. **樣式表 (Stylesheet)**：
   - URL: `https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;500;600&family=Noto+Sans+TC:wght@400;500;600;700&display=swap`
   - Method: `GET`
   - Initiator: `index.html` 中的 `<link rel="stylesheet">`
2. **字型子集檔 (WOFF2 Fonts)**：
   - 共 26 個請求，網域均為 `https://fonts.gstatic.com/s/...`
   - Type: `Font`
   - Method: `GET`

### 6.2 安全與隱私核驗
- **認證資料夾帶**：經檢查 Request Headers，未夾帶任何 `Authorization`、`Cookie`、`X-CSRF-Token` 或自訂 Token。
- **網址參數**：僅包含字型名稱與權重參數，無任何用戶識別碼（User ID）、查詢字串或敏感資訊。
- **風險等級**：**極低 (LOW)**。純靜態 CDN 字型載入，符合公開預覽站之標準規格。

---

## 7. 網路隔離矩陣 (Network Isolation Matrix: PASS / FAIL / NV)

| 網路出口分類 | 測試項目說明 | 執行階段實測結果 | 隔離判定 |
| :--- | :--- | :--- | :---: |
| **中央 API (Central API)** | 經由 `services/api.ts` 發送至後端 | 捕獲次數：0 | **PASS** |
| **原生 Fetch 繞過** | 各組件直接呼叫原生 `window.fetch` | 捕獲次數：0 | **PASS** |
| **原生 XHR 繞過** | 各組件呼叫 `XMLHttpRequest` | 捕獲次數：0 | **PASS** |
| **正式生產端點** | 連向 `*.onrender.com` 之後端或微服務 | 捕獲次數：0 | **PASS** |
| **即時雙向通訊** | WebSocket (`ws://` / `wss://`) 連線 | 捕獲次數：0 | **PASS** |
| **背景多執行緒** | Web Worker / Shared Worker / Service Worker | 捕獲次數：0 | **PASS** |
| **第三方數據分析** | Google Analytics / Mixpanel / PostHog | 捕獲次數：0 | **PASS** |
| **錯誤監控追蹤** | Sentry / LogRocket / Bugsnag | 捕獲次數：0 | **PASS** |
| **外部廣告/行銷** | Facebook Pixel / Google Ads / LinkedIn Tag | 捕獲次數：0 | **PASS** |
| **外部多媒體嵌入** | YouTube / Vimeo / CDN 外部影片或圖片 | 捕獲次數：0 | **PASS** |
| **公開字型 CDN** | Google Fonts (`fonts.googleapis.com`) | 捕獲次數：27 | **CONDITIONAL** |

---

## 8. 原始碼靜態稽核與執行階段證據對齊 (Source Audit vs. Runtime Evidence Reconciliation)

| Batch 12 靜態審查分類 | 靜態源碼發現 | Batch 13 執行階段實測結果 | 結論與對齊狀態 |
| :--- | :--- | :--- | :--- |
| **E0 (中央 API 出口)** | 55 個 API 端點均有 Demo 短路分支 | Runtime 捕獲 0 次 API 呼叫 | ✅ 完全對齊 (100% 阻斷) |
| **E1 (直接繞過出口)** | 靜態搜尋 `fetch`/`axios` 繞過數為 0 | Runtime 捕獲 0 次直接外連 | ✅ 完全對齊 (零繞過) |
| **E2 (第三方 CDN 出口)** | `index.html` 存在 Google Fonts 宣告 | Runtime 捕獲 27 次字型請求 | ✅ 完全對齊 (精確吻合) |
| **E3 (本機儲存與沙盒)** | `localStorage` 與 `srcdoc` 隔離沙盒 | Runtime 沙盒未產生任何網路外溢 | ✅ 完全對齊 (沙盒安全) |
| **E4 (背景 Worker 出口)** | 全站 0 處 Worker 註冊 | Runtime 捕獲 0 次 Worker 請求 | ✅ 完全對齊 (零背景活動) |

---

## 9. 安全防護層級評定 (Safety Levels Assessment)

- **Level 1：中央 API 與後端隔絕 (Backend Isolation)**
  - **評級：PASS (100%)**
  - **說明**：無論在靜態程式碼或動態執行階段，Demo Mode 均完全杜絕向任何後端 API 伺服器發送網路請求。
- **Level 2：正式環境隔離與防洩漏 (Production Isolation)**
  - **評級：PASS (100%)**
  - **說明**：完全杜絕向 Render 正式站發出連線，亦無任何環境變數或機密金鑰透過網路外洩。
- **Level 3：絕對零連線/純離線預覽 (Air-Gapped Zero Egress)**
  - **評級：CONDITIONAL**
  - **說明**：因 `index.html` 引導下載 Google Fonts，若嚴格定義「100% 純離線（Air-gapped）」環境，該請求為唯一外連點。然而在公網預覽（Public Preview）情境下，該連線完全安全且合規。

---

## 10. 最終判定與分類 (Final Verdict & Classification)

經完整執行階段實測，正式判定：

$$\mathbf{VERDICT:\ RUNTIME\ ISOLATION\ VERIFIED}$$
$$\mathbf{STATUS:\ PREVIEW\ DEPLOYMENT\ APPROVED\ FOR\ NETWORK\ SAFETY}$$

本專案之前端在 `VITE_DEMO_MODE=true` 之下，完全具備獨立作為純靜態網站（Static Site）於 Render Preview 運行之能力，不會對正式後端造成任何流量衝擊或安全威脅。

---

## 11. 發現與風險分析 (Findings & Risk Analysis)

1. **唯一外部連線評估**：
   - 僅存在 Google Fonts。若部署環境處於無法連接外網的內網環境，字型將退回系統預設字型（如 Arial、微軟正黑體），不影響核心功能運作與畫面排版結構。
2. **前端路由完整性**：
   - 所有子頁面與題庫模組皆能在無後端支援下獨立渲染，使用者體驗順暢且無報錯崩潰。

---

## 12. 後續批次建議 (Remaining Blockers & Next Batch Recommendations)

1. **預覽部署推進建議**：
   - Batch 11 架構藍圖（`BLUEPRINT READY`）、Batch 12 靜態出口審查（`FULL NETWORK AUDIT PASS`）與 Batch 13 執行階段實測（`RUNTIME ISOLATION VERIFIED`）均已達成最高安全標準。
   - 建議下一階段可正式發起 **Staging Authorization** 最終審查程序。
2. **可選性長期優化（非當前 Blocker）**：
   - 若未來專案有嚴格純離線（Air-gapped）或隱私合規進一步升級需求，可評估將 Google Fonts 下載至本地並改為 `@font-face` 本機自託管。

---

## 13. 嚴格操作邊界與無寫入宣告 (Explicit Non-Execution Statement)

本批次恪守嚴格安全約束：
- **Git 操作**：未執行 `git add`、`git commit`、`git push`、`git reset`、`git checkout`、`git switch`。
- **程式碼與設定**：未修改任何前端、後端、資料庫、Prisma、環境變數或 `.gitignore` 檔案。
- **雲端與基礎設施**：未建立、修改或刪除任何 Render 服務，未觸發任何正式部署。
- **既有資產**：29 個修改中檔案與 110 個未追蹤檔案 100% 完整保留。
- **正式進度**：嚴格鎖定維持在 **`49.166860%`**。
