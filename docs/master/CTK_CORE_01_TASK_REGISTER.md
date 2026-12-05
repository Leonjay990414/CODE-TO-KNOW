# CODE TO KNOW｜CTK-CORE-01 核心平台任務登記簿
## CORE-FIRST Platform Official Task Register

**文件識別：** `docs/master/CTK_CORE_01_TASK_REGISTER.md`  
**專案代號：** `CTK-CORE-01`  
**專案名稱：** 碼上學｜核心平台建構與智慧學習加速計畫  
**管理原則：** 每個分類獨立編號（三位數），任務代號不得重複。所有尚未開始執行的任務嚴格標記為 `PROPOSED`，嚴禁預先標記 `PASS`。  
**版本狀態：** v1.0.0 (2026-11-25)  

---

## 任務分類說明 (Task Category Codes)

- **DISC**：現況盤點、技術探索與環境查核 (Discovery)
- **PLAN**：架構設計、規範制定與遷移計畫 (Planning)
- **DB**：資料庫遷移、模型調整、種子資料與備份還原 (Database)
- **BE**：後端 API 模組、服務層、路由與控制器實作 (Backend)
- **FE**：前端頁面、API 客戶端串接與狀態管理改造 (Frontend)
- **SEC**：身分安全、權限矩陣、IDOR 審查與日誌脫敏 (Security)
- **TEST**：單元測試、整合測試、負載防刷與容錯測試 (Testing)
- **INT**：前後端全鏈路縱向整合與端對端驗收 (Integration)

---

## 一、現況盤點類任務 (DISC — Discovery)

| 任務代號 | 任務名稱 | 優先等級 | 負責範疇 | 目前狀態 | 備註說明 |
|---|---|:---:|---|:---:|---|
| `CTK-CORE-01-DISC-001` | CORE-FIRST Transition Planning & Database Read-Only Discovery | P0 | 全系統現況盤點、Prisma 與 API 缺口分析、建立三大規劃治理文件 | **PASS** | 本次已順利完成之唯讀盤點任務。 |
| `CTK-CORE-01-DISC-002` | Local PostgreSQL Docker Environment & Seed Data Readiness Audit | P0 | 本機 Docker PG17 連線池配置與 611 題 JSON 格式相容性查核 | `PROPOSED` | 待 DISC-001 驗收後啟動。 |
| `CTK-CORE-01-DISC-003` | Exam Attempt & Answer Snapshot Storage Capacity Modeling | P1 | 模擬考 80 題交卷快照資料增長量與磁碟空間估算 | `PROPOSED` | 待測驗模組上線後評估。 |

---

## 二、架構規劃類任務 (PLAN — Planning)

| 任務代號 | 任務名稱 | 優先等級 | 負責範疇 | 目前狀態 | 備註說明 |
|---|---|:---:|---|:---:|---|
| `CTK-CORE-01-PLAN-001` | Core Platform Transition Plan Baseline Formulation | P0 | 訂定 CORE-FIRST 轉型目標、DoD、P0/P1/P2 功能分級 | **PASS** | 載於 `CTK_CORE_01_CORE_FIRST_TRANSITION_PLAN.md`。 |
| `CTK-CORE-01-PLAN-002` | Question Bank & Exam Engine RESTful API Interface Specification | P0 | 制定題庫、試卷抽卷、作答交卷與錯題本之 OpenAPI 契約規範 | `PROPOSED` | 待後端實作前完成。 |
| `CTK-CORE-01-PLAN-003` | Practical Sandbox Code Snapshot & Progress Sync Protocol Design | P0 | 制定術科沙盒 104301~05 代碼暫存、步驟完成與雲端同步協議 | `PROPOSED` | 待術科模組整合前完成。 |

---

## 三、資料庫與持久化類任務 (DB — Database)

| 任務代號 | 任務名稱 | 優先等級 | 負責範疇 | 目前狀態 | 備註說明 |
|---|---|:---:|---|:---:|---|
| `CTK-CORE-01-DB-001` | Database Connection Pool & Local PG17 Initialization Baseline | P0 | 本機開發庫與測試庫連線池調優、健全檢查測試確認 | **PASS** | 已於本機 PG17 隔離庫驗證重現性、連線池與備份還原通過。 |
| `CTK-CORE-01-DB-002` | Official 611 Theory Questions Database Seed Pipeline | P0 | 官方 611 題題庫格式查核、Prisma 映射與 Seed 工具 (Dry-Run) 就緒 | **PASS** | 605 題有效題庫 Zod 校驗、決定性 UUID 冪等設計與 10 項測試通過。 |
| `CTK-CORE-01-DB-003` | Automated Database Backup & Point-in-Time Restore Scripts | P0 | 建立本機/伺服器端資料庫自動備份腳本與災難還原驗證流程 | **PASS** | 自訂格式備份、SHA-256、Manifest、Restore Preflight 隔離防呆與 12 項測試全數通過（PITR 評估為 PITR NOT IMPLEMENTED）。 |
| `CTK-CORE-01-DB-004` | Practical Task Baseline Data Verification & Step Seeding | P0 | 確保五大官方題組在 PracticalTask 與 PracticalStep 資料正確就緒 | **PASS** | 已整併於 `CTK-CORE-01-INT-003` 批次交付，5 大題組 71 步驟種子寫入完成。 |

---

## 四、後端服務與 API 類任務 (BE — Backend)

| 任務代號 | 任務名稱 | 優先等級 | 負責範疇 | 目前狀態 | 備註說明 |
|---|---|:---:|---|:---:|---|
| `CTK-CORE-01-BE-001` | Certification & Theory Question Bank Query APIs | P0 | 實作 `/api/certifications` 與 `/api/questions` 查詢與工作項目過濾 | `PROPOSED` | 依賴 DB-002。 |
| `CTK-CORE-01-BE-002` | 80-Question Stratified Paper Generation & Exam Attempt APIs | P0 | 實作 `/api/exams` 分層抽題出卷與測驗階段初始化 | `PROPOSED` | 依賴 BE-001。 |
| `CTK-CORE-01-BE-003` | Server-Side Exam Submission, Scoring & Answer Snapshot APIs | P0 | 實作 `/api/exam-attempts/:id/submit`，伺服器核分並寫入 AnswerSnapshot | `PROPOSED` | 依賴 BE-002。 |
| `CTK-CORE-01-BE-004` | Wrong Question Notebook Lifecycle & Mastery State Machine APIs | P0 | 實作 `/api/wrong-questions` 自動記錄錯題與連續 2 次答對解除掌握 | `PROPOSED` | 依賴 BE-003。 |
| `CTK-CORE-01-BE-005` | Student Unit Progress & Study Time Tracking APIs | P0 | 實作 `/api/progress/units` 單元完成度與學習時長記錄 | `PROPOSED` | 依賴 BE-001。 |
| `CTK-CORE-01-BE-006` | Practical Task Step Checklist & Sandbox Code Snapshot APIs | P0 | 實作 `/api/practical-progress` 保存 104301~05 步驟狀態與代碼快照 | **PASS** | 已整併於 `CTK-CORE-01-INT-003` 批次交付，支援雙版本隔離與代碼持久化。 |
| `CTK-CORE-01-BE-007` | Teacher Classroom Exam Roster & Practical Progress Analytics APIs | P0 | 擴充 `/api/classrooms/:id/analytics` 供教師檢視學員成績與術科進度 | **PASS** | 已整併於 `CTK-CORE-01-INT-004` 批次交付，支援班級成效診斷與個別學員進度穿透。 |

---

## 五、前端介面與 API 串接類任務 (FE — Frontend)

| 任務代號 | 任務名稱 | 優先等級 | 負責範疇 | 目前狀態 | 備註說明 |
|---|---|:---:|---|:---:|---|
| `CTK-CORE-01-FE-001` | Frontend Unified API Client Extension (Questions & Exams) | P0 | 於 `frontend/src/services/api.ts` 擴充 questionApi 與 examApi 客戶端 | `PROPOSED` | 依賴 BE-001, BE-002。 |
| `CTK-CORE-01-FE-002` | Theory Practice Page Real API Integration & LocalStorage Sunset | P0 | 將 `TheoryPracticePage.tsx` 串接後端題庫 API，支援離線 Demo 降級 | `PROPOSED` | 依賴 FE-001。 |
| `CTK-CORE-01-FE-003` | Mock Exam Page 80-Question Server Workflow & Result Integration | P0 | 將 `MockExamPage.tsx` 改由伺服器抽題、交卷並讀取伺服器核算成績 | `PROPOSED` | 依賴 FE-001, BE-003。 |
| `CTK-CORE-01-FE-004` | Wrong Question Notebook Server State Sync & Review Integration | P0 | 改造個人錯題本介面，與後端狀態機雙向同步掌握度狀態 | `PROPOSED` | 依賴 BE-004。 |
| `CTK-CORE-01-FE-005` | Practical Sandbox Real API Code Snapshot & Progress Integration | P0 | 將術科沙盒與教學步驟進度對接後端 `/api/practical-progress` | **PASS** | 已整併於 `CTK-CORE-01-INT-003` 批次交付，`CodeEditorPage` 與 `PracticalLearningPage` 雙向同步。 |
| `CTK-CORE-01-FE-006` | Student & Teacher Dashboard Core Learning Metrics Integration | P0 | 儀表板學生學習成效與教師班級學生成績列表串接真實後端 API | **PASS** | 已整併於 `CTK-CORE-01-INT-004` 批次交付，學生、教師與管理端三端儀表板串接完成。 |

---

## 六、安全與權限類任務 (SEC — Security)

| 任務代號 | 任務名稱 | 優先等級 | 負責範疇 | 目前狀態 | 備註說明 |
|---|---|:---:|---|:---:|---|
| `CTK-CORE-01-SEC-001` | Exam Attempt & Progress IDOR Ownership Enforcement Audit | P0 | 嚴格審查所有測驗與進度端點，強制僅能存取本人或授課教師管轄之資料 | **PASS** | 已整併於 `CTK-CORE-01-INT-004` 批次交付，IDOR 越權與欄位偽造防護 100% 驗證。 |
| `CTK-CORE-01-SEC-002` | Anti-Cheating & Exam Anti-Tampering Security Review | P0 | 審查交卷作答時間合理性、重複交卷阻斷與伺服器端唯一防護 | `PROPOSED` | 依賴 BE-003。 |
| `CTK-CORE-01-SEC-003` | Sensitive Data Redaction & Student Privacy Audit | P0 | 審查日誌與 API 回傳，確保學生個資、帳號機敏資訊均經去敏化處理 | `PROPOSED` | 橫跨全模組。 |

---

## 七、測試與品質驗證類任務 (TEST — Testing)

| 任務代號 | 任務名稱 | 優先等級 | 負責範疇 | 目前狀態 | 備註說明 |
|---|---|:---:|---|:---:|---|
| `CTK-CORE-01-TEST-001` | Question Bank & Exam Generation Unit Test Suite | P0 | 撰寫 80 題分層抽題分佈、題號唯一性與題型校驗之單元測試 | `PROPOSED` | 依賴 BE-002。 |
| `CTK-CORE-01-TEST-002` | Server-Side Scoring & Answer Snapshot Integrity Integration Tests | P0 | 撰寫交卷算分、單題配分權重與快照解耦防篡改之資料庫整合測試 | `PROPOSED` | 依賴 BE-003。 |
| `CTK-CORE-01-TEST-003` | Database Disaster Recovery & Scripted Backup/Restore Drill | P0 | 執行資料庫實體備份、毀損模擬與冷熱還原演練，確認資料無損 | `PROPOSED` | 依賴 DB-003。 |

---

## 八、2026-12-13 比賽衝刺垂直整合批次 (Vertical Slices — CORE-FIRST & DEADLINE-FIRST)

依據 2026-11-25《COMPETITION DEADLINE ACCELERATION RULES》，本專案不再過度拆分相互等待的微型任務，而是在 2026-12-13 比賽展示日前，將資料庫、後端、前端、測試與驗收整合成五大端到端垂直整合批次（P0 核心）：

| 批次代號 | 垂直整合任務名稱 | 涵蓋範疇 (DB + BE + FE + TEST) | 目標交付日期 | 目前狀態 |
|---|---|---|:---:|:---:|
| `CTK-CORE-01-INT-001` | **Batch 1: 官方學科題庫端對端學習與練習系統** | 605 題 Seed 寫入本機隔離庫 + `/api/questions` & `/api/certifications` + `TheoryPracticePage` 真實 API 串接 + 篩選刷題流程 + 整合測試 | 2026-11-28 | **PASS** |
| `CTK-CORE-01-INT-002` | **Batch 2: 80 題分層抽題模擬考與錯題本生命週期** | `/api/exams/generate` (4 工作項目抽題) + `/api/exam-attempts/:id/submit` (伺服器唯一算分快照) + 錯題本狀態機 + `MockExamPage` 串接 + 防作弊測試 | 2026-12-02 | **PASS** |
| `CTK-CORE-01-INT-003` | **Batch 3: 五大官方術科題組學習與沙盒代碼保存** | 104301~05 官方術科題組基礎資料 + `/api/practical-progress` + 步驟檢核與代碼快照持久化 + 沙盒編輯器串接 + 測試 | 2026-12-06 | **PASS** |
| `CTK-CORE-01-INT-004` | **Batch 4: 學生學習歷程與教師班級管理展示流程** | 學習成效進度 API + 教師班級成效儀表板 + `StudentDashboardPage` & `TeacherDashboardPage` 真實數據串接 + 角色權限隔離 (RBAC) 測試 | 2026-12-10 | **PASS** |
| `CTK-CORE-01-INT-005` | **Batch 5: 比賽展示總體驗收、資安回歸與備份還原演練** | 全流程端對端驗收 + 跨平台/RWD 視覺巡檢 + 備份完整性查核 + 比賽展示腳本與測試證據報告封裝 | 2026-11-25 | **PASS** |
| `CTK-CORE-01-INT-005-R` | **Batch 5-R: 獨立資料庫災難備份還原演練** | 建立獨立目標庫 `ctk_core01_int005_restore_verify` + 還原 20261125120830 備份 + 20 項跨庫深層比對 (37表/605題/5術科/0孤兒) + 原始 Scratch DB 100% 完好未覆蓋 | 2026-11-25 | **PASS** |
| `INT-005-R 補充稽核` | **Batch 5-R-Audit: 還原權限溯源、RLS 範圍查核與回歸測試** | 清查所有 GRANT/RLS 操作 100% 僅限目標還原庫 + 原始 Scratch DB 唯讀查核 + 還原庫權限報告 + 修改後 DB-003 單元測試 (12/12) 與離線測試套件 (336/336) 全數通過 | 2026-11-25 | **PASS** |
| `CTK-CORE-01-INT-006` | **Batch 6: 學生學習數據中心與錯題閉環** | 研讀時長真實追蹤 + 17300 四大工作項目進度動態核算 + 錯題本狀態機流轉 + 學習歷程頁面整合 | 2026-11-26 | **PASS** |
| `CTK-CORE-01-INT-007-A` | **Batch 7-A: 弱點診斷核心架構設計** | V2.2 弱點指數 (WI) 加權演算法 + 複合水線快照儲存契約 + 兩階段排序演算法設計審查 | 2026-11-26 | **PASS** |
| `CTK-CORE-01-INT-007-B` | **Batch 7-B: 弱點核心運算與快照服務** | Read-Through 快取 + Single-Flight 併發合併 + 10s 冷卻防刷 + 21 項單元與整合測試 | 2026-11-26 | **CLOSED / PASS** |
| `CTK-CORE-01-INT-007-C` | **Batch 7-C: 弱點診斷前端整合** | Layer 8 合約型別 + 原生 SVG 四軸雷達圖 + 四考科卡片 + 閉環推薦卡 + 14 項整合測試 | 2026-11-27 | **CLOSED / PASS** |
| `CTK-CORE-01-INT-007-C-REMEDIATION` | **Batch 7-C 修正: 瑕疵清理、RWD 驗證與正式結案** | 清理檔案結尾空白行 (ISS-007C-01) + 修正文件路由筆誤 (ISS-007C-02) + 抽離純函數優化冷卻與防抖分離 (ISS-007C-03) + 圖例與維度說明拋光 (ISS-007C-04) + Chrome CDP 10 解析度實機驗證全數 0px 溢出 | 2026-11-27 | **PASS** |
| `CTK-CORE-01-INT-008-A` | **Batch 8-A: 模考歷程與考科成長分析規格設計** | 資料來源與就緒度查核 + API 與前端契約草案 + 12 項測試計畫書 (Option A 決策) | 2026-11-27 | **DESIGN COMPLETE** |
| `CTK-CORE-01-INT-008-B` | **Batch 8-B: 模考歷史與考科成長分析後端實作** | `GET /api/student/exam-history` + `GET /api/student/exam-growth-analytics` + Session 隔離 + 12 項測試通過 (全後端 391/391 PASS) | 2026-11-27 | **PASS** |
| `CTK-CORE-01-INT-008-C` | **Batch 8-C: 模考歷程與考科成長前端整合** | 原生 SVG 趨勢折線圖 + 四大考科消長卡片 + KPI 歷程清單與分頁篩選 + Chrome CDP 10 視口實機 0px 溢出 | 2026-11-27 | **PASS WITH OBSERVATIONS** |
| `CTK-CORE-01-INT-009-A` | **Batch 9-A: 術科沙盒自動評測規格與安全架構設計** | 5 大題組資產對照矩陣 + 三維狀態解耦 + DOMParser 免腳本優先 + Stateless MVP 語意分離 + 19 類測試計畫 | 2026-11-29 | **DESIGN COMPLETE (R2.1 FINAL DECISION)** |
| `CTK-CORE-01-INT-009-B-01` | **Batch 9-B-01: 靜態 DOMParser 評測引擎實作** | DOMParser AST 解析核心 + 4 大策略 + 10 大安全限制 (2MB/100規/500ms節流/零JS執行/ReDoS防護) + 13 項測試通過 (獨立稽核核定 PASS WITH OBSERVATIONS) | 2026-11-29 | **PASS WITH OBSERVATIONS** |
| `CTK-CORE-01-INT-009-B-01-GOVERNANCE-CLOSURE` | **B-01 治理文件一致性校正** | 正則 250 字元限制對齊 + 500ms 提交頻率冷卻澄清 + 七大稽核項目核對 + 4 項 OBSERVATION 全數保留 | 2026-11-29 | **PASS / CLOSED** |
| `CTK-CORE-01-INT-009-B-02` | **Batch 9-B-02: 官方五大題組測資規則庫整合** | 五大題組 35 條官方規則 100% 可追溯 + 4 大策略 + 引擎選擇器群組強化 + 15 項測試通過 | 2026-11-29 | **PASS WITH OBSERVATIONS** |
| `CTK-CORE-01-INT-009-B-03` | **Batch 9-B-03: 前端沙盒評測執行整合** | 雙觸發按鈕 + 500ms 節流鎖定 + 多檔案隔離評測 + PracticalEvaluationModal (得分/診斷/繁中指引/RWD) + 11 項整合測試通過 (全後端 430/430 PASS) + 獨立驗收通過 (3 項 OBSERVATION) | 2026-11-29 | **PASS WITH OBSERVATIONS** |
| `CTK-CORE-01-INT-009-B-04` | **Batch 9-B-04: 術科評測觀察事項修正與 RWD 實機驗證** | Chrome CDP 10 視口實測 0px 溢出 (OBS-01) + 嚴格首頁防禦 INSUFFICIENT_DATA 攔截 (OBS-02) + 人工覆核狀態獨立渲染 (OBS-03) + 13 項整合測試 (全後端 432/432 PASS) | 2026-11-29 | **CLOSED / PASS WITH OBSERVATIONS** |
| `CTK-CORE-01-INT-009-B-05` | **Batch 9-B-05: 術科沙盒評測系統整體整合驗收** | 五大官方題組端到端評測 + 三維解耦狀態機 + Chrome CDP 10 視口實測索引 + 全後端 432 項測試 PASS + 前端生產封裝 | 2026-11-29 | **CLOSED / PASS WITH OBSERVATIONS** |
| `CTK-CORE-01-INT-010-A` | **Batch 10-A: 核心平台總體驗收規格設計** | 六大 E2E 流程貫穿對照 + Demo/Real API 狀態表 + OBS-009B04-01 前置修復條件 + 10 視口 RWD 驗收標準 + 16 項測試案例矩陣 | 2026-11-30 | **DESIGN COMPLETE** |
| `CTK-CORE-01-INT-010-B` | **Batch 10-B: 核心平台總體驗收與全站導覽貫穿** | OBS-009B04-01 修復 (10 視口 0px 溢出結案) + 16 項 E2E 整合測試 (16/16 PASS) + 448 項全量測試 PASS + 前端生產封裝 (0 TS errors) | 2026-11-30 | **CLOSED / PASS WITH OBSERVATIONS** |
| `CTK-CORE-01-INT-010-B-POST-AUDIT` | **Batch 10-B: Git 同步與驗收證據獨立查核** | Git 雙向校驗 (HEAD 與 origin/develop 完全一致於 207a54a) + 6 大檔案與 RWD 截圖逐項查核 + PG17 80題/160快照關聯實證 | 2026-11-30 | **PASS** |
| `CTK-CORE-01-ASSIGNMENT-FINAL` | **Sprint: 班級作業功能最終整合驗證與缺口補齊** | PG17 資料庫持久化與 XOR 檢查約束 + 學員測驗歷程回寫 + 教師繳交名冊 API 與彈窗 + 10 視口 Chrome CDP 0px 溢出 RWD 實測 + 35 套件 467 項測試 PASS | 2026-11-30 | **PASS** |
| `CTK-CORE-01-FULL-WEBSITE-AUDIT` | **Sprint: 全站正式上線前完整檢查與修復** | 註冊連線失敗根本原因修復 + 學習者與教育者審核晉升全鏈路驗證 + 11 項資安防禦 + 全站頁面盤點 + 10 視口 50 張真機截圖 0px 溢出 + 35 套件 467 項測試 PASS | 2026-11-30 | **FUNCTIONAL PASS / TECHNICAL PASS (PROD BLOCKED)** |

