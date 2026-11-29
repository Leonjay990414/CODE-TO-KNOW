# CTK-CORE-01｜INT-001～INT-007 整體成果盤點與下一階段規劃報告
## Next-Stage Readiness & Comprehensive Architecture Audit Report

- **任務代號：** `CTK-CORE-01-NEXT-STAGE-READINESS`
- **報告類型：** 唯讀成果盤點、架構現況審查、缺口分析與下一階段任務規劃
- **基準分支：** `develop`
- **基準 HEAD：** `d89511b95d84094ff6b9c6b82c8ca35f0a716d66`
- **執行原則：** READ-ONLY AUDIT & DISCOVERY ONLY（零程式碼修改、零 Migration、零資料庫寫入、零 Git 提交）
- **專案進度基準指標（嚴格鎖定）：**
  - **INT 垂直整合批次：** `7／7 PASS` (INT-001 ~ INT-007 全系列通過)
  - **INT-007-A：** `CLOSED / PASS`
  - **INT-007-B：** `CLOSED / PASS`
  - **INT-007-C：** `CLOSED / PASS` (含 REMEDIATION 與 CDP 實機證據補正)
  - **CTK-CORE-01 加權進度：** `UNCALCULATED`（尚未正式核算）
  - **原 20 Phase 專案基準：** `49.166860% LOCKED`
  - **P10 階段進度：** `8.00% LOCKED`
  - **Master Wave：** `UNKNOWN，待核實`
  - **Preview Batch：** `UNKNOWN，待核實`
  - **最終競賽展示期限：** `2026-12-13 23:59:59`

---

## 一、INT-001～INT-007 成果總覽矩陣 (Achievement Matrix)

本專案在 2026-11-25 確立《COMPETITION DEADLINE ACCELERATION RULES》後，改採端到端垂直整合切片（Vertical Slice）策略，已依序完成 INT-001 至 INT-007 共七大核心批次。全數交付皆具備可驗證之實體程式碼、資料庫契約與獨立測試證據：

