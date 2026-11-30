# CODE TO KNOW｜CTK-CORE-01 核心平台端到端總體驗收規格書
**任務代號：CTK-CORE-01-INT-010-A**

- **文件版本：** 1.0.0 (Official Specification)
- **發布日期：** 2026-11-30
- **專案名稱：** CODE TO KNOW（碼上學 AI 智慧學習與教育科技平台）
- **任務模式：** `DESIGN & SPECIFICATION (READ-ONLY)`
- **基準 Git 分支：** `develop` (HEAD: `97b2df5`)
- **進度基準指標（嚴格維持凍結與鎖定）：**
  - **INT-009-B**：5/5（100% 子任務完工）
  - **INT-009-B-05**：CLOSED / PASS WITH OBSERVATIONS
  - **INT-010-A**：DESIGN COMPLETE（本規格制定完成）
  - **INT-010-B**：NOT STARTED / PENDING AUTHORIZATION
  - **CTK-CORE-01 整體加權進度**：`UNCALCULATED`（嚴格禁止自行推算）
  - **原 20 Phase 基準**：`49.166860% LOCKED`（嚴格鎖定維持）
  - **P10 階段進度**：`8.00% LOCKED`（嚴格鎖定維持）
  - **Master Wave**：`UNKNOWN`（不得自行編造）
  - **Preview Deployment Batch**：`UNKNOWN`（不得自行編造）
  - **法定最終交付期限**：`2026-12-13 23:59:59`

---

## 一、任務目標、範圍與依賴關係

### 1. 任務目標
本規格書為 `CTK-CORE-01-INT-010-B`（核心平台端到端總體驗收與全站導覽貫穿實作）之法定驗收契約與操作指引。旨在以真實程式碼、API 路由、Prisma Schema、已通過測試套件為唯一事實依據，規範全平台六大核心業務流程之真實資料穿透（Real API Data Penetration）、權限隔離、降級防護與跨斷點響應式（RWD）品質門檻，杜絕任何以 Prototype 或 Demo 假資料冒充真實通過之行為。

### 2. 前置依賴審查與核對
依據 `docs/master/CTK_CORE_01_TASK_REGISTER.md` 與 `docs/governance/CTK_CORE_MASTER_ROADMAP_V2_2026_12_13.md`（第 96 行），`INT-010` 之法定前置依賴為 `INT-001～INT-009`：

| 依賴任務代號 | 任務名稱與涵蓋範疇 | 驗收狀態 | 交付成果確認依據 |
|---|---|:---:|---|
| **INT-001** | 官方學科題庫端對端學習與練習系統 | **PASS** | 605 題 Seed 入庫、`/api/questions`、`TheoryPracticePage` |
| **INT-002** | 80 題分層抽題模擬考與錯題本生命週期 | **PASS** | `/api/exams/generate`、伺服器核分、`MockExamPage` |
| **INT-003** | 五大官方術科題組學習與沙盒代碼保存 | **PASS** | 104301~05 步驟種子、`/api/practical-progress`、代碼快照 |
| **INT-004** | 學生學習歷程與教師班級管理展示流程 | **PASS** | 學生/教師儀表板真實串接、RBAC/IDOR 權限隔離防禦 |
| **INT-005 / 005-R** | 比賽展示總體驗收、災備還原演練 | **PASS** | 27 項全系統 E2E 通過、獨立庫災備比對 100% 吻合 |
| **INT-006** | 學生學習數據中心、研讀時長追蹤與錯題本閉環 | **PASS** | `study-time` 防溢位心跳、605 題掌握度、`LearningProgressPage` |
| **INT-007 (A/B/C)** | 弱點診斷核心架構、運算快照與前端閉環 | **PASS** | 弱點加權指數 (WI)、SVG 四軸雷達圖、專項練習推薦 |
| **INT-008 (A/B/C)** | 模考歷程與考科消長趨勢分析 | **PASS** | 模考歷程聚合、SVG 考科消長趨勢折線圖、10 視口 0px 溢出 |
| **INT-009 (A/B)** | 術科沙盒自動評測閉環與官方規則庫 | **PASS** | DOMParser 零腳本評測引擎、五大題組 35 條官方規則、診斷彈窗 |

> **依賴結論**：INT-001 至 INT-009 所有核心垂直切片已 100% 完工並通過獨立驗收，`INT-010` 啟動條件已完全滿足。

### 3. 治理文件版本差異澄清
- **歷史早期草案差異**：在 2026-11-25 撰寫之舊版 `CTK_CORE_MASTER_ROADMAP_2026_12_13.md` 中，INT-008 曾暫訂為「教師作業指派」、INT-009 曾暫訂為「管理員公告」、INT-010 曾暫訂為「正式雲端部署」。
- **正式有效基準確認**：依據 2026-11-26 治理委員會正式頒布之 `CTK_CORE_MASTER_ROADMAP_V2_2026_12_13.md` 與任務清冊 `CTK_CORE_01_TASK_REGISTER.md`，垂直整合批次已正式校正並執行完畢：
  - INT-008 為「模考歷程與考科成長分析」（已完工 PASS）。
  - INT-009 為「實戰沙盒程式碼自動評測閉環」（已完工 PASS）。
  - INT-010 正式定義為「**學生端全站導覽與跨模組 E2E 總體驗收（Core Platform Final E2E Acceptance & Navigation Integration）**」。

---

## 二、六大端到端（E2E）核心業務流程驗收規格

### 流程 1：首頁導覽與三端身分驗證 (Home Navigation & Identity Verification)

