# CODE TO KNOW｜Preview Deployment Batch 7
## Final Manifest & Commit Package Freeze Specification

- **專案名稱**：CODE TO KNOW 碼上學 (Learn Beyond Limits)
- **基準日期**：2026-11-22
- **專案路徑**：`C:\Users\user\Documents\CODE-TO-KNOW`
- **目標分支**：`develop`
- **HEAD Commit SHA**：`bbcfe75da5b432242e1ebf4ec5f12fd9b2956dab`
- **遠端倉庫**：`origin` -> `https://github.com/Leonjay990414/CODE-TO-KNOW.git`
- **正式生產分支**：`origin/main` (`502ccbc641c09ab1598fa105f5a6d98cc685dcd8`)，維持實體隔離
- **文件性質**：**Commit Package 最終凍結清單 (Frozen Manifest)**，作為後續實際 Staging 與提交作業之唯一依據。

---

## 一、Git Baseline (即時基準核驗)

```text
================================================================================
Git Baseline Live Audit
================================================================================
Current Branch        : develop
HEAD Commit SHA       : bbcfe75da5b432242e1ebf4ec5f12fd9b2956dab
origin/develop Commit : bbcfe75da5b432242e1ebf4ec5f12fd9b2956dab (Ahead = 0, Behind = 0)
origin/main Commit    : 502ccbc641c09ab1598fa105f5a6d98cc685dcd8 (Untouched)
Modified Tracked Files: 29
Untracked Files (Pre) : 108
Untracked Files (Post): 110 (計入 Batch 7 兩份報告)
Staged (Index) Files  : 0
Deleted Files         : 0
Merge Conflicts       : 0
================================================================================
```

---

## 二、Commit 1 完整逐檔清單 (Quality & Preview Runtime Core, 共 24 檔)

- **Package Name**：`Quality & Preview Runtime Core`
- **Commit Message**：`feat(quality): integrate Q1 error boundary and Q2 route lazy loading with verified UI assets`
- **定位**：Render Preview 靜態網站建置與執行之核心，提供雙層錯誤邊界、路由動態載入與全部必要前端 UI 元件。
- **結構**：**20 個 Modified + 4 個 Untracked = 24 檔**。

| # | 完整相對路徑 | Git 狀態 | 檔案類型 | 職責與 Preview 必要性 |
| :-: | :--- | :---: | :--- | :--- |
| 1 | `frontend/index.html` | M | HTML | 前端靜態進入點，更新字體預載與 SEO 標籤 (**必需**) |
| 2 | `frontend/src/app/App.tsx` | M | TypeScript | 核心路由整合：掛載雙層 ErrorBoundary 與 17 處 lazy 動態載入 (**必需**) |
| 3 | `frontend/src/components/ErrorBoundary.tsx` | ?? | TypeScript | Q1 雙層 React Error Boundary 實作元件 (**必需**) |
| 4 | `frontend/src/utils/lazyWithRetry.ts` | ?? | TypeScript | Q2 Chunk 載入失敗重整重試與防無窮 reload 工具 (**必需**) |
| 5 | `frontend/tests/error-boundary.test.tsx` | ?? | TypeScript | Q1 錯誤邊界單元測試套件 (9 項通過) (**必需**) |
| 6 | `frontend/tests/route-lazy-loading.test.tsx` | ?? | TypeScript | Q2 代碼分割與延遲加載測試套件 (8 項通過) (**必需**) |
| 7 | `frontend/src/components/AuthLoadingView.tsx` | M | TypeScript | 認證載入骨架屏無障礙排版微調 (**必需**) |
| 8 | `frontend/src/components/FeedbackModal.tsx` | M | TypeScript | 意見回饋彈窗鍵盤焦點修正 (**必需**) |
| 9 | `frontend/src/components/Footer.tsx` | M | TypeScript | 頁尾品牌版權、法規條款與證照連結更新 (**必需**) |
| 10 | `frontend/src/components/Hero.tsx` | M | TypeScript | 首頁橫幅 CTA 按鈕互動與標語樣式 (**必需**) |
| 11 | `frontend/src/components/Navbar.tsx` | M | TypeScript | 導覽列 RWD 漢堡選單與登入按鈕互動修正 (**必需**) |
| 12 | `frontend/src/components/NotificationCenterModal.tsx`| M | TypeScript | 通知中心彈窗 Esc 關閉與焦點修復 (**必需**) |
| 13 | `frontend/src/components/StudentTeacherDual.tsx` | M | TypeScript | 雙受眾視角切換微動效與字體升級 (**必需**) |
| 14 | `frontend/src/hooks/useRouteSeo.ts` | M | TypeScript | 各路由頁面標題與 Meta Description 同步 Hook (**必需**) |
| 15 | `frontend/src/pages/public/AICoachPage.tsx` | M | TypeScript | AI 認知鷹架與教育防護提示標語整合 (**必需**) |
| 16 | `frontend/src/pages/public/TeacherDashboardPage.tsx` | M | TypeScript | 教師儀表板本機展示通知與班級模組整合 (**必需**) |
| 17 | `frontend/src/pages/public/TheoryPracticePage.tsx` | M | TypeScript | 獨立思考防護提示與官方題庫聯動 (**必需**) |
| 18 | `frontend/src/pages/student/practical/PracticalDetailPage.tsx` | M | TypeScript | 術科題組說明頁樣式與麵包屑導航 (**必需**) |
| 19 | `frontend/src/pages/student/practical/PracticalLessonPage.tsx` | M | TypeScript | 術科教學步驟版面配置與響應式微調 (**必需**) |
| 20 | `frontend/src/styles/base.css` | M | CSS | 全站排版基準、字距與 CSS Reset (**必需**) |
| 21 | `frontend/src/styles/components.css` | M | CSS | 品牌卡片、按鈕狀態與無障礙外框樣式 (**必需**) |
| 22 | `frontend/src/styles/tokens.css` | M | CSS | 品牌六色 Token 與字型變數定義 (**必需**) |
| 23 | `frontend/src/utils/practicalSandboxEngine.ts` | M | TypeScript | 術科沙盒 Web Worker 執行逾時防護 (**必需**) |
| 24 | `prototype/README.md` | M | Markdown | 前端原型結構與各階段版本說明文件更新 (**必需**) |

