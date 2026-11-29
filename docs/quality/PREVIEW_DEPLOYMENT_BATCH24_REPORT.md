# CODE TO KNOW｜Preview Deployment Batch 24
## Existing Render Service PR Preview Recovery & Merge Safety Audit 執行報告
### 密級標註：`REVIEW-BEFORE-PUBLIC / STRICTLY LOCAL UNTIL REVIEWED` (因遠端儲存庫為公開，本報告嚴禁提交至遠端)

---

## 1. 任務執行概述 (Executive Summary)

本報告為 **Preview Deployment Batch 24** 之正式產出。本批次依據使用者原先核准之最佳化架構方案，恢復採用 **既有 Render 正式靜態服務 (`code-to-know-web`) 搭配 GitHub Pull Request Previews** 之輕量、隔離且具備自動生命週期管理之預覽方案。

本方案明確規範：
- **不建立第二個長期 Render 服務**（如 `code-to-know-web-preview`），避免資源冗餘與配置分歧。
- **Production 繼續鎖定 GitHub `main`** 分支，零受干擾。
- **開發與功能推進維持在 GitHub `develop`** 分支。
- **以 PR Preview 作為臨時驗收網址**，PR 關閉或合併後由 Render 自動回收銷毀。
- **本批次嚴格為唯讀稽核**：不建立 PR、不啟動預覽、不合併、不部署。

### 1.1 核心成果摘要
1. **GitHub `main...develop` 分支差異完整盤點 (100% 覆蓋)**：
   - `origin/main` 鎖定於 `502ccbc641c09ab1598fa105f5a6d98cc685dcd8`。
   - `origin/develop` 指向 `7a95bde21fc04cb372ef6b8f9faa66e2d9ac54fd`。
   - `develop` 領先 `main` 恰好 **4 個 Commits**（0 落後），涵蓋 114 個變更檔案。
   - 經檢查，無任何敏感金鑰、無 Prisma Migration、無資料庫變更。
   - 本地 102 份 C3 文檔 **0 份包含於上述 Commits 中**。
2. **Render 官方 PR Preview 相容性查核**：
   - 既有服務 `code-to-know-web` 為 Git-backed Static Site，完全支援 Render Pull Request Previews 功能。
   - 當發起 `develop` $\rightarrow$ `main` 之 Pull Request 時，Render 可自動建置出獨立臨時網址（例如 `https://code-to-know-web-pr-<number>.onrender.com`）。
3. **環境變數繼承風險評定與隔離方案**：
   - PR Preview 預設會繼承基礎服務環境變數。為杜絕 Production API 誤連風險，必須於 Render 控制台之 PR Preview 專屬設定中覆寫 **`VITE_DEMO_MODE=true`**。
   - 由於終端機未配置 Render API 金鑰，標記為：`REQUIRES MANUAL DASHBOARD VERIFICATION`。
4. **Go / No-Go 門檻判定**：
   - 本批次為唯讀查核階段，標記為 **`HOLD (NO-GO FOR PR CREATION IN BATCH 24)`**。
   - 待專案負責人於 Render Dashboard 確認 PR Preview 覆寫變數後，即可進入 Batch 25 發起 PR 與啟動預覽。

---

## 2. GitHub 分支差異完整審查 (`main...develop`)

### 2.1 基準對齊狀態
- **儲存庫**：`Leonjay990414/CODE-TO-KNOW` (Public)
- **Base 分支 (Production)**：`origin/main` (`502ccbc641c09ab1598fa105f5a6d98cc685dcd8`)
- **Head 分支 (Development)**：`origin/develop` (`7a95bde21fc04cb372ef6b8f9faa66e2d9ac54fd`)
- **分支計數**：`develop` Ahead 4, Behind 0

### 2.2 4 個提交逐檔詳細分析表

| # | Commit SHA | 提交時間 | 提交訊息 | 變更總檔案 | 前端變更 | 後端變更 | 資料庫/Schema | 說明與安全評級 |
| :-: | :--- | :---: | :--- | :---: | :---: | :---: | :---: | :--- |
| 1 | `763d6498a1` | 2026-11-18 | `feat(sync): complete Wave 0 Batch 1 inventory, P1/P2 fixes, Phase 5 game/AI modules, and 10 Master registers` | 83 | 49 | 0 | 0 | 專案初始化同步，包含 10 份 Master 清冊與 Phase 5 遊戲模組。無機密、無 DB 異動。**[SAFE]** |
| 2 | `bbcfe75da5` | 2026-11-19 | `chore: save 2026-11-19 P07 and P08 progress` | 6 | 0 | 5 | 1 (`auth.schema.ts`) | P07/P08 認證 Zod 驗證架構，無 SQL Migration，無破壞性變更。**[SAFE]** |
| 3 | `dd13866e01` | 2026-11-22 | `feat(preview): finalize frontend runtime and loading improvements` | 24 | 23 | 0 | 0 | **Commit 1**：Q1 ErrorBoundary、Q2 Route Lazy Loading、UI 資產優化。**[SAFE]** |
| 4 | `7a95bde21f` | 2026-11-22 | `fix(preview): harden backend security and practical task support` | 13 | 2 | 8 | 0 | **Commit 2**：CSRF 防護、日誌脫敏、題組代碼映射工具。**[SAFE]** |

