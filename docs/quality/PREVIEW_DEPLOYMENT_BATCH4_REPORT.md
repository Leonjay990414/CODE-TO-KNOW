# CODE TO KNOW｜Preview Deployment Batch 4
## Final Release Inventory Reconciliation Report

- **專案名稱**：CODE TO KNOW 碼上學 (Learn Beyond Limits)
- **執行日期**：2026-11-22
- **執行批次**：Preview Deployment Batch 4（最終發布檔案清單一致性核對與盤點）
- **當前分支**：`develop`
- **HEAD Commit**：`bbcfe75da5b432242e1ebf4ec5f12fd9b2956dab` (`chore: save 2026-11-19 P07 and P08 progress`)
- **遠端分支**：`origin/develop` (`bbcfe75da5b432242e1ebf4ec5f12fd9b2956dab`)，Ahead = 0、Behind = 0
- **最終判定**：**`READY FOR FINAL RELEASE MANIFEST`**（所有檔案歸屬、數量、保護與排除規則均已完成逐檔對帳，無遺漏與重複；未執行任何 Commit / Push，嚴禁推向 main）

---

## 一、Executive Summary (執行摘要)

本報告承接 Preview Deployment Batch 1、2、3 之成果，針對工作目錄中所有變更與未追蹤檔案，進行**逐檔、精確、可追蹤、無重複、無遺漏**的最終發布清單一致性核對（Reconciliation）：

1. **全面清查工作目錄實況**：
   - 經 Git 實測檢驗：工作目錄中共有 **29 個已修改追蹤檔案 (Modified)**、**105 個未追蹤檔案 (Untracked)**（計入本報告後為 106 檔），合計 **134 檔**，無任何暫存檔案 (Staged = 0) 與刪除檔案 (Deleted = 0)。
2. **釐清 29 vs 28 數量差異**：
   - 確立 Batch 3 報告中「工作目錄 29 檔」與「Group A 28 檔」之差異本質為 `frontend/src/app/App.tsx`。該檔案因同時承載 Q1 錯誤邊界掛載與 Q2 路由動態載入，被歸入品質整合核心檔案，而非既有未提交保護檔，本次已完成精確對帳與跨組關聯消除。
3. **建立唯一 Preview Release Inventory (R1～R6)**：
   - 整合出 R1（預覽執行依賴 1 檔）、R2（品質修復與整合 5 檔）、R3（受保護既有修改 27 檔）、R4（專案文件 97 檔）、R5（其他既有資產 4 檔）及 R6（明確排除項目 8 檔 + 2 目錄），**未分類檔案數 = 0，重複分類數 = 0**。
4. **Secret Scan 完整判讀存檔**：
   - 釐清 Batch 3 執行環境 Exit Code 1 係 PowerShell 內嵌引號剖析問題；以 Python 執行之 10 處比對命中，經 100% 人工逐行覆核，證實均為安全日誌脫敏測試斷言與單元測試 dummy payload，**確認真實生產機密洩漏數 = 0**。

---

## 二、Git State (即時 Git 狀態查核)

於本批次執行時以唯讀指令即時讀取（非引用歷史數據）：

```text
================================================================================
Git State Real-Time Inspection
================================================================================
Current Branch        : develop
HEAD Commit SHA       : bbcfe75da5b432242e1ebf4ec5f12fd9b2956dab
Remote Origin URL     : https://github.com/Leonjay990414/CODE-TO-KNOW.git
origin/develop Commit : bbcfe75da5b432242e1ebf4ec5f12fd9b2956dab
origin/main Commit    : 502ccbc641c09ab1598fa105f5a6d98cc685dcd8
Ahead Count           : 0 (本地無未推 commits)
Behind Count          : 0 (遠端無未拉 commits)
Staged Files          : 0 (git diff --cached 輸出為空)
Modified Tracked Files: 29
Untracked Files       : 105 (建立本報告前實測) / 106 (計入本報告)
Deleted Files         : 0
Merge Conflicts       : 0
================================================================================
```

---

## 三、Modified Files Reconciliation (29 個已修改追蹤檔案逐檔清單)

對 Git 實測的 29 個 Modified 檔案進行逐檔歸屬與風險盤點：