```mermaid
flowchart TD
    A["進入平台首頁 (/)"] --> B{"選擇身分行為"}
    B -->|訪客瀏覽| C["查看品牌介紹、17300考科導覽、AI介紹"]
    B -->|點擊登入/註冊| D["彈出 AuthModal"]
    D --> E["輸入帳密 (POST /api/auth/login)"]
    E --> F{"身分角色校驗"}
    F -->|STUDENT| G["跳轉 StudentDashboardPage / 學員專屬選單"]
    F -->|TEACHER| H["跳轉 TeacherDashboardPage / 班級管理選單"]
    F -->|ADMIN| I["跳轉 AdminDashboardPage / 管理後台選單"]
    E -->|帳密錯誤| J["401 錯誤提示，保留表單輸入"]
    G --> K["登出 (POST /api/auth/logout) -> 清除 Session & 回首頁"]
```

- **操作起點與步驟**：
  1. 訪客開啟 `https://code-to-know-web.onrender.com/`（或本地 `http://localhost:5173/`）。
  2. 點擊頂部導航欄「登入 / 註冊」按鈕，觸發 `AuthModal`。
  3. 依序測試 `STUDENT`、`TEACHER`、`ADMIN` 三種真實帳號登入。
  4. 驗證登入後 Cookie / Session 寫入，頂部導航自動替換為使用者名稱與角色專屬路由入口。
  5. 點擊「登出」，驗證後端 Session 作廢，前端狀態清空並重導向至公開首頁。
- **前端頁面與元件**：
  - `frontend/src/pages/public/HomePage.tsx`
  - `frontend/src/components/AuthModal.tsx`
  - `frontend/src/components/Navbar.tsx`
  - `frontend/src/context/AuthContext.tsx`
- **後端 API 與服務**：
  - `POST /api/auth/login`（驗證帳密、簽發 HTTP-Only Session）
  - `POST /api/auth/register`（建立帳號、賦予預設角色）
  - `GET /api/auth/me`（檢查目前 Session、回傳使用者與角色清單）
  - `POST /api/auth/logout`（銷毀伺服器 Session）
  - `GET /api/auth/csrf`（獲取 CSRF 防護 Token）
  - 服務層：`backend/src/modules/auth/auth.service.ts`
- **資料庫資料模型**：
  - `User`、`Role`（STUDENT, TEACHER, ADMIN）、`UserRole`、`UserProfile`、`Session`
- **預期結果**：
  - 正確帳密回傳 HTTP 200，附帶 `sessionToken` Cookie 與用戶資料。
  - 角色權限隔離生效：STUDENT 無法進入 `/admin`，TEACHER 僅能存取管轄班級。
- **失敗與降級情境**：
  - 帳密錯誤回傳 HTTP 401 `{ error: 'INVALID_CREDENTIALS' }`。
  - 後端未啟動時，若開啟 `VITE_DEMO_MODE=true`，前端 AuthContext 啟用 Demo 角色切換器，但介面必須顯示「離線展示模式」警示徽章，不得冒充連線成功。
- **驗收判定標準**：
  - **PASS**：三端登入均能正常貫穿真實 API、取得對應角色視圖，登出後 Session 確實銷毀。
  - **FAIL**：登入後未獲取角色、401 未妥善攔截、登出無效或出現未捕獲白屏。

---

### 流程 2：學科 605 題官方題庫練習 (Theory Question Bank Practice)

```mermaid
flowchart TD
    A["導覽至學科練習 (/theory)"] --> B["載入 17300 考科 (GET /api/certifications)"]
    B --> C["分頁載入題庫 (GET /api/questions?page=1)"]
    C --> D{"工作項目篩選"}
    D -->|工作項目 01| E["加載 236 題"]
    D -->|工作項目 02| F["加載 233 題"]
    D -->|工作項目 03| G["加載 71 題"]
    D -->|工作項目 04| H["加載 65 題"]
    E & F & G & H --> I["點擊選項作答"]
    I --> J{"即時核對答案"}
    J -->|答對| K["顯示綠色正確標記與官方解析"]
    J -->|答錯| L["顯示紅色錯誤標記 + 觸發 POST /api/wrong-questions/record"]
    L --> M["寫入 PostgreSQL 錯題本 (UNRESOLVED)"]
```

- **操作起點與步驟**：
  1. 登入學生帳號，點擊導航「學科刷題」（`/theory`）。
  2. 頁面自動載入 17300 網頁設計丙級考科結構。
  3. 依序切換工作項目 01 至 04，驗證總題數為 605 題。
  4. 進行關鍵字搜尋（例如「HTML」、「CSS」）及分頁切換。
  5. 點擊選項作答，驗證介面即時揭示正確答案與文字解析。
  6. 刻意作答錯誤，驗證網路請求發送 `POST /api/wrong-questions/record`。
- **前端頁面與元件**：
  - `frontend/src/pages/public/TheoryPracticePage.tsx`
  - `frontend/src/components/common/SourceBadge.tsx`
- **後端 API 與服務**：
  - `GET /api/certifications`
  - `GET /api/questions`（支援 query: `certificationId`, `subjectCode`, `page`, `pageSize`, `search`）
  - `POST /api/wrong-questions/record`（記錄錯題、更新掌握度狀態機）
  - 服務層：`backend/src/modules/questions/question.service.ts`、`wrongQuestion.service.ts`
- **資料庫資料模型**：
  - `Certification`、`Subject`、`Question`（605 筆）、`QuestionOption`（2,420 筆）、`WrongQuestionRecord`、`UnitProgress`
- **預期結果**：
  - 資料庫題數精確一致：工作項目 01（236 題）、02（233 題）、03（71 題）、04（65 題），合計 605 題。
  - 答題錯誤時，錯題即時寫入 DB，狀態設為 `UNRESOLVED`。
