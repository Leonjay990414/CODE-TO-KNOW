# CODE TO KNOW｜Wave 3 Batch 1｜Phase P08 功能缺口與安全依賴分析報告

**文件編號**：`W3B1-DOC-003`  
**階段定位**：Wave 3 Batch 1｜Phase P08 教室管理與教學支援  
**分析維度**：對照官方 10 項 UID，逐項診斷 API、Service、UI、資料模型、安全防護與測試缺口  
**建立日期**：2026-11-20  
**文件狀態**：**FINAL GAP ANALYSIS**  

---

## 1. 官方 10 項 UID 現況狀態矩陣

經查驗實際原始碼與測試覆蓋，本階段 10 項 UID 之判定結果如下：
- **VERIFIED**：2 項（`P08-CLS-001`, `P08-CLS-002`）
- **PARTIAL**：8 項（`P08-CLS-003`, `P08-CLS-004`, `P08-CLS-005`, `P08-TCH-001`, `P08-TCH-002`, `P08-TCH-003`, `P08-TCH-004`, `P08-TCH-005`）
- **MISSING**：0 項
- **BLOCKED**：0 項

```
[Phase P08 整體達成進度]
█░░░░░░░░░░░░░░░░░░░ 20.00% VERIFIED (2/10)
████████████████░░░░ 80.00% PARTIAL  (8/10)
░░░░░░░░░░░░░░░░░░░░  0.00% MISSING  (0/10)
```

---

## 2. 逐項 UID 缺口深度診斷

### 2.1 `P08-CLS-001` 班級建立與 8 位元英數邀請碼演算法【VERIFIED】
- **現況成果**：
  - 後端 `ClassroomService.createClassroom` 與 `generateSecureJoinCode` 已完整落實。
  - 31 字元集（排除 `0, O, 1, I, L`）已於 `joinCode.ts` 定義。
  - 具備 5 次碰撞重試迴圈與 Prisma `@unique` 約束。
  - 通過 `join-code.test.ts`（17 項）與 `classroom-routes.test.ts` 驗證。
- **缺口說明**：無缺口，100% 達成。

### 2.2 `P08-CLS-002` 學生憑碼加入班級與防重複入班機制【VERIFIED】
- **現況成果**：
  - 後端 `ClassroomService.joinClassroom` 已落實憑碼入班。
  - 後端具備 `targetClass.creatorId === studentId` 防教師自我加入（400）。
  - 後端具備 `status: 'JOINED'` 防重複入班（409）。
  - 通過 `student-class-join.test.ts`（7 項）與 `classroom-routes.test.ts` 驗證。
- **缺口說明**：無缺口，100% 達成。

### 2.3 `P08-CLS-003` 班級成員名冊查詢與狀態管理【PARTIAL】
- **現況成果**：
  - 現有 `GET /api/classrooms/:id/members` 端點可回傳全體學員清單。
  - 前端 `TeacherDashboardPage.tsx` 已具備名冊表格展示與座號呈現。
- **具體缺口**：
  1. **分頁與搜尋支援缺失**：後端目前 `prisma.classEnrollment.findMany` 為全量取出，缺少 `page`、`limit`、`search`（學生姓名/Email/座號過濾）等分頁參數。當班級人數擴展至數百人時將引發效能隱患。
  2. **學習概況欄位未關聯**：名冊回傳資料僅包含使用者基礎資料，尚未聚合學生在該班級的已作答題數或作業完成率。

### 2.4 `P08-CLS-004` 班級成員移除與退班安全處理【PARTIAL】
- **現況成果**：
  - 後端已具備 `DELETE /api/classrooms/:id/members/:studentId`，教師可移除學員並寫入 AuditLog。
- **具體缺口**：
  1. **物理刪除破壞資料完整性風險**：目前後端採用 `prisma.classEnrollment.deleteMany` 物理刪除紀錄。這會導致學生過去在該班級提交的作業或作答歷程失去選課關聯。應升級為更新狀態為 `status: 'DROPPED'`（軟刪除/狀態標記，Prisma Schema 現有欄位已完全支援，無須 Migration）。
  2. **缺少學生自主退班端點**：現有路由僅支援教師踢除，尚無 `POST /api/classrooms/:id/leave` 讓學生自主退出班級。

### 2.5 `P08-CLS-005` 班級歸檔、停用與狀態生命週期管理【PARTIAL】
- **現況成果**：
  - Prisma Schema `Class.status` 欄位已具備預設值 `"ACTIVE"`，並支援 `"ARCHIVED"`。
- **具體缺口**：
  1. **缺少狀態切換 API**：後端尚無 `PATCH /api/classrooms/:id/status` 端點提供教師切換班級生命週期（啟用/封存）。
  2. **歸檔後防異動校驗缺失**：缺少「班級封存後，自動失效邀請碼、禁止新學員入班、禁止指派新作業」的防護攔截邏輯；既有學生在冊與歷史資料保持只讀。

### 2.6 `P08-TCH-001` 教師教學管理中心儀表板與班級統計【PARTIAL】
- **現況成果**：
  - 前端 `TeacherDashboardPage.tsx` 已建立高完整度統計卡片與班級總覽介面。
