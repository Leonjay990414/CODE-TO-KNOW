# CODE TO KNOW (碼上學) 核心功能缺口盤點與下一批任務規劃報告
**文件識別碼：** `docs/quality/CTK_CORE_01_2026-11-26_GAP_ANALYSIS.md`  
**專案名稱：** 碼上學｜CODE TO KNOW (AI 智慧學習與教育科技平台)  
**計畫代號：** `CTK-CORE-01` (核心平台建構與智慧學習加速計畫)  
**執行日期：** 2026-11-26  
**當前分支：** `develop`  
**最新 HEAD Commit：** `5bb4c2afef77100ab1714cf68e6069d3815db4da`  
**遠端同步狀態：** `develop` 與 `origin/develop` 100% 同步對齊  
**審查標準：** 嚴格以實體程式碼、資料庫模型、API 端點與測試日誌為憑，杜絕標籤浮報。  

---

## 一、TASK 01｜GitHub 同步完整性查核報告

### 1.1 分支與 Commit 狀態查核
- **本機分支：** `develop`
- **本機 HEAD Commit SHA：** `5bb4c2afef77100ab1714cf68e6069d3815db4da`
- **遠端 `origin/develop` SHA：** `5bb4c2afef77100ab1714cf68e6069d3815db4da`
- **對齊判定：** **EXACT_MATCH (100% 同步一致，零領先、零落後)**。

### 1.2 Commit `5bb4c2a` 涵蓋範圍清查
該提交共納入 **67 個檔案**（包含 11,476 行新增、303 行修改），涵蓋：
1. **後端資料模型與種子資料：**
   - [schema.prisma](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/prisma/schema.prisma)：增補 8 大核心模型（`ExamPaper`, `ExamAttempt`, `ExamAnswerSnapshot`, `WrongQuestionRecord`, `PracticalTask`, `PracticalStep`, `PracticalProgress`, `AuditLog`）。
   - [seed-theory-questions.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/prisma/seed-theory-questions.ts)：605 題官方有效學科題庫與 2,420 筆選項入庫腳本。
   - [seed-practical-tasks.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/prisma/seed-practical-tasks.ts)：104301~05 五大官方題組與 71 項步驟種子腳本。
2. **後端核心 API 服務模組：**
   - 測驗模組：`backend/src/modules/exams/` (80 題分層出卷、伺服器唯一算分快照、防作弊脫敏)。
   - 術科模組：`backend/src/modules/practicals/` (vA/vB 雙版本步驟與代碼持久化)。
   - 題庫模組：`backend/src/modules/questions/` (證照與 4 大工作項目分頁過濾)。
   - 學生歷程：`backend/src/modules/students/` (動態指標聚合、防偽造提權)。
   - 錯題本：`backend/src/modules/wrong-questions/` (掌握度狀態機與複習流轉)。
   - 班級管理：`backend/src/modules/classrooms/` (班級成效診斷與學員歷程穿透)。
   - 平台管理：`backend/src/modules/admin/` (全站指標、用戶狀態治理、自鎖/自降權防呆)。
3. **前端頁面與客戶端 API 改造：**
   - [api.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/services/api.ts)：擴充完整 RESTful 模組客戶端與 Demo Mode 離線降級。
   - 七大頁面升級：`AdminDashboardPage`, `CodeEditorPage`, `MockExamPage`, `PracticalLearningPage`, `StudentDashboardPage`, `TeacherDashboardPage`, `TheoryPracticePage`。
