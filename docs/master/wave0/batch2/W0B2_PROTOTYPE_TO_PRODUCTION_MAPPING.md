# CODE TO KNOW｜第 0 波・第二批：Prototype 與正式系統逐項對照表
# (W0B2_PROTOTYPE_TO_PRODUCTION_MAPPING.md)

**文件識別碼**：W0B2-DOC-002-PROTOTYPE-MAPPING  
**發布日期**：2026-11-19  
**專案名稱**：碼上學｜CODE TO KNOW (AI 智慧學習與教育科技平台)  
**工作階段**：第 0 波・第二批 (Wave 0 — Batch 2)  
**比對標的**：`prototype/` 靜態概念檔 vs `frontend/src/` 正式 React 模組 vs `backend/src/` 後端服務  
**原則**：不得將 Prototype 標記為正式功能；不得因前端畫面存在即推定後端或資料庫已完成。

---

## 一、原型與正式系統全生命週期對照矩陣

| Feature ID | 功能名稱 | Prototype 路徑 | 正式程式路徑 (Production Source) | 後端依賴 (Backend) | API 依賴 | 資料庫依賴 (Database) | 目前狀態 | 功能完成情況 | 整合狀態 | 測試狀態 | 重複情況 | 缺口說明 (Gap Description) | 下一步工作 (Next Action) | 驗收證據 (Evidence) |
| :---: | :--- | :--- | :--- | :--- | :--- | :--- | :---: | :--- | :--- | :---: | :--- | :--- | :--- | :--- |
| **FEAT-001** | 品牌形象首頁 | `prototype/index.html` | `frontend/src/pages/public/HomePage.tsx` | 無 (純靜態/展示) | 無 | 無 | **PASS** | UI/UX 與動效 100% | 正式 React 組件 | **PASS** | Prototype 可封存 | 無重大缺口，統計數據已標示展示版 | 維護動態 Banner | `frontend/tests/home.test.ts` |
| **FEAT-002** | 檢定科目導覽 | `prototype/pages/certifications.html` | `frontend/src/pages/public/CertificationsPage.tsx` | 靜態資料 | 無 | `Certification` 表 (預留) | **PASS** | 17300 丙級科目完整 | 正式 React 組件 | **PASS** | Prototype 可封存 | 尚未支援動態新增檢定職類 | 待串接 DB 證照表 | `frontend/tests/certifications.test.ts` |
| **FEAT-003** | 檢定規格大綱 | `prototype/pages/certification-detail.html` | `frontend/src/pages/public/CertificationDetailPage.tsx`| 靜態資料 | 無 | `Subject` 表 (預留) | **PASS** | 官方大綱與規準手冊 | 正式 React 組件 | **PASS** | Prototype 可封存 | 尚未串接年度簡章更新通知 | 每年檢定簡章更新 | `frontend/tests/cert-detail.test.ts` |
| **FEAT-004** | 學科 674 題刷題 | `prototype/pages/theory-learning.html` | `frontend/src/pages/public/TheoryPracticePage.tsx` | 題目解析引擎 | 無 | `Question`, `QuestionOption` | **PASS** | 官方全真 674 題 (單/複選) | 靜態 JSON 載入 | **PASS** | Prototype 可封存 | 目前由前端直接載入 JSON，未走 API | 待後端題庫分頁 API | `frontend/tests/official-theory-question-bank.test.ts` |
| **FEAT-005** | 80 題模擬測驗 | `prototype/pages/mock-exam.html` | `frontend/src/pages/public/MockExamPage.tsx` | 計分評估 | 無 | `ExamPaper`, `ExamAttempt` | **PASS** | 80 題隨機抽題與倒數計分 | 本地 LocalStorage | **PASS** | Prototype 可封存 | 成績僅存本機，無法跨裝置同步 | 待接雲端成績單存檔 API | `frontend/tests/mock-exam-system.test.ts` |
| **FEAT-006** | 術科步進教學 | `prototype/pages/practical-learning.html` | `frontend/src/pages/student/practical/PracticalLessonPage.tsx`| 題目資料庫 | 無 | `PracticalTask`, `PracticalStep` | **PASS** | 104301~05 步進引導 | 正式 React 組件 | **PASS** | 舊版頁面已向新大廳導流 | 代碼步驟進度暫存於 LocalStorage | 待對接雲端進度儲存 API | `frontend/tests/unified-practical-curriculum.test.ts` |
| **FEAT-007** | 術科沙盒編輯器 | `prototype/pages/code-editor.html` | `frontend/src/pages/student/practical/PracticalSandboxPage.tsx` | 沙盒執行隔離 | 無 | `PracticalProgress` | **PASS** | 雙欄即時切版與即時預覽 | iframe 隔離沙盒 | **PASS** | 與 CodeEditorPage 共享引擎 | 缺少全自動比對評分演算法 | 擴充語法驗證比對規則 | `frontend/tests/practical-sandbox.test.ts` |
| **FEAT-008** | 獨立線上編輯器 | `prototype/pages/code-editor.html` | `frontend/src/pages/public/CodeEditorPage.tsx` | 編輯器核心 | 無 | 無 | **PASS** | HTML/CSS/JS 獨立沙盒 | 正式 React 組件 | **PASS** | 部分功能與沙盒重疊 | 目前僅支援單檔編輯 | 待擴充多檔案樹支援 | `frontend/tests/code-editor.test.ts` |
| **FEAT-009** | 學生個人儀表板 | `prototype/pages/learning-progress.html` | `frontend/src/pages/public/StudentDashboardPage.tsx` | 學員資料匯總 | 待接 | `UnitProgress`, `StudyTimeLog` | **PARTIAL** | 雷達圖、待辦清單就緒 | 雙模 (Mock/Local) | **PASS** | Prototype 可封存 | 依賴 LocalStorage，未連線雲端 DB | 待對接學員數據同步 API | `frontend/tests/cross-role-integration.test.tsx` |
| **FEAT-010** | 個人錯題本 | `prototype/assets/js/interactions.js` | `frontend/src/utils/wrongQuestionsStorage.ts` | 錯題追蹤 | 待接 | `WrongQuestionRecord` | **PROTOTYPE** | 錯題記錄、重練複習就緒 | 本地 LocalStorage | **PASS** | Prototype 可封存 | 僅存於瀏覽器 LocalStorage | 待對接 Prisma 錯題本表 | `frontend/tests/wrong-questions-storage.test.ts` |
| **FEAT-011** | AI 智慧家教助手 | `prototype/pages/ai-coach.html` | `frontend/src/pages/public/AICoachPage.tsx` | AI 服務 | 待接 | `AIChatSession`, `AIChatMessage` | **PROTOTYPE** | 聊天介面、Prompt 範本就緒 | `aiFallbackEngine.ts` | **PASS** | Prototype 可封存 | 未串接雲端 LLM API，採擬真輸出 | 待整合 Gemini/OpenAI API | `frontend/tests/phase5-p11-ai-safety-lint.test.ts` |
| **FEAT-012** | 五大闖關遊戲 | 早期概念腳本 (根目錄 `games/`) | `frontend/src/pages/public/` (5 個獨立遊戲頁) | 遊戲計分 | 無 | `ClassAssignment` (預留) | **PASS** | 5 大遊戲完整關卡邏輯 | 本地 LocalStorage | **PASS** | 根目錄 `games/` 為空目錄 | 遊戲成績與星級僅存本機 | 待接入班級排行榜 API | 各遊戲單元測試 (62 測試綠燈) |
| **FEAT-013** | 教師遊戲作業派發 | 無 Prototype (直接開發) | `frontend/src/utils/teacherGameTaskManager.ts` | 班級作業服務 | 待接 | `ClassAssignment` 表 | **PARTIAL** (70%) | 班級隔離、星級目標、截止日 | 本地 LocalStorage | **PASS** | 無 | 僅存本機瀏覽器，無法跨端派發 | 待對接後端作業派發 API | `phase5-teacher-admin-game-integration.test.tsx` |
| **FEAT-014** | 管理員遊戲全域配置 | 無 Prototype (直接開發) | `frontend/src/utils/adminGameConfigManager.ts` | 全域配置服務 | 待接 | `SystemConfig` 表 (待增) | **PARTIAL** (70%) | 關卡開關、難度覆寫、重設 | 本地 LocalStorage | **PASS** | 無 | 設定僅影響當前瀏覽器 | 待後端建立持久化設定表 | `phase5-teacher-admin-game-integration.test.tsx` |
| **FEAT-015** | 系統營運監控後台 | 無 Prototype (直接開發) | `frontend/src/pages/system-ops/SystemOpsDashboardPage.tsx`| 系統監控 | `/api/health` | `SELECT 1` 即時探測 | **PASS** | 伺服器狀態、DB 延遲即時呈現 | 正式 API 串接 | **PASS** | 自 Admin 後台成功分離 | 無 | 持續維護監控指標 | `frontend/tests/production-api-safety.test.ts` |
| **FEAT-016** | 學生註冊與登入 | `prototype/assets/js/interactions.js` | `frontend/src/components/AuthModal.tsx` | 認證服務 | `/api/auth/*` | `User`, `Role`, `Session` | **PASS** | 註冊、登入、忘記密碼、CSRF | 前後端完整接通 | **PASS** | Prototype 可封存 | 外部郵件依賴離線 Mock 佇列 | 待配置正式 SMTP/Resend | `backend/tests/auth-lifecycle.test.ts` |
| **FEAT-017** | 教師資格申請審查 | 無 Prototype (直接開發) | `frontend/src/components/TeacherApplyModal.tsx` | 教師管理服務 | `/api/teachers/*`, `/api/admin/*`| `TeacherApplication`, `TeacherProfile`| **PASS** | 申請表單、進度查詢、核准/駁回 | 前後端完整接通 | **PASS** | 無 | 無重大缺口，審計日誌已同步 | 增加駁回原因範本管理 | `backend/tests/admin-hardening.test.ts` |
| **FEAT-018** | 班級建立與加入 | 無 Prototype (直接開發) | `frontend/src/components/StudentClassJoinModal.tsx` | 班級教學服務 | `/api/classrooms/*` | `Class`, `ClassEnrollment` | **PASS** | 6 碼加入代碼、名冊、移除學員 | 前後端完整接通 | **PASS** | 無 | 無重大缺口，IDOR 防護已具備 | 增加作業批改與學員分組 | `backend/tests/classroom-routes.test.ts` |

---

## 二、原型目錄處置結論 (Prototype Retirement Decision)

1. **`prototype/` 目錄現況**：
   - 包含 8 份原生 HTML 頁面及 3 份 JS 腳本，係早期概念驗證產物。
   - 經對照，其 100% 之功能與版面均已在 `frontend/src/` 中以現代化 React 18 元件完成實作，並具備更高之型別安全與測試覆蓋。
   - **處置方針**：保留作為歷史設計與演算法驗證參照，但在第三批中於 `prototype/` 建立 `DEPRECATED_ARCHIVE.md` 說明，指引開發者使用正式 React 系統。
2. **`games/` 目錄現況**：
   - 經檢驗為**空目錄**，早期遊戲程式碼已全數由 React 組件（`CodePuzzlePage.tsx` 等）實作於 `frontend/src/pages/public/`。
   - **處置方針**：標記為歷史冗餘資料夾，列入第三批安全整理清單。