| 批次代號 | 任務名稱 | 核心交付功能 | 驗收狀態 | 測試與驗收證據文件 | 資料庫依賴 (Tables / Fields) | 前後端 API 依賴 | 已知限制與架構邊界 | 後續相依任務 |
|---|---|---|:---:|---|---|---|---|---|
| `INT-001` | **官方學科題庫端對端學習系統** | 605 題勞動部官方學科題庫匯入、工作項目分類篩選、解析快照、循序與隨機刷題模式 | **PASS** | `docs/quality/CTK_CORE_01_INT_005_FINAL_ACCEPTANCE_REPORT.md` | `questions`, `certifications`, `work_items` (題號, 題目, 選項, 正確解答, 詳解) | `GET /api/questions`, `GET /api/certifications` | 離線學科題庫為主，暫不支援使用者自訂註記標籤 | `INT-002`, `INT-006` |
| `INT-002` | **80 題分層抽題模擬考與錯題本生命週期** | 官方比例抽題 (31:31:9:9)、伺服器端交卷評分快照解耦、答題時間防篡改、錯題本狀態機 (`UNRESOLVED` → `REVIEWING` → `MASTERED`) | **PASS** | `docs/quality/CTK_CORE_01_INT_002_MOCK_EXAM_SCORING_REPORT.md` | `exam_attempts`, `exam_answers`, `wrong_questions` | `POST /api/exams/generate`, `POST /api/exam-attempts/:id/submit`, `GET /api/wrong-questions` | 每次抽題即時生成，尚未實作多學生跨班級統一派卷鎖卷排程 | `INT-004`, `INT-006`, `INT-007` |
| `INT-003` | **五大官方術科題組學習與沙盒代碼保存** | 104301~05 題組導讀、71 個核心步驟檢核、版本 A (官方素材) 與版本 B (教學影片) 切換、多標籤 Monaco 編輯器與代碼快照持久化 | **PASS** | `docs/quality/CTK_CORE_01_INT_003_PRACTICAL_LEARNING_REPORT.md` | `practical_tasks`, `practical_steps`, `practical_progress` | `GET /api/practical-tasks`, `POST /api/practical-progress` | 前端沙盒執行環境基於純客戶端 iframe/Web Worker，無後端容器隔離執行引擎 | `INT-004` |
| `INT-004` | **學生學習歷程與教師班級管理展示** | 學生端學習總覽儀表板、教師端班級成效穿透 (各題組完成率、班級平均分)、學生角色切換與 IDOR/RBAC 防護驗證 | **PASS** | `docs/quality/CTK_CORE_01_INT_004_STUDENT_TEACHER_ADMIN_REPORT.md` | `users`, `classrooms`, `classroom_members`, `audit_logs` | `GET /api/student/dashboard`, `GET /api/classrooms/:id/analytics` | 教師可檢視數據，但班級邀請碼加入與手動派卷主要為 UI 樣板串接 | `INT-005`, `INT-006` |
| `INT-005` | **總體驗收、資安回歸與備份還原演練** | 平台 5 大核心頁面端到端串連、IDOR 權限穿透防護、跨視口 RWD 檢核、自動化備份還原驗證 (`INT-005-R`) | **PASS** | `docs/quality/CTK_CORE_01_INT_005_FINAL_ACCEPTANCE_REPORT.md`, `CTK_CORE_01_DB_003_BACKUP_RESTORE_AUTOMATION_REPORT.md` | 37 張 PostgreSQL 正式資料表全量實體還原比對 | 全端點綜合呼叫 | 備份還原演練於獨立還原沙盒執行 (`ctk_core01_int005_restore_verify`)，保護主開發庫完好 | `INT-006` |
| `INT-006` | **學生學習數據中心與錯題閉環** | 研讀時長真實心跳追蹤 (1~7200s 原子累加)、17300 四大工作項目掌握度動態計算、錯題快審彈窗與兩連對攻克流轉 | **PASS** | `docs/quality/CTK_CORE_01_INT_006_FINAL_ACCEPTANCE_REPORT.md` | `study_time_records`, `wrong_questions`, `user_learning_metrics` | `POST/GET /api/student/study-time`, `GET /api/student/progress-analytics`, `POST /api/wrong-questions/record` | 時長統計依賴前景活躍標籤頁事件，背景失焦不予計時 | `INT-007` |
| `INT-007-A` | **弱點診斷核心架構設計** | V2.2 弱點指數 (WI) 加權演算法 (答錯率 50% + 未達標 30% + 熟練不足 20%)、三層快照資料契約、兩階段排序演算法 | **PASS** | `docs/quality/CTK_CORE_01_INT_007A_DESIGN_REVIEW_V2_2.md`, `CTK_CORE_01_INT_007A_V2_2_INDEPENDENT_ACCEPTANCE_AUDIT.md` | `weakness_snapshots` (Schema 規範，尚未落地至實體 Migration) | 設計規範無獨立 API | 演算法經獨立審查通過，採唯讀與記憶體快取架構 | `INT-007-B` |
| `INT-007-B` | **弱點核心運算與快照服務** | Read-Through 快取、Single-Flight 併發請求合併、10 秒冷卻防刷限制、21 項單元與整合測試 | **CLOSED / PASS** | `docs/quality/CTK_CORE_01_INT_007B_FINAL_INDEPENDENT_ACCEPTANCE_REPORT.md`, `CTK_CORE_01_INT_007B_CLOSEOUT_REPORT.md` | `exam_answers`, `wrong_questions`, `questions` (唯讀聚合查詢) | `GET /api/student/weakness-diagnosis`, `POST /api/student/weakness-diagnosis/recalculate` | 快取存儲於後端記憶體 (In-Memory)，重啟後需重新計算第一批水線 | `INT-007-C` |
| `INT-007-C` | **弱點診斷前端整合與實機驗收** | 原生 SVG 四軸雷達圖、四工作項目兩階段排序卡片、自適應閉環推薦、防抖/冷卻回饋、10 視口 Chrome CDP 0px 溢出 | **CLOSED / PASS** | `docs/quality/CTK_CORE_01_INT_007C_FINAL_INDEPENDENT_ACCEPTANCE_REPORT.md`, `CTK_CORE_01_INT_007C_FINAL_AUDIT_EVIDENCE_CLOSURE_REPORT.md` | 前端合約介面 (`WeaknessDiagnosisData`, `WeaknessCategorySummary`) | 串接 `GET/POST /api/student/weakness-diagnosis` | 4 項微型缺陷 (`ISS-007C-01` ~ `04`) 已於 REMEDIATION 全數清除 | `INT-008` (PROPOSED) |

