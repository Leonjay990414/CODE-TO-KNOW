# CTK-CORE-01-INT-006 最終驗收報告 (Final Acceptance Report)

**任務代號：** `CTK-CORE-01-INT-006`  
**任務名稱：** 學生學習數據中心、研讀時長追蹤、工作項目進度與錯題本閉環整合 (Student Learning Analytics, Study Time Tracking & Wrong-Question Closed-Loop Integration)  
**執行日期：** 2026-11-26  
**專案分支：** `develop`  
**基準提交：** `5bb4c2afef77100ab1714cf68e6069d3815db4da`  
**驗收結論：** **PASS (全數指標 100% 達成，零迴歸，零破壞)**

---

## 一、任務目標達成摘要

| 子任務項目 | 執行內容 | 驗收狀態 | 測試依據 |
|---|---|:---:|---|
| **INT-006-A<br>研讀時長真實追蹤** | 1. 建立 `POST /api/student/study-time`（支援防溢位 1~7200 秒校驗、原子累加更新、模組分類 `THEORY/PRACTICAL/MOCK_EXAM/AI_COACH`）。<br>2. 建立 `GET /api/student/study-time`（回傳總時長、近 7 日時長、各模組秒數分佈、近 7 日每日時長曲線）。<br>3. 前端自訂 Hook `useStudyTimer` 追蹤活躍標籤頁研讀時間，於背景定期回報，並於 `TheoryPracticePage`、`MockExamPage`、`CodeEditorPage` 完整掛載。 | **PASS** | `int006-live-verification.ts`<br>`int006-student-analytics-and-wrong-questions.test.ts` |
| **INT-006-B<br>四大工作項目動態進度** | 1. 依據官方 17300 考科四項工作項目（`17300-01`: 236 題、`17300-02`: 233 題、`17300-03`: 71 題、`17300-04`: 65 題，全量 605 題）進行動態試卷快照與錯題聚合。<br>2. 建立 `GET /api/student/progress-analytics`，計算真實答題數、正確率、熟練度，並輸出智慧強化推薦。<br>3. 徹底根除硬編碼 92%/85%/74%/60% 假數據，學生未練習呈現 `NOT_STARTED` (0%)，練習後真實遞增。 | **PASS** | `int006-live-verification.ts`<br>`int006-student-analytics-and-wrong-questions.test.ts` |
| **INT-006-C<br>錯題本前後端閉環** | 1. 建立 `POST /api/wrong-questions/record`，允許學科刷題與模擬考直接將錯誤題目收錄至 PostgreSQL 錯題本。<br>2. 串接既有狀態機流轉（`UNRESOLVED` → 連續答對 1 次 `REVIEWING` → 連續答對 2 次 `MASTERED` 攻克）。<br>3. `TheoryPracticePage.tsx` 答錯時非同步向後端登記；`LearningProgressPage.tsx` 支援在線快速複習 Modal 彈窗即時核分。 | **PASS** | `int006-live-verification.ts`<br>`int006-student-analytics-and-wrong-questions.test.ts` |
| **INT-006-D<br>學習歷程頁面真實化** | 1. 徹底重構 `LearningProgressPage.tsx`，移除「38.5 小時」、「45% 完成率」等硬編碼展示數據。<br>2. 串接 `studentApi.getProgressAnalytics()` 與 `wrongQuestionApi.getWrongQuestions()`。<br>3. 具備骨架載入（Loading Skeleton）、空狀態引導（Empty State）、網路異常重試機制（Error Retry），非訪客環境自動隱藏示範 Banner。 | **PASS** | 前端 Vite Production Build 0 錯誤（2.29s） |
| **資安與 IDOR 防禦** | 1. `rejectForgedOwnerFields` 防禦偽造 `id`、`userId` 參數。<br>2. `assertResourceOwnership` 確保學生 A 無法讀取或修改學生 B 之錯題與學習時數（IDOR 403 阻擋測試 PASS）。<br>3. 嚴格隔離本機測試環境，0 Supabase 操作，0 破壞性資料庫變更。 | **PASS** | Vitest IDOR 測試案例 100% 通過 |

---

## 二、Live PostgreSQL 17 驗證報告

**資料庫目標：** `ctk_core01_db001_scratch` @ `127.0.0.1:5433` (Docker: `code_to_know_pg17_restore_sandbox`)  
**執行腳本：** `backend/tests/int006-live-verification.ts`  
**執行結果：**