- **失敗與降級情境**：
  - 題庫 API 連線逾時，顯示「無法載入官方題庫，點擊重試」錯誤卡片，Demo 模式下允許讀取本地快照 `theoryQuestionsData.ts`。
- **驗收判定標準**：
  - **PASS**：605 題數量無誤，4 大工作項目切換流暢，答錯確實沉澱至資料庫錯題本。
  - **FAIL**：題數缺失、選項渲染異常、錯題未發送記錄請求。

---

### 流程 3：80 題隨機分層抽題模擬測驗 (80-Question Mock Exam Full Lifecycle)

```mermaid
flowchart TD
    A["進入模擬測驗頁 (/exam)"] --> B["點擊開始測驗 (POST /api/exams/generate)"]
    B --> C["伺服器分層抽題 (31+31+9+9 = 80 題)"]
    C --> D["前端渲染試卷 (100 分鐘倒數計時)"]
    D --> E["學員答題 (題號導航跳題、作答標記)"]
    E --> F["點擊交卷 (POST /api/exams/attempts/:id/submit)"]
    F --> G["伺服器核對答案快照，計算唯一成績 (每題1.25分)"]
    G --> H["寫入 ExamAttempt 與 ExamAnswerSnapshot"]
    H --> I["導向成績單頁面 (顯示總分、及格判定 >=60、答題分佈)"]
    I --> J["防作弊驗證: 重複交卷阻斷 (回傳 400 ALREADY_SUBMITTED)"]
```

- **操作起點與步驟**：
  1. 學生點擊「模擬測驗」（`/exam`），點擊「開始官方模擬測驗」。
  2. 後端生成測驗實體，前端接收 80 題題目（不含官方答案）。
  3. 驗證 100 分鐘倒數計時器正常遞減。
  4. 使用右側/底部題號導航卡切換題目、標記未答題。
  5. 完成作答後點擊「確認交卷」，傳送 `{ answers: Record<string, string>, spentSeconds }`。
  6. 伺服器核算成績後，跳轉即時成績診斷報告，顯示總得分（及格門檻 60 分）。
  7. 重新嘗試對同一 Attempt 發送交卷請求，驗證防重複作弊機制。
- **前端頁面與元件**：
  - `frontend/src/pages/public/MockExamPage.tsx`
  - 測驗計時器、題號導航列、交卷確認視窗
- **後端 API 與服務**：
  - `POST /api/exams/generate`（依照 31+31+9+9 分層抽題，建立 `ExamAttempt`）
  - `POST /api/exams/attempts/:id/submit`（防作弊算分、持久化作答快照）
  - `GET /api/exams/attempts/:id`（讀取歷史試卷核分結果）
  - 服務層：`backend/src/modules/exams/exam.service.ts`
- **資料庫資料模型**：
  - `ExamPaper`、`ExamAttempt`、`ExamAnswerSnapshot`（80 筆快照記錄）
- **抽題比例公式**：
  $$\text{工作項目 01: } 31 \text{ 題} + \text{工作項目 02: } 31 \text{ 題} + \text{工作項目 03: } 9 \text{ 題} + \text{工作項目 04: } 9 \text{ 題} = 80 \text{ 題}$$
  $$\text{每題得分: } 1.25 \text{ 分} \times 80 = 100 \text{ 分}$$
- **防作弊與安全防禦**：
  - 出卷 API 回傳之題目資料物件**嚴禁包含 `officialAnswer` 欄位**。
  - 前端僅傳送作答選項，分數**100% 由後端對照資料庫真值計算**。
  - 重複交卷必須回傳 HTTP 400 `{ error: 'ALREADY_SUBMITTED' }`。
  - 非本人 Attempt 存取回傳 HTTP 403（IDOR 防護）。
- **驗收判定標準**：
  - **PASS**：80 題分層配比精確，伺服器核分正確，快照解耦入庫，重複交卷成功攔截。
  - **FAIL**：前端外洩答案、題目非 80 題、算分邏輯由前端上送。

---

### 流程 4：學習數據中心、弱點診斷與成長分析 (Learning Analytics & Growth)

```mermaid
flowchart TD
    A["進入學習歷程頁面 (/progress)"] --> B["平行載入四大數據服務"]
    B --> C["時長心跳 (GET /api/student/study-time)"]
    B --> D["考科進度 (GET /api/questions 聚合)"]
    B --> E["弱點診斷 (GET /api/student/weakness-diagnosis)"]
    B --> F["模考歷程 (GET /api/student/exam-history & growth)"]
    E --> G["計算弱點指數 WI，渲染 SVG 四軸雷達圖"]
    E --> H["產出專項攻克推薦卡 (點擊直達該工作項目刷題)"]
    F --> I["渲染原生 SVG 模考分數成長趨勢折線圖"]
    F --> J["展示模考歷史明細清單與分頁"]
```

- **操作起點與步驟**：
  1. 學生在不同頁面操作停留，背景定時透過 `useStudyTimer` 發送研讀心跳。
  2. 導覽至「學習歷程」（`/progress`）。
  3. 檢查「總研讀時長」與「近 7 日研讀分佈」數據。
  4. 檢查「四大工作項目掌握度進度條」。
  5. 檢查「AI 弱點診斷雷達圖（原生 SVG）」與「四考科弱點指標卡」。
  6. 點擊弱點推薦卡中的「立即專項練習」，驗證自動帶入弱點考科參數並跳轉至刷題頁。
  7. 檢查「模擬考歷程記錄表」與「成績消長折線圖（原生 SVG）」。
