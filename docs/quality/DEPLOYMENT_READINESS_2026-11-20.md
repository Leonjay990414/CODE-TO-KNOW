# CODE TO KNOW｜部署準備與 Preview 環境盤點報告
## 日期：2026-11-20

- **專案名稱**：CODE TO KNOW 碼上學 (Learn Beyond Limits)
- **盤點標的**：Website Independent Quality Remediation (Batch Q1、Q2 完成後) 部署準備與環境狀態
- **Git 分支**：`develop`
- **HEAD Commit**：`bbcfe75da5b432242e1ebf4ec5f12fd9b2956dab`
- **最終判定**：**`READY FOR PREVIEW`**（具備建立獨立預覽站驗收條件；**嚴禁直接發布至 Production**）

---

## 一、Git 狀態與檔案分類盤點

### 1.1 當前 Git 基線
- **目前分支**：`develop`
- **HEAD Commit**：`bbcfe75da5b432242e1ebf4ec5f12fd9b2956dab` (`chore: save 2026-11-19 P07 and P08 progress`)
- **工作目錄安全確認**：未執行 `git commit`、`git push`、`git reset`、`git clean` 或 `git checkout`，工作目錄 100% 完好。

### 1.2 變更檔案分層分類

#### (1) 本日 Batch Q1 & Q2 新增與修改檔案
- **新增原始碼與工具**：
  - `frontend/src/components/ErrorBoundary.tsx`（雙層系統錯誤邊界，`key={remountKey}` 復原）
  - `frontend/src/utils/lazyWithRetry.ts`（動態 Chunk 載入重試與防無窮迴圈保護）
- **新增專屬測試**：
  - `frontend/tests/error-boundary.test.tsx`（9 項測試通過）
  - `frontend/tests/route-lazy-loading.test.tsx`（8 項測試通過）
- **修改核心代碼**：
  - `frontend/src/app/App.tsx`（雙層 Error Boundary 包裹、17 處重型路由動態拆分、ProtectedRoute 內置 Suspense）
