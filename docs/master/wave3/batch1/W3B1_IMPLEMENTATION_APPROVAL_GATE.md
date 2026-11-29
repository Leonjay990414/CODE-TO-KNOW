# CODE TO KNOW｜Wave 3 Batch 1｜Phase P08 實作授權閘門（Implementation Approval Gate）

**文件編號**：`W3B1-DOC-006`  
**階段定位**：Wave 3 Batch 1｜Phase P08 教室管理與教學支援  
**官方權重**：**4.5000%**（10 項 UID，每項 0.4500%）  
**文件性質**：實作前嚴格授權控制點（本文件未經使用者明確下達實作指令前，**嚴禁執行任何程式碼修改**）  
**建立日期**：2026-11-20  

---

## 1. 授權狀態總結宣告

```
================================================================================
  PHASE P08 IMPLEMENTATION STATUS:  NOT AUTHORIZED (嚴禁開始程式碼實作)
  PHASE P08 PLANNING STATUS:        READY FOR IMPLEMENTATION REVIEW
================================================================================
```

> [!CAUTION]
> **本閘門當前設定為 `NOT AUTHORIZED`**。  
> 建立本文件僅代表 Wave 3 Batch 1（Phase P08）六份正式規劃文件已全數就緒、經過一致性核對並具備實作條件。**在使用者未正式輸入核准實作指令之前，任何 Agent 或開發者嚴禁修改任何業務原始碼、Prisma Schema、API 路由、前端頁面或執行資料庫變更。**

---

## 2. 官方 UID 範圍與基線鎖定

- **Wave 編號**：Wave 3
- **Batch 編號**：Batch 1
- **Phase 編號**：Phase P08
- **Phase 名稱**：教室管理與教學支援
- **官方總權重**：4.5000%（加總精確為 4.5000%）
- **官方 UID 清冊（10 項）**：
  1. `P08-CLS-001`：班級建立與 8 位元英數邀請碼演算法 (0.4500%)【VERIFIED】
  2. `P08-CLS-002`：學生憑碼加入班級與防重複入班機制 (0.4500%)【VERIFIED】
  3. `P08-CLS-003`：班級成員名冊查詢與狀態管理 (0.4500%)【PARTIAL】
  4. `P08-CLS-004`：班級成員移除與退班安全處理 (0.4500%)【PARTIAL】
  5. `P08-CLS-005`：班級歸檔、停用與狀態生命週期管理 (0.4500%)【PARTIAL】
  6. `P08-TCH-001`：教師教學管理中心儀表板與班級統計 (0.4500%)【PARTIAL】
  7. `P08-TCH-002`：教師指派學科/術科作業與學習任務 (0.4500%)【PARTIAL】
  8. `P08-TCH-003`：班級學生學習進度與作答歷程檢視 (0.4500%)【PARTIAL】
  9. `P08-TCH-004`：班級學科題目弱點分析與答錯率統計 (0.4500%)【PARTIAL】
  10. `P08-TCH-005`：教師與學生資料隔離、水平越權防護 (IDOR) 與 AuditLog (0.4500%)【PARTIAL】

---

## 3. 預計實作檔案修改與新增邊界（嚴格受限）

未來正式實作階段**唯一允許異動與新增**之檔案清單如下，超出此清單之改動視為違規擴大範圍：

### 3.1 允許修改之既有後端檔案（4 個）
1. `backend/src/modules/classrooms/classroom.schema.ts`
2. `backend/src/modules/classrooms/classroom.service.ts`
3. `backend/src/modules/classrooms/classroom.controller.ts`
4. `backend/src/modules/classrooms/classroom.routes.ts`

### 3.2 允許修改之既有前端檔案（2 個）
1. `frontend/src/services/api.ts`（擴充班級作業與統計呼叫方法）
2. `frontend/src/pages/public/TeacherDashboardPage.tsx`（對接真實後端 API）

### 3.3 允許新增之測試檔案（4 個）
1. `backend/tests/classroom-lifecycle.test.ts`（班級狀態機、分頁名冊、軟刪除退班）
2. `backend/tests/classroom-assignment.test.ts`（作業指派 CRUD、截止日校驗、學生作業清單）
3. `backend/tests/classroom-analytics.test.ts`（儀表板聚合統計、進度總表、高頻錯題弱點分析）
4. `backend/tests/classroom-idor.test.ts`（跨教師資料隔離、未認證阻斷、CSRF 防護、AuditLog 完整性驗證）

---

## 4. 風險評估與限制事項

| 風險項目 | 風險等級 | 處置與防禦規範 |
| :--- | :---: | :--- |
| **Prisma Schema 變更風險** | **零風險 (禁止變更)** | 現有 `Class`、`ClassEnrollment`、`ClassAssignment` 欄位已完整，**本階段嚴格禁止修改 `schema.prisma` 或執行任何 Migration**。 |
| **資料破壞與外鍵關聯風險** | **低** | 成員踢除與退班一律採狀態標記（`status: 'DROPPED'`），**嚴禁物理刪除已產生學習紀錄的學員選課資料**。 |
| **IDOR 水平越權風險** | **高 (嚴格防禦)** | 所有班級資源 API 強制掛載 `verifyClassOwnership`，非擁有者教師一律回傳 403 Forbidden。 |
| **真實資料真實性要求** | **中 (嚴格防禦)** | 儀表板與弱點分析必須基於真實資料庫查詢，無資料時呈現清晰空狀態，**嚴禁偽造或 Mock 假數據**。 |
| **Git 影響範圍** | **低** | 嚴格隔離未核准工作，禁止使用 `git add .`。 |

---

## 5. 授權查核清單（Gate Checklist）

- [x] Wave 3 官方定位與 P08 官方 10 項 UID、權重 4.5000% 精確核實無誤。
- [x] 既有三份班級規格（`CLASSROOM_MANAGEMENT_*.md`）完整繼承並整合，無衝突遺漏。
- [x] 六份正式規劃文件（`W3B1_*.md`）全數撰寫完成且互相引用一致。
- [x] 現況盤點嚴格依據實際程式碼，已存在 52 項測試通過，區分真實 API 與 Mock。
- [x] 缺口分析精確區分 2 VERIFIED 與 8 PARTIAL，無虛偽造假。
- [x] 實作計畫切割為 Step A～D 最小必要改動，明確規範不異動 Prisma Schema。
- [x] 測試計畫詳列新增 38 項案例規範，覆蓋所有邊界與安全情境。
- [ ] **使用者明確下達「正式授權 P08 程式碼實作」指令**（待核准）。

---

## 6. 閘門最終簽署

- **審查結論**：**READY FOR IMPLEMENTATION REVIEW**
- **實作授權**：**NOT AUTHORIZED**
- **下一步處置**：維持現況，向使用者提出規劃完成報告，靜待實作指令。
