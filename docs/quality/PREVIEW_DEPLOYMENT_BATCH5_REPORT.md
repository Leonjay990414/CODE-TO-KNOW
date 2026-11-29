# CODE TO KNOW｜Preview Deployment Batch 5
## Final Release Gate & Synchronization Strategy Report

- **專案名稱**：CODE TO KNOW 碼上學 (Learn Beyond Limits)
- **執行日期**：2026-11-22
- **執行批次**：Preview Deployment Batch 5（GitHub develop 同步前最終發布閘門審查與同步策略規劃）
- **當前分支**：`develop`
- **HEAD Commit**：`bbcfe75da5b432242e1ebf4ec5f12fd9b2956dab` (`chore: save 2026-11-19 P07 and P08 progress`)
- **遠端分支**：`origin/develop` (`bbcfe75da5b432242e1ebf4ec5f12fd9b2956dab`)，Ahead = 0、Behind = 0
- **正式分支**：`origin/main` (`502ccbc641c09ab1598fa105f5a6d98cc685dcd8`)，維持嚴格隔離，零碰觸
- **最終判定**：**`READY FOR SYNCHRONIZATION EXECUTION PLAN`**（同步策略、檔案範圍、相依性、公開風險及回復方式均已明確；未執行任何 Commit / Push，嚴禁推向 main）

---

## 1. Executive Summary (執行摘要)

本報告承接 Preview Deployment Batch 1～4 之完整成果，依據已完成之 135 個異動與未追蹤檔案清單，進行 GitHub `develop` 同步前的最後發布閘門審查：

1. **Git 狀態與一致性即時確認**：
   - 經實測檢驗：工作目錄精確維持 **29 個 Modified 檔案**、**106 個 Untracked 檔案**（含 Batch 4 報告），Staged = 0，Deleted = 0，Conflicts = 0，Ahead/Behind = 0。
2. **Repository Visibility 與公開曝露風險評估**：
   - 本機工具環境因無 GitHub 驗證授權，倉庫可見性（Public/Private）依規範明確標記為 **`UNKNOWN`**。
   - 對 P08 規劃文件（6 檔）及深度資安稽核報告（32 檔）在公開倉庫下的潛在技術架構與攻擊面曝露風險，進行標記並列為 **`NEEDS REVIEW`**。
3. **135 檔案相依性與發布策略深度對比**：
   - 全面比較 Full Develop Synchronization（全量同步）、Preview Minimum Release（預覽最小發布）與 Audited Grouped Synchronization（審核分組同步）三種策略。
   - 依專案維護性、語意清晰度與資安防護要求，**正式推薦採用「Strategy C：審核分組同步」**，將發布切分為核心預覽前端、後端與工具、以及專案文件三階段有序推進。
4. **完備的 Rollback & Recovery 復原方案**：
   - 建立涵蓋本地端（Local）、GitHub 遠端及 Render 雲端之三層復原流程，確保在任何建置異常或推播失誤時，均具備無損、快速且不破壞正式站點的復原路徑。

---

## 2. Git State Final Verification (Git 狀態即時核驗)

於本批次啟動時以唯讀指令即時讀取：

| 查核指標 | 預期參考值 | 實際讀取數值 | 狀態評估 | 說明 |
| :--- | :---: | :---: | :---: | :--- |
| **Current Branch** | `develop` | `develop` | **MATCH** | 處於指定開發分支 |
| **HEAD SHA** | `bbcfe75...` | `bbcfe75da5b432242e1ebf4ec5f12fd9b2956dab` | **MATCH** | 吻合最後一次保存之 commit |
| **origin/develop SHA**| `bbcfe75...` | `bbcfe75da5b432242e1ebf4ec5f12fd9b2956dab` | **MATCH** | 本地與遠端完全對齊 |
| **origin/main SHA** | `502ccbc...` | `502ccbc641c09ab1598fa105f5a6d98cc685dcd8` | **MATCH** | 正式站指標穩定 |
| **Modified Tracked** | 29 | **29** | **MATCH** | 無非預期修改檔案 |
| **Untracked Files** | 106 | **106** | **MATCH** | 包含 Batch 4 報告在內之精確數值 |
| **Staged (Index)** | 0 | **0** | **MATCH** | 暫存區維持乾淨 |
| **Deleted Files** | 0 | **0** | **MATCH** | 零檔案被刪除 |
| **Merge Conflicts** | 0 | **0** | **MATCH** | 零衝突狀態 |

