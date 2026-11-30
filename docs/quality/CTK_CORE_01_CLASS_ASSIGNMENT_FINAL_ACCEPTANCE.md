# CODE TO KNOW｜CTK-CORE-01 班級作業功能最終整合驗收報告
## ClassAssignment End-to-End Final Integration & Defect Closure Report

**任務識別：** `CTK-CORE-01-ASSIGNMENT-FINAL`  
**專案代號：** `CTK-CORE-01`  
**任務名稱：** 班級作業功能最終整合驗證與缺口補齊  
**執行模式：** INTEGRATION VERIFICATION + INDEPENDENT ACCEPTANCE  
**審查日期：** 2026-11-30  
**工作分支：** `develop`  
**驗收結論：** **PASS（全部項目符合標準，無待修復阻礙）**

---

## 一、既有進度基準（Strictly Locked Baselines）

依專案規範嚴格登載既有基準，不得擅自推算或變更：

- **原 20 Phase 基準：** `49.166860% LOCKED`
- **P10 基準：** `8.00% LOCKED`
- **CTK-CORE-01 整體加權進度：** `UNCALCULATED`（不得自行估算）
- **Master Wave：** `UNKNOWN`
- **Preview Deployment Batch：** `UNKNOWN`
- **最終交付期限：** `2026-12-13 23:59:59`
- **正式環境防護守則：** 嚴禁觸碰 `main` 分支；嚴禁部署至 Render Production；嚴禁存取 Supabase Production（AUTH-03 嚴格阻斷）。所有資料庫驗證均於本機 PostgreSQL 17 沙盒環境（`127.0.0.1:5433`）執行。

---

## 二、任務目標與交付範圍

本任務為「CORE COMPLETION SPRINT」關鍵里程碑，針對前次班級作業（ClassAssignment）功能進行深層垂直整合與缺口補齊，包含：
1. **資料庫持久化與完整性限制驗證：** 於本機 PG17 沙盒庫驗證 Schema 欄位、外鍵、五大索引及發現之 XOR 檢查限制（`ClassAssignment_target_xor_check`），完成端到端 CRUD 實機驗證。
2. **學員作業完成流程與成績回寫機制：** 學生端進行全真模擬考（`ExamAttempt`）或術科練習（`PracticalProgress`），系統依關聯試卷或題組自動比對最新提交紀錄，動態回寫作答結果、分數與及格狀態。
3. **教師端學生成績與繳交狀態查核名冊：** 實作 `GET /api/classrooms/:id/assignments/:assignmentId/submissions`，提供授課教師即時查閱班級全員作業繳交名冊（學生資訊、狀態、分數、及格與提交時間）。
4. **前端雙端介面升級與名冊彈窗：** 教師端儀表板新增「繳交人數統計」與「繳交名冊」互動彈窗；學生端儀表板呈現動態完成狀態（完成得分/及格、待完成）與相應跳轉動作。
5. **10 視口 Chrome CDP 真機 RWD 實測：** 於 10 種標準解析度（320px～1920px）實測教師端繳交名冊彈窗與學生端作業視圖，確保水平溢出均為 `0px`。
6. **自動化測試、TypeScript 建置與 Git 同步校驗：** 專屬 19 項測試、後端離線 35 套件 467 項測試、前端 Vite Production Build 及 GitHub `origin/develop` 雙向同步。

---

## 三、TASK 01｜資料庫持久化與限制條件實機查核

### 1. Prisma Schema 與資料表結構
- **資料表名稱：** `ClassAssignment`
- **核心欄位型別與預設值：**
  - `id`: `String` (UUID v4 / `@default(uuid())`)，主鍵
  - `classId`: `String`，關聯至 `Classroom.id`，外鍵約束為 `ON DELETE CASCADE`
  - `title`: `String`，作業名稱
  - `description`: `String?`，作業指引說明（可選）
  - `type`: `AssignmentType` 列舉（`MOCK_EXAM` 或 `PRACTICAL_TASK`）
  - `examPaperId`: `String?`，關聯至 `ExamPaper.id`，外鍵約束為 `ON DELETE RESTRICT`
  - `practicalTaskId`: `String?`，關聯至 `PracticalTask.id`，外鍵約束為 `ON DELETE RESTRICT`
  - `deadline`: `DateTime`，繳交截止日期
  - `passingScore`: `Float` (`@default(60)`)，及格分數門檻
  - `createdAt` / `updatedAt`: `DateTime`，時間戳記
- **資料庫索引查核：**
  - `ClassAssignment_pkey` (PRIMARY KEY, `id`)
  - `ClassAssignment_classId_idx` (INDEX, `classId`)
  - `ClassAssignment_examPaperId_idx` (INDEX, `examPaperId`)
  - `ClassAssignment_practicalTaskId_idx` (INDEX, `practicalTaskId`)
  - `ClassAssignment_deadline_idx` (INDEX, `deadline`)