- **前端頁面與元件**：
  - `frontend/src/pages/public/LearningProgressPage.tsx`
  - `frontend/src/components/weakness/WeaknessRadarChart.tsx`
  - `frontend/src/components/weakness/WeaknessSubjectCard.tsx`
  - `frontend/src/components/weakness/AdaptiveActionCard.tsx`
  - `frontend/src/components/weakness/WeaknessSummaryBanner.tsx`
  - `frontend/src/components/exam-history/ExamGrowthChart.tsx`
  - `frontend/src/components/exam-history/ExamHistoryList.tsx`
- **後端 API 與服務**：
  - `POST /api/student/study-time`（累計研讀秒數，限制 1~7200s）
  - `GET /api/student/study-time`
  - `GET /api/student/weakness-diagnosis`（雙軌新鮮度、WI 權重計算）
  - `GET /api/student/exam-history`（歷史模考清單）
  - `GET /api/student/exam-growth-analytics`（成長折線圖聚合數據）
  - 服務層：`student.service.ts`、`weaknessDiagnosis.service.ts`、`examHistory.service.ts`
- **資料庫資料模型**：
  - `StudyTimeLog`、`UnitProgress`、`WrongQuestionRecord`、`StudentWeaknessAnalysis`、`ExamAttempt`
- **弱點演算法防刷與容錯**：
  - 10 秒單飛防刷（Single-Flight）：頻繁呼叫直接回傳快取，不重算。
  - 冷啟動（無模考紀錄）：雷達圖顯示基準水線（或引導測驗提示），不得白屏或拋錯。
- **驗收判定標準**：
  - **PASS**：研讀時長真實累加，弱點雷達圖與模考折線圖正確繪製 SVG，點擊專項推薦能精準跳轉。
  - **FAIL**：圖表破損、無資料時畫面崩潰、時長未儲存。

---

### 流程 5：術科沙盒編輯與 35 條官方規則自動評測 (Practical Sandbox & Evaluation)

```mermaid
flowchart TD
    A["進入術科沙盒 (/student/practical/sandbox?task=1)"] --> B["切換 104301~104305 五大官方題組"]
    B --> C["載入官方題目素材與步驟指引"]
    C --> D["在線上編輯器撰寫 HTML/CSS"]
    D --> E["點擊儲存進度 (POST /api/practical-progress)"]
    D --> F["點擊工具列「開始官方術科自動評測」按鈕"]
    F --> G{"檢查是否存在 index.html"}
    G -->|缺失 index.html| H["回傳 INSUFFICIENT_DATA (0 條評測，嚴禁以子檔案替代)"]
    G -->|存在 index.html| I["啟動 DOMParser 靜態評測引擎 (500ms 節流鎖)"]
    I --> J["載入對應題組 7 條官方規則 (五大題組共 35 條)"]
    J --> K["執行靜態 AST/DOM 檢測 (2MB 截斷防護，零 JS 執行)"]
    K --> L["彈出 PracticalEvaluationModal 診斷報告"]
    L --> M["展示評測結果 (通過數/總規數/完成率/各規則明細)"]
    L --> N["獨立標記「人工覆核」項目 (待覆核/已通過/未通過)"]
```

- **操作起點與步驟**：
  1. 學生進入術科沙盒頁面（`/#student/practical/sandbox?task=1`）。
  2. 依序切換題組 1（104301 校園社團）、題組 2（104302 運動廣場）、題組 3（104303 國家公園）、題組 4（104304 電腦硬體）、題組 5（104305 音樂樂器）。
  3. 編輯檔案內容，點擊「儲存程式碼」，驗證代碼快照送往後端持久化。
  4. 刻意刪除 `index.html` 僅保留 `sub.html`，點擊「執行評測」，驗證首頁防禦攔截（回傳 `INSUFFICIENT_DATA`，不得錯誤給分）。
  5. 載入標準解答 HTML，點擊「開始官方術科自動評測」。
  6. 驗證 500ms 節流防重複點擊鎖定。
  7. 檢查彈出之 `PracticalEvaluationModal`：驗證規則條數（7 條/題組）、判定等級（PASS/FAIL/INSUFFICIENT_DATA）、人工覆核獨立狀態呈現。
- **前端頁面與元件**：
  - `frontend/src/pages/student/practical/PracticalSandboxPage.tsx`
  - `frontend/src/components/practical/PracticalEvaluationModal.tsx`
  - `frontend/src/utils/staticEvaluationEngine.ts`
  - `frontend/src/data/officialPracticalRules.ts`
- **後端 API 與服務**：
  - `GET /api/practical-progress`
  - `POST /api/practical-progress`（代碼快照與步驟進度）
  - 服務層：`backend/src/modules/practicals/practical.service.ts`
- **資料庫資料模型**：
  - `PracticalTask`（5 題組）、`PracticalStep`（71 步驟）、`PracticalProgress`、`PracticalStepProgress`
- **安全防護與邊界約束**：
  - **零代碼執行**：僅以 `DOMParser` 解析 DOM，**絕不執行 `eval()` 或 `<script>`**。
  - **輸入長度限制**：超逾 2MB 之輸入強制截斷並標記 `EVALUATION_ERROR`。
  - **首頁防禦（OBS-009B03-02）**：必須以 `index.html` 作為評測輸入，禁止 fallback 抓取子檔案或 CSS 檔。
- **驗收判定標準**：
  - **PASS**：五大題組 35 條官方規則均能正確執行檢核，評測彈窗清楚標示人工覆核項目，首頁防禦機制有效。
  - **FAIL**：執行學生 JS 腳本、缺少 index.html 仍計入通過、彈窗無法關閉。

---

### 流程 6：教師工作台與平台管理員後台 (Teacher & Admin Platform)

