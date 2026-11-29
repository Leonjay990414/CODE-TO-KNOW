# CODE TO KNOW｜Preview Deployment Batch 11
## Preview Infrastructure Blueprint & Deployment Safety Audit 稽核報告

- **專案名稱**：CODE TO KNOW 碼上學 (Learn Beyond Limits)
- **基準日期**：2026-11-22
- **專案路徑**：`C:\Users\user\Documents\CODE-TO-KNOW`
- **目標分支**：`develop`
- **HEAD Commit SHA**：`bbcfe75da5b432242e1ebf4ec5f12fd9b2956dab`
- **遠端倉庫**：`origin` -> `https://github.com/Leonjay990414/CODE-TO-KNOW.git`
- **正式生產分支**：`origin/main` (`502ccbc641c09ab1598fa105f5a6d98cc685dcd8`)，維持實體隔離
- **本批性質**：**Preview 環境部署架構藍圖、環境變數隔離審查、Demo Mode 安全斷流驗證、Rollback 方案與 Production 防護規範**

---

## 1. Executive Summary (執行總結)

本批次在任何實際 Git Staging、Commit、Push 或雲端服務建立之前，完成了 Preview 獨立環境（`code-to-know-web-preview`）的完整部署架構藍圖與安全防護審查。

```text
================================================================================
                    PREVIEW INFRASTRUCTURE AUDIT VERDICT
================================================================================
                              BLUEPRINT READY
================================================================================
```

### 核心結論：
1. **正式與預覽環境實體隔離確立**：正式環境 `code-to-know-web`（綁定 `main`）維持唯讀實體保護；預覽環境 `code-to-know-web-preview`（綁定 `develop`）目前尚未建立於 Render 雲端，規劃採 Static Site 獨立部署。
2. **Demo Mode 安全斷流經代碼級實證**：`frontend/src/services/api.ts`（L13-L37, L148-L167）經代碼審查與單元測試證實，在啟用 `VITE_DEMO_MODE=true` 或在缺少 `VITE_API_URL` 時，前端全面啟用 Fail-Safe 攔截，**零外部請求、零連線本機 localhost、零連接 Production 資料庫**。
3. **Rollback 與煙霧測試規格化**：針對建置失敗、HTTP 異常、Chunk 404、配置錯誤及正式站偶合 5 大情境建立精確復原 Runbook，並規劃四維度煙霧測試清單。
4. **邊界恪守**：全過程維持 **Staged = 0**，未執行任何 Git 寫入、未建立 Render 服務、未修改環境變數值。

---

## 2. Baseline Preflight (即時基準狀態核驗)

```text
================================================================================
Git Baseline Preflight Verification
================================================================================
Current Branch        : develop
HEAD Commit SHA       : bbcfe75da5b432242e1ebf4ec5f12fd9b2956dab
origin/develop Commit : bbcfe75da5b432242e1ebf4ec5f12fd9b2956dab (Ahead = 0, Behind = 0)
origin/main Commit    : 502ccbc641c09ab1598fa105f5a6d98cc685dcd8 (Untouched)
Staged (Index) Files  : 0
Modified Tracked Files: 29
Untracked Files (Pre) : 110
Deleted Files         : 0
Merge Conflicts       : 0
.gitignore Integrity  : 100% Intact (Unmodified)
Authoritative Baseline: docs/quality/PREVIEW_DEPLOYMENT_BATCH7_FINAL_MANIFEST.md
Batch 10 Report Check : docs/quality/PREVIEW_DEPLOYMENT_BATCH10_REPORT.md (Exists)
================================================================================
```

---

## 3. Render Service Architecture Audit (雲端架構盤點)

### 3.1 Production 正式服務 (`code-to-know-web`)
- **服務名稱**：`code-to-know-web`
- **服務類型**：Static Site
- **綁定分支**：`main`
- **Root Directory**：`frontend`
- **Build Command**：`npm ci && npm run build`
- **Publish Directory**：`dist`
- **正式網域**：`https://code-to-know-web.onrender.com`
- **Auto-Deploy**：已啟用（推送至 `main` 時自動部署）
- **環境變數盤點**：僅允許必要公開設定（無機密）