- **驗證指標**：`npm run --prefix frontend build` 0 錯誤 0 警告、Q1/Q2 單元測試 17/17 通過。

---

## 三、Commit 2 完整逐檔清單 (Backend Security & Tools, 共 13 檔)

- **Package Name**：`Backend Security & Tools`
- **Commit Message**：`feat(security): update backend CSRF and error handling middleware with practical task mapping`
- **定位**：後端安全性強化（CSRF 雙重提交、日誌脫敏遮蔽、錯誤處理器）與輔助工具、規格及既有測試。
- **結構**：**9 個 Modified + 4 個 Untracked = 13 檔**。

| # | 完整相對路徑 | Git 狀態 | 檔案類型 | 職責與測試關聯 |
| :-: | :--- | :---: | :--- | :--- |
| 1 | `backend/src/app.ts` | M | TypeScript | 後端應用程式入口，整合日誌過濾與 CSRF (離線測試通過) |
| 2 | `backend/src/middleware/csrf.ts` | M | TypeScript | 雙重提交 Cookie 與 Token 驗證增強 (離線測試通過) |
| 3 | `backend/src/middleware/error-handler.ts` | M | TypeScript | 全域錯誤捕捉與防敏感資訊洩漏過濾器 (離線測試通過) |
| 4 | `backend/src/modules/admin/admin.routes.ts` | M | TypeScript | 管理員稽核日誌與教師審查端點防護 (離線測試通過) |
| 5 | `backend/src/modules/classrooms/classroom.routes.ts`| M | TypeScript | 班級代碼存取控制與防越權查詢 (離線測試通過) |
| 6 | `backend/src/modules/teachers/teacher.routes.ts` | M | TypeScript | 教師專區認證校驗與防越權更新 (離線測試通過) |
| 7 | `backend/tests/safe-error-logger.test.ts` | M | TypeScript | 安全日誌脫敏測試套件（驗證遮蔽為 REDACTED）|
| 8 | `.agents/rules/03-backend-and-api.md` | M | Markdown | 後端開發與 API 資安防護準則規範 |
| 9 | `.agents/rules/05-ai-features.md` | M | Markdown | AI 提示詞工程與獨立思考準則規範 |
| 10 | `backend/tests/csrf-protection.test.ts` | ?? | TypeScript | CSRF 中介軟體獨立單元測試套件 (離線測試通過) |
| 11 | `frontend/src/utils/practicalTaskCodeMap.ts` | ?? | TypeScript | 術科題組代碼映射工具 |
| 12 | `frontend/tests/practical-task-code-map.test.ts` | ?? | TypeScript | 術科題組代碼映射單元測試套件 |
| 13 | `games/README.md` | ?? | Markdown | 迷你遊戲資產架構說明文件 |

- **驗證指標**：`npm run --prefix backend test:offline` 19 檔案 256/256 通過。零資料庫修改，零金鑰洩漏。

---

## 四、Commit 3 完整逐檔清單與隱私分級 (Project Documentation, 共 102 檔)

- **Package Name**：`Project Documentation & Audit Archive`
- **Commit Message**：`docs(quality): archive independent quality audit, remediation plans and preview reports`
- **結構**：**0 個 Modified + 102 個 Untracked = 102 檔**（含本清單與 Batch 7 報告）。

### 4.1 隱私分級清單

