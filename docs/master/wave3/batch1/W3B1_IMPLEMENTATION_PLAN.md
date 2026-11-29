# CODE TO KNOW｜Wave 3 Batch 1｜Phase P08 實作規劃路線圖（Implementation Plan）

**文件編號**：`W3B1-DOC-004`  
**階段定位**：Wave 3 Batch 1｜Phase P08 教室管理與教學支援  
**規劃目標**：依循最小必要改動原則，將 8 項 PARTIAL 缺口化為 4 個循序漸進、可驗證之實作步驟  
**建立日期**：2026-11-20  
**文件狀態**：**FINAL IMPLEMENTATION PLAN (PENDING APPROVAL)**  

---

## 1. 實作架構與分步推進原則

本實作計畫嚴格依據依賴關係，劃分為 **Step A 至 Step D** 四個有序批次。每一批次均明確定義目標 UID、API 規格、檔案範圍、安全要求與驗收條件。

```mermaid
flowchart LR
    StepA["Step A<br>班級成員管理與生命週期<br>(CLS-003, CLS-004, CLS-005)"]
    StepB["Step B<br>作業指派與學生任務整合<br>(TCH-002)"]
    StepC["Step C<br>教師儀表板與學習統計<br>(TCH-001, TCH-003)"]
    StepD["Step D<br>弱點分析與安全審計補強<br>(TCH-004, TCH-005)"]

    StepA --> StepB
    StepB --> StepC
    StepC --> StepD
```

---

## 2. 實作步驟詳細規劃

### Step A｜班級成員管理與生命週期完備（CLS 系列核心）
- **對應 UID**：`P08-CLS-003`、`P08-CLS-004`、`P08-CLS-005`
- **實作目標**：
  1. 擴充名冊查詢 API，支援分頁（`page`, `limit`）與關鍵字搜尋（`search`）。
  2. 升級成員移除邏輯為狀態標記（`status: 'DROPPED'`），實作學生自主退班端點。
  3. 實作班級生命週期狀態切換端點（`ACTIVE` $\leftrightarrow$ `ARCHIVED`），歸檔後禁止新學員入班與指派作業。
- **預計新增/修改 API 規格**：
  - `GET /api/classrooms/:id/members?page=1&limit=20&search=王大明`（分頁名冊擴充）
  - `PATCH /api/classrooms/:id/status`（Planned 端點 1：狀態切換，Body: `{ status: 'ACTIVE' | 'ARCHIVED' }`）
  - `POST /api/classrooms/:id/leave`（Planned 端點 2：學生自主退班）
- **Prisma Schema 評估**：現有 Schema 已有 `Class.status` 與 `ClassEnrollment.status`，**無需任何 Schema 變更**。
- **預計修改檔案**：
  - `backend/src/modules/classrooms/classroom.schema.ts`
  - `backend/src/modules/classrooms/classroom.service.ts`
  - `backend/src/modules/classrooms/classroom.controller.ts`
  - `backend/src/modules/classrooms/classroom.routes.ts`
- **安全與審計**：
  - 狀態切換與踢除學員強制驗證 `verifyClassOwnership`。
  - 記錄 `CLASSROOM_STATUS_UPDATED`、`CLASSROOM_MEMBER_REMOVED`、`CLASSROOM_LEAVED` 審計日誌。

---

### Step B｜作業指派及學生任務整合（TCH 作業核心）
- **對應 UID**：`P08-TCH-002`
- **實作目標**：
  1. 建立 `ClassAssignment` 後端 CRUD 商業邏輯，支援學科模擬試卷（`MOCK_EXAM`）與術科題組（`PRACTICAL_TASK`）雙向指派。
  2. 提供教師作業指派端點與學生端班級作業列表查詢。
  3. 前端教師儀表板與學生彈窗對接真實作業發布與檢視。
- **預計新增/修改 API 規格**：
  - `POST /api/classrooms/:id/assignments`（Planned 端點 3：建立作業，教師專用）
    - Body: `{ title, type, examPaperId?, practicalTaskId?, deadline, passingScore? }`
  - `GET /api/classrooms/:id/assignments`（Planned 端點 4：班級作業列表，教師與已在冊學生可見）
  - `DELETE /api/classrooms/:id/assignments/:assignmentId`（Planned 端點 5：取消/刪除作業，教師專用）