### 2.3 檔案分類匯總統計
- **總相異檔案數 (Unique Files Changed)**：**114 檔**
- **前端代碼 (Frontend)**：73 檔（含 UI 組件、樣式表、單元測試、題庫資料）
- **後端代碼 (Backend)**：13 檔（含中介軟體、路由模組、測試腳本）
- **架構規範與說明文件**：28 檔（Master Registers、`.agents/rules/`、`games/README.md`、`prototype/README.md`）
- **Prisma Schema / SQL Migration**：**0 檔**（未進行任何資料庫變更）
- **機密與敏感資訊**：經掃描零私鑰、零 API Key、零密碼。
- **C3 敏感審查文檔**：**0 檔**（本機 102 份 C3 檔案維持 Untracked，未進入 `develop`）

---

## 3. Render PR Preview 相容性審查 (PR Preview Compatibility Audit)

查核 Render 官方 Pull Request Previews 機制於本專案之適用性：

1. **基礎服務類型確認**：
   - `code-to-know-web` 為 Render **Static Site**，完全相容 PR Previews。
   - 服務綁定於 GitHub `main` 分支。
2. **PR Preview 觸發與運作機制**：
   - 當發起 `develop` $\rightarrow$ `main` 的 PR 時，Render 會識別此 PR 並依據基礎服務配置，自動啟動一個**臨時預覽實例**。
   - 該實例擁有獨立的隨機網址，格式通常為：`https://code-to-know-web-pr-<PR_NUMBER>.onrender.com`。
   - 預覽實例在 PR 關閉或合併時會被 Render 自動銷毀，零遺留資源，無月租開銷。
3. **手動觸發 (Manual) vs 自動觸發 (Automatic)**：
   - **強烈建議設定為 Manual PR Previews**：避免每次任意草稿 PR 均自動建置，僅在專案負責人確認時才發起建置。
4. **預覽本質定位宣告**：
   - 本預覽為**純前端靜態預覽（Static Frontend Preview）**。
   - 本專案尚未部署獨立 Preview Backend 與 Database，此預覽僅用於驗收前端視覺、RWD、SPA 路由與 Demo Mode。

---

## 4. Production 環境變數繼承風險審查 (Env Var Inheritance Audit)

Render 在建立 PR Preview 時，預設會複製基礎服務之環境變數。針對 Vite 編譯期環境變數進行深度風險評估：

| 環境變數名稱 | 是否編譯進公開 JS | 是否可能連上 Production API | 預覽實例是否必須覆寫 | 建議設定值 | 風險評級與緩解措施 |
| :--- | :---: | :---: | :---: | :---: | :--- |
| **`VITE_DEMO_MODE`** | ✅ 是 | ❌ 否（設為 true 時） | **【必須覆寫】** | `true` | **CRITICAL**。若未覆寫且繼承了 Production（未設定），預覽將無法展示學員/教師模擬功能。必須在 Render PR Preview 設定中強制設為 `true`。 |
| **`VITE_API_URL`** | ✅ 是 | ⚠️ 若存在則有風險 | **【必須清空或覆寫】** | `""` (留空) | **HIGH**。若正式服務配置了後端 API，PR Preview 繼承後可能嘗試跨域發送請求。覆寫為空字串或依賴 `VITE_DEMO_MODE=true` 進行短路攔截。 |
| **`VITE_BASE_PATH`** | ✅ 是 | ❌ 否 | 建議設定 | `/` | **LOW**。確保所有靜態資源與代碼分割 chunks 以絕對路徑載入。 |
| **`NODE_VERSION`** | ❌ 否 (僅建置期) | ❌ 否 | 建議設定 | `20` | **LOW**。保證雲端建置環境與本地 Node.js 20 LTS 一致。 |

> [!IMPORTANT]
> **雲端實際設定驗證宣告**：  
> 由於本地環境未持有 Render API 金鑰，無法透過程式碼直接讀取 Render 控制台目前設定。  
> 狀態標註：**`REQUIRES MANUAL DASHBOARD VERIFICATION`**。  
> 專案負責人必須在 Render 控制台確認 PR Preview 專屬環境變數已加入 `VITE_DEMO_MODE=true`。