| # | 完整相對路徑 | Git 狀態 | 隱私分級 | 說明 |
| :-: | :--- | :---: | :---: | :--- |
| 1 | `docs/README.md` | ?? | **PUBLIC-SAFE** | 專案文檔結構總索引 |
| 2 | `docs/master/wave0/CODE_TO_KNOW_AUTHORITATIVE_BASELINE.md` | ?? | **PUBLIC-SAFE** | Wave 0 權威基線 |
| 3 | `docs/master/wave0/WAVE0_FINAL_CLOSURE_REPORT.md` | ?? | **PUBLIC-SAFE** | Wave 0 結案報告 |
| 4 | `docs/master/wave0/batch2/W0B2_BATCH2_COMPLETION_REPORT.md` | ?? | **PUBLIC-SAFE** | Wave 0 Batch 2 完工報告 |
| 5 | `docs/master/wave0/batch2/W0B2_BATCH3_EXECUTION_PLAN.md` | ?? | **PUBLIC-SAFE** | Wave 0 Batch 3 執行計畫 |
| 6 | `docs/master/wave0/batch2/W0B2_DUPLICATE_AND_GAP_ANALYSIS.md` | ?? | **PUBLIC-SAFE** | 重複與差距分析 |
| 7 | `docs/master/wave0/batch2/W0B2_FINAL_VERIFICATION_AND_EVIDENCE.md` | ?? | **PUBLIC-SAFE** | 最終驗證佐證 |
| 8 | `docs/master/wave0/batch2/W0B2_FIVE_LAYER_ARCHITECTURE_AUDIT.md` | ?? | **PUBLIC-SAFE** | 五層架構稽核 |
| 9 | `docs/master/wave0/batch2/W0B2_GIT_RELEASE_READINESS.md` | ?? | **PUBLIC-SAFE** | Git 發布就緒報告 |
| 10 | `docs/master/wave0/batch2/W0B2_ISSUE_MASTER_LIST.md` | ?? | **PUBLIC-SAFE** | 議題主表 |
| 11 | `docs/master/wave0/batch2/W0B2_MASTER_REGISTER_CROSS_VALIDATION.md` | ?? | **PUBLIC-SAFE** | 主登記冊交叉驗證 |
| 12 | `docs/master/wave0/batch2/W0B2_P01_P20_UID_CROSSCHECK.md` | ?? | **PUBLIC-SAFE** | P01-P20 UID 交叉檢查 |
| 13 | `docs/master/wave0/batch2/W0B2_P14_GAME_DEPENDENCY_AUDIT.md` | ?? | **PUBLIC-SAFE** | 遊戲相依性稽核 |
| 14 | `docs/master/wave0/batch2/W0B2_PROTOTYPE_TO_PRODUCTION_MAPPING.md` | ?? | **PUBLIC-SAFE** | 原型至生產對應 |
| 15 | `docs/master/wave1/WAVE1_EXECUTION_PLAN.md` | ?? | **PUBLIC-SAFE** | Wave 1 執行計畫 |
| 16 | `docs/master/wave1/WAVE1_FINAL_CLOSURE_REPORT.md` | ?? | **PUBLIC-SAFE** | Wave 1 結案報告 |
| 17 | `docs/master/wave1/WAVE1_PROGRESS_RECALCULATION_AUDIT.md` | ?? | **PUBLIC-SAFE** | 進度重算稽核 |
| 18 | `docs/master/wave1/WAVE1_WEIGHT_RECONCILIATION.md` | ?? | **PUBLIC-SAFE** | 權重對帳報告 |
| 19 | `docs/master/wave1/batch1/W1B1_BATCH2_HANDOFF.md` | ?? | **PUBLIC-SAFE** | Batch 2 交接文件 |
| 20 | `docs/master/wave1/batch1/W1B1_FINAL_VERIFICATION_REPORT.md` | ?? | **PUBLIC-SAFE** | 最終驗證報告 |
| 21 | `docs/master/wave1/batch1/W1B1_IMPLEMENTATION_REPORT.md` | ?? | **PUBLIC-SAFE** | 實施報告 |
| 22 | `docs/master/wave1/batch1/W1B1_UID_SCOPE_AND_TRACEABILITY.md` | ?? | **PUBLIC-SAFE** | UID 範圍與追溯 |
| 23 | `docs/master/wave1/batch1/W1B1_VALIDATION_REPORT.md` | ?? | **PUBLIC-SAFE** | 驗證報告 |
| 24 | `docs/master/wave1/batch2/W1B2_BATCH3_HANDOFF.md` | ?? | **PUBLIC-SAFE** | Batch 3 交接文件 |
| 25 | `docs/master/wave1/batch2/W1B2_BRAND_STRATEGY_AUDIT.md` | ?? | **PUBLIC-SAFE** | 品牌策略稽核 |
| 26 | `docs/master/wave1/batch2/W1B2_IMPLEMENTATION_REPORT.md` | ?? | **PUBLIC-SAFE** | 實施報告 |
| 27 | `docs/master/wave1/batch2/W1B2_MARKET_AND_PRODUCT_STRATEGY.md` | ?? | **PUBLIC-SAFE** | 市場與產品策略 |
| 28 | `docs/master/wave1/batch2/W1B2_UID_SCOPE_AND_TRACEABILITY.md` | ?? | **PUBLIC-SAFE** | UID 範圍與追溯 |
| 29 | `docs/master/wave1/batch2/W1B2_VALIDATION_REPORT.md` | ?? | **PUBLIC-SAFE** | 驗證報告 |
| 30 | `docs/master/wave1/batch2/W1B2_VISUAL_SYSTEM_AUDIT.md` | ?? | **PUBLIC-SAFE** | 視覺系統稽核 |
| 31 | `docs/master/wave1/batch2/W1B2_WEBSITE_REQUIREMENTS_AUDIT.md` | ?? | **PUBLIC-SAFE** | 網站需求稽核 |
| 32 | `docs/master/wave1/batch3/W1B3_FINAL_BRAND_AUDIT.md` | ?? | **PUBLIC-SAFE** | 最終品牌稽核 |
| 33 | `docs/master/wave1/batch3/W1B3_FINAL_ISSUE_STATUS.md` | ?? | **PUBLIC-SAFE** | 議題狀態總表 |
| 34 | `docs/master/wave1/batch3/W1B3_FINAL_MARKET_RESEARCH_VERIFICATION.md` | ?? | **PUBLIC-SAFE** | 市場研究驗證 |
| 35 | `docs/master/wave1/batch3/W1B3_FINAL_PAGE_ARCHITECTURE_RECONCILIATION.md` | ?? | **PUBLIC-SAFE** | 頁面架構對帳 |
| 36 | `docs/master/wave1/batch3/W1B3_FINAL_VISUAL_ACCESSIBILITY_AUDIT.md` | ?? | **PUBLIC-SAFE** | 視覺無障礙稽核 |
| 37 | `docs/master/wave1/batch3/W1B3_IMPLEMENTATION_REPORT.md` | ?? | **PUBLIC-SAFE** | 實施報告 |
| 38 | `docs/master/wave1/batch3/W1B3_UID_FINAL_TRACEABILITY.md` | ?? | **PUBLIC-SAFE** | UID 最終追溯 |
| 39 | `docs/master/wave1/batch3/W1B3_VALIDATION_REPORT.md` | ?? | **PUBLIC-SAFE** | 驗證報告 |
| 40 | `docs/master/wave1/batch3/W1B3_WAVE1_CLOSURE_RECOMMENDATION.md` | ?? | **PUBLIC-SAFE** | Wave 1 結案建議 |
| 41 | `docs/master/wave2/WAVE2_ENTRANCE_SPECIFICATION.md` | ?? | **PUBLIC-SAFE** | Wave 2 準入規範 |
| 42 | `docs/master/wave2/WAVE2_SCOPE_RECONCILIATION.md` | ?? | **PUBLIC-SAFE** | Wave 2 範圍對帳 |
| 43 | `docs/master/wave2/batch1/W2B1_CURRENT_SECURITY_ARCHITECTURE_AUDIT.md` | ?? | **PUBLIC-SAFE** | 安全架構稽核 |
| 44 | `docs/master/wave2/batch1/W2B1_IMPLEMENTATION_APPROVAL_GATE.md` | ?? | **PUBLIC-SAFE** | 審批閘門 |
| 45 | `docs/master/wave2/batch1/W2B1_IMPLEMENTATION_PLAN.md` | ?? | **PUBLIC-SAFE** | 實施計畫 |
| 46 | `docs/master/wave2/batch1/W2B1_SECURITY_GAP_ANALYSIS.md` | ?? | **PUBLIC-SAFE** | 安全差距分析 |
| 47 | `docs/master/wave2/batch1/W2B1_TEST_PLAN.md` | ?? | **PUBLIC-SAFE** | 測試計畫 |
| 48 | `docs/master/wave2/batch1/W2B1_UID_SCOPE_AND_TRACEABILITY.md` | ?? | **PUBLIC-SAFE** | UID 範圍與追溯 |
| 49 | `docs/master/wave2/batch2/W2B2_CURRENT_MCP_TOOLCHAIN_AUDIT.md` | ?? | **PUBLIC-SAFE** | MCP 工具鏈稽核 |
| 50 | `docs/master/wave2/batch2/W2B2_IMPLEMENTATION_APPROVAL_GATE.md` | ?? | **PUBLIC-SAFE** | 審批閘門 |
| 51 | `docs/master/wave2/batch2/W2B2_IMPLEMENTATION_PLAN.md` | ?? | **PUBLIC-SAFE** | 實施計畫 |
| 52 | `docs/master/wave2/batch2/W2B2_MCP_TOOLCHAIN_GAP_ANALYSIS.md` | ?? | **PUBLIC-SAFE** | MCP 差距分析 |
| 53 | `docs/master/wave2/batch2/W2B2_TEST_PLAN.md` | ?? | **PUBLIC-SAFE** | 測試計畫 |
| 54 | `docs/master/wave2/batch2/W2B2_UID_SCOPE_AND_TRACEABILITY.md` | ?? | **PUBLIC-SAFE** | UID 範圍與追溯 |
| 55 | `docs/master/wave2/batch3/W2B3_CURRENT_USER_SYSTEM_AUDIT.md` | ?? | **PUBLIC-SAFE** | 用戶系統稽核 |
| 56 | `docs/master/wave2/batch3/W2B3_IMPLEMENTATION_APPROVAL_GATE.md` | ?? | **PUBLIC-SAFE** | 審批閘門 |
| 57 | `docs/master/wave2/batch3/W2B3_IMPLEMENTATION_PLAN.md` | ?? | **PUBLIC-SAFE** | 實施計畫 |
| 58 | `docs/master/wave2/batch3/W2B3_TEST_PLAN.md` | ?? | **PUBLIC-SAFE** | 測試計畫 |
| 59 | `docs/master/wave2/batch3/W2B3_UID_SCOPE_AND_TRACEABILITY.md` | ?? | **PUBLIC-SAFE** | UID 範圍與追溯 |
| 60 | `docs/master/wave2/batch3/W2B3_USER_SYSTEM_GAP_ANALYSIS.md` | ?? | **PUBLIC-SAFE** | 用戶系統差距分析 |
| 61 | `docs/master/wave3/batch1/W3B1_CURRENT_SYSTEM_AUDIT.md` | ?? | **REVIEW-BEFORE-PUBLIC** | P08 班級管理現況系統稽核 (未實作架構) |
| 62 | `docs/master/wave3/batch1/W3B1_GAP_ANALYSIS.md` | ?? | **REVIEW-BEFORE-PUBLIC** | P08 班級功能差距分析 |
| 63 | `docs/master/wave3/batch1/W3B1_IMPLEMENTATION_APPROVAL_GATE.md` | ?? | **REVIEW-BEFORE-PUBLIC** | P08 管制審批閘門 (鎖定 NOT AUTHORIZED) |
| 64 | `docs/master/wave3/batch1/W3B1_IMPLEMENTATION_PLAN.md` | ?? | **REVIEW-BEFORE-PUBLIC** | P08 實施計畫 (資料庫設計與權限邊界) |
| 65 | `docs/master/wave3/batch1/W3B1_TEST_PLAN.md` | ?? | **REVIEW-BEFORE-PUBLIC** | P08 測試計畫 |
| 66 | `docs/master/wave3/batch1/W3B1_UID_SCOPE_AND_TRACEABILITY.md` | ?? | **REVIEW-BEFORE-PUBLIC** | P08 UID 追溯矩陣 |
| 67 | `docs/quality/DAILY_WORK_LOG_2026-11-20.md` | ?? | **REVIEW-BEFORE-PUBLIC** | 每日工作紀錄 (含服務名稱與進度存檔) |
| 68 | `docs/quality/DEPLOYMENT_READINESS_2026-11-20.md` | ?? | **REVIEW-BEFORE-PUBLIC** | 部署就緒盤點總表 (含 Render 服務細節) |
| 69 | `docs/quality/HALLMARK_BATCH1_REMEDIATION_REPORT.md` | ?? | **PUBLIC-SAFE** | 色彩與對比度修復報告 |
| 70 | `docs/quality/HALLMARK_BATCH2_REMEDIATION_REPORT.md` | ?? | **PUBLIC-SAFE** | 間距與排版階層修復報告 |
| 71 | `docs/quality/HALLMARK_BATCH3_REMEDIATION_REPORT.md` | ?? | **PUBLIC-SAFE** | 按鈕與表單視覺強化報告 |
| 72 | `docs/quality/HALLMARK_BATCH4_REMEDIATION_REPORT.md` | ?? | **PUBLIC-SAFE** | 頁尾與次要頁面修復報告 |
| 73 | `docs/quality/HALLMARK_FINDINGS_CROSS_VALIDATION.md` | ?? | **PUBLIC-SAFE** | 跨維度問題交叉核驗報告 |
| 74 | `docs/quality/HALLMARK_WEBSITE_AUDIT_2026-11-20.md` | ?? | **PUBLIC-SAFE** | 網站設計與視覺完整稽核原始記錄 |
| 75 | `docs/quality/PREVIEW_DEPLOYMENT_BATCH1_REPORT.md` | ?? | **REVIEW-BEFORE-PUBLIC** | 預覽部署 Batch 1 報告 (安全隔離核驗) |
| 76 | `docs/quality/PREVIEW_DEPLOYMENT_BATCH2_REPORT.md` | ?? | **REVIEW-BEFORE-PUBLIC** | 預覽部署 Batch 2 報告 (配置 Runbook) |
| 77 | `docs/quality/PREVIEW_DEPLOYMENT_BATCH3_REPORT.md` | ?? | **REVIEW-BEFORE-PUBLIC** | 預覽部署 Batch 3 報告 (同步安全核驗) |
| 78 | `docs/quality/PREVIEW_DEPLOYMENT_BATCH4_REPORT.md` | ?? | **REVIEW-BEFORE-PUBLIC** | 預覽部署 Batch 4 報告 (發布清單對帳) |
| 79 | `docs/quality/PREVIEW_DEPLOYMENT_BATCH5_REPORT.md` | ?? | **REVIEW-BEFORE-PUBLIC** | 預覽部署 Batch 5 報告 (發布閘門與策略) |
| 80 | `docs/quality/PREVIEW_DEPLOYMENT_BATCH6_REPORT.md` | ?? | **REVIEW-BEFORE-PUBLIC** | 預覽部署 Batch 6 報告 (Commit Package 驗證) |
| 81 | `docs/quality/PREVIEW_DEPLOYMENT_BATCH7_FINAL_MANIFEST.md` | ?? | **REVIEW-BEFORE-PUBLIC** | 預覽部署 Batch 7 最終清單 (本文件) |
| 82 | `docs/quality/PREVIEW_DEPLOYMENT_BATCH7_REPORT.md` | ?? | **REVIEW-BEFORE-PUBLIC** | 預覽部署 Batch 7 報告 |
| 83 | `docs/quality/WEBSITE_BATCH_D_REMEDIATION_REPORT.md` | ?? | **PUBLIC-SAFE** | 網站修復 Batch D 報告 |
| 84 | `docs/quality/WEBSITE_BATCH_E_REMEDIATION_REPORT.md` | ?? | **PUBLIC-SAFE** | 網站修復 Batch E 報告 (AI 思考防護) |
| 85 | `docs/quality/WEBSITE_BATCH_F_REMEDIATION_REPORT.md` | ?? | **PUBLIC-SAFE** | 網站修復 Batch F 報告 (沙盒整合) |
| 86 | `docs/quality/WEBSITE_BATCH_G_FINAL_QUALITY_GATE_REPORT.md` | ?? | **PUBLIC-SAFE** | 網站修復 Batch G 報告 (品質閘門) |
| 87 | `docs/quality/WEBSITE_BATCH_Q1_REMEDIATION_REPORT.md` | ?? | **PUBLIC-SAFE** | Q1 Error Boundary 實作報告 |
| 88 | `docs/quality/WEBSITE_BATCH_Q2_REMEDIATION_REPORT.md` | ?? | **PUBLIC-SAFE** | Q2 Route Lazy Loading 實作報告 |
| 89 | `docs/quality/WEBSITE_INDEPENDENT_QUALITY_AUDIT.md` | ?? | **REVIEW-BEFORE-PUBLIC** | 獨立品質稽核 (含未修復前弱點描述) |
| 90 | `docs/quality/WEBSITE_INDEPENDENT_QUALITY_VERIFICATION.md` | ?? | **REVIEW-BEFORE-PUBLIC** | 獨立品質問題真實性核驗報告 |
| 91 | `docs/quality/WEBSITE_INDEPENDENT_REMEDIATION_PLAN.md` | ?? | **REVIEW-BEFORE-PUBLIC** | 獨立品質修復執行規格書 (Q1-Q5) |
| 92 | `docs/quality/WEBSITE_INDEPENDENT_REMEDIATION_READINESS.md`| ?? | **REVIEW-BEFORE-PUBLIC** | 品質修復就緒審查報告 |
| 93 | `docs/quality/skills-website-audit/AUDIT_LIMITATIONS_AND_UNVERIFIED.md` | ?? | **PUBLIC-SAFE** | 稽核限制與未驗證事項 |
| 94 | `docs/quality/skills-website-audit/SKILLS_COMPATIBILITY_MATRIX.md` | ?? | **PUBLIC-SAFE** | Skill 相容性矩陣 |
| 95 | `docs/quality/skills-website-audit/SKILLS_DETAILED_ANALYSIS.md` | ?? | **PUBLIC-SAFE** | Skill 詳細分析 |
| 96 | `docs/quality/skills-website-audit/SKILLS_MASTER_CATALOG.md` | ?? | **PUBLIC-SAFE** | Skill 主目錄 |
| 97 | `docs/quality/skills-website-audit/SKILLS_USAGE_STRATEGY.md` | ?? | **PUBLIC-SAFE** | Skill 使用策略 |
| 98 | `docs/quality/skills-website-audit/WEBSITE_AUDIT_ISSUES.md` | ?? | **PUBLIC-SAFE** | 網站稽核問題清單 |
| 99 | `docs/quality/skills-website-audit/WEBSITE_AUDIT_MASTER_REPORT.md` | ?? | **PUBLIC-SAFE** | 網站稽核主報告 |
| 100| `docs/quality/skills-website-audit/WEBSITE_ISSUE_SKILL_MAPPING.md` | ?? | **PUBLIC-SAFE** | 問題與技能對應表 |
| 101| `docs/quality/skills-website-audit/WEBSITE_REMEDIATION_EXECUTION_PROMPTS.md` | ?? | **PUBLIC-SAFE** | 修復執行提示詞 |
| 102| `docs/quality/skills-website-audit/WEBSITE_REMEDIATION_MASTER_PLAN.md` | ?? | **PUBLIC-SAFE** | 修復總體計畫 |