### 2. 發現資料庫 Check Constraint（關鍵技術發現）
於本機 PG17 實機執行 `pg_constraint` 查詢，確認存在以下限制：
- **約束名稱：** `ClassAssignment_target_xor_check`
- **定義表達式：** `CHECK ((num_nonnulls("examPaperId", "practicalTaskId") = 1))`
- **意涵：** 每一筆作業的指派標的必須**恰好只有一個非空**（即 `examPaperId` 與 `practicalTaskId` 互斥，不能兩者皆為空，亦不能兩者皆非空）。
- **後端安全對策：** 於 `classroom.service.ts` 之 `createAssignment` 實作自動補正與互斥清理防護，當建立 `MOCK_EXAM` 時強制將 `practicalTaskId` 設為 `null`，若未帶試卷 ID 則自動綁定官方 80 題試卷；當建立 `PRACTICAL_TASK` 時強制將 `examPaperId` 設為 `null`，若未帶題組 ID 則自動綁定題組一，徹底杜絕 PostgreSQL 23514 約束衝突。

### 3. PostgreSQL 17 沙盒實機 CRUD 驗證紀錄
執行腳本：`backend/scripts/verify_pg17_assignment.ts`（連線 `127.0.0.1:5433`，庫名 `ctk_core01_db001_scratch`）
- **CREATE 驗證：** 成功寫入 2 筆作業（1 筆 `MOCK_EXAM`，1 筆 `PRACTICAL_TASK`），驗證外鍵完整性。
- **READ 驗證：** 透過班級關聯成功聚合查詢作業明細與關聯班級資訊。
- **UPDATE 驗證：** 成功修改截止時限與及格分數（自 60 分調整為 75 分）。
- **DELETE 驗證：** 刪除作業後，資料庫殘留筆數為 0，外鍵約束均正確解除。

---

## 四、TASK 02 & 03｜學員完成歷程、成績回寫與教師繳交名冊

### 1. 後端架構實作
- **後端端點：** `GET /api/classrooms/:id/assignments/:assignmentId/submissions`
  - 路由保護：`authenticateToken` + `requireRoles(['TEACHER', 'ADMIN'])`
  - 權限校驗：驗證請求者為該班級擁有者（Owner Teacher）或系統管理員，非擁有者拒絕存取（403 FORBIDDEN）。
  - 成績關聯回寫演算法：
    1. 撈取該班級所有狀態為 `JOINED` 之註冊學員。
    2. 若作業為 `MOCK_EXAM`：查詢學員最新 `status === 'SUBMITTED'` 之 `ExamAttempt`，提取分數、交卷時間，以 `score >= assignment.passingScore` 動態判定及格。
    3. 若作業為 `PRACTICAL_TASK`：查詢學員對應題組之 `PracticalProgress`，若 `status === 'COMPLETED'` 則標記為已完成及格。
    4. 回傳格式包含彙總統計：`{ totalStudents, completedCount, submissions: [...] }`。
- **學生端作業列表端點：** `GET /api/student/my-assignments`
  - 學生個人存取本人所屬班級之指派作業。
  - 每筆作業均動態附加 `submission: { isCompleted, score, isPassed, submittedAt }`，讓學生即時知悉繳交狀況。

### 2. 前端介面整合
- **教師端儀表板 (`TeacherDashboardPage.tsx`)：**
  - 作業卡片即時顯示班級繳交進度條：`完成人數：{completedCount} / {totalStudents} 人`。
  - 新增「繳交名冊」按鈕，點擊觸發 `SubmissionsModal` 彈窗。
  - 彈窗以清爽表格條列全員學員之姓名、信箱、繳交狀態（已繳交／未繳交標籤）、得分、及格狀態（及格／未及格／未測驗）與繳交時間。
- **學生端儀表板 (`StudentDashboardPage.tsx`)：**
  - 「我的班級指派作業」卡片依學員真實成績渲染：
    - 已完成學員：顯示綠色徽章 `✓ 已完成：85 分 (及格)`，按鈕變更為「再次測驗／重新演練」。
    - 待完成學員：顯示黃色徽章 `待完成`，按鈕為「前往測驗 →」或「前往實作 →」，一鍵無縫跳轉。

---

## 五、TASK 04｜10 視口 Chrome CDP 真機 RWD 驗證

使用本機 Headless Chrome 158 搭配 Chrome DevTools Protocol（CDP），實機於前端打包發行檔（`frontend/dist`）與本機 Mock API 伺服器進行 10 種標準視口檢測。