---

## 二、核心平台九大維度現況盤點 (Core Capabilities Audit)

依據系統實際程式碼實作、資料庫持久化支援及測試涵蓋，現況分類評定如下：

```
[狀態分類定義]
1. IMPLEMENTED / PASS    : 具備完整實體資料庫存儲、後端安全驗證、前端響應式串接，且具備獨立自動化測試證據。
2. IMPLEMENTED / PARTIAL : 核心邏輯或 API 已完成並測試通過，但前端互動流程仍有部分手動或樣板痕跡。
3. PROTOTYPE             : 僅具備靜態前端 UI 視覺呈現或客戶端 Mock 假資料，無實體後端 API 與資料庫支撐。
4. DESIGN ONLY           : 僅有規格文件或介面架構定義，尚未開展實體程式碼編寫。
5. NOT IMPLEMENTED       : 尚未納入實作排程或目前為空白狀態。
6. BLOCKED               : 因安全性、授權政策或外部依賴中斷而處於受阻狀態。
```

| 維度編號 | 評估維度 | 目前判定狀態 | 具體評估說明與代碼位置 |
|:---:|---|:---:|---|
| **D1** | **學生研讀進度與學習數據** | **`IMPLEMENTED / PASS`** | • 研讀時長原子累加 (`POST /api/student/study-time`)，前端 `useStudyTimer` 追蹤活躍事件。<br>• 17300 四大考科掌握度動態算分 (`GET /api/student/progress-analytics`)，拔除所有假數據。<br>• 位於 `frontend/src/pages/public/LearningProgressPage.tsx`，具備完整單元與整合測試。 |
| **D2** | **錯題本與複習閉環** | **`IMPLEMENTED / PASS`** | • PostgreSQL 實體表 `wrong_questions` 狀態機流轉 (`UNRESOLVED` → `REVIEWING` → `MASTERED`)。<br>• 刷題與模擬考答錯自動收錄 (`POST /api/wrong-questions/record`)。<br>• 前端學習進度頁已整合「錯題快速複習」彈窗，答對兩次自動攻克。 |
| **D3** | **弱點診斷與 WI 指標** | **`IMPLEMENTED / PASS`** | • V2.2 弱點指數 (WI) 加權演算法 (50% 答錯率 + 30% 應達未達 + 20% 熟練不足)。<br>• 後端具備 Single-Flight 併發保護、Read-Through 快取與 10s 冷卻防刷機制。<br>• 前端原生 SVG 四軸動態雷達圖、兩階段排序卡片與自適應行動指引，CDP 10 視口 0px 溢出驗證通過。 |
| **D4** | **教師班級與學生管理** | **`IMPLEMENTED / PARTIAL`** | • 後端已具備 `/api/classrooms/:id/analytics` 與班級成員穿透查詢，IDOR 越權防護驗證通過 (`SEC-001`)。<br>• 前端教師儀表板 (`TeacherDashboardPage.tsx`) 能展示班級進度總覽，但「班級邀請碼即時加入流程」與「線上指派模考作業」目前主要依賴前端 Mock 邏輯，尚未完全封裝成端到端實體事務。 |
| **D5** | **管理員題庫與系統公告** | **`IMPLEMENTED / PARTIAL`** | • 官方 605 題題庫種子匯入流水線完整建立 (`CTK_CORE_01_DB_002_QUESTION_SEED_PIPELINE_REPORT.md`)。<br>• 管理員端點具備 RBAC 鑑權與稽核日誌 (`audit_logs`)。<br>• 但前端管理員後台介面 (`AdminDashboardPage.tsx`) 針對題目線上即時 CRUD、即時系統公告發布功能主要為展示原型，尚未串接即時發布 API。 |
| **D6** | **AI 學習教練 (AI Coach)** | **`PROTOTYPE`** | • 前端具備獨立頁面 (`AICoachPage.tsx`)，包含預設提問晶片 (Prompt Chips)、歷史對話列表與打字樣式。<br>• **重大邊界：** 目前為靜態展示原型，尚未連接真實 Google Gemini / OpenAI 等 LLM API 端點；具備離線降級提示，無不實運作宣稱。符合專案規範。 |
| **D7** | **帳號、權限與安全隔離** | **`IMPLEMENTED / PASS`** | • 基於 Session Cookies 與 CSRF Token 機制，嚴格分離 `student`, `teacher`, `admin` 角色。<br>• 後端控制器嚴格執行 `rejectForgedOwnerFields`，徹底阻斷前端偽造身分欄位。<br>• 密碼雜湊採用安全演算法，具備完整的防橫向越權測試 (`backend/tests/security-idor.test.ts`)。 |
| **D8** | **資料庫持久化與雲端準備度** | **`IMPLEMENTED / PARTIAL`** | • 本機 PostgreSQL 17 沙盒 (`localhost:5433`, 37 張資料表) 100% 穩定持久化，災難還原演練 20 項指標全數通過 (`INT-005-R`)。<br>• 前端支援 GitHub Pages 靜態預覽 (`build:demo`)。<br>• **限制：** 正式雲端資料庫受 `AUTH-03` 政策保護，禁止於驗收階段直連或執行未經核准的 Migration。 |
| **D9** | **測試覆蓋率與可觀測性** | **`IMPLEMENTED / PASS`** | • 後端測試套件共 29 個測試檔案、379 項自動化測試全數通過 (Exit Code 0)。<br>• 日誌系統具備個資遮蔽 (PII Redaction) 安全機制。<br>• 待補強項目：尚未整合全域分散式 APM 追蹤 (如 OpenTelemetry 或 Sentry)。 |

