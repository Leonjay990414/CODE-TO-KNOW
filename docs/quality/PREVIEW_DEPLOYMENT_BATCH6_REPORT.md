# CODE TO KNOW｜Preview Deployment Batch 6
## Commit Package Final Verification Report

- **專案名稱**：CODE TO KNOW 碼上學 (Learn Beyond Limits)
- **執行日期**：2026-11-22
- **執行批次**：Preview Deployment Batch 6（Commit Package 最終逐檔驗證與文件隱私閘門審查）
- **當前分支**：`develop`
- **HEAD Commit**：`bbcfe75da5b432242e1ebf4ec5f12fd9b2956dab` (`chore: save 2026-11-19 P07 and P08 progress`)
- **遠端分支**：`origin/develop` (`bbcfe75da5b432242e1ebf4ec5f12fd9b2956dab`)，Ahead = 0、Behind = 0
- **正式分支**：`origin/main` (`502ccbc641c09ab1598fa105f5a6d98cc685dcd8`)，維持嚴格隔離，零碰觸
- **最終判定**：**`READY FOR COMMIT AUTHORIZATION REVIEW`**（三個 Commit 之檔案範圍、相依性、測試與公開隱私分級已完全釐清，具備進入實際提交授權審查條件；未執行任何 Staging / Commit / Push）

---

## 1. Executive Summary (執行摘要)

本報告落實 Batch 5 核准之 **Strategy C（Audited Grouped Synchronization，審核分組同步策略）**，將預定的 3 個 Commit 轉化為精確的**逐檔發布清單**、**公開隱私分級**與**驗證計畫**：

1. **Commit 1 (Quality & Preview Runtime Core: 24 檔)**：
   - 經逐檔核驗，精確包含 20 個已修改追蹤檔案（含 `index.html`、`App.tsx` 及 18 個前端共用/頁面檔案）與 4 個新增檔案（`ErrorBoundary.tsx`、`lazyWithRetry.ts` 及 2 個專屬單元測試）。
   - **實測驗證**：前端 Production Build 0 錯誤 0 警告、Q1/Q2 單元測試 17/17 通過。
2. **Commit 2 (Backend Security & Existing Protected Enhancements: 13 檔)**：
   - 精確包含 9 個已修改追蹤檔案（7 個後端模組/中介軟體 + 2 個全域規格規則）與 4 個新增檔案（`csrf-protection.test.ts`、術科代碼映射工具及測試、遊戲資產說明）。
   - **實測驗證**：後端離線測試 256/256 通過，零生產資料庫或金鑰依賴。
3. **Commit 3 (Project Documentation Privacy Gate: 99 檔 / 計入本報告為 100 檔)**：
   - 因遠端 GitHub 倉庫可見性仍為 `UNKNOWN`，本批對全套 99 份文件進行公開風險逐組審查：
     - **`PUBLIC-SAFE`**：共 **82 檔**（README 1 檔、Wave 0～2 歷史文件 59 檔、Skills 稽核 10 檔、Hallmark/Website 改善報告 12 檔）。
     - **`REVIEW-BEFORE-PUBLIC`**：共 **17 檔**（P08 未實作系統規劃 6 檔、深度漏洞稽核與預覽部署手冊 11 檔；計入本報告為 18 檔）。
     - **`PRIVATE-LOCAL-ONLY`**：**0 檔**（無本機硬編碼金鑰或私密路徑）。
   - **隱私閘門規則**：在倉庫確認為 Private 或取得使用者明確授權前，禁止將 `REVIEW-BEFORE-PUBLIC` 標記之文件逕自推送至公開網路。
4. **集合交集與覆蓋度稽核 (Overlap & Coverage Audit)**：
   - $C_1 \cap C_2 = \emptyset$, $C_1 \cap C_3 = \emptyset$, $C_2 \cap C_3 = \emptyset$（**重疊檔案數 = 0**）。
   - $C_1 \cup C_2 \cup C_3 = 24 + 13 + 99 = 136$ 檔（加上本報告為 137 檔），**未分類檔案數 = 0**，29 個 Modified 與 107 個 Untracked 檔案皆獲唯一安置。

---

