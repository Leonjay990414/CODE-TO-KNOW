# CODE TO KNOW｜Wave 3 Batch 1｜Phase P08 現況系統架構與程式碼盤點報告

**文件編號**：`W3B1-DOC-002`  
**階段定位**：Wave 3 Batch 1｜Phase P08 教室管理與教學支援  
**盤點依據**：Repository 實際程式碼、資料庫 Schema 與測試套件（嚴禁引述未落地的虛構狀態）  
**建立日期**：2026-11-20  
**文件狀態**：**FINAL SYSTEM AUDIT**  

---

## 1. 現有資料庫模型盤點（Prisma Schema 現況）

經查驗 `backend/prisma/schema.prisma`（第 433～490 行），班級管理相關資料表已於早期資料庫遷移（`20261108000000_add_business_models`）中建立，結構如下：

### 1.1 `Class` 模型（班級實體）
```prisma
model Class {
  id              String   @id @default(uuid())
  name            String
  joinCode        String   @unique // 大寫英數 8 碼（Base 31，排除 0, O, 1, I, L）
  description     String?  @db.Text
  certificationId String
  creatorId       String
  status          String   @default("ACTIVE") // ACTIVE, ARCHIVED
  createdAt       DateTime @default(now())
  updatedAt       DateTime @updatedAt

  creator       User              @relation("ClassTeacher", fields: [creatorId], references: [id], onDelete: Restrict)
  certification Certification     @relation(fields: [certificationId], references: [id], onDelete: Restrict)
  enrollments   ClassEnrollment[]
  assignments   ClassAssignment[]

  @@index([creatorId])
  @@index([certificationId])
  @@index([status])
}
```
- **現況分析**：
  - `joinCode` 具備全域 `@unique` 唯一性約束，保障資料庫層級不重複。
  - `status` 預設為 `"ACTIVE"`，型態為 `String`，支援 `"ARCHIVED"`。
  - 外鍵關聯：`creatorId` 綁定 `User(id)`，`certificationId` 綁定 `Certification(id)`。

### 1.2 `ClassEnrollment` 模型（班級選課與成員）
```prisma
model ClassEnrollment {
  id         String   @id @default(uuid())
  classId    String
  studentId  String
  seatNumber String?
  status     String   @default("JOINED") // JOINED, DROPPED
  joinedAt   DateTime @default(now())

  class   Class @relation(fields: [classId], references: [id], onDelete: Cascade)
  student User  @relation(fields: [studentId], references: [id], onDelete: Cascade)

  @@unique([classId, studentId])
  @@index([studentId])
  @@index([classId])
}
```
- **現況分析**：
  - 具備 `@@unique([classId, studentId])` 複合唯一鍵，在資料庫層級杜絕同一學生重複加入同一班級。
  - 具備 `status` 欄位（預設 `"JOINED"`），型態為 `String`，已在 Prisma Schema 註解原生支援 `"JOINED"` 與 `"DROPPED"`。
  - **資料完整性與退班機制**：目前後端實作在 `removeMember` 誤用 `prisma.classEnrollment.deleteMany` 物理刪除。由於 Schema 既有 `status` 欄位早已支援 `"DROPPED"`，實作時只需更新為 `status: 'DROPPED'`，**完全無需進行任何 Schema 變更或 Migration**。

### 1.3 `ClassAssignment` 模型（作業指派）
```prisma
model ClassAssignment {
  id              String   @id @default(uuid())
  classId         String
  title           String
  type            String   // MOCK_EXAM, PRACTICAL_TASK
  examPaperId     String?  // 外鍵指向 ExamPaper.id
  practicalTaskId String?  // 外鍵指向 PracticalTask.id
  deadline        DateTime
  passingScore    Int      @default(60)
  createdAt       DateTime @default(now())
  updatedAt       DateTime @updatedAt

  class         Class          @relation(fields: [classId], references: [id], onDelete: Cascade)
  examPaper     ExamPaper?     @relation(fields: [examPaperId], references: [id], onDelete: Restrict)
  practicalTask PracticalTask? @relation(fields: [practicalTaskId], references: [id], onDelete: Restrict)

  @@index([classId])
  @@index([examPaperId])
  @@index([practicalTaskId])
  @@index([deadline])
}
```
- **現況分析**：
  - 資料模型已完整定義作業指派所需的所有基本欄位（支援學科模擬試卷與術科題組雙向綁定）。
  - **重要發現**：後端目前尚無針對 `ClassAssignment` 的 Express 路由、控制器與服務邏輯（現為模型就緒、API 缺失狀態）。