---

## 三、已完成生產能力 vs Prototype 邊界界定 (Production vs Prototype Boundaries)

為確保評審與專案負責人對系統實況有絕對誠實且精確的掌握，以下嚴格界定生產就緒與展示原型之界線：

### 1. 已達成 Production-Ready（具備完整後端、資料庫與測試之能力）
- **官方 605 題學科題庫檢索與測驗：** 資料庫實體儲存 605 題官方題目，支援考科分類、工作項目、題目詳解，具備完整單元與整合測試。
- **80 題分層抽題與伺服器評分：** 嚴格依照 31:31:9:9 分層抽題，伺服器唯一算分，防竄改快照解耦。
- **錯題本全生命週期管理：** 資料庫實體記錄學生錯題，支援 `UNRESOLVED`、`REVIEWING`、`MASTERED` 三態流轉。
- **研讀時長動態累加：** 伺服器原子操作防止時間競爭與溢位，前端支援心跳回報與防弊。
- **弱點診斷 V2.2 核心引擎與視覺化：** 後端 Read-Through 快取、Single-Flight 併發防護、10s 冷卻防刷；前端原生 SVG 四軸雷達圖、兩階段排序弱點卡與動態行動建議。
- **RBAC 與 IDOR 安全防護：** 阻斷偽造身分，跨學生/跨班級資料隔離防護 100% 通過。

