# CODE TO KNOW｜第 0 波・第二批：全站五層架構稽核與安全防護矩陣
# (W0B2_FIVE_LAYER_ARCHITECTURE_AUDIT.md)

**文件識別碼**：W0B2-DOC-005-FIVE-LAYER-AUDIT  
**發布日期**：2026-11-19  
**專案名稱**：碼上學｜CODE TO KNOW (AI 智慧學習與教育科技平台)  
**工作階段**：第 0 波・第二批 (Wave 0 — Batch 2)  
**稽核範圍**：L1 訪客層、L2 學生層、L3 教師層、L4 平台管理層、L5 系統營運層  
**最高準則**：L4 與 L5 必須嚴格保持不同功能與安全責任；嚴禁僅用前端隱藏而無後端 RBAC 防護的管理功能。

---

## 一、五層架構全景配置與路由映射矩陣

| 架構層次 | 層次正式名稱 | 頁面數量 | 涵蓋頁面與路由 Key | 目標使用者角色 | 前端防護機制 (Frontend Guard) | 後端防護機制 (Backend Guard) | 對應後端 API 範圍 | 資料庫存取邊界 (DB Scope) |
| :---: | :--- | :---: | :--- | :--- | :--- | :--- | :--- | :--- |
| **L1** | 訪客與公開網站 (Marketing/Public) | 6 | `HomePage` (`home`)<br>`LegalNoticePage` (`legal`)<br>`CertificationsPage` (`certifications`)<br>`CertificationDetailPage` (`certification-detail`)<br>`WebDesignCDemoPage` (`web-design-c-demo`)<br>`AICoachPage` (`ai-coach`) | 訪客 / 所有人 | 公開路由，支援麵包屑導覽 | 限流器 (`generalRateLimiter`) | `GET /api/auth/csrf-token`<br>`POST /api/auth/login, register` | `User`, `Role` (唯讀驗證/註冊寫入) |
| **L2** | 學生智慧學習平台 (Student Platform) | 17 | `StudentDashboardPage`<br>`TheoryPracticePage`<br>`MockExamPage`<br>`PracticalLearningPage`<br>`CodeEditorPage`<br>`LearningProgressPage`<br>`GameCenterPage` + 5 Games<br>`QuestionBankImportSystemPage`<br>`StudentPracticalHubPage` + 4 術科子頁 | 學生 (STUDENT) | `NavigationContext` 角色過濾；`ProtectedRoute` | JWT Session Cookie 查核<br>CSRF Header 雙向校驗 | `GET /api/classrooms/my-enrolled`<br>`POST /api/classrooms/join`<br>`POST /api/teachers/applications` | `ClassEnrollment`, `WrongQuestionRecord`, `ExamAttempt` |
| **L3** | 教師教學支援後台 (Teacher Platform) | 1 | `TeacherDashboardPage` (`teacher-dashboard`) | 教師 (TEACHER) / 管理員 (ADMIN) | `ProtectedRoute` 強制要求 `TEACHER` 角色 | `requireRole(['TEACHER', 'ADMIN'])`<br>IDOR `assertTeacherOwnsClassroom` | `POST /api/classrooms`<br>`GET /api/classrooms/my-teaching`<br>`GET /api/classrooms/:id/members`<br>`DELETE /api/classrooms/:id/members/:studentId` | `Class`, `ClassEnrollment`, `TeacherProfile`, `ClassAssignment` |
| **L4** | 平台管理員後台 (Platform Admin) | 1 | `AdminDashboardPage` (`admin-dashboard`) | 管理員 (ADMIN) | `ProtectedRoute` 強制要求 `ADMIN` 角色 | `requireRole(['ADMIN'])`<br>強制寫入 `AuditLog` 追蹤 | `GET /api/admin/teacher-applications`<br>`POST /api/admin/teacher-applications/:id/approve`<br>`POST /api/admin/teacher-applications/:id/reject`<br>`GET /api/admin/audit-logs` | `TeacherApplication`, `UserRole`, `Role`, `AuditLog` (全域) |
| **L5** | 系統營運監控後台 (System Operations) | 1 | `SystemOpsDashboardPage` (`system-ops`) | 運維工程師 / 管理員 | `ProtectedRoute` 隔離；即時狀態探測面板 | 最小化資訊洩漏原則；禁止執行任何 DDL/DML 變更 | `GET /api/health`<br>(即時回傳 DB 延遲與連線狀態) | `SELECT 1` (唯讀心跳探測，禁止碰觸業務資料) |