---

## 九、登記簿治理狀態與專案進度小結 (2026-11-25 每日結案)

### 1. 正式進度指標分項紀錄 (嚴格分開紀錄，絕不混用)

| 進度項目 | 正式紀錄 | 說明備註 |
|---|:---:|---|
| **CTK-CORE-01 INT 批次** | **7／7 PASS (INT-001~007 全系列)** | 前七大垂直整合衝刺批次全數通過 |
| **INT-007-B** | **CLOSED / PASS** | 弱點診斷核心運算與快照服務獨立驗收通過 |
| **INT-007-C** | **CLOSED / PASS** | 弱點診斷前端整合獨立驗收與缺陷修復全數通過 |
| **INT-007-C-REMEDIATION** | **PASS** | 4 項缺陷消除、10 視口 RWD 實機通過、379 項測試通過 |
| **INT-008-A** | **DESIGN COMPLETE** | 模考歷程與考科成長分析規格設計、資料就緒度與測試計畫 (Option A) |
| **INT-008-B** | **PASS** | 後端實作完成 (Option A 零 Schema 變更)，全後端 391/391 測試通過，獨立稽核 PASS |
| **INT-008-C** | **CLOSED / PASS WITH OBSERVATIONS** | 前端整合實作完成 (雙組件 + SVG 折線圖 + 考科消長 + 10 視口 CDP 0px 溢出)，獨立驗收審查通過 (3 項 OBSERVATION) |
| **INT-009-A** | **DESIGN COMPLETE (R2.1 FINAL DECISION)** | 術科沙盒自動評測與 DOM 檢驗規格設計 R2.1 最終補正完成，確立 DOMParser 優先與進度語意分離，採納 Option A Stateless MVP，待 PO 審查實作授權 |
| **INT-009-B-01** | **PASS WITH OBSERVATIONS** | 靜態 DOMParser 評測引擎核心實作完成，10 大安全限制、4 大策略與 13 項測試全數通過，獨立稽核核定 PASS WITH OBSERVATIONS (4 項觀察事項已登錄) |
| **B-01-GOVERNANCE-CLOSURE** | **PASS / CLOSED** | 治理文件事實校正完成：正則長度 250 字元對齊、500ms 提交頻率冷卻澄清、七大稽核項目核對、4 項 OBSERVATION 全數保留 |
| **INT-009-B-02** | **PASS WITH OBSERVATIONS** | 官方五大題組 35 條評測規則庫實作與核心引擎整合完成，獨立驗收通過 (4 項 OBSERVATION 已登錄) |
| **INT-009-B-03** | **PASS WITH OBSERVATIONS** | 前端沙盒評測執行介面整合完成，雙觸發點 + 診斷彈窗 + 500ms 節流防連點 + 多檔案隔離評測，11 項整合測試與 430 項全量回歸全數通過，獨立驗收通過 (3 項 OBSERVATION 已登錄) |
| **INT-009-B-04** | **CLOSED / PASS WITH OBSERVATIONS** | 觀察事項修正獨立驗收通過：CDP 10 視口 0px 溢出實證 (OBS-01 消除) + 首頁缺失 INSUFFICIENT_DATA 阻斷 (OBS-02 消除) + 人工覆核四態獨立渲染 (OBS-03 消除) + 432 項測試重現通過 (登錄 OBS-009B04-01 底層背景溢出備查) |
| **INT-009-B-05** | **CLOSED / PASS WITH OBSERVATIONS** | 整體整合驗收核定通過：五大官方題組 35 條規則端到端驗證通過、評測視窗與三維解耦狀態機協同運作無誤、10 視口 RWD 實測確實驗證 (9 項未關閉觀察事項持續列管追蹤) |
| **INT-010-A** | **DESIGN COMPLETE** | 核心平台端到端總體驗收規格設計完成，產出 E2E 驗收契約、16 項測試案例與 OBS-009B04-01 前置修復規格 |
| **INT-010-B** | **CLOSED / PASS WITH OBSERVATIONS** | 核心平台端到端總體驗收與全站導覽貫穿實作完成，OBS-009B04-01 結案 (10 視口 0px 溢出)、16 項 E2E 案例全數通過、全後端 448 項測試 100% 通過、前端 Build 0 錯誤 |
| **INT-010-B-POST-AUDIT** | **PASS** | Git 同步狀態與驗收證據獨立查核通過，確認 207a54a 遠端與本機一致、160 快照與 2 次交卷精確對應、int005 帳號背景釐清 |
| **INT-005-R** | **PASS** | 獨立資料庫災難備份還原演練驗收通過 |
| **INT-005-R 補充稽核** | **PASS** | 權限操作溯源、原始庫唯讀保護與修改後回歸全數通過 |
| **CTK-CORE-01 加權完成率** | **尚未正式核算** | 待全專案需求盤點後依權重公式精確核算 |
| **原始專案整體基準** | **49.166860% LOCKED** | 既有進度基準凍結鎖定，未經正式審查不得擅改 |
| **原始 P10 階段** | **8.00%** | 既有 P10 階段進度基準 |
| **Master Wave** | **UNKNOWN，待核實** | 待整體 Roadmap 統整後確認 |
| **Preview Batch** | **UNKNOWN，待核實** | 待預覽環境重新對齊後確認 |

> [!NOTE]
> **重要宣告：** INT-001~INT-007 全系列完工僅代表已核准批次進度，絕不代表整個 CTK-CORE-01 核心平台已全數完工。INT-007-C 已正式達到 CLOSED / PASS，已具備進入下一批次（INT-008 或彩排前置）條件。

### 2. 任務狀態總結
- **已完成任務 (PASS / CLOSED)：** 16 項 (`DISC-001`, `PLAN-001`, `DB-001`, `DB-002`, `DB-003`, `DB-004`, `BE-006`, `BE-007`, `FE-005`, `FE-006`, `SEC-001`, `INT-001`～`INT-006`, `INT-007-A`, `INT-007-B`, `INT-007-C`, `INT-007-C-REMEDIATION`, `INT-005-R`, `INT-005-R 補充稽核`)。
- **有條件通過待修正任務 (CONDITIONAL PASS)：** **0 項**。
- **明日排定修正任務 (PENDING)：** **0 項**。
- **預先標記 PASS 數量：** **0 項（嚴格遵守治理守則）**。
- **任務代號重複數量：** **0 項（各分類獨立編號且唯一）**。

### 3. 2026-11-26 垂直整合第六批次成果紀錄 (CTK-CORE-01-INT-006)

- **任務代號：** `CTK-CORE-01-INT-006`
- **任務名稱：** 學生學習數據中心、研讀時長追蹤、工作項目進度與錯題本閉環整合
- **治理狀態：** **PASS (100% 通過驗收)**
- **交付與驗收詳情：**
  - **INT-006-A (研讀時長真實追蹤)：** 實作 `POST /api/student/study-time`（防溢位 1~7200s、原子累加）與 `GET /api/student/study-time`（總時長、7 日分佈、模組拆解）；前端自訂 Hook `useStudyTimer` 追蹤活躍標籤並非同步回報。
  - **INT-006-B (四大工作項目動態進度)：** 串接官方 17300 考科四項工作項目（236, 233, 71, 65 題，全量 605 題），動態核算答題數與掌握度，徹底拔除硬編碼假數值。
  - **INT-006-C (錯題本閉環)：** 實作 `POST /api/wrong-questions/record`，刷題與模考答錯自動收錄至 PostgreSQL 錯題本；流轉狀態機（UNRESOLVED → REVIEWING → 2連對 MASTERED 攻克）。
  - **INT-006-D (學習歷程頁面整合)：** 全面重構 `LearningProgressPage.tsx`，支援骨架載入、空狀態、錯誤重試與在線即時複習核分 Modal。
  - **安全與測試指標：**
    - `int006-student-analytics-and-wrong-questions.test.ts`：7/7 測試 PASS (含 IDOR 防禦)。
    - `int006-live-verification.ts`：PostgreSQL 17 容器實體驗證 100% 通過。
    - 後端離線全量測試：27 個檔案、343 個測試案例全數 PASS。
    - 前端 Vite Production Build 0 錯誤通過 (2.29s)。
  - **詳細報告：** [CTK_CORE_01_INT_006_FINAL_ACCEPTANCE_REPORT.md](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/quality/CTK_CORE_01_INT_006_FINAL_ACCEPTANCE_REPORT.md)。

### 5. 2026-11-28 垂直整合第八批次成果紀錄 (CTK-CORE-01-INT-008 全系列)

- **INT-008-A (模考歷程與考科消長規格設計)：** **DESIGN COMPLETE**
  - 交付文件：`CTK_CORE_01_INT_008A_SPECIFICATION.md`、`CTK_CORE_01_INT_008A_INDEPENDENT_AUDIT.md`。
- **INT-008-B (後端歷程聚合服務實作)：** **PASS**
  - 交付模組：`examHistory.service.ts`、`examHistory.schema.ts`、`student.controller.ts`。
  - 核心機制：Option A 零 Schema 變更、聚合運算、全離線 391 項測試 PASS。
- **INT-008-C (前端模考歷程視覺化與消長分析)：** **CLOSED / PASS WITH OBSERVATIONS**
  - 交付組件：`ExamHistoryTable.tsx`、`SubjectGrowthTrendChart.tsx` (純原生 SVG 折線圖)。
  - 驗收數據：10 視口 CDP 0px 溢出、3 項 OBSERVATION 登錄結案。

### 6. 2026-11-29 垂直整合第九批次成果紀錄 (CTK-CORE-01-INT-009 術科自動評測)

- **INT-009-A (術科沙盒自動評測與 DOM 檢驗規格設計)：** **DESIGN COMPLETE (R2.1 FINAL DECISION)**
  - 交付文件：`CTK_CORE_01_INT_009A_EVALUATION_SPECIFICATION.md`、`CTK_CORE_01_INT_009A_SECURITY_REVIEW.md`。
- **INT-009-B-01 (靜態 DOMParser 核心評測引擎)：** **PASS WITH OBSERVATIONS (GOVERNANCE CLOSED)**
  - 交付模組：`frontend/src/utils/staticEvaluationEngine.ts`。
  - 測試套件：`backend/tests/static-evaluation-engine.test.ts` (13/13 PASS)。
  - 治理結案：`CTK_CORE_01_INT_009B_01_GOVERNANCE_CLOSURE_REPORT.md` (正則 250 字元與 500ms 冷卻對齊)。
- **INT-009-B-02 (官方術科評測規則庫實作與核心引擎整合)：** **PASS WITH OBSERVATIONS**
  - 交付模組：`frontend/src/data/officialPracticalRules.ts` (1010 行，五大題組共 35 條官方規則 100% 可追溯)。
  - 引擎強化：`staticEvaluationEngine.ts` 增援選擇器群組（逗號分隔複合選擇器）。
  - 測試套件：`backend/tests/official-practical-rules.test.ts` (15/15 PASS)。
  - 回歸測試：全後端 32 套件 / 419 項測試 100% 通過、前端 Build 成功通過。
  - 交付報告：[CTK_CORE_01_INT_009B_02_IMPLEMENTATION_REPORT.md](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/quality/CTK_CORE_01_INT_009B_02_IMPLEMENTATION_REPORT.md)。
  - 獨立驗收：[CTK_CORE_01_INT_009B_02_INDEPENDENT_AUDIT_REPORT.md](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/quality/CTK_CORE_01_INT_009B_02_INDEPENDENT_AUDIT_REPORT.md) (PASS WITH OBSERVATIONS，4 項觀察事項已登錄)。
- **INT-009-B-03 (術科沙盒評測前端整合)：** **PASS WITH OBSERVATIONS**
  - 交付組件：`frontend/src/components/practical/PracticalEvaluationModal.tsx`（評測診斷彈窗，含得分、狀態徽章、重大缺陷警示、繁體中文改善指引、規則多維度篩選與展開抽屜）。
  - 沙盒整合：`frontend/src/pages/student/practical/PracticalSandboxPage.tsx`（頂端操作列與編輯器右上工具列雙觸發點、500ms 節流冷卻與並行鎖定、多檔案入口 index.html 隔離評測）。
  - 測試套件：`backend/tests/sandbox-evaluation-frontend-integration.test.ts`（11/11 PASS，涵蓋五大題組正向滿分、致命與文字不符負向案例、INSUFFICIENT_DATA 零分防禦、2MB 錯誤攔截、節流保護與隔離性）。
  - 回歸測試：全後端 33 套件 / 430 項測試 100% 通過、前端 Build 生產封裝成功通過（0 TS errors）、git diff 零缺陷。
  - 交付報告：[CTK_CORE_01_INT_009B_03_IMPLEMENTATION_REPORT.md](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/quality/CTK_CORE_01_INT_009B_03_IMPLEMENTATION_REPORT.md)。
  - 獨立驗收：[CTK_CORE_01_INT_009B_03_INDEPENDENT_AUDIT_REPORT.md](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/quality/CTK_CORE_01_INT_009B_03_INDEPENDENT_AUDIT_REPORT.md) (PASS WITH OBSERVATIONS，3 項觀察事項已登錄追蹤)。