- **新增與修改品質文件**：
  - `docs/quality/WEBSITE_INDEPENDENT_REMEDIATION_PLAN.md`（Q1、Q2 標記為 PASS）
  - `docs/quality/WEBSITE_BATCH_Q1_REMEDIATION_REPORT.md`
  - `docs/quality/WEBSITE_BATCH_Q2_REMEDIATION_REPORT.md`
  - `docs/quality/DAILY_WORK_LOG_2026-11-20.md`
  - `docs/quality/DEPLOYMENT_READINESS_2026-11-20.md`（本報告）
  - `docs/quality/PREVIEW_DEPLOYMENT_BATCH1_REPORT.md`（Preview Deployment Batch 1 部署前安全核驗與規格報告）
  - `docs/quality/PREVIEW_DEPLOYMENT_BATCH2_REPORT.md`（Preview Deployment Batch 2 服務配置準備、Demo Mode 安全審查與安全閘門報告）
  - `docs/quality/PREVIEW_DEPLOYMENT_BATCH3_REPORT.md`（Preview Deployment Batch 3 Git 同步前置安全核驗與發布清單報告）
  - `docs/quality/PREVIEW_DEPLOYMENT_BATCH4_REPORT.md`（Preview Deployment Batch 4 最終發布檔案清單一致性核對報告）
  - `docs/quality/PREVIEW_DEPLOYMENT_BATCH5_REPORT.md`（Preview Deployment Batch 5 最終發布閘門審查與同步策略報告）
  - `docs/quality/PREVIEW_DEPLOYMENT_BATCH6_REPORT.md`（Preview Deployment Batch 6 Commit Package 最終逐檔驗證與隱私審查報告）
  - `docs/quality/PREVIEW_DEPLOYMENT_BATCH7_FINAL_MANIFEST.md`（Preview Deployment Batch 7 最終凍結清單規範）
  - `docs/quality/PREVIEW_DEPLOYMENT_BATCH7_REPORT.md`（Preview Deployment Batch 7 清單校正與 Commit Package 凍結報告）
  - `docs/quality/PREVIEW_DEPLOYMENT_BATCH8_REPORT.md`（Preview Deployment Batch 8 Staging Dry-Run 模擬與 Pre-Commit 安全閘門報告）
  - `docs/quality/PREVIEW_DEPLOYMENT_BATCH9_REPORT.md`（Preview Deployment Batch 9 Commit 2 安全暫存策略驗證報告）
  - `docs/quality/PREVIEW_DEPLOYMENT_BATCH10_REPORT.md`（Preview Deployment Batch 10 暫存前完整性審查與授權就緒評估報告）
  - `docs/quality/PREVIEW_DEPLOYMENT_BATCH11_REPORT.md`（Preview Deployment Batch 11 預覽環境部署架構藍圖與安全防護報告）
  - `docs/quality/PREVIEW_DEPLOYMENT_BATCH12_REPORT.md`（Preview Deployment Batch 12 全前端網路出口與 Demo Mode 隔離稽核報告）
  - `docs/quality/PREVIEW_DEPLOYMENT_BATCH13_REPORT.md`（Preview Deployment Batch 13 執行階段網路觀測與隔離實證核驗報告）
  - `docs/quality/PREVIEW_DEPLOYMENT_BATCH14_REPORT.md`（Preview Deployment Batch 14 CDP 網路觀測可靠性與證據完整性稽核報告）
  - `docs/quality/PREVIEW_DEPLOYMENT_BATCH15_REPORT.md`（Preview Deployment Batch 15 暫存授權門檻審查與唯讀最終預審報告）
  - `docs/quality/PREVIEW_DEPLOYMENT_BATCH16_REPORT.md`（Preview Deployment Batch 16 倉庫可見性與候選內容安全最終稽核報告）
  - `docs/quality/PREVIEW_DEPLOYMENT_BATCH17_REPORT.md`（Preview Deployment Batch 17 公開倉庫歷史曝光與安全稽核報告）
  - `docs/quality/PREVIEW_DEPLOYMENT_BATCH18_REPORT.md`（Preview Deployment Batch 18 暫存授權封裝與唯讀執行準備報告）

#### (2) 原有 29 個未提交修改檔案（100% 完整保留受保護）
- 後端與中介軟體：`backend/src/app.ts`, `backend/src/middleware/csrf.ts`, `backend/src/middleware/error-handler.ts`, `backend/src/modules/admin/admin.routes.ts`, `backend/src/modules/classrooms/classroom.routes.ts`, `backend/src/modules/teachers/teacher.routes.ts`, `backend/tests/safe-error-logger.test.ts`
- 前端共用與樣式：`frontend/index.html`, `frontend/src/components/AuthLoadingView.tsx`, `frontend/src/components/FeedbackModal.tsx`, `frontend/src/components/Footer.tsx`, `frontend/src/components/Hero.tsx`, `frontend/src/components/Navbar.tsx`, `frontend/src/components/NotificationCenterModal.tsx`, `frontend/src/components/StudentTeacherDual.tsx`, `frontend/src/hooks/useRouteSeo.ts`, `frontend/src/styles/base.css`, `frontend/src/styles/components.css`, `frontend/src/styles/tokens.css`
- 前端頁面與沙盒：`frontend/src/pages/public/AICoachPage.tsx`, `frontend/src/pages/public/TeacherDashboardPage.tsx`, `frontend/src/pages/public/TheoryPracticePage.tsx`, `frontend/src/pages/student/practical/PracticalDetailPage.tsx`, `frontend/src/pages/student/practical/PracticalLessonPage.tsx`, `frontend/src/utils/practicalSandboxEngine.ts`
- 專案規則與原型文件：`.agents/rules/03-backend-and-api.md`, `.agents/rules/05-ai-features.md`, `prototype/README.md`