### 3.2 Preview 預覽服務 (`code-to-know-web-preview`)
- **服務現狀**：**尚未在 Render 建立 (NOT CONFIGURED)**，零運算資源消耗。
- **未來規劃藍圖**：
  - **建議服務名稱**：`code-to-know-web-preview`
  - **指定分支**：`develop`（專屬研發預覽分支）
  - **服務類型**：`Static Site`（依現有 Vite 純靜態架構構建）
  - **Root Directory**：`frontend`
  - **Build Command**：`npm ci && npm run build`
  - **Publish Directory**：`dist`
  - **Preview 專屬網址**：由 Render 自動生成（如 `https://code-to-know-web-preview.onrender.com`）
  - **Auto-Deploy 策略**：預計在首次手動建置驗證與環境變數隔離確認後，才評估開啟。

---

## 4. Preview / Production Isolation Matrix (隔離矩陣)

| 隔離維度 | Production (`main`) | Preview (`develop`) | 驗證證據 / 狀態 |
| :--- | :--- | :--- | :---: |
| **Git 分支** | `main` (`502ccbc`) | `develop` (`bbcfe75`) | **VERIFIED** |
| **雲端服務** | `code-to-know-web` | 預計 `code-to-know-web-preview` | **DOCUMENTED ONLY** (待建立) |
| **資料庫連線**| 正式 PostgreSQL (若有) | **嚴格禁止連線 Production DB** | **VERIFIED** (靜態站無 DB 代碼) |
| **Secrets 機密**| Production 獨立金鑰 | 獨立 Preview 專用配置 / 零 Secrets | **VERIFIED** (前端不含機密) |
| **電子郵件** | 正式郵件服務 | **完全停用或 Console Mock** | **VERIFIED** (前端零 SMTP 呼叫) |
| **AI 服務** | 正式 AI 端點 | 安全 Mock / 沙盒展示模式 | **VERIFIED** (`AICoachPage` 本地安全展示) |
| **公開網域** | `code-to-know-web.onrender.com` | 獨立預覽 URL (Render 指派) | **DOCUMENTED ONLY** |
| **觸發工作流**| `main` 推送觸發 | `develop` 獨立觸發 | **DOCUMENTED ONLY** |
| **真實使用者資料**| 正式環境數據 | **嚴格禁止使用** (僅用示範學員/教師) | **VERIFIED** (`DEMO_STUDENT_USER`) |
| **破壞性操作**| 正式環境防護 | **完全停用 (Disabled / Blocked)** | **VERIFIED** (唯讀攔截) |

---

## 5. Preview Environment Variable Audit (環境變數安全規格表)

> [!CAUTION]
> 前端 Vite 專案中凡帶有 `VITE_` 前綴之變數均會被編譯進瀏覽器 Bundle，**絕對禁止放入任何金鑰、密碼或 Secrets**！

| 環境變數名稱 | Preview 必要性 | 安全值類型 | 允許與 Prod 共用 | 安全驗證與 Fail-Safe 行為 |
| :--- | :---: | :---: | :---: | :--- |
| `VITE_DEMO_MODE` | **必需** (`true`) | Boolean 字串 (`"true"`) | **否** | 設為 `true` 時強制斷流，所有網路請求皆攔截為展示模式。 |
| `VITE_API_URL` | **可選** (留空) | URL 字串 (空字串或獨立預覽 API) | **否** | 若留空且在 Prod 建置模式下，觸發 `isProductionApiMissing` 阻斷，絕不 fallback 至 localhost。 |
| `DATABASE_URL` | **嚴格禁止** | 連線字串 | **否 (嚴重違規)** | 前端靜態站禁止配置此變數，後端若部署必須連接獨立隔離 DB。 |
| `SESSION_SECRET`| **嚴格禁止** | 隨機金鑰 (Min 32 字元) | **否** | 純前端無 Session 機密，若後端預覽需獨立生成，絕不共用。 |
| `CSRF_SECRET` | **嚴格禁止** | 隨機金鑰 | **否** | 前端展示模式自動回傳 `demo-csrf-token`，不調用後端。 |
| `SMTP_*` | **嚴格禁止** | 郵件伺服器帳密 | **否** | 預覽站一律停用真實郵件發送。 |
| `AI_API_KEY` | **嚴格禁止** | 第三方 AI 金鑰 | **否** | 禁止於預覽前端或未隔離環境注入生產金鑰。 |