## 2. Git State (即時狀態查核)

於本批次啟動時以唯讀指令即時讀取：
- **Current Branch**：`develop`
- **HEAD SHA**：`bbcfe75da5b432242e1ebf4ec5f12fd9b2956dab`
- **origin/develop**：`bbcfe75da5b432242e1ebf4ec5f12fd9b2956dab`
- **origin/main**：`502ccbc641c09ab1598fa105f5a6d98cc685dcd8`
- **Modified Tracked Files**：`29` 檔
- **Untracked Files**：`107` 檔（105 既有未追蹤 + Batch 4 報告 + Batch 5 報告；計入本報告為 108 檔）
- **Staged (Index)**：`0`（暫存區完全乾淨）
- **Deleted Files**：`0`，**Merge Conflicts**：`0`

---

## 3. Commit 1 Exact Inventory (Quality & Preview Runtime Core, 共 24 檔)

- **Commit Message**：`feat(quality): integrate Q1 error boundary and Q2 route lazy loading with verified UI assets`
- **定位**：Render Preview 靜態網站建置與執行之核心，提供雙層錯誤邊界、路由動態載入與全部必要前端 UI 元件。

| # | 檔案完整相對路徑 | Git 狀態 | 檔案性質 | Preview 必要性 | 存在確認 |
| :-: | :--- | :---: | :--- | :---: | :---: |
| 1 | `frontend/index.html` | M | 前端靜態進入點 (SEO/字體預載) | **必需** | Verified |
| 2 | `frontend/src/app/App.tsx` | M | 核心路由整合 (雙層 ErrorBoundary + 17 處動態載入) | **必需** | Verified |
| 3 | `frontend/src/components/ErrorBoundary.tsx` | ?? | Q1 雙層 React Error Boundary 實作元件 | **必需** | Verified |
| 4 | `frontend/src/utils/lazyWithRetry.ts` | ?? | Q2 Chunk 載入重整重試與防無窮 reload 工具 | **必需** | Verified |
| 5 | `frontend/tests/error-boundary.test.tsx` | ?? | Q1 錯誤邊界單元測試套件 (9 項通過) | **必需** | Verified |
| 6 | `frontend/tests/route-lazy-loading.test.tsx` | ?? | Q2 代碼分割與延遲加載測試套件 (8 項通過) | **必需** | Verified |
| 7 | `frontend/src/components/AuthLoadingView.tsx` | M | 認證載入骨架屏無障礙排版微調 | **必需** | Verified |
| 8 | `frontend/src/components/FeedbackModal.tsx` | M | 意見回饋彈窗鍵盤焦點修正 | **必需** | Verified |
| 9 | `frontend/src/components/Footer.tsx` | M | 頁尾品牌版權、法規條款與證照連結更新 | **必需** | Verified |
| 10 | `frontend/src/components/Hero.tsx` | M | 首頁橫幅 CTA 按鈕互動與標語樣式 | **必需** | Verified |
| 11 | `frontend/src/components/Navbar.tsx` | M | 導覽列 RWD 漢堡選單與登入按鈕互動 | **必需** | Verified |
| 12 | `frontend/src/components/NotificationCenterModal.tsx`| M | 通知中心彈窗 Esc 關閉與焦點修復 | **必需** | Verified |
| 13 | `frontend/src/components/StudentTeacherDual.tsx` | M | 雙受眾視角切換微動效與字體升級 | **必需** | Verified |
| 14 | `frontend/src/hooks/useRouteSeo.ts` | M | 各路由頁面標題與 Meta Description 同步 Hook | **必需** | Verified |
| 15 | `frontend/src/pages/public/AICoachPage.tsx` | M | AI 認知鷹架與教育防護提示標語整合 | **必需** | Verified |
| 16 | `frontend/src/pages/public/TeacherDashboardPage.tsx` | M | 教師儀表板本機展示通知與班級模組整合 | **必需** | Verified |
| 17 | `frontend/src/pages/public/TheoryPracticePage.tsx` | M | 獨立思考防護提示與官方題庫聯動 | **必需** | Verified |
| 18 | `frontend/src/pages/student/practical/PracticalDetailPage.tsx` | M | 術科題組說明頁樣式與麵包屑導航 | **必需** | Verified |
| 19 | `frontend/src/pages/student/practical/PracticalLessonPage.tsx` | M | 術科教學步驟版面配置與響應式微調 | **必需** | Verified |
| 20 | `frontend/src/styles/base.css` | M | 全站排版基準、字距與 CSS Reset | **必需** | Verified |
| 21 | `frontend/src/styles/components.css` | M | 品牌卡片、按鈕狀態與無障礙外框樣式 | **必需** | Verified |
| 22 | `frontend/src/styles/tokens.css` | M | 品牌六色 Token 與字型變數定義 | **必需** | Verified |
| 23 | `frontend/src/utils/practicalSandboxEngine.ts` | M | 術科沙盒 Web Worker 執行逾時防護 | **必需** | Verified |
| 24 | `prototype/README.md` | M | 前端原型結構與各階段版本說明文件更新 | **必需** | Verified |