- **具體缺口**：
  1. **缺少專屬聚合 API**：目前頂部統計卡片數據（如全班平均答題率、活躍學生數）為前端客戶端簡易運算或假數據。
  2. **缺少高效資料庫統計查詢**：後端尚需補足 `GET /api/classrooms/dashboard/stats`，透過 Prisma `_count` 與彙整查詢，秒級回傳名下總班級數、在冊總學生數、作業指派數與整體成效。

### 2.7 `P08-TCH-002` 教師指派學科/術科作業與學習任務【PARTIAL】
- **現況成果**：
  - Prisma Schema 已有 `ClassAssignment` 模型，定義了 `type`、`examPaperId`、`practicalTaskId`、`deadline` 等欄位。
  - 前端具備作業指派彈窗介面。
- **具體缺口**：
  1. **完全缺失後端作業 CRUD API**：後端尚未建構 `POST /api/classrooms/:id/assignments`（建立作業）與 `GET /api/classrooms/:id/assignments`（作業列表）的路由、控制器與服務層。
  2. **學生端缺少作業清單視圖**：學生端尚無法透過 API 獲取所屬班級的待辦作業清單與截止倒數提醒。

### 2.8 `P08-TCH-003` 班級學生學習進度與作答歷程檢視【PARTIAL】
- **現況成果**：
  - 答題系統中已存在學生作答紀錄（`ExamAttempt`、`PracticalProgress`）。
- **具體缺口**：
  1. **缺少班級維度的進度聚合端點**：尚未提供 `GET /api/classrooms/:id/progress` 讓授課教師一次性調閱全班學生個別之學科練習題數、術科題組完成度。
  2. **進度排序與篩選缺失**：前端無法依學生進度高低進行預警排序（如篩選出進度低於 30% 之落後學員）。

### 2.9 `P08-TCH-004` 班級學科題目弱點分析與答錯率統計【PARTIAL】
- **現況成果**：
  - 前端具備弱點分析圖表與高頻錯題排行榜 UI 佈局。
- **具體缺口**：
  1. **缺少班級弱點運算 API**：尚未建立 `GET /api/classrooms/:id/weaknesses`。目前圖表數據為前端 Mock。
  2. **真實資料聚合要求**：必須從該班在冊學生之真實 `ExamAttempt -> ExamAnswerSnapshot` 紀錄進行聚合運算，計算班級錯題率 Top 10 與弱點分佈；若全班尚未作答，需安全回傳空狀態，嚴禁造假。

### 2.10 `P08-TCH-005` 教師與學生資料隔離、水平越權防護（IDOR）與 AuditLog【PARTIAL】
- **現況成果**：
  - `ownership.ts` 與現有班級路由已建立基礎 IDOR 防護，非擁有人無法查閱名冊或踢除成員。
- **具體缺口**：
  1. **新增端點需全面覆蓋 IDOR 防護**：未來新增的作業指派、狀態切換、弱點分析 API，必須強制掛載 `verifyClassOwnership`。
  2. **學生端越權防護**：必須確保學生 A 無法透過竄改參數，調閱學生 B 的個別作答明細。
  3. **審計日誌擴展**：作業指派（`ASSIGNMENT_CREATED`）、班級封存（`CLASSROOM_ARCHIVED`）、學生自主退班（`CLASSROOM_LEAVED`）等事件，皆需補齊 AuditLog 呼叫。

---

## 3. 安全與架構依賴分析

```mermaid
flowchart TD
    Req[Client Request] --> Auth[1. Session Cookie 認證<br>authenticate.ts]
    Auth --> CSRF[2. CSRF 防護<br>csrfProtection.ts]
    CSRF --> RBAC[3. 角色授權<br>requireRoles TEACHER/ADMIN]
    RBAC --> IDOR[4. 水平越權阻斷<br>verifyClassOwnership 擁有人檢驗]
    IDOR --> StatusCheck[5. 班級狀態檢驗<br>ACTIVE 狀態機防護]
    StatusCheck --> Service[6. 商業邏輯服務<br>ClassroomService]
    Service --> Audit[7. 審計軌跡記錄<br>logAuditEvent]
    Service --> DB[(8. PostgreSQL / Prisma)]
```

- **安全依賴 1：身分與會話（Session）**：延續 P07 之 `SESSION_COOKIE_NAME`，禁止未登入存取。
- **安全依賴 2：跨站請求偽造（CSRF）**：所有變更狀態請求（POST/PATCH/DELETE）皆須攜帶有效 CSRF Token。
- **安全依賴 3：多租戶資料隔離（IDOR）**：所有班級子資源（成員、作業、弱點數據）必須以 `class.creatorId === req.user.id || req.user.roles.includes('ADMIN')` 作為嚴格存取門檻。
- **安全依賴 4：歷史資料保護**：退班或踢除時優先將選課狀態標記為 `DROPPED`，保護學生學習紀錄不被無故清除。

---

## 4. 最小必要改動原則（Minimal Necessary Changes）

為避免系統震盪與非預期風險，P08 實作規劃嚴格遵守以下原則：
1. **零資料庫 Schema 破壞**：完全使用 Prisma Schema 目前既有之 `Class`、`ClassEnrollment`、`ClassAssignment` 欄位，**不引入新的實體資料表**。
2. **向後相容 API 設計**：既有已運作之 6 個 API 端點維持不變，僅做非破壞性擴充（如名冊支援 query 參數）。
3. **分階段受控落地**：將缺口切割為 4 個受控的實作步驟（Step A 至 Step D），逐步補齊後端 API、前端對接與測試套件。