```mermaid
flowchart TD
    subgraph 教師端功能
        T1["登入教師帳號 (/teacher/dashboard)"] --> T2["查詢名下班級 (GET /api/classrooms)"]
        T2 --> T3["建立新班級 (POST /api/classrooms -> 產出 6 碼代碼)"]
        T3 --> T4["檢視班級學員名冊與成效 (GET /api/classrooms/:id/analytics)"]
        T4 --> T5["穿透查閱特定學員模考與術科進度"]
        T5 --> T6["作業指派區域 (標記為 PROTOTYPE / LocalStorage 暫存)"]
    end

    subgraph 管理員端功能
        A1["登入管理員帳號 (/admin/dashboard)"] --> A2["審查教師申請 (GET/POST /api/admin/teacher-applications)"]
        A2 --> A3["全站使用者管轄 (GET/PATCH /api/admin/users/:id)"]
        A3 --> A4["安全審計日誌檢視 (GET /api/admin/audit-logs)"]
        A4 --> A5["系統健康狀態檢視 (GET /api/health)"]
    end
```

- **操作起點與步驟**：
  1. **教師端流程**：
     - 以 TEACHER 登入，進入 `TeacherDashboardPage`。
     - 點擊「建立班級」，輸入班級名稱，驗證後端產出唯一 6 碼代碼。
     - 點選既有班級，檢視班級學員名單及平均模考分數。
     - 點擊特定學生，穿透檢視其個人模考與術科完成進度。
     - 檢查「作業指派模組」：確認介面有明確 Prototype 標記。
  2. **管理員端流程**：
     - 以 ADMIN 登入，進入 `AdminDashboardPage`。
     - 檢視「待審核教師申請」，執行核准或駁回操作。
     - 切換至「用戶治理」，搜尋特定用戶並測試啟用/停權開關。
     - 檢視「安全審計日誌」，驗證包含操作者 IP、時間戳與事件名稱。
     - 檢視「系統健全檢測」，驗證資料庫連線探針回傳 200 OK。
- **前端頁面與元件**：
  - `frontend/src/pages/public/TeacherDashboardPage.tsx`
  - `frontend/src/pages/public/AdminDashboardPage.tsx`
- **後端 API 與服務**：
  - 教師：`/api/teachers/my-application`、`/api/classrooms`、`/api/classrooms/:id/members`、`/api/classrooms/:id/analytics`
  - 管理員：`/api/admin/teacher-applications`、`/api/admin/users`、`/api/admin/audit-logs`、`/api/health`
  - 服務層：`teacher.service.ts`、`classroom.service.ts`、`admin.service.ts`
- **資料庫資料模型**：
  - `TeacherProfile`、`TeacherApplication`、`Class`、`ClassEnrollment`、`ClassAssignment`、`AuditLog`、`User`
- **重要落差標示（教師作業指派）**：
  - 教師作業指派在 Prisma 中雖有 `ClassAssignment` 結構，但目前前後端仍處於 `P14-GAM-014 Local Prototype` 階段（依賴 `teacherGameTaskManager.ts`）。
  - **嚴格驗收規範：E2E 驗收中此功能必須標記為 `PARTIAL (70%) / PROTOTYPE`，不得宣稱完成 Real API 整合。**
- **驗收判定標準**：
  - **PASS**：教師班級 CRUD、學員進度穿透與管理員審查/治理真實運作，未串接作業指派誠實標記。
  - **FAIL**：非所屬教師能看其他班級學生成績（IDOR 漏洞）、管理員功能未阻擋一般學生進入。

---

## 三、前後端與資料庫真實穿透對照矩陣 (E2E Penetration Matrix)

| E2E 流程 | 前端核心元件 / Hook | 後端 Controller / Service | 關聯 Prisma 實體模型 | 真實資料穿透驗證方式 |
|---|---|---|---|---|
| **1. 身分驗證** | `AuthModal.tsx`<br>`AuthContext.tsx` | `auth.controller.ts`<br>`auth.service.ts` | `User`, `Role`, `UserRole`, `Session` | 登入後於 PostgreSQL `Session` 表查核 SessionToken 與關聯 User ID |
| **2. 學科練習** | `TheoryPracticePage.tsx`<br>`SourceBadge.tsx` | `question.controller.ts`<br>`wrongQuestion.service.ts` | `Question`, `QuestionOption`, `WrongQuestionRecord` | 作答錯誤後，在 `WrongQuestionRecord` 表查核該題目是否新增記錄且 status = 'UNRESOLVED' |
| **3. 模擬測驗** | `MockExamPage.tsx`<br>`ExamTimer.tsx` | `exam.controller.ts`<br>`exam.service.ts` | `ExamPaper`, `ExamAttempt`, `ExamAnswerSnapshot` | 交卷後查核 `ExamAttempt` 分數值，以及 `ExamAnswerSnapshot` 中 80 題作答記錄 |
| **4. 數據中心** | `LearningProgressPage.tsx`<br>`WeaknessRadarChart.tsx` | `student.controller.ts`<br>`weaknessDiagnosis.service.ts` | `StudyTimeLog`, `StudentWeaknessAnalysis` | 心跳發送後查核 `StudyTimeLog` 今日秒數累加；重新整理確認弱點快照 |
| **5. 術科沙盒** | `PracticalSandboxPage.tsx`<br>`PracticalEvaluationModal.tsx` | `practical.controller.ts`<br>`staticEvaluationEngine.ts` | `PracticalTask`, `PracticalProgress` | 點擊儲存後查核 `PracticalProgress.codeSnapshot` 欄位是否儲存最新 HTML 字串 |
| **6. 教學管理** | `TeacherDashboardPage.tsx`<br>`AdminDashboardPage.tsx` | `classroom.controller.ts`<br>`admin.controller.ts` | `Class`, `TeacherApplication`, `AuditLog` | 建立班級後查核 `Class.code`；審查申請後查核 `TeacherApplication.status` |

