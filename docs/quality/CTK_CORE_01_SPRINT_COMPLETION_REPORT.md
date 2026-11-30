# CODE TO KNOW (碼上學) — CTK-CORE-01 核心功能全面完成衝刺驗收報告
# Sprint Completion & Vertical Integration Acceptance Report

**專案名稱：** CODE TO KNOW (碼上學) AI 智慧學習與教育科技平台  
**衝刺代號：** `CTK-CORE-01-SPRINT-01`  
**衝刺模式：** CORE COMPLETION FIRST (核心功能完成優先)  
**工作分支：** `develop`  
**報告日期：** 2026-11-30  
**治理結論：** **CLOSED / PASS**

---

## 一、目前治理進度基準（嚴格鎖定基準）

以下基準依專案最高治理原則嚴格凍結與列管，絕無未經核定之推算或變更：

| 基準項目 | 狀態 / 數值 | 治理說明 |
| :--- | :--- | :--- |
| **原 20 Phase 基準** | **49.166860% LOCKED** | 既有二十階段歷史加權基準，不可逕行調整 |
| **P10 階段進度** | **8.00% LOCKED** | 第十階段專屬基準，不可逕行調整 |
| **CTK-CORE-01 整體加權進度** | **UNCALCULATED** | 整體加權演算法待正式定案，嚴禁非授權估算 |
| **Master Wave** | **UNKNOWN** | 尚未指派或發布 |
| **Preview Deployment Batch** | **UNKNOWN** | 尚未指派或發布 |
| **最終交付期限** | **2026-12-13 23:59:59** | 競賽報告與可展示核心功能交付硬死線 |

---

## 二、策略正式調整與衝刺目標

因應競賽報告撰寫與平台現場評審展示之迫切需求，開發優先級自即日起正式調整為：
**CORE COMPLETION FIRST（核心功能完成優先）**。

本次衝刺拒絕靜態畫面、假資料切版或記憶體/LocalStorage 孤島暫存，全面貫徹**垂直整合模式（Vertical Slice Integration）**：
- 資料庫實體模型（Prisma Schema + PostgreSQL 17 Sandbox）
- 伺服器端業務邏輯與 RBAC 權限防禦（Service + Controller + Middleware）
- 安全路由與審計日誌（REST Endpoints + AuditLog Redaction）
- 前端 API 客戶端（Type-safe API Service）
- 雙端操作介面（教師中心班級作業管理 + 學生中心專屬任務卡片）
- 完整自動化整合測試與實機瀏覽器無溢出截圖證據

---

## 三、系統盤點與缺口修補 (Gap Audit & Full Bridge)

### 1. 核心模型與 API 缺口修復：`ClassAssignment`
- **問題發現：** Prisma Schema 定義有 `ClassAssignment` 模型，且已存在於本機 PostgreSQL 17 Sandbox 中，但後端路由未開通，`backend/src/utils/ownership.ts` 將其標記為 `NOT_IMPLEMENTED`。
- **補足實作：**
  1. **Schema 驗證：** 於 `classroom.schema.ts` 建立 `createAssignmentSchema`（Zod 嚴格校驗標題、類型 `MOCK_EXAM` \| `PRACTICAL_TASK`、及格標準 `passingScore`、截止時間 `deadline`）與 `assignmentIdParamSchema`。
  2. **業務邏輯：** 於 `classroom.service.ts` 實作 `createAssignment`、`listAssignments`、`deleteAssignment`，嚴格限制僅班級擁有者教師可指派及撤銷，並自動記錄 `CLASS_ASSIGNMENT_CREATED` 與 `CLASS_ASSIGNMENT_DELETED` 結構化審計日誌。
  3. **學員聚合端點：** 於 `student.service.ts` 與 `student.routes.ts` 實作 `GET /api/student/my-assignments`，單次查詢學員目前所有已加入班級之待完成作業與截止時限。
  4. **權限矩陣更新：** `backend/src/utils/ownership.ts` 將 `ClassAssignment` 正式自 `NOT_IMPLEMENTED` 晉升為 `IMPLEMENTED`。

---

## 四、垂直整合介面實作

### 1. 教師中心作業管理專區 (`TeacherDashboardPage.tsx`)
- 新增分頁標籤：**班級作業與檢定指派 (`activeTab === 'assignments'`)**。
- **目標班級切換：** 下拉即時連動 `classrooms` 列表，切換班級立即向後端呼叫 `classroomApi.listAssignments(selectedClassId)`。
- **新增作業指派表單：**
  - 作業標題（支援學科模考與術科實作題組命名）
  - 作業類型單選切換（`MOCK_EXAM` vs `PRACTICAL_TASK`）
  - 及格分數標準設定（預設 60 分）
  - 截止時間日期時間選擇器（`datetime-local`）
  - 儲存指派防重複送出與即時回饋訊息
- **已指派作業列表：**
  - 卡片式呈現作業名稱、類型 Badge、及格標準、格式化截止時間（逾期自動標註紅色警告）
  - 支援教師安全撤銷作業（`handleDeleteAssignment`），撤銷前彈出二次確認視窗，撤銷後即時自清單移除。