4. **自動化測試套件與工具：**
   - 後端測試：16 個測試檔案（包含端對端驗收 `int005-comprehensive-e2e-security.ts`、災難還原對照 `int005-restore-verification-drill.ts`、補充安全稽核 `int005r-supplementary-audit.ts`）。
   - 資料庫工具：[backup_restore_tool.mjs](file:///c:/Users/user/Documents/CODE-TO-KNOW/scripts/database/backup_restore_tool.mjs)。
5. **正式規劃與登記簿文件：**
   - [CTK_CORE_01_CORE_FIRST_TRANSITION_PLAN.md](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/master/CTK_CORE_01_CORE_FIRST_TRANSITION_PLAN.md)
   - [CTK_CORE_01_TASK_REGISTER.md](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/master/CTK_CORE_01_TASK_REGISTER.md)
   - [MASTER_FEATURE_STATUS_REGISTER.md](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/master/MASTER_FEATURE_STATUS_REGISTER.md)

### 1.3 `DAILY_WRAP_UP_2026-11-25.md` 同步狀態說明
- **存放路徑：** `docs/quality/DAILY_WRAP_UP_2026-11-25.md`。
- **同步現況：** **本機隔離保存 (Untracked)**。
- **原因與政策合規性：** 依據專案《機敏隔離防護指引》（C3 本機文檔隔離規範），`docs/quality/` 存放了 102 份本機法醫學稽核報告、各階段敏感歷史紀錄與內部測試細節。為杜絕內部治理文檔洩漏至公開儲存庫，`docs/quality/` 整體目錄採**本機 Untracked 實體隔離**。因此，`DAILY_WRAP_UP_2026-11-25.md` 未進入遠端 Git，此為符合資安防護之預期設定。

### 1.4 本地隔離資產安全狀態
- **`.agents/` 規則體系：** 受 `.gitignore` 嚴格忽略，零洩漏。
- **C3 內部治理文檔：** `docs/governance/`、`docs/quality/`、`docs/master/wave0~3/` 均維持 Untracked，零污染。
- **機敏金鑰與密碼：** `CODE-TO-KNOW_SECRETS` 存放於使用者外層目錄，程式碼內零明文金鑰。
- **資料庫備份與 Dump：** `scratch/backups/*.dump` 受 `.gitignore` 嚴格忽略，零大型二進位檔入庫。

---

## 二、TASK 02｜全系統核心功能代碼級成熟度盤點

依據實際代碼（非僅文檔標籤）對全系統核心業務功能進行逐項清查與五級成熟度判定：

| 功能編號 | 功能名稱與模組 | 前端頁面 / 元件 | 後端 API 端點 | 資料庫實體模型 | 實際代碼檢驗結果 | 成熟度判定 |
|:---:|---|---|---|---|---|:---:|
| **F-01** | 官方學科 605 題刷題與篩選 | `TheoryPracticePage.tsx` | `GET /api/certifications`<br>`GET /api/questions` | `Certification`<br>`Subject`<br>`Question`<br>`QuestionOption` | 真實分頁與篩選查詢，前端支援 Demo Mode 回退 | **PASS** |
| **F-02** | 80 題全真模擬考出卷 | `MockExamPage.tsx` | `POST /api/exams/generate` | `ExamPaper`<br>`Question` | 伺服器端 31:31:9:9 分層抽題，防作弊過濾答案 | **PASS** |
| **F-03** | 模擬考交卷與伺服器核分 | `MockExamPage.tsx` | `POST /api/exams/attempts/:id/submit` | `ExamAttempt`<br>`ExamAnswerSnapshot` | 伺服器算分，單次交易寫入 80 筆作答快照，防重複交卷 | **PASS** |
| **F-04** | 錯題本狀態機流轉 (後端) | `StudentDashboardPage.tsx` | `GET /api/wrong-questions`<br>`POST /api/wrong-questions/:id/practice` | `WrongQuestionRecord`<br>`Question` | 後端支援 UNRESOLVED -> REVIEWING -> MASTERED 狀態機 | **PASS** |
| **F-05** | 五大官方術科步驟檢核 (104301~05) | `PracticalLearningPage.tsx` | `GET /api/practical-tasks`<br>`GET /api/practical-tasks/:id` | `PracticalTask`<br>`PracticalStep` | 104301~05 5 大題組 71 步驟種子寫入，支援 vA/vB 雙版本 | **PASS** |
| **F-06** | 術科沙盒雙向代碼保存 | `CodeEditorPage.tsx` | `POST /api/practical-tasks/:id/progress` | `PracticalProgress`<br>`PracticalStepProgress` | 學員代碼與步驟勾選持久化，多租戶 IDOR 隔離通過 | **PASS** |
| **F-07** | 學生個人歷程儀表板 | `StudentDashboardPage.tsx` | `GET /api/student/dashboard` | `User`, `ExamAttempt`, `WrongQuestionRecord` 等 | 動態聚合均分、錯題、術科雙版本進度，防偽造提權 | **PASS** |
| **F-08** | 教師班級成效診斷與穿透 | `TeacherDashboardPage.tsx` | `GET /api/classrooms/:id/analytics`<br>`GET /api/classrooms/:id/students/:sid/progress` | `Class`<br>`ClassEnrollment` | 班級平均、及格率、術科完成人數，個別學員彈窗穿透 | **PASS** |
| **F-09** | 管理端平台治理與審計日誌 | `AdminDashboardPage.tsx` | `GET /api/admin/overview`<br>`GET /api/admin/users`<br>`PATCH /api/admin/users/:id/status` | `User`, `Role`, `AuditLog` | 全站指標動態統計，帳號停權/授權，自鎖/自降權防呆 | **PASS** |
| **F-10** | 會員認證與 Session 守護 | `AuthModal.tsx` | `POST /api/auth/login`<br>`POST /api/auth/register` | `User`<br>`Session`<br>`Role` | HttpOnly Cookie，雙重 CSRF 守護，221 測試綠燈 | **PASS** |
| **F-11** | 本機資料庫自動備份與還原 | `scripts/database/backup_restore_tool.mjs` | CLI 腳本 (DB-003) | 本機 PostgreSQL 17 | 自訂格式備份、SHA-256、Manifest、災難還原演練通過 | **PASS** |
| **F-12** | 學生學習時長統計 | `LearningProgressPage.tsx` | **無** | `StudyTimeLog` (僅存在 Schema) | 前端顯示硬編碼 "38.5 小時" 靜態示範數據，後端 0 API | **PROTOTYPE** |
| **F-13** | 學習單元章節完成度 | `LearningProgressPage.tsx` | **無** | `UnitProgress` (僅存在 Schema) | 前端顯示硬編碼 92%, 85% 示範數據，後端 0 API | **PROTOTYPE** |
| **F-14** | 學生弱點工作項目診斷 | `LearningProgressPage.tsx` | **無** | `StudentWeaknessAnalysis` (僅存在 Schema) | 前端顯示靜態推薦卡片，未對接歷史測驗錯題動態分析 | **PROTOTYPE** |
| **F-15** | 錯題本前端完整串接 | `LearningProgressPage.tsx`<br>`TheoryPracticePage.tsx` | `GET /api/wrong-questions` 已就緒 | `WrongQuestionRecord` | 前端刷題與歷程頁仍讀寫 `wrongQuestionsStorage` (LocalStorage)，未接通後端 API | **PARTIAL** |
| **F-16** | 教師班級作業指派 | `TeacherDashboardPage.tsx` | **無** | `ClassAssignment` (僅存在 Schema) | 前端作業彈窗使用 `teacherGameTaskManager` (LocalStorage)，後端 0 API | **PARTIAL** |
| **F-17** | 管理端題庫與公告維運 | `AdminDashboardPage.tsx` | **無** | `Question`, `Announcement` | 管理員無法在後台編輯題目、抽卷配置或發布全域公告 | **NOT IMPLEMENTED** |
| **F-18** | AI Coach 智慧學習家教 | `AICoachPage.tsx` | **無** | `AIChatSession`, `AIChatMessage` (僅 Schema) | 前端採用 `aiFallbackEngine.ts` 擬真輸出，標註【展示版/原型模擬】，零網路連線 | **PROTOTYPE** |
| **F-19** | 五大遊戲學習關卡 (BugHunter 等) | `GameCenterPage.tsx` 等 | **無** | **無** | 前端純 JavaScript 互動闖關，進度保存在 LocalStorage | **PARTIAL** |
| **F-20** | 雲端 Supabase 正式整合 | 雲端基礎設施 | 待連接 | 雲端 PostgreSQL | **AUTH-03 政策嚴格隔離鎖定**，禁止未經授權連接 | **BLOCKED** |

---

## 三、TASK 03｜八大關鍵領域前後端整合缺口深入審查

針對專案負責人指定之 8 大功能領域，逐項進行代碼級穿透剖析：

### 1. 學生學習時長統計 (Study Time Tracking)
- **前端頁面：** [LearningProgressPage.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/pages/public/LearningProgressPage.tsx)
- **後端 API：** **無 (0 API)**
- **資料庫模型：** `StudyTimeLog`（在 `schema.prisma` 具備 `userId`, `date`, `durationMinutes`, `activityType` 等欄位）
- **是否使用 LocalStorage：** 否（直接硬編碼）
- **是否使用 Mock 或假資料：** **是**。介面直接渲染硬編碼數值：`value="38.5", unit="小時", trendText="↑ 本週研讀成長 4.2 小時"`。
- **缺少的實際功能：**
  - 缺乏在前端學科刷題（`TheoryPracticePage`）、模擬考測驗（`MockExamPage`）與術科代碼編輯（`CodeEditorPage`）之心跳或計時累加機制。
  - 缺乏 `POST /api/student/study-time` 上報端點與每日原子累加（`upsert`）邏輯。
  - 缺乏 `GET /api/student/study-time/summary` 統計查詢端點。
- **建議優先級：** **P0**（核心學習成效數據真實性必備）。

### 2. 單元學習進度 (Unit Progress Tracking)
- **前端頁面：** [LearningProgressPage.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/pages/public/LearningProgressPage.tsx)
- **後端 API：** **無 (0 API)**
- **資料庫模型：** `UnitProgress`（在 `schema.prisma` 具備 `userId`, `unitId`, `status`, `progress` 等欄位）
- **是否使用 LocalStorage：** 否（直接硬編碼）
- **是否使用 Mock 或假資料：** **是**。工作項目 01~04 掌握度條直接以靜態寬度寫死：`width: '92%'`、`width: '85%'`、`width: '74%'`、`width: '60%'`。
- **缺少的實際功能：**
  - 缺乏依據學科 4 大工作項目（`Subject` 90006~90009）做過題數除以總題數（236、233、71、65）的動態完成度計算。
  - 缺乏章節通過門檻判定與完成紀錄。
- **建議優先級：** **P0**（核心學科學習完整度必備）。

### 3. 弱點診斷 (Student Weakness Diagnosis)
- **前端頁面：** [LearningProgressPage.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/pages/public/LearningProgressPage.tsx)
- **後端 API：** **無 (0 API)**
- **資料庫模型：** `StudentWeaknessAnalysis`（在 `schema.prisma` 具備 `userId`, `subjectId`, `weaknessScore`, `totalAttempts`, `totalWrong` 等欄位）
- **是否使用 LocalStorage：** 否（直接硬編碼）
- **是否使用 Mock 或假資料：** **是**。畫面直接以「艾賓浩斯遺忘曲線 · 智慧弱點追蹤」標籤展示假數據卡片，提示文字為靜態文本。
- **缺少的實際功能：**
  - 缺乏依據學員歷史模擬考 80 題快照（`ExamAnswerSnapshot`）與錯題本（`WrongQuestionRecord`）進行各工作項目錯誤率加權運算之規則引擎。
  - 缺乏弱點工作項目排名與聚焦建議輸出。
- **建議優先級：** **P1**（進階學習診斷分析，依賴基礎作答數據）。

### 4. 個人化學習推薦 (Personalized Recommendations)
- **前端頁面：** [LearningProgressPage.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/pages/public/LearningProgressPage.tsx)
- **後端 API：** **無 (0 API)**
- **資料庫模型：** **無**（可依據 `StudentWeaknessAnalysis` 與 `WrongQuestionRecord` 動態衍生）
- **是否使用 LocalStorage：** 否（直接硬編碼）
- **是否使用 Mock 或假資料：** **是**。顯示靜態推薦：「工作項目 03 核心語法複習」、「題組二版面微調練習」。
- **缺少的實際功能：**
  - 缺乏根據最低分工作項目或未掌握錯題動態推薦「前往專項刷題」或「前往全真模考」的智能推薦鏈路。
- **建議優先級：** **P1**（依附於弱點診斷之進階導流）。

### 5. 錯題掌握狀態 (Wrong Question Mastery Lifecycle)
- **前端頁面：** [LearningProgressPage.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/pages/public/LearningProgressPage.tsx) 與 [TheoryPracticePage.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/pages/public/TheoryPracticePage.tsx)
- **後端 API：** **已實作**（`GET /api/wrong-questions`, `POST /api/wrong-questions/:id/practice`，INT-002 完成）
- **資料庫模型：** `WrongQuestionRecord`（已存在並經遷移）
- **是否使用 LocalStorage：** **是**。
  - `TheoryPracticePage.tsx` 在學員學科刷題答錯時，呼叫 `saveWrongQuestion()` 寫入 LocalStorage。
  - `LearningProgressPage.tsx` 使用 `getWrongQuestionsStats()` 與 `getWrongQuestionsList()` 讀取 LocalStorage。
- **是否使用 Mock 或假資料：** 否，但資料僅存於本機瀏覽器，無法與後端資料庫同步。
- **缺少的實際功能：**
  - 前端缺乏一個**真正串接後端 `/api/wrong-questions` 的專屬錯題複習操作介面**。
  - `TheoryPracticePage.tsx` 答錯時未同步向後端 API 上報。
- **建議優先級：** **P0**（錯題本是產品核心價值，必須全面淘汰 LocalStorage 孤島）。

### 6. 教師班級分析 (Teacher Classroom Analytics)
- **前端頁面：** [TeacherDashboardPage.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/pages/public/TeacherDashboardPage.tsx)
- **後端 API：** **已實作**（`GET /api/classrooms/:id/analytics`, `GET /api/classrooms/:id/students/:sid/progress`，INT-004 完成）
- **資料庫模型：** `Class`, `ClassEnrollment`, `ExamAttempt`, `PracticalProgress`
- **是否使用 LocalStorage：** 部分使用（指派遊戲作業時調用 `teacherGameTaskManager`）
- **是否使用 Mock 或假資料：** 基本數據（平均分、及格率、成員名單、測驗次數）已接通真實 API；但常模診斷文字與遊戲作業指派仍為原型。
- **缺少的實際功能：**
  - 班級作業模型（`ClassAssignment`）後端 CRUD API。
  - 學員繳交作業與教師評語機制。
- **建議優先級：** **P1**（現有班級成效診斷與學員穿透已達 P0 展示水準，作業指派屬 P1 流程）。

### 7. 管理端資料管理 (Admin Data & Content Management)
- **前端頁面：** [AdminDashboardPage.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/pages/public/AdminDashboardPage.tsx)
- **後端 API：** **已實作部分**（`/api/admin/overview`, `/api/admin/users`, `/api/admin/users/:id/status`, `/api/admin/users/:id/role` 等，INT-004 完成）
- **資料庫模型：** `User`, `Role`, `AuditLog`, `Question`, `Announcement`
- **是否使用 LocalStorage：** 否
- **是否使用 Mock 或假資料：** 現有用戶管理與審計日誌 100% 真實資料。
- **缺少的實際功能：**
  - 題庫內容管理系統（CMS）：目前 605 題為 Seed 灌入，管理員無法在介面上編輯題幹、停用題目或修正解析。
  - 系統全域公告維運（`Announcement`）：Schema 已就緒，但缺乏管理員新增公告 API 與發布介面。
- **建議優先級：** **P1**（題庫為官方標準檢定題，頻繁編輯需求低；公告屬錦上添花）。

### 8. AI Coach 的實際功能與原型界線 (AI Coach Prototype Boundary)
- **前端頁面：** [AICoachPage.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/pages/public/AICoachPage.tsx)
- **後端 API：** **無 (0 API)**
- **資料庫模型：** `AIChatSession`, `AIChatMessage`（僅存在於 Schema，後端無操作程式碼）
- **是否使用 LocalStorage：** 否（純前端記憶體運行）
- **是否使用 Mock 或假資料：** **是**。介面由 `aiFallbackEngine.ts` 提供 4 階段鷹架式引導對話（觀念聚焦 -> 思考破題 -> 邊界提點 -> 完整解構），並搭配預設 `COACH_SCENARIOS` 示範情境。
- **原型界線與展示狀態：**
  - 介面已明確標註【展示版 / 原型模擬】，完全符合教育科技成果展示之規範。
  - **核心缺口：** 尚未對接外部雲端 LLM API（如 Google Gemini 或 OpenAI），無多輪對話伺服器存檔。
- **建議優先級：** **P2**（目前原型展示流暢且具備防護，且專案未綁定付費雲端 LLM API Key，盲目投入後端實裝將耗費大量工程資源，違背 CORE-FIRST 原則）。

---

## 四、TASK 04｜下一批任務規劃與排序 (CORE-FIRST 導向)

### 4.1 優先級綜合評估矩陣

| 候選任務主題 | 業務價值 | 架構完整性影響 | 實施難度與風險 | CORE-FIRST 分級 | 建議處置 |
|---|:---:|:---:|:---:|:---:|---|
| **A. 學生學習歷程、時長追蹤、單元進度與錯題本閉環整合** | **極高** | 消除前端最後一個大量 Mock 的核心展示頁面 (`LearningProgressPage`)，打通時長與錯題閉環 | **低至中**（模型已具備，無破壞性 Schema 變更） | **P0 (Critical)** | **【強烈推薦為下一項正式任務】** |
| **B. 教師班級作業指派與繳交系統 (`ClassAssignment`)** | 中 | 完善班級教學互動，但目前教師成效診斷已足供展示 | 中 | **P1 (Enhancement)** | 待 P0 學生主線閉環後實作 |
| **C. 學生弱點診斷規則引擎與推薦算法** | 中 | 提升學習精準度，但依賴學員累積足夠真實做題數據 | 中 | **P1 (Enhancement)** | 建議納入後續數據分析批次 |
| **D. 管理端題庫維護 (CMS) 與全域公告** | 低至中 | 官方考題相對固定，公告非核心展示亮點 | 低 | **P1 (Enhancement)** | 延後處理 |
| **E. AI Coach 後端整合與真實雲端 LLM 對接** | 高 (展示亮點) | 需採購外部 API、配置 Key、設計提示詞工程與流式傳輸 | **高**（費用、安全與逾期風險） | **P2 (Deferred)** | **嚴禁此時冒進**，維持精緻前端展示原型即可 |

---

### 4.2 建議下一項正式任務規格書：`CTK-CORE-01-INT-006`

依據專案編號慣例，正式提出下一批垂直整合候選任務：

#### 1. 任務基本資料
- **任務代號：** `CTK-CORE-01-INT-006`（候選提案）
- **任務名稱：** Student Learning Analytics, Study Time Tracking & Wrong-Question Closed-Loop Integration  
  （學生學習數據中心、研讀時長追蹤、工作項目進度與錯題本閉環垂直整合）
- **優先等級：** **P0 — Critical**
- **所屬策略：** CORE-FIRST 垂直整合（Vertical Slice）
- **治理狀態：** **PROPOSED — AWAITING PROJECT OWNER APPROVAL (僅為候選提案，尚未核准)**

#### 2. 任務目標
1. **全面消滅 `LearningProgressPage.tsx` 之硬編碼示範數據：** 將「累計研讀時數」、「題庫完成率」、「工作項目掌握度條」與「錯題清單」全面接軌真實後端 API。
2. **實作真實研讀時長追蹤 (`StudyTimeLog`)：** 建立前端時長心跳上報與後端每日時長聚合儲存。
3. **實作工作項目學習進度統計 (`UnitProgress`)：** 依據學員於 4 大工作項目之實際刷題數動態計算真實完成率。
4. **打通錯題本完整閉環：**
   - 改造 `TheoryPracticePage.tsx`：刷題答錯即時同步至後端 `/api/wrong-questions`。
   - 改造 `LearningProgressPage.tsx`：直接呈現後端資料庫之錯題清單，並支援點擊彈窗即時進行「掌握度複習測驗」，推動狀態機流轉（UNRESOLVED -> REVIEWING -> MASTERED）。

#### 3. 實際修改範圍
- **後端新增模組與端點：**
  - 在 `backend/src/modules/students/` 擴充：
    - `POST /api/student/study-time`（上報學習分鐘數與活動類別：THEORY, MOCK_EXAM, PRACTICAL）。
    - `GET /api/student/study-time/summary`（取得本週成長、總時長與趨勢）。
    - `GET /api/student/progress-analytics`（聚合學習時長、4 大工作項目完成率、弱點工作項目排序、錯題彙總）。
  - 在 `backend/src/modules/wrong-questions/` 擴充：
    - 支援依 `subjectId` 工作項目篩選錯題。
- **前端頁面與客戶端改造：**
  - [LearningProgressPage.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/pages/public/LearningProgressPage.tsx)：移除 `wrongQuestionsStorage` 依賴與靜態示範數據，串接 `studentApi.getProgressAnalytics()` 與 `wrongQuestionApi.getWrongQuestions()`。
  - [TheoryPracticePage.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/pages/public/TheoryPracticePage.tsx)：答錯題目時呼叫 `wrongQuestionApi` 同步寫入資料庫。
  - [api.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/services/api.ts)：增補學習時長與進度分析之客戶端呼叫方法。
  - 加入輕量學習時計中介元件（記錄學員在當前頁面停留之有效研讀分鐘數）。
- **資料庫需求：**
  - **零破壞性變更：** 既有 `schema.prisma` 已具備 `StudyTimeLog`、`UnitProgress`、`WrongQuestionRecord` 模型，**無需修改 Prisma Schema，無需建立新 Migration**，直接以既有結構開展實作。
- **測試及驗收條件：**
  1. 單元測試：時長每日累加交易測試、單元完成百分比計算測試。
  2. 整合測試：跨學員時長與進度 IDOR 越權阻斷測試（403 Forbidden）。
  3. 端對端驗收：學員刷題答錯 -> 錯題本即時落庫 -> 進入學習歷程頁看到真實錯題 -> 進行複習作答答對 2 次 -> 成功解除掌握。
  4. 靜態建置驗收：前端 Vite 生產建置 0 錯誤。

#### 4. 與其他未完成工作之優先順序比較
- **相較於 AI Coach (P2)：** AI Coach 目前已有精緻的展示原型與免責聲明，對 2026-12-13 比賽展示無阻斷性影響；但 `LearningProgressPage` 上的假數據橫幅（「展示用數據模式」）會嚴重削減教育科技產品之專業信服力。
- **相較於作業指派 (P1)：** 學生端的做題、錯題與時長數據是教師端分析之基石。先完善學生的真實數據來源，教師端後續作業與分析才能水到渠成。

---

## 五、專案進度總覽與基準核對

各專案進度維度嚴格隔離記錄，絕不混淆：

| 進度維度 | 正式紀錄數值 | 狀態定義與範疇說明 |
|---|:---:|---|
| **CTK-CORE-01 INT 批次** | **5／5 PASS** | 原定五大垂直整合衝刺批次全數通過 |
| **INT-005-R** | **PASS** | 獨立資料庫災難備份還原演練驗收通過 |
| **INT-005-R 補充稽核** | **PASS** | 還原權限溯源、原始庫唯讀保護與回歸測試全數通過 |
| **GitHub 同步狀態** | **PASS** | `develop` 與 `origin/develop` 完美對齊於 `5bb4c2a` |
| **CTK-CORE-01 加權完成率** | **尚未正式核算** | 待本盤點報告審查後，依權重模型核算 |
| **原始專案整體基準** | **49.166860% LOCKED** | 既有進度基準凍結鎖定，未經正式審查不得擅改 |
| **原始 P10 階段** | **8.00%** | 既有 P10 階段進度基準 |
| **Master Wave** | **UNKNOWN，待核實** | 待全專案架構重新對齊後確定 |
| **Preview Batch** | **UNKNOWN，待核實** | 待預覽環境重新對齊後確定 |
| **下一批任務候選提案** | **`CTK-CORE-01-INT-006`** | 學習數據中心、時長追蹤與錯題本閉環 (PROPOSED CANDIDATE) |

---

## 六、結論與簽署

本盤點報告以實體程式碼為唯一準據，徹底釐清目前全系統 20 項已完成功能與 8 大潛在整合缺口。  
確立 **CORE-FIRST 核心優先** 指導方針，建議專案負責人優先核准 **`CTK-CORE-01-INT-006`**，全力消滅最後一個前端假數據頁面，完成學生自主學習之全鏈路真實閉環。