---

## 五、精確數量平衡與 Batch 6 修正紀錄 (Reconciliation & Correction)

### 5.1 Batch 6 數字矛盾成因與修正
- **矛盾現象**：Batch 6 報告中 C3 表列 99 檔，但於對帳表額外列出「本報告 (PREVIEW_DEPLOYMENT_BATCH6) = 1」作為獨立行，產生小計與合計的跨表表象落差。
- **根本原因**：報告在撰寫時尚未落盤，若將當前正在撰寫之報告以獨立 orphan 項目計算，容易使操作者在執行 `git ls-files` 時產生 off-by-one 混淆。
- **Batch 7 凍結標準**：
  - **不保留任何獨立 Orphan 行**。
  - 所有位於 `docs/quality/` 的報告（包含 Batch 1～7 報告）**100% 完整納入 Commit 3 (Project Documentation)**。

### 5.2 精確數量統計總表

| Commit Package | Modified (M) | Untracked (??) | Total Files | 覆蓋率 |
| :--- | :---: | :---: | :---: | :---: |
| **Commit 1 (Quality & Preview Core)** | 20 | 4 | **24** | 100% |
| **Commit 2 (Backend Security & Tools)**| 9 | 4 | **13** | 100% |
| **Commit 3 (Project Documentation)** | 0 | 102 | **102** | 100% |
| **合計 (Unique Classified Files)** | **29** | **110** | **139** | **100%** |

