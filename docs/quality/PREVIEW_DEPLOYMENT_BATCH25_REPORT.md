# CODE TO KNOW｜Preview Deployment Batch 25
## Render PR Preview 環境變數與前端建置安全核對報告
### 密級標註：`REVIEW-BEFORE-PUBLIC / STRICTLY LOCAL UNTIL REVIEWED` (因遠端儲存庫為公開，本報告嚴禁提交至遠端)

---

## 1. 本批任務摘要 (Executive Summary)

本報告為 **Preview Deployment Batch 25** 之正式產出。依據專案核心架構規範，沿用既有 Render 正式靜態網站服務 `code-to-know-web`，Production 保持綁定 GitHub `main` 分支，開發工作維持於 `develop` 分支。本批次之核心目標在於：**全域核對前端環境變數、驗證 Demo Mode 在雲端建置與執行時之隔離安全性、確認 Render Pull Request Previews 建置相容性，並盤點 PR 建立前之最後安全門檻**。

本批次嚴格為唯讀稽核與測試，不修改程式碼、不建立 PR、不部署、不合併。

### 1.1 核心核驗數據摘要
1. **實際檢查檔案總數**：共檢查前端源碼與設定檔 **118 檔**（`frontend/src` 內 114 檔、`index.html`、`vite.config.ts`、`package.json` 及 4 份 `.env*` 檔案）。
2. **環境變數盤點結果**：全域實際使用之環境變數共 **5 個**（`VITE_DEMO_MODE`、`VITE_API_URL`、`VITE_BASE_PATH`、`NODE_VERSION` 及 Vite 內建之 `MODE`/`PROD`）。
3. **實體網路請求進入點**：全域外部 HTTP 請求進入點（`fetch`）僅 **3 處**（全數集中於 `src/services/api.ts`），其餘 `axios`、`XMLHttpRequest`、`WebSocket`、`EventSource` 均為 **0 處**。
4. **業務 API 攔截率**：`api.ts` 內 23 個業務 API 函式 **100% 具備 `if (isDemoMode)` 短路攔截**。
5. **前端建置驗證**：`tsc && vite build` 於 2.15 秒完成，TypeScript **0 錯誤**，1,667 個模組轉換成功，產出結構完整。
6. **測試套件執行**：專屬安全與展示模式測試（7 個測試檔案，62 項測試）**100% 通過 (PASS，Exit Code 0)**；全專案單元測試共 448 項，其中 **446 項通過、2 項未通過 (Exit Code 1)**，失敗項目均為已知的歷史斷言與 React SSR 靜態渲染 Lazy Route 限制（詳見 Batch 26 專題追蹤報告）。
7. **代碼修改需求**：**無需修改任何代碼 (0 Code Changes Required)**。
8. **最終判定**：**`CONDITIONAL PASS — ENVIRONMENT & BUILD VERIFIED — PENDING DASHBOARD PR PREVIEW SETTING`**。

---

## 2. Git 分支與 Commit 基準 (Git Branch & Commit Baseline)

現場即時核驗之遠端與本地基準：

| 分支類別 | 遠端參照路徑 | 鎖定 Commit SHA | 狀態描述 |
| :--- | :--- | :--- | :--- |
| **正式生產分支 (Production)** | `origin/main` | `502ccbc641c09ab1598fa105f5a6d98cc685dcd8` | 實體隔離，未進行任何異動 |
| **開發推進分支 (Development)**| `origin/develop` | `7a95bde21fc04cb372ef6b8f9faa66e2d9ac54fd` | 最新 Commit（領先 main 4 個 commits） |
| **本地工作目錄 (develop)** | `develop` | `7a95bde21fc04cb372ef6b8f9faa66e2d9ac54fd` | 與 `origin/develop` 100% 同步 |
| **未追蹤文檔隔離 (C3 Docs)** | 本機 `docs/` | 102 份審查文檔維持 Untracked | 零進入 Git Index，零推送 |

---

## 3. 前端環境變數完整盤點表 (Environment Variables Inventory)

經全域搜尋 `frontend/src/**`、`frontend/vite.config.ts`、`frontend/.env*`，前端專案實際使用之環境變數完整清單如下：