| # | File Path (完整相對路徑) | Git Status | Ownership | Release Group | Required for Preview | Reason (納入/排除原因) | Risk |
| :-: | :--- | :---: | :--- | :---: | :---: | :--- | :---: |
| 1 | `frontend/index.html` | M | Frontend Entry | **R1** | **Yes** | 前端 SPA 靜態入口，更新字體預載入與 SEO 標籤 | Low |
| 2 | `frontend/src/app/App.tsx` | M | Quality / Shared | **R2** | **Yes** | 核心路由整合，包含 Q1 Error Boundary 與 Q2 路由動態載入 | Low |
| 3 | `.agents/rules/03-backend-and-api.md` | M | Global Rules | **R3** | No (Doc) | 後端與 API 資安防護準則強化規範 | Low |
| 4 | `.agents/rules/05-ai-features.md` | M | Global Rules | **R3** | No (Doc) | AI 提示詞工程與獨立思考準則規範 | Low |
| 5 | `backend/src/app.ts` | M | Backend Core | **R3** | No (API) | 安全日誌記錄器整合與 CSRF 防護鏈介接 | Low |
| 6 | `backend/src/middleware/csrf.ts` | M | Backend Security | **R3** | No (API) | 雙重提交 Cookie 與 Token 驗證增強 | Low |
| 7 | `backend/src/middleware/error-handler.ts` | M | Backend Security | **R3** | No (API) | 安全錯誤捕捉與防機密外洩過濾器 | Low |
| 8 | `backend/src/modules/admin/admin.routes.ts` | M | Backend Routes | **R3** | No (API) | 管理員稽核日誌與教師審查端點防護 | Low |
| 9 | `backend/src/modules/classrooms/classroom.routes.ts` | M | Backend Routes | **R3** | No (API) | 班級代碼存取控制與防越權查詢 | Low |
| 10 | `backend/src/modules/teachers/teacher.routes.ts` | M | Backend Routes | **R3** | No (API) | 教師專區認證校驗與防越權更新 | Low |
| 11 | `backend/tests/safe-error-logger.test.ts` | M | Backend Test | **R3** | No (Test) | 安全日誌過濾與 DSN 脫敏測試套件 | Low |
| 12 | `frontend/src/components/AuthLoadingView.tsx` | M | Frontend UI | **R3** | **Yes** | 登入骨架屏無障礙與視覺排版微調 | Low |
| 13 | `frontend/src/components/FeedbackModal.tsx` | M | Frontend UI | **R3** | **Yes** | 意見回饋彈窗無障礙鍵盤焦點修正 | Low |
| 14 | `frontend/src/components/Footer.tsx` | M | Frontend UI | **R3** | **Yes** | 頁尾品牌版權、標籤及法規連結更新 | Low |
| 15 | `frontend/src/components/Hero.tsx` | M | Frontend UI | **R3** | **Yes** | 首頁 Banner 品牌標語與 CTA 樣式強化 | Low |
| 16 | `frontend/src/components/Navbar.tsx` | M | Frontend UI | **R3** | **Yes** | 導覽列 RWD 漢堡選單與登入按鈕互動修正 | Low |
| 17 | `frontend/src/components/NotificationCenterModal.tsx` | M | Frontend UI | **R3** | **Yes** | 通知中心彈窗鍵盤 Esc 關閉與焦點修復 | Low |
| 18 | `frontend/src/components/StudentTeacherDual.tsx` | M | Frontend UI | **R3** | **Yes** | 雙受眾切換視角微動效與字體升級 | Low |
| 19 | `frontend/src/hooks/useRouteSeo.ts` | M | Frontend Hook | **R3** | **Yes** | 各頁面標題與 Meta Description 自動同步 | Low |
| 20 | `frontend/src/pages/public/AICoachPage.tsx` | M | Frontend Page | **R3** | **Yes** | AI 認知鷹架與教育防護提示標語整合 | Low |
| 21 | `frontend/src/pages/public/TeacherDashboardPage.tsx` | M | Frontend Page | **R3** | **Yes** | 教師儀表板本機展示通知與班級整合 | Low |
| 22 | `frontend/src/pages/public/TheoryPracticePage.tsx` | M | Frontend Page | **R3** | **Yes** | 獨立思考防護提示與官方題庫聯動 | Low |
| 23 | `frontend/src/pages/student/practical/PracticalDetailPage.tsx` | M | Frontend Page | **R3** | **Yes** | 術科題組說明頁樣式與麵包屑導航 | Low |
| 24 | `frontend/src/pages/student/practical/PracticalLessonPage.tsx` | M | Frontend Page | **R3** | **Yes** | 術科教學步驟版面配置與響應式微調 | Low |
| 25 | `frontend/src/styles/base.css` | M | Frontend CSS | **R3** | **Yes** | 全站排版基準、字距與 CSS Reset | Low |
| 26 | `frontend/src/styles/components.css` | M | Frontend CSS | **R3** | **Yes** | 品牌卡片、按鈕狀態與無障礙外框樣式 | Low |
| 27 | `frontend/src/styles/tokens.css` | M | Frontend CSS | **R3** | **Yes** | 品牌六色 Token 與字型變數定義 | Low |
| 28 | `frontend/src/utils/practicalSandboxEngine.ts` | M | Frontend Util | **R3** | **Yes** | 術科沙盒 Web Worker 執行逾時防護 | Low |
| 29 | `prototype/README.md` | M | Project Doc | **R3** | No (Doc) | 原型結構與各階段版本說明文件更新 | Low |

