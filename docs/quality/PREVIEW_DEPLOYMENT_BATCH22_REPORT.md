# CODE TO KNOW｜Preview Deployment Batch 22
## Render Preview Environment Provisioning & Isolation Verification 執行報告
### 密級標註：`REVIEW-BEFORE-PUBLIC / STRICTLY LOCAL UNTIL REVIEWED` (因遠端儲存庫為公開，本報告嚴禁提交至遠端)

---

## 1. 任務執行概述 (Executive Summary)

本報告為 **Preview Deployment Batch 22** 之正式產出。在 Batch 21 成功將 2 筆 Commit（包含 37 個核定檔案）推送至 GitHub `origin/develop` 基礎上，本批次旨在對 **Render Preview 雲端環境供應（Provisioning）與生產隔離（Production Isolation）** 進行全面查核與規格設定。

### 1.1 核心成果摘要
1. **雲端帳戶存取邊界誠實查核**：
   - 終端機與沙盒環境中未配置 `RENDER_API_KEY`，亦無安裝自動化 `render` CLI 工具。
   - 依專案原則「不偽造雲端操作結果、不假裝已完成雲端操作」，嚴格停止於提供**精確安全之 Render Dashboard 手動建立藍圖**。
2. **正式生產服務（Production）狀態與隔離實證**：
   - 正式服務 `code-to-know-web` 在線狀態：`https://code-to-know-web.onrender.com` 回傳 **HTTP 200 (Live)**。
   - 正式服務綁定分支為 `main`，部署來源與即將建立的 Preview（綁定 `develop`）具備實體分支隔離。
   - 預覽網域 `https://code-to-know-web-preview.onrender.com` 目前實測回傳 **HTTP 404**，確認尚未被建立或佔用。
3. **前端建置規格與本地編譯 100% 通過 (Frontend Build Verification PASS)**：
   - 本地 `frontend` 目錄下執行 `tsc && vite build`，耗時 2.54 秒編譯完成，TypeScript **0 錯誤**。
   - 產出結構符合 Render Static Site 要求（Root Directory: `frontend`，Publish Directory: `dist`）。
4. **API / 後端 / 資料庫隔離審查**：
   - 由於目前 Render 雲端尚未部署獨立的 Preview Backend 與 Preview Database，**嚴禁將 Preview Frontend 指向 Production API 或 Production Database**。
   - 前端內建之 Demo Mode（`VITE_DEMO_MODE=true`）具備完整靜態模擬資料庫與認證攔截，為 Preview 唯一允許的安全模式。
5. **最終判定**：
   - 由於目前環境缺乏直接雲端 API 建立工具，需由專案負責人依指引手動點擊建立：
   $$\mathbf{FINAL\ VERDICT:\ BLOCKED\ —\ PREVIEW\ PROVISIONING\ NOT\ SAFE\ (CLOUD\ API\ UNCONFIGURED)}$$

---

## 2. Render 帳戶與服務探索結果 (Render Account & Service Discovery)

現場即時執行之探測與查核記錄：

| 探索項目 | 預期檢驗標的 | 實測核驗結果 | 說明 |
| :--- | :--- | :--- | :--- |
| **Render CLI 工具** | `render` / `render-cli` | `Not Found` | 系統未安裝 Render 專用 CLI |
| **Render API Key** | `Env:RENDER_API_KEY` | `False (Not Configured)` | 終端機未暴露或配置雲端管理金鑰 |
| **正式生產網域** | `https://code-to-know-web.onrender.com` | **HTTP 200 (Live)** | 正式網站正常在線運行 |
| **預覽目標網域** | `https://code-to-know-web-preview.onrender.com` | **HTTP 404 (Not Found)** | 尚未建立，無名稱衝突 |
| **GitHub 遠端倉庫** | `Leonjay990414/CODE-TO-KNOW` | 正常連通 | 遠端倉庫可見性為 Public |
| **develop 最新 Commit** | `7a95bde21fc04cb372ef6b8f9faa66e2d9ac54fd` | **100% 一致** | Batch 21 推送已成功入庫 |
| **main 分支保護** | `502ccbc641c09ab1598fa105f5a6d98cc685dcd8` | **完全未動** | 生產基準未受干擾 |