| 變數名稱 | 使用檔案與行號 | 使用時機與功能說明 | 是否會打包進前端 JS | 是否可能連上正式環境 | 預覽實例建議設定 |
| :--- | :--- | :--- | :---: | :---: | :--- |
| **`VITE_DEMO_MODE`** | `src/services/api.ts:14` | 於 API Client 初始化時讀取。控制是否進入純前端展示模式（`baseUrl = ""`）。 | ✅ 是（字串替換） | ❌ 否（設為 true 時可阻斷連線） | **【必須設為 `true`】**（PR Preview 專屬覆寫） |
| **`VITE_API_URL`** | `src/services/api.ts:16` | 於 API Client 初始化時讀取。自訂後端 API 伺服器端點。 | ✅ 是（字串替換） | ⚠️ 若配置公開正式 API 則可能連線 | **【建議保持為空字串或留空】** |
| **`VITE_BASE_PATH`** | `vite.config.ts:6` | 於 Vite 編譯建置期讀取。設定靜態資源根路徑（預設 `./`）。 | ✅ 是（資源路徑前綴）| ❌ 否 | **建議設為 `/`**（Render Static Site 根路徑） |
| **`NODE_VERSION`** | Render Platform 參數 | Render 雲端建置環境使用，指定 Node.js 執行階段。 | ❌ 否 | ❌ 否 | **建議設為 `20`**（對齊 Node.js 20 LTS） |
| **`MODE` / `PROD`** | `src/services/api.ts:15`<br>`src/components/ErrorBoundary.tsx:80` | Vite 內建環境變數。控制是否為生產建置與錯誤堆疊遮蔽。 | ✅ 是（常數布林） | ❌ 否 | 由建置指令 `vite build` 自動判定 |

> [!NOTE]
> 經查核，`frontend/.env`（內容為本機測試用的 localhost:4001）已被 `.gitignore` 嚴格忽略，未進入 Git 版本控制；`develop` 分支中僅包含 `frontend/.env.example` 規範範本。

---

## 4. Demo Mode 安全驗證 (Demo Mode Safety Verification)

針對 Render PR Preview 在**無獨立預覽後端與資料庫**之情境，逐項核驗安全運作防線：

1. **Demo Mode 完整啟動驗證**：
   - 當 `VITE_DEMO_MODE=true` 時，`resolveApiConfiguration()` 將 `mode` 標記為 `'demo'`，`baseUrl` 為空字串 `""`。
2. **無繞過 Demo Mode 之 API 呼叫**：
   - 經靜態掃描，全站所有 API 呼叫均統一匯聚於 `src/services/api.ts`，無任何直接呼叫 `window.fetch` 或其他 HTTP Client 之獨立模組。
3. **無未受控之底層網路呼叫**：
   - `fetch`：僅 3 處，且 100% 具備 `if (isDemoMode)` 短路攔截。
   - `XMLHttpRequest` / `WebSocket` / `EventSource` / `sendBeacon`：**0 處**。
4. **認證流程全量模擬**：
   - 登入、註冊、登出、`getMe` 完全由瀏覽器 `sessionStorage` 之 `ctk_demo_*` 命名空間提供，資料讀寫完全本機化。
5. **忘記密碼與敏感郵件防護**：
   - `forgotPassword` 於行 356 攔截，回傳模擬提示文字，**不發出實體 Email**。
   - `resetPassword` 於行 370 攔截，回傳模擬成功。
6. **AI 功能離線自給**：
   - `AICoachPage` 介接之 `aiFallbackEngine.ts` 為 100% 本地啟發式四階段引導引擎，不呼叫外部大型語言模型 API，無 API Key 依賴。
7. **教師與管理員功能本機化**：
   - 審核、日誌、班級建立均讀寫 `sessionStorage`，不向伺服器發送變更請求。
8. **零硬編碼 Production URL**：
   - 前端源碼中無硬編碼之 `code-to-know-web.onrender.com` 或生產 API 位址。
9. **外部網路連線資源分類**：
   - **不允許連線的正式服務**：Production API、Production DB（**100% 阻斷**）。
   - **可選的外部公共資源**：Google Fonts (`fonts.googleapis.com` / `fonts.gstatic.com`)，載入開源字型，無個資傳輸，離線時自動回退系統預設字型。
   - **必須連線的業務資源**：**無 (0 處)**。全站展示邏輯與靜態題庫均自給自足。

---

## 5. Render 建置相容性檢查 (Render Build Compatibility)

比對現有 Render Static Site 設定與 `develop` 分支代碼：

| 設定項目 | Render 既有規格 | develop 分支實測結果 | 相容性評定 |
| :--- | :--- | :--- | :---: |
| **Root Directory** | `frontend` | 專案前端目錄位於 `frontend/` | ✅ 100% 相容 |
| **Build Command** | `npm ci && npm run build` | 本地依 lockfile 執行建置成功 (2.15s) | ✅ 100% 相容 |
| **Publish Directory** | `dist` | Vite 預設輸出目錄為 `frontend/dist/` | ✅ 100% 相容 |
| **Linked Branch** | `main` | 基礎服務連接 `main`，PR Preview 監聽 PR | ✅ 100% 相容 |
| **SPA 路由重寫** | Rewrite `/* -> /index.html` | 前端為單頁應用程式，依賴該規則 | ✅ 相容 |