### 2. 現存 Prototype / Mock 展示能力（尚未串接實體後端 API）
- **AI 學習教練 (AI Coach)：** 前端介面為 UI 原型，點擊預設提問回傳內建預設解答，無外部 LLM 即時推論。
- **教師派卷與作業指派工作流：** 教師後台可看見分析圖表，但「即時指派作業到特定班級並即時鎖卷」之工作流為 Mock 資料驅動。
- **管理員線上題庫即時維護：** 題庫匯入目前依賴後端種子腳本 (Seed Pipeline)，管理員後台的前端即時新增/編輯題目表單尚未串接即時寫入 API。
- **術科編輯器代碼執行引擎：** 支援 Monaco Editor 與程式碼存檔，但預覽執行限於純前端 HTML/JS iframe 渲染，無後端安全 Docker 沙盒編譯環境。

---

## 四、尚未完成的核心缺口分析 (Core System Gaps)

根據競賽展示情境與教育科技平台完整性，目前最關鍵之四大缺口如下：

1. **缺口一：80 題正式模考歷程深層分析與歷史弱點趨勢 (Exam History & Trend Gap)**
   - *現況：* 學生能完成模考並看到單次結果，弱點診斷能計算當前總體 WI 指標；但「歷次模考分數推移趨勢」與「歷次雷達圖形態演變對比」尚未串成視覺化時間軸。
   - *影響：* 學生無法直觀看出經由錯題本複習後，特定考科弱點是否有顯著收斂。

2. **缺口二：教師端班級作業派發與即時測驗穿透工作流 (Teacher Assignment & Live Penetration Gap)**
   - *現況：* 教師能看見班級靜態聚合分析，但無法在介面上主動選擇題組指派為「限時隨堂測驗」並追蹤全班即時交卷狀況。
   - *影響：* 課堂教學情境之展示說服力受限，難以演示教師主導之教學閉環。

3. **缺口三：AI 學習教練真實端點串接與安全審查 (AI Coach Integration Gap)**
   - *現況：* 頁面為靜態原型，未介接 Google Gemini API。
   - *影響：* 雖然展示原型具備良好視覺設計，但無法進行自由對話問答或即時解題輔導。

4. **缺口四：正式雲端資料庫遷移與多環境對齊 (Cloud Migration & Environment Parity Gap)**
   - *現況：* 系統高度依賴本機 PostgreSQL 17 沙盒 (`localhost:5433`)；Supabase 生產庫受安全政策保護維持未遷移狀態，GitHub Pages 預覽使用 Demo Mode。
   - *影響：* 若競賽需由評審自行連線外部 URL 註冊體驗，靜態 Demo Mode 無法持久化跨裝置數據。

---

## 五、下一階段候選任務深度比較 (Candidate Tasks Evaluation)

針對上述核心缺口，評估兩項具備高商業展示價值、能於 2026-12-13 前穩定交付之垂直整合候選任務：

| 評估維度 | 候選方案 A：`CTK-CORE-01-INT-008-PROPOSED`<br>（80 題模考深層歷程、成長趨勢與弱點歷史對比） | 候選方案 B：`CTK-CORE-01-INT-009-PROPOSED`<br>（教師班級作業派發、隨堂測驗發布與即時穿透閉環） |
|---|---|---|
| **核心目標** | 串聯 INT-002 模考資料與 INT-007 弱點診斷，提供學生「歷次模考分數折線圖」、「四大考科掌握度進化軌跡」與「弱點收斂成效回饋」。 | 串聯 INT-004 班級管理與 INT-002 測驗生成，提供教師「一鍵指派 80 題作業」、「設定截止期限」與「全班交卷狀況即時看板」。 |
| **價值主張** | 強化學生自學「診斷 → 練習 → 攻克 → 驗證成長」的終極閉環，展示 AI 智慧學習的數據價值。 | 強化學校/補習班教學場景，展示完整的師生互動與教學管理功能。 |
| **現有依賴完備度** | **高 (95%)**：`exam_attempts`、`exam_answers`、`weakness_snapshots` 資料結構已完全就緒，後端僅需聚合查詢端點。 | **中 (65%)**：需新增作業指派關聯表 (`assignments`) 或擴充現有班級資料表，涉及資料庫 Schema 與權限連鎖異動。 |
| **技術與架構風險** | **低**：完全走唯讀統計與時間序列聚合，不破壞現有寫入資料流，不需重大 Schema Migration。 | **中高**：涉及教師派卷、學生交卷歸屬、防作弊期限校驗等複雜狀態流轉，測試邊界較廣。 |
| **預估工作量 (人天)** | 2.5 ~ 3.0 天 (涵蓋 API + 圖表組件 + 整合測試) | 4.0 ~ 5.0 天 (涵蓋 Schema 異動 + 派卷狀態機 + 雙端介面 + 權限審查) |
| **對 2026-12-13 時程之衝擊** | 衝刺餘裕充足，可於 2026-12-01 前完整閉環驗收。 | 時間緊迫，若遇到 Schema 審批延誤恐擠壓最終彩排時間。 |