- **Commit 1 統計**：**20 個 Modified + 4 個 Untracked = 24 檔**。
- **建置與測試檢驗**：已實測 `npm run --prefix frontend build`（0 錯誤 0 警告）與 Vitest Q1/Q2 專屬測試（17/17 通過）。

---

## 4. Commit 2 Exact Inventory (Backend Security & Existing Protected Enhancements, 共 13 檔)

- **Commit Message**：`feat(security): update backend CSRF and error handling middleware with practical task mapping`
- **定位**：後端安全性強化（CSRF 雙重提交、日誌脫敏遮蔽、錯誤處理器）與輔助工具、規則及既有未追蹤測試。

| # | 檔案完整相對路徑 | Git 狀態 | 檔案性質 | 測試覆蓋 | 存在確認 |
| :-: | :--- | :---: | :--- | :---: | :---: |
| 1 | `backend/src/app.ts` | M | 後端應用程式入口，整合日誌過濾與 CSRF | Offline Test | Verified |
| 2 | `backend/src/middleware/csrf.ts` | M | 雙重提交 Cookie 與 Token 驗證增強 | Offline Test | Verified |
| 3 | `backend/src/middleware/error-handler.ts` | M | 全域錯誤捕捉與防敏感資訊洩漏過濾器 | Offline Test | Verified |
| 4 | `backend/src/modules/admin/admin.routes.ts` | M | 管理員稽核日誌與教師審查端點防護 | Offline Test | Verified |
| 5 | `backend/src/modules/classrooms/classroom.routes.ts`| M | 班級代碼存取控制與防越權查詢 | Offline Test | Verified |
| 6 | `backend/src/modules/teachers/teacher.routes.ts` | M | 教師專區認證校驗與防越權更新 | Offline Test | Verified |
| 7 | `backend/tests/safe-error-logger.test.ts` | M | 安全日誌脫敏測試套件（驗證遮蔽為 REDACTED）| Offline Test | Verified |
| 8 | `.agents/rules/03-backend-and-api.md` | M | 後端開發與 API 資安防護準則規範 | Dev Rule | Verified |
| 9 | `.agents/rules/05-ai-features.md` | M | AI 提示詞工程與獨立思考準則規範 | Dev Rule | Verified |
| 10 | `backend/tests/csrf-protection.test.ts` | ?? | CSRF 中介軟體獨立單元測試套件 | Offline Test | Verified |
| 11 | `frontend/src/utils/practicalTaskCodeMap.ts` | ?? | 術科題組代碼映射工具 | Unit Test | Verified |
| 12 | `frontend/tests/practical-task-code-map.test.ts` | ?? | 術科題組代碼映射單元測試套件 | Unit Test | Verified |
| 13 | `games/README.md` | ?? | 迷你遊戲資產架構說明文件 | Doc | Verified |

- **Commit 2 統計**：**9 個 Modified + 4 個 Untracked = 13 檔**。
- **測試檢驗**：已實測 `npm run --prefix backend test:offline`（19 個檔案，256/256 通過）。
- **Preview 影響**：Render 靜態網站不編譯後端程式碼，Commit 2 為專案全庫完整性與離線測試提供保護，不影響 Preview 靜態發布。

