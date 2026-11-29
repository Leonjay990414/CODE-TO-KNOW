# CODE TO KNOW｜CTK-CORE-01 核心平台現況盤點與資料庫唯讀探索報告
## CORE-FIRST Transition Planning & Database Read-Only Discovery Report

**文件識別：** `docs/quality/CTK_CORE_01_READ_ONLY_DISCOVERY_REPORT.md`  
**任務代號：** `CTK-CORE-01-DISC-001`  
**任務名稱：** CORE-FIRST Transition Planning & Database Read-Only Discovery  
**專案代號：** `CTK-CORE-01`  
**品牌識別：** 碼上學｜CODE TO KNOW (AI 智慧學習與教育科技平台)  
**執行模式：** 唯讀盤點與規劃文件建立（READ-ONLY DISCOVERY & DOCUMENTATION ONLY：0 Schema Modifications、0 Migration Creation/Execution、0 Database Operations、0 Runtime Code Changes、0 Package Installation、0 Git Publication）  
**當前分支：** `develop`  
**HEAD Commit SHA：** `f617b00eea372fd7b2dd77cf05242016e4c79bba`  
**報告日期：** 2026-11-25  
**最終判定：** **🏆 PASS — READ-ONLY DISCOVERY COMPLETE**

---

## 一、專案及 Git 現況盤點（Project & Git Discovery）

### 1. Git 分支與工作樹狀態
- **當前分支：** `develop`（符合預期，嚴格未切換至 `main`）。
- **HEAD Commit SHA：** `f617b00eea372fd7b2dd77cf05242016e4c79bba`。
- **暫存區狀態（Staged）：** **0 變更（0 staged changes）**。
- **未暫存追蹤變更（Unstaged Tracked Changes - 6 個檔案）：**
  - `backend/src/services/email.service.ts`（Stage A Email 核心服務）
  - `backend/src/services/email.templates.ts`（Stage A Email 模板）
  - `backend/src/services/emailQueueService.ts`（Stage A Email 暫存服務）
  - `backend/tests/email-service.test.ts`（Stage A 測試套件）
  - `backend/tests/email-templates.test.ts`（Stage A 測試套件）
  - `docs/master/MASTER_FEATURE_STATUS_REGISTER.md`（治理狀態登記簿）
- **未追蹤文檔檔案（Untracked Paths）：**
  - `docs/README.md`
  - `docs/governance/`
  - `docs/master/wave0/` 至 `wave3/`
  - `docs/quality/`
- **治理安全審查：** 本任務完全保留既有修改與未追蹤檔案，**絕不執行 git checkout/clean/reset 等破壞性操作**。

### 2. 專案根目錄與架構分層
- **目錄架構：** 採前後端分離單一儲存庫（Monorepo-style Single Repo），根目錄下包含獨立的 `backend/` 與 `frontend/`，以及題組答案資產 `題組一答案/`～`題組五答案/`、官方檢定素材 `173003B13/` 與治理文件 `docs/`。
- **後端環境 (`backend/`)：**
  - 核心架構：Node.js ESM (`"type": "module"`) + Express 4.21.1 + TypeScript 5.6.3。
  - ORM 與資料庫驅動：`prisma` 7.10.1, `@prisma/client` 7.10.1, `@prisma/adapter-pg` 7.10.1, `pg` 8.13.1。
  - 安全中介軟體：`helmet` 8.0.0, `cors` 2.8.5, `cookie-parser` 1.4.7, `express-rate-limit` 7.4.1, `jsonwebtoken` 9.0.2, `bcryptjs` 2.4.3, `zod` 3.23.8。
  - 測試框架：`vitest` 2.1.4, `supertest` 7.0.0, `tsx` 4.19.2。
- **前端環境 (`frontend/`)：**
  - 核心架構：React 18.3.1 + Vite 5.4.10 + TypeScript 5.6.3。
  - 圖標與外觀：`lucide-react` 0.460.0，自研語意化 CSS 設計系統（`tokens.css`, `base.css`, `components.css`）。
  - 架構特性：支援 `VITE_DEMO_MODE=true` 離線展示模式，API 呼叫具備 HttpOnly Cookie 與 CSRF 雙重防禦。

---

## 二、資料庫與 Prisma 盤點（Database & Prisma Discovery）