- **INT-009-B-04 (觀察事項修正與 RWD 實機驗證)：** **CLOSED / PASS WITH OBSERVATIONS**
  - 觀察事項修復：
    - `OBS-009B03-01`：以真實 Headless Chrome 158.0.8127.38 CDP 於 10 種解析度（320px～1920px）實機驗證，確認評測彈窗容器全數 **0px 溢出**，產出 10 張截圖與度量 JSON（OBS-01 已消除）。
    - `OBS-009B03-02`：在 `PracticalSandboxPage.tsx` 消除子檔案退避，落實首頁檔案缺失阻斷，安全回傳 `INSUFFICIENT_DATA` (0分與明確缺口提示)（OBS-02 已消除）。
    - `OBS-009B03-03`：在 `PracticalEvaluationModal.tsx` 完成 `manualReviewStatus` 四態獨立徽章與待覆核橫幅渲染，與 `verdict` 完全解耦（OBS-03 已消除）。
  - 整合與回歸測試：
    - `sandbox-evaluation-frontend-integration.test.ts` 擴充至 13 項測試全數通過（新增 OBS-02 與 OBS-03 案例）。
    - 全後端離線測試 33 套件 / 432 項測試 100% 通過（耗時 3.99s）。
    - 前端 Vite Production Build 成功通過（0 TS errors，2.19s）。
    - `git diff --check` 零缺陷通過。
  - 交付報告：[CTK_CORE_01_INT_009B_04_IMPLEMENTATION_REPORT.md](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/quality/CTK_CORE_01_INT_009B_04_IMPLEMENTATION_REPORT.md)。
  - 獨立驗收：[CTK_CORE_01_INT_009B_04_INDEPENDENT_AUDIT_REPORT.md](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/quality/CTK_CORE_01_INT_009B_04_INDEPENDENT_AUDIT_REPORT.md) (PASS WITH OBSERVATIONS，OBS-009B04-01 登錄追蹤)。
- **INT-009-B-05 (術科沙盒評測系統整體整合驗收)：** **CLOSED / PASS WITH OBSERVATIONS**
  - 整合驗收成果：
    - 五大官方題組（104301～104305）共 35 條規則端到端評測 100% 正確分流與執行。
    - 評測引擎（DOMParser 靜態巡檢）、沙盒雙觸發點、診斷彈窗、人工覆核四態解耦狀態機無縫協同。
    - Chrome CDP 10 種解析度實機量測資料真實保留，彈窗容器全數 0px 溢出。
    - 全後端離線測試 33 套件 / 432 項測試 100% 通過（耗時 4.04s），前端生產封裝 0 TS errors (2.16s)。
    - 9 項歷史與前台未關閉觀察事項（含 OBS-009B04-01）全數完整登錄列管。
  - INT-009-B 階段狀態：子任務 5/5 全數完工（100% 子任務完工）。
  - 交付報告：[CTK_CORE_01_INT_009B_05_INTEGRATION_ACCEPTANCE_REPORT.md](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/quality/CTK_CORE_01_INT_009B_05_INTEGRATION_ACCEPTANCE_REPORT.md)。


- **CTK-CORE-01-DAILY-CLOSE-20261129 (2026-11-29 每日收尾｜GitHub 全檔同步與 Render 正式部署)**：**COMPLETE**
  - 同步與發布範疇：
    - GitHub develop 分支推播：Commit 4d888ce8c9145b926baddb581309cf50fa6484d0。
    - GitHub main 分支合併：PR #1 成功合併，最新 Commit 499222168fcbaabfb10207173edbd96228d431b。
    - Render Production 部署：code-to-know-web 於 2026-11-29 14:24:17 UTC 自動完成建置部署（HTTP 200 OK，包含最新評測代碼）。
  - 品質與測試驗收：41 項術科測試、432 項後端離線測試 100% 綠燈通過，前端 Production Build 0 TS errors。
  - 交付收尾報告：[DAILY_WRAP_UP_DEPLOYMENT_2026-11-29.md](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/quality/DAILY_WRAP_UP_DEPLOYMENT_2026-11-29.md)。

### 7. 2026-11-30 垂直整合第十批次規格設計成果 (CTK-CORE-01-INT-010-A)

- **任務代號：** CTK-CORE-01-INT-010-A
- **任務名稱：** 核心平台端到端總體驗收規格設計
- **治理狀態：** **DESIGN COMPLETE**
- **交付與設計詳情：**
  - **六大 E2E 流程貫穿：** 首頁與三端身分驗證、官方學科 605 題練習、80 題隨機分層抽題（31+31+9+9）模擬測驗、學習數據中心（研讀時長心跳、WI 弱點指數、模考成長趨勢）、術科沙盒 5 大題組 35 條官方規則自動評測、教師與管理員平台。
  - **Demo Mode 與 Real API 雙軌區分：** 明確界定 11 項 Real API 模組、2 項 Prototype 模組（教師作業指派 70%、AI 智慧教練對話後端 NOT_IMPLEMENTED）與 1 項 Blocked（雲端正式庫連線 AUTH-03）。
  - **OBS-009B04-01 前置修復要求：** 明確訂定 PracticalSandboxPage.tsx 在 < 880px 切換單欄全寬與分頁標籤、限制外層最大寬度之技術規格，作為 INT-010-B 啟動前置條件。
  - **跨平台 RWD 十視口標準：** 320px～1920px 全視口水平溢出 0px 驗收門檻。
  - **16 項 E2E 測試案例矩陣：** 包含預期輸出、錯誤注入、IDOR 權限防禦與防作弊重複交卷攔截。
  - **正式交付文件：** [CTK_CORE_01_INT_010A_E2E_ACCEPTANCE_SPECIFICATION.md](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/quality/CTK_CORE_01_INT_010A_E2E_ACCEPTANCE_SPECIFICATION.md)。

### 8. 2026-11-30 垂直整合第十批次總體驗收成果 (CTK-CORE-01-INT-010-B)

- **任務代號：** CTK-CORE-01-INT-010-B
- **任務名稱：** 核心平台端到端總體驗收與全站導覽貫穿實作
- **治理狀態：** **CLOSED / PASS WITH OBSERVATIONS**
- **交付與執行詳情：**
  - **OBS-009B04-01 前置修復與 Chrome CDP 10 視口實機量測：**
    - 徹底重構 `PracticalSandboxPage.tsx`，修正預設 1024px 視口寬度，調整頂部工具列 flex-wrap 與最小欄寬，並引入 `< 880px` 單欄堆疊與視圖切換器（`.mobile-pane-switcher`），解決水平溢出問題。
    - 透過本機 Chrome CDP (Headless Chrome 158) 對 320px、360px、375px、390px、430px、768px、1024px、1280px、1440px、1920px 進行 10 視口實測。
    - 評測彈窗內部與底層沙盒頁面在 10 視口全數達到 **0px 水平溢出**，10 張全頁截圖與量測 JSON 均已保存於 `docs/quality/rwd-evidence/practical-eval/`。歷史觀察事項 `OBS-009B04-01` 正式消除結案 (**CLOSED**)。
  - **16 項端到端整合測試套件 (`int010-e2e-integration.test.ts`)：**
    - TC-E2E-001 ～ TC-E2E-016 共 16 項 E2E 測試案例全數 100% 綠燈通過（耗時 109ms）。
    - 涵蓋：三端身分驗證與 Session 派發、未登入 401 攔截、學生越權存取管理員端點 403 阻擋、17300 官方題庫 605 題（236/233/71/65）完整性檢核、學科練習錯題寫入與去重、80 題隨機分層抽題（31+31+9+9）與答案防洩漏、伺服器端精確計分（64*1.25=80.0 及格判別）、防作弊重複交卷 400 阻擋、研讀時長心跳累加、弱點診斷單飛快取、模考歷程趨勢分析、術科沙盒缺失 index.html 拒絕評測、>2MB 截斷安全防護、五大題組 35 條官方規則與人工覆核四態解耦、教師班級代碼防 IDOR 越權查詢、管理員審批教師晉升等核心業務閉環。
  - **全套件回歸測試與實機資料庫驗證：**
    - 後端離線測試 34 套件 / 448 項測試 100% 通過（耗時 3.95s）。
    - 前端 Vite Production Build 成功通過（0 TS errors，耗時 2.40s）。
    - 本機隔離資料庫真實度量驗證（PostgreSQL 17，確認 605 題真實入庫與最新交卷紀錄）。
  - **觀察事項狀態：**
    - `OBS-009B04-01`：**CLOSED**（0px 溢出通過 10 視口實測）。
    - 其餘 8 項系統級觀察事項（如 AUTH-03 雲端 Supabase 連線受阻、弱點分析未達 5 次模考預設值等）維持列管。
  - **正式驗收報告：** [CTK_CORE_01_INT_010B_E2E_ACCEPTANCE_REPORT.md](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/quality/CTK_CORE_01_INT_010B_E2E_ACCEPTANCE_REPORT.md)。

### 9. 2026-11-30 垂直整合第十批次獨立查核成果 (CTK-CORE-01-INT-010-B-POST-AUDIT)

- **任務代號：** CTK-CORE-01-INT-010-B-POST-AUDIT
- **任務名稱：** Git 同步狀態與驗收證據獨立查核
- **治理狀態：** **PASS**
- **查核詳情：**
  - **Git 狀態與 Commit 雙向校驗：**
    - 本機 `HEAD` 與遠端 `origin/develop` 均對齊於 `207a54a`（100% 同步，0 超前 0 落後）。
    - 查證 Commit `207a54a` 確實收錄 15 個檔案（包含 16 項 E2E 測試、PracticalSandboxPage RWD 修復、10 張全解析度實測截圖與 JSON、驗收報告）。
  - **六項文件與證據逐項查核：**
    - 5 項核心檔案已在 `origin/develop` 完整就緒且與本機 100% 吻合。
    - `verify_pg17_sandbox.ts` 為本機新查核工具，待後續批次統一納入追蹤。
  - **資料庫 160 筆答題快照深層驗證：**
    - 實機 SQL 證實 160 筆 `ExamAnswerSnapshot` 精確隸屬於 2 筆已交卷 `ExamAttempt`（每筆各 80 題，題號 1~80，答對 60 題得分 75.0 分），外鍵孤兒數 0 筆。
  - **歷史 `int005` 連線錯誤背景釐清：**
    - 確立係因容器帳號 `codetoknow_restore` 需對應獨立 Secret 檔案之安全設定所致，非系統缺陷，現已全面驗證通過。
  - **正式查核報告：** [CTK_CORE_01_INT_010B_POST_AUDIT_REPORT.md](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/quality/CTK_CORE_01_INT_010B_POST_AUDIT_REPORT.md)。

### 10. 2026-11-30 核心功能全面完成衝刺成果 (CTK-CORE-01-SPRINT-01)

- **任務代號：** CTK-CORE-01-SPRINT-01
- **任務名稱：** 核心功能全面完成衝刺（班級作業垂直整合與展示驗收）
- **治理狀態：** **CLOSED / PASS**
- **衝刺詳情：**
  - **策略正式調整：** 全面切換為「CORE COMPLETION FIRST（核心功能完成優先）」，垂直整合資料庫、後端路由、審計防禦、API 與前端雙端互動，全力衝刺 2026-12-13 競賽報告。
  - **班級作業垂直整合 (ClassAssignment Vertical Slice)：**
    - 後端模型開通：實作 `POST /api/classrooms/:id/assignments`、`GET /api/classrooms/:id/assignments`、`DELETE /api/classrooms/:id/assignments/:assignmentId` 及 `GET /api/student/my-assignments`。
    - 權限與審計防禦：班級擁有者專屬指派與撤銷權限（非擁有者與學員 403 阻擋），寫入 `CLASS_ASSIGNMENT_CREATED` 與 `CLASS_ASSIGNMENT_DELETED` 結構化審計日誌。
    - 權限矩陣更新：`ownership.ts` 將 `ClassAssignment` 自 `NOT_IMPLEMENTED` 晉升為 `IMPLEMENTED`。
    - 教師端介面：`TeacherDashboardPage.tsx` 開闢專屬「班級作業與檢定指派」分頁標籤，支援班級切換、表單指派（學科模考/術科題組、及格門檻、截止時限）、作業列表與安全撤銷。
    - 學生端介面：`StudentDashboardPage.tsx` 整合 `studentApi.getMyAssignments()`，專屬任務卡片呈現各班作業、及格門檻與一鍵測驗/實作導引按鈕。
  - **測試套件與前端建置驗證：**
    - 新增 `classroom-assignments.test.ts` 共 14 項專屬測試全數綠燈通過。
    - 後端離線測試總數躍升至 **35 套件 / 462 項測試 100% 通過 (4.32s)**。
    - 前端 Vite Production Build 成功通過（0 TS errors, 2.18s）。
    - `git diff --check` 通過（0 格式與換行錯誤）。
  - **真實瀏覽器截圖與零溢出實測 (Chrome CDP 158)：**
    - 教師端作業管理畫面：`sprint_teacher_assignments.png` (1440x950, overflowX: 0px)。
    - 學生端任務卡片畫面：`sprint_student_assignments.png` (1440x1050, overflowX: 0px)。
  - **正式驗收報告：** [CTK_CORE_01_SPRINT_COMPLETION_REPORT.md](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/quality/CTK_CORE_01_SPRINT_COMPLETION_REPORT.md)。

### 11. 2026-11-30 班級作業功能最終整合驗證與缺口補齊 (CTK-CORE-01-ASSIGNMENT-FINAL)

- **任務代號：** CTK-CORE-01-ASSIGNMENT-FINAL
- **任務名稱：** 班級作業功能最終整合驗證與缺口補齊（ClassAssignment End-to-End Final Integration & Defect Closure）
- **治理狀態：** **CLOSED / PASS**
- **整合驗證詳情：**
  - **資料庫真實持久化與 XOR 約束發現：**
    - 於本機 PostgreSQL 17 沙盒（`127.0.0.1:5433`）執行實機驗證。
    - 驗證 `ClassAssignment` 結構、外鍵、5 大索引（`_pkey`, `_classId_idx`, `_examPaperId_idx`, `_practicalTaskId_idx`, `_deadline_idx`）。
    - 發現資料庫 Check Constraint：`ClassAssignment_target_xor_check: CHECK ((num_nonnulls("examPaperId", "practicalTaskId") = 1))`。
    - 於後端服務層完成自動互斥清理與預設題組/試卷注入，徹底根除 PostgreSQL 23514 約束違規。
    - 完成完整 CRUD 與級聯刪除驗證，殘留筆數為 0。
  - **學員完成歷程與教師繳交名冊 API：**
    - 實作 `GET /api/classrooms/:id/assignments/:assignmentId/submissions`，限制班級擁有者教師與管理員存取（非擁有者 403 阻擋）。
    - 動態比對學員最新 `ExamAttempt`（`MOCK_EXAM`）或 `PracticalProgress`（`PRACTICAL_TASK`），自動判定及格狀態與分數回寫。
    - 學生端 `GET /api/student/my-assignments` 動態攜帶 `submission: { isCompleted, score, isPassed, submittedAt }`。
  - **雙端 UI 互動與名冊彈窗：**
    - 教師端儀表板顯示班級完成人數比率，點擊「繳交名冊」開啟 `SubmissionsModal` 查核全體學員繳交狀況與得分。
    - 學生端儀表板依完成狀況渲染綠色「已完成」徽章與得分，或黃色「待完成」徽章與一鍵測驗按鈕。
  - **10 視口 Chrome CDP 真機 RWD 實測：**
    - 覆蓋 320px、360px、375px、390px、430px、768px、1024px、1280px、1440px、1920px。
    - 教師端名冊彈窗水平溢出量 10/10 均為 **0px**。
    - 學生端與教師端頁面水平溢出量 10/10 均為 **0px**。
    - 產出 20 張實測截圖與 `rwd_assignment_results.json` 數據證據檔。
  - **自動化測試、建置與資安審計：**
    - 專屬測試套件 `classroom-assignments.test.ts` 增擴至 19 項測試全數 PASS。
    - 後端離線全量測試：**35 個測試套件、467 項測試全數綠燈 PASS (4.18s)**。
    - 前端生產封裝 `npm --prefix frontend run build` 成功通過（0 TypeScript errors, 2.20s）。
    - `git diff --check` 通過。
  - **正式驗收報告：** [CTK_CORE_01_CLASS_ASSIGNMENT_FINAL_ACCEPTANCE.md](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/quality/CTK_CORE_01_CLASS_ASSIGNMENT_FINAL_ACCEPTANCE.md)。

### 12. 2026-11-30 全站正式上線前完整檢查與修復 (CTK-CORE-01-FULL-WEBSITE-AUDIT)

- **任務代號：** CTK-CORE-01-FULL-WEBSITE-AUDIT
- **任務名稱：** 全站正式上線前完整檢查與修復（Full Website Production Readiness & System Health Audit）
- **治理狀態：** **FUNCTIONAL PASS / TECHNICAL PASS (PRODUCTION BLOCKED DUE TO AUTH-03)**
- **全面修復與稽核詳情：**
  - **註冊「無法連線至伺服器」五大根本原因查明與根治：**
    1. 後端服務未常駐監聽：重新啟動 Express 常駐後端。
    2. API Base URL 預設 fallback 為 4000 埠遭遇第三方背景行程 `LicenseMan`（PID: 4908）佔用衝突：修正 `api.ts` 導向正確的 4001 埠。
    3. 本機 5432 開發庫 Schema 漂移：執行 `prisma db push` 補齊 `WrongQuestionRecord` 遺漏之 4 欄位與索引。
    4. 基礎資料缺失：執行 `sync_data_to_dev.ts`，將官方 17300 證照、4 工作項目、605 題題目、2420 個選項、5 術科題組、71 步驟及全真試卷完整同步至開發庫。
    5. 身分驗證速率限制過嚴：調優 `rate-limiter.ts`，本機開發容許 500 次/15分鐘，生產環境維持嚴格 10 次限制。
    6. Vite 代理配置：`vite.config.ts` 補齊 `/api` proxy 轉發至 4001 埠。
  - **學習者全流程實測：** 註冊（201 Created）-> 資料庫 User 表持久化 -> STUDENT 角色分配 -> 登入（200 OK）-> 進入學生中心儀表板（200 OK）。
  - **教育者審核與晉升全流程實測：** 註冊一般帳號 -> 403 阻斷未審核存取 -> 提交教師身分申請（201 Created, PENDING）-> 管理員後台審查核准（200 OK）-> 資料庫交易自動提權 TEACHER 角色 -> 進入教師中心（200 OK）-> 建立班級（201 Created, 生成邀請碼 `YSAETQ7H`）。
  - **帳號安全邊界檢驗 (11/11 PASS)：** CSRF 防禦、無效郵件阻斷、弱密碼檢核、空白欄位、重複帳號 409、密碼錯誤 401、訪客阻斷 401、學生越權管理端 403、個人資料更新、登出 Session 註銷、忘記密碼端點全數通過。
  - **全站 10 視口 Chrome CDP 真機 RWD 實測 (10/10 PASS, 0px 溢出)：**
    - 涵蓋首頁、註冊彈窗、登入彈窗、學生儀表板、教師儀表板。
    - 產出 50 張實測截圖與 `rwd_readiness_audit_results.json` 數據證據檔。
  - **自動化測試與前端封裝：**
    - 後端離線全量測試：35 套件、467 項測試 100% 通過（3.84s）。
    - 前端生產封裝：`npm --prefix frontend run build` 0 TypeScript 錯誤（2.48s）。
    - `git diff --check` 通過。
  - **正式上線三維判定：**
    - 功能面：**FUNCTIONAL PASS**。
    - 技術面：**TECHNICAL PASS**。
    - 正式環境面：**BLOCKED**（嚴格遵守 AUTH-03，禁止未經正式授權存取 Supabase Production 正式庫）。
  - **正式報告：** [CTK_CORE_01_FULL_WEBSITE_PRODUCTION_READINESS_AUDIT.md](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/quality/CTK_CORE_01_FULL_WEBSITE_PRODUCTION_READINESS_AUDIT.md)。