---

## 四、Untracked Files Reconciliation (105 個未追蹤檔案全面展開對帳)

經 `git ls-files --others --exclude-standard` 展開之 105 個檔案逐目錄清查：

### 1. Frontend 未追蹤檔案 (共 6 檔)
- `frontend/src/components/ErrorBoundary.tsx` -> **R2** (Q1 錯誤邊界元件，Preview 必需)
- `frontend/src/utils/lazyWithRetry.ts` -> **R2** (Q2 路由載入與重試工具，Preview 必需)
- `frontend/tests/error-boundary.test.tsx` -> **R2** (Q1 專屬測試套件，9 項通過)
- `frontend/tests/route-lazy-loading.test.tsx` -> **R2** (Q2 專屬測試套件，8 項通過)
- `frontend/src/utils/practicalTaskCodeMap.ts` -> **R5** (術科題組代碼映射表，既有資產)
- `frontend/tests/practical-task-code-map.test.ts` -> **R5** (術科代碼映射單元測試，既有資產)

### 2. Backend 未追蹤檔案 (共 1 檔)
- `backend/tests/csrf-protection.test.ts` -> **R5** (CSRF 安全中介軟體獨立單元測試套件，既有資產)

### 3. Games 未追蹤檔案 (共 1 檔)
- `games/README.md` -> **R5** (迷你遊戲資產架構說明文件，既有資產)

### 4. Docs 專案整體與 Master 規劃文件 (共 66 檔) -> 全部歸屬 R4
- `docs/README.md` (1 檔：專案文件索引)
- `docs/master/wave0/` (共 13 檔)：
  - `CODE_TO_KNOW_AUTHORITATIVE_BASELINE.md`, `WAVE0_FINAL_CLOSURE_REPORT.md`
  - `batch2/` 11 份報告（`W0B2_BATCH2_COMPLETION_REPORT.md` 等）
- `docs/master/wave1/` (共 26 檔)：
  - `WAVE1_EXECUTION_PLAN.md`, `WAVE1_FINAL_CLOSURE_REPORT.md`, `WAVE1_PROGRESS_RECALCULATION_AUDIT.md`, `WAVE1_WEIGHT_RECONCILIATION.md`
  - `batch1/` 5 份報告、`batch2/` 8 份報告、`batch3/` 9 份報告
- `docs/master/wave2/` (共 20 檔)：
  - `WAVE2_ENTRANCE_SPECIFICATION.md`, `WAVE2_SCOPE_RECONCILIATION.md`
  - `batch1/` 6 份報告、`batch2/` 6 份報告、`batch3/` 6 份報告
- `docs/master/wave3/batch1/` (共 6 檔，P08 管制規劃文件，維持 `NOT AUTHORIZED`)：
  - `W3B1_CURRENT_SYSTEM_AUDIT.md`, `W3B1_GAP_ANALYSIS.md`, `W3B1_IMPLEMENTATION_APPROVAL_GATE.md`
  - `W3B1_IMPLEMENTATION_PLAN.md`, `W3B1_TEST_PLAN.md`, `W3B1_UID_SCOPE_AND_TRACEABILITY.md`