---

## 四、Demo Mode 與 Real API 雙軌狀態對照表

全系統各模組必須嚴格區分以下五種狀態，嚴禁用展示模式代替真實驗收：

| 模組功能名稱 | 功能分類 | 正式狀態判定 | 說明與邊界約束 |
|---|---|:---:|---|
| **帳號註冊與登入驗證** | 身分安全 | **REAL_API** | 本地 PG17 與後端服務完整連線，具備 Cookie/Session 與 CSRF |
| **官方學科 605 題庫查詢** | 題庫核心 | **REAL_API** | 605 題官方題庫 Seed 入庫，支援分頁與關鍵字搜尋 |
| **80 題分層隨機出卷與核分** | 測驗核心 | **REAL_API** | 後端 31+31+9+9 抽題，伺服器唯一客觀核分與快照 |
| **研讀時長心跳紀錄** | 數據分析 | **REAL_API** | 1~7200s 原子累加，防止溢位與重複累計 |
| **錯題本生命週期狀態機** | 數據分析 | **REAL_API** | 答錯自動入庫，流轉 UNRESOLVED $\to$ REVIEWING $\to$ MASTERED |
| **弱點診斷與專項練習推薦** | 數據分析 | **REAL_API** | 弱點指數 (WI) 加權演算法，Read-Through 快照與 10s 冷卻 |
| **模考歷程與考科成長折線圖** | 數據分析 | **REAL_API** | 後端歷程聚合服務，原生 SVG 折線圖繪製 |
| **五大術科代碼儲存** | 術科沙盒 | **REAL_API** | 71 步驟種子資料，支援代碼快照與雙版本隔離 |
| **35 條官方規則自動評測** | 術科沙盒 | **REAL_API** | 原生 DOMParser 靜態檢測引擎，安全截斷與首頁防禦 |
| **教師班級與學員成效穿透** | 教學管理 | **REAL_API** | 班級 CRUD、6 碼加入代碼、名冊與成績統計穿透 |
| **管理員用戶管轄與審計日誌** | 系統治理 | **REAL_API** | 師資審核、停權開關、敏感操作日誌紀錄 |
| **教師作業指派與評量** | 教學管理 | **PROTOTYPE** | **前端 LocalStorage 暫存原型，尚未完成後端 API 閉環 (70%)** |
| **AI 智慧教練對話視窗** | AI 輔助 | **PROTOTYPE** | **前端預設情境對話，後端 AIChat 標記 NOT_IMPLEMENTED (P11)** |
| **雲端正式資料庫連線** | 部署維運 | **BLOCKED** | **AUTH-03 安全阻斷生效，嚴禁未經核准連線 Supabase Production** |

---

## 五、安全、權限與資料保護驗收規格

1. **RBAC 與跨角色垂直越權防護**：
   - 訪客存取 `/progress`、`/exam` 等需要登入之頁面：前端自動彈出 `AuthModal`，後端 API 回傳 HTTP 401。
   - 學生（STUDENT）身分存取 `/admin` 或呼叫 `/api/admin/*`：後端 `requireRoles(['ADMIN'])` 強制回傳 HTTP 403。
   - 教師（TEACHER）身分存取非名下班級 `/api/classrooms/:otherId/members`：後端 `classroomService` 驗證 `teacherId`，不符強制回傳 HTTP 403。
2. **IDOR 水平越權防護**：
   - 學生 A 嘗試讀取或提交學生 B 之 `ExamAttempt`（例如 `/api/exams/attempts/:otherAttemptId`）：後端強制校驗 `attempt.userId === req.user.id`，違者回傳 HTTP 403。
   - 學生 A 嘗試修改學生 B 之研讀時長或錯題紀錄：後端以 Session User ID 為唯一寫入來源，忽略 Body 中偽造之 `userId`。
3. **資料庫與機敏資訊安全防護守則**：
   - **禁止 Migration**：INT-010 驗收期間**嚴禁執行 `prisma migrate` 或直接變更資料庫結構**。
   - **禁止 Production 連線**：維持 `AUTH-03` 隔離鎖，嚴禁連線正式 Supabase 資料庫。
   - **敏感資料去敏化**：API 回傳與日誌中嚴禁輸出使用者密碼雜湊（`passwordHash`）、Token 金鑰或明文密鑰。

---

## 六、RWD 十視口響應式驗收規格

依據專案最高設計準則，驗收必須在真實 Chrome Headless（CDP）環境下對以下 10 種關鍵視口逐一量測：

| 視口代表類型 | 寬度 (Width) | 高度 (Height) | 代表設備環境 | 水平溢出容許量 (Max Overflow) |
|---|:---:|:---:|---|:---:|
| **超窄螢幕手機** | **320px** | 720px | 舊款輕巧手機 (iPhone SE 1st / 小螢幕) | **0px** |
| **主流 Android 手機** | **360px** | 800px | Samsung Galaxy / 平價 Android 設備 | **0px** |
| **標準 iOS 手機** | **375px** | 812px | iPhone mini / iPhone SE 2nd/3rd | **0px** |
| **主流 iOS 手機** | **390px** | 844px | iPhone 12 / 13 / 14 / 15 / 16 標準版 | **0px** |
| **大型旗艦手機** | **430px** | 932px | iPhone Pro Max / Plus 旗艦機型 | **0px** |
| **平板直向 (Tablet Portrait)** | **768px** | 1024px | iPad 9th/10th / Mini 直向顯示 | **0px** |
| **平板橫向 / 小型筆電** | **1024px** | 768px | iPad 橫向 / 11 吋小筆電 | **0px** |
| **標準筆記型電腦 (HD Laptop)** | **1280px** | 800px | 13 吋主流辦公筆電螢幕 | **0px** |
| **高解析度筆電 (Desktop/Retina)**| **1440px** | 900px | MacBook Pro 14 吋 / 2K 辦公螢幕 | **0px** |
| **全高畫質桌面 (FHD Monitor)** | **1920px** | 1080px | 24~27 吋標準桌面顯示器 | **0px** |