---

## 6. Demo Mode / Mock Isolation Verification (斷流程式邏輯查核)

經實體查核 `frontend/src/services/api.ts` 與 `frontend/tests/production-api-safety.test.ts`：

### 查核點 1：啟動條件與 Base URL 解析
- **檔案路徑**：`frontend/src/services/api.ts` (L13-L37)
- **現行行為**：
  ```typescript
  const isDemo = options?.isDemo ?? (import.meta.env.VITE_DEMO_MODE === 'true');
  const isProd = options?.isProd ?? Boolean(import.meta.env.PROD);
  const rawUrl = (options?.envApiUrl ?? import.meta.env.VITE_API_URL ?? '').trim();
  const baseUrl = isDemo ? '' : rawUrl ? rawUrl : isProd ? '' : 'http://localhost:4000/api';
  ```
- **安全分析**：當 `VITE_DEMO_MODE=true` 時，`baseUrl` 強制設定為空字串 `''`；在正式 Production 建置若缺少 `VITE_API_URL`，`baseUrl` 亦為 `''`，**絕對不 fallback 至 localhost:4000**。
- **驗證狀態**：**VERIFIED** (單元測試通過)。

### 查核點 2：請求攔截與外部網路斷流
- **檔案路徑**：`frontend/src/services/api.ts` (L148-L167)
- **現行行為**：
  ```typescript
  if (isDemoMode) {
    return {
      success: false,
      error: { code: 'DEMO_MODE_NOTICE', message: '展示模式已啟用，所有操作皆為前端純靜態模擬，不發送外部網路請求。' }
    };
  }
  ```
- **安全分析**：在呼叫底層 `fetch()` 前直接 short-circuit 返回，阻絕任何外部網路外流。
- **驗證狀態**：**VERIFIED** (單元測試通過)。

### 查核點 3：示範假資料隔離
- **檔案路徑**：`frontend/src/services/api.ts` (L53-L69)
- **現行行為**：使用硬編碼之 `DEMO_STUDENT_USER` (`student.demo@codetoknow.edu`) 與 `DEMO_TEACHER_USER` (`teacher.demo@codetoknow.edu`)。
- **安全分析**：完全不接觸任何真實使用者個資。
- **驗證狀態**：**VERIFIED**。

---

## 7. Build & Deployment Pipeline Audit (建置管線稽核)

| 管線步驟 | 規格與指令 | 現況分類 | 驗證證據 |
| :-: | :--- | :---: | :--- |
| **1. 依賴安裝** | `npm ci` | **Existing & Verified** | 遵循 `package-lock.json` 精確鎖定版本 |
| **2. TypeScript 驗證**| `tsc --noEmit` | **Existing & Verified** | 前端建置前置檢查，0 錯誤 |
| **3. 前端 Bundle** | `npm run build` (Vite) | **Existing & Verified** | 2.69s 完成，產出 `dist/`，模組拆分成功 |
| **4. 產物目錄核驗** | 檢查 `dist/index.html` | **Existing & Verified** | 產出大小 3.78 kB (gzip 1.65 kB) |
| **5. SPA 路由重整** | SPA Rewrite (`/* -> /index.html`) | **Planned** | 需於 Render 服務後台設定 Rewrite 規則 |
| **6. 動態 Chunk 重試**| `lazyWithRetry.ts` | **Existing & Verified** | 自動單次全頁重整，具備防死循環標記 |
| **7. 雙層錯誤捕捉** | `ErrorBoundary.tsx` | **Existing & Verified** | 具備品牌降級畫面與重試按鈕 |
| **8. 預覽站健康檢查** | HTTP 200 GET `/` | **Planned** | 服務建立後以 cURL / 瀏覽器執行 |
| **9. 功能煙霧測試** | 依第 9 節測試藍圖驗收 | **Planned** | 部署完畢後執行 |
| **10. 失敗回復機制** | 依第 8 節 Rollback Runbook | **Planned** | 待命機制 |