---

## 5. Commit 3 Documentation Privacy Gate (專案文檔隱私閘門審查, 共 99 檔)

因 GitHub 遠端倉庫可見性仍為 `UNKNOWN`，對 R4 全部 99 份文檔進行公開性安全分級：

### 5.1 文檔隱私分級標準
1. **`PUBLIC-SAFE`**：已完成之歷史里程碑總結、公開規格標準、前端設計與無障礙強化報告，不含未公開系統細節，適合公開發布。
2. **`REVIEW-BEFORE-PUBLIC`**：包含尚未開發上線之系統架構（P08 班級資料庫、權限模型）、深度資安稽核報告（弱點修復軌跡）或部署設定手冊，公開前需經操作者或專案負責人確認。
3. **`PRIVATE-LOCAL-ONLY`**：含真實私鑰、本機絕對路徑或私人個資之文件（經查本專案為 0 檔）。

### 5.2 逐組審查與分級結果

| 文檔分組 (Document Group) | 包含檔案數量 | 隱私審查判定 | 潛在公開風險與理由說明 |
| :--- | :---: | :---: | :--- |
| **`docs/README.md`** | 1 | **`PUBLIC-SAFE`** | 專案文檔結構總索引，無敏感資料 |
| **`docs/master/wave0/`** | 13 | **`PUBLIC-SAFE`** | Wave 0 架構盤點與收尾總結，為已封存之歷史文檔 |
| **`docs/master/wave1/`** | 26 | **`PUBLIC-SAFE`** | Wave 1 學科系統、品牌策略與視覺系統稽核報告 |
| **`docs/master/wave2/`** | 20 | **`PUBLIC-SAFE`** | Wave 2 術科系統規格、MCP 工具鏈與用戶系統設計 |
| **`docs/master/wave3/batch1/`** | 6 | **`REVIEW-BEFORE-PUBLIC`** | **P08 管制規劃文件**：包含未實作之班級管理資料結構、權限模型與 UID 矩陣，若倉庫公開可能提前曝光未上線產品架構 |
| **`docs/quality/skills-website-audit/`**| 10 | **`PUBLIC-SAFE`** | 技能庫目錄、分析與網站改善執行提示詞 |
| **`docs/quality/` (Hallmark 報告)** | 6 | **`PUBLIC-SAFE`** | 設計工程、對比度與按鈕版面視覺改善報告 |
| **`docs/quality/` (Website 修復報告)** | 4 | **`PUBLIC-SAFE`** | Batch D～G 視覺強化、AI 提示與沙盒整合報告 |
| **`docs/quality/` (Q1/Q2 修復報告)** | 2 | **`PUBLIC-SAFE`** | Error Boundary 與 Lazy Loading 修復驗收報告 |
| **`docs/quality/` (獨立稽核與計畫)** | 4 | **`REVIEW-BEFORE-PUBLIC`** | 包含系統修復前之潛在弱點分析（CTK-QUAL-001～008）與故障樹細節 |
| **`docs/quality/` (工作紀錄與部署就緒)** | 2 | **`REVIEW-BEFORE-PUBLIC`** | 2026-11-20 每日工作紀錄與部署就緒盤點（含服務名稱） |
| **`docs/quality/` (預覽部署報告 1～5)** | 5 | **`REVIEW-BEFORE-PUBLIC`** | 包含 Render Dashboard 建立手冊、安全閘門與密鑰掃描細節 |

### 5.3 Commit 3 隱私閘門統計
- **`PUBLIC-SAFE` 文檔總數**：1 + 13 + 26 + 20 + 10 + 6 + 4 + 2 = **82 檔**
- **`REVIEW-BEFORE-PUBLIC` 文檔總數**：6 (P08) + 4 (獨立稽核) + 2 (紀錄/就緒) + 5 (預覽部署) = **17 檔**（計入本報告為 18 檔）
- **`PRIVATE-LOCAL-ONLY` 文檔總數**：**0 檔**
- **隱私執行守則**：
  - 若確認遠端倉庫為 **Private**：Commit 3 可一次性同步全部 99+ 份文件。
  - 若遠端倉庫為 **Public** 或維持 **UNKNOWN**：建議 Commit 3 僅提交 82 份 `PUBLIC-SAFE` 文件，將 17 份 `REVIEW-BEFORE-PUBLIC` 文件保留在本機，待取得專案負責人授權後再行推送。