- **Prisma Schema 評估**：現有 Schema 已有 `ClassAssignment` 模型，**無需任何 Schema 變更**。
- **預計修改檔案**：
  - `backend/src/modules/classrooms/classroom.schema.ts`
  - `backend/src/modules/classrooms/classroom.service.ts`
  - `backend/src/modules/classrooms/classroom.controller.ts`
  - `backend/src/modules/classrooms/classroom.routes.ts`
  - `frontend/src/services/api.ts`
  - `frontend/src/pages/public/TeacherDashboardPage.tsx`
- **安全與審計**：
  - 只有該班授課教師可發布與刪除作業。
  - 封存班級（`ARCHIVED`）禁止建立新作業。
  - 記錄 `ASSIGNMENT_CREATED`、`ASSIGNMENT_DELETED` 審計日誌。

---

### Step C｜教師儀表板與學習統計（TCH 統計核心）
- **對應 UID**：`P08-TCH-001`、`P08-TCH-003`
- **實作目標**：
  1. 提供全域與單一班級儀表板指標聚合 API，取代前端客戶端 Mock 數據。
  2. 提供班級學生作答歷程與進度彙整 API，展示學科測驗完成數、術科題組進度與平均得分。
  3. 前端 `TeacherDashboardPage.tsx` 整合真實後端數據並處理零資料狀態（Zero-data state）。
- **預計新增/修改 API 規格**：
  - `GET /api/classrooms/dashboard/stats`（Planned 端點 6：教師全域概況：班級數、在冊人數、作業數）
  - `GET /api/classrooms/:id/progress`（Planned 端點 7：單一班級學生進度總表，支援排序）
- **Prisma Schema 評估**：完全基於 `Class`、`ClassEnrollment`、`ExamAttempt`、`PracticalProgress` 聚合，**無需 Schema 變更**。
- **預計修改檔案**：
  - `backend/src/modules/classrooms/classroom.service.ts`
  - `backend/src/modules/classrooms/classroom.controller.ts`
  - `backend/src/modules/classrooms/classroom.routes.ts`
  - `frontend/src/pages/public/TeacherDashboardPage.tsx`
- **安全與審計**：
  - 教師只能獲取名下班級的統計與進度資料，杜絕跨校跨師水平越權。

---

### Step D｜弱點分析與安全審計補強（TCH 診斷與全域安全）
- **對應 UID**：`P08-TCH-004`、`P08-TCH-005`
- **實作目標**：
  1. 建立班級弱點分析 API，依據班級學生之真實作答快照紀錄（`ExamAttempt -> ExamAnswerSnapshot`）聚合高頻錯題 Top 10 與弱點知識點熱區。
  2. 若無作答紀錄，安全回傳乾淨空資料結構，杜絕前端崩潰。
  3. 全面稽核 P08 所有端點之 IDOR、CSRF、Session 權限邊界與 AuditLog 覆蓋。
- **預計新增/修改 API 規格**：
  - `GET /api/classrooms/:id/weaknesses`（Planned 端點 8：班級高頻錯題與知識點弱點分析）
- **Prisma Schema 評估**：**無需 Schema 變更**。
- **預計修改檔案**：
  - `backend/src/modules/classrooms/classroom.service.ts`
  - `backend/src/modules/classrooms/classroom.controller.ts`
  - `backend/src/modules/classrooms/classroom.routes.ts`
  - `frontend/src/pages/public/TeacherDashboardPage.tsx`
  - `backend/tests/classroom-lifecycle.test.ts` *(新增測試)*
  - `backend/tests/classroom-assignment.test.ts` *(新增測試)*
  - `backend/tests/classroom-analytics.test.ts` *(新增測試)*
  - `backend/tests/classroom-idor.test.ts` *(新增測試)*
- **安全與審計**：
  - 弱點數據嚴格依班級隔離。
  - 完成度判定：10 項 UID 全面達標。

---

## 3. 完成定義（Definition of Done for P08）

1. **功能完整**：10 項官方 UID 具備可執行的真實後端 API、服務與前端介面。
2. **測試全綠**：既有 52 項測試無回歸損壞，新增之生命週期、作業指派、弱點分析測試全數 PASS。
3. **安全無虞**：全端點具備 Session、CSRF、RBAC 與 `verifyClassOwnership` 防護，通過 IDOR 滲透測試。
4. **資料真實**：所有儀表板指標與弱點分析皆以真實資料庫紀錄為來源，禁止假數據。
5. **文檔齊全**：六份規劃與追蹤文件維持精確同步。