- **Modified Tracked Files 總數**：$20 + 9 + 0 = \mathbf{29}$ 檔 (覆蓋率 100%)
- **Untracked Files 總數**：$4 + 4 + 102 = \mathbf{110}$ 檔 (覆蓋率 100%)
- **Staged Files**：$\mathbf{0}$
- **Unclassified Files (未分類數)**：$\mathbf{0}$
- **Duplicate Classifications (重複分類數)**：$\mathbf{0}$

### 5.3 隱私分級數量查核

$$\text{PUBLIC-SAFE (82)} + \text{REVIEW-BEFORE-PUBLIC (20)} + \text{PRIVATE-LOCAL-ONLY (0)} + \text{UNKNOWN (0)} = \mathbf{102} \text{ 檔}$$
**與 Commit 3 總數 102 檔完全一致，無一遺漏，無一重複**。

---

## 六、完整集合互斥與覆蓋核驗 (Mathematical Set Proof)

- **互斥性證明**：
  - $C_1 \cap C_2 = \emptyset$（0 檔重複）
  - $C_1 \cap C_3 = \emptyset$（0 檔重複）
  - $C_2 \cap C_3 = \emptyset$（0 檔重複）
- **覆蓋性證明**：
  - $C_1 \cup C_2 \cup C_3 = \text{工作目錄中全部 139 個異動/未追蹤檔案}$