```
=============================================================================
  CTK-CORE-01-INT-006: Live PostgreSQL 17 End-to-End Sandbox Verification
  Target: ctk_core01_db001_scratch @ 127.0.0.1:5433
=============================================================================

[0] Database Identity Verification:
- Database Name: ctk_core01_db001_scratch
- Host: 172.17.0.2
- Port: 5432
- Engine: PostgreSQL 17.11 on x86_64-pc-linux-musl

[1] Testing Study Time Tracking API (INT-006-A)...
  -> Initial study time recorded: 120s
  -> Incremented study time: 180s
  -> Summary total hours: 0.1h, weekly hours: 0.1h
  -> By module: THEORY=180s, MOCK_EXAM=0s
  -> 7-day daily logs count: 7
  [PASS] Study Time Tracking verified!

[2] Testing 4 Official Work Items & Progress Analytics (INT-006-B)...
  -> Official Total Questions: 605
  -> Total Attempted: 0
  -> Completion Rate: 0%
  -> Subjects Count: 4
     - [17300-01] 工作項目 01：作業準備: 0/236 題 (0%, 狀態: NOT_STARTED)
     - [17300-02] 工作項目 02：應用軟體安裝及使用: 0/233 題 (0%, 狀態: NOT_STARTED)
     - [17300-03] 工作項目 03：系統軟體安裝及使用: 0/71 題 (0%, 狀態: NOT_STARTED)
     - [17300-04] 工作項目 04：資訊及安全: 0/65 題 (0%, 狀態: NOT_STARTED)
  [PASS] 4 Official Work Items progress analytics verified!

[3] Testing Wrong Question Closed Loop (INT-006-C)...
  -> Target Question: #1 - 「全球資訊網（ WWW ）」的英文為何？...
  -> Recorded wrong question recordId: 3c885f44-7ff9-4233-8be5-7501e3e5b729, status: UNRESOLVED, wrongCount: 1
  -> Review 1 (Correct): status=REVIEWING, consecutiveCorrect=1, isResolved=false
  -> Review 2 (Correct): status=MASTERED, consecutiveCorrect=2, isResolved=true
  [PASS] Wrong question state machine closed-loop verified!

[4] Verifying 37 Database Tables Integrity...
  -> Total tables in ctk_core01_db001_scratch: 37
  [PASS] 37 database tables intact and uncorrupted!

=============================================================================
  ALL LIVE SANDBOX VERIFICATION CHECKS PASSED FOR CTK-CORE-01-INT-006!
=============================================================================
```

---

## 三、自動化測試與回歸套件總結

1. **專屬單元與整合測試 (`int006-student-analytics-and-wrong-questions.test.ts`)：**
   - 7/7 測試案例全數 PASS (72ms)。
   - 包含：時長記錄原子累加、防溢位校驗、7 天統計、工作項目動態核算、錯題登記、狀態機二連對攻克流轉、多學生 IDOR 隔離防禦。
2. **後端全量離線測試套件 (`npm --prefix backend run test:offline`)：**
   - **27 個測試檔案全數通過 (27 passed)。**
   - **343 個測試案例全數通過 (343 passed)。**
   - **0 失敗，0 破壞性迴歸。**
3. **前端建構驗收 (`npm --prefix frontend run build`)：**
   - TypeScript `tsc` 校驗 0 錯誤。
   - Vite Production Bundle 在 2.29s 內順利編譯完成，0 Warning，0 Chunk Error。

---

## 四、修改與新增檔案清單

### 後端模組 (Backend)
- `backend/src/modules/students/student.schema.ts`：新增研讀時長輸入與查詢 Zod Schema。
- `backend/src/modules/students/student.service.ts`：實作 `recordStudyTime`、`getStudyTimeSummary`、`getProgressAnalytics`。
- `backend/src/modules/students/student.controller.ts`：新增學生端控制器方法。
- `backend/src/modules/students/student.routes.ts`：註冊 `/study-time` (POST/GET) 與 `/progress-analytics` (GET)。
- `backend/src/modules/wrong-questions/wrongQuestion.schema.ts`：新增 `RecordWrongQuestionInputSchema`。
- `backend/src/modules/wrong-questions/wrongQuestion.service.ts`：實作 `recordWrongQuestion`。
- `backend/src/modules/wrong-questions/wrongQuestion.controller.ts`：新增 `recordWrongQuestion` 控制器方法。
- `backend/src/modules/wrong-questions/wrongQuestion.routes.ts`：註冊 `POST /record` 端點。
- `backend/tests/int006-student-analytics-and-wrong-questions.test.ts`：單元與 IDOR 整合測試套件。
- `backend/tests/int006-live-verification.ts`：PostgreSQL 17 端到端驗證腳本。

### 前端頁面與服務 (Frontend)
- `frontend/src/services/api.ts`：補充 `studentApi.recordStudyTime`、`getStudyTime`、`getProgressAnalytics` 及 `wrongQuestionApi.recordWrongQuestion`。
- `frontend/src/hooks/useStudyTimer.ts`：新建主動研讀計時與自動分批回報 Hook。
- `frontend/src/pages/public/TheoryPracticePage.tsx`：串接 `useStudyTimer` 及答錯即時收錄至伺服器錯題本。
- `frontend/src/pages/public/MockExamPage.tsx`：串接 `useStudyTimer` 記錄模擬考研讀時間。
- `frontend/src/pages/public/CodeEditorPage.tsx`：串接 `useStudyTimer` 記錄術科練習時長。
- `frontend/src/pages/public/LearningProgressPage.tsx`：全面重構學習歷程頁面，串接即時數據、四考科掌握度條、伺服器錯題本及在線快速複習 Modal。

---

## 五、驗收簽核判定

- **功能完整性：** 100% 達成所有 INT-006 需求。
- **安全隔離性：** 100% 遵循 AUTH-03，未連線雲端資料庫，IDOR 防護堅固。
- **資料庫健全度：** PostgreSQL 17 容器 37 張表完好，605 題官方考題無失真。
- **正式評級：** **PASS**
