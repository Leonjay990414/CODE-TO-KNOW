# CODE TO KNOW｜Wave 3 Batch 1｜Phase P08 官方 UID 範圍鎖定與追溯矩陣

**文件編號**：`W3B1-DOC-001`  
**階段定位**：Wave 3 Batch 1｜Phase P08 教室管理與教學支援  
**官方權重**：**4.5000%**（10 項 UID，每項權重精確為 **0.4500%**）  
**建立日期**：2026-11-20  
**文件狀態**：**FINAL PLANNING BASELINE**  

---

## 1. 官方階段範圍與權重宣告

依據專案權威基準文件：
1. `docs/master/wave0/CODE_TO_KNOW_AUTHORITATIVE_BASELINE.md`
2. `docs/master/wave2/WAVE2_SCOPE_RECONCILIATION.md`
3. `docs/master/MASTER_20_PHASE_REORGANIZATION_PLAN.md`
4. `docs/PROJECT_20_PHASE_UNIQUE_WORK_ITEMS_20261113.md`

Wave 3 為「教師端與班級管理體系」，其中 **Phase P08「教室管理與教學支援」** 正式隸屬於 **Wave 3 Batch 1**。本階段總權重為 **4.5000%**，由 10 項正式 UID 組成，每項權重皆為 **0.4500%**，加總精確為 4.5000%：

$$\sum_{i=1}^{10} \text{Weight}(\text{UID}_i) = 10 \times 0.4500\% = 4.5000\%$$

**本規劃嚴格遵守以下範疇界線**：
- 官方 UID 名稱、編號與權重**嚴禁重新命名、合併、拆分或刪除**。
- 不得因規劃文件建立而將尚未完全落地的 UID 判定為 `VERIFIED`。
- 本階段實施**最小必要改動原則**，聚焦於班級生命週期、成員管理、作業指派、儀表板聚合統計與水平越權（IDOR）防護，防止範疇蔓延（Scope Creep）。

---

## 2. 官方 10 項 UID 完整清冊與驗收條件

### 2.1 班級管理子系統（Classroom Core · CLS 系列）

| 正式 UID | 原始 UID | 官方工作項目名稱 | 官方權重 | 核心範圍與官方驗收條件 | 當前狀態 |
| :--- | :--- | :--- | :---: | :--- | :---: |
| **P08-CLS-001** | `P08-CLS-001` | 班級建立與 8 位元英數邀請碼演算法 | 0.4500% | 1. 具備教師或管理員身分者可建立班級。<br>2. 自動生成排除易混淆字元（`0, O, 1, I, L`）之 8 碼邀請碼（Base 31，空間容量 $31^8 \approx 8.52 \times 10^{11}$）。<br>3. 資料庫具備唯一性約束（`@unique`），生成時具備衝突重試機制。<br>4. 產生合規之 `CLASSROOM_CREATED` 審計日誌。 | **VERIFIED** |
| **P08-CLS-002** | `P08-CLS-002` | 學生憑碼加入班級與防重複入班機制 | 0.4500% | 1. 具備學生身分者輸入 8 碼邀請碼加入指定班級。<br>2. 嚴格防止重複加入已在冊班級（回傳 409 Conflict）。<br>3. 嚴格防止班級建立者以學生身分加入自己班級（回傳 400 Bad Request）。<br>4. 班級處於非 `ACTIVE`（如 `ARCHIVED`）狀態時禁止加入。<br>5. 產生合規之 `CLASSROOM_JOINED` 審計日誌。 | **VERIFIED** |
| **P08-CLS-003** | `P08-CLS-003` | 班級成員名冊查詢與狀態管理 | 0.4500% | 1. 教師可查詢名下班級學生名冊，支援分頁與關鍵字搜尋。<br>2. 嚴格實施所有權隔離：非班級擁有者教師禁止查閱（403 Forbidden）。<br>3. 回傳成員入班時間、座號與在冊狀態。<br>4. 前端展示分頁名冊、姓名與座號。 | **PARTIAL** |
| **P08-CLS-004** | `P08-CLS-004` | 班級成員移除與退班安全處理 | 0.4500% | 1. 教師可踢除班級成員；學生可自主退出班級。<br>2. 踢除與退班需具備 CSRF 與所有權校驗。<br>3. 退班與移除採用軟刪除狀態標記（`ClassEnrollment.status: 'DROPPED'`），學生的歷史測驗（`ExamAttempt`）與術科實作歷程（`PracticalProgress`）**不可級聯刪除**，確保審計軌跡與作答紀錄完整保留。<br>4. 產生 `CLASSROOM_MEMBER_REMOVED` 或 `CLASSROOM_LEAVED` 審計日誌。 | **PARTIAL** |
| **P08-CLS-005** | `P08-CLS-005` | 班級歸檔、停用與狀態生命週期管理 | 0.4500% | 1. 支援班級狀態切換（`ACTIVE` $\leftrightarrow$ `ARCHIVED`）。<br>2. 歸檔後班級自動失效其邀請碼，禁止新學生加入。<br>3. 歸檔班級轉為唯讀狀態，既有成員可調閱歷史，但禁止發布新作業。<br>4. 既有學生在冊資格與歷程資料完整保留。<br>5. 產生 `CLASSROOM_STATUS_UPDATED` 審計日誌。 | **PARTIAL** |