### 1. 檢測標準
- 彈窗容器水平溢出量：`modalOverflow = max(0, modal.scrollWidth - modal.clientWidth) === 0px`
- 教師端背景頁水平溢出量：`pageOverflow = max(0, page.scrollWidth - window.innerWidth) <= 2px`
- 學生端頁面水平溢出量：`studentPageOverflow <= 2px`

### 2. 10 視口實測數據彙總表

| 序號 | 視口規格 | 設備代表 | 名冊彈窗溢出 | 教師頁溢出 | 學生頁溢出 | 驗收狀態 | 截圖證據檔名 |
|:---:|:---:|---|:---:|:---:|:---:|:---:|---|
| 1 | **320x640** | Mobile XS (iPhone SE 1st) | **0px** | **0px** | **0px** | **PASS** | `audit_rwd_320px_teacher_submissions_modal.png` |
| 2 | **360x640** | Android Small | **0px** | **0px** | **0px** | **PASS** | `audit_rwd_360px_teacher_submissions_modal.png` |
| 3 | **375x667** | iPhone SE 2nd/3rd Gen | **0px** | **0px** | **0px** | **PASS** | `audit_rwd_375px_teacher_submissions_modal.png` |
| 4 | **390x844** | iPhone 12/13/14 | **0px** | **0px** | **0px** | **PASS** | `audit_rwd_390px_teacher_submissions_modal.png` |
| 5 | **430x932** | iPhone 14/15 Pro Max | **0px** | **0px** | **0px** | **PASS** | `audit_rwd_430px_teacher_submissions_modal.png` |
| 6 | **768x1024** | iPad Portrait | **0px** | **0px** | **0px** | **PASS** | `audit_rwd_768px_teacher_submissions_modal.png` |
| 7 | **1024x768** | iPad Landscape | **0px** | **0px** | **0px** | **PASS** | `audit_rwd_1024px_teacher_submissions_modal.png` |
| 8 | **1280x800** | Laptop WXGA | **0px** | **0px** | **0px** | **PASS** | `audit_rwd_1280px_teacher_submissions_modal.png` |
| 9 | **1440x900** | Desktop HD | **0px** | **0px** | **0px** | **PASS** | `audit_rwd_1440px_teacher_submissions_modal.png` |
| 10 | **1920x1080** | Desktop Full HD | **0px** | **0px** | **0px** | **PASS** | `audit_rwd_1920px_teacher_submissions_modal.png` |

> [!NOTE]
> **RWD 驗證結論：** 10/10 視口全數達成 `0px` 水平溢出，彈窗內建響應式卷軸與彈性佈局，在極端 320px 窄螢幕下名冊標題、表格與狀態標籤均自適應呈現，毫無破版。

---

## 六、TASK 05｜自動化測試、建置與資安審計

### 1. 專屬測試套件 (`classroom-assignments.test.ts`)
包含 19 項端到端功能與權限測試：
- 教師作業建立：支援 `MOCK_EXAM` 自動帶入 80 題官方試卷、支援 `PRACTICAL_TASK` 自動帶入題組一。
- 權限阻斷（403 FORBIDDEN）：學員無法建立、非擁有者教師無法建立、學員無法查閱繳交名冊、非擁有者教師無法查閱繳交名冊、學員無法撤銷作業、非擁有者教師無法撤銷作業。
- 作業清單與統計聚合：驗證 `totalStudents` 與 `completedCount` 統計正確性。
- 學員作業完成歷程：驗證未作答時呈現 `isCompleted: false`、交卷及格後呈現 `isCompleted: true`、得分與及格判定。
- 教師名冊查閱：驗證名冊包含所有學員、正確計算完成人數，並包含交卷細節。
- 作業撤銷與審計：驗證刪除作業後自清冊移除，並記錄結構化審計日誌。
- **測試結果：** 19/19 測試全數通過（PASS）。

### 2. 全域後端離線測試（Vitest Offline Suite）
- 執行指令：`npm --prefix backend run test:offline`
- 涵蓋範圍：35 個測試套件、467 個測試案例。
- 執行時間：4.18s。
- **測試結果：** **35 passed (35), 467 passed (467), 0 failed**。

### 3. 前端 Production Build
- 執行指令：`npm --prefix frontend run build` (`tsc && vite build`)
- 模組轉換：1,680 個模組。
- 建置時間：2.20s。
- **建置結果：** **0 TypeScript 錯誤，生產包產出正常**。

### 4. Git 格式查核與遠端同步校驗
- 執行指令：`git diff --check`
- **查核結果：** 無多餘空格、無衝突標記、無格式違規。
- **Git Commit SHA：** `23e7ef7`
- **遠端分支：** `origin/develop`
- **同步證明：**
  - `git rev-parse HEAD`: `23e7ef783bb88868d933f042cfcb17bac2ff161d`
  - `git rev-parse origin/develop`: `23e7ef783bb88868d933f042cfcb17bac2ff161d`
  - 雙向校驗結果：**100% 同步一致（0 ahead, 0 behind）**。