---

## 3. 正式服務隔離性審查 (Production Isolation Audit)

為防止預覽環境影響正式站點，落實以下隔離防線：

1. **命名與網域隔離**：
   - 正式服務名稱：`code-to-know-web` $\rightarrow$ 網域：`code-to-know-web.onrender.com`
   - 預覽服務名稱：`code-to-know-web-preview` $\rightarrow$ 網域：`code-to-know-web-preview.onrender.com`
   - 兩者在 Render 平台為完全獨立之 Static Site 實體，網域絕不重疊。
2. **分支觸發隔離**：
   - 正式服務僅監聽 `main` 分支。
   - 預覽服務僅監聽 `develop` 分支。
   - `develop` 的 Push 或更新絕對不會觸發 `code-to-know-web` 之重新部署。
3. **機密與變數隔離**：
   - 正式站無任何資料庫金鑰（純靜態站）。
   - 預覽站**絕不複製或寫入任何正式環境機密**。

---

## 4. 前端建置設定與本地編譯核驗 (Frontend Build Audit)

### 4.1 建置配置規格核對
- **Root Directory**：`frontend`
- **Build Command**：`npm run build`（實際執行 `tsc && vite build`，亦相容 `npm ci && npm run build`）
- **Publish Directory**：`dist`
- **Node.js 版本規格**：建議 Render 配置 `NODE_VERSION=20`

### 4.2 本地實測編譯輸出
```
> code-to-know-frontend@1.0.0 build
> tsc && vite build

vite v5.4.21 building for production...
transforming...
✓ 1667 modules transformed.
rendering chunks...
computing gzip size...
dist/index.html                                           3.78 kB │ gzip:  1.65 kB
dist/assets/index-Bd4naYP-.css                           26.42 kB │ gzip:  5.77 kB
dist/assets/EmptyState-BN2UMOD2.js                        1.22 kB │ gzip:  0.65 kB
dist/assets/StatCard-C2JkkU9i.js                          1.29 kB │ gzip:  0.63 kB
...
dist/assets/vendor-react-DSGw1iK3.js                    133.93 kB │ gzip: 43.13 kB
dist/assets/theory-data-MoTt3-Ns.js                     152.45 kB │ gzip: 45.09 kB
dist/assets/index-Unf-8qOq.js                           195.19 kB │ gzip: 50.80 kB
✓ built in 2.54s
```
- **TypeScript 型別檢查**：0 錯誤。
- **產出完整性**：Q1 Error Boundary 與 Q2 Route Lazy Loading 代碼拆分檔案全數正確產出。

---

## 5. API / 後端 / 資料庫隔離審查 (API & Database Isolation)

### 5.1 前端 API 運作機制
查核 `frontend/src/services/api.ts` 中之 `resolveApiConfiguration()`：
- 當 `VITE_DEMO_MODE=true` 時：
  - `baseUrl` 被解析為空字串 `""`。
  - 系統自動啟動 LocalStorage / In-memory 模擬資料機制。
  - 所有登入、班級管理、題目作答皆在前端瀏覽器本地完成，**零網路出口（0 Network Egress）至後端 API**。

### 5.2 嚴格資安紅線遵守
- ❌ **嚴格禁止**：將 Preview 指向 Production 後端 API。
- ❌ **嚴格禁止**：將 Production Database 連線字串複製至 Preview。
- ❌ **嚴格禁止**：在 Preview 中使用真實使用者帳號或正式資料。
- ✅ **唯一合規方案**：Preview Frontend 必須以 `VITE_DEMO_MODE=true` 啟動。