---

## 5. 預覽啟用前必要條件查核 (Go / No-Go Checklist)

在發起 PR 與啟動預覽前，必須滿足以下 7 項安全門檻：

| 門檻項目 | 檢驗條件 | 實測狀態 | 評定 |
| :--- | :--- | :--- | :---: |
| **G1. 差異審查完備** | 4 個 Commit 逐檔查核完成，無異常破壞性代碼 | 114 個相異檔案全數查核通過 | ✅ PASS |
| **G2. C3 敏感文檔隔離** | 公開 PR 檔案清單中 0 份 C3 文檔 | 102 份 C3 文檔維持本機 Untracked | ✅ PASS |
| **G3. 基礎服務確認** | 基礎服務為 `code-to-know-web` (Static Site on `main`) | 實測 HTTP 200 Live，配置相符 | ✅ PASS |
| **G4. 機密與金鑰清零** | 差異代碼中無任何私鑰、Token 或 Production 密碼 | 掃描結果 0 處匹配 | ✅ PASS |
| **G5. 後端/DB 零連線** | 不部署或連線至 Production 後端或資料庫 | 純前端靜態建置，無資料庫代碼 | ✅ PASS |
| **G6. 預覽模式設定確認** | 建議採用 Manual PR Previews 模式 | 待控制台確認切換 | ⚠️ PENDING |
| **G7. Demo Mode 覆寫確認**| Render PR Preview 環境變數需配置 `VITE_DEMO_MODE=true` | 需由專案負責人手動確認 | ⚠️ PENDING |

- **Go / No-Go 綜合判定**：
  $$\mathbf{GATE\ VERDICT:\ HOLD\ —\ NO-GO\ FOR\ PR\ CREATION\ IN\ BATCH\ 24}$$
  *(原因：G1～G5 技術稽核已完全通過；G6、G7 屬 Render Dashboard 專屬控制台設定，待專案負責人完成後方可放行 PR 建立)*

---

## 6. Render 控制台手動設定指引 (Dashboard Manual Verification Guide)

專案負責人請依照以下步驟於 Render 儀表板進行確認與設定：

1. **登入儀表板**：造訪 [https://dashboard.render.com](https://dashboard.render.com)。
2. **選取正式服務**：點選進入 `code-to-know-web` 靜態網站服務。
3. **進入 PR Preview 設定頁**：
   - 點擊左側選單 **"Settings"** $\to$ 找到 **"Pull Request Previews"** 區塊。
   - 將 PR Previews 設定切換為 **"Yes"**（或選擇 **"Manual"** 手動觸發）。
4. **設定 PR Preview 專用環境變數 (Preview Environment Variables)**：
   - 在 Pull Request Previews 區塊下方，點擊 **"Add Environment Variable"**：
     - **Key**：`VITE_DEMO_MODE`，**Value**：`true`
     - **Key**：`VITE_BASE_PATH`，**Value**：`/`
     - **Key**：`NODE_VERSION`，**Value**：`20`
   - 點擊 **"Save Changes"**。

---

## 7. 推進至 Batch 25 之條件說明

一旦專案負責人完成上述 Render Dashboard 設定，本專案即具備進入 **Preview Deployment Batch 25** 的充分條件：
1. **Batch 25 預計工作**：
   - 建立 GitHub Pull Request（`develop` $\rightarrow$ `main`），標題為：`feat(preview): verified frontend runtime improvements and backend hardening`。
   - 於 PR 說明中標註「Preview Testing Only - Do Not Merge」。
   - 觸發 Render PR Preview 建置。
   - 取得並驗證 Render PR 專屬預覽網址（`code-to-know-web-pr-*.onrender.com`）。

---

## 8. 最終驗收判定 (Final Verdict)

$$\mathbf{FINAL\ VERDICT:\ CONDITIONAL\ PASS\ —\ BRANCH\ DIFF\ AUDIT\ PASS\ —\ RENDER\ PR\ PREVIEW\ CONFIGURATION\ PENDING\ MANUAL\ VERIFICATION}$$

**判定說明**：
- **技術審查全面通過**：GitHub `main...develop` 的 4 個 Commits 與 114 個變更檔案全量審查合格，C3 文檔 100% 隔離，零機密洩漏，前端建置健全。
- **雲端設定待人工確認**：Render 官方 PR Preview 方案適用性確認完畢，環境變數覆寫指引已備妥，待專案負責人完成控制台變數配置後即可進入 Batch 25。