- **核心爭議檔案定位**：
  - `frontend/src/app/App.tsx`：**僅歸入 Commit 1**，已自 Commit 2 與 Commit 3 排除。

---

## 七、明確排除項目清單與理由 (Excluded Assets)

| # | 排除項目路徑 | 項目類型 | 排除理由 (Reason for Exclusion) | 本機狀態 |
| :-: | :--- | :--- | :--- | :---: |
| 1 | `.env` | 環境變數檔 | 本機後端環境設定，含開發埠號，受 `.gitignore` 排除 | 完整保留 |
| 2 | `frontend/.env` | 環境變數檔 | 本機前端開發設定 (`localhost:4001`)，受 `.gitignore` 排除 | 完整保留 |
| 3 | `frontend/.env.demo` | 環境變數檔 | 本機展示模式備用設定，Render 改由儀表板變數注入 | 完整保留 |
| 4 | `173003B13.7z` | 壓縮檔 (~86.8 MB) | 術科原始素材備份檔，體積巨大，受 `.gitignore:27` 排除 | 完整保留 |
| 5 | `900060A19.mp3` | 音訊檔 (~159.2 MB) | 超過 GitHub 100MB 限制，受 `.gitignore:23` 排除 | 完整保留 |
| 6 | `900070A18.mp3` | 音訊檔 (~225.4 MB) | 超過 GitHub 100MB 限制，受 `.gitignore:24` 排除 | 完整保留 |
| 7 | `900080A15.mp3` | 音訊檔 (~164.9 MB) | 超過 GitHub 100MB 限制，受 `.gitignore:25` 排除 | 完整保留 |
| 8 | `900090A12.mp3` | 音訊檔 (~178.3 MB) | 超過 GitHub 100MB 限制，受 `.gitignore:26` 排除 | 完整保留 |
| 9 | `node_modules/` | 目錄 | npm 本機相依套件，受 `.gitignore:1` 排除 | 完整保留 |
| 10 | `frontend/dist/` | 目錄 | Vite 本機建置產物，受 `.gitignore:2` 排除 | 完整保留 |