---

## 6. File Count Reconciliation (全量檔案對帳總表)

| 分類指標 | Modified (M) | Untracked (??) | 合計數量 | 歸屬 Commit |
| :--- | :---: | :---: | :---: | :---: |
| **Commit 1 (Quality & Preview Core)** | 20 | 4 | **24** | Commit 1 |
| **Commit 2 (Backend Security & Tools)**| 9 | 4 | **13** | Commit 2 |
| **Commit 3 (Project Documentation)** | 0 | 99 | **99** | Commit 3 |
| **小計 (未計入本報告)** | **29** | **107** | **136** | - |
| **本報告 (PREVIEW_DEPLOYMENT_BATCH6)**| 0 | 1 | **1** | Commit 3 (Doc) |
| **總計 (Grand Total)** | **29** | **108** | **137** | - |

- **Unclassified Files (未分類數)**：**0**
- **Duplicate Classifications (重複分類數)**：**0**

---

## 7. Commit Overlap & Coverage Audit (集合不重疊與覆蓋度稽核)

- **集合互斥性證明**：
  $$C_1 \cap C_2 = \emptyset$$
  $$C_1 \cap C_3 = \emptyset$$
  $$C_2 \cap C_3 = \emptyset$$
- **集合覆蓋度證明**：
  $$C_1 \cup C_2 \cup C_3 = \text{工作目錄中全部 136 個異動/未追蹤檔案 (計入本報告為 137 檔)}$$
- **特殊核心檔案歸屬確認**：
  - `frontend/src/app/App.tsx`：**僅屬於 Commit 1**，已自 Commit 2 與 Commit 3 排除，零重複計算。
  - 所有 29 個 Modified 檔案均已分配（Commit 1 分得 20 檔，Commit 2 分得 9 檔）。
  - 所有 107 個 Untracked 檔案均已分配（Commit 1 分得 4 檔，Commit 2 分得 4 檔，Commit 3 分得 99 檔）。

---

## 8. Protected Files & Excluded Files (保護與排除清單)

1. **受保護檔案 (100% 完整保留)**：
   - 29 個既有 Modified 檔案行數無損保留。
   - Q1、Q2 品質修復檔案與 25 項通過之單元測試完整在案。
   - P08 管制規劃文件完整，閘門維持 `NOT AUTHORIZED`。
   - 605 題官方題庫與五大術科題組內容 100% 零修改。
2. **排除發布項目 (R6，受 `.gitignore` 阻擋，本機完整保留)**：
   - `.env`, `frontend/.env`, `frontend/.env.demo`
   - `173003B13.7z` (~86.8 MB) 及 4 個 MP3 檔案 (~159MB～225MB)
   - `node_modules/`, `frontend/dist/`

---

## 9. Staging & Commit Verification Plan (操作指令規劃，不執行)

未來取得授權後之標準操作指引（**嚴禁使用 `git add .` 或 `git add -A`**）：

### 9.1 Commit 1 執行指引
1. **精確 Staging**：
   ```powershell
   git add frontend/index.html frontend/src/app/App.tsx frontend/src/components/ErrorBoundary.tsx frontend/src/utils/lazyWithRetry.ts frontend/tests/error-boundary.test.tsx frontend/tests/route-lazy-loading.test.tsx frontend/src/components/AuthLoadingView.tsx frontend/src/components/FeedbackModal.tsx frontend/src/components/Footer.tsx frontend/src/components/Hero.tsx frontend/src/components/Navbar.tsx frontend/src/components/NotificationCenterModal.tsx frontend/src/components/StudentTeacherDual.tsx frontend/src/hooks/useRouteSeo.ts frontend/src/pages/public/AICoachPage.tsx frontend/src/pages/public/TeacherDashboardPage.tsx frontend/src/pages/public/TheoryPracticePage.tsx frontend/src/pages/student/practical/PracticalDetailPage.tsx frontend/src/pages/student/practical/PracticalLessonPage.tsx frontend/src/styles/base.css frontend/src/styles/components.css frontend/src/styles/tokens.css frontend/src/utils/practicalSandboxEngine.ts prototype/README.md
   ```