---

## 8. Preview Deployment Failure & Rollback Plan (復原應變計畫)

```mermaid
flowchart TD
    A["Preview 部署/運行事件觸發"] --> B{"事件情境判定"}
    B -->|"Scenario A: 建置失敗"| C["終止部署 / 保留 Render 日誌 / Production 零影響"]
    B -->|"Scenario B: HTTP 5xx 異常"| D["標記服務不可用 / 檢查靜態 Rewrite / 停止驗收"]
    B -->|"Scenario C: Chunk 404"| E["觸發 lazyWithRetry / 驗證快取版本 / 檢查 SPA fallback"]
    B -->|"Scenario D: 環境變數誤設"| F["立即停止測試 / 禁止用 Prod Secrets / 重設 Preview 變數"]
    B -->|"Scenario E: 意外正式站耦合"| G["立即判定 BLOCKED / 終止所有 Preview / 啟動隔離審查"]
```

- **Scenario A (建置失敗)**：Render 自動阻斷部署，線上不切換流量，正式環境 100% 不受波及。
- **Scenario B (預覽站 HTTP 異常)**：停止驗收並下載 Build Log，嚴禁透過修改正式站配置來排查預覽站。
- **Scenario C (缺少資產 / Chunk 404)**：驗證 `lazyWithRetry` 是否自動全頁更新；確認 Render 是否正確設定 Static Rewrite (`/* -> /index.html`)。
- **Scenario D (預覽環境變數誤設)**：嚴禁將 Production Secrets 貼入 Preview 服務；立即將 `VITE_DEMO_MODE` 重置為 `"true"`。
- **Scenario E (意外正式站耦合)**：若發現 Preview 發送任何請求至 Production API 或資料庫，**立即判定 BLOCKED 並刪除該預覽服務**。

---

## 9. Preview Smoke Test Blueprint (預覽站首次煙霧測試藍圖)

### 9.1 Basic 基礎網路與連線驗收
- [ ] **HTTP 狀態**：GET `/` 返回 HTTP 200 OK。
- [ ] **SSL/TLS**：Render 官方 HTTPS 憑證有效。
- [ ] **SPA 重整**：重新整理 `/certifications` 與 `/ai-coach` 不出現 404。
- [ ] **Console 檢查**：瀏覽器開發者工具零 Uncaught Exception、零 404 報錯。

### 9.2 Frontend 前端渲染與品質修復驗收
- [ ] **首頁體驗**：Hero、導覽列、頁尾、雙受眾切換視角互動正常。
- [ ] **Q1 ErrorBoundary**：觸發異常時正確顯示品牌 Fallback 畫面，按鈕支援重試。
- [ ] **Q2 延遲載入**：點擊各重型分頁時動態載入對應 Chunk（網路面板可見個別 JS 下載）。
- [ ] **RWD 響應式**：手機版 (375px) 漢堡選單展開正常，平板 (768px) 版面自適應。

### 9.3 Safety 安全與隔離驗收
- [ ] **展示模式橫幅**：確認介面明確提示「展示模式已啟用」。
- [ ] **零外部請求**：點擊登入、註冊或保存進度時，網路面板無任何外部 API 傳輸。
- [ ] **無真實個資**：登入示範帳號顯示為「訪客示範學員」或「示範認證教師」。
- [ ] **正式站隔離**：完全無連向 `code-to-know-web.onrender.com` 之網路流量。