---

## 七、證據檔案清單

所有證據檔案均已保存於專案目錄及 Artifacts 目錄：

1. **RWD 數據與結果 JSON：**
   - [rwd_assignment_results.json](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/quality/rwd-evidence/class-assignments/rwd_assignment_results.json)
2. **教師端繳交名冊彈窗 RWD 實測截圖 (10 張)：**
   - [audit_rwd_320px_teacher_submissions_modal.png](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/quality/rwd-evidence/class-assignments/audit_rwd_320px_teacher_submissions_modal.png)
   - [audit_rwd_360px_teacher_submissions_modal.png](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/quality/rwd-evidence/class-assignments/audit_rwd_360px_teacher_submissions_modal.png)
   - [audit_rwd_375px_teacher_submissions_modal.png](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/quality/rwd-evidence/class-assignments/audit_rwd_375px_teacher_submissions_modal.png)
   - [audit_rwd_390px_teacher_submissions_modal.png](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/quality/rwd-evidence/class-assignments/audit_rwd_390px_teacher_submissions_modal.png)
   - [audit_rwd_430px_teacher_submissions_modal.png](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/quality/rwd-evidence/class-assignments/audit_rwd_430px_teacher_submissions_modal.png)
   - [audit_rwd_768px_teacher_submissions_modal.png](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/quality/rwd-evidence/class-assignments/audit_rwd_768px_teacher_submissions_modal.png)
   - [audit_rwd_1024px_teacher_submissions_modal.png](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/quality/rwd-evidence/class-assignments/audit_rwd_1024px_teacher_submissions_modal.png)
   - [audit_rwd_1280px_teacher_submissions_modal.png](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/quality/rwd-evidence/class-assignments/audit_rwd_1280px_teacher_submissions_modal.png)
   - [audit_rwd_1440px_teacher_submissions_modal.png](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/quality/rwd-evidence/class-assignments/audit_rwd_1440px_teacher_submissions_modal.png)
   - [audit_rwd_1920px_teacher_submissions_modal.png](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/quality/rwd-evidence/class-assignments/audit_rwd_1920px_teacher_submissions_modal.png)
3. **學生端作業儀表板視圖 RWD 實測截圖 (10 張)：**
   - [audit_rwd_320px_student_assignments_view.png](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/quality/rwd-evidence/class-assignments/audit_rwd_320px_student_assignments_view.png)
   - [audit_rwd_360px_student_assignments_view.png](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/quality/rwd-evidence/class-assignments/audit_rwd_360px_student_assignments_view.png)
   - [audit_rwd_375px_student_assignments_view.png](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/quality/rwd-evidence/class-assignments/audit_rwd_375px_student_assignments_view.png)
   - [audit_rwd_390px_student_assignments_view.png](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/quality/rwd-evidence/class-assignments/audit_rwd_390px_student_assignments_view.png)
   - [audit_rwd_430px_student_assignments_view.png](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/quality/rwd-evidence/class-assignments/audit_rwd_430px_student_assignments_view.png)
   - [audit_rwd_768px_student_assignments_view.png](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/quality/rwd-evidence/class-assignments/audit_rwd_768px_student_assignments_view.png)
   - [audit_rwd_1024px_student_assignments_view.png](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/quality/rwd-evidence/class-assignments/audit_rwd_1024px_student_assignments_view.png)
   - [audit_rwd_1280px_student_assignments_view.png](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/quality/rwd-evidence/class-assignments/audit_rwd_1280px_student_assignments_view.png)
   - [audit_rwd_1440px_student_assignments_view.png](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/quality/rwd-evidence/class-assignments/audit_rwd_1440px_student_assignments_view.png)
   - [audit_rwd_1920px_student_assignments_view.png](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/quality/rwd-evidence/class-assignments/audit_rwd_1920px_student_assignments_view.png)
4. **專屬測試與驗證腳本：**
   - [classroom-assignments.test.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/tests/classroom-assignments.test.ts)
   - [verify_pg17_assignment.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/scripts/verify_pg17_assignment.ts)
   - [rwd_assignment_runner.mjs](file:///c:/Users/user/Documents/CODE-TO-KNOW/scratch/rwd_assignment_runner.mjs)

---

## 八、最終驗收結論

本任務經完整實作、資料庫限制探索、雙端生命週期串接、10 視口 Chrome CDP 0px 溢出量測與 467 項測試檢驗，判定結果為：

**PASS（全項通過）**

班級作業（ClassAssignment）功能已達到生產品質要求，具備真實資料庫持久化、完整的學員交卷回寫與教師批改查核閉環，可供競賽展示與實際教學操作。