### 13. 2026-11-30 全站註冊功能瀏覽器真機驗收與環境隔離查核 (CTK-CORE-01-FULL-WEBSITE-FINAL-VERIFY / AUTH-REGISTRATION-FINAL-CONNECTIVITY)

- **任務代號：** CTK-CORE-01-FULL-WEBSITE-FINAL-VERIFY / AUTH-REGISTRATION-FINAL-CONNECTIVITY
- **任務名稱：** 註冊系統最終連線診斷與修復（Registration Connectivity Final Repair & Multi-Role Verification）
- **WAVE：** FULL WEBSITE COMPLETION
- **BATCH：** REGISTRATION CONNECTIVITY FINAL REPAIR
- **治理狀態：** **LOCAL PASS / TECHNICAL PASS (PRODUCTION BLOCKED DUE TO AUTH-03)**
- **核心診斷與修復實證：**
  - **註冊連線失敗五大根本原因確立與根除：**
    1. **本機 API URL 衝突：** 前端預設 fallback `'http://localhost:4000/api'` 遭遇 Windows 第三方服務 `LicenseMan`（PID: 4908）佔用 TCP 4000 埠導致 TCP Reset。已修正 fallback 為 4001 埠並配置 Vite `/api` proxy。
    2. **後端服務常駐：** 確認 Express 背景守護行程穩定常駐於 4001 埠，健康檢查端點 `GET /api/health` 持續回傳 200 OK 及 2ms 資料庫延遲。
    3. **開發資料庫結構同步：** 本機 5432 開發庫（`code_to_know`）執行 `prisma db push` 補正 Phase 6 `WrongQuestionRecord` 缺失之 4 個欄位，杜絕學生儀表板載入 500 錯誤。
    4. **前端錯誤攔截器優化：** 修正 `frontend/src/services/api.ts`，不再將 404、500 或非 JSON（HTML）回應誤判為 `NETWORK_ERROR`，精準區分真實斷線與 HTTP 狀態碼錯誤。
    5. **正式環境無後端之重大架構限制：** 查明 Render 線上目前僅部署了前端 Static Site（`code-to-know-web`），**未曾部署後端 Web Service（`code-to-know-api`）**。此為線上正式站註冊報錯之決定性根因。
  - **Chrome CDP 真機 15 步全流程操作驗收 (15/15 PASS, 100%)：**
    1. 首頁載入正常（204/401 訪客心跳識別）。
    2. 點擊「註冊」即時展開 AuthModal 對話框。
    3. 表單即時驗證反饋（未填或格式錯誤即刻顯示「請輸入正確格式的電子郵件」紅色警告框）。
    4. 學習者註冊表單完整輸入（姓名、Email、密碼，雙向綁定）。
    5. 提交註冊並自動登入（201 Created + 200 Login，Modal 顯示成功提示並同步狀態）。
    6. 學生中心儀表板（`#student`）完整渲染學員名稱、學習概況、錯題庫與個人作業（200 OK）。
    7. 頁面重新整理（F5 Reload）Session 持久化（200 OK，無「請先登入」阻擋）。
    8. 瀏覽器介面登出成功（清除 Cookie 與 Session）。
    9. 註冊帳號重新登入驗證（200 OK）。
    10. 教育者身分切換與註冊（切換「我是教育者」分頁，顯示說明並註冊帳號）。
    11. 未審核存取教師專區（`#teacher`）防護（RBAC 依 STUDENT 角色安全阻斷，展示資格申請表單）。
    12. 提交教師資格申請單（201 Created, PENDING 狀態入庫）。
    13. 管理員後台審核核准（200 OK，原子交易晉升 TEACHER 角色）。
    14. 教師重新整理頁面解鎖教師中心儀表板（`GET /api/auth/me` 200 TEACHER，完整解鎖教學班級與學生管理）。
    15. 教師建立教學班級成功（201 Created，生成 8 碼加入代碼）。
  - **控制台與網路審查：**
    - 瀏覽器控制台錯誤：**0 筆**（無任何未捕捉例外或 React Runtime 警告）。
    - 追蹤之 API 網路請求：**38 次**（包含 CSRF Token 握手、身分認證心跳、註冊、登入、後台查詢、審核與班級建立，全數 200/201 正常響應）。
  - **環境隔離審計（AUTH-03 嚴格合規）：**
    - 開發進入點：前端 `http://localhost:3000`（Vite Proxy `/api`）與後端 `http://localhost:4001` 正常隔離。
    - 資料庫連線：完全限定於本機 Docker PostgreSQL 5432 / 5433，未連接或修改 Supabase Production。
    - 正式 Render 網站：維持於 `main` 分支歷史版本 `f38036a`，未經授權不得觸動生產部署。
  - **10 Viewport RWD 真機排版：** 50 張截圖橫向溢出全數 **0px**。
  - **自動化測試與代碼建置：**
    - 後端離線測試：**35 個測試套件、467 項測試 100% 通過（3.85s）**。
    - 前端生產編譯：`tsc && vite build` **0 TypeScript 錯誤（2.15s）**。
    - `git diff --check`：**0 格式錯誤**。
  - **正式驗收報告：** [CTK_CORE_01_FINAL_BROWSER_REGISTRATION_VERIFICATION.md](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/quality/CTK_CORE_01_FINAL_BROWSER_REGISTRATION_VERIFICATION.md)。

### 14. 2026-11-30 Render Staging 部署規格最終安全補正與驗證 (CTK-CORE-01-RENDER-STAGING-PREFLIGHT-FINAL-REVIEW)

- **任務代號：** CTK-CORE-01-RENDER-STAGING-PREFLIGHT-FINAL-REVIEW
- **任務名稱：** Render Staging 部署規格最終安全補正與代碼驗證（Render Staging Preflight Final Review & Security Hardening）
- **WAVE：** FULL WEBSITE COMPLETION
- **BATCH：** RENDER API DEPLOYMENT PREPARATION
- **治理狀態：** **PASS / PREFLIGHT REVIEW COMPLETE (CODE & SPEC HARMONIZED)**
- **前置準備與架構成果：**
  - **三項服務架構藍圖定案：**
    1. 服務 A (Render PostgreSQL)：獨立測試庫 `code-to-know-staging-db`（嚴禁連線 Supabase Production，無真實個資）。
    2. 服務 B (Render Web Service)：後端 Express API `code-to-know-api`（Node.js, PORT 10000, 監聽 `GET /api/health`）。
    3. 服務 C (Render Static Site)：前端靜態站 `code-to-know-web`（注入 `VITE_API_URL`，關閉 `VITE_DEMO_MODE`）。
  - **跨網域 Cookie & PSL 關鍵排障規範：**
    - 查明 `onrender.com` 位於 Public Suffix List，跨子網域（web 至 api）必須採用 Host-Only Cookie（`COOKIE_DOMAIN` 留空）與 `SameSite=None; Secure`。
    - 後端已擴充支援 `COOKIE_SAME_SITE` 環境變數（預設 `lax`，Staging 可配置為 `none`）。
  - **PostgreSQL TLS 憑證驗證補正（W-02 規範）：**
    - `resolveProductionSslConfig()` 擴充 Render 主機辨識，使用 Node.js 系統 Mozilla Root CAs 進行標準驗證（`rejectUnauthorized: true`），無須自簽憑證。
    - 嚴格禁止 `rejectUnauthorized: false`，維持 Supabase 與 Render 全域防範中間人攻擊之最高強度。
  - **資料庫白名單分流（W-03 規範）：**
    - `validateCloudRuntimeDatabaseUrl()` 與 `validateMigrationDatabaseUrl()` 新增 `isRenderDatabaseDomain()` 判斷，接受 `*.render.com` 與 `dpg-*` 主機。
    - Supabase 生產連線防護 100% 留存，無降級風險。
  - **Prisma Schema Drift 與 Seed 安全程序（CWD=backend）：**
    - 確立在 `backend` 工作目錄下執行 `npx prisma db push` 初始化 37 張資料表（消除 `backend/backend` 路徑重複缺陷）。
    - 確立 5 階段 Seed 播種：Roles -> 605 題題庫 -> 5 術科題組 -> 初始管理員帳號 -> 連線驗證，具備完整冪等性。
  - **自動化測試與本機建置驗收：**
    - 後端離線全量測試：**35 個測試套件、476 項測試 100% 通過（0 失敗）**。
    - 資料庫安全與 TLS 測試：**85 項測試全部綠燈通過**。
    - 後端生產編譯：`tsc` 成功產出 `dist/server.js`。
    - 前端生產編譯：`tsc && vite build` **0 TypeScript 錯誤（2.25s）**。
    - 健康檢查實機驗證：`/api/health` 回傳 HTTP 200 與即時連線指標。
  - **正式藍圖與規格報告：** [RENDER_STAGING_DEPLOYMENT_BLUEPRINT.md](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/RENDER_STAGING_DEPLOYMENT_BLUEPRINT.md)。

### 15. 2026-12-01 Render Staging 實作前最終除錯、費用核對與自動化驗收工具整備 (CTK-CORE-01-RENDER-STAGING-IMPLEMENTATION-AND-REGISTRATION-RECOVERY)

- **任務代號：** CTK-CORE-01-RENDER-STAGING-IMPLEMENTATION-AND-REGISTRATION-RECOVERY
- **任務名稱：** Render Staging 實作整備與雲端註冊流程恢復準備（Render Staging Implementation Readiness & Registration Recovery）
- **WAVE：** FULL WEBSITE COMPLETION
- **BATCH：** RENDER API DEPLOYMENT PREPARATION
- **治理狀態：** **IN_PROGRESS (PRE-FLIGHT & CODE READY / AWAITING USER RENDER DASHBOARD PROVISIONING)**
- **本次完成項目：**
  - **Render 費用與免費額度確認：** 確認 Hobby Workspace（\$0/月）下 PostgreSQL Free（256 MB RAM / 1 GB SSD / 30 天到期）、Web Service Free（512 MB RAM / 750 小時/月 / 15 分鐘休眠 / 無 Render Shell 與 Pre-Deploy Command）、Static Site Free（\$0）均無需先啟用付費方案。
  - **5 項實作前致命缺陷修復：**
    1. `backend/src/app.ts` 於 production 模式新增 `app.set('trust proxy', 1)`，避免 Render 反向代理觸發 `express-rate-limit` v7 誤判 IP 鎖死全站註冊與登入。
    2. `backend/src/config/db-validation.ts` 新增 `validateSeedDatabaseUrl()`（硬性阻斷所有 Supabase 網域以落實 AUTH-03），升級 `seed-theory-questions.ts` 與 `seed-practical-tasks.ts` 支援 `--execute --use-database-url`（並於 `package.json` 新增 `seed:theory:staging` 與 `seed:practical:staging`）。
    3. 釐清 Render Internal（自簽憑證）與 External（Render 託管 TLS）差異，確認 Staging `DATABASE_URL` 使用 External URL + `?sslmode=require` 以全程維持 `rejectUnauthorized: true`。
    4. 移除 `backend/.env.example` 與藍圖中未被程式碼讀取的 `COOKIE_SECRET`、`JWT_SECRET`，校正 Session Cookie 名稱為實際值 `code_to_know_session`。
    5. 新增零硬編碼機密之雲端部署驗收腳本 `backend/scripts/verify-staging-deployment.ts`（`npm run verify:staging`），並已於本機編譯版 `node dist/server.js` 實測通過 9/9 項（Health, CORS, CSRF Cookie/攔截, 學習者註冊/登入/Session/登出, 教育者資格申請）。
  - **自動化測試與建置結果：**
    - 後端離線測試：**35 個測試套件、480 項測試 100% 通過**（`db-config-safety.test.ts` 80 項通過）。
    - 後端建置：`tsc` 0 錯誤；前端建置：`tsc && vite build` 0 錯誤（4.96s）。
    - 學科/術科 Seed Dry-Run：605 題 / 2,420 選項、5 術科題組 / 71 步驟均 100% 驗證通過。
- **尚未完成項目（需使用者於 Render Dashboard 確認費用並建立雲端資源）：**
  - 於 Render Dashboard 建立 Free PostgreSQL (`code-to-know-staging-db`) 與 Free Web Service (`code-to-know-api`)。
  - 對新建 Staging PostgreSQL 執行 `prisma db push`、Seed 與 `create-admin.ts`。
  - 更新 Render Static Site (`code-to-know-web`) 環境變數 `VITE_API_URL` / `VITE_DEMO_MODE=false` 並重新部署。
  - 對線上 `https://code-to-know-api.onrender.com` 與 `https://code-to-know-web.onrender.com` 執行真機驗收與教師審核實測。
- **操作手冊：** [RENDER_STAGING_DEPLOYMENT_BLUEPRINT.md](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/RENDER_STAGING_DEPLOYMENT_BLUEPRINT.md)。

### 16. 2026-12-01 Render Staging 與正式網站嚴格隔離修正 (CTK-CORE-01-STAGING-PRODUCTION-ISOLATION-FIX)

- **任務代號：** CTK-CORE-01-STAGING-PRODUCTION-ISOLATION-FIX
- **任務名稱：** Render Staging 與正式網站隔離修正（Staging-Production Isolation Fix）
- **WAVE：** FULL WEBSITE COMPLETION
- **BATCH：** RENDER API DEPLOYMENT PREPARATION
- **治理狀態：** **PASS (ISOLATION SPEC & GUARDRAILS COMPLETE / CLOUD STAGING PROVISIONING PENDING USER ACTION)**
- **隔離修正成果：**
  1. **保留正式網站零異動：** 既有 Render Static Site `code-to-know-web`（`https://code-to-know-web.onrender.com`）維持使用 `main` 分支，絕不修改分支、環境變數或部署設定。
  2. **規劃獨立 Staging 三層服務（全套 Free \$0/月，分支 `develop`）：**
     - Staging 前端：`code-to-know-staging-web`（`https://code-to-know-staging-web.onrender.com`，Branch: `develop`，`VITE_API_URL=https://code-to-know-staging-api.onrender.com/api`，`VITE_DEMO_MODE=false`）。
     - Staging 後端：`code-to-know-staging-api`（`https://code-to-know-staging-api.onrender.com`，Branch: `develop`，`CORS_ORIGIN` 與 `FRONTEND_URL` 均鎖定 `https://code-to-know-staging-web.onrender.com`）。
     - Staging 資料庫：`code-to-know-staging-db`（Render PostgreSQL Free，30 天短期測試專用，嚴禁存放正式或重要個人資料；AUTH-03 硬性阻斷 Supabase Production）。
  3. **自動化驗收隔離防護：** 更新 `backend/scripts/verify-staging-deployment.ts` 預設指向 `https://code-to-know-staging-web.onrender.com` 並新增 `[ISOLATION GUARD]` 禁止誤以正式站 Origin `https://code-to-know-web.onrender.com` 執行 Staging 寫入測試。
  4. **文件全面同步：** 同步更新 `docs/RENDER_STAGING_DEPLOYMENT_BLUEPRINT.md`、`docs/quality/RENDER_STAGING_DEPLOYMENT_BLUEPRINT.md`、`frontend/.env.example` 及本任務登記簿。
- **操作手冊：** [RENDER_STAGING_DEPLOYMENT_BLUEPRINT.md](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/RENDER_STAGING_DEPLOYMENT_BLUEPRINT.md)。

### 17. 2026-12-01 獨立 Supabase Staging 專案隔離程式碼實作 (CTK-CORE-01-SUPABASE-STAGING-PROJECT-ISOLATION-IMPLEMENTATION)