### 5. Docs 品質與部署報告 (共 31 檔) -> 全部歸屬 R4
- `docs/quality/` 根目錄 (共 21 檔)：
  - 每日與就緒報告：`DAILY_WORK_LOG_2026-11-20.md`, `DEPLOYMENT_READINESS_2026-11-20.md`
  - Hallmark 報告：`HALLMARK_WEBSITE_AUDIT_2026-11-20.md`, `HALLMARK_FINDINGS_CROSS_VALIDATION.md`, `HALLMARK_BATCH1_REMEDIATION_REPORT.md` ～ `BATCH4_REMEDIATION_REPORT.md` (共 6 檔)
  - Website 修復報告：`WEBSITE_BATCH_D_REMEDIATION_REPORT.md` ～ `BATCH_G_FINAL_QUALITY_GATE_REPORT.md` (共 4 檔)
  - 獨立品質稽核：`WEBSITE_INDEPENDENT_QUALITY_AUDIT.md`, `WEBSITE_INDEPENDENT_QUALITY_VERIFICATION.md`, `WEBSITE_INDEPENDENT_REMEDIATION_PLAN.md`, `WEBSITE_INDEPENDENT_REMEDIATION_READINESS.md` (共 4 檔)
  - Q1/Q2 修復報告：`WEBSITE_BATCH_Q1_REMEDIATION_REPORT.md`, `WEBSITE_BATCH_Q2_REMEDIATION_REPORT.md` (共 2 檔)
  - Preview 部署報告：`PREVIEW_DEPLOYMENT_BATCH1_REPORT.md`, `PREVIEW_DEPLOYMENT_BATCH2_REPORT.md`, `PREVIEW_DEPLOYMENT_BATCH3_REPORT.md` (共 3 檔)
- `docs/quality/skills-website-audit/` 子目錄 (共 10 檔)：
  - `AUDIT_LIMITATIONS_AND_UNVERIFIED.md`, `SKILLS_COMPATIBILITY_MATRIX.md`, `SKILLS_DETAILED_ANALYSIS.md`, `SKILLS_MASTER_CATALOG.md`, `SKILLS_USAGE_STRATEGY.md`, `WEBSITE_AUDIT_ISSUES.md`, `WEBSITE_AUDIT_MASTER_REPORT.md`, `WEBSITE_ISSUE_SKILL_MAPPING.md`, `WEBSITE_REMEDIATION_EXECUTION_PROMPTS.md`, `WEBSITE_REMEDIATION_MASTER_PLAN.md`

> **未追蹤檔案小計**：Frontend 6 + Backend 1 + Games 1 + Docs 97 = **105 檔**（本報告寫入後為 106 檔）。

---

## 五、29 vs 28 Count Discrepancy Resolution (數量差異對帳結果)

在 Batch 3 報告中：
- 工作目錄實測顯示為 **29 個既有 Modified 檔案**。
- 表格列出之 Group A 僅有 **28 個檔案**。

**差異根源與對帳結果**：
1. **差異檔案**：`frontend/src/app/App.tsx`。
2. **原因剖析**：
   - `App.tsx` 本身屬於專案既有追蹤檔案（受保護修改之一）。
   - 在執行品質修復時，Batch Q1 在 `App.tsx` 中掛載了雙層 `ErrorBoundary`，Batch Q2 在 `App.tsx` 中實現了 17 處重型路由的動態代碼分割（`lazyWithRetry`）。
   - Batch 3 報告為了避免在 Group A（既有修改）與 Group B/C（Q1/Q2 修復）之間重複計算 `App.tsx`，將其自 Group A 扣除，單獨列為 Group B/C 的整合目標，因而出現 28 vs 29 的表象差異。
3. **最終對帳公式**：
   $$\text{Modified 總數 (29)} = \text{R1 (1 檔: index.html)} + \text{R2 (1 檔: App.tsx)} + \text{R3 (27 檔: 其他既有修改)}$$
   $$\text{或：Group A (28 檔)} + \text{App.tsx (1 檔)} = 29 \text{ 檔}$$
   **差額為 0，已 100% 數學對齊**。