#### (3) 既有未追蹤歷史檔案與規劃文件
- P08 規劃管制文件：`docs/master/wave3/batch1/`（6 份規劃文件，閘門維持 `NOT AUTHORIZED`）
- 術科題組代碼映射與單元測試：`frontend/src/utils/practicalTaskCodeMap.ts`, `frontend/tests/practical-task-code-map.test.ts`
- 遊戲資產與離線測試：`games/`, `backend/tests/csrf-protection.test.ts`

---

## 二、Production 環境配置盤點 (Render Production)

依據專案既有部署紀錄（`docs/development/RENDER_EXISTING_PRODUCTION_DEPLOYMENT_REPORT.md`）：

| 項目 | 正式環境設定值 | 狀態核對 |
| :--- | :--- | :---: |
| **服務名稱** | `code-to-know-web` | 既有獨立靜態服務 |
| **服務類型** | Render Static Site | 正式營運站點 |
| **正式網址** | `https://code-to-know-web.onrender.com` | **Live 在線運作中** |
| **關聯 GitHub 倉庫** | `Leonjay990414/CODE-TO-KNOW` | 鎖定正式遠端庫 |
| **部署綁定分支** | **`main`** | **嚴格鎖定**（develop 禁止直連） |
| **Root Directory** | `frontend` | 專注前端靜態編譯 |
| **Build Command** | `npm ci && npm run build` (或 `npm run build`) | Vite 標準建置管線 |
| **Publish Directory** | `dist` | 靜態輸出目錄 |
| **Auto-Deploy** | `Enabled` | 僅監聽 `main` 分支 push |
| **線上運行版本** | Commit `c44ea7929f39ef469f380027c2fd3143726d9922` (Wave 6) | 穩定運行中 |

> **安全結論**：正式站維持穩定運作，未發生任何重疊發布或快取失效。

---

## 三、Preview 環境現況盤點與隔離規格

### 3.1 現況確認
- **當前狀態**：**目前 Render 平台不存在任何獨立的 Preview 服務**。
- **原則**：禁止將開發分支 `develop` 直接掛接到生產服務 `code-to-know-web`。

### 3.2 未來建立 Preview 環境之必要隔離規範
若後續經正式指示需要建立預覽站，必須符合以下硬性隔離要求：

1. **服務與名稱隔離**：
   - 服務名稱必須明確區隔（例如：`code-to-know-web-preview`）。
   - 類型：Render Static Site（獨立免費額度，\$0 USD）。
2. **分支綁定隔離**：
   - 綁定分支：`develop`。
   - 嚴格禁止與 `main` 共用部署來源。
3. **網域與存取隔離**：
   - 獨立網址：例如 `https://code-to-know-web-preview.onrender.com`。
   - 避免正式站 CDN 快取與預覽代碼產生快取污染。
4. **資料與後端隔離**：
   - 預覽站若啟用模擬模式，配置 `VITE_DEMO_MODE=true`。
   - 嚴格禁止預覽站寫入或連線生產 PostgreSQL / Supabase 資料庫。
5. **零自動變更守則**：
   - **本次盤點嚴格不自動建立服務、不變更 DNS、不修改任何遠端環境變數**。

---

## 四、部署前品質與建置檢查結果

### 4.1 專屬單元測試套件
- **指令**：`npx vitest run frontend/tests/error-boundary.test.tsx frontend/tests/route-lazy-loading.test.tsx`
- **結果**：**17 passed / 17 total (100% PASS)**
  - Q1 ErrorBoundary 測試：9 項全部通過。
  - Q2 Route Lazy Loading 測試：8 項全部通過。

### 4.2 前端 Production Build
- **指令**：`npm run --prefix frontend build` (`tsc && vite build`)
- **結果**：**0 errors，1667 modules transformed，建置耗時 2.05s**
- **Vite 500 kB 警示**：**完全消除 (0 Warnings)**。