---

## 二、L4 平台管理 vs L5 系統營運之責任邊界稽核

專案在先前修復中已成功將 L4 與 L5 進行實體分離，本次稽核確認其安全責任劃分如下：

```mermaid
flowchart TD
    subgraph L4 ["L4 平台業務管理 (Platform Admin)"]
        L4_Page["AdminDashboardPage.tsx"]
        L4_API["/api/admin/*"]
        L4_Duties["職責：教師身分資格審查、駁回原因管理、業務題庫審查、系統操作審計日誌查詢"]
        L4_Security["防護：RBAC ADMIN 權限、個資脫敏、高權限動作強制寫入 AuditLog"]
    end

    subgraph L5 ["L5 系統營運監控 (System Operations)"]
        L5_Page["SystemOpsDashboardPage.tsx"]
        L5_API["/api/health"]
        L5_Duties["職責：伺服器即時狀態監控、PostgreSQL 連線延遲 (ms)、服務健康度指標、系統技術架構清查"]
        L5_Security["防護：唯讀心跳、禁止暴露堆疊細節、防範 DoS 限流保護"]
    end

    L4_Page -.-> L4_API
    L5_Page -.-> L5_API
```

> **稽核結論**：
> L4 專注於「教育業務營運管理」，L5 專注於「底層設施連線健全度」。兩者頁面、路由、API 與資料庫存取範圍完全隔離，不存在功能混淆或權限越權問題。

---

## 三、跨層安全性與防護機制檢驗 (Security Architecture)

1. **後端強制防護 (Server-side Enforcement)**：
   - 所有 L3/L4/L5 敏感操作均在 Express 路由層掛載 `authenticate` 與 `authorize` 中介軟體。
   - **零前端信任原則**：即使惡意使用者繞過前端路由或修改 LocalStorage 身分標記，後端 API 均會強制校驗 Signed Session Cookie 中的 JWT Payload，未具備合法角色直接回傳 `401 Unauthorized` 或 `403 Forbidden`。
2. **IDOR 水平越權嚴格防禦**：
   - 在班級學員移除端點（`DELETE /api/classrooms/:id/members/:studentId`）中，後端強制執行 `assertTeacherOwnsClassroom(classId, req.user.id)`，徹底杜絕教師 A 竄改或踢除教師 B 班級學生之越權情境。
3. **敏感資訊去識別化 (Redaction Pipeline)**：
   - 審計日誌端點（`/api/admin/audit-logs`）與全域錯誤攔截器（`error-handler.ts`）全面導入 `redaction.ts`，將使用者 Email、密碼雜湊、Token 進行遮罩，避免個資外洩於管理介面或日誌中。

---

## 四、實體目錄結構整編評估 (Physical Directory Refactoring)

- **現況**：目前 21 個前端頁面物理檔案存放於 `frontend/src/pages/public/`，而 `frontend/src/pages/student/`、`teacher/`、`platform-admin/` 僅為含有 `README.md` 之目標架構目錄。
- **評估**：因全站 27 個頁面均已在 `NavigationContext.tsx` 建立完整之邏輯分層與權限控管，目前的物理目錄平鋪並不影響執行安全性與功能正常運作。
- **後續建議**：為避免破壞既有龐大 Import 路徑與測試案例，物理檔案搬移作業應留待後續專屬批次進行，當前維持現狀以確保系統高度穩定。