---

## 六、App.tsx Shared Ownership (App.tsx 共享歸屬說明)

- **檔案路徑**：`frontend/src/app/App.tsx`
- **Git 狀態**：`Modified` (Tracked)
- **職責交會點**：
  1. **Q1 (CTK-QUAL-001)**：掛載頂層全域 `ErrorBoundary` 與路由層獨立 `ErrorBoundary`，並提供 `remountKey` 重新掛載恢復狀態機制。
  2. **Q2 (CTK-QUAL-002)**：將原本靜態 import 的 17 個大型頁面元件（如 `TheoryPracticePage`, `PracticalLessonPage`, `TeacherDashboardPage`, `AdminDashboardPage`, 各小遊戲頁面）重構為 `lazyWithRetry(() => import(...))` 動態引入，並在 `ProtectedRoute` 內配置 Suspense 載入骨架。
- **最終歸屬決策**：在最終 Release Inventory 中，將 `App.tsx` 唯一歸入 **R2（Q1/Q2 Remediation）** 作為核心整合入口點，不再於 R1 或 R3 重複列計。

---

## 七、Preview Release 最終清單 (Preview Release Inventory)

工作目錄中所有 134 個異動/未追蹤檔案（加上本報告為 135 檔）之唯一歸屬清單：

### R1 — Preview Runtime Required (預覽建置與執行必需項，共 1 檔)
- `frontend/index.html` (M)

### R2 — Q1/Q2 Remediation & Integration (品質改善與整合檔案，共 5 檔)
- `frontend/src/app/App.tsx` (M)
- `frontend/src/components/ErrorBoundary.tsx` (??)
- `frontend/src/utils/lazyWithRetry.ts` (??)
- `frontend/tests/error-boundary.test.tsx` (??)
- `frontend/tests/route-lazy-loading.test.tsx` (??)

### R3 — Protected Existing Changes (受保護既有修改檔案，共 27 檔)
- 後端與安全中介軟體 (7 檔)：`backend/src/app.ts` (M), `backend/src/middleware/csrf.ts` (M), `backend/src/middleware/error-handler.ts` (M), `backend/src/modules/admin/admin.routes.ts` (M), `backend/src/modules/classrooms/classroom.routes.ts` (M), `backend/src/modules/teachers/teacher.routes.ts` (M), `backend/tests/safe-error-logger.test.ts` (M)
- 前端共用元件與樣式 (10 檔)：`frontend/src/components/AuthLoadingView.tsx` (M), `frontend/src/components/FeedbackModal.tsx` (M), `frontend/src/components/Footer.tsx` (M), `frontend/src/components/Hero.tsx` (M), `frontend/src/components/Navbar.tsx` (M), `frontend/src/components/NotificationCenterModal.tsx` (M), `frontend/src/components/StudentTeacherDual.tsx` (M), `frontend/src/styles/base.css` (M), `frontend/src/styles/components.css` (M), `frontend/src/styles/tokens.css` (M)
- 前端頁面、Hook 與沙盒 (8 檔)：`frontend/src/hooks/useRouteSeo.ts` (M), `frontend/src/pages/public/AICoachPage.tsx` (M), `frontend/src/pages/public/TeacherDashboardPage.tsx` (M), `frontend/src/pages/public/TheoryPracticePage.tsx` (M), `frontend/src/pages/student/practical/PracticalDetailPage.tsx` (M), `frontend/src/pages/student/practical/PracticalLessonPage.tsx` (M), `frontend/src/utils/practicalSandboxEngine.ts` (M), `prototype/README.md` (M)
- 全域開發規範 (2 檔)：`.agents/rules/03-backend-and-api.md` (M), `.agents/rules/05-ai-features.md` (M)

### R4 — Project Documentation (專案與品質報告，共 97 檔 / 計入本報告為 98 檔)
- 索引：`docs/README.md` (1 檔)
- Master 規劃全套文件：`docs/master/` (共 65 檔)
- 品質、稽核與部署全套報告：`docs/quality/` (共 31 檔 / 計入本報告為 32 檔)