### 4.3 後端離線全回歸
- **指令**：`npm run --prefix backend test:offline`
- **結果**：**19 test files passed / 256 passed (100% PASS)**

### 4.4 Bundle 大小與代碼分割實測指標
| 指標項目 | 基準數據 (Pre-Q2) | 當前數據 (Post-Q2) | 達成幅度 / 目標門檻 | 判定 |
| :--- | :--- | :--- | :--- | :---: |
| **主 Entry Chunk 體積** | 800.08 kB | **195.19 kB** | **體積縮減 75.60%** (目標 $\ge 40\%$) | **PASS** |
| **主 Entry Chunk Gzip** | 239.94 kB | **50.80 kB** | **遠低於 120 kB 目標** | **PASS** |
| **首頁初始下載 JS 總量** | 1,134.53 kB (gzip 339 kB) | **377.19 kB** (gzip **104.88 kB**) | 初始加載體積縮減 66.8% | **PASS** |
| **605 題題庫 JSON 載入** | 首頁即強制加載 (152 kB) | **完全移出首頁初始載入** | 僅於造訪題庫頁時按需拉取 | **PASS** |

### 4.5 資安與韌性關鍵驗證
1. **未授權專區防護**：
   - 單元測試實證：未登入訪客或權限不足學生存取教師/管理員專區時，`ProtectedRoute` 阻斷，受保護頁面之動態 import 工廠函式**完全不被觸發（0 呼叫、0 流量下載）**。
2. **Chunk 404 彈性重試**：
   - `lazyWithRetry` 支援版本更新後舊 Chunk 404 的單次全頁重整復原，並具備 `sessionStorage` 標記保護，防範無窮 reload。
   - 重試耗盡後無縫交由 Q1 `ErrorBoundary` 呈現品牌安全 Fallback，提供返回首頁與重新嘗試操作。

---

## 五、風險評估與尚未驗證事項

1. **既有測試字串斷言歷史問題**：
   - `frontend/tests/loading-screen.test.tsx` 存在 1 項因 Hallmark Batch 3 將硬編碼色彩升級為 CSS 變數（`var(--color-brand-deep-slate, #526B7B)`）而產生的字串正則未比對問題。依專案規範嚴禁擅自改動無關測試，該測試維持原狀。
2. **真實公網環境動態 Chunk 斷網 E2E**：
   - 目前已在 Vitest 環境完成 Promise 拒絕、`sessionStorage` 標記與 ErrorBoundary 攔截的單元級驗證；尚未在真實伺服器或公網環境進行實體切斷網路或版本替換的真實瀏覽器驗證。
3. **P08 實作授權閘門**：
   - `W3B1_IMPLEMENTATION_APPROVAL_GATE.md` 保持 **`NOT AUTHORIZED`**，CTK-QUAL-006 與 CTK-QUAL-008 繼續維持 **DEFERRED TO P08**。
4. **正式生產發布時機**：
   - 品質加固尚有 Batch Q3（表單/彈窗焦點）、Batch Q4（題庫評估）、Batch Q5（Key 穩定性）待推進，**目前尚未達到發布正式 Production 之時機**。

---

## 六、建議後續部署推進順序

```
[目前狀態: 本地完成 Q1 & Q2]
          │
          ▼
[推進 Batch Q3 ~ Q5 品質修復]
          │
          ▼
[建立獨立 Preview 服務 (code-to-know-web-preview)] ◄─── (綁定 develop 分支)
          │
          ▼
[Preview 公網實機與跨裝置驗收]
          │
          ▼
[發起 Pull Request 審查並合併至 main 分支]
          │
          ▼
[Render Auto-Deploy 正式站 (code-to-know-web)] ◄─────── (綁定 main 分支)
          │
          ▼
[Production 公網健康檢查與 CDN 快取驗證]
```

---

## 七、最終盤點判定

