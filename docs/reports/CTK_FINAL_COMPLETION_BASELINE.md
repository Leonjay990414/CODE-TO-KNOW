# CTK-FINAL-COMPLETION-01｜第一階段全站盤點基準報告（Baseline Audit）

- **盤點時間**：2026-12-07
- **作業分支與 HEAD**：`develop`（`c2316f2`，與 `origin/develop` 同步差異 `0 / 0`；`main` 分支保持 `857ebc8` 未動用）
- **既有未提交檔案（嚴格保留）**：`scripts/database/backup-supabase-staging.ps1`、`scripts/database/rollout-supabase-staging.ps1`、`新增 文字文件.txt`、`docs/reports/CTK_AI_01_AUDIT_2026-12-05.md`
- **本機 PostgreSQL**：`127.0.0.1:5432/code_to_know`（`prisma migrate status` 顯示 10 個 Migration 全部為最新）

---

## 一、盤點總表

| 盤點模組／主題 | 現況摘要與實證檢查 | 判定狀態 |
| :--- | :--- | :---: |
| **Git 與安全邊界** | `develop` 與 `origin/develop` 同步、`main` 零改動、`.env` 與程式碼未見密鑰外洩 | **PASS** |
| **資料庫 Schema & Migration** | `backend/prisma/schema.prisma` 含 10 個 Migration，本機 `Database schema is up to date` | **PASS**（本機） / **NEEDS USER ACTION**（Staging） |
| **C1. 網站使用指南 (`#user-guide`)** | 已建立 `UserGuidePage.tsx`（10 大章節）、加入 `Navbar`/`Hero`/`Footer`/`useRouteSeo` 與真實路由入口 | **PASS**（可於第二階段複檢連外小節錨點） |
| **C2. 五大術科題組 (`104301–104305`)** | `frontend/public/practical/104301..104305/answer` 齊備；`PracticalAnswerPreviewPanel` 套用 `sandbox="allow-scripts allow-forms allow-modals allow-popups"`（不含 `allow-same-origin`） | **PASS**（將對 5 組靜態端點與清單做實機驗收） |
| **C3. 四款遊戲 (`CodePuzzle`/`CSSDesigner`/`BugHunter`/`QuizRush`＋`WebBuilder`)** | 本機透過 `gameStorage.ts` 寫入 `localStorage` 與每日任務；**缺口**：遊戲尚無呼叫後端寫入 PostgreSQL `GamePlaySession` 的 API，且開局未即時套用管理員後台 `GameConfigSetting` | **NEEDS IMPROVEMENT** |
| **C4. 管理後台 15 項＆教師資料流程** | 15 個管理模組與 API 已接通；**缺口**：`TeacherProfile` 僅能由管理員透過 `PATCH /api/admin/teachers/:id` 修改，尚無教師本人查詢／編輯自己教學檔案 (`GET/PATCH /api/teachers/profile`) 的後端與前端 UI | **NEEDS IMPROVEMENT** |
| **C5. 系統監控 (`AdminTelemetrySecurityGovernancePanels`)** | 即時探測 DB 延遲/容量/連線數、APM P50/P95/429、Render SHA（本機顯示未綁定）、Storage Buckets（未設 ENV 顯 `NOT_CONFIGURED`）、GAS 實測狀態；無假數字 | **PASS** |
| **C6. PDF 閱讀與學科註記同步** | `PdfViewerPanel.tsx` 支援連續捲動/跳頁/縮放/畫筆/螢光筆/文字筆記/書籤、訪客 IndexedDB 合併 (`GuestResourceMergeBanner`) 及登入 PostgreSQL `UserResourceAnnotation` | **PASS**（需於第五階段重測跨帳號隔離與 RWD） |
| **C7. 519 題共同／共用科目 (`commonTheoryQuestionBank.json`)** | 題數完整 (`90006`:99, `90007`:100, `90008`:100, `90009`:100, `90011`:120)，5 份 PDF 均存在；**重大缺口**：519 題目前全數使用一行的模板字面字串 (`hasDetailedExplanation: false`, `hasExp: 0`)，且 8 題依賴 PDF 原圖表與標章題目應明確標示圖示導引與 `NEEDS_REVIEW` | **NOT IMPLEMENTED**（解析） / **NEEDS IMPROVEMENT** |
| **C8. 全站視覺與十頁 RWD** | `Hero`/`UserGuidePage`/管理後台桌機與手機已有基礎響應設計；尚未跨十頁進行全面桌機/平板/手機檢查與細節對齊 | **NEEDS IMPROVEMENT** |
| **Stage D. GAS 與 Email (`codetoknow.notification@gmail.com`)** | `gas/` 5 檔案完整（HMAC/Timestamp/Nonce/Replay/Quota/Fail-Closed）；`verify:email:predeploy -- --skip-tests` 回報 `PASS=6, FAIL=0, NEEDS USER ACTION=4`（缺 GAS 部署與 Render Staging ENV） | **NEEDS USER ACTION** |
| **Stage E. Staging 同步與線上環境** | 現場 `fetch` 實測 Staging Web HTTP `200`、Staging API `/api/health` HTTP `200`，但 `/api/resources/catalog` 回傳 **HTTP 404**（Staging API 仍停在舊版 `3ddd7ff` 且無權限直接操作 Render/Supabase Staging） | **BLOCKED / NEEDS USER ACTION** |
| **Production 上線準備 (H)** | 預檢 Runbook 既有，尚須依最新 `develop` 彙整獨立部署／備份／回復／驗收四件組計畫 | **NEEDS IMPROVEMENT** |

---

## 二、第二階段（Stage C）優先實作清單

1. **補齊 `C7` 519 題共同／共用科目完整教學解析（獨立檔案與官方題幹分離）**：
   - 新增 `frontend/src/data/commonTheoryExplanations.json`，為全部 519 題提供非模板、分考點與選項辨析之結構化解析（`examPoint`, `conceptTag`, `correctAnalysis`, `distractorAnalysis`, `practicalApplication`, `memoryTip`, `relatedConcepts`, `status`），對 8 題依賴原 PDF 圖表題標記 `NEEDS_REVIEW`＋明確 PDF 頁碼導引；接通 `questionBankAdapter.ts` 與 `TheoryResourcesCenterPage.tsx`，並保留 `commonTheoryQuestionBank.json` 官方題幹與正確答案完全不變。
2. **補齊 `C3` 遊戲中心後端持久化與設定連動**：
   - 後端 `announcements` 路由新增 `POST /api/announcements/game-configs/sessions`（`optionalAuthenticate` + Zod 驗證 + 寫入 PostgreSQL `GamePlaySession`）並登錄測試；前端 `CodePuzzle`、`CSSDesigner`、`BugHunter`、`QuizRush`、`WebBuilder` 結算時除本機 `gameStorage` 外同步送交 PostgreSQL `GamePlaySession`，且遊戲入口讀取最新 `GameConfigSetting`。
3. **補齊 `C4` 認證教師本人個人教學檔案 (`TeacherProfile`) API 與控制台介面**：
   - 後端 `teachers` 模組新增 `GET /api/teachers/profile` 與 `PATCH /api/teachers/profile`（`authenticate` + `requireRoles(['TEACHER', 'ADMIN'])` + Zod 驗證 + `AuditLog` + IDOR ownership 登錄確認），於 `TeacherDashboardPage.tsx` 提供認證教師檢視與編輯校別、科系與職稱介面，與補件流程完整接軌。
4. **複檢 `C1`、`C2`、`C5`、`C6`、`C8` 跨十頁桌機／平板／手機 RWD 與視覺細節修補**。