---

## 八、Public Repository Privacy Gate (公開倉庫隱私閘門守則)

因 GitHub Repository Visibility 於本地環境判定為 **`UNKNOWN`**，本專案確立即時防護規則：

1. **嚴格禁止將 `REVIEW-BEFORE-PUBLIC` 標記文件列入自動公開同步清單**。
2. **分階段提交策略**：
   - **Commit 1 (24 檔)**：純前端核心代碼與測試，100% PUBLIC-SAFE，為 Render Preview 必需，**可優先執行 Staging & Commit**。
   - **Commit 2 (13 檔)**：後端安全中介軟體與測試工具，100% PUBLIC-SAFE，**可隨後執行 Staging & Commit**。
   - **Commit 3 (102 檔)**：
     - **若倉庫確認為 Private**：可一次性提交全部 102 份文件。
     - **若倉庫為 Public 或維持 UNKNOWN**：建議先行提交 82 份 `PUBLIC-SAFE` 文件；其餘 20 份 `REVIEW-BEFORE-PUBLIC` 文件保留本機，取得專案負責人授權後再行處理。

---

## 九、Staging 順序與驗證命令指引 (不執行命令)

未來取得 Staging 授權後之標準操作指引（**嚴禁使用 `git add .` 或 `git add -A`**）：