- **驗收量測標準**：
  $$\text{horizontalOverflowPx} = \max(0, \text{scrollWidth} - \text{clientWidth}) == 0$$
- **判定規則**：全站 6 大核心頁面在上述 10 視口之水平溢出值均必須為 **0px**。任何出現非預期橫向滾動軸之頁面，該視口直接判定為 FAIL。

---

## 七、OBS-009B04-01 前置修復條件與驗收標準

### 1. 缺陷根本原因（Forensic Audit）
在 INT-009-B-04/05 驗收中，評測彈窗（`PracticalEvaluationModal`）在 10 視口均達成 0px 溢出，但其背景頁面 `PracticalSandboxPage.tsx` 在第 312 行定義了：
```css
gridTemplateColumns: 'minmax(420px, 1fr) minmax(460px, 1.2fr)'
```
此設定強制編輯器與預覽視窗合計至少需要 $420\text{px} + 460\text{px} = 880\text{px}$ 寬度，導致在寬度小於 880px 之設備（320px 溢出 85px、360px 溢出 45px、375px 溢出 30px、390px 溢出 15px），頁面橫向強制被撐開。同時在 1280px（溢出 158px）與 1440px（溢出 78px）因最外層容器缺乏響應式最大寬度限制而產生滾動。

### 2. INT-010-B 前置修復技術規格（Fixing Specification）
在 INT-010-B 啟動前，必須優先實施以下響應式修復（本 INT-010-A 階段維持唯讀，不改代碼）：
1. **手機與平板直向斷點響應式（< 880px）**：
   - 工作區由 CSS Grid 雙欄並排，自動切換為單欄全寬佈局：`gridTemplateColumns: '1fr'`。
   - 啟用頁面既有之 `mobile-pane-switcher` 分頁標籤切換器，提供「代碼編輯」與「即時預覽」一鍵切換，確保使用者在手機端仍能順暢操作。
2. **桌面與極寬螢幕防護（>= 880px）**：
   - 外層容器加上 `max-width: 100%`、`box-sizing: border-box` 與外層包裝 `overflow-x: hidden`，徹底消除 1280px / 1440px 之水平溢出。
3. **功能保全承諾**：
   - 保持所有 Monaco/Textarea 代碼編輯能力、題組切換、儲存按鈕與「執行評測」按鈕 100% 可點擊且不跑版。

### 3. 前置修復驗收標準 (DoD)
- [ ] 執行 Chrome CDP 10 視口實測，`PracticalSandboxPage` 之 `horizontalOverflow` 在 320px～1920px 全數降為 **0px**。
- [ ] `PracticalEvaluationModal` 彈窗內部維持全視口 **0px** 溢出。
- [ ] 產出包含新度量數值之 `rwd_sandbox_remediation_results.json` 與 10 張實測截圖。
- [ ] 既有 13 項術科整合測試與 432 項全量測試 100% 維持綠燈。

---

## 八、測試案例與預期結果矩陣 (Test Cases Matrix)

| 案例代號 | 涵蓋流程 | 測試情境與輸入 | 預期輸出與驗收指標 | 依賴模組與測試套件 |
|---|---|---|---|---|
| `TC-E2E-001` | 流程 1 | 使用正確密碼登入學生帳號 | HTTP 200，取得 User 物件，跳轉學生儀表板 | `auth-lifecycle.test.ts` |
| `TC-E2E-002` | 流程 1 | 未登入存取 `/api/student/weakness-diagnosis` | HTTP 401 Unauthorized，拒絕存取 | `authenticate.ts` |
| `TC-E2E-003` | 流程 1 | 學生嘗試呼叫 `/api/admin/users` | HTTP 403 Forbidden，角色權限隔離成功 | `int004-student-teacher-admin.test.ts` |
| `TC-E2E-004` | 流程 2 | 查詢考科 17300 四大工作項目題數 | 回傳 605 題，各工作項目分別為 236, 233, 71, 65 題 | `questions-api.test.ts` |
| `TC-E2E-005` | 流程 2 | 學科練習答錯一題 | DB `WrongQuestionRecord` 新增該題紀錄，status = 'UNRESOLVED' | `int006-student-analytics.test.ts` |
| `TC-E2E-006` | 流程 3 | 請求生成 80 題模擬考卷 | 回傳 80 題，題號配比為 31, 31, 9, 9，且不含答案 | `exams-and-scoring.test.ts` |
| `TC-E2E-007` | 流程 3 | 提交模擬考試卷（答對 64 題） | 計算分數為 80.0 分（64 * 1.25），及格判定為 PASS | `exams-and-scoring.test.ts` |
| `TC-E2E-008` | 流程 3 | 重複對同一試卷發送交卷 | HTTP 400 `{ error: 'ALREADY_SUBMITTED' }` | `exams-and-scoring.test.ts` |
| `TC-E2E-009` | 流程 4 | 發送研讀時長心跳（500 秒） | HTTP 200，今日時長正確增加 500 秒 | `int006-student-analytics.test.ts` |
| `TC-E2E-010` | 流程 4 | 查詢弱點診斷（10 秒內連點 3 次） | 第 2、3 次直接回傳快取快照，不重算（防刷保護） | `weakness-diagnosis.test.ts` |
| `TC-E2E-011` | 流程 4 | 查詢模考歷程與考科消長 | 回傳按時間排序之測驗歷程，各考科得分趨勢完整 | `exam-history-and-growth.test.ts` |
| `TC-E2E-012` | 流程 5 | 術科沙盒缺失 index.html 執行評測 | 判定為 `INSUFFICIENT_DATA`，通過數 0，首頁防禦生效 | `sandbox-evaluation-frontend.test.ts`|
| `TC-E2E-013` | 流程 5 | 術科沙盒輸入超過 2MB 畸形代碼 | 截斷至 2MB，安全捕獲，不發生記憶體崩潰 | `static-evaluation-engine.test.ts` |
| `TC-E2E-014` | 流程 5 | 題組 104301~104305 完整標準解答評測 | 五大題組 35 條官方規則 100% 執行檢驗並輸出診斷 | `official-practical-rules.test.ts` |
| `TC-E2E-015` | 流程 6 | 教師建立新班級並查詢學員名冊 | 產出 6 碼代碼，名冊僅列出該班學生，不可跨班讀取 | `classroom-permission.test.ts` |
| `TC-E2E-016` | 流程 6 | 管理員審核通過教師申請 | 申請狀態變為 APPROVED，該用戶獲得 TEACHER 角色 | `admin.service.ts` |

