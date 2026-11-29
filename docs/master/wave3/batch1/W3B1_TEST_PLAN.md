# CODE TO KNOW｜Wave 3 Batch 1｜Phase P08 完整測試與驗證計畫（Test Plan）

**文件編號**：`W3B1-DOC-005`  
**階段定位**：Wave 3 Batch 1｜Phase P08 教室管理與教學支援  
**測試策略**：分層防禦驗證（單元測試、整合測試、權限與 IDOR 滲透測試、前端元件測試）  
**建立日期**：2026-11-20  
**文件狀態**：**FINAL TEST PLAN**  

---

## 1. 測試矩陣與 UID 映射總表

本測試計畫覆蓋 P08 全數 10 項官方 UID，規劃新增 3 套後端測試檔案，並延續既有 5 套已通過之測試套件：

| 官方 UID | 測試層級 | 測試套件檔案 | 測試案例 ID 規劃 | 預期案例數 |
| :--- | :--- | :--- | :--- | :---: |
| **P08-CLS-001** | 單元 / API | `backend/tests/join-code.test.ts`<br>`backend/tests/classroom-routes.test.ts` | `TC-CLS001-01` ~ `TC-CLS001-17` *(Existing)* | 17 (已存在) |
| **P08-CLS-002** | 整合 / 驗證 | `frontend/tests/student-class-join.test.ts`<br>`backend/tests/classroom-routes.test.ts` | `TC-CLS002-01` ~ `TC-CLS002-07` *(Existing)* | 7 (已存在) |
| **P08-CLS-003** | API / 分頁 | `backend/tests/classroom-lifecycle.test.ts` *(Planned)* | `TC-CLS003-01` ~ `TC-CLS003-04` | 4 (規劃新增) |
| **P08-CLS-004** | API / 狀態 | `backend/tests/classroom-lifecycle.test.ts` *(Planned)* | `TC-CLS004-01` ~ `TC-CLS004-05` | 5 (規劃新增) |
| **P08-CLS-005** | 狀態機 / 邊界 | `backend/tests/classroom-lifecycle.test.ts` *(Planned)* | `TC-CLS005-01` ~ `TC-CLS005-05` | 5 (規劃新增) |
| **P08-TCH-001** | API / 聚合 | `backend/tests/classroom-analytics.test.ts` *(Planned)* | `TC-TCH001-01` ~ `TC-TCH001-04` | 4 (規劃新增) |
| **P08-TCH-002** | API / 業務 | `backend/tests/classroom-assignment.test.ts` *(Planned)* | `TC-TCH002-01` ~ `TC-TCH002-08` | 8 (規劃新增) |
| **P08-TCH-003** | API / 查閱 | `backend/tests/classroom-analytics.test.ts` *(Planned)* | `TC-TCH003-01` ~ `TC-TCH003-04` | 4 (規劃新增) |
| **P08-TCH-004** | 演算法 / 邊界 | `backend/tests/classroom-analytics.test.ts` *(Planned)* | `TC-TCH004-01` ~ `TC-TCH004-06` | 6 (規劃新增) |
| **P08-TCH-005** | 安全 / IDOR | `backend/tests/classroom-permission.test.ts` *(Existing)*<br>`backend/tests/classroom-idor.test.ts` *(Planned)* | `TC-TCH005-01` ~ `TC-TCH005-08` *(Existing)*<br>`TC-IDOR-01` ~ `TC-IDOR-06` | 14 (8現有+6新增) |
| **前端元件測試** | 前端 UI | `frontend/tests/teacher-dashboard-classroom.test.tsx` | `TC-FE-01` ~ `TC-FE-09` *(Existing)* | 9 (已存在) |
| **總計測試案例數** | - | - | **52 項現有 + 38 項規劃新增** | **90 項案例** |

---

## 2. 新增測試情境詳細規範（Test Cases Specification）

### 2.1 班級生命週期與成員管理測試（`classroom-lifecycle.test.ts`）
- **`TC-CLS003-01`**（分頁名冊）：傳入 `page=1, limit=10`，預期回傳 10 筆學生資料與 `meta.pagination` 正確分頁中繼資料。
- **`TC-CLS003-02`**（關鍵字搜尋）：傳入 `search=陳同學`，預期僅精確回傳姓名或 Email 吻合之學員。
- **`TC-CLS004-01`**（教師踢除學生軟刪除）：教師呼叫移除學員，驗證 `ClassEnrollment.status` 轉為 `DROPPED`，歷史作答關聯依然存在。
- **`TC-CLS004-02`**（學生自主退班）：在冊學生呼叫退班端點，驗證自身選課紀錄轉為 `DROPPED`，並產生 `CLASSROOM_LEAVED` 審計日誌。
- **`TC-CLS004-03`**（非在冊學生退班拒絕）：未加入該班之學生呼叫退班，預期阻斷並回傳 404/400。
- **`TC-CLS005-01`**（班級歸檔）：教師呼叫切換狀態為 `ARCHIVED`，驗證資料庫 `Class.status` 變更。
- **`TC-CLS005-02`**（歸檔班級防加入）：學生輸入已歸檔班級的邀請碼，預期阻斷（400/404）並提示「該班級已封存關閉」。
- **`TC-CLS005-03`**（歸檔班級防發布作業）：教師嘗試向已封存班級派發作業，預期阻斷（400）並提示「封存班級無法發布新作業」。