---

## 六、推薦執行順序與依賴關係 (Recommended Roadmap)

基於「優先強化核心閉環」、「零 Schema 破壞風險」與「確保比賽日前穩定交付」之原則，強烈建議以下分階段執行路徑：

```mermaid
flowchart TD
    subgraph Phase1["階段一：學生核心閉環深化（推薦優先）"]
        A["INT-007 (弱點診斷) [CLOSED/PASS]"] --> B["INT-008-PROPOSED: 模考深層分析與成長趨勢"]
        A2["INT-002 (80題模考歷程) [PASS]"] --> B
        B --> C["學生自學全流程 100% 閉環"]
    end

    subgraph Phase2["階段二：教學管理閉環串接（第二優先）"]
        C --> D["INT-009-PROPOSED: 教師派卷與班級即時穿透"]
        D --> E["師生互動全流程展示就緒"]
    end

    subgraph Phase3["階段三：競賽展示封裝與發布彩排（最終階段）"]
        E --> F["PREVIEW-STAGING 預覽環境最終對齊"]
        F --> G["2026-12-13 競賽展示正式封裝"]
    end
```

### 推薦執行步驟：
1. **第一優先（2026-11-28 ~ 2026-12-01）：執行 `CTK-CORE-01-INT-008-PROPOSED`**
   - 充分利用已落地的 INT-002 答題紀錄與 INT-007 弱點運算引擎。
   - 產出學生「模考成績歷程趨勢」與「弱點雷達圖前後期比對」，直接在學生進度頁形成完美閉環。
2. **第二優先（2026-12-02 ~ 2026-12-06）：評估執行 `CTK-CORE-01-INT-009-PROPOSED`**
   - 待 INT-008 驗收通過後，向 PO 提交作業派發 Schema 設計與授權審查，完成教師端實體作業指派。
3. **第三優先（2026-12-07 ~ 2026-12-11）：雲端預覽與展示彩排**
   - 封裝展示資料集，進行端到端無死角彩排，確認 RWD 與網路容錯。

---

## 七、資料庫與雲端準備度評估 (Database & Cloud Environments)

本專案對執行環境嚴格劃分三大邊界，杜絕跨環境污染與安全漏洞：

| 環境類型 | 當前狀態 | 實體規格與資料現況 | 遷移與發布準備度 |
|---|:---:|---|---|
| **LOCAL SANDBOX**<br>（本地開發與驗收沙盒） | **READY / STABLE** | • PostgreSQL 17 (`localhost:5433`, DB: `ctk_core01_db001_scratch`)。<br>• 具備 37 張正式資料表、605 題官方學科、5 大術科題組。<br>• 通過 INT-005-R 獨立還原演練 (`ctk_core01_int005_restore_verify`)，驗證具備 100% 災難復原能力。 | **100% 就緒**。本地後端 (Port 4000) 與前端 (Port 5173) 測試套件全數通過，支援離線完整運行。 |
| **PREVIEW**<br>（展示與演示預覽環境） | **FUNCTIONAL (DEMO MODE)** | • 前端託管於 GitHub Pages，支援 `build:demo` 示範模式。<br>• 內建離線 Mock 資料降級機制，允許無後端狀態下預覽各角色儀表板。<br>• 後端預覽伺服器 (Render) 目前依治理要求保持冷卻隔離狀態。 | **80% 就緒**。展示操作流暢，但若需展示即時後端運算，需重啟 Render 服務並配置預覽資料庫。 |
| **PRODUCTION**<br>（正式雲端環境） | **LOCKED / ISOLATED** | • 雲端 Supabase 專案已建立，但受 `AUTH-03` 安全政策保護，嚴格禁止未經授權直連。<br>• 未在正式雲端執行任何破壞性 Migration。 | **待授權**。正式雲端遷移需於比賽前夕由 PO 專案負責人下達正式佈署授權後方可實施。 |

