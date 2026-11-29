# CODE TO KNOW｜CTK-CORE-01-INT-002 驗收報告
## 80 題模擬考、伺服器核分、成績紀錄與錯題本垂直整合驗收報告

**文件識別：** `docs/quality/CTK_CORE_01_INT_002_MOCK_EXAM_SCORING_REPORT.md`  
**任務代號：** `CTK-CORE-01-INT-002` (Batch 2)  
**任務名稱：** 80 題模擬考、伺服器核分、成績紀錄與錯題本垂直整合 (Mock Exam, Server Scoring, Grade Records & Wrong Question Notebook Vertical Slice)  
**執行日期：** 2026-11-25  
**驗收狀態：** **PASS — VERTICAL SLICE FULLY INTEGRATED & VERIFIED**  
**驗收環境：**
- PostgreSQL 17 本機沙盒容器：`code_to_know_pg17_restore_sandbox` (Port `5433`)
- 資料庫名稱：`ctk_core01_db001_scratch`
- Git 分支：`develop`
- 專案 HEAD：`f617b00eea372fd7b2dd77cf05242016e4c79bba`

---

## 一、任務目標與交付範圍

本任務為《COMPETITION DEADLINE ACCELERATION RULES》垂直整合第二批次（Batch 2），將模擬考、算分引擎、交卷快照與個人錯題本生命週期整合成可端對端操作的完整功能鏈路，解決過去僅有前端 LocalStorage、無後端權威核分與無防作弊機制的限制：

1. **資料庫 Schema 擴充與遷移**：
   - `ExamAttempt` 擴充 `assignedQuestionIds Text`（記錄抽題順序以維持考卷一致性）。
   - `WrongQuestionRecord` 擴充 `consecutiveCorrectCount Int`、`masteryStatus Text`（UNRESOLVED / REVIEWING / MASTERED）、`firstWrongAt`、`lastAttemptAt` 與相關索引。
   - 遷移已安全套用至本機 PG17 沙盒資料庫 `ctk_core01_db001_scratch`，並完成 Prisma Client 生成。
2. **80 題抽卷 API (`POST /api/exams/generate`)**：
   - 依官方比例自 4 大工作項目分層抽題（01: 31題、02: 31題、03: 9題、04: 9題 = 80 題）。
   - 考題合併後進行 Fisher-Yates 隨機打散，支援 100 分鐘全真與 60 分鐘練習模式。
   - **嚴格防作弊機制**：抽卷回應徹底剔除 `correctAnswer` 與 `explanation`，防止客戶端檢查作弊。
3. **伺服器唯一算分與快照 API (`POST /api/exams/:id/submit`)**：
   - 伺服器為唯一計分權威：單題 1.25 分，滿分 100 分，及格門檻 60 分。
   - **防重複提交（冪等性）**：已交卷紀錄（`SUBMITTED`）禁止重複計分或變更答案。
   - **IDOR 垂直越權防護**：非本人作答紀錄強制拋出 403 `OWNERSHIP_FORBIDDEN`。
   - **交易區塊原子寫入**：更新作答成績、批次寫入 80 題 `ExamAnswerSnapshot`、錯題自動 Upsert 進 `WrongQuestionRecord`。
4. **成績單與核分報告 API (`GET /api/exams/:id/report`)**：
   - 提供總分、答對題數、答錯題數、未答題數、作答秒數與 4 大工作項目個別答對率統計。
   - 80 題快照包含交卷當下試題文字、選項、正確答案與官方詳細解析。
5. **錯題本掌握度狀態機 API (`GET/POST /api/wrong-questions`)**：
   - 查詢錯題本：支援掌握度分組統計（總數、尚未掌握、複習中、已掌握）與工作項目篩選。
   - 錯題複習檢核 (`POST /:id/practice`)：
     - 答對第 1 次：`consecutiveCorrectCount = 1`，狀態轉移為 `REVIEWING`。
     - 連續答對第 2 次：`consecutiveCorrectCount = 2`，狀態轉移為 `MASTERED`（`isResolved = true`）。
     - 答錯：連續答對次數歸零，狀態重置為 `UNRESOLVED`，錯題次數 `wrongCount` 遞增。