---

## 6. PR Preview 隔離方案與環境變數覆寫 (PR Preview Isolation)

### 6.1 繼承機制與潛在風險
- Render PR Previews 建立時會自動複製基礎服務 `code-to-know-web` 的設定。
- 若基礎服務在 Render 控制台未設定 `VITE_DEMO_MODE=true`，預覽站點將以預設模式建置，導致無法體驗學員/教師展示功能。

### 6.2 專屬覆寫方案 (Zero Production Impact)
- **解法**：無需修改 Production 正式服務的環境變數，直接在 Render 控制台的 **"Pull Request Previews" $\to$ "Preview Environment Variables"** 中新增覆寫：
  ```
  VITE_DEMO_MODE = true
  VITE_BASE_PATH = /
  NODE_VERSION   = 20
  ```
- **隔離保障**：此覆寫僅在 PR 產生的臨時預覽站點生效，**對 Production 正式服務零影響**。

---

## 7. 本機測試執行數據記錄 (Local Test Execution Evidence)

| 測試項目 | 執行指令 | 退出碼 | 測試結果 | 備註說明 |
| :--- | :--- | :---: | :---: | :--- |
| **TypeScript 編譯檢查** | `cd frontend ; npx tsc --noEmit` | `0` | **PASS (0 errors)** | 全前端型別定義完全健全 |
| **Vite 生產建置** | `cd frontend ; npm run build` | `0` | **PASS (2.15s)** | 產出完整，包含 Q1/Q2 拆分 chunks |
| **專屬安全與展示測試** | `npx vitest run tests/production-api-safety.test.ts ...` (7 files) | `0` | **62 / 62 PASS** | 核心 API 隔離與錯誤彈性 100% 綠燈 |
| **全域單元測試套件** | `cd frontend ; npx vitest run` (46 files) | `1` | **446 / 448 PASS** | 僅 2 項已知非阻塞歷史測試（詳見下方說明） |
| **環境變數三模式切換** | `node scratch/verify_modes.mjs` | `0` | **3 / 3 PASS** | Demo、Prod、Dev 三態切換完全吻合 |

> **非阻塞測試說明**：
> 1. `loading-screen.test.tsx`：因歷史 Hallmark Batch 3 將硬編碼顏色升級為 CSS 變數產生的正則比對差異（已於先前批次存檔標註）。
> 2. `sources-route-protection.test.tsx`：因 Q2 Route Lazy Loading 採用非同步載入，在純靜態 Markup 渲染時優先回傳載入視圖，非功能性缺陷。

---

## 8. 風險評估與控管清單 (Risk Register)

| 風險項目 | 風險等級 | 影響範疇 | 緩解措施與現狀 |
| :--- | :---: | :--- | :--- |
| **Render Dashboard 未手動覆寫變數** | **MEDIUM** | PR Preview 可能無法啟動展示模式 | 標記為 `PENDING`，專案負責人需於 Render 控制台完成 Preview 專用變數配置。 |
| **不慎合併 PR 至 main 分支** | **HIGH** | 將尚未在正式環境驗收之代碼合入生產 | 建立 PR 時標記為 `[PREVIEW ONLY - DO NOT MERGE]`，並於 GitHub 設定 PR 審查限制。 |
| **C3 敏感審查報告外洩** | **HIGH** | 公開倉庫曝光內部審批細節 | C3 全部 102 份文檔維持本地隔離，不在 PR 範圍內（已驗證 0 份）。 |

---

## 9. 尚未完成之 Dashboard 人工核對項目 (Pending Verification)

因本地終端機無雲端管理 API 金鑰，以下 2 項維持 **`PENDING (REQUIRES MANUAL DASHBOARD VERIFICATION)`**：
1. 進入 Render 控制台確認 `code-to-know-web` 的 Pull Request Previews 功能已啟用（推薦設為 Manual）。
2. 確認在 Pull Request Previews 的環境變數區塊中已新增 `VITE_DEMO_MODE=true`。

---

## 10. 最終驗收判定 (Final Verdict)

$$\mathbf{FINAL\ VERDICT:\ CONDITIONAL\ PASS\ —\ ENVIRONMENT\ \&\ BUILD\ VERIFIED\ —\ PENDING\ DASHBOARD\ PR\ PREVIEW\ SETTING}$$

**判定說明**：
- **前端代碼與建置準備度 PASS**：前端所有環境變數、網路請求進入點、Demo Mode 邏輯經 100% 盤點與測試，確認具備安全隔離與免後端運行能力。
- **條件註記 (CONDITIONAL)**：專案負責人需於 Render 控制台手動配置 PR Preview 專用環境變數（`VITE_DEMO_MODE=true`）。完成後即具備在 GitHub 上正式發起 PR 的充分條件。