### 9.1 Commit 1 Staging (24 檔)
```powershell
git add frontend/index.html frontend/src/app/App.tsx frontend/src/components/ErrorBoundary.tsx frontend/src/utils/lazyWithRetry.ts frontend/tests/error-boundary.test.tsx frontend/tests/route-lazy-loading.test.tsx frontend/src/components/AuthLoadingView.tsx frontend/src/components/FeedbackModal.tsx frontend/src/components/Footer.tsx frontend/src/components/Hero.tsx frontend/src/components/Navbar.tsx frontend/src/components/NotificationCenterModal.tsx frontend/src/components/StudentTeacherDual.tsx frontend/src/hooks/useRouteSeo.ts frontend/src/pages/public/AICoachPage.tsx frontend/src/pages/public/TeacherDashboardPage.tsx frontend/src/pages/public/TheoryPracticePage.tsx frontend/src/pages/student/practical/PracticalDetailPage.tsx frontend/src/pages/student/practical/PracticalLessonPage.tsx frontend/src/styles/base.css frontend/src/styles/components.css frontend/src/styles/tokens.css frontend/src/utils/practicalSandboxEngine.ts prototype/README.md
```
- **核驗**：`git diff --cached --stat`（確認恰好 24 檔），執行 `npm run --prefix frontend build`。
- **提交**：`git commit -m "feat(quality): integrate Q1 error boundary and Q2 route lazy loading with verified UI assets"`

### 9.2 Commit 2 Staging (13 檔)
```powershell
git add backend/src/app.ts backend/src/middleware/csrf.ts backend/src/middleware/error-handler.ts backend/src/modules/admin/admin.routes.ts backend/src/modules/classrooms/classroom.routes.ts backend/src/modules/teachers/teacher.routes.ts backend/tests/safe-error-logger.test.ts .agents/rules/03-backend-and-api.md .agents/rules/05-ai-features.md backend/tests/csrf-protection.test.ts frontend/src/utils/practicalTaskCodeMap.ts frontend/tests/practical-task-code-map.test.ts games/README.md
```
- **核驗**：`git diff --cached --stat`（確認恰好 13 檔），執行 `npm run --prefix backend test:offline`。
- **提交**：`git commit -m "feat(security): update backend CSRF and error handling middleware with practical task mapping"`

### 9.3 Commit 3 Staging (依隱私授權推進)
- **經確認後分批或全量 Staging**：
  ```powershell
  git add docs/README.md docs/master/ docs/quality/
  ```
- **核驗**：`git diff --cached --name-only`（確認僅含 Markdown 文件）。
- **提交**：`git commit -m "docs(quality): archive independent quality audit, remediation plans and preview reports"`

---

## 十、Rollback 原則與 Production 保護聲明

1. **本機回滾**：基準 HEAD Commit 為 `bbcfe75da5b432242e1ebf4ec5f12fd9b2956dab`。未 push 前任何時候欲撤銷提交，執行 `git reset --soft bbcfe75`，檔案無損保留於暫存區。
2. **遠端回滾**：嚴禁 Force Push。若 push 後需回滾，使用標準 `git revert`。
3. **正式站保護**：正式生產站 `code-to-know-web` 嚴格鎖定 `main` 分支。本 Manifest 之所有操作僅限於 `develop` 分支，正式站點維持 100% 實體隔離，零風險。

---

## 十一、最終凍結結論

**`READY FOR STAGING AUTHORIZATION`**

本 Manifest 已完成三個 Commit Package 的逐檔清點、數學對帳、集合互斥證明與隱私分級，清單正式凍結。