---

## 九、證據留存要求 (Evidence Capture Standards)

在 INT-010-B 執行過程中，必須產出並留存以下具備時間戳與數位指紋之客觀證據：
1. **測試套件執行日誌**：
   - 執行 `npm run test:offline`（全量 432+ 項測試）之完整輸出記錄。
   - 執行 `sandbox-evaluation-frontend-integration.test.ts` 等 11 套核心測試之詳細報告。
2. **前端建置與型別檢查記錄**：
   - `cd frontend && npm run build`（`tsc && vite build`）之控制台輸出（必須 0 TS 錯誤，耗時與產物大小）。
3. **RWD 實機截圖與度量數據**：
   - 使用真實 Chrome CDP 腳本對 6 大頁面在 10 視口進行量測，產出 JSON 度量清冊（`rwd_e2e_results.json`）。
   - 截圖保存於 `docs/quality/rwd-evidence/e2e/`，檔名格式：`audit_rwd_<viewport>_<page>.png`。
4. **API 資料庫真實穿透查詢紀錄**：
   - 記錄至少 1 筆測驗交卷之資料庫查詢結果（含 `ExamAttempt` ID、分數、關聯快照數）。

---

## 十、INT-010-B 執行順序與完成定義 (DoD)

### 1. 建議執行階段順序 (Phased Execution)
- **Phase 0：前置清障（OBS-009B04-01 修復）**
  - 調整 `PracticalSandboxPage.tsx` 雙欄網格響應式，在 < 880px 自動切換單欄分頁，修復外層最大寬度。
  - 執行 CDP 10 視口量測，確認背景頁溢出全數降為 0px。
- **Phase 1：端對端全流程自動化與整合測試**
  - 執行 16 項 E2E 測試案例，驗證各流程前後端 API 與資料庫讀寫正常。
  - 驗證全量 432+ 項離線測試無回歸。
- **Phase 2：六大核心頁面 RWD 10 視口實測**
  - 針對首頁、刷題、模擬考、數據中心、術科沙盒、儀表板進行 10 視口 CDP 巡檢。
- **Phase 3：獨立驗收審查與收尾結案**
  - 獨立稽核員檢驗證據完整性，審查 Demo/Real API 狀態誠實度，產出 `INT-010-B 驗收報告`。

### 2. INT-010-B 完成定義 (Definition of Done)
- [ ] OBS-009B04-01 經實測背景溢出降為 0px，不影響沙盒操作功能。
- [ ] 六大 E2E 流程全數走通，16 項測試案例 100% 達成預期結果。
- [ ] 後端全量測試套件 100% 綠燈通過（0 Failures）。
- [ ] 前端 Production Build 0 TypeScript Errors。
- [ ] 10 視口（320px～1920px）水平溢出量全數為 0px，0 破版、0 白屏。
- [ ] 誠實標示未串接模組（如教師作業指派為 Prototype、AI 智慧教練對話後端為 Not Implemented）。
- [ ] 0 資料庫 Migration、0 敏感密鑰暴露、0 破壞性異動。

---

## 十一、未完成項目、風險評估與阻塞事項說明

1. **未完成項目標記（Non-Blocking Gaps）**：
   - **教師作業指派（ClassAssignment）**：目前仍為前端 LocalStorage 原型（`P14-GAM-014`），未完成真實後端 API 串接。此項目非學生核心檢定路徑，不阻礙學生端比賽展示，已在規格中明確標記為 `PROTOTYPE`。
   - **AI 智慧教練對話服務（AIChatSession）**：後端服務標記為 `NOT_IMPLEMENTED`，目前以本地 Fallback 引擎運作。因競賽展示以本地環境為主，不連線外部付費 LLM，此降級符合既定架構定案。
2. **潛在風險評估**：
   - **RWD 調整回歸風險**：修改沙盒背景工作區網格時，需嚴格防範影響 Monaco/Textarea 輸入框之高度計算，必須進行編輯功能回歸驗證。
   - **測試執行時間**：432 項測試在 Windows 環境約需 4 秒，E2E CDP 10 視口截圖預計需 15~25 秒，需預留足夠測試執行超時時間。
3. **阻塞事項清查（Blockers）**：
   - **正式雲端資料庫**：維持 `AUTH-03` 隔離鎖（BLOCKED），在專案負責人正式提供雲端資料庫並核准遷移前，嚴禁嘗試連線外部 Supabase。
   - **除上述安全限制外，全專案無任何阻礙 INT-010-B 執行之技術或架構阻塞**。