---

## 10. Preview Deployment Readiness Scorecard (就緒計分卡)

| 評估項目 | 狀態 | 判定依據 / 備註 |
| :--- | :---: | :--- |
| **Repository Baseline** | **PASS** | `develop` 分支對齊，HEAD SHA 鎖定 |
| **C1/C2 Manifest** | **PASS** | 37 檔數學集合封閉，Batch 7~10 審查通過 |
| **Git Staging 授權** | **PENDING** | 待用戶確認發布指令 |
| **Commit 授權** | **PENDING** | 待用戶確認發布指令 |
| **Push 授權** | **PENDING** | 待用戶確認發布指令 |
| **倉庫公開性狀態** | **UNKNOWN** | 本地無授權，標記 UNKNOWN |
| **Preview 分支隔離** | **PASS** | `develop` 與 `main` 實體分流 |
| **Render 服務建立** | **PENDING** | 雲端服務尚未建立 (待建立) |
| **環境變數配置** | **PENDING** | 需配置 `VITE_DEMO_MODE=true` |
| **資料庫實體隔離** | **PASS** | 前端純靜態站，絕無連線資料庫代碼 |
| **電子郵件隔離** | **PASS** | 前端純展示模式，零 SMTP 機制 |
| **AI 服務隔離** | **PASS** | 前端本地認知鷹架，零外部金鑰傳輸 |
| **前端建置能力** | **PASS** | `npm run build` 耗時 2.69s 零錯誤 |
| **單元測試健康度** | **PASS** | Q1/Q2 (17)、映射 (15)、後端離線 (256) 全綠燈 |
| **正式生產站保護** | **PASS** | `origin/main` 保持未觸碰，零干擾 |

---

## 11. Findings & Risks (發現事項與風險評估)

1. **SPA 404 Rewrite 依賴 (低風險)**：
   - Render Static Site 若未配置 Rewrite 規則 (`/* -> /index.html`)，直接重新整理子路徑可能會出現 Render 404。
   - **處置方案**：在建立 Render 服務時，於 Redirects/Rewrites 設定中加入 `/* -> /index.html`。
2. **Commit 3 20 份報告未公開授權 (低風險)**：
   - Commit 3 中 20 份內部規劃與部署審查報告保持本機封存，不影響 Commit 1 與 Commit 2 之預覽站建置。

---

## 12. Final Verdict (最終閘門判定)

# **`BLUEPRINT READY`**

- **判定依據**：
  1. 獨立預覽站架構規格（名稱、分支、根目錄、建置指令、產出目錄）已完整定義。
  2. 正式站與預覽站之實體隔離矩陣與證據齊備。
  3. 前端 Demo Mode 斷流邏輯經過源碼級與單元測試雙重驗證。
  4. 涵蓋 5 大異常情境之 Rollback Runbook 與 4 大維度煙霧測試藍圖已就緒。
  5. 零機密洩漏、零正式站耦合風險。
- **重要聲明**：**本判定代表部署藍圖與安全機制已完全就緒，不代表 Render 服務已建立，亦不代表已執行任何 Git 寫入操作**。

---

## 13. 下一階段建議 (Next Recommended Batch)

建議下一步推進 **Preview Deployment Batch 12 — Staging Execution Authorization & Verification**：
1. **執行 Commit 1 Staging**：正式加入 24 檔，執行暫存區查核。
2. **執行 Commit 2 Staging**：依序執行 9 檔 Tracked updates 與 4 檔 Untracked additions。
3. **完成 Commit 提交**：在本地 `develop` 建立乾淨、模組化之 Commit。
4. **準備建立 Render 預覽服務**：依據本藍圖在 Render 後台進行服務建立與變數設定。