- **Preview 環境就緒判定**：**`READY FOR STAGING AUTHORIZATION`**（原 `READY FOR PREVIEW SERVICE CREATION`）
  - 前端 Production Build 通過、TypeScript 零錯誤、專屬單元測試 100% 綠燈、Bundle 瘦身超越目標，具備建立獨立預覽站以進行實測之條件。
  - 同步審查與封裝進程完整文檔索引：
    - Batch 1：部署前安全核驗與規格報告（`docs/quality/PREVIEW_DEPLOYMENT_BATCH1_REPORT.md`）
    - Batch 2：服務配置準備、Demo Mode 安全審查與安全閘門報告（`docs/quality/PREVIEW_DEPLOYMENT_BATCH2_REPORT.md`）
    - Batch 3：GitHub develop 同步前置安全核驗與發布清單報告（`docs/quality/PREVIEW_DEPLOYMENT_BATCH3_REPORT.md`）
    - Batch 4：最終發布檔案逐檔一致性核對報告（`docs/quality/PREVIEW_DEPLOYMENT_BATCH4_REPORT.md`）
    - Batch 5：同步前最終發布閘門審查與同步策略報告（`docs/quality/PREVIEW_DEPLOYMENT_BATCH5_REPORT.md`）
    - Batch 6：Commit Package 最終逐檔驗證與隱私審查報告（`docs/quality/PREVIEW_DEPLOYMENT_BATCH6_REPORT.md`）
    - Batch 7：清單校正與 Commit Package 凍結報告（`docs/quality/PREVIEW_DEPLOYMENT_BATCH7_REPORT.md`）
    - Batch 7 規範：最終發布凍結清單規範（`docs/quality/PREVIEW_DEPLOYMENT_BATCH7_FINAL_MANIFEST.md`）
    - Batch 8：Staging Dry-Run 模擬與 Pre-Commit 安全閘門報告（`docs/quality/PREVIEW_DEPLOYMENT_BATCH8_REPORT.md`）
    - Batch 9：Commit 2 安全暫存策略驗證報告（`docs/quality/PREVIEW_DEPLOYMENT_BATCH9_REPORT.md`）
    - Batch 10：暫存前完整性審查與授權就緒評估報告（`docs/quality/PREVIEW_DEPLOYMENT_BATCH10_REPORT.md`）
    - Batch 11：預覽環境部署架構藍圖與安全防護報告（`docs/quality/PREVIEW_DEPLOYMENT_BATCH11_REPORT.md`）
    - Batch 12：全前端網路出口與 Demo Mode 隔離稽核報告（`docs/quality/PREVIEW_DEPLOYMENT_BATCH12_REPORT.md`）
    - Batch 13：執行階段網路觀測與隔離實證核驗報告（`docs/quality/PREVIEW_DEPLOYMENT_BATCH13_REPORT.md`）
    - Batch 14：CDP 網路觀測可靠性與證據完整性稽核報告（`docs/quality/PREVIEW_DEPLOYMENT_BATCH14_REPORT.md`）
    - Batch 15：暫存授權門檻審查與唯讀最終預審報告（`docs/quality/PREVIEW_DEPLOYMENT_BATCH15_REPORT.md`）
    - Batch 16：倉庫可見性與候選內容安全最終稽核報告（`docs/quality/PREVIEW_DEPLOYMENT_BATCH16_REPORT.md`）
    - Batch 17：公開倉庫歷史曝光與安全稽核報告（`docs/quality/PREVIEW_DEPLOYMENT_BATCH17_REPORT.md`）
    - Batch 18：暫存授權封裝與唯讀執行準備報告（`docs/quality/PREVIEW_DEPLOYMENT_BATCH18_REPORT.md`）
    - Batch 19：精確暫存授權執行報告（`docs/quality/PREVIEW_DEPLOYMENT_BATCH19_REPORT.md`）
    - Batch 20：雙提交本地執行與核驗報告（`docs/quality/PREVIEW_DEPLOYMENT_BATCH20_REPORT.md`）
    - Batch 21：GitHub 遠端推送與同步核驗報告（`docs/quality/PREVIEW_DEPLOYMENT_BATCH21_REPORT.md`）
    - Batch 22：Render 預覽環境建立與隔離驗證報告（`docs/quality/PREVIEW_DEPLOYMENT_BATCH22_REPORT.md`）
    - Batch 23：全前端展示模式網路隔離稽核報告（`docs/quality/PREVIEW_DEPLOYMENT_BATCH23_REPORT.md`）
    - Batch 24：既有 Render PR 預覽復原與安全稽核報告（`docs/quality/PREVIEW_DEPLOYMENT_BATCH24_REPORT.md`）
    - Batch 25：Render PR Preview 環境變數與前端建置安全核對報告（`docs/quality/PREVIEW_DEPLOYMENT_BATCH25_REPORT.md`）
    - Batch 26：全專案測試失敗追蹤與 PR Preview 最終放行前檢查報告（`docs/quality/PREVIEW_DEPLOYMENT_BATCH26_REPORT.md`）
    - Batch 27：PR 建立前最終差異審查與 Preview 安全放行檢查報告（`docs/quality/PREVIEW_DEPLOYMENT_BATCH27_REPORT.md`）
    - Batch 28：Render PR Preview 初次建置安全性與 Demo Mode Fail-Closed 審查報告（`docs/quality/PREVIEW_DEPLOYMENT_BATCH28_REPORT.md`）
    - Batch 29：PR Preview Compile-Time Safety Guard 實作與隔離驗證報告（`docs/quality/PREVIEW_DEPLOYMENT_BATCH29_REPORT.md`）
    - Batch 30：PR 建立前最終唯讀安全稽核報告（`docs/quality/PREVIEW_DEPLOYMENT_BATCH30_FINAL_PR_AUDIT.md`）
    - Batch 31：PR Guard 遠端分支納入前置檢查與 CI 放行條件確認報告（`docs/quality/PREVIEW_DEPLOYMENT_BATCH31_REMOTE_GUARD_AND_CI_AUDIT.md`）
    - Batch 32：PR Guard 正式提交與遠端推送報告（`docs/quality/PREVIEW_DEPLOYMENT_BATCH32_COMMIT_PUSH_REPORT.md`）
    - 全專案總表重建：全專案 Wave × Phase × Batch 正式總表重建與品質對照報告（`docs/quality/MASTER_WAVE_PHASE_BATCH_RECONCILIATION.md`）
  - 139 個本地異動與未追蹤檔案已達嚴格數學集合封閉（$C_1: 24, C_2: 13, C_3: 102$），0 重疊、0 遺漏。
  - **預覽環境部署準備度最新判定**：**`PASS — PR GUARD COMMITTED & PUSHED TO ORIGIN/DEVELOP — READY FOR PR CREATION`**
    - **全專案 Wave × Phase × Batch 正式總表重建 (Roadmap Reconciliation)**：
      - 20 Phase 數學模型 100% 閉合：P01～P20 全部列出，226 個 UID 無重複無遺漏，權重精確加總為 100.0%，進度加權求和鎖定於核定之 `49.166860%`。
      - 體系邊界釐清：清楚劃分「歷史開發衝刺 Wave 1～6」、「主控重組治理 Wave 0～3」與「DevOps 預覽部署批次 Batch 1～32」三大體系，消弭層級混淆。
      - 未排定主控批次標記：P09～P20 在主控層面尚未產出正式批次追溯文件，忠實標記為 `UNKNOWN（待重構編排）`，絕不虛構不存在之批次。
      - P08 實作授權閘門：技術架構審查完成（88.00%），業務程式碼實作持續維持 `NOT AUTHORIZED` 嚴格門禁。
      - 總表對照判定：**`PASS`**。
    - **PR Guard 提交與遠端推送 (Batch 32)**：
      - 精確 Staging：將核准之 `frontend/vite.config.ts` 與 `frontend/tests/production-api-safety.test.ts` 加入暫存區（0 額外檔案、0 份 C3 文檔被暫存）。
      - 本機 Commit：建立提交 `f38036af2eba50c2b10736aa38aee6cf9597b692`（`feat(preview): enforce compile-time PR guard for isolated demo mode`），僅含 2 個核准檔案（+71 / -15）。
      - 遠端 Push：成功推送至 GitHub `origin/develop`，退出碼 0，無 force push，無歷史重寫。
      - 遠端同步核驗：本機 HEAD 與 `origin/develop` 均指向 `f38036a`，`origin/main`（`502ccbc`）完全未受影響。
      - C3 文檔保護：102 份本機文檔持續保持 Untracked。
      - 工作區最終狀態：Staged=0, Unstaged=0。
    - **PR Guard 遠端納入與 CI 門檻檢查 (Batch 31)**：
      - PR Guard 遠端納入狀態：確認 `frontend/vite.config.ts` 與 `tests/production-api-safety.test.ts` 仍為 Unstaged，`origin/develop` 尚未包含 PR Guard。若現在直接建立 PR 將無法享有編譯期防護。
      - 安全納入路徑確立：PR Guard 需先經專案負責人授權執行 Staging $\rightarrow$ Commit $\rightarrow$ Push 至 `origin/develop` 後，再發起 PR。
      - 機密掃描退出碼 1 原因查明：確認為 PowerShell 管道 `Select-Object -First 30` 截斷導致上游 `git diff` 發生 Broken Pipe，非截斷全量掃描退出碼 0，全案真實機密洩漏數為 0。
      - GitHub Actions 與 CI 門檻審查：目前無 `pull_request` 觸發之 CI 工作流程，2 項既有測試失敗不會阻擋 PR 建立。
    - **PR 建立前最終唯讀安全稽核 (Batch 30)**：
      - Git 分支與提交差異：`develop` 領先 `main` 恰好 4 個 Commits，差異共 114 檔案（+13,347 / -386），嚴格未引入任何 Wave 3 P08 實作代碼。
      - 機密安全與 C3 隔離：全量 Diff 敏感掃描 0 洩漏；102 份 C3 文檔 100% 保持本地 Untracked。
      - PR Guard 最終確認：`IS_PULL_REQUEST === 'true'` 門檻嚴格，Vite `define` 強制 `VITE_DEMO_MODE=true` 與清空 API URL，Production 100% 零影響。
      - 測試重新覆核：PR Guard 11/11、核心安全 65/65、全專案 451 項（449 Passed, 2 Failed），型別 0 錯誤，建置 0 錯誤。
      - Render 設定狀態：Service Previews 機制與分支確認完畢，Dashboard 模式標註待人工確認。
    - **PR Preview 建置期守衛實作與驗證 (Batch 29)**：
      - 最小 PR Guard 實裝：於 `frontend/vite.config.ts` 引入 `process.env.IS_PULL_REQUEST === 'true'` 守衛，透過 Vite `define` 機制在 PR Preview 建置時強制將 `VITE_DEMO_MODE` 鎖定為 `'true'` 並將 `VITE_API_URL` 清空為 `''`。
      - 雙組隔離建置實證：
        - PR Preview 模擬建置（`IS_PULL_REQUEST=true` + 假測試 API 網址）：產物常數摺疊為 `mode: "demo", baseUrl: ""`，假 API 網址於產物中 100% 物理級抹除。
        - Production 模擬建置（`IS_PULL_REQUEST=false` + 假測試 API 網址）：PR Guard 不啟動，假 API 網址如實編譯入產物，證明 Production 受到 100% 零影響。
      - 全專案測試更新：新增 3 項 PR Guard 測試，全專案測試案例總數增至 451 項（449 Passed, 2 Failed，退出碼 1），7 核心安全檔案 65/65 通過，型別檢查 0 錯誤。
      - 異常追查結論：確認 Batch 28 退出碼 1 為 PowerShell 語法不支援 `||` 所致，非專案代碼異常。
    - **初次建置安全性與 Fail-Closed 審查 (Batch 28)**：
      - Render 官方機制確認：PR Preview 實例自動注入 `IS_PULL_REQUEST="true"` 原生環境變數，建置期（Node.js / `vite.config.ts`）完全可讀取，但當前代碼尚未引用。
      - 初次建置安全情境矩陣：揭露若 Render 後台將 Previews 設為 Automatic 且 Production 存在 `VITE_API_URL`，預覽站初次自動建置將繼承正式 API 網址並編譯寫死進 JS（Fail-Open 風險）。在變數缺失情況下則具備良好之 Fail-Closed 攔截能力。
      - 最小代碼安全方案研擬：設計僅需修改 `frontend/vite.config.ts` 之 PR Guard，利用 Vite `define` 在 `IS_PULL_REQUEST === 'true'` 時強制注入 `VITE_DEMO_MODE=true` 並清空 `VITE_API_URL`，達成零人為依賴之自動 Fail-Closed（0 業務代碼修改、Production 100% 零影響）。
      - Render Dashboard 人工確認清單：確立 Manual Previews 設定、Production 變數現況等 5 大外部查核項目。
    - **PR 建立前差異審查與放行檢查 (Batch 27)**：
      - Git 差異與異動範圍審查：`origin/main` vs `origin/develop` 領先 4 commits，差異共 114 檔案（+13,347 / -386），嚴格未包含任何 Wave 3 P08 實作代碼。
      - 檔案數量口徑對齊：精確釐清「118 個前端掃描檔案（含根目錄配置檔）」與「114 個全專案 Git 變更檔案」之計數差異，兩者無衝突。
      - 測試二次深度複審：446 Passed / 448 Total（Exit Code 1），WCAG 對比度達 5.47:1（完全合規），React 同步 SSR 渲染 Lazy Route 工具限制查明，提出非破壞性修復方案，維持 0 處代碼修改。
      - Render Service Preview SOP：確立既有 Static Site `code-to-know-web` 之 Service Previews 操作順序，涵蓋 Manual Previews 設定、PR 建立、手動覆寫 `VITE_DEMO_MODE=true`、Clear build cache and deploy 重新編譯注入。
      - PR 範本就緒：完成 `[PREVIEW ONLY - DO NOT MERGE] CODE TO KNOW frontend preview review` 標題與說明範本制定。
    - **全專案測試追蹤與 PR Preview 放行核對 (Batch 26)**：
      - 測試數據校正：全專案 46 檔共 448 項測試，446 Passed、2 Failed（退出碼 1），0 Skipped/Todo。
      - 失敗原因徹底查明：1 項為歷史 CSS 變數比對（WCAG 色彩對比度），1 項為 React 同步 SSR 渲染 Lazy Route 限制，均非業務代碼瑕疵。
      - 核心安全測試確認：7 個關鍵安全與 Demo Mode 測試檔案（62 項測試）100% 綠燈通過（Exit Code 0）。
      - 生產建置與型別：`tsc` 0 錯誤，`npm run build` 2.15s 通過。
      - 代碼修改：0 處修改，維持代碼原樣與測試斷言完整性。
      - Render Service Preview SOP：依官方文件確立 Manual Previews、PR 建立、環境變數覆寫 `VITE_DEMO_MODE=true`、重新部署、驗收不合併之標準流程。
    - **C3 文檔保護**：全部 102 份專案歷史與稽核文檔維持本機 Untracked 狀態，遠端歷史中 0 份 C3 敏感文檔。
    - **正式進度維持**：正式 20 波開發進度維持 **`49.166860%`**。
- **Production 正式站判定**：**`NOT READY FOR PRODUCTION`**
  - 尚有 Q3～Q5 品質批次未完結，且尚未於 Preview 環境實機跑通，**嚴格禁止部署至正式環境**。