### 2.2 作業指派系統測試（`classroom-assignment.test.ts`）
- **`TC-TCH002-01`**（學科作業建立）：教師指派 `type: 'MOCK_EXAM'` 並綁定有效 `examPaperId`，預期成功建立並回傳作業 ID。
- **`TC-TCH002-02`**（術科作業建立）：教師指派 `type: 'PRACTICAL_TASK'` 並綁定題組 104301，預期成功建立。
- **`TC-TCH002-03`**（過期截止日拒絕）：傳入過去之 `deadline`，Zod 驗證器應拒絕並回傳 400 Bad Request。
- **`TC-TCH002-04`**（非任課教師指派拒絕）：教師 B 嘗試向教師 A 班級發布作業，預期阻斷並回傳 403 Forbidden（IDOR 防護）。
- **`TC-TCH002-05`**（班級作業列表查詢）：在冊學生調閱班級作業，可正確看到作業標題、截止日與及格分數。
- **`TC-TCH002-06`**（未在冊學生查閱作業拒絕）：非該班學生調閱作業列表，預期回傳 403 Forbidden。
- **`TC-TCH002-07`**（教師刪除作業安全保護）：教師刪除已發布作業，驗證作業自列表移除，且不影響學生個人既有 `ExamAttempt` 作答歷程。
- **`TC-TCH002-08`**（非任課教師刪除作業拒絕）：跨教師刪除作業嘗試，預期阻斷並回傳 403 Forbidden。

### 2.3 學習分析與弱點統計測試（`classroom-analytics.test.ts`）
- **`TC-TCH001-01`**（教師全域儀表板指標聚合）：教師查詢概況，回傳名下總班級數（ACTIVE/ARCHIVED 分類）、不重複學生人數（扣除退班）、派發作業數。
- **`TC-TCH001-02`**（跨班重複學生去重驗證）：同一學生加入該教師 2 個不同班級，儀表板「不重複學生數」精確計算為 1 人。
- **`TC-TCH001-03`**（退班學員排除驗證）：已被標記為 `DROPPED` 之學員，不計入儀表板當前在冊學生總數。
- **`TC-TCH001-04`**（無班級教師安全空狀態）：新註冊教師無任何班級時，儀表板安全回傳零數值，杜絕系統崩潰。
- **`TC-TCH003-01`**（學生學習進度總表）：調閱班級學生名冊與進度，回傳全班各學生之測驗完成數與平均得分。
- **`TC-TCH003-02`**（進度列表排序與過濾）：支援依完成題數由少至多排序，利於篩選出需要補救教學之落後學員。
- **`TC-TCH003-03`**（跨教師調閱進度阻斷）：非任課教師調閱該班學生進度，回傳 403 Forbidden。
- **`TC-TCH003-04`**（學生調閱班級進度總表阻斷）：學生試圖調閱全班學生進度明細，回傳 403 Forbidden。
- **`TC-TCH004-01`**（真實作答弱點統計）：模擬全班 10 名學生對 20 題進行作答，後端正確聚合答錯率最高的 Top 10 題目與錯題次數。
- **`TC-TCH004-02`**（零作答安全空狀態）：新班級無任何作答紀錄時，呼叫弱點端點應回傳 `{ topWrongQuestions: [], weaknessSummary: [] }`，不可產生 500 錯誤。
- **`TC-TCH004-03`**（非擁有者查閱弱點拒絕）：跨教師調閱其他班級弱點，預期回傳 403 Forbidden。
- **`TC-TCH004-04`**（封存班級弱點唯讀調閱）：已封存班級教師仍可唯讀查閱歷史結業弱點分析。
- **`TC-TCH004-05`**（退班學生歷史作答計入原則）：退班前已提交之作答紀錄仍納入班級錯題率母數計算。
- **`TC-TCH004-06`**（弱點分析真實性驗證）：驗證所有錯題率計算皆有對應之 `ExamAnswerSnapshot`，絕無造假數據。

### 2.4 安全與 IDOR 滲透測試（`classroom-idor.test.ts`）
- **`TC-IDOR-01`**（未認證存取阻斷）：未攜帶 Session Cookie 存取任何班級端點，全數回傳 401 Unauthorized。
- **`TC-IDOR-02`**（CSRF 偽造防護）：POST/PATCH/DELETE 請求未攜帶 XSRF-TOKEN，全數阻斷並回傳 403 Forbidden。
- **`TC-IDOR-03`**（角色權限隔離）：STUDENT 嘗試建立班級或歸檔班級，全數回傳 403 Forbidden。
- **`TC-IDOR-04`**（跨教師班級資料隔離）：Teacher A 試圖調閱 Teacher B 班級名冊與弱點，全數阻斷。
- **`TC-IDOR-05`**（AuditLog 完整性驗證）：驗證建班、入班、踢除、封存等動作是否皆有寫入資料庫 AuditLog 表格。
- **`TC-IDOR-06`**（學生跨班橫向作業查閱阻斷）：Student A 嘗試帶入未加入之 Class B ID 調閱作業，回傳 403 Forbidden。

---

## 3. 測試執行指令與回歸要求

後續實作階段執行指令規範：
```bash
# 1. 執行班級管理既有與新增後端測試
npm --prefix backend run test:offline -- tests/classroom-routes.test.ts tests/classroom-permission.test.ts tests/join-code.test.ts tests/classroom-lifecycle.test.ts tests/classroom-assignment.test.ts tests/classroom-analytics.test.ts

# 2. 執行全域安全性與防護回歸測試
npm --prefix backend run test:offline
npx vitest run frontend/tests/production-api-safety.test.ts frontend/tests/phase5-p11-ai-safety-lint.test.ts

# 3. 前端元件測試
npx vitest run frontend/tests/teacher-dashboard-classroom.test.tsx frontend/tests/student-class-join.test.ts
```