### 1. Prisma Schema 與現有模型全景
經唯讀讀取 `backend/prisma/schema.prisma`，目前已有完整的 36 個業務模型（Models）與 1 個列舉型別（Enum），架構分層如下：
1. **身分安全核心 (Core Identity & Security - 9 Models)：**
   - `User`, `Role`, `UserRole`, `UserProfile`, `Session`, `TeacherApplication`, `EmailVerificationToken`, `PasswordResetToken`, `AuditLog`。
2. **公告宣傳 (Announcements - 2 Models & 1 Enum)：**
   - `Announcement`, `AnnouncementRead`, `enum AnnouncementStatus`。
3. **證照與題庫 (Certifications & Question Bank - 6 Models)：**
   - `Certification`, `Subject`, `Question`, `QuestionOption`, `QuestionTag`, `QuestionTagRelation`。
4. **學生學習歷程 (Student Learning Progress - 5 Models)：**
   - `CertificationEnrollment`, `UnitProgress`, `WrongQuestionRecord`, `QuestionBookmark`, `StudyTimeLog`。
5. **教師與班級管理 (Teacher & Class Management - 4 Models)：**
   - `TeacherProfile`, `Class`, `ClassEnrollment`, `ClassAssignment`。
6. **術科練習系統 (Practical Exam System - 4 Models)：**
   - `PracticalTask`, `PracticalStep`, `PracticalProgress`, `PracticalStepProgress`。
7. **模擬測驗系統 (Mock Exam System - 3 Models)：**
   - `ExamPaper`, `ExamAttempt`, `ExamAnswerSnapshot`。
8. **AI 學習與弱點分析 (AI Coach & Analytics - 3 Models)：**
   - `AIChatSession`, `AIChatMessage`, `StudentWeaknessAnalysis`。

### 2. Migration 歷史紀錄
在 `backend/prisma/migrations/` 目錄中，存在 2 個具體的 Migration 腳本：
- `20261103000000_init`：建立身分、權限、Session 與審計日誌基礎模型。
- `20261108000000_add_business_models`：建立證照、題庫、測驗、術科、進度、班級與 AI 業務模型。
- **正式資料庫連線狀態：`UNKNOWN`**  
  > [!NOTE]  
  > 依據本次任務之唯讀探索守則，**嚴格禁止主動連線至雲端 Supabase 或本機資料庫進行查詢、寫入或遷移**。故目前無法確認線上環境是否已完成上述 Migration 之部屬，客觀標記為 `UNKNOWN`，不作無根據推測。

### 3. 連線架構與安全機制
- 依據 `backend/src/config/database.ts` 與 `db-validation.ts`：
  - 本機開發：`postgresql://codetoknow:codetoknow_secret@127.0.0.1:5432/code_to_know`。
  - 自動化測試：隔離測試庫 `code_to_know_test`（若無則使用記憶體/Dummy 連線）。
  - 生產環境：強制啟用 SSL/TLS 憑證驗證（`prod-supabase-ca.crt` 或 `SUPABASE_CA_CERT_PATH`），拒絕非 TLS 傳輸與未授權連線。
  - 機密保護：連線字串中之真實憑證嚴格透過環境變數管理，禁止寫入程式庫。

---

## 三、後端 API 真實完成度盤點（Backend API Inventory）

依據實際原始碼檔案 `backend/src/app.ts`、各模組 Controller/Service/Routes 以及 `backend/tests/` 測試套件逐一核對，後端真實完成狀態如下：