### 1.4 學科測驗作答快照與術科進度關聯模型（實體核實）
- **學科測驗實體模型**：
  - `ExamAttempt`（`userId`, `examPaperId`, `score`, `status`）
  - `ExamAnswerSnapshot`（`attemptId`, `questionId`, `userAnswer`, `isCorrect`, `timeSpentSeconds`）
  - **重要更正**：Prisma Schema 實際模型名稱為 `ExamAttempt` 與 `ExamAnswerSnapshot`（無 `ExamRecord` 或 `ExamAnswer` 實體）。班級弱點分析與高頻錯題應由 `ClassEnrollment(studentId)` 關聯至學生的 `ExamAttempt -> ExamAnswerSnapshot` 進行聚合。
- **術科實作進度模型**：
  - `PracticalProgress`（`userId`, `taskId`, `status: NOT_STARTED | IN_PROGRESS | COMPLETED`）
  - `PracticalStepProgress`（關聯至特定題組步驟）

---

## 2. 後端現有 API 路由、服務與權限機制

### 2.1 現有 API 路由清單（Existing 6 個端點，`backend/src/modules/classrooms/classroom.routes.ts`）
所有端點皆已掛載身分認證中間件 `router.use(authenticate)`：

| HTTP 方法 | 路由路徑 | 角色限制 (RBAC) | 防造假與校驗中間件 | 控制器處理方法 | 現況執行效果 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/classrooms` | `TEACHER`, `ADMIN` | `rejectForgedOwnerFields(['creatorId'])`<br>`validateBody(createClassroomSchema)` | `createClassroom` | **正式運作**（自動生成 8 碼邀請碼，記錄 AuditLog） |
| `GET` | `/api/classrooms/my-teaching` | `TEACHER`, `ADMIN` | - | `getMyTeachingClassrooms` | **正式運作**（回傳名下班級與成員數聚合統計） |
| `GET` | `/api/classrooms/my-enrolled` | `STUDENT`, `ADMIN` | - | `getMyEnrolledClassrooms` | **正式運作**（回傳學生已加入的班級資訊與教師名稱） |
| `POST` | `/api/classrooms/join` | `STUDENT`, `ADMIN` | `rejectForgedOwnerFields(['studentId'])`<br>`validateBody(joinClassroomSchema)` | `joinClassroom` | **正式運作**（防重複加入、防教師加入自己班級） |
| `GET` | `/api/classrooms/:id/members` | `TEACHER`, `ADMIN` | `validateParams(classroomIdParamSchema)` | `getClassroomMembers` | **正式運作**（具備 `isOwner || isAdmin` IDOR 隔離檢驗） |
| `DELETE`| `/api/classrooms/:id/members/:studentId` | `TEACHER`, `ADMIN` | `validateParams(removeMemberParamSchema)` | `removeMember` | **正式運作**（具備擁有權檢驗，目前採 `deleteMany` 物理刪除） |

### 2.2 規劃擴充 API 路由清單（Planned 8 個端點清單）
為補齊 P08 缺口，後續需在同一模組內擴充以下 8 個端點：
1. `PATCH /api/classrooms/:id/status`（Planned 1：班級生命週期狀態切換）
2. `POST /api/classrooms/:id/leave`（Planned 2：學生自主退出班級）
3. `POST /api/classrooms/:id/assignments`（Planned 3：教師指派學科/術科作業）
4. `GET /api/classrooms/:id/assignments`（Planned 4：班級作業列表，學生與教師雙向權限查閱）
5. `DELETE /api/classrooms/:id/assignments/:assignmentId`（Planned 5：教師刪除/取消已指派作業）
6. `GET /api/classrooms/dashboard/stats`（Planned 6：教師全域儀表板聚合統計）
7. `GET /api/classrooms/:id/progress`（Planned 7：班級學生學習進度與作答歷程總表）
8. `GET /api/classrooms/:id/weaknesses`（Planned 8：班級學科高頻錯題與弱點分析）

*(註：名冊分頁搜尋 `GET /api/classrooms/:id/members?page=1&limit=20&search=...` 為既有端點之參數非破壞性擴充，全新新增端點為 8 個，API 總規模為 6 Existing + 8 Planned New = 14 個端點規範)*

---

## 3. 逐端點安全權限與資料隔離矩陣（Security & Permission Matrix）

針對上述 14 個端點（6 Existing + 8 Planned），建立精確無死角的權限矩陣：

| HTTP 端點 | 所屬 UID | 身分認證 | 授權角色 | 所有權與關係驗證 (Ownership Verification) | CSRF 防護 | 輸入驗證 | 審計日誌 (AuditLog) | 資料讀取/異動範圍限制 (Data Scope) | 對應測試案例 |
| :--- | :--- | :---: | :--- | :--- | :---: | :--- | :--- | :--- | :--- |
| `POST /api/classrooms` *(Existing)* | `P08-CLS-001` | Session | `TEACHER`, `ADMIN` | 強制綁定 `creatorId = req.user.id`，阻斷偽造 | 是 | `validateBody(createClassroomSchema)` | `CLASSROOM_CREATED` | 僅建立名下新班級實體 | `TC-CLS001-01` ~ `17` |
| `GET /api/classrooms/my-teaching` *(Existing)* | `P08-TCH-001` | Session | `TEACHER`, `ADMIN` | 依 `where: { creatorId: req.user.id }` 查詢 | 否 (GET) | 無 | 無 (讀取) | 僅限本人創建之班級列表與成員計數 | `classroom-routes.test.ts` |
| `GET /api/classrooms/my-enrolled` *(Existing)* | `P08-CLS-002` | Session | `STUDENT`, `ADMIN` | 依 `where: { studentId: req.user.id, status: 'JOINED' }` 查詢 | 否 (GET) | 無 | 無 (讀取) | 僅限本人已成功加入之有效班級資訊 | `classroom-routes.test.ts` |
| `POST /api/classrooms/join` *(Existing)* | `P08-CLS-002` | Session | `STUDENT`, `ADMIN` | 校驗邀請碼對應班級 `status === 'ACTIVE'`，且 `creatorId !== req.user.id` | 是 | `validateBody(joinClassroomSchema)` | `CLASSROOM_JOINED` | 僅建立本人之選課紀錄，防重複加入 | `TC-CLS002-01` ~ `07` |
| `GET /api/classrooms/:id/members` *(Existing, Planned 擴充分頁)* | `P08-CLS-003` | Session | `TEACHER`, `ADMIN` | `class.creatorId === req.user.id \|\| isAdmin`（非擁有人 403） | 否 (GET) | `classroomIdParamSchema` + `query(page, limit, search)` | 無 (讀取) | 僅限名下班級學生姓名、座號與狀態，支援分頁與過濾 | `TC-CLS003-01` ~ `04` |
| `DELETE /api/classrooms/:id/members/:studentId` *(Existing, Planned 升級軟刪除)* | `P08-CLS-004` | Session | `TEACHER`, `ADMIN` | `class.creatorId === req.user.id \|\| isAdmin`（非擁有人 403） | 是 | `removeMemberParamSchema` | `CLASSROOM_MEMBER_REMOVED` | 僅將該班指定學員狀態標記為 `DROPPED`，不刪除歷史歷程 | `TC-CLS004-01` |
| `POST /api/classrooms/:id/leave` *(Planned 1)* | `P08-CLS-004` | Session | `STUDENT`, `ADMIN` | 驗證 `req.user.id` 確實存在於該班有效名冊中（未在冊 404/400） | 是 | `classroomIdParamSchema` | `CLASSROOM_LEAVED` | 僅更新本人選課狀態為 `DROPPED`，保留歷史作答資料 | `TC-CLS004-02`, `03` |
| `PATCH /api/classrooms/:id/status` *(Planned 2)* | `P08-CLS-005` | Session | `TEACHER`, `ADMIN` | `class.creatorId === req.user.id \|\| isAdmin`（非擁有人 403） | 是 | `updateStatusSchema` (`ACTIVE` / `ARCHIVED`) | `CLASSROOM_STATUS_UPDATED` | 僅切換該班生命週期狀態；封存後阻斷新成員入班與新作業指派 | `TC-CLS005-01` ~ `03` |
| `POST /api/classrooms/:id/assignments` *(Planned 3)* | `P08-TCH-002` | Session | `TEACHER`, `ADMIN` | `class.creatorId === req.user.id \|\| isAdmin`；若班級封存則 400 | 是 | `createAssignmentSchema` (標題、類型、截止日等) | `ASSIGNMENT_CREATED` | 僅能對名下有效班級發布作業，綁定現有試卷或題組 ID | `TC-TCH002-01` ~ `04` |
| `GET /api/classrooms/:id/assignments` *(Planned 4)* | `P08-TCH-002` | Session | `TEACHER`, `STUDENT`, `ADMIN` | 雙向校驗：教師為擁有者；學生須為有效在冊成員 (`status: 'JOINED'`)；已退班/非成員一律 403 | 否 (GET) | `classroomIdParamSchema` | 無 (讀取) | 回傳該班發布之作業列表（標題、截止日、類型、及格標準）；封存班級仍可調閱歷史作業 | `TC-TCH002-05`, `06` |
| `DELETE /api/classrooms/:id/assignments/:assignmentId` *(Planned 5)* | `P08-TCH-002` | Session | `TEACHER`, `ADMIN` | 驗證 `class.creatorId === req.user.id` 且 `assignment.classId === class.id` | 是 | `assignmentParamSchema` | `ASSIGNMENT_DELETED` | 僅限教師本人刪除名下班級的作業任務 | `TC-TCH002-07`, `08` |
| `GET /api/classrooms/dashboard/stats` *(Planned 6)* | `P08-TCH-001` | Session | `TEACHER`, `ADMIN` | 依 `where: { creatorId: req.user.id }` 全域聚合（非單一 classId，由 Session 隔離） | 否 (GET) | 無 | 無 (讀取) | 回傳該教師名下所有班級的彙整數字：總班級數、在冊學生數、總作業指派數 | `TC-TCH001-01` ~ `04` |
| `GET /api/classrooms/:id/progress` *(Planned 7)* | `P08-TCH-003` | Session | `TEACHER`, `ADMIN` | `class.creatorId === req.user.id \|\| isAdmin`（非擁有人 403） | 否 (GET) | `classroomIdParamSchema` | 無 (讀取) | 聚合該班在冊學生之學科完成數與術科題組進度總表，防跨班洩漏 | `TC-TCH003-01` ~ `04` |
| `GET /api/classrooms/:id/weaknesses` *(Planned 8)* | `P08-TCH-004` | Session | `TEACHER`, `ADMIN` | `class.creatorId === req.user.id \|\| isAdmin`（非擁有人 403） | 否 (GET) | `classroomIdParamSchema` | 無 (讀取) | 依該班學生真實作答快照聚合 Top 10 高頻錯題與弱點分佈，無作答回傳空陣列 | `TC-TCH004-01` ~ `06` |

---

## 4. 學生作業列表端點深度規格與邊界隔離規範（Student Assignment Scope & Boundaries）

針對端點 `GET /api/classrooms/:id/assignments`，建立明確的存取權限與生命週期業務邊界：

### 4.1 雙向身分校驗邏輯（Dual-Identity Authorization Flow）
1. **教師調閱情境**：
   - 請求者角色包含 `TEACHER` 時，後端檢查 `targetClass.creatorId === req.user.id`。
   - 若符合，允許檢視該班作業列表與發布紀錄；若為其他教師，回傳 `403 Forbidden`。
2. **學生調閱情境**：
   - 請求者角色為 `STUDENT` 時，後端查詢 `ClassEnrollment` 資料表：
     ```typescript
     const enrollment = await prisma.classEnrollment.findUnique({
       where: { classId_studentId: { classId, studentId: req.user.id } },
     });
     ```
   - 若 `!enrollment || enrollment.status !== 'JOINED'`，一律拒絕存取，回傳 `403 Forbidden`（提示「您尚未加入該班級或已退班，無權查閱班級作業」）。
   - **防橫向越權**：學生絕對無法調閱未加入之班級作業。
3. **退班學生查閱限制**：
   - 狀態為 `DROPPED` 的學生，不可再透過此端點調閱該班後續作業，以維持選課隔離。
4. **封存班級（`ARCHIVED`）的查閱邊界**：
   - 若班級已被教師封存，原在冊學員（`status === 'JOINED'`）**仍可唯讀查閱歷史作業清單與截止紀錄**，但教師端介面關閉「新增作業」按鈕，且後端 `POST /api/classrooms/:id/assignments` 會主動阻斷對封存班級指派新作業。

### 4.2 班級作業與 P09 / P10 範圍的絕對界限（Architectural Boundary Isolation）
- **P08 職責範圍**：僅負責「班級維度的任務指派記錄」（何時派發、何時截止、及格分數門檻、指派給哪一個班級）。
- **P09 測驗系統邊界**：學科作業僅儲存 `examPaperId` 外鍵關聯。作業列表 API 回傳試卷標題與基本中繼資料，**絕不在 P08 實作試卷組卷演算法、隨機抽題、題目渲染或交卷計分引擎**（該功能嚴格歸屬 Phase P09）。
- **P10 術科系統邊界**：術科作業僅儲存 `practicalTaskId` 外鍵關聯。**絕不在 P08 實作代碼沙盒、即時虛擬畫布或題目標準答案判分邏輯**（該功能嚴格歸屬 Phase P10）。

---

## 5. 資料來源可行性矩陣（Data Source Feasibility Matrix）

針對 P08 儀表板、學生進度與弱點分析規劃之所有輸出欄位，實際對照 Prisma Schema 與資料庫關聯進行可行性核實：

| 統計項目 | 真實資料庫模型 | 關聯路徑與聚合方式 | 可否可靠計算 | 缺口診斷與安全處理原則 |
| :--- | :--- | :--- | :---: | :--- |
| **ACTIVE 班級數** | `Class` | `where: { creatorId: teacherId, status: 'ACTIVE' }` | **是** | 無缺口。直接使用 Prisma `count` 計算。 |
| **ARCHIVED 班級數** | `Class` | `where: { creatorId: teacherId, status: 'ARCHIVED' }` | **是** | 無缺口。直接使用 Prisma `count` 計算。 |
| **總學生數（扣除退班）** | `ClassEnrollment` | `where: { class: { creatorId: teacherId }, status: 'JOINED' }` | **是** | 無缺口。排除 `status === 'DROPPED'` 之退班學生。 |
| **跨班不重複學生數 (Unique Students)** | `ClassEnrollment` | `select: { studentId: true }, distinct: ['studentId']` | **是** | 無缺口。以 `distinct` 排除一人跨選多班重複計數。 |
| **作業總數 (Assignments)** | `ClassAssignment` | `where: { class: { creatorId: teacherId } }` | **是** | 無缺口。計算名下班級現有作業總數。 |
| **學生學科練習題數與均分** | `ExamAttempt` | 由 `ClassEnrollment.studentId` $\rightarrow$ `ExamAttempt.userId`<br>條件：`submittedAt !== null, status === 'SUBMITTED'` | **是** | **邊界界定**：因目前 `ExamAttempt` 尚未包含 `classId` 外鍵（屬於個人歷程），此進度計算代表「該在冊學生在該考科全站之測驗完成題數與均分」。 |
| **學生術科題組完成進度** | `PracticalProgress` | 由 `ClassEnrollment.studentId` $\rightarrow$ `PracticalProgress.userId`<br>`where: { status: 'COMPLETED' }` | **是** | 無缺口。可統計五大題組完成比例（例如 3/5）。 |
| **班級題目答錯率排行 Top 10** | `ExamAttempt`<br>`ExamAnswerSnapshot`<br>`Question` | 1. 取得該班在冊學生清單 (`studentIds`)<br>2. 查詢此群學生的 `ExamAttempt` $\rightarrow$ `ExamAnswerSnapshot`<br>3. 依 `questionId` 聚合計算錯題率：$\frac{\text{Count}(isCorrect == false)}{\text{Count}(totalAnswers)}$ | **是** | **零作答保護**：若該班學生尚無交卷紀錄，後端安全回傳空陣列 `{ topWrongQuestions: [] }`，嚴禁造假。 |
| **特定作業之個別學生繳交狀態** | `ClassAssignment`<br>`ExamAttempt` | 藉由比對 `ExamAttempt.userId == studentId` 且 `ExamAttempt.examPaperId == assignment.examPaperId` 且 `startedAt >= assignment.createdAt` | **部分可行** | **限制註記**：若無特定作答綁定，以作業建立後該卷最新成績為準。若未作答則標記為「未繳交」。不新增非必要 Schema。 |

---

## 6. 班級生命週期與退班狀態操作矩陣（State Transition & Permission Matrix）

統一 `Class.status`（`ACTIVE`, `ARCHIVED`）與 `ClassEnrollment.status`（`JOINED`, `DROPPED`）在各類教學操作下的精確行為規範：

| 系統操作情境 | 班級狀態 ACTIVE | 班級狀態 ARCHIVED | 學生狀態 JOINED | 學生狀態 DROPPED | 歷史資料處理與安全保護原則 |
| :--- | :---: | :---: | :---: | :---: | :--- |
| **新學生憑碼加入班級** | **允許** | **禁止 (400)**<br>提示班級已封存 | 忽略 (已在冊 409) | **允許重新加入**<br>更新狀態為 JOINED | 重新加入時保留過去作答紀錄，更新 `joinedAt` 時間戳記。 |
| **學生自主退出班級** | **允許** | **允許 (唯讀退班)** | 變更為 `DROPPED` | 禁止 (400 已經退班) | **嚴禁物理刪除**！僅更新選課標記，學生過去測驗紀錄完好保存。 |
| **教師踢除在冊學員** | **允許** | **禁止 (400 封存唯讀)** | 變更為 `DROPPED` | 禁止 (404/400) | 產生 `CLASSROOM_MEMBER_REMOVED` 審計日誌，保留學生作答歷程。 |
| **教師指派新作業** | **允許** | **禁止 (400)**<br>封存班級唯讀 | 學生端可見待辦 | 學生端不可見 | 封存班級不允許產生新作業。 |
| **教師刪除/取消作業** | **允許** | **禁止 (400)** | 作業自清單移除 | 無影響 | **歷史保護原則**：學生已完成之測驗紀錄（`ExamAttempt`）**永不刪除**。記錄 `ASSIGNMENT_DELETED` 審計日誌。 |
| **學生查閱班級作業** | **允許** | **允許 (唯讀調閱)** | **允許** | **禁止 (403)**<br>已退班無權查閱 | 封存班級在冊學生仍可查看已結束作業；已退班學生不可存取。 |
| **學生查看歷史作答** | **允許** | **允許** | **允許** | **允許 (個人中心)** | 個人作答紀錄屬於學生資產，退班不影響個人複習錯題。 |
| **教師查看班級進度/弱點** | **允許** | **允許 (唯讀歷史報表)** | 計入全班統計 | **排除**於當前在冊名冊 | 封存班級仍可調閱結業報表；進度總表僅計算在冊（`JOINED`）學員。 |
| **班級生命週期切換** | $\rightarrow$ `ARCHIVED` | $\rightarrow$ `ACTIVE` (重新啟用) | 維持 `JOINED` | **維持 `DROPPED`** | **重要防護**：班級重新啟用時，過去已退班學生**絕不會被自動恢復為在冊**。 |
- **字元集**：`23456789ABCDEFGHJKMNPQRSTUVWXYZ`（31 個字元，嚴格排除 `0, O, 1, I, L` 易混淆字元）。
- **生成實作**：使用 Node.js `crypto.randomBytes` 具備密碼學安全隨機度（CSPRNG）。
- **長度**：預設固定 8 位元大寫英數字。
- **碰撞保護**：`ClassroomService.createClassroom` 在建立時具備最多 5 次碰撞重試迴圈。
- **格式校驗與標準化**：`normalizeJoinCode` 自動清除前後空白並轉為大寫；`validateJoinCodeFormat` 使用正規表達式 `/^[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{8}$/` 校驗。

### 2.3 所有權檢驗與 IDOR 防護機制（`backend/src/utils/ownership.ts`）
- `hasAdminOverrideRole(roles)`：確認請求者是否具備 `ADMIN` 或相容管理員角色。
- `rejectForgedOwnerFields`：阻斷客戶端由 Request Body 偽造 `creatorId` 或 `studentId`，強制以 Session `req.user.id` 為準。
- 在 `getClassroomMembers` 與 `removeMember` 中，皆主動自資料庫讀取 `targetClass.creatorId` 並與 `actorId` 進行比對，非擁有者一律阻斷（403 Forbidden）。

---

## 3. 前端介面與元件現況盤點

### 3.1 教師管理儀表板（`frontend/src/pages/public/TeacherDashboardPage.tsx`）
- **頁面規模**：2,022 行，具備完整高質感的現代教育科技 UI。
- **功能分頁**：
  - `roster`（學生名冊視圖）：展示班級卡片、邀請碼複製按鈕、成員名單、座號編輯與移除學生動作按鈕。
  - `benchmark`（學習分析與成效視圖）：展示全班答題率、弱點分析圖表、錯題排行榜。
  - `curriculum`（考科大綱與教材視圖）：展示 605 題學科分類與五大題組（104301～104305）課綱。
  - `announcements`（班級公告視圖）：提供公告編輯與發布面板。
  - `game-tasks`（任務指派視圖）：支援遊戲化任務派發。
- **真實功能 vs. Mock/前端狀態區分**：
  - **真實 API 串接**：
    - 班級列表透過 `classroomApi.getMyTeaching()` 獲取真實後端資料。
    - 班級成員透過 `classroomApi.getMembers(classId)` 獲取真實名冊。
    - 建立班級透過 `classroomApi.create()` 與後端完成真實資料持久化。
    - 移除成員透過 `classroomApi.removeMember(classId, studentId)` 呼叫後端。
  - **Mock / 前端狀態暫存（尚未對接後端 API）**：
    - 儀表板頂部統計指標（總學生數、平均活躍度）目前為前端對名冊進行計算。
    - 學習弱點分析（`benchmark`）中的錯題分佈目前依賴前端模擬題目聚合資料。
    - 作業指派功能（發布作業 Modal）目前未對接 `ClassAssignment` 後端 API。

### 3.2 學生加入班級互動（`frontend/src/components/StudentClassJoinModal.tsx`）
- **介面設計**：彈窗輸入 8 碼邀請碼，具備字元自動大寫與格式驗證。
- **串接現況**：直接呼叫 `classroomApi.join(joinCode)` 進行後端驗證與入班選課，成功後將資料寫入本地快取並更新狀態。
- **缺失**：目前尚缺「學生自主退出班級」的獨立按鈕與後端 API 串接。

---

## 4. 現有測試套件與案例覆蓋清單

目前後端與前端已針對班級核心邏輯建立嚴謹測試，經實測驗證全數通過：

| 測試檔案路徑 | 測試範疇 | 案例總數 | 核心測試情境摘要 |
| :--- | :--- | :---: | :--- |
| `backend/tests/join-code.test.ts` | 邀請碼演算法與格式校驗 | **17 項** | 31 字元集無歧義字元校驗、高熵無重複隨機性（500 次抽樣無碰撞）、長度限制、大寫轉換。 |
| `backend/tests/classroom-routes.test.ts` | 班級 RESTful API 與 RBAC | **11 項** | 教師建班、學生入班、防重複入班、防教師自入、名冊查閱、成員踢除、非擁有者拒絕存取（403）。 |
| `backend/tests/classroom-permission.test.ts` | 權限邊界與 IDOR 隔離 | **8 項** | 角色不越權、班級擁有權防護（Teacher A 無法異動 Teacher B 班級）、跨班資料隔離。 |
| `frontend/tests/teacher-dashboard-classroom.test.tsx` | 教師儀表板元件與互動 | **9 項** | 班級卡片渲染、邀請碼一鍵複製 Toast、成員列表分頁、零資料 EmptyState 展示。 |
| `frontend/tests/student-class-join.test.ts` | 學生憑碼加入彈窗邏輯 | **7 項** | 8 碼輸入驗證、防呆提示、加入成功回調、快取更新。 |
| **合計已存在之測試案例數** | - | **52 項** | **52 項測試全數 PASS** |