- **任務代號：** CTK-CORE-01-SUPABASE-STAGING-PROJECT-ISOLATION-IMPLEMENTATION
- **任務名稱：** 獨立 Supabase Staging 專案隔離程式碼支援與安全測試（Supabase Staging Project Isolation Implementation）
- **WAVE：** FULL WEBSITE COMPLETION
- **BATCH：** SUPABASE STAGING ARCHITECTURE
- **治理狀態：** **PASS (CODE & UNIT TESTS COMPLETE / CLOUD STAGING PROJECT NOT YET CREATED)**
- **本次實作成果：**
  1. **獨立 Staging Ref 隔離閘門：** 於 `backend/src/config/db-validation.ts` 與 `backend/src/config/env.ts` 新增 `STAGING_SUPABASE_PROJECT_REF` 與 `STAGING_SUPABASE_POOLER_HOST` 專用設定。嚴格分離 Staging 與 Production 白名單；若將 Production Ref (`ypibmyfxfhsyfdwxprpi`) 填入 Staging 環境變數或於 Staging 模式下連線/遷移 Production Ref，立即拋錯阻斷（AUTH-03）。
  2. **Seed 腳本永久阻斷 Production Ref：** 升級 `validateSeedDatabaseUrl()`、`seed-theory-questions.ts` 與 `seed-practical-tasks.ts`，在任何條件下永久禁止對 `ypibmyfxfhsyfdwxprpi` 寫入；僅當明確配置 `STAGING_SUPABASE_PROJECT_REF` 且啟用 SSL 時放行獨立 Staging Supabase，並強制以 `prod-supabase-ca.crt`（`rejectUnauthorized: true`）建立 TLS 連線。
  3. **共用無副作用 Root CA 模組：** 抽離 `backend/src/config/supabase-ca.ts`，供 `database.ts` 與獨立 Seed 腳本共用同一份官方 Root CA 校驗邏輯，絕不降低任何 TLS、RLS 或最小權限安全要求。
  4. **安全單元測試擴充：** `db-config-safety.test.ts` 新增 10 項 Supabase Staging 隔離與 Production 阻斷測試（`STG-01 ~ STG-10`，共 90 項通過）；`database-ssl-config.test.ts` 新增 `TLS-10`（共 10 項通過）。
  5. **藍圖與文件同步：** 更新兩份 `RENDER_STAGING_DEPLOYMENT_BLUEPRINT.md`、`backend/.env.example` 及本任務登記簿，改採單一 Supabase 技術棧（`code-to-know-staging` Free \$0/月），保留 `code-to-know-web`（`main`）與 `code-to-know-prod` 零異動。
- **操作手冊：** [RENDER_STAGING_DEPLOYMENT_BLUEPRINT.md](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/RENDER_STAGING_DEPLOYMENT_BLUEPRINT.md)。

### 18. 2026-12-01 Staging 雲端就緒與獨立安全審查 (CTK-CORE-01-STAGING-CLOUD-READINESS-AND-SECURITY-AUDIT)