| 功能業務領域 | 涵蓋端點與模組 | 實際代碼實作狀況 | 測試覆蓋狀況 | 完成狀態判定 |
|---|---|---|---|:---:|
| **Authentication / Session** | `/api/auth/register`<br>`/api/auth/login`<br>`/api/auth/logout`<br>`/api/auth/me`<br>`/api/auth/csrf-token`<br>`/api/auth/verify-email`<br>`/api/auth/forgot-password`<br>`/api/auth/reset-password`<br>`/api/auth/change-password` | `auth.controller.ts`<br>`auth.service.ts`<br>`auth.schema.ts` 完整就緒 | `auth-lifecycle.test.ts`<br>`user-profile-and-password.test.ts`<br>`csrf-protection.test.ts` 通過 | **REAL IMPLEMENTED** |
| **User / Role / Permission** | `/api/auth/profile`<br>RBAC 中介軟體 (`authorize.ts`, `authenticate.ts`) | 支援 `STUDENT`, `TEACHER`, `ADMIN`，防偽造欄位與所有權校驗 | `rbac-workflow.test.ts`<br>`idor-ownership.test.ts` 通過 | **REAL IMPLEMENTED** |
| **Certification** | 預計 `/api/certifications` | 僅 Prisma Schema 定義，**0 Controller / 0 Service / 0 Route** | 無 | **NOT IMPLEMENTED** |
| **Question Bank / Question** | 預計 `/api/questions` | 僅 Prisma Schema 定義，**0 Controller / 0 Service / 0 Route** | 無 | **NOT IMPLEMENTED** |
| **Exam / Exam Attempt** | 預計 `/api/exams` | 僅 Prisma Schema 定義，**0 Controller / 0 Service / 0 Route** | 無 | **NOT IMPLEMENTED** |
| **Answer / Exam Result** | 預計 `/api/exam-attempts` | 僅 Prisma Schema 定義，**0 Controller / 0 Service / 0 Route** | 無 | **NOT IMPLEMENTED** |
| **Student Learning Progress** | 預計 `/api/progress/units` | 僅 Prisma Schema 定義，**0 Controller / 0 Service / 0 Route** | 無 | **NOT IMPLEMENTED** |
| **Practical Progress** | 預計 `/api/practical-progress` | 僅 Prisma Schema 定義，**0 Controller / 0 Service / 0 Route** | 無 | **NOT IMPLEMENTED** |
| **Wrong Answers** | 預計 `/api/wrong-questions` | 僅 Prisma Schema 定義，**0 Controller / 0 Service / 0 Route** | 無 | **NOT IMPLEMENTED** |
| **Learning Notes / Bookmarks** | 預計 `/api/bookmarks` | 僅 Prisma Schema 定義，**0 Controller / 0 Service / 0 Route** | 無 | **NOT IMPLEMENTED** |
| **Teacher / Class / Enrollment** | `/api/teachers/applications`<br>`/api/teachers/my-application`<br>`/api/classrooms` (CRUD/Join/Members) | `teacher.*.ts`, `classroom.*.ts` 完整就緒，具備 6 碼 high-entropy joinCode | `classroom-routes.test.ts`<br>`classroom-permission.test.ts`<br>`join-code.test.ts` 通過 | **REAL IMPLEMENTED** |
| **Admin Management** | `/api/admin/teacher-applications`<br>`/api/admin/audit-logs` | `admin.controller.ts`<br>`admin.service.ts` 審核與審計日誌檢索完整就緒 | `admin-hardening.test.ts`<br>`audit-redaction.test.ts` 通過 | **REAL IMPLEMENTED** |
| **AI-related APIs** | 預計 `/api/ai/chat` | 僅 Prisma Schema 定義，**0 Controller / 0 Service / 0 Route** | 無 | **NOT IMPLEMENTED** |

---

## 四、前端頁面真實完成度與 Mock 盤點（Frontend Discovery）

經盤查 `frontend/src/pages/`、`frontend/src/services/api.ts` 與 `frontend/src/utils/`：