6. **前端頁面整合 (`MockExamPage.tsx` & `api.ts`)**：
   - 封裝 `examApi` 與 `wrongQuestionApi`。
   - 抽取試卷與交卷算分直連後端 API，支援載入指示與防重複交卷防呆。
   - 動態顯示「資料庫連線 (PG17 官方題庫)」與「伺服器端核分認證 (防竄改快照)」安全徽章。
   - 離線與靜態展示容錯相容設計。

---

## 二、安全性與防作弊防護驗證 (Anti-Cheating & Security Audit)

| 檢驗維度 | 實作防護措施 | 檢驗結果 |
|---|---|:---:|
| **答案防洩漏** | `/api/exams/generate` 回傳前，深層剔除 `correctAnswer` 與 `explanation` 欄位 | **PASS** (80 題全數通過檢查，無任何洩漏) |
| **計分權威性** | 客戶端僅傳送 `{ answers: Record<string, string> }`，分數由後端對照 DB 答案運算 | **PASS** (60 對 20 錯精準計算為 75.00 分) |
| **防重複提交** | 驗證 `ExamAttempt.status === 'IN_PROGRESS'`，若為 `SUBMITTED` 拒絕受理 | **PASS** (拋出 400 `EXAM_ALREADY_SUBMITTED`) |
| **IDOR 越權防護** | 呼叫 `assertResourceOwnership`，驗證 `actor.id === attempt.userId` | **PASS** (跨帳號存取拋出 403 `OWNERSHIP_FORBIDDEN`) |
| **快照不可篡改性** | 交卷當下以原子交易將 80 題試題、選項、答案與解析完整寫入 `ExamAnswerSnapshot` | **PASS** (80 筆快照完整入庫) |

---

## 三、真實沙盒資料庫端對端驗證證據 (Port 5433 PG17 Sandbox)

透過 `backend/tests/int002-live-verification.ts` 針對 `ctk_core01_db001_scratch` 執行真實全鏈路測試：

```text
=== CTK-CORE-01-INT-002 Live Database Verification ===
[1] Total active questions in DB: 605
[2] Generating 80-question stratified mock exam...
- Attempt ID: b353da77-d953-4ccd-ac2b-e0fec80408cb
- Total Questions: 80
- Paper Title: 勞動部 17300 網頁設計丙級 學科全真模擬試卷
- Anti-cheat verification: PASS (0 answers/explanations leaked)
[3] Submitting exam answers to server scoring engine...
- Score: 75 / 100.00
- Correct Count: 60
- Wrong Count: 20
- Is Passed: true
- Snapshots Recorded: 80
- Section Breakdown Items: 4
[4] DB Snapshots verified: 80 / 80
[5] Checking Wrong Question Notebook in DB...
- Total Wrong Recorded: 20
- Unresolved Count: 20
- Reviewing Count: 0
- Mastered Count: 0
[6] Testing state machine on record: da0f1c6f-cc5b-4921-afbc-cb1cd1f47d26
- Initial Mastery Status: UNRESOLVED, Consecutive: 0
- Practice Step 1: Answering correctly...
  -> Status: REVIEWING, Consecutive: 1, Resolved: false
- Practice Step 2: Answering correctly 2nd consecutive time...
  -> Status: MASTERED, Consecutive: 2, Resolved: true
- Practice Step 3: Answering wrongly...
  -> Status: UNRESOLVED, Consecutive: 0, Resolved: false
=== ALL LIVE VERIFICATION CHECKS PASSED ===
```

---

## 四、自動化單元與整合測試套件結果 (Vitest Suite)

執行指令：`npm --prefix backend run test:offline`

```text
 Test Files  24 passed (24)
      Tests  316 passed (316)
   Start at  19:41:28
   Duration  3.48s
```