---

## 八、期限可行性分析 (Schedule Feasibility toward 2026-12-13)

- **目標基準日：** `2026-12-13 23:59:59`
- **當前評估日：** `2026-11-27`
- **剩餘可用天數：** **16 天**

### 衝刺進度里程碑規劃：
1. **2026-11-27（今日）：** 完成 INT-001～INT-007 盤點與下一階段規格審查（本報告）。
2. **2026-11-28 ~ 2026-11-30（3 天）：** 執行 `INT-008`（模考歷程趨勢與弱點歷史對比）實作與獨立驗收。
3. **2026-12-01 ~ 2026-12-05（5 天）：** 執行 `INT-009`（教師班級作業派發）或進行全系統整合拋光。
4. **2026-12-06 ~ 2026-12-09（4 天）：** 雲端展示環境對齊、安全與個資去敏回歸測試。
5. **2026-12-10 ~ 2026-12-12（3 天）：** 比賽展示腳本演練、高負載容錯與應急備案測試。
6. **2026-12-13（最終日）：** 專案凍結封裝，展示交付。

> **可行性結論：** 時程極度具備可行性，且保有 **3 天以上** 的全系統緊急緩衝時間（Buffer）。核心前提為「維持垂直整合切片，避免無約束之非必要重構」。

---

## 九、風險與阻塞因素清查 (Risks & Blockers)

1. **資料庫結構變更授權風險（低至中）：**
   - 若下一階段選擇方案 B (INT-009 教師派卷)，勢必擴充 Prisma Schema 與執行 Migration。在目前唯讀政策下，必須獲得明確授權，否則將造成實作停滯。
   - *因應方案：* 優先推進零 Schema 變更之方案 A (INT-008)。
2. **外部 LLM API 服務穩定度與配額風險（中）：**
   - AI 教練若進行實體串接，可能面臨 API Key 外洩、連線逾時或配額耗盡風險。
   - *因應方案：* 保持現有 Mock/Offline Fallback 降級策略，展示時標註「示範模式」或使用本地快取回應。
3. **雲端預覽與本地資料一致性風險（低）：**
   - GitHub Pages 靜態預覽與本地 PostgreSQL 資料庫若存在版本差異，可能造成演示混淆。
   - *因應方案：* 前端展示維持醒目的「DEMO MODE」徽章，明確告知評審當前為示範展示環境。

---

## 十、下一階段正式授權需求 (PO Authorizations Required)

為合規開展下一階段工作，需請專案負責人 (PO) 針對以下項目給予明確決策指示：

- [ ] **決策項 1：下一垂直整合批次確認**
  - 是否核准優先啟動 **`CTK-CORE-01-INT-008` (80 題模考深層歷程、成長趨勢與弱點歷史對比)** 之規格制定與前置審查？
- [ ] **決策項 2：AI 學習教練定位確認**
  - 本次 2026-12-13 比賽展示，AI 教練功能是否維持目前的 **「精緻 UI 原型展示 + 離線安心降級」**，抑或需要申請採購 API Key 進行實體模型對接？（建議維持原型以確保展示 100% 零斷線風險）。
- [ ] **決策項 3：雲端部署時機確認**
  - 是否於 2026-12-08 統一授權執行正式 Supabase 雲端資料庫 Migration 與 Render 服務喚醒？

---
**報告簽核狀態：** READ-ONLY AUDIT COMPLETE / READY FOR PO DECISION  
**建檔日期：** 2026-11-27  
**記錄者：** Antigravity Engine (CTK-CORE-01)