### 2.2 教師教學子系統（Teaching & Analytics · TCH 系列）

| 正式 UID | 原始 UID | 官方工作項目名稱 | 官方權重 | 核心範圍與官方驗收條件 | 當前狀態 |
| :--- | :--- | :--- | :---: | :--- | :---: |
| **P08-TCH-001** | `P08-TCH-001` | 教師教學管理中心儀表板與班級統計 | 0.4500% | 1. 教師端進入儀表板後即時獲取名下班級統計聚合數據。<br>2. 包含：班級總數、在冊學生總數、作業派發總數、總體活躍率。<br>3. 後端提供專屬聚合 API，禁止僅由前端 Mock 或客戶端自算。<br>4. 頁面需妥善處理空資料狀態（Zero-data state）。 | **PARTIAL** |
| **P08-TCH-002** | `P08-TCH-002` | 教師指派學科/術科作業與學習任務 | 0.4500% | 1. 教師可對班級發布作業（`ClassAssignment`），支援綁定學科模擬卷（`examPaperId`）或術科題組（`practicalTaskId`）。<br>2. 包含標題、截止期限（`deadline`）、及格分數門檻（`passingScore`）。<br>3. 學生端可於班級面板查閱待辦與已逾期作業清單。<br>4. 嚴格校驗教師擁有該班級才可派發作業。 | **PARTIAL** |
| **P08-TCH-003** | `P08-TCH-003` | 班級學生學習進度與作答歷程檢視 | 0.4500% | 1. 教師可調閱全班學生在指派任務中的完成狀態與得分。<br>2. 呈現個別學生學科練習題數、術科題組完成進度。<br>3. 數據嚴格依班級與教師隔離，防範水平越權查閱其他班級學生隱私。<br>4. 支援按完成度與分數排序過濾。 | **PARTIAL** |
| **P08-TCH-004** | `P08-TCH-004` | 班級學科題目弱點分析與答錯率統計 | 0.4500% | 1. 提供班級維度之題目答錯率彙整 API。<br>2. 產出班級高頻錯題 Top 10 與弱點知識點分佈。<br>3. 統計數據基於真實作答紀錄（`ExamAttempt` / `ExamAnswerSnapshot`），無作答時呈現清晰無資料提示，嚴禁假造數據。<br>4. 支援輔助教師診斷教學成效。 | **PARTIAL** |
| **P08-TCH-005** | `P08-TCH-005` | 教師與學生資料隔離、水平越權防護（IDOR）與 AuditLog | 0.4500% | 1. 全端點實施嚴格身分認證（Session Cookie）與 CSRF 防護。<br>2. 全面落實 `verifyClassOwnership`：教師 A 絕不可讀取或異動教師 B 班級。<br>3. 學生端僅可存取自身所屬班級任務，嚴防跨學生隱私資料洩漏。<br>4. 核心異動全面記錄 AuditLog（操作者、IP、User-Agent、資源識別碼）。 | **PARTIAL** |

---

## 3. 全局追溯矩陣（Traceability Matrix）

本矩陣串聯「官方 UID」、「資料庫實體」、「後端程式層」、「後端 API 端點」、「前端介面」與「測試套件」：