> **正式站保護確認**：`origin/main` 維持鎖定，本地無任何操作碰觸 `main` 分支。

---

## 3. GitHub Repository Visibility & Public Exposure Risk (公開資訊風險審查)

針對目標 GitHub 倉庫 `Leonjay990414/CODE-TO-KNOW` 進行公開性與機敏度審查：

### 3.1 Repository Visibility 判定
- **狀態**：**`UNKNOWN`**
- **判定依據**：本機未安裝 GitHub CLI (`gh`)，且未經授權之匿名 GitHub API 請求觸發 HTTP 403 限制，無法從本機 Git 工作目錄技術斷定遠端倉庫為 Public 還是 Private。依防護準則，**嚴格標記為 UNKNOWN，不得主觀猜測**。

### 3.2 潛在資訊公開風險評估 (若倉庫為 Public)

| 檔案 / 目錄路徑 | 內容性質 | 潛在公開風險分析 | 審查判定 | 建議處置方式 |
| :--- | :--- | :--- | :---: | :--- |
| **`docs/master/wave3/batch1/`** (6 檔) | P08 規劃文件 (系統架構、權限矩陣、測試規格) | 包含尚未開發上線之班級管理資料庫結構、權限校驗邊界與 UID 矩陣，可能提前暴露未完成功能之技術細節。 | **`NEEDS REVIEW`** | 於同步前由操作者確認是否適合公開，或於分組 Commit 中延後提交。 |
| **`docs/quality/`** (32 檔) | 獨立品質稽核、Hallmark 審查、修復驗證報告 | 包含系統修復前之潛在弱點分析（如早期未設定 Error Boundary、Chunk 載入重試等細節）。 | **`NEEDS REVIEW`** | 報告證明了系統已落實最高資安修復；若倉庫公開，由專案負責人確認是否全量發布。 |
| **`frontend/src/services/api.ts`** | 展示模式假資料 (Mock Data) | 包含展示用學校名稱（如 `國立示範高級中學`、`市立大安高級工業職業學校`）與虛擬教師姓名（`張志豪`、`陳美玲`）。 | **`NEEDS REVIEW`** | 確認僅為公開示範文案，無真實個人身分證字號或私密個資，符合隱私規範。 |
| **正式生產金鑰與密鑰** | 全站 43 檔掃描產物 | 前述 Batch 4 證實命中項皆為單元測試斷言與 dummy payload。 | **SAFE** | 零真實密鑰，無洩漏風險。 |

---

## 4. 135 Files Final Release Strategy (分類發布相依性分析)

針對 Batch 4 確立之 R1～R6 類別，進行執行時期必要性與環境相依性查核：

### 4.1 R1 — Preview Runtime (1 檔: `frontend/index.html`)
- **角色**：Vite SPA 靜態建置與瀏覽器載入之根入口。
- **變更點**：字體預載入、無障礙語意標籤與全站 SEO Meta 標籤更新。
- **必要性**：**Preview 絕對必需**。

### 4.2 R2 — Q1/Q2 Remediation & Integration (5 檔)
- **檔案**：`App.tsx` (M), `ErrorBoundary.tsx` (??), `lazyWithRetry.ts` (??), `error-boundary.test.tsx` (??), `route-lazy-loading.test.tsx` (??)
- **必要性**：**Preview 核心目標與品質基石**。缺少任何一檔將導致前端 TypeScript 編譯中斷或遺失系統韌性。

### 4.3 R3 — Protected Existing Changes (27 檔)
- **前端元件與頁面 (18 檔)**：
  - 涵蓋 Navbar, Footer, Hero, 題庫頁, 術科教學頁, CSS Token 等。
  - **相依性分析**：`App.tsx` 中的動態 import 與路由渲染均直接引用這些頁面。若未同步，Vite 在建置或瀏覽器動態拉取 Chunk 時將引發找不到模組之編譯或執行時期錯誤。**此 18 檔前端修改為 Preview 執行所必需**。