### R5 — Other Existing Assets (其他既有資產與測試，共 4 檔)
- `backend/tests/csrf-protection.test.ts` (??)
- `frontend/src/utils/practicalTaskCodeMap.ts` (??)
- `frontend/tests/practical-task-code-map.test.ts` (??)
- `games/README.md` (??)

### R6 — Excluded From Preview Release (明確排除項目，共 8 檔 + 2 目錄)
- 本地環境變數檔 (受 `.gitignore` 排除，絕不提交)：`.env`, `frontend/.env`, `frontend/.env.demo`
- 大型音訊與二進位壓縮檔 (受 `.gitignore` 排除，絕不提交)：`173003B13.7z`, `900060A19.mp3`, `900070A18.mp3`, `900080A15.mp3`, `900090A12.mp3`
- 本地相依套件與編譯產物 (受 `.gitignore` 排除)：`node_modules/`, `frontend/dist/`

---

## 八、Secret Scan Exit Code 判讀紀錄 (Secret Scan Interpretation)

對 Batch 3 產生的掃描紀錄進行精確判讀與審計存檔：

1. **Scanner Exit Code 1 原因分析**：
   - 在 Batch 3 步驟中，初次使用 PowerShell 單行指令嵌入雙引號與單引號正則表示式 (`"api[_-]?key\s*[:=]\s*['\"][^'\"]{10,}['\"]"`)，觸發了 PowerShell 5.1 解析器的語法錯誤 (`Unexpected token ']' in expression or statement`)，因而產生 Exit Code 1。
   - 隨後立即改用純 Python 實體腳本執行掃描，以 **Exit Code 0** 正常完工，掃描了全站 43 個程式碼檔案。
2. **原始 10 處命中逐項人工核查紀錄**：
   - **命中 1～3**（`backend/tests/safe-error-logger.test.ts` 第 30、267、652 行）：
     - 類型：`DB Connection String with Password`
     - 內容：`expect(out).toContain('postgresql://app_user:[REDACTED]@127.0.0.1:5432/db')`
     - 判定：**False Positive (安全測試)**。此為單元測試斷言，用於驗證後端日誌記錄器能否將資料庫密碼遮蔽為 `[REDACTED]`。
   - **命中 4～10**（`backend/tests/csrf-protection.test.ts` 第 40、59、73、84、95、138、151 行）：
     - 類型：`Hardcoded Secret/Key`
     - 內容：`.send({ email: 'student@codetoknow.edu', password: 'Password123' })`
     - 判定：**False Positive (測試假資料)**。此為 supertest 發送本機模擬請求之假密碼 payload，非真實系統憑證。
3. **判讀總結**：
   - Scanner completed with findings: **YES (10 處)**
   - Findings manually reviewed: **YES (10/10，100% 覆核完畢)**
   - False positives confirmed: **YES (10/10 全數確認為測試內容)**
   - Residual findings unresolved: **0 (零未解命中)**
   - 真實秘密未排除之風險：**無 (0 Risk)**

---

## 九、Preview Release File Counts (檔案數量精確統計表)

| 統計分類指標 (Metrics) | 檔案數量 | 驗收狀態 | 查核說明 |
| :--- | :---: | :---: | :--- |
| **Modified Tracked Files (已修改追蹤檔)** | **29** | PASS | `git status -s` 實測吻合 |
| **Untracked Files (未追蹤檔案總數)** | **105** | PASS | 建立本報告前為 105，計入本報告為 106 |
| **Staged Files (暫存區檔案數)** | **0** | PASS | 暫存區完全乾淨 |
| **R1 (Preview Runtime Required)** | **1** | PASS | `frontend/index.html` |
| **R2 (Q1/Q2 Remediation & Integration)** | **5** | PASS | 1 個整合 Modified + 4 個新增檔案 |
| **R3 (Protected Existing Changes)** | **27** | PASS | 其餘 27 個既有 Modified 檔案 |
| **R4 (Project Documentation)** | **97** | PASS | README 1 + Master 65 + Quality 31 |
| **R5 (Other Existing Assets)** | **4** | PASS | 1 個後端測試 + 2 個前端映射 + 1 個遊戲資產 |
| **R6 (Excluded From Release)** | **8** | PASS | 3 個環境變數檔 + 5 個大檔案 (另有 2 目錄) |
| **Unclassified Files (未分類檔案數)** | **0** | **PASS** | **達成 0 未分類標準** |
| **Duplicate Classification Count (重複分類數)** | **0** | **PASS** | **達成 0 重複分類標準** |