| 前端頁面 / 元件名稱 | 業務功能定位 | 是否有真實 API 串接 | 是否有 DB 支援 | 是否僅靜態/Mock/LocalStorage | 角色權限保護 | 完成狀態判定 |
|---|---|:---:|:---:|:---:|:---:|:---:|
| **`AuthModal.tsx` / `Navbar.tsx`** | 登入、註冊、登出、狀態維持 | **是** (`/api/auth/*`) | **是** (`User`, `Session`) | 支援 Demo Mode 降級 | 訪客/全角色 | **REAL IMPLEMENTED** |
| **`TeacherApplyModal.tsx`** | 教師資格申請提交與進度查詢 | **是** (`/api/teachers/*`) | **是** (`TeacherApplication`) | 支援 Demo Mode 降級 | 學生可申請 | **REAL IMPLEMENTED** |
| **`AdminDashboardPage.tsx`** | 教師審核、系統審計日誌 | **是** (`/api/admin/*`) | **是** (`TeacherApplication`, `AuditLog`) | 支援 Demo Mode 降級 | `ADMIN` 專屬路由保護 | **REAL IMPLEMENTED** |
| **`TeacherDashboardPage.tsx`** | 班級管理、學員名冊、班級代碼 | **是** (`/api/classrooms/*`) | **是** (`Class`, `ClassEnrollment`) | 遊戲作業指派使用 LocalStorage | `TEACHER` 專屬保護 | **PARTIAL**<br>(班級真實，作業 Mock) |
| **`StudentDashboardPage.tsx`** | 學生學習總覽、已加入班級 | **部分** (加入班級走真實 API) | **部分** (班級為 DB，其餘無) | 學習成效、時長來自 LocalStorage | 學生保護 | **PARTIAL** |
| **`TheoryPracticePage.tsx`** | 17300 學科 611 題逐題練習 | **否** (無後端 API) | **否** (未自 DB 讀取) | 讀取靜態 `officialTheoryQuestionBank.json`，作答記於記憶體 | 公開/學生 | **MOCK / CLIENT-SIDE** |
| **`MockExamPage.tsx`** | 80 題全真模擬考試、倒數計時與交卷結算 | **否** (無後端 API) | **否** (未自 DB 讀取) | 前端分層抽題，`mockExamStorage.ts` (LocalStorage) 保存 | 公開/學生 | **MOCK / CLIENT-SIDE** |
| **`PracticalHomePage.tsx`<br>`PracticalLessonPage.tsx`<br>`PracticalSandboxPage.tsx`** | 五大官方術科教學、步驟引導與 HTML/CSS 雙欄沙盒 | **否** (無後端 API) | **否** (未自 DB 讀取) | 讀取靜態 `practicalTasksData.ts`，進度與代碼存於 `learningStorage.ts` | 公開/學生 | **MOCK / CLIENT-SIDE** |
| **錯題本元件與彈窗** | 題目錯誤自動收錄、三態掌握度管理 | **否** (無後端 API) | **否** (未自 DB 讀取) | 依賴 `wrongQuestionsStorage.ts` (LocalStorage) 運作 | 公開/學生 | **MOCK / CLIENT-SIDE** |
| **遊戲化學習 (五大遊戲)** | BugHunter, CSSDesigner, CodePuzzle, QuizRush 等 | **否** (無後端 API) | **否** (無 DB 表) | 依賴 `gameStorage.ts` 與靜態引擎本機運算 | 公開/學生 | **MOCK / CLIENT-SIDE** |
| **`AIScaffoldingDemo.tsx`** | AI 智慧鷹架引導示範 | **否** (無後端 API) | **否** (無 DB 表) | 前端規則式關鍵字兜底引擎 `aiFallbackEngine.ts` 擬真輸出 | 公開 | **MOCK / CLIENT-SIDE** |

---

## 五、核心資料模型缺口分析（Core Data Model Gap Analysis）

針對 USER_REQUEST 第三節 E 提出之候選模型進行系統性比對分析：