- **後端模組與路由 (7 檔)**：
  - 涵蓋 `app.ts`, `csrf.ts`, `error-handler.ts`, `admin.routes.ts`, `classroom.routes.ts`, `teacher.routes.ts`, `safe-error-logger.test.ts`。
  - **相依性分析**：Render Static Site 建置設定為 `Root Directory: frontend`，建置管線不觸碰後端；但保留此 7 檔為確保全庫離線回歸測試 100% 通過。
- **全域規則 (2 檔)**：`.agents/rules/` 規則文件，作為開發規範依據。

### 4.4 R4 — Project Documentation (98 檔)
- **包含**：`docs/README.md` (1), `docs/master/` (65), `docs/quality/` (32)。
- **相依性分析**：前端靜態建置完全不依賴 `docs/`；文件作為專案開發軌跡、品質修復佐證與合規紀錄。

### 4.5 R5 — Other Existing Assets (4 檔)
- **包含**：`csrf-protection.test.ts`, `practicalTaskCodeMap.ts`, `practical-task-code-map.test.ts`, `games/README.md`。
- **相依性分析**：`practicalTaskCodeMap.ts` 支援術科沙盒題組代碼轉換，為前端輔助功能；測試套件確保防護機制回歸。

### 4.6 R6 — Excluded Assets (8 檔 + 2 目錄)
- **排除項**：`.env*` (3 檔), 巨大檔案 (5 檔), `node_modules/`, `dist/`。
- **防護**：受 `.gitignore` 嚴格阻擋，100% 保留本機，不納入 Release。

---

## 5. Preview Runtime Dependency Review (執行期相依性核驗)

經程式碼追蹤，確認預覽站之執行規格與隔離邊界：

| 相依性項目 | 查核路徑 / 規格值 | 驗證結論 | 說明 |
| :--- | :--- | :---: | :--- |
| **Root Directory** | `frontend` | **PASS** | 鎖定前端目錄，不觸及後端 |
| **Package Manager** | `npm` (鎖定 `package-lock.json`) | **PASS** | `npm ci` 支援純淨建置 |
| **Build Command** | `npm ci && npm run build` | **PASS** | 觸發 `tsc && vite build`，零錯誤 |
| **Publish Directory**| `dist` | **PASS** | Vite 標準輸出目錄 |
| **Entry Point** | `index.html` -> `src/main.tsx` | **PASS** | 標準 React 18 掛載管線 |
| **Routing Mechanism**| Pure Hash Routing (`#...`) | **PASS** | 天然免疫靜態伺服器 404 |
| **Demo Mode 隔離** | `VITE_DEMO_MODE=true` | **PASS** | 短路中斷任何網路請求，零正式 API 發送 |
| **資料庫連線** | 無連線字串 / 無 Prisma 客戶端 | **PASS** | 零資料庫存取，純前端模擬 |
| **Chunk 404 重試** | `lazyWithRetry.ts` | **PASS** | 具備防無窮重載之 `sessionStorage` 保護 |
| **雙層 Error Boundary**| `ErrorBoundary.tsx` | **PASS** | 頂層崩潰隔離，Fallback UI 具備 remountKey |

> **安全性總結**：Preview 站點具備完全自給自足（Self-contained）能力，**零生產 API 呼叫、零資料庫連線、零郵件發送、零生產金鑰依賴**。

---

## 6. Synchronization Scope Options (同步策略比較)