### 2. 學生中心專屬任務卡片 (`StudentDashboardPage.tsx`)
- 整合 `studentApi.getMyAssignments()`，學員登入學生中心時自動載入其所屬班級之指派作業。
- **班級作業與檢定任務專區：**
  - 顯示目前待繳作業總數與 PostgreSQL 17 資料庫標籤。
  - 每筆作業均清晰標註作業名稱、所屬班級、類型標籤（學科模擬考 / 術科實作）、截止時間、及格標準門檻。
  - **一鍵跳轉導引：**
    - 學科模擬考作業：點擊「前往測驗 →」直接啟動 17300 全真 80 題模擬測驗。
    - 術科實作作業：點擊「開始實作 →」直接導航至題組實作環境進行切版練習。

---

## 五、自動化測試與回歸驗證結果

### 1. 專屬整合測試套件 (`classroom-assignments.test.ts`)
新增 `backend/tests/classroom-assignments.test.ts`，共 14 項專屬測試案例：
- `POST /api/classrooms/:id/assignments`：
  - 班級擁有者教師成功建立 `MOCK_EXAM` 作業 (201 Created)
  - 班級擁有者教師成功建立 `PRACTICAL_TASK` 作業 (201 Created)
  - 非班級擁有者教師指派被拒絕 (403 Forbidden)
  - 學員嘗試指派被拒絕 (403 Forbidden)
  - 不合法 Payload（缺標題/型態錯誤）被拒絕 (400 Bad Request)
- `GET /api/classrooms/:id/assignments`：
  - 班級擁有者教師查閱列表 (200 OK)
  - 已加入該班學員查閱列表 (200 OK)
  - 未加入該班學員查閱被拒絕 (403 Forbidden)
- `GET /api/student/my-assignments`：
  - 學員查閱跨班指派作業總覽 (200 OK)
  - 無加入班級學員回傳空列表 (200 OK)
- `DELETE /api/classrooms/:id/assignments/:assignmentId`：
  - 班級擁有者教師成功撤銷作業 (200 OK)
  - 非班級擁有者教師撤銷被拒絕 (403 Forbidden)
  - 學員嘗試撤銷被拒絕 (403 Forbidden)
  - 撤銷不存在之作業回傳 404 Not Found
- 審計日誌：確認 `CLASS_ASSIGNMENT_CREATED` 與 `CLASS_ASSIGNMENT_DELETED` 精確寫入。

### 2. 總體測試通過數據
- **後端離線測試全套件 (`npm run test:offline`)：**
  - **測試檔案：** **35 passed (35)**（新增 1 套件）
  - **測試總數：** **462 passed (462)**（新增 14 項測試）
  - **測試總耗時：** **4.32s**（100% 通過率）
- **前端生產環境編譯 (`npm run build`)：**
  - **TypeScript 靜態檢查：** **0 Errors**
  - **Vite Production Bundler：** 1,680 模組成功打包，耗時 2.18s
- **Git 程式碼品質檢驗 (`git diff --check`)：**
  - **空白與換行標記：** **0 Issues / 0 Merge Conflicts**

---

## 六、真實瀏覽器截圖與 RWD 量測證據

透過 Headless Chrome (版本 158.0.8127.38) Chrome DevTools Protocol (CDP) 於實機環境進行無人工介入實測：

| 截圖檔案名稱 | 測試頁面與視圖 | 截圖尺寸 | 視口指標 (clientWidth / scrollWidth / overflowX) | 驗證結論 |
| :--- | :--- | :--- | :--- | :--- |
| `sprint_teacher_assignments.png` | 教師中心 — 班級作業與檢定指派 | 1440 x 950 px | 1440px / 1440px / **0px** | **PASS** |
| `sprint_student_assignments.png` | 學生中心 — 班級作業與檢定任務 | 1440 x 1050 px | 1440px / 1440px / **0px** | **PASS** |

- **存檔路徑：**
  - 本地倉庫：`docs/quality/sprint-evidence/sprint_teacher_assignments.png`
  - 本地倉庫：`docs/quality/sprint-evidence/sprint_student_assignments.png`
  - 驗收工件目錄：`C:\Users\user\.gemini\antigravity\brain\90b2423b-3b28-43de-84ef-17da29ebc1c1/`

---

## 七、衝刺成果總結與後續推進

1. **功能完成度顯著躍升：** 教學管理閉環（教師建班 -> 學生憑碼入班 -> 教師指派模考/術科作業 -> 學生接收任務並一鍵測驗/練習 -> 系統紀錄成績與弱點）正式打通，全數由 PostgreSQL 17 模型支援。
2. **安全規範嚴格維持：**
   - 始終維持在 `develop` 工作分支，絕不觸碰 `main` 分支。
   - 絕未向 Render Production 進行未授權部署。
   - 嚴格阻斷 Supabase 雲端連線（維持 `AUTH-03` 安全列管），所有資料持久化均在隔離沙盒 PostgreSQL 17 (`127.0.0.1:5433`) 執行。
3. **下一步建議：**
   - 繼續針對審核紀錄（Audit Log）與系統狀態儀表板（Admin Dashboard）進行垂直整合。
   - 將即時數據與截圖納入競賽報告之實作展示章節。