| 候選模型領域 | 既有對應 Prisma 模型 | 是否已存在? | 必要欄位齊備性 | 關聯齊備性 | 索引與唯一性約束 | 資料安全評估 | 是否屬 P0? | 建議處置與處理順序 |
|---|---|:---:|---|---|---|---|:---:|---|
| **User / Role / Session / Permission** | `User`, `Role`, `UserRole`, `UserProfile`, `Session` | **已存在** | 完整 (email, passwordHash, status, expiresAt) | 完整 (Cascade 健全) | `@unique` on email, role name, tokenHash | bcrypt 鹽值雜湊、Token 雜湊存儲，安全合規 | **P0** | **已完成**。維持既有穩定實作。 |
| **Certification** | `Certification`, `Subject` | **已存在** | 完整 (code, name, level, officialVersion, examType) | 完整 (對應 Subject, Class, ExamPaper) | `@unique([code])`, `@unique([certificationId, code])` | 公開唯讀資訊，無安全風險 | **P0** | **待串接**。優先順序第 3 位 (DB-002 -> BE-001)。 |
| **QuestionBank / Question / Options / Tags** | `Question`, `QuestionOption`, `QuestionTag`, `QuestionTagRelation` | **已存在** | 完整 (officialNumber, questionText, correctAnswer, explanation) | 完整 (Subject 1-N Question 1-N Option) | `@unique([questionId, key])`, 複合索引完整 | 答案與解析防注入處理 | **P0** | **待灌庫與開發 API**。優先順序第 3 位 (DB-002 -> BE-001)。 |
| **Exam / Attempt / Answer / Result** | `ExamPaper`, `ExamAttempt`, `ExamAnswerSnapshot` | **已存在** | 完整 (timeLimit, score, isPassed, questionTextSnapshot, optionsSnapshot) | 完整 (ExamPaper 1-N Attempt 1-N Snapshot) | `@unique([attemptId, questionOrder])` | **快照存儲防題庫日後變動影響既有成績，設計極優** | **P0** | **待開發抽卷與核分 API**。優先順序第 4 位 (BE-002 -> BE-003)。 |
| **LearningProgress / PracticalProgress** | `UnitProgress`, `CertificationEnrollment`, `PracticalTask`, `PracticalStep`, `PracticalProgress`, `PracticalStepProgress` | **已存在** | 完整 (status, accuracyRate, savedHtmlCode, savedCssCode, isCompleted) | 完整 (User 1-N Progress, Task 1-N Step 1-N StepProgress) | `@unique([userId, subjectId])`, `@unique([userId, taskId, version])` | 學生個人程式碼與進度隔離 | **P0** | **待開發進度同步 API**。優先順序第 5~6 位 (BE-005, BE-006)。 |
| **WrongAnswer / LearningNote** | `WrongQuestionRecord`, `QuestionBookmark` | **已存在** | 完整 (wrongCount, isResolved, note) | 完整 (關聯 User 與 Question) | `@unique([userId, questionId])` on both | 個人筆記與錯題隱私保護 | **P0** | **待開發狀態機 API**。優先順序第 5 位 (BE-004)。 |
| **Class / Enrollment / TeacherStudent** | `Class`, `ClassEnrollment`, `TeacherProfile`, `ClassAssignment` | **已存在** | 完整 (joinCode, seatNumber, deadline) | 完整 (Teacher 1-N Class 1-N Enrollment) | `@unique([joinCode])`, `@unique([classId, studentId])` | IDOR 所有權嚴格限制防越權存取 | **P0** | **核心已完成**，待擴充成績與術科統計 (BE-007)。 |
| **AIConversation / Usage / Recommendation** | `AIChatSession`, `AIChatMessage`, `StudentWeaknessAnalysis` | **已存在** | 完整 (scaffoldingStage, tokensUsed, masteryLevel) | 完整 (關聯 User 與 Session) | 索引具備 | 涉及外部第三方 LLM Token 成本 | **P2** | **延後實作**。待 P0 核心驗收後再行啟動。 |

> [!TIP]
> **【模型盤點重大發現】**  
> 專案之 `backend/prisma/schema.prisma` 在前期設計極其嚴謹，**所有 P0 候選模型在 Schema 中早已完整定義，且外鍵、唯一約束、快照解耦與複合索引均已就緒！**  
> 因此，**目前核心瓶頸絕非缺少 Prisma Schema 模型，而是「後端 API 尚未實作」與「前端尚未自 LocalStorage 遷移接通後端」！**

---

## 六、五大官方術科題組盤點與保護確認（Official Practical Tasks Verification）

經實體檢查檔案系統，確認以下五大官方題組資產與教學結構完整存在，未受任何破壞：

1. **題組一 (17300-104301)：校園社團介紹網**
   - 官方素材：`173003B13/.../17300-104301`（11 個原始檔案完整）。
   - 標準解答：`題組一答案/`（含 HTML/CSS/圖片）。
   - 前端規格：`practicalTasksData.ts` 具備 1024×768 版型尺寸、扣分地雷與沙盒預載代碼。
2. **題組二 (17300-104302)：運動廣場連結網**
   - 官方素材與標準解答：`題組二答案/` 完整就緒。
3. **題組三 (17300-104303)：國家公園介紹網**
   - 官方素材與標準解答：`題組三答案/` 完整就緒。
4. **題組四 (17300-104304)：網路行銷購物網**
   - 官方素材與標準解答：`題組四答案/` 完整就緒。
5. **題組五 (17300-104305)：書曼的旅遊相簿**
   - 官方素材與標準解答：`題組五答案/` 完整就緒。
- **保護結論：** **官方五大題組 100% 留存，無任何非官方題組混入，結構完好。**

---

## 七、P0 核心建置順序建議（Recommended P0 Implementation Sequence）

依據本盤點報告結果，建議後續工程聚焦於以下 10 個標準垂直切片（Vertical Slices）：

1. **Phase 1: Database Foundation & Seeding (DB-001 ~ DB-003)**
   - 驗證本機 Docker PostgreSQL 17，建立自動化備份與還原腳本。
   - 撰寫 Seed 腳本將 `officialTheoryQuestionBank.json` (611 題) 完整匯入資料庫。