$$\text{總對帳平衡式：} \text{Modified (29)} + \text{Untracked (105)} = \text{R1 (1)} + \text{R2 (5)} + \text{R3 (27)} + \text{R4 (97)} + \text{R5 (4)} = 134 \text{ 檔}$$
*(備註：寫入本報告 `PREVIEW_DEPLOYMENT_BATCH4_REPORT.md` 後，R4 變為 98 檔，Untracked 變為 106 檔，總數為 135 檔，平衡式維持絕對平衡。)*

---

## 十、Excluded Files and Reasons (排除項目與理由確認)

| 排除項目名稱 | 檔案類型 / 大小 | 排除理由 (Reason for Exclusion) | 保留狀態 |
| :--- | :--- | :--- | :---: |
| `.env` | 環境變數檔 | 本地後端環境設定，含開發埠號，禁止進版本庫 | **本機完整保留** |
| `frontend/.env` | 環境變數檔 | 本地前端開發設定 (`localhost:4001`)，禁止進版本庫 | **本機完整保留** |
| `frontend/.env.demo`| 環境變數檔 | 本地展示模式備用設定，Render 改由儀表板變數注入 | **本機完整保留** |
| `173003B13.7z` | 壓縮檔 (~86.8 MB) | 術科原始素材備份檔，體積巨大，已由 `.gitignore` 排除 | **本機完整保留** |
| `900060A19.mp3` | 音訊檔 (~159.2 MB) | 超過 GitHub 100MB 限制，已由 `.gitignore` 排除 | **本機完整保留** |
| `900070A18.mp3` | 音訊檔 (~225.4 MB) | 超過 GitHub 100MB 限制，已由 `.gitignore` 排除 | **本機完整保留** |
| `900080A15.mp3` | 音訊檔 (~164.9 MB) | 超過 GitHub 100MB 限制，已由 `.gitignore` 排除 | **本機完整保留** |
| `900090A12.mp3` | 音訊檔 (~178.3 MB) | 超過 GitHub 100MB 限制，已由 `.gitignore` 排除 | **本機完整保留** |
| `node_modules/` | 相依套件目錄 | 本機 npm 套件，Render 建置時由 `npm ci` 重新安裝 | **本機完整保留** |
| `frontend/dist/` | 建置產物目錄 | 本機測試編譯產物，Render 建置時自動生成 | **本機完整保留** |

---

## 十一、Protected Files Preservation (受保護檔案完整性確認)

- **29 個既有修改檔案**：100% 完整保留，無任何行數遺失，無覆蓋。
- **Q1 與 Q2 品質成果**：`ErrorBoundary.tsx`、`lazyWithRetry.ts`、`App.tsx` 整合及 2 個專屬測試套件完好在案。
- **P08 管制規劃文件**：`docs/master/wave3/batch1/` 6 份文件完整保存，閘門維持 `NOT AUTHORIZED`。
- **題庫與沙盒核心**：605 題官方題庫與五大術科題組內容 100% 零修改。

---

## 十二、Remaining Risks (剩餘風險評估)

1. **尚未執行 GitHub Commit & Push**：
   - 本批次為純發布清單對帳，遠端 GitHub `develop` 尚未更新，Render Preview 服務尚未能取得最新修復。
2. **多裝置實機 RWD 驗收待上線檢驗**：
   - 響應式斷點驗收需待預覽站建立後於公網環境進行。
3. **正式站點零風險**：
   - 生產站 `code-to-know-web` 維持鎖定 `main` 分支，本次無任何操作干擾正式站點。

---

## 十三、Final Verdict (最終判定)

**`READY FOR FINAL RELEASE MANIFEST`**

所有檔案之歸屬、數量、保護與排除規則均已完成逐檔清查與數學對帳，**未分類檔案 = 0，重複分類 = 0，真實秘密 = 0，大檔案推送風險 = 0**，發布清單已完全具備確定性與可追蹤性。

*(備註：本判定僅代表 Release Manifest 準備完成，不代表已執行 Commit、Push 或部署操作。)*