| 官方 UID | 資料庫實體 (Prisma) | 後端服務與控制器 | 後端 API 端點 (Existing / Planned) | 前端對應組件與頁面 | 現有/規劃測試套件 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **P08-CLS-001** | `Class` | `ClassroomService.createClassroom` | `POST /api/classrooms` *(Existing)* | `TeacherDashboardPage.tsx` | `join-code.test.ts` (17)<br>`classroom-routes.test.ts` (11) |
| **P08-CLS-002** | `Class`<br>`ClassEnrollment` | `ClassroomService.joinClassroom` | `POST /api/classrooms/join` *(Existing)* | `StudentClassJoinModal.tsx` | `student-class-join.test.ts` (7)<br>`classroom-routes.test.ts` (11) |
| **P08-CLS-003** | `ClassEnrollment`<br>`User` | `ClassroomService.getClassroomMembers` | `GET /api/classrooms/:id/members` *(Existing, Planned 擴充分頁搜尋)* | `TeacherDashboardPage.tsx` | `classroom-routes.test.ts`<br>`classroom-lifecycle.test.ts` *(Planned)* |
| **P08-CLS-004** | `ClassEnrollment` | `ClassroomService.removeMember`<br>`ClassroomService.leaveClassroom` | `DELETE /api/classrooms/:id/members/:studentId` *(Existing, Planned 升級軟刪除)*<br>`POST /api/classrooms/:id/leave` *(Planned 1)* | `TeacherDashboardPage.tsx`<br>`StudentClassJoinModal.tsx` | `classroom-routes.test.ts`<br>`classroom-lifecycle.test.ts` *(Planned)* |
| **P08-CLS-005** | `Class` | `ClassroomService.updateClassStatus` | `PATCH /api/classrooms/:id/status` *(Planned 2)* | `TeacherDashboardPage.tsx` | `classroom-lifecycle.test.ts` *(Planned)* |
| **P08-TCH-001** | `Class`<br>`ClassEnrollment`<br>`ClassAssignment` | `ClassroomService.getTeacherDashboardStats` | `GET /api/classrooms/dashboard/stats` *(Planned 3)* | `TeacherDashboardPage.tsx` | `classroom-analytics.test.ts` *(Planned)* |
| **P08-TCH-002** | `ClassAssignment`<br>`ExamPaper`<br>`PracticalTask` | `ClassroomService.createAssignment`<br>`ClassroomService.getAssignments`<br>`ClassroomService.deleteAssignment` | `POST /api/classrooms/:id/assignments` *(Planned 4)*<br>`GET /api/classrooms/:id/assignments` *(Planned 5)*<br>`DELETE /api/classrooms/:id/assignments/:assignmentId` *(Planned 6)* | `TeacherDashboardPage.tsx`<br>`StudentAssignmentList.tsx` *(Planned)* | `classroom-assignment.test.ts` *(Planned)* |
| **P08-TCH-003** | `ExamAttempt`<br>`PracticalProgress` | `ClassroomService.getClassStudentProgress` | `GET /api/classrooms/:id/progress` *(Planned 7)* | `TeacherDashboardPage.tsx` | `classroom-analytics.test.ts` *(Planned)* |
| **P08-TCH-004** | `ExamAttempt`<br>`ExamAnswerSnapshot`<br>`Question` | `ClassroomService.getClassWeaknesses` | `GET /api/classrooms/:id/weaknesses` *(Planned 8)* | `TeacherDashboardPage.tsx` | `classroom-analytics.test.ts` *(Planned)* |
| **P08-TCH-005** | `AuditLog`<br>All Models | `verifyClassOwnership`<br>`logAuditEvent` | 全班級端點掛載權限保護與審計記錄 | 全前端班級操作 | `classroom-permission.test.ts` (8)<br>`classroom-idor.test.ts` *(Planned)*<br>`classroom-lifecycle.test.ts` *(Planned)* |

---

## 4. 範疇邊界與防範範疇蔓延（Scope Boundary & Anti-Scope Creep）

為防止非 P08 範疇之功能過度滲透，嚴格界定以下**排除項目**：

```mermaid
graph TD
    subgraph P08_In_Scope["P08 正式範疇 (Wave 3 Batch 1 · 4.5000%)"]
        CLS1["8碼邀請碼生成與防混淆 (CLS-001)"]
        CLS2["學生憑碼加入與防重 (CLS-002)"]
        CLS3["班級名冊與分頁搜尋 (CLS-003)"]
        CLS4["踢除與退班安全保護 (CLS-004)"]
        CLS5["班級歸檔與生命週期 (CLS-005)"]
        TCH1["教師儀表板聚合統計 (TCH-001)"]
        TCH2["作業指派基本架構 (TCH-002)"]
        TCH3["學生進度歷程查閱 (TCH-003)"]
        TCH4["班級錯題弱點分析 (TCH-004)"]
        TCH5["IDOR 水平越權與 AuditLog (TCH-005)"]
    end

    subgraph Out_Of_Scope["嚴格排除項目 (Out of Scope)"]
        P09["線上組卷測驗引擎與自動批改 (屬於 P09 8.5000%)"]
        P10["術科即時虛擬畫布驗證與代碼沙盒 (屬於 P10 3.5000%)"]
        P14["遊戲化積分排位賽全域廣播 (屬於 P14)"]
        P07["多因素認證 2FA / Session 輪替 (屬於 P07/P05)"]
    end

    CLS1 -.->|禁止跨入| P09
    TCH2 -.->|僅綁定 ID，不實作題庫編輯器| P09
    TCH2 -.->|僅指派題組，不實作沙盒判題| P10
```

1. **禁止越界實作題庫編輯或線上測驗引擎**：
   - `P08-TCH-002` 作業指派僅儲存關聯之 `examPaperId` 或 `practicalTaskId`，**不得在本階段建立題庫抽題演算法或自動批改邏輯**（該功能嚴格屬於 Phase P09）。
2. **禁止越界實作術科程式碼判題沙盒**：
   - 術科作業僅綁定官方五大題組（104301～104305）之 `taskCode`，不在此階段修改術科執行環境（屬於 Phase P10）。
3. **禁止修改身分驗證核心架構**：
   - 繼續延用 P07 已核准並完成驗收之 Session Cookie 與 RBAC 機制，禁止在 P08 自行重構 Auth 模組。