2. **Phase 2: Question Bank Query & Practice API (BE-001, FE-001, FE-002, INT-001)**
   - 建立 `/api/certifications` 與 `/api/questions`。
   - 前端 `TheoryPracticePage.tsx` 對接真實 API，替換靜態 JSON。
3. **Phase 3: Exam Engine, Server Scoring & Snapshots (BE-002, BE-003, FE-003, TEST-001, TEST-002)**
   - 伺服器端 80 題分層隨機抽卷、交卷核分與 `ExamAnswerSnapshot` 寫入。
   - 前端 `MockExamPage.tsx` 串接完整測驗流程。
4. **Phase 4: Wrong Question Notebook State Machine (BE-004, FE-004, INT-002)**
   - 伺服器端錯題本狀態機（答錯收錄、連續 2 次答對標記掌握）。
   - 前端錯題本雲端同步。
5. **Phase 5: Practical Task Cloud Progress (BE-006, FE-005, INT-003)**
   - 術科五大題組步驟檢核與沙盒 HTML/CSS 代碼快照儲存於 `PracticalProgress`。
6. **Phase 6: Teacher Classroom Learning Analytics (BE-007, FE-006)**
   - 教師儀表板查看班級學員模擬考成績與術科完成率。
7. **Phase 7: Security Hardening & DR Drills (SEC-001 ~ SEC-003, TEST-003)**
   - IDOR 越權測驗查詢防護、冷備份還原演練。
8. **Phase 8: Final Acceptance (INT-004)**
   - 核心平台端對端縱向驗收。

---

## 八、風險分析與待確認事項（Risks & Open Questions）

1. **正式雲端資料庫 Migration 狀態待驗證 (AUTH-03)：**
   - 待確認事項：雲端 Supabase 是否已執行 `20261108000000_add_business_models`？
   - 因應守則：本機先在 Docker PG17 測試通過，待專案負責人授權後再由專屬管線執行正式環境 Migration。
2. **現有使用者 LocalStorage 資料之平滑過渡：**
   - 待確認事項：既有測試學生之 LocalStorage 錯題與測驗歷史如何處理？
   - 因應守則：在 `api.ts` 中增設單次「本機資料上傳向導」，不強制覆蓋。
3. **80 題交卷資料庫交易效能：**
   - 待確認事項：大量學員同時交卷是否引發連線集體超時？
   - 因應守則：單一交卷請求採用批次 `createMany` 寫入 AnswerSnapshot，短交易立即 COMMIT。

---

## 九、受保護操作執行數量統計（Zero-Touch Audit）

本次任務嚴格遵循唯讀探索限制：
- **Prisma Schema 修改：** `0 行修改`。
- **Migration 建立或執行：** `0 執行`。
- **資料庫讀寫操作：** `0 連線、0 寫入、0 變更`。
- **Backend / Frontend Runtime 修改：** `0 行修改`。
- **.env 機密檔案修改：** `0 行修改`。
- **套件安裝 (npm install)：** `0 套件`。
- **Git 提交或發布 (Commit/Push/Deploy)：** `0 次`。
- **原有未暫存變更保護：** 6 個追蹤檔案維持未暫存原狀，未受任何覆寫或清除。
- **五大官方題組：** 100% 完整保留。

---

## 十、下一個正式任務建議（Next Official Step Recommendation）

- **建議任務代號：** `CTK-CORE-01-DB-001`
- **任務名稱：** `Database Connection Pool & Local PG17 Initialization Baseline`
- **執行範疇與限制：**
  - **範圍：** 檢驗本機 Docker PostgreSQL 17 連線池設定、驗證既有 2 個 Migration 於本機乾淨資料庫之可重現性、建立健康檢查基準測試。
  - **限制：** 僅限於本機環境，嚴禁連線或異動雲端正式庫；不修改 Runtime 業務代碼；不新增非核心套件。

---

## 十一、最終盤點驗收結論（Final Verdict）

本任務已徹底清查專案程式庫、資料庫 Schema、後端 API 與前端頁面之客觀真實狀態，釐清「模型已完整定義，瓶頸在於 API 實作與前後端接通」之核心事實，完成三份正式規劃與治理文件，並完全守護受保護資產。

最終判定：

# 🏆 **PASS — READ-ONLY DISCOVERY COMPLETE**