| 比較維度 | Strategy A: Full Develop Sync (全量同步) | Strategy B: Preview Minimum Release (最小發布) | Strategy C: Audited Grouped Sync (審核分組同步) **【推薦】** |
| :--- | :--- | :--- | :--- |
| **同步範圍** | 全部 135 個檔案一次性同步 | 僅同步 R1、R2 及 R3 前端 (約 24 檔) | 分 3 個語意化 Commit 依序推進 (24 檔 -> 13 檔 -> 98 檔) |
| **Preview 建置支援**| **完全支援** | **完全支援** | **完全支援** (Commit 1 完成後即可建置) |
| **本機代碼漂移風險**| **無** (全數保存同步) | **高** (後端與 98 份文件長期滯留本機) | **無** (所有變更均獲有序追蹤) |
| **公開資訊曝露風險**| **中** (若倉庫公開，98 份文件同步曝光) | **最低** (完全不推文件與規劃) | **低** (允許在推播文件前進行審查) |
| **Commit 歷史品質** | **差** (單一龐大混合提交，難以追溯) | **中** (範圍狹窄但遺漏其他開發進度) | **優** (符合 Conventional Commits，職責分離) |
| **復原難易度** | **中** (Revert 需全退) | **難** (本地 working tree 呈現部分提交混亂) | **極佳** (可單獨 Revert 文件或功能 Commit) |

### 推薦理由：
**強烈推薦採用「Strategy C：審核分組同步」**。  
此策略既解決了 Preview 建置所需的前端程式相依性，又保留了後端安全性強化成果，並將大量內部規劃與品質文檔獨立為專屬提交，操作者可在推送文檔前確認倉庫公開狀態，兼顧工程嚴謹度與資安控管。

---

## 7. Release Commit Strategy (分組提交執行計畫)

在未來獲得正式授權後，依 Strategy C 採行之三階段提交規範（禁止使用 `git add .`）：

### Commit 1｜Quality & Preview Runtime Core (預覽核心與前端強化)
- **Commit Message**：`feat(quality): integrate Q1 error boundary and Q2 route lazy loading with verified UI assets`
- **檔案範圍 (24 檔)**：
  - R1 (1 檔)：`frontend/index.html`
  - R2 (5 檔)：`frontend/src/app/App.tsx`, `frontend/src/components/ErrorBoundary.tsx`, `frontend/src/utils/lazyWithRetry.ts`, `frontend/tests/error-boundary.test.tsx`, `frontend/tests/route-lazy-loading.test.tsx`
  - R3 前端部分 (18 檔)：Navbar, Footer, Hero, 雙受眾, 題庫頁, 術科教學頁, CSS Token 等
- **前置驗證**：`npm run --prefix frontend build` 0 錯誤、Q1/Q2 單元測試 17/17 PASS。
- **效果**：GitHub `develop` 分支立即具備 Render Preview 建置所需的完整前端程式碼。

### Commit 2｜Backend Security & Existing Protected Enhancements (後端資安與工具)
- **Commit Message**：`feat(security): update backend CSRF and error handling middleware with practical task mapping`
- **檔案範圍 (13 檔)**：
  - R3 後端部分 (7 檔)：`app.ts`, `csrf.ts`, `error-handler.ts`, 各路由端點, `safe-error-logger.test.ts`
  - R3 全域規範 (2 檔)：`.agents/rules/`
  - R5 資產與測試 (4 檔)：`csrf-protection.test.ts`, `practicalTaskCodeMap.ts`, `practical-task-code-map.test.ts`, `games/README.md`
- **前置驗證**：`npm run --prefix backend test:offline` 256/256 PASS。
- **效果**：後端與輔助工具完整入庫，全庫回歸測試維持綠燈。

### Commit 3｜Project Documentation & Audit Archive (專案文檔與稽核存檔)
- **Commit Message**：`docs(quality): archive independent quality audit, remediation plans and preview reports`
- **檔案範圍 (98 檔)**：
  - R4 全部文件：`docs/README.md`, `docs/master/` (Wave 0~3), `docs/quality/` (含 Batch 1~5 報告)
- **前置驗證**：確認檔案內無敏感密鑰，並經操作者確認倉庫可見性。
- **效果**：品質審核軌跡與專案總體文檔完整封存。

---

## 8. Rollback & Recovery Strategy (復原方案規劃)

### 8.1 Local Recovery (本機復原機制)
- **基準點保存**：同步前基準 HEAD Commit 為 `bbcfe75da5b432242e1ebf4ec5f12fd9b2956dab`。
- **Staging 復原**：若 `git add` 過程中檔案加入錯誤，執行 `git restore --staged <file>` 退出暫存區，工作目錄代碼 100% 保留。
- **Commit 未推送前復原**：若本地 Commit 欲撤銷，執行 `git reset --soft bbcfe75`，Commit 取消並將檔案保留在暫存區，無任何資料遺失風險。