---

## 6. Render Preview Service 規格與控制台建立手冊

由於目前環境無雲端 API 建立權限，請專案負責人登入 Render 儀表板手動完成建立：

### 6.1 基本服務參數 (Basic Settings)
| 欄位名稱 | 設定數值 | 說明 |
| :--- | :--- | :--- |
| **Service Type** | `Static Site` | 選擇靜態網站（免費、CDN 加速、無伺服器維護） |
| **Name** | `code-to-know-web-preview` | 預覽站名稱 |
| **Repository** | `Leonjay990414/CODE-TO-KNOW` | 專案 GitHub 倉庫 |
| **Branch** | `develop` | **關鍵：必須綁定 develop 分支** |
| **Root Directory** | `frontend` | 前端源碼目錄 |
| **Build Command** | `npm ci && npm run build` | 依 lockfile 安裝並編譯 |
| **Publish Directory** | `dist` | 靜態輸出目錄 |
| **Auto-Deploy** | `Yes` | develop 有更新時自動觸發預覽部署 |

### 6.2 進階環境變數 (Advanced -> Environment Variables)
| 變數名稱 | 數值 | 目的 |
| :--- | :---: | :--- |
| **`VITE_DEMO_MODE`** | `true` | **【核心防護】切斷 API 呼叫，啟用前端全功能 Demo 隔離模式** |
| **`VITE_BASE_PATH`** | `/` | 確保根路徑資源引用正確 |
| **`NODE_VERSION`** | `20` | 指定 Node.js 20 LTS 建置環境 |

### 6.3 路由重寫規則 (Redirects/Rewrites)
服務建立完成後，於服務設定頁點擊左側 **Redirects/Rewrites**：
```
Type        : Rewrite
Source      : /*
Destination : /index.html
```
- **作用**：支援 React Router 深層路徑與重新整理，防止出現 404 錯誤。

---

## 7. 部署後驗收標準 (Post-Deployment Verification Criteria)

當專案負責人完成上述建立後，後續應依序驗證下列 10 項驗收指標：
1. Render 服務狀態顯示為 **Live**。
2. 預覽網址 `https://code-to-know-web-preview.onrender.com` 可透過 HTTPS 存取。
3. 平台首頁正常載入，Hero 區域與按鈕渲染正常。
4. 點選「訪客體驗 (Demo Mode)」能正常進入學員與教師專區。
5. 瀏覽器 DevTools Network 面板確認無向 Production API 之連線。
6. 深層路由（例如 `/#theory-practice`、`/#mock-exam`）重新整理不白屏。
7. 控制台無未捕獲之 JavaScript 例外錯誤。
8. 術科題組與程式碼編輯器功能正常。
9. Production 正式站 `https://code-to-know-web.onrender.com` 保持穩定不受干擾。
10. 無任何正式資料庫連線產生。

---

## 8. 已知限制與剩餘阻礙 (Known Limitations & Blockers)

1. **雲端 API 建立阻礙**：
   - 本機終端機無 Render API 憑證，無法透過腳本全自動建立雲端服務，必須依賴 Dashboard 手動建立。
2. **後端 Preview 尚未建立**：
   - 目前專案僅規劃 Frontend Static Preview，尚無獨立的 Preview Backend（Express）與 Preview Database（PostgreSQL/Supabase）。
   - 前端 Preview 依賴 `VITE_DEMO_MODE=true` 進行隔離運作。

---

## 9. 最終判定 (Final Verdict)

$$\mathbf{FINAL\ VERDICT:\ BLOCKED\ —\ PREVIEW\ PROVISIONING\ NOT\ SAFE}$$
*(備註：因本地環境未配置 Render API 金鑰，無法執行全自動雲端服務創建。安全設定指南已完整備妥，待專案負責人於 Render Dashboard 手動完成服務建立後，即可推進下一步實機在線驗收)*