2. **Staged 核驗**：
   ```powershell
   git diff --cached --stat  # 確認恰好 24 個檔案
   npm run --prefix frontend build  # 確認建置通過
   npx vitest run frontend/tests/error-boundary.test.tsx frontend/tests/route-lazy-loading.test.tsx
   ```
3. **提交**：
   ```powershell
   git commit -m "feat(quality): integrate Q1 error boundary and Q2 route lazy loading with verified UI assets"
   ```

### 9.2 Commit 2 執行指引
1. **精確 Staging**：
   ```powershell
   git add backend/src/app.ts backend/src/middleware/csrf.ts backend/src/middleware/error-handler.ts backend/src/modules/admin/admin.routes.ts backend/src/modules/classrooms/classroom.routes.ts backend/src/modules/teachers/teacher.routes.ts backend/tests/safe-error-logger.test.ts .agents/rules/03-backend-and-api.md .agents/rules/05-ai-features.md backend/tests/csrf-protection.test.ts frontend/src/utils/practicalTaskCodeMap.ts frontend/tests/practical-task-code-map.test.ts games/README.md
   ```
2. **Staged 核驗**：
   ```powershell
   git diff --cached --stat  # 確認恰好 13 個檔案
   npm run --prefix backend test:offline  # 確認 256 測試通過
   ```
3. **提交**：
   ```powershell
   git commit -m "feat(security): update backend CSRF and error handling middleware with practical task mapping"
   ```

### 9.3 Commit 3 執行指引 (依隱私審查授權推進)
1. **精確 Staging (經授權後)**：
   ```powershell
   git add docs/README.md docs/master/ docs/quality/
   ```
2. **Staged 核驗**：
   ```powershell
   git diff --cached --name-only  # 確認僅包含 Markdown 文件，無代碼或環境檔
   ```
3. **提交**：
   ```powershell
   git commit -m "docs(quality): archive independent quality audit, remediation plans and preview reports"
   ```

---

## 10. Rollback Plan (復原應變機制)

- **若 Staging 過程發現異常**：執行 `git restore --staged <file>`，工作目錄檔案完好保留。
- **若 Commit 後發現問題欲撤銷**：執行 `git reset --soft bbcfe75da5b432242e1ebf4ec5f12fd9b2956dab`，所有修改無損退回暫存區。
- **若 Push 遠端後需回滾**：採用標準 `git revert <commit-sha>` 產生反向提交，絕不對 `develop` 或 `main` 執行 Force Push。
- **正式站防護保證**：正式站點 `code-to-know-web` 鎖定 `main`，不論 `develop` 發生任何提交或回退，正式站點零風險。

---

## 11. Final Commit Readiness (最終 Commit 就緒評估)

- [x] Commit 1 清單已逐檔完成存在性、狀態與相依性驗證 (24 檔)
- [x] Commit 2 清單已逐檔完成後端測試、規則與資產驗證 (13 檔)
- [x] Commit 3 隱私分級完成（82 檔 PUBLIC-SAFE，17 檔 REVIEW-BEFORE-PUBLIC）
- [x] 三個 Commit 集合完全互斥（交集為空，零重疊）
- [x] 工作目錄 136 檔全數覆蓋（未分類 = 0，重複分類 = 0）
- [x] 暫存區與提交命令規劃完備，嚴格禁止 `git add .`
- [x] 本機、遠端與雲端三層 Rollback 方案已確立
- [x] 正式站 `main` 維持實體隔離

---

## 12. Final Verdict (最終判定)

**`READY FOR COMMIT AUTHORIZATION REVIEW`**

三個 Commit 的檔案清單、職責邊界、測試條件、隱私分級與回滾機制均已完成最高規格審核，完全具備進入下一階段實際提交授權審查之條件。

*(備註：本判定代表 Commit Package 驗證完成，本批未執行任何 Git Staging、Commit、Push、Render 服務建立或網站部署。)*