### 8.2 GitHub Recovery (遠端復原機制)
- **禁止 Force Push**：嚴格禁止對 `develop` 或 `main` 執行 `git push --force`。
- **Push 後安全回滾**：若推送至遠端 `develop` 後發現問題，一律採用標準 `git revert <commit-sha>` 產生反向提交推播，維持 Git 歷史線性完整。
- **正式分支防火牆**：`main` 分支不受任何提交影響，生產站點安全無虞。

### 8.3 Render Recovery (Render 雲端復原機制)
- **建置失敗停損**：若 Render Preview 首次建置失敗，服務狀態將標記為 `Build Failed`，Render 不會對外發布損壞版本；可隨時透過 Dashboard 查看 Build Logs 定位問題。
- **設定錯誤修復**：若環境變數配置錯誤（例如遺漏 `VITE_DEMO_MODE`），直接於 Render Dashboard 環境變數區塊修改並點擊「Manual Deploy -> Deploy latest commit」，立即重新生效。
- **正式站零干擾保證**：預覽站與正式站為兩個完全獨立的 Render Static Site，預覽站的任何建置失敗或配置錯誤**絕對不會波及生產站點 `code-to-know-web`**。

---

## 9. Final Synchronization Gate (最終同步閘門審查)

進入實際 Git 同步作業前之 18 項關鍵核對清單：

- [x] **Check-01**：最新 Git 狀態已即時確認（develop, HEAD bbcfe75）
- [x] **Check-02**：135 檔 Inventory 數學平衡對帳完成（29 M + 106 ??）
- [x] **Check-03**：29 個 Modified 檔案全部歸屬明確，零遺漏
- [x] **Check-04**：106 個 Untracked 檔案全部歸屬明確，展開無黑數
- [x] **Check-05**：Q1 / Q2 必需檔案完整具備（5 檔齊全）
- [x] **Check-06**：Preview Runtime Dependencies 經程式碼證實完整相容
- [x] **Check-07**：Demo Mode 經實測具備短路阻斷外部請求之安全性
- [x] **Check-08**：Production API 實體隔離無連線
- [x] **Check-09**：Secret Scan 10 處命中完成人工逐行審查（0 真實機密）
- [x] **Check-10**：Repository Visibility 依事實標記為 `UNKNOWN`
- [x] **Check-11**：公開文件潛在技術風險已完成分類並標記 `NEEDS REVIEW`
- [x] **Check-12**：P08 規劃文件 100% 完整保護，閘門維持 `NOT AUTHORIZED`
- [x] **Check-13**：605 題官方題庫及五大術科內容 100% 未受修改
- [x] **Check-14**：5 個大檔案（>50MB～225MB）已由 `.gitignore` 排除，零推送風險
- [x] **Check-15**：分組 Commit 策略（Strategy C，3 個明確 Commit）已完成定義
- [x] **Check-16**：Local、GitHub 及 Render 三層 Rollback 復原方案已完備
- [x] **Check-17**：Production `main` 分支保持嚴格實體隔離
- [x] **Check-18**：未分類檔案數 = 0，無未解決之重大阻礙

---

## 10. Remaining Risks (剩餘風險提示)

1. **GitHub 倉庫可見性待操作者確認**：
   - 由於本機工具無法連線 GitHub 帳戶 API 查驗可見性，若倉庫為 Public，操作者應知悉 Commit 3 之內部文檔將對大眾公開；若有疑慮，可僅推播 Commit 1 與 Commit 2。
2. **尚未取得執行授權**：
   - 本批次為純計畫與閘門審查，**本地尚未建立任何 Git Commit 或發起 Push**。

---

## 11. Final Verdict (最終判定)

**`READY FOR SYNCHRONIZATION EXECUTION PLAN`**

同步策略、檔案範圍、相依性、公開風險及回復方案均已完備審核，專案具備最高規格之工程紀律與風險防護，可正式進入下一階段實際同步作業之授權閘門。

*(備註：本判定代表同步執行計畫準備完畢，不代表已執行任何 Git Commit、Push、Render 服務建立或網站部署。)*