### 本次新增測試套件：`backend/tests/exams-and-scoring.test.ts` (8 項測試全數 PASS)
- `POST /api/exams/generate`: 驗證 80 題產生與 0 答案洩漏。
- `POST /api/exams/:id/submit`: 驗證伺服器端核分（75 分及格判定）、快照批次建立與錯題自動寫入。
- `POST /api/exams/:id/submit`: 驗證防重複提交（冪等性拒絕）。
- `POST /api/exams/:id/submit`: 驗證 IDOR 越權阻擋（403 禁止存取他人考卷）。
- `GET /api/wrong-questions`: 驗證錯題本清單與四大項目統計聚合。
- `POST /api/wrong-questions/:id/practice`: 驗證連續答對 2 次判定為 `MASTERED`（掌握）。
- `POST /api/wrong-questions/:id/practice`: 驗證答錯立即歸零並重置為 `UNRESOLVED`。
- `POST /api/wrong-questions/:id/practice`: 驗證錯題本 IDOR 越權阻擋。

---

## 五、前端建置檢驗 (Frontend Production Build)

執行指令：`npm --prefix frontend run build`

```text
> code-to-know-frontend@1.0.0 build
> tsc && vite build

vite v5.4.21 building for production...
transforming...
✓ 1667 modules transformed.
rendering chunks...
computing gzip size...
dist/index.html                                           3.85 kB │ gzip:  1.66 kB
dist/assets/MockExamPage-CmjXQtRu.js                     27.86 kB │ gzip:  7.97 kB
✓ built in 2.34s
```
TypeScript 型別檢查與 Vite 打包無任何錯誤與警告。

---

## 六、異動檔案清單 (File Inventory)

### 1. 資料庫與模型
- `backend/prisma/schema.prisma`：擴充 `ExamAttempt.assignedQuestionIds`、`WrongQuestionRecord` 連續答對與狀態機欄位與索引。
- `scratch/apply_int002_migration.sql`：本機 PG17 隔離沙盒遷移腳本。
- `scratch/seed_demo_and_paper.sql`：初始化 Demo 學生與 17300 試卷定義。

### 2. 後端核心模組
- `backend/src/modules/exams/exam.schema.ts`
- `backend/src/modules/exams/exam.service.ts`
- `backend/src/modules/exams/exam.controller.ts`
- `backend/src/modules/exams/exam.routes.ts`
- `backend/src/modules/wrong-questions/wrongQuestion.schema.ts`
- `backend/src/modules/wrong-questions/wrongQuestion.service.ts`
- `backend/src/modules/wrong-questions/wrongQuestion.controller.ts`
- `backend/src/modules/wrong-questions/wrongQuestion.routes.ts`
- `backend/src/app.ts`：掛載 `/api/exams` 與 `/api/wrong-questions` 路由。
- `backend/src/utils/ownership.ts`：將 `ExamPaper`, `ExamAttempt`, `ExamAnswerSnapshot`, `WrongQuestionRecord` 狀態更新為 `IMPLEMENTED`。

### 3. 前端介面與客戶端
- `frontend/src/services/api.ts`：新增 `examApi` 與 `wrongQuestionApi` 及其 TypeScript 型別定義。
- `frontend/src/utils/mockExamStorage.ts`：擴充 `attemptId` 與 `isLiveDatabase` 旗標支援。
- `frontend/src/pages/public/MockExamPage.tsx`：串接後端抽卷與核分 API，新增連線狀態徽章與防呆保護。

### 4. 測試與驗證腳本
- `backend/tests/exams-and-scoring.test.ts`：8 項單元與整合測試。
- `backend/tests/int002-live-verification.ts`：本機 PG17 沙盒全鏈路端對端自動化驗證腳本。

---

## 七、驗收結論

任務 `CTK-CORE-01-INT-002` 正式達成驗收標準：
- [x] 資料庫 Schema 擴充與 Migration 成功套用於 PG17 沙盒。
- [x] 後端 80 題分層抽卷 API 上線，完全阻絕答案洩漏。
- [x] 後端伺服器核分、作答快照與成績結算全鏈路通過。
- [x] 個人錯題本自動收錄與 3 段式狀態機運作無誤。
- [x] IDOR 越權與重複交卷防篡改防護驗證通過。
- [x] 前端 `MockExamPage` 成功串接後端 API，建置 0 錯誤。
- [x] 全端 24 個測試套件、316 項測試 100% PASS。

**判定結果：PASS**，准予標記完成並接續 `CTK-CORE-01-INT-003`（五大官方術科題組學習與沙盒代碼保存）。