- **任務代號：** CTK-CORE-01-STAGING-CLOUD-READINESS-AND-SECURITY-AUDIT
- **任務名稱：** Staging 雲端就緒與獨立安全審查（Staging Cloud Readiness & Independent Security Audit）
- **WAVE：** FULL WEBSITE COMPLETION
- **BATCH：** SUPABASE STAGING ARCHITECTURE
- **治理狀態：** **CONDITIONAL GO (PRE-FLIGHT AUDIT & HARDENING COMPLETE / CLOUD PROVISIONING NOT YET EXECUTED)**
- **獨立安全審查發現與修復成果：**
  1. **推翻 `BYPASSRLS` 改採 `NOBYPASSRLS` + 顯式逐表 RLS 政策：** 獨立審查指出 `BYPASSRLS` 違反最小權限且 Hosted Supabase `postgres` 非原生 SUPERUSER 具建立失敗風險。已實作 [`scripts/database/supabase_staging_least_privilege_rls.sql`](file:///c:/Users/user/Documents/CODE-TO-KNOW/scripts/database/supabase_staging_least_privilege_rls.sql)，轉移 37 表與 `AnnouncementStatus` Enum 所有權至 `migration_admin`、設定 `ALTER DEFAULT PRIVILEGES FOR ROLE migration_admin`、`REVOKE ALL` 撤銷 `PUBLIC`/`anon`/`authenticated` 權限，並於本機 PG17.11 交易回滾實測通過（`runtime_visible_questions=605`、`AUDIT_UPD/DEL/TRC_BLOCKED=t`、`PRISMA_MIG_BLOCKED=t`、`leftover_test_roles=0`）。
  2. **修補 7 欄位 + 1 索引 Prisma Schema Drift：** 新增冪等遷移 [`backend/prisma/migrations/20261201000000_sync_exam_practical_wrongquestion_fields/migration.sql`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/prisma/migrations/20261201000000_sync_exam_practical_wrongquestion_fields/migration.sql)，讓 `prisma migrate deploy` 與 `schema.prisma` 100% 一致。
  3. **收緊 Staging Seed 角色最小權限：** `validateSeedDatabaseUrl()` 嚴格禁止 `postgres` 超級使用者用於 Supabase Staging Seed（新增 `STG-11` 單元測試通過）。
  4. **產出獨立安全審查報告：** [`CTK_CORE_01_STAGING_CLOUD_READINESS_AND_SECURITY_AUDIT.md`](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/quality/CTK_CORE_01_STAGING_CLOUD_READINESS_AND_SECURITY_AUDIT.md)。
- **操作手冊：** [RENDER_STAGING_DEPLOYMENT_BLUEPRINT.md](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/RENDER_STAGING_DEPLOYMENT_BLUEPRINT.md)。

### 19. 2026-12-01 獨立 Supabase Staging 雲端初始化前置整備 (CTK-CORE-01-STAGING-CLOUD-INITIALIZATION)

- **任務代號：** CTK-CORE-01-STAGING-CLOUD-INITIALIZATION
- **任務名稱：** 獨立 Supabase Staging 雲端初始化準備與自動化驗證工具建立（Supabase Staging Cloud Initialization）
- **WAVE：** FULL WEBSITE COMPLETION
- **BATCH：** SUPABASE STAGING ARCHITECTURE
- **治理狀態：** **IN_PROGRESS (PRE-EXECUTION CHECKLIST & VERIFIER READY / AWAITING USER SUPABASE DASHBOARD CREATION)**
- **本次完成前置檢查與工具：**
  1. **Migration / RLS / Seed 順序與權限複檢：** 捕獲並修補兩項實機執行細節——(a) `npx prisma migrate deploy` 搭配 `sslmode=verify-full` 須明確傳遞 `sslrootcert=certs/prod-supabase-ca.crt` 與 `PGSSLROOTCERT`；(b) `prisma/seed.ts` 與 `create-admin.ts` 在 `NODE_ENV=production` 需於 PowerShell 工作階段記憶體補齊 `CORS_ORIGIN`、`FRONTEND_URL` 與暫時性 `SESSION_SECRET` 以維持 `env.ts` 嚴格檢核不降級。
  2. **建立零機密雲端資料庫驗收腳本：** 新增 `backend/scripts/verify-supabase-staging-db.ts`（`npm run verify:staging:db`），連線後自動檢核 8 大項目（`DB-01 ~ DB-08`：連線角色、`NOBYPASSRLS`、全表 RLS、7 欄位 + 1 索引、`AuditLog` 靜態 ACL + RLS、`anon`/`authenticated` 撤權、`AuditLog` 回滾防篡改實測、605 題與 5 術科題組筆數），輸出零密碼與零連線字串。
- **尚未完成（等待使用者於 Supabase Dashboard 建立專案並提供非機密設定）：**
  - 於 Supabase Dashboard 建立獨立 `code-to-know-staging`（Free \$0/月）並回報非機密 `<STAGING_REF>` 與 `<STAGING_POOLER_HOST>`（不含密碼）。
  - 於獨立 Staging 執行 Migration、[`supabase_staging_least_privilege_rls.sql`](file:///c:/Users/user/Documents/CODE-TO-KNOW/scripts/database/supabase_staging_least_privilege_rls.sql)、Seed 與 `npm run verify:staging:db`。
- **操作手冊：** [RENDER_STAGING_DEPLOYMENT_BLUEPRINT.md](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/RENDER_STAGING_DEPLOYMENT_BLUEPRINT.md)。

### 20. 2026-12-01 完整網站功能收尾、P0 越權修復與 Staging 上線總整備 (CTK-CORE-01-FULL-STAGING-IMPLEMENTATION-AND-FINAL-ACCEPTANCE)

- **任務代號：** CTK-CORE-01-FULL-STAGING-IMPLEMENTATION-AND-FINAL-ACCEPTANCE
- **任務名稱：** 完整網站建置與 Staging 上線總執行（Full Staging Implementation & Final Acceptance）
- **WAVE：** FULL WEBSITE COMPLETION
- **BATCH：** STAGING DATABASE + BACKEND + FRONTEND + DEPLOYMENT
- **治理狀態：** **IN_PROGRESS (ALL LOCAL CODE, SECURITY FIXES, FEATURE COMPLETIONS & DOCS COMPLETE / CLOUD DASHBOARD PROVISIONING NEEDS USER ACTION)**
- **本次完成項目：**
  1. **修補 P0 重大越權漏洞（`x-user-id` 標頭偽冒）：** 修正 `backend/src/modules/exams/exam.controller.ts`（影響 `/api/exams`、`/api/wrong-questions`、`/api/practicals`）僅在 `NODE_ENV === 'test'` 允許 `x-user-id`，生產與開發環境全面 Fail-Closed 回傳 `401 UNAUTHENTICATED`，公開目錄改用哨兵 `'__anonymous_guest__'`。
  2. **強化資料庫零 `BYPASSRLS` 與未來新表 RLS 機制：** 於 `scripts/database/supabase_staging_least_privilege_rls.sql` 新增 `anon`/`authenticated` 預設撤權與冪等函式 `public.apply_ctk_staging_rls_policies()`，並於本機 PG17.11 交易回滾實測通過（`rls_enabled_tables=36`、`visible_questions_under_nobypassrls=605`、`leftover_roles=0`）。
  3. **補齊全棧「平台公告管理」模組：** 新增 `backend/src/modules/announcements/`（`/api/announcements` CRUD + RBAC + AuditLog + 防偽冒 `authorId`）、更新 `ownership.ts`、串接 `frontend/src/services/api.ts` 與 `AdminDashboardPage.tsx`「平台公告管理」分頁，新增 `backend/tests/announcements-api.test.ts`。
  4. **集中式測試與建置驗收通過：**
     - 後端離線測試：**36 個測試套件、497 項測試 100% PASS**。
     - 後端建置：`tsc` Exit Code `0`；前端建置：`tsc && vite build` Exit Code `0`（2.41s）；`prisma validate` PASS；Seed Dry-Run PASS。
  5. **產出完整交付報告：**
     - [`FULL_STAGING_IMPLEMENTATION_REPORT.md`](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/quality/FULL_STAGING_IMPLEMENTATION_REPORT.md)
     - [`FULL_STAGING_FINAL_ACCEPTANCE_REPORT.md`](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/quality/FULL_STAGING_FINAL_ACCEPTANCE_REPORT.md)
     - [`FULL_STAGING_DEPLOYMENT_RECORD.md`](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/quality/FULL_STAGING_DEPLOYMENT_RECORD.md)
- **NEEDS USER ACTION（須由使用者於 Dashboard 執行後接續最終雲端 E2E 驗收）：**
  - 建立 Supabase Free `code-to-know-staging` 並執行 Migration / RLS SQL / Seed / `npm run verify:staging:db`。
  - 建立 Render Free `code-to-know-staging-api` 與 `code-to-know-staging-web`（保留正式站 `code-to-know-web` 的 `main` 分支不動）。
  - 回報非機密 Staging URLs 與驗收輸出後，接續執行雲端 API 10 步與網站 12 項真機 E2E 驗收。

### 21. 2026-12-01 全站功能補強收尾（管理員題庫即時 CRUD、全站公告橫幅與雲端前置實查） (CTK-CORE-01-FULL-PROJECT-COMPLETION-AND-CLOUD-LAUNCH)

- **任務代號：** CTK-CORE-01-FULL-PROJECT-COMPLETION-AND-CLOUD-LAUNCH
- **任務名稱：** CODE TO KNOW 全面補強與完整雲端上線（Full Project Completion & Cloud Launch）
- **WAVE：** FULL WEBSITE COMPLETION
- **BATCH：** FULL WEBSITE COMPLETION + CLOUD STAGING LAUNCH
- **治理狀態：** **IN_PROGRESS (ALL WEBSITE CODE GAPS RESOLVED & VERIFIED / CLOUD DASHBOARD PROVISIONING BLOCKED ON USER AUTH & CHROME REMOTE DEBUGGING)**
- **本次補齊之全棧功能：**
  1. **管理員題庫即時管理 API + UI（真實 PostgreSQL CRUD）：**
     - 後端：於 `backend/src/modules/admin/` 新增 `GET/POST/PATCH/DELETE /api/admin/questions`（僅 `ADMIN` 角色可存取、嚴格 Zod 驗證選項與正解一致性、刪除採軟封存 `DEPRECATED` 保留歷史考卷關聯、全數寫入不可竄改 `AuditLog`）。
     - 前端：於 `frontend/src/services/api.ts` 新增 `adminApi.{listQuestions,createQuestion,updateQuestion,archiveQuestion}`，並將 `AdminDashboardPage.tsx`「題庫管理與上架規範 (真實 API)」升級為即時串接 PostgreSQL 之搜尋、工作項目/狀態篩選、分頁、新增補編題目、線上勘誤與上下架封存介面。
     - 測試：新增 `backend/tests/admin-questions-api.test.ts`（6 項測試全數通過）。
  2. **全站公告前台即時顯示（`<AnnouncementBanner />`）：**
     - 新增 `frontend/src/components/AnnouncementBanner.tsx`，掛載於 `HomePage.tsx`（`ALL`）、`StudentDashboardPage.tsx`（`STUDENT`）與 `TeacherDashboardPage.tsx`（`TEACHER`），無公告或離線時平滑隱藏不干擾使用；同步修正 `StudentDashboardPage.tsx` 資料庫徽章文案為「雲端資料庫連線正常」。
  3. **集中最終驗證（僅執行一次）：**
     - `npm --prefix backend run test:offline`：**37 個測試套件、503 項測試 100% PASS（4.49s）**。
     - `npm --prefix backend run build`：`tsc` Exit Code `0`。
     - `npm --prefix frontend run build`：`tsc && vite build` Exit Code `0`（2.49s，1,681 modules）。
     - `npx prisma validate`：PASS；`git diff --check`：Exit Code `0`。
  4. **雲端環境現況實查：** 本機未安裝 `supabase`/`render`/`gh` CLI，且 Chrome 遠端除錯（`DevToolsActivePort`）未啟用，因此雲端 3 項 Free Tier 服務（`code-to-know-staging`、`code-to-know-staging-api`、`code-to-know-staging-web`）誠實維持 `NEEDS USER ACTION`（未預標 PASS，未更動正式站與正式資料庫）。

### 22. 2026-12-01 帳號註冊/Session 延長加固、個人資料修改介面、管理員術科 API 與 Staging 一鍵初始化腳本 (CTK-CORE-01-IMPLEMENT-ALL-AND-ACTIVATE-REGISTRATION-LOGIN)

- **任務代號：** CTK-CORE-01-IMPLEMENT-ALL-AND-ACTIVATE-REGISTRATION-LOGIN
- **任務名稱：** 核心功能實作與雲端正式啟用前置強化（Full Auth, Profile, Admin Practical & Staging Bootstrap）
- **WAVE：** FULL WEBSITE COMPLETION
- **BATCH：** FULL-AUTH-DATABASE-AND-STAGING-LAUNCH
- **治理狀態：** **IN_PROGRESS (ALL CODE IMPLEMENTATIONS & 507 TESTS PASS / CLOUD DASHBOARD CREATION REMAINS `NEEDS USER ACTION`)**
- **本次完成實作：**
  1. **註冊原子化建立 Session 與滑動延長策略：**
     - `backend/src/modules/auth/auth.service.ts` 與 `auth.controller.ts`：`POST /api/auth/register` 於單一資料庫原子交易內建立 `User` + `UserRole(STUDENT)` + `UserProfile` + `EmailVerificationToken` + `Session`，並立即簽發 `HttpOnly` `code_to_know_session` Cookie 與 CSRF Cookie（不回傳 `passwordHash` 或 `sessionToken`）。
     - `backend/src/middleware/authenticate.ts`：新增 7 天滑動延長策略（當剩餘有效期小於 3.5 天時自動延長資料庫 `Session.expiresAt` 並更新 Cookie）。
  2. **嚴格封鎖非 Demo 環境之模擬登入：**
     - `frontend/src/context/AuthContext.tsx`：`loginAsDemo()` 強制檢核 `if (!isDemoMode) return;`。
     - `frontend/src/components/AuthModal.tsx`：當 `VITE_DEMO_MODE=false` 且尚未設定 `VITE_API_URL` 時，移除「一鍵示範學員／教師登入」按鈕，僅顯示誠實的 API 未設定提示。
  3. **學員個人資料修改與密碼變更介面：**
     - 新增 `frontend/src/components/ProfileSettingsModal.tsx` 並串接 `authApi.updateProfile` (`PATCH /api/auth/profile`) 與 `authApi.changePassword` (`POST /api/auth/change-password`)，掛載於 `StudentDashboardPage.tsx`。
  4. **管理員官方五大術科題組即時管理（真實 PostgreSQL API）：**
     - 後端於 `backend/src/modules/admin/` 新增 `GET /api/admin/practicals`、`PATCH /api/admin/practicals/:id`、`PATCH /api/admin/practicals/steps/:stepId`（含 `AuditLog`）。
     - 前端於 `AdminDashboardPage.tsx` 新增「官方五大術科題組即時管理」面板。
  5. **零機密互動式 Staging 初始化腳本：**
     - 新增 `scripts/database/bootstrap-supabase-staging.ps1`（`PS1 Syntax OK`），隱藏輸入密碼、永久阻斷 Production Ref `ypibmyfxfhsyfdwxprpi`、依序執行 Migration、引導 RLS SQL、執行全部 Seed 與 `verify:staging:db`。
  6. **集中最終驗證：**
     - `npm --prefix backend run test:offline`：**38 套件、507 項測試 100% PASS（4.59s）**（含新增 `admin-practicals-and-session-renewal.test.ts` 4/4）。
     - `npm --prefix backend run build` (`tsc`)：Exit Code `0`；`npm --prefix frontend run build` (`tsc && vite build`)：Exit Code `0`（2.72s，1,682 modules）；`npx prisma validate`：PASS；`git diff --check`：Exit Code `0`。
- **尚未完成項目（須使用者完成雲端授權/建立後執行）：**
  - 建立獨立 Supabase Free `code-to-know-staging`（執行 `bootstrap-supabase-staging.ps1`）、建立 Render Free `code-to-know-staging-api` 與 `code-to-know-staging-web`，隨後執行真實雲端註冊/登入/18 項最終 E2E 驗收。

### 23. 2026-12-02 完整雲端部署實查、術科 ID 校驗缺陷修復與 16 項實機 PostgreSQL 三角色 E2E 驗收 (CTK-CORE-01-FULL-STAGING-DEPLOYMENT-AND-ACCEPTANCE)

- **任務代號：** CTK-CORE-01-FULL-STAGING-DEPLOYMENT-AND-ACCEPTANCE
- **任務名稱：** 完整雲端部署與網站功能驗收（Full Staging Deployment & Website Acceptance）
- **WAVE：** FULL WEBSITE COMPLETION
- **BATCH：** FULL STAGING DEPLOYMENT & WEBSITE ACCEPTANCE
- **治理狀態：** **PARTIAL（TASK 01＋本機實機 16 項三角色 E2E 與資安驗收 PASS ／ TASK 02–05 雲端建置與線上 E2E `BLOCKED / NEEDS USER ACTION`）**
- **2026-12-02 實時環境與程式碼驗證成果：**
  1. **三方實時連線實查：** GitHub `develop` 與 `origin/develop` 一致、`main` 未動；正式站 `https://code-to-know-web.onrender.com` 回應 **HTTP 200**；`code-to-know-staging-api` 與 `code-to-know-staging-web` 均回傳 **HTTP 404**（尚未建立）；本機無 `supabase`/`render`/`gh` CLI、無已登入插件，且 Chrome `DevToolsActivePort` 為 `False`。
  2. **實機 E2E 攔截並修復真實缺陷：** 針對編譯版 `backend/dist/server.js` 搭配實機 PostgreSQL 執行 16 項三角色驗收時，發現 `backend/src/modules/admin/admin.schema.ts` 的 `practicalTaskIdParamSchema` 與 `practicalStepIdParamSchema` 誤限制為 UUID，導致正式匯入之術科 ID（`task-1`、`step-task1-a-1`）被拒回傳 HTTP 400。已修正為安全英數連字號白名單 `/^[A-Za-z0-9_-]+$/` 並更新單元測試與重測通過；同步將 `scripts/database/bootstrap-supabase-staging.ps1` 清理為純 ASCII，避免 Windows PowerShell 5.1 編碼問題。
  3. **完整驗證結果：**
     - 後端離線測試：**38 套件 / 507 項測試 100% PASS（7.53s）**。
     - 後端建置（`tsc`）PASS；前端建置（`tsc && vite build`，4.68s，1,682 modules）PASS；`npx prisma validate` PASS。
     - 本機 PG17 (`ctk_core01_db001_scratch`) 核對：`public_tables=37`, `roles=4`, `questions=605`, `options=2420`, `practical_tasks=5`, `practical_steps=71`。
     - 編譯版 Express + 實機 PostgreSQL 三角色（`STUDENT`/`TEACHER`/`ADMIN`）E2E：**16/16 PASS**，測試帳號全數清理完成（`CLEANUP_VERIFY: 605,5,0`）。
- **阻斷與剩餘項目（`BLOCKED / NEEDS USER ACTION`）：**
  - 須由使用者完成 Supabase Free `code-to-know-staging`、Render Free `code-to-know-staging-api` 與 `code-to-know-staging-web` 建立（或開啟 Chrome `chrome://inspect/#remote-debugging` 並登入雙 Dashboard），完成後再執行真實雲端 Staging 驗收，絕不提前標記雲端 PASS。

### 24. 2026-12-02 獨立 Supabase Staging (`jgtmtlrckujfkcyoheqy`) 初始化前置核查與安全驗證器升級 (CTK-CORE-01-SUPABASE-STAGING-INIT)

- **任務代號：** CTK-CORE-01-SUPABASE-STAGING-INIT
- **任務名稱：** 建立並驗證獨立 Supabase Staging 資料庫（`code-to-know-staging` / `jgtmtlrckujfkcyoheqy`）
- **WAVE：** CTK-CORE-01｜Staging Cloud Initialization
- **BATCH：** SUPABASE-STAGING-INIT
- **治理狀態：** **PARTIAL（TASK 1＋腳本/安全驗收升級＋TASK 6 同步 PASS ／ TASK 2–5 雲端實機連線與初始化 `NEEDS USER ACTION`）**
- **2026-12-02 19:05 實測紀錄：**
  1. **專案隔離與網路實測：** 確認 `code-to-know-staging` Ref `jgtmtlrckujfkcyoheqy` ≠ Production Ref `ypibmyfxfhsyfdwxprpi`、`https://jgtmtlrckujfkcyoheqy.supabase.co/rest/v1/` Gateway 在線（HTTP 401）。實測 `db.jgtmtlrckujfkcyoheqy.supabase.co` 僅具 IPv6 `AAAA` 紀錄（`2406:da14:1d4f:7400:89ce:d6f1:c055:70b8`），IPv4 TCP 5432 不可達（`TcpTestSucceeded: False`），確認必須使用 Supabase **Session Pooler Host（Port 5432）** 進行 Migration 與 Runtime 連線。
  2. **腳本與驗證器升級（符合 TASK 4 & TASK 5）：**
     - `scripts/database/bootstrap-supabase-staging.ps1`：新增 `-SchemaOnly` 模式（僅跑 `prisma migrate deploy`、`prisma migrate status`、引導執行 RLS SQL 並以 `verify:staging:db -- --schema-only` 驗收，不自行匯入正式資料或帳號），預設帶入 `jgtmtlrckujfkcyoheqy` 並永久阻斷 `ypibmyfxfhsyfdwxprpi`。
     - `backend/scripts/verify-supabase-staging-db.ts`：新增 `--schema-only` 模式，並強化 `DB-06` 同步驗證 `migration_admin` 表擁有權（≥36 表）與 `public.apply_ctk_staging_rls_policies()` 新表 RLS 同步函式存在性。
  3. **阻斷原因（`NEEDS USER ACTION`）：** 本機未安裝全域 `supabase` CLI 且 `~/.supabase/access-token` 不存在；互動式資料庫密碼（`postgres`、`app_runtime`、`migration_admin`）須由使用者於本機安全終端機與 Supabase SQL Editor 親自輸入，嚴禁貼入對話或寫入 Git。
  4. **Production 保護確認：** `code-to-know-prod` (`ypibmyfxfhsyfdwxprpi`) 與 `main` 分支全程完全未接觸、未修改。

### 25. 2026-12-02 Staging Session Pooler TLS 憑證鏈驗證根因修復 (TLS-001)

- **任務代號：** CTK-CORE-01-TLS-001
- **任務名稱：** 修正 Staging Session Pooler 憑證驗證（排除 `self-signed certificate in certificate chain`）
- **WAVE：** SUPABASE-STAGING-TLS-RECOVERY
- **BATCH：** STAGING DATABASE CERTIFICATE VERIFICATION
- **治理狀態：** **PARTIAL（根因定位、4 處 `node-postgres` 修正、實機 Pooler TLS 握手與 509 項測試 PASS ／ DB-01～DB-08 實機密碼連線驗收待使用者以 `-VerifyOnly -SchemaOnly` 執行）**
- **根因鑑定（實證）：**
  1. 檢驗 `backend/certs/prod-supabase-ca.crt` 確認為有效官方根憑證（`CN=Supabase Root 2021 CA`, `O=Supabase Inc`, 效期 `2021-04-28 ~ 2031-04-26`, `fp256=80:70:25:AD:...:CA:FA`），與 4 座亞洲 Supabase Session Pooler（`aws-0/1-ap-northeast-1`, `aws-0/1-ap-southeast-1`）呈現的憑證鏈完全吻合，以 `rejectUnauthorized: true` + `ca` + RFC 6125 主機名校驗實機握手全數 **PASS**。
  2. 真正根因：`node-postgres` (`pg/lib/connection-parameters.js`) 會於解析 `connectionString` 內的 `?sslmode=verify-full` 後，將明確傳入的 `config.ssl = { rejectUnauthorized: true, ca }` 覆寫為空物件 `{}`（`ca` 遺失），導致 Node.js 退回系統預設 CA 並報 `self-signed certificate in certificate chain`。
- **安全修正內容（零降級，全程維持 `rejectUnauthorized: true` 與主機名驗證）：**
  - `backend/src/config/supabase-ca.ts`：新增 `stripSslQueryParamsForPg()`，僅在 `validateCloudRuntimeDatabaseUrl()` / `validateSeedDatabaseUrl()` 已強制確認 `sslmode=require|verify-ca|verify-full` 後移除 URL 內之 `sslmode` 參數，避免 `pg` 覆寫 `ssl.ca`。
  - 全面套用於 `backend/src/config/database.ts`、`backend/scripts/verify-supabase-staging-db.ts`、`backend/prisma/seed-theory-questions.ts`、`backend/prisma/seed-practical-tasks.ts`。
  - `scripts/database/bootstrap-supabase-staging.ps1`：新增 `-VerifyOnly` 參數（跳過 Migration 與 RLS SQL，不更動資料庫結構或資料），供使用者直接完成 DB-01～DB-08 驗收。
  - `backend/tests/database-ssl-config.test.ts`：新增 `[TLS-11]`、`[TLS-12]` 回歸測試驗證 `pg ConnectionParameters` 保留 `ca`、`rejectUnauthorized: true` 與預設 `checkServerIdentity`。
- **測試結果：** 後端離線測試 **38 套件 / 509 項測試 PASS**（含 `database-ssl-config.test.ts` 12/12）；後端 `tsc` Build PASS；`bootstrap-supabase-staging.ps1` 語法 PASS；實機 `pg.Client` 對 `aws-0-ap-northeast-1.pooler.supabase.com:5432` 嚴格 TLS 握手零憑證錯誤（`TLS_CERT_ERROR_ABSENT=true`）。
- **Production 保護確認：** Production Ref `ypibmyfxfhsyfdwxprpi` 與 `main` 完全未受影響。

### 26. 2026-12-02 Staging `app_runtime` 認證失敗排查與冪等密碼強化 (STAGING-DB-VERIFY-02)

- **任務代號：** CTK-CORE-01-STAGING-DB-VERIFY-02
- **任務名稱：** 修復 `app_runtime` 驗證失敗（`password authentication failed for user "app_runtime"`）
- **治理狀態：** **PARTIAL（根因定位與 3 支腳本加固＋509 項測試＋PG17 回滾實測 PASS ／ 須使用者於 `code-to-know-staging` SQL Editor 執行 `ALTER ROLE app_runtime` 後重跑 `-VerifyOnly -SchemaOnly` 完成 DB-01～DB-08 實機驗收）**
- **查核結果：**
  1. 確認 Staging Session Pooler `aws-1-ap-northeast-1.pooler.supabase.com:5432` **嚴格 TLS 憑證鏈與主機名驗證已實機 PASS**，且 `verify-supabase-staging-db.ts`（`app_runtime.jgtmtlrckujfkcyoheqy`）、`validateCloudRuntimeDatabaseUrl()` 與 `stripSslQueryParamsForPg()` 對特殊字元密碼 URL 編碼往返 100% 精確無損。
  2. 定位 `scripts/database/supabase_staging_least_privilege_rls.sql` 原先使用 `IF NOT EXISTS (...) CREATE ROLE` 且無佔位符防呆：若角色曾以佔位符 `<STRONG_RUNTIME_PASSWORD>` 或舊密碼建立，重複執行時會靜默略過密碼更新。
- **本次修正：**
  - `scripts/database/supabase_staging_least_privilege_rls.sql`：新增佔位符防呆（未替換 `<STRONG_*>` 直接 `RAISE EXCEPTION`）與 `ELSE ALTER ROLE ... WITH LOGIN PASSWORD ... NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS`，確保重複執行必定更新密碼與 `LOGIN` 屬性。
  - `scripts/database/bootstrap-supabase-staging.ps1`：預設 `DefaultPoolerHost` 為 `aws-1-ap-northeast-1.pooler.supabase.com`、清除貼上尾端換行並攔截空白密碼或字面佔位符。
  - `backend/scripts/verify-supabase-staging-db.ts`：於 `28P01` 認證失敗時明確輸出「TLS 已通過、密碼不符」之零機密指引。
- **Production 保護確認：** Production Ref `ypibmyfxfhsyfdwxprpi` 與 `main` 完全未受影響；未執行任何 `DROP`/`TRUNCATE`。

### 27. 2026-12-03 Hosted Supabase 非超管 `ALTER ROLE` 權限修正與一鍵安全密碼重設流程 (STAGING-DB-VERIFY-03)

- **任務代號：** CTK-CORE-01-STAGING-DB-VERIFY-03
- **任務名稱：** 修正 Hosted Supabase 非超管 `NOSUPERUSER` 42501 錯誤、完成 PG17 非超管雙輪實測與 Staging 一鍵安全密碼重設流程
- **WAVE：** STAGING-DB-RECOVERY
- **治理狀態：** **PARTIAL（根因定位、SQL 修正、PG17 非超管雙輪實測、509 項測試、後端建置與 `-ResetRuntimePassword` 工具全數 PASS ／ 雲端 Staging 密碼互動輸入與 DB-01～DB-08 實機輸出待使用者於本機隱藏輸入密碼完成）**
- **根因與修正：**
  1. **根因：** Hosted Supabase `postgres` 為非超管角色（`rolsuper=f, rolcreaterole=t, rolbypassrls=t`），PostgreSQL 16/17 在 `ALTER ROLE` 中只要出現 `NOSUPERUSER` 關鍵字即會強制要求呼叫者具備 `SUPERUSER`，因而拋出 `42501: permission denied to alter role`。
  2. **修正 `scripts/database/supabase_staging_least_privilege_rls.sql`：** 移除 `CREATE ROLE`/`ALTER ROLE` 中的 `NOSUPERUSER`，動態依呼叫者 `rolbypassrls` 附加 `NOBYPASSRLS`，並於區塊尾端加入強制最小權限斷言（確認 `migration_admin` 與 `app_runtime` 皆 `rolsuper=f, rolcreatedb=f, rolcreaterole=f, rolcanlogin=t, rolbypassrls=f`），並改用 `GRANT migration_admin TO current_user`。
  3. **新增零機密 Staging 專用重設工具：** 新增 `backend/scripts/reset-staging-app-runtime-password.ts` 與 `bootstrap-supabase-staging.ps1 -ResetRuntimePassword` 參數，於嚴格 TLS（`rejectUnauthorized=true` + `prod-supabase-ca.crt`）下自動查核 `current_user`/`pg_roles`/`pg_auth_members`、以免 `NOSUPERUSER` 語法更新 `app_runtime` 密碼、清除 `postgres` 連線字串後立即執行 `verify:staging:db -- --schema-only`。
- **實測結果：**
  - 本機 PG17.11 模擬 Hosted Supabase 非超管 `sim_supa_postgres` 雙輪執行（Run 1 `CREATE ROLE` + Run 2 `ALTER ROLE` 輪換密碼）：`RUN_1_OK`、`RUN_2_IDEMPOTENT_ALTER_OK`、`36/36` 資料表啟用 RLS 且由 `migration_admin` 擁有、`app_runtime` 與 `migration_admin` 皆 `rolsuper=f, rolcreatedb=f, rolcreaterole=f, rolcanlogin=t, rolbypassrls=f`、`ROLLBACK` 零殘留。
  - 後端離線測試：**38 套件 / 509 項測試 PASS**；後端 `tsc` Build **PASS**；PS1 語法 **PASS**。
- **Production 保護確認：** Production Ref `ypibmyfxfhsyfdwxprpi` 與 `main` 完全未受影響。

### 28. 2026-12-03 `app_runtime` 密碼重設後同工作階段記憶體憑證傳遞與 Supavisor 快取重試強化 (STAGING-DB-VERIFY-04)

- **任務代號：** CTK-CORE-01-STAGING-DB-VERIFY-04
- **任務名稱：** 修正 `app_runtime` 密碼重設後的驗證憑證傳遞與 Supavisor 認證快取同步
- **WAVE：** STAGING-DB-VERIFY-04
- **治理狀態：** **PARTIAL（憑證傳遞與 Supavisor 重試修復＋514 項測試＋建置＋PS1 語法 PASS ／ 雲端 Staging 實機密碼輸入與 DB-01～DB-08 執行 `NEEDS USER ACTION`）**
- **問題分析與修正：**
  1. **同工作階段記憶體憑證傳遞（零寫檔、零 CLI 參數、零日誌）：**
     - `scripts/database/bootstrap-supabase-staging.ps1`：於 `try` 起始清除任何繼承之舊 `DATABASE_URL`／密碼環境變數，並將同一次互動輸入之原始密碼透過同工作階段暫時記憶體變數 `STAGING_APP_RUNTIME_PASSWORD` 傳給驗證腳本，於 `finally {}` 強制清除。
     - 新增 `backend/src/config/staging-verify-config.ts` 並更新 `backend/scripts/verify-supabase-staging-db.ts`：不再無條件以 `dotenv/config` 載入本機 `backend/.env`；改以驗證後的離散欄位 `{ host, port, user, database, password, ssl: { rejectUnauthorized: true, ca, servername } }` 建構 `pg.Client`，優先使用同工作階段 `STAGING_APP_RUNTIME_PASSWORD`（徹底消除 URL 特殊字元編碼歧義與舊 `DATABASE_URL` 干擾）。
  2. **Supabase Supavisor SCRAM-SHA-256 與快取同步處理：**
     - `backend/scripts/reset-staging-app-runtime-password.ts`：於 `ALTER ROLE app_runtime` 前明確執行 `SET password_encryption = 'scram-sha-256'` 並設定 `VALID UNTIL 'infinity'`。
     - `verify-supabase-staging-db.ts`：在 `-ResetRuntimePassword` 成功後（`STAGING_AFTER_PASSWORD_RESET=1`），針對 Supavisor 密碼輪換後短暫快取所導致之 `28P01` 加入有限次數漸進重試（最多 6 次：5s/10s/15s/20s/25s），非 `28P01` 錯誤（如 TLS 失敗）立即失敗不重試。
- **驗證結果：**
  - 新增 `backend/tests/staging-db-verify-handoff.test.ts`（5/5 PASS），全後端離線測試 **39 套件 / 514 項測試 PASS**；後端 `tsc` Build **PASS**；`bootstrap-supabase-staging.ps1` 語法 **PASS**。
- **Production 保護確認：** Production Ref `ypibmyfxfhsyfdwxprpi` 與 `main` 完全未受影響。

### 29. 2026-12-03 Staging 雲端資料庫 8/8 PASS 後之 Render 部署準備、Seed 計畫與整合測試計畫 (STAGING-01)

- **任務代號：** CTK-CORE-01-STAGING-01
- **任務名稱：** Staging 雲端資料庫驗收完成後的部署準備與整合測試計畫
- **WAVE：** STAGING-DEPLOYMENT
- **BATCH：** STAGING-01
- **前置實證更新：** Supabase Staging（`code-to-know-staging` / `jgtmtlrckujfkcyoheqy`）`DB-01～DB-08` **8/8 PASS**、Schema／RLS／AuditLog **PASS**、STAGING-DB-VERIFY-04 **PASS**。
- **治理狀態：** **PASS（部署準備、設定審查、無秘密環境變數清單、Seed 計畫與整合測試計畫完成；實際 Seed 匯入與 Render Dashboard 建置標記 `NEEDS USER ACTION`，未擅自執行）**
- **本次查核成果：**
  1. 實機模擬 Render Build 條件（`NODE_ENV=production`、無 `DIRECT_URL`/`MIGRATION_DATABASE_URL`）執行 `npx prisma generate` 回傳 `Exit Code 0`（311ms），確認 Render Web Service 不須且不應設定 Migration 憑證。
  2. 核對後端 `env.ts`/`database.ts`/`db-validation.ts`（AUTH-03 Production Ref 阻斷 + TLS-001 `stripSslQueryParamsForPg()` + `rejectUnauthorized=true`）與前端 `api.ts`/`AuthContext.tsx`/`AuthModal.tsx`（`VITE_DEMO_MODE=false` 反模擬登入防護）。
  3. 核對 `git ls-files` 與 `.gitignore` 確認零密碼／`.env`／私鑰納入版控。
  4. 產出完整交付報告：[`docs/quality/STAGING_01_DEPLOYMENT_READINESS_REPORT.md`](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/quality/STAGING_01_DEPLOYMENT_READINESS_REPORT.md)（含 Render 兩項服務無秘密環境變數清單、連線架構圖、Seed／題庫匯入計畫與兩層整合測試計畫）。
- **Production 保護確認：** Production Supabase（`ypibmyfxfhsyfdwxprpi`）、`main` 分支與正式站 `code-to-know-web` 完全未動；未執行任何 Seed 或資料寫入。

### 30. 2026-12-03 Render Staging API / Web 建立前實查與部署後唯讀煙霧驗證工具整備 (STAGING-02)

- **任務代號：** CTK-CORE-01-STAGING-02
- **任務名稱：** Render Staging API (`code-to-know-staging-api`) / Web (`code-to-know-staging-web`) 建立與部署執行準備
- **WAVE：** STAGING-DEPLOYMENT
- **BATCH：** STAGING-02
- **治理狀態：** **`NEEDS USER ACTION`（2026-12-03 18:39 實測兩項 Render Staging 服務尚未建立，均回傳 HTTP 404；已補齊部署後唯讀零寫入煙霧驗證腳本 `verify:staging:smoke` 並同步 `develop`）**
- **2026-12-03 18:39 實時查核結果：**
  1. `https://code-to-know-staging-api.onrender.com/api/health` → **HTTP 404**（尚未建立）
  2. `https://code-to-know-staging-web.onrender.com` → **HTTP 404**（尚未建立）
  3. `https://code-to-know-web.onrender.com` → **HTTP 200**（正式站維持不變）
  4. 本機無 `render` CLI、無已登入 Render 插件且 Chrome 遠端除錯（`DevToolsActivePort`）為 `False`，AI 無法代登入 Render Dashboard。
- **本次新增工具：**
  - `backend/scripts/verify-staging-smoke.ts`（`npm --prefix backend run verify:staging:smoke`）：專為 STAGING-02 設計之零資料庫寫入、免 Seed 部署後唯讀驗證工具（涵蓋 `SMK-01～SMK-07`：Production 隔離守衛、`/api/health` 與 `app_runtime` 連線、CORS 白名單/拒絕 Production Origin、`XSRF-TOKEN` `SameSite=None; Secure` 無 Domain 屬性、無 CSRF 403 阻斷、Staging Web 首頁＋SPA Rewrite＋前端 bundle API 指向與零機密洩漏檢查、正式站 HTTP 200 覆檢）。
  - `scripts/database/bootstrap-supabase-staging.ps1`：新增 `-SeedOnly` 模式與隱藏輸入之 Staging Admin 建立流程（`Read-Host -AsSecureString` 寫入暫時記憶體 `ADMIN_PASSWORD` 並於 `finally` 清除），供 Render API 確認健康後單行完成 TASK 04 Seed 與 8/8 完整驗證。
- **2026-12-03 19:24 複檢：** Render 兩項 Staging 網址仍為 HTTP 404、正式站 HTTP 200、Chrome 遠端除錯 `False`，維持 `NEEDS USER ACTION`（未執行 Seed、未動 Production、未合併 `main`）。

### 31. 2026-12-03 平台郵件通知與 Google Apps Script 整合系統 — 第一階段現況盤點與規格設計 (CTK-EMAIL-01 Phase 1)

- **任務代號：** `CTK-EMAIL-01-PHASE-01`
- **任務名稱：** 平台郵件通知與 Google Apps Script（GAS）整合系統 — 第一階段現況盤點、架構／資料庫／安全／GAS 部署與測試規格設計
- **所屬主線：** `CTK-CORE-01`（`CTK-CORE-01` 整體進度維持 `UNCALCULATED`；原 20 階段基準 `49.166860% LOCKED`；原 P10 基準 `8.00% LOCKED`）
- **治理狀態：** **PASS（Phase 1 現況盤點與 5 份設計文件完成）／ 後續實作與雲端設定狀態分項誠實標記：Phase 2 Migration `NOT STARTED`、Phase 3 後端實作 `NOT STARTED`、Phase 4 前端整合 `NOT STARTED`、Phase 5 雲端實測 `BLOCKED / NEEDS USER ACTION`（待 Render Staging 建立 + 專用 Gmail/GAS 部署）**
- **Phase 1 交付文件（全數位於 `docs/quality/`，純設計零程式碼／零 DB 異動）：**
  1. [`docs/quality/CTK_EMAIL_01_ARCHITECTURE.md`](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/quality/CTK_EMAIL_01_ARCHITECTURE.md)：TASK 01 既有程式碼與雲端狀態盤點、端對端架構圖、8 大通知情境（P0～P3 必寄 vs 選配）、免費 Gmail 100 封／日三段水位配額保留機制、API 契約與 Phase 1～5 實作路線圖。
  2. [`docs/quality/CTK_EMAIL_01_DATABASE_DESIGN.md`](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/quality/CTK_EMAIL_01_DATABASE_DESIGN.md)：複用既有 `EmailVerificationToken` / `PasswordResetToken` / `Announcement` / `AuditLog`（零重複建表），設計 5 張增量 Prisma Model（`EmailTemplate`、`NotificationPreference`、`EmailNotification`、`EmailQueue`、`EmailDeliveryLog`）、零明文 Token 入庫規則與 Supabase Staging `apply_ctk_staging_rls_policies()` 擴充（`EmailDeliveryLog` 雙重 Append-Only）。
  3. [`docs/quality/CTK_EMAIL_01_SECURITY_SPEC.md`](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/quality/CTK_EMAIL_01_SECURITY_SPEC.md)：9 項威脅防禦矩陣、後端 ↔ GAS `v1` HMAC-SHA256 簽章規範、±300 秒時間窗、`CacheService` 15 分鐘防重放、前端零直連、白名單樣板與 `CTK_ALLOWED_ORIGIN` 連結鎖定、Script Properties 金鑰管理。
  4. [`docs/quality/CTK_EMAIL_01_GAS_DEPLOYMENT.md`](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/quality/CTK_EMAIL_01_GAS_DEPLOYMENT.md)：GAS 四檔案模組設計（`Main.gs` / `Security.gs` / `Templates.gs` / `Mailer.gs`）、Script Properties 清單、使用者建置專用 Gmail（2FA）與部署 Web App 操作清單（`NEEDS USER ACTION`）、Render Staging API 郵件環境變數與 30 秒緊急止血程序。
  5. [`docs/quality/CTK_EMAIL_01_TEST_REPORT.md`](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/quality/CTK_EMAIL_01_TEST_REPORT.md)：涵蓋 `EM-01～EM-11` 共 11 類驗收測試矩陣（誠實標記 `NOT STARTED`）與 Phase 5 受控真實測試信安全規則。
- **第一階段安全與限制遵守確認：** 未執行資料庫 Migration、未寄送真實郵件、未建立第二套資料庫、未修改 `main`／Production Supabase（`ypibmyfxfhsyfdwxprpi`）／正式站 `code-to-know-web`、零機密入版控。

### 32. 2026-12-03 CTK-EMAIL-01 全鏈路程式碼實作、GAS 原始碼、前端整合與 539 項離線驗收 (WAVE CTK-EMAIL-01 FULL IMPLEMENTATION)

- **任務代號：** `CTK-EMAIL-01-FULL-IMPL`
- **任務名稱：** 資料庫 Schema／增量 Migration SQL／Staging RLS、後端 GAS 郵件與通知 API、完整 GAS 專案、前端通知中心與全量自動化測試
- **所屬主線：** `CTK-CORE-01`（`CTK-CORE-01` 整體進度：`UNCALCULATED`；原 20 階段基準：`49.166860% LOCKED`；原 P10 基準：`8.00% LOCKED`）
- **治理狀態：** **`PARTIAL`（程式碼、Migration SQL、RLS SQL、GAS 原始碼、前端整合、雙端建置與 43 套件 / 539 項離線測試全數 `PASS` ／ Supabase Staging 雲端 Migration 套用、專用 Gmail 與 GAS Web App 部署、Render Staging API/Web 建立部署、受控真實測試信 `NEEDS USER ACTION`）**
- **本次完成交付：**
  1. **資料庫與 RLS（`PASS` 程式碼就緒／雲端套用 `NEEDS USER ACTION`）：** `backend/prisma/schema.prisma` 新增 4 Enum + 5 張增量 Model（總計 41 模型，複用既有驗證與稽核表）、產出純增量 Migration SQL（`20261203120000_add_ctk_email_01_notification_module/migration.sql`）、更新 `scripts/database/supabase_staging_least_privilege_rls.sql` 使 `EmailDeliveryLog` 與 `AuditLog` 同享雙重 Append-Only、同步更新 `backend/src/utils/ownership.ts` 41 模型 IDOR 清單。
  2. **後端 Email 與通知 API（`PASS`）：** 新增 `gas-signing.ts`、`gas-email.provider.ts`、`persistent-email.service.ts`、`modules/notifications/*`（`/api/notifications/*`、`/api/admin/email/*`）、`POST /api/auth/resend-verification`（60s 冷卻＋每日上限），並完成註冊／重設密碼／密碼變更／教師申請與審核／系統公告之非阻塞掛鉤；未設 `EMAIL_PROVIDER=gas` 時維持 `DisabledEmailProvider`，確保 Staging API 啟動不阻斷。
  3. **完整 GAS 專案（`PASS` 原始碼與 VM 實測／雲端部署 `NEEDS USER ACTION`）：** 新增 `gas/appsscript.json`、`Main.gs`、`Security.gs`、`Templates.gs`、`Mailer.gs`、`README_GAS_DEPLOYMENT.md`，零硬編碼 Secret。
  4. **前端網站整合（`PASS` 建置與零洩漏掃描）：** 擴充 `frontend/src/services/api.ts`（`resendVerification`、`notificationsApi`、`adminEmailApi`）、升級 `NotificationCenterModal.tsx`（雲端清單、未讀同步、已讀／全部已讀、通知偏好設定、Email 驗證狀態與 60s 冷卻重送）與 `Navbar.tsx` 未讀數同步。
  5. **自動化驗證結果：** `prisma validate` & `prisma generate` Exit `0`、後端 `tsc` Exit `0`、後端全量 **43 套件 / 539 項測試 100% PASS**（含 4 個新增 `CTK-EMAIL-01` 套件共 25 項，實跑 Node VM 驗證實際 `gas/*.gs`）、前端 `tsc && vite build` Exit `0`（2.43s）且 `frontend/dist` 零 GAS 機密洩漏。
  6. **雲端實時唯讀覆檢（2026-12-03 20:15）：** Staging API HTTP `404`、Staging Web HTTP `404`、Production Web HTTP `200`（未動）；Production Supabase（`ypibmyfxfhsyfdwxprpi`）與 `main`（`857ebc87`）零異動。

### 33. 2026-12-03 全站完整檢查、修改、補強與多視口實測驗收 (WAVE CTK-FULLSITE-AUDIT)

- **任務代號：** `CTK-FULLSITE-AUDIT`
- **任務名稱：** 全站 27 頁／12 組 API 盤點、UI/UX／品牌／動態／無障礙補強、Render 啟動容錯加固與本機 Chrome 實測
- **所屬主線：** `CTK-CORE-01`（`CTK-CORE-01` 整體進度：`UNCALCULATED`；原 20 階段基準：`49.166860% LOCKED`；原 P10 基準：`8.00% LOCKED`）
- **治理狀態：** **`PARTIAL`（本機盤點、6 項程式碼/UI 修正、雙端建置、43 套件 / 539 項測試與 28 組 Headless Chrome RWD 實測全數 `PASS` ／ 雲端 Render Staging API 啟動失敗排查、Staging Web SPA Rewrite、Staging Email Migration 套用與 GAS 部署 `NEEDS USER ACTION`）**
- **已修正問題（6 項全部實測 PASS）：**
  1. `ISS-AUDIT-01`（P1）：強化 `backend/src/config/env.ts`（`COOKIE_SAME_SITE`／`EMAIL_PROVIDER` 自動轉小寫與去空白、`CORS_ORIGIN`/`FRONTEND_URL` 去尾斜線、輸出零機密鍵名診斷），實測 `node dist/server.js` 穩定啟動。
  2. `ISS-AUDIT-02`（P1）：補齊 `frontend` `/verify-email?token=…` 與 `/reset-password?token=…`（含 `#` 雜湊雙相容與 `hashchange` 監聽、落地即清除網址 Token、`authApi.verifyEmail()`、品牌驗證結果彈窗），Headless Chrome 實測通過。
  3. `ISS-AUDIT-03`（P2）：於 `frontend/src/styles/base.css` 補齊全站 22 處遺漏之 `.animate-spin`（遵守 `prefers-reduced-motion`）。
  4. `ISS-AUDIT-04`（P2）：將 `NotificationCenterModal.tsx` 全面對齊 `tokens.css` 品牌色票（`#26343D`、`#7C663D`、`#5A7D6C`、`#FAF8F2`、`#EBE5D8`）。
  5. `ISS-AUDIT-05`（P2）：移除 `AuthContext.register()` 重複呼叫 `authApi.login()` 之冗餘請求。
  6. `ISS-AUDIT-06`（P2）：為 `frontend/src/services/api.ts` 加入 45 秒 `AbortController` 逾時防護。
- **雲端實時觀測（2026-12-03 20:50）：**
  - Staging Web（`code-to-know-staging-web.onrender.com`）：首頁 HTTP `200`（`VITE_API_URL` 正確指向 Staging API、零 GAS 洩漏），但 `/verify-email` HTTP `404`（缺 SPA Rewrite）。
  - Staging API（`code-to-know-staging-api.onrender.com/api/health`）：65 秒逾時（`NEEDS USER ACTION` 查看 Render Runtime Logs 並補齊 8 項環境變數）。
  - Production Web（`code-to-know-web.onrender.com`）：HTTP `200` 正常運作、`main` `857ebc87` 與 Production Supabase `ypibmyfxfhsyfdwxprpi` 零異動。
- **交付報告：** [`docs/quality/CTK_FULLSITE_AUDIT_REPORT.md`](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/quality/CTK_FULLSITE_AUDIT_REPORT.md)。

### 34. 2026-12-03 Render Staging API 資料庫連線 28P01 診斷與實機恢復驗收 (WAVE CTK-STAGING-DB-RECOVERY)

- **任務代號：** `CTK-STAGING-DB-RECOVERY`
- **任務名稱：** Staging API 資料庫連線（`28P01`）自主診斷、連線字串解析驗證與實機 `/api/health` 驗收
- **所屬主線：** `CTK-CORE-01`（`CTK-CORE-01` 整體進度：`UNCALCULATED`；原 20 階段基準：`49.166860% LOCKED`；原 P10 基準：`8.00% LOCKED`）
- **治理狀態：** **`PASS`（100% 達成全部 5 項驗收條件：Render Staging API Live、Prisma Client 正常查詢真實資料表、Supabase Staging `app_runtime` 連線成功、`/api/health` 連續回傳 HTTP 200 `status=healthy` & `database.status=connected`、Production 零異動）**
- **診斷與實證結果（2026-12-03 21:41～21:42）：**
  1. 實測 `pg.Client` + `stripSslQueryParamsForPg()` 解析 6 組特殊字元／URL 編碼密碼樣本，確認 `user=app_runtime.jgtmtlrckujfkcyoheqy` 與密碼解碼 100% 一致，排除專案程式碼解析缺陷；原 `28P01` 為 Render 端 `DATABASE_URL` 憑證／Supavisor SCRAM-SHA-256 快取同步所致，於憑證更新與容器生效後已恢復。
  2. 連續三次實時探測 `https://code-to-know-staging-api.onrender.com/api/health` 皆回傳 **HTTP 200**（`status: "healthy"`、`database.status: "connected"`、跨區延遲 `715–779ms`）。
  3. 唯讀公開端點實測 `GET /api/announcements` 與 `GET /api/certifications` 均回傳 **HTTP 200**，確認 Prisma Client v7 + `@prisma/adapter-pg` + `app_runtime` RLS 查詢真實資料表正常（尚未執行 Staging Seed，資料為空屬預期）。
  4. `verify:staging:smoke` 實測：`SMK-01`、`SMK-02`、`SMK-03`（CORS）、`SMK-04`（`XSRF-TOKEN` `SameSite=None; Secure; 無 Domain`）、`SMK-05`（無 CSRF 403 阻斷）、`SMK-07`（Production Web HTTP 200）全部 **PASS**；`SMK-06` 僅剩 Render Staging Web 尚缺 `/* → /index.html` SPA Rewrite（已順手修復腳本 `./assets/` 相對路徑正則）。
  5. Production 保護確認：`https://code-to-know-web.onrender.com` HTTP `200`、`main` `857ebc87` 與 Supabase Production `ypibmyfxfhsyfdwxprpi` 全程零異動。

### 35. 2026-12-03 正式發布前 `develop` / `main` 分支差異整理與發布風險評估 (WAVE CTK-PRODUCTION-RELEASE-RECONCILIATION-20261203)

- **任務代號：** `CTK-PRODUCTION-RELEASE-RECONCILIATION-20261203`
- **任務名稱：** `develop` 與 `main` 分支差異完整分析、正式發布安全檢查與 Draft PR 準備
- **所屬主線：** `CTK-CORE-01`（`CTK-CORE-01` 整體進度：`UNCALCULATED`；原 20 階段基準：`49.166860% LOCKED`；原 P10 基準：`8.00% LOCKED`）
- **治理狀態：** **`PARTIAL`（分支差異分析、零衝突驗證、Production 相容性與 CI `.xml` 白名單修補完成；Staging Smoke Test 6/7 PASS 尚缺 `SMK-06` SPA Rewrite，且因本機無 `gh` CLI，PR 須由使用者透過一鍵連結建立為 Draft PR — 嚴禁合併 `main` 或觸發正式部署）**
- **查核與處置成果：**
  1. 確認 `origin/develop`（`5b5d7ab`）領先 `origin/main`（`857ebc8`）31 筆提交（共 215 檔：155 新增、60 修改、0 刪除）；落後 2 筆（`b499222`、`857ebc8`）均為純合併提交，`git diff 97b2df56..origin/main` 零獨有變更，`git merge-tree` 實測 **0 衝突**。
  2. 發現 `.github/workflows/deploy-preview.yml` 副檔名白名單漏列 `.xml`（合併 `main` 會因 `frontend/dist/sitemap.xml` 觸發 CI 失敗），已於 `develop` 預先補齊 `".xml"` 並完成 52 檔模擬掃描零違規。
  3. 產出完整報告與 Draft PR 範本：[`docs/quality/CTK_PRODUCTION_RELEASE_RECONCILIATION_20261203.md`](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/quality/CTK_PRODUCTION_RELEASE_RECONCILIATION_20261203.md)。
  4. 嚴格遵守禁令：未 force push、未重設 `main`、未刪分支、未合併 PR、未部署 Production、未接觸 Production Supabase（`ypibmyfxfhsyfdwxprpi`）。

### 36. 2026-12-04 教師資格審核系統 BATCH 02 完整實作與每日總整合收尾 (WAVE CTK-DAILY-FINAL｜2026-12-04)

- **任務代號：** `CTK-DAILY-FINAL-20261204`
- **任務名稱：** 教師資格審核系統 BATCH 02（五態狀態機／私有證明文件／不可竄改時間軸／PLATFORM_ADMIN 治理）、全站自動化驗收與 Staging 現況總整合
- **所屬主線：** `CTK-CORE-01`（`CTK-CORE-01` 整體進度：`UNCALCULATED`；原 20 階段基準：`49.166860% LOCKED`；原 P10 基準：`8.00% LOCKED`）
- **治理狀態：** **`PARTIAL`（本機 BATCH 02 全鏈路實作、Migration #5 SQL、私有 Storage Bucket SQL、三表雙重 Append-Only RLS SQL、雙端 Build、44 套件 / 548 項離線測試與 `develop` 同步全數 `PASS` ／ Supabase Staging 套用 Migration #4 & #5、建立 Private Bucket、Staging Seed、Render Staging Web SPA Rewrite 與專用 Gmail/GAS OAuth 部署標記 `NEEDS USER ACTION`）**
- **本次核心交付：**
  1. **資料庫／儲存／RLS（43 模型）：** 擴充 `TeacherApplication`（`revisionDueAt`、`revisionCount`、`reviewer`）並新增 `TeacherVerificationDocument`、`TeacherApplicationReviewLog`；產出純增量 `20261204000000_add_teacher_verification_batch02/migration.sql`、`scripts/database/supabase_staging_teacher_storage_bucket.sql`（`public=false`、5 MB、4 種 MIME、零公開 Policy），並更新 `supabase_staging_least_privilege_rls.sql` 使 `TeacherApplicationReviewLog` 與 `AuditLog`、`EmailDeliveryLog` 同享雙重 Append-Only。
  2. **後端安全與業務 API：** 實作五態狀態機（`PENDING → NEEDS_REVISION → RESUBMITTED → APPROVED / REJECTED`）、自審阻斷（`SELF_REVIEW_FORBIDDEN`）、退回／補件 ≥ 10 字必填理由、二進位證明文件上傳（Magic Bytes＋副檔名／MIME 一致性＋5 MB＋最多 3 份＋SHA-256）、≤ 120 秒 Signed URL＋`Cache-Control: no-store`＋檢視雙寫稽核、結案 30 日過期清理（嚴格不刪審核中／補件中文件）、`PLATFORM_ADMIN` 與 `LAST_ADMIN_PROTECTED` 防最後管理員被撤銷、教師撤銷稽核與通知。
  3. **前端整合：** 更新 `api.ts`、`TeacherApplyModal.tsx`（五態顯示、補件重送、私有文件上傳與限時檢視）、`AdminDashboardPage.tsx`（五態篩選、跨頁搜尋、案件詳情抽屜、私有文件安全檢視、不可竄改時間軸、要求補件／退回驗證、30 日清理按鈕、`PLATFORM_ADMIN` 與教師撤銷治理）。
  4. **自動化驗證與雲端覆檢（含最終收尾三項安全強化）：** 補齊 HTTP 413 `PAYLOAD_TOO_LARGE` 處理、證明文件上傳節流與 `storageKey` 前綴防禦、精確 `PLATFORM_ADMIN` 稽核角色、AUTH-03 Staging 目標防護、後端層 `EMAIL_TEST_RECIPIENT_ALLOWLIST` 雙重防線，以及 `supabase_staging_least_privilege_rls.sql` `<KEEP_EXISTING>` 安全重跑模式；`prisma validate`/`generate` Exit `0`、Backend `tsc` Exit `0`、全後端 **44 套件 / 549 項離線測試 100% PASS**、Frontend `tsc && vite build` Exit `0`（`DIST_FILES=52`, `BAD_EXT=0`, `LEAKS=0`）；Staging Live Smoke（19:08）實測 **6/7 PASS**（API `/api/health` HTTP 200 `healthy`/`connected`、Web 已自動部署最新 bundle；僅 `SMK-06` `spa=404` 待 Render Dashboard SPA Rewrite）；Production Web HTTP `200`、`main` `857ebc87` 與 Production Supabase `ypibmyfxfhsyfdwxprpi` 零異動。
  5. **交付報告：** [`docs/reports/CTK_DAILY_FINAL_REPORT_2026-12-04.md`](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/reports/CTK_DAILY_FINAL_REPORT_2026-12-04.md)。

### 37. 2026-12-04 Staging 剩餘手動設定自動化整合與最終執行手冊 (WAVE CTK-STAGING-FINAL)

- **任務代號：** `CTK-STAGING-FINAL`
- **任務名稱：** Staging 專屬備份／一鍵安全 Rollout 腳本化、DB-09 三表 Append-Only 驗證強化、Smoke 7/7 實證與最終 Runbook 整合
- **所屬主線：** `CTK-CORE-01`（`CTK-CORE-01` 整體進度：`UNCALCULATED`；原 20 階段基準：`49.166860% LOCKED`；原 P10 基準：`8.00% LOCKED`）
- **治理狀態：** **`PARTIAL`（本機備份腳本、Rollout 腳本、DB-09 驗證、Smoke 7/7 實測、雙端 Build 與 45 套件 / 553 項離線測試全數 `PASS` ／ 雲端 Staging 備份與 Migration #4/#5/Bucket/RLS 執行、Staging Seed 執行、Render Storage/Email 環境變數填入與 Gmail/GAS OAuth 授權維持 `NEEDS USER ACTION`）**
- **核心交付與實證：**
  1. **TASK 02 Staging 專屬安全備份：** 新增 `scripts/database/backup-supabase-staging.ps1`（UTF-8 BOM + LF、AUTH-03 永久阻斷 Production Ref/Pooler、固定 Digest PG 17.11 Docker 容器、`verify-full`、遮罩 Stdin 密碼管線、倉庫外部輸出＋SHA-256＋強制 `pg_restore --list`），實測 `-DryRun`、AUTH-03 阻斷、本機 dump `pg_restore --list`（256 TOC entries）與空 dump 攔截全數 **PASS**。
  2. **TASK 03 一鍵安全 Rollout 與 DB-09：** 新增 `scripts/database/rollout-supabase-staging.ps1`（備份閘門失敗即硬中止 → `prisma migrate deploy` #4/#5 → PG 17 `psql` 套用 Private Bucket SQL 與 `<KEEP_EXISTING>` 安全 RLS 同步 → `verify:staging:db`），升級 `verify-supabase-staging-db.ts` 新增 `DB-09`（43 表＋三表雙重 Append-Only），實測 `-DryRun` **PASS**。
  3. **TASK 04～06 核對與乾跑實證：** 升級 `verify-staging-smoke.ts`（`SMK-03` 驗證 `x-file-name` CORS、`SMK-06` 強化 Storage/GAS Secret 零洩漏檢查），2026-12-04 20:17 實測 **7/7 PASS**（含 `spa=200`）；Theory（605 題 / 2,420 選項）與 Practical（5 題組 / 71 步驟）Seed `--dry-run` 雙雙 **PASS（0 DB 寫入）**；GAS 6 檔與 26 項 Email 測試 **PASS**。
  4. **TASK 07 品質驗證與交付：** 新增 `backend/tests/staging-rollout-automation.test.ts`（4/4 PASS），全後端 **45 套件 / 553 項離線測試 100% PASS**、前後端 Build 0 錯誤、`dist` 52 檔零洩漏、產出最終手冊 [`docs/reports/CTK_STAGING_FINAL_RUNBOOK_2026-12-04.md`](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/reports/CTK_STAGING_FINAL_RUNBOOK_2026-12-04.md)；Production `main`（`857ebc87`）、Production Supabase（`ypibmyfxfhsyfdwxprpi`）與 Production Render（HTTP 200）全程凍結零異動。

### 38. 2026-12-04 每日收尾｜GitHub `develop` 同步與 Render Staging API / Web 部署驗證 (WAVE CTK-DAILY-FINAL｜BATCH 01)

- **任務代號：** `CTK-DAILY-FINAL-20261204-DEPLOY-CLOSE`
- **任務名稱：** GitHub `develop` 完整盤點同步、Render Staging API / Web 線上驗證與 7/7 Smoke 最終收尾
- **所屬主線：** `CTK-CORE-01`（`CTK-CORE-01` 整體進度：`UNCALCULATED`；原 20 階段基準：`49.166860% LOCKED`；原 P10 基準：`8.00% LOCKED`）
- **治理狀態：** **`PARTIAL`（GitHub `develop` 同步、前後端建置、45 套件 / 553 項離線測試、Staging Smoke 7/7、API/Web 線上行為驗證與 Production 凍結確認全數 `PASS` ／ Render Dashboard 確切部署 SHA 與建置設定、雲端 Staging Migration #4/#5 與 DB-01～DB-09 因無外部平台憑證誠實標記 `UNKNOWN`）**
- **2026-12-04 20:40 實測紀錄：**
  1. **Staging API Live 驗證：** `/api/health` HTTP 200（`healthy` / `connected` / `1100ms`），`/api/notifications/preferences`、`/api/admin/teacher-applications/<uuid>`、`/api/teachers/applications` 皆回傳 401（確認 BATCH 02 路由上線），CORS `x-file-name` 放行。
  2. **Staging Web Live 驗證：** `/`、`/certifications`、`/verify-email`、`/reset-password` 全數 HTTP 200（`hasRoot=True`），線上 Bundle `./assets/index-B_4TYmWE.js` 實測包含 BATCH 02 端點、指向 Staging API 且零機密洩漏。
  3. **Staging Smoke Test：** **7／7 PASS**（含 `SMK-03` `allowFileName=true` 與 `SMK-06` `spa=200`）。
  4. **嚴格遵守停止條件：** 未執行 Staging Seed、未動 Render Storage Secret、未做 Gmail OAuth／GAS 部署、未觸碰 Production（`main` 維持 `857ebc87`、Production Web HTTP 200、Production Supabase 零存取）、未動 `新增 文字文件.txt`。

### 39. 2026-12-05 平台郵件通知系統最終整合收尾｜指定官方寄件帳號與 GAS 入口綁定 (WAVE CTK-EMAIL-01-FINAL)

- **任務代號：** `CTK-EMAIL-01-FINAL`
- **任務名稱：** 完成郵件系統剩餘可自動化工作（Gmail API OAuth 2.0 Provider、統一 8 種白名單樣板、過期佇列鎖定回收、認證防雙重寄信修正、管理員郵件維運控制台、唯一指定寄件帳號 `codetoknow.notification@gmail.com` 執行期守衛、全量測試＋Staging Smoke 7/7 實證與唯一整合人工設定清單）
- **所屬主線：** `CTK-CORE-01`（`CTK-CORE-01` 整體進度：`UNCALCULATED`；原 20 階段基準：`49.166860% LOCKED`；原 P10 基準：`8.00% LOCKED`）
- **治理狀態：** **`PARTIAL`（`CODE IMPLEMENTATION: PASS`、`DATABASE(Schema/Migration/RLS): PASS`、`GAS SOURCE: PASS`、`SECURITY SCAN: PASS`、`TESTS: PASS`、`GITHUB SYNC: PASS` ／ `GAS DEPLOYMENT`、`GMAIL OAUTH`、`RENDER STAGING ENV`、`REAL EMAIL TEST` 依授權邊界維持 `NEEDS USER ACTION`）**
- **核心交付與實證（2026-12-05）：**
  1. **指定帳號、品牌與 GAS 入口鎖定：** 統一對外品牌與寄件顯示名稱為 `CODE TO KNOW`（`碼上學｜CODE TO KNOW`）、GAS 專案名稱 `CODE TO KNOW - Email Notification`、說明 `CODE TO KNOW 官方網站郵件通知服務`，並完成 `CHUANG` 舊稱全庫排查（程式碼／郵件範本 0 筆殘留；僅 3 份歷史提交／GCP 紀錄保留原貌不盲換）。綁定唯一指定官方信箱 `codetoknow.notification@gmail.com` 至 `backend/src/config/env.ts`、`backend/.env.example` 與 `gas/Security.gs`（新增 `Session.getEffectiveUser().getEmail()` 執行身分檢核，誤用其他個人 Gmail 自動以 `SENDER_ACCOUNT_MISMATCH` 阻斷），並於文件鎖定指定 GAS 建立入口 `https://script.google.com/u/0/home/projects/create?parent=1Y2wIwsAfYlk-5dQgAm-q5zkMmiHkWNesA6yJZa9z9do`。
  2. **後端與前端補齊：** 新增 `backend/src/services/gmail-oauth.provider.ts`、擴充 `email.templates.ts`（8 種白名單樣板）、修正 `auth.service.ts` 雙重寄信與 `persistent-email.service.ts` 資料庫自訂主旨優先序、新增 `recoverStaleLocks()` 與 `GET /api/notifications/history`、新增前端 `AdminEmailManagementPanel.tsx` 掛載於 `AdminDashboardPage.tsx`。
  3. **全量驗證通過：** 後端 `tsc` Build PASS、後端 **46 套件 / 561 項離線測試 PASS**（含 9 套件 / 76 項 Email 專項測試）、前端 `notification-center.test.tsx` **11/11 PASS**、前端 `tsc && vite build` PASS、Secret Scan **0 命中**、即時 Staging Smoke Test **7/7 PASS**（Production 零異動）。
  4. **單一整合人工清單與最終交付報告：** 產出 [`docs/reports/CTK_EMAIL_01_FINAL_MANUAL_CHECKLIST.md`](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/reports/CTK_EMAIL_01_FINAL_MANUAL_CHECKLIST.md) 與 [`docs/reports/CTK_EMAIL_01_FINAL_COMPLETION_2026-12-05.md`](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/reports/CTK_EMAIL_01_FINAL_COMPLETION_2026-12-05.md)。
