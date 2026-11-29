# CODE TO KNOW｜第 0 波・第二批：全專案唯一問題主清單
# (W0B2_ISSUE_MASTER_LIST.md)

**文件識別碼**：W0B2-DOC-008-ISSUE-MASTER-LIST  
**發布日期**：2026-11-19  
**專案名稱**：碼上學｜CODE TO KNOW (AI 智慧學習與教育科技平台)  
**工作階段**：第 0 波・第二批 (Wave 0 — Batch 2)  
**原則**：全專案唯一追蹤清單，每項 Issue 均具備唯一 ID、優先級、驗收證據與處置行動，杜絕重複計算。

---

## 一、全專案 Issue 追蹤總表 (Master Issues Table)

| Issue 唯一識別碼 | 優先級 (Priority) | 問題類別 | 簡明問題描述 | 目前狀態 (Status) | 依賴關係 (Dependencies) | 具體代碼位置與驗收證據 (Evidence) | 建議處置行動 (Proposed Action) |
| :---: | :---: | :---: | :--- | :---: | :--- | :--- | :--- |
| **ISS-DUP-001** | Medium | 重複實作 | 沙盒與獨立編輯器代碼邏輯重疊 | OPEN | P10, P12 | `PracticalSandboxPage.tsx`<br>`CodeEditorPage.tsx` | 抽離共用之 `SandboxEditorCore` 組件，減少維護冗餘 |
| **ISS-DUP-002** | Low | 重複路由 | 舊版術科步進頁與新版術科大廳雙軌並存 | OPEN | P10 | `PracticalLearningPage.tsx`<br>`StudentPracticalHubPage.tsx` | 維持舊頁橫幅導流，後續版本標記為 Deprecated |
| **ISS-DUP-003** | Low | 檔案重複 | `docs/` 根層與 `docs/master/` 存在重複 Master 檔 | OPEN | 文件管理 | `docs/MASTER_*.md` vs `docs/master/MASTER_*.md` | 確立 `docs/master/` 為唯一依據，根層舊檔標記歸檔指引 |
| **ISS-DUP-004** | Medium | 資源冗餘 | 根目錄大體積試題壓縮包佔據空間 | OPEN | P10 素材 | `173003B13.7z` (91MB)<br>`題組二_五.7z` (23MB) | 確保 `.7z` 受 `.gitignore` 排除，資產由解壓目錄提供 |
| **ISS-DUP-005** | Low | 目錄冗餘 | 根目錄 `games/` 為空資料夾 | OPEN | P14 | 根目錄 `games/` (0 檔案) | 第三批評估清理該空目錄或新增說明 README |
| **ISS-DUP-006** | Low | 快取冗餘 | 50+ 個外部代理人小數點快取目錄堆積 | OPEN | 外部工具 | `.adal/`, `.aider-desk/` 等 | 確認已在 `.gitignore` 排除，第三批建立安全清理規則 |
| **ISS-GAP-001** | High | 需求斷層 | 教師遊戲作業派發僅使用 LocalStorage | PARTIAL (70%)| P14, P08 | `teacherGameTaskManager.ts`<br>`TeacherDashboardPage.tsx` | 後端開闢 `/api/classrooms/:id/assignments` 接軌 Prisma |
| **ISS-GAP-002** | High | 需求斷層 | 管理員遊戲全域配置僅存於當前瀏覽器 | PARTIAL (70%)| P14, P16 | `adminGameConfigManager.ts`<br>`AdminDashboardPage.tsx` | Prisma 建立 `SystemConfig` 表並開闢後端管理 API |
| **ISS-GAP-003** | Medium | 需求斷層 | AI 家教互動採用擬真離線生成 | PROTOTYPE | P11 | `AICoachPage.tsx`<br>`aiFallbackEngine.ts` | 保持展示版標示；待後續波次開闢 API 對接雲端 LLM |
| **ISS-GAP-004** | Medium | 需求斷層 | 個人錯題本與標記複習未跨裝置同步 | PROTOTYPE | P09, P03 | `wrongQuestionsStorage.ts`<br>`LearningProgressPage.tsx` | 後端開闢錯題本同步 API 接軌 `WrongQuestionRecord` |
| **ISS-GAP-005** | Medium | 需求斷層 | 模擬測驗歷史成績單僅存本機瀏覽器 | PROTOTYPE | P09, P03 | `mockExamStorage.ts`<br>`MockExamPage.tsx` | 後端開闢測驗歷程上傳 API 接軌 `ExamAttempt` |
| **ISS-GAP-006** | Medium | 需求斷層 | 系統通知中心目前僅使用本機暫存 | PARTIAL | P03, P16 | `NotificationCenterModal.tsx`<br>`notificationStorage.ts` | 後端開闢公告拉取與已讀 API 接軌 `Announcement` |
| **ISS-GAP-007** | Medium | 需求斷層 | 驗證信箱與重設密碼缺少獨立前端頁面 | PARTIAL | P07 | `backend/src/modules/auth/`<br>`AuthModal.tsx` | 新增獨立之 `/verify-email` 與 `/reset-password` 路由頁 |
| **ISS-GAP-008** | Low | 需求斷層 | 知識標籤與弱點分析 Model 缺少控制器 | NOT STARTED | P09, P11 | Prisma: `QuestionTag`, `StudentWeaknessAnalysis` | 待在後端建立對應之 Service 與 Controller 邏輯 |
| **ISS-GAP-009** | Medium | 服務未驗證 | 外部郵件服務使用離線 Mock 佇列 | NOT VERIFIED | P07 | `email.provider.ts`<br>`emailQueueService.ts` | 正式上線前注入真實 SMTP / Resend API 金鑰 |
| **ISS-GAP-010** | High | 策略阻擋 | 正式 Supabase 雲端資料庫受安全隔離 | BLOCKED | P04 | `db-validation.ts` (AUTH-03) | 待正式發布授權後執行連線池握手與連線驗證 |
| **ISS-GAP-011** | Low | 策略阻擋 | 付費 GCP MCP 工具鏈未開通 | BLOCKED | P06 | `mcp_config.json` (AlloyDB 等) | 保持鎖定，禁止開通付費服務 |
| **ISS-INC-001** | Low | 架構不一致 | 21 個前端頁面物理平鋪於 `pages/public/` | OPEN | 前端架構 | `frontend/src/pages/public/*` | 待後續專屬批次平滑遷移至五層子目錄 |
| **ISS-INC-002** | Low | 數據不一致 | 首頁統計數據目前依賴靜態展示版標籤 | OPEN | P02 | `Hero.tsx`<br>`HomePage.tsx` | 嚴格維持【展示版】標註，待連線雲端後串即時 SQL |
| **ISS-INC-003** | Low | 命名不一致 | 術科題組代碼存在 `task-*` 與 `10430*` 雙軌稱呼 | OPEN | P10 | `practicalTasksData.ts` | 建立全域 `TASK_CODE_MAP` 強制雙向對照 |
| **ISS-INC-004** | High | 發布分歧 | develop 領先 main 1 個 Commit，Render 尚未更新 | PENDING AUTH | P20 | `develop (763d649)`<br>`main (502ccbc)` | 待使用者授權後執行合併 `main` 並觸發 Render 部署 |

---

## 二、優先級分佈與統計摘要

- **High 優先級問題**：4 項 (ISS-GAP-001, ISS-GAP-002, ISS-GAP-010, ISS-INC-004)
  - 核心特徵：涉及作業雲端化、系統配置持久化、Supabase 正式連線與生產部署。
- **Medium 優先級問題**：8 項 (ISS-DUP-001, ISS-DUP-004, ISS-GAP-003~007, ISS-GAP-009)
  - 核心特徵：涉及編輯器去重、錯題/測驗雲端同步、LLM 接軌與發信服務。
- **Low 優先級問題**：9 項 (ISS-DUP-002, ISS-DUP-003, ISS-DUP-005, ISS-DUP-006, ISS-GAP-008, ISS-GAP-011, ISS-INC-001~003)
  - 核心特徵：涉及目錄結構整編、文檔標註與快取清理。
- **總計 Issue 數量**：**21 項唯一問題**，無重複記錄。
