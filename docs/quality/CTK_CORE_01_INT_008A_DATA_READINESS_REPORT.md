# CTK-CORE-01｜INT-008-A 資料來源與資料庫就緒度審查報告
## Data Readiness & Schema Feasibility Audit for Mock Exam History & Growth Analytics

- **任務代號：** `CTK-CORE-01-INT-008-A`
- **報告類型：** DATA-READINESS & SCHEMA FEASIBILITY AUDIT
- **基準分支：** `develop`
- **基準 HEAD：** `d89511b95d84094ff6b9c6b82c8ca35f0a716d66`
- **檢驗檔案：**
  - `backend/prisma/schema.prisma`
  - `backend/src/modules/exams/exam.service.ts`
  - `backend/src/modules/exams/exam.controller.ts`
  - `backend/src/modules/students/weaknessDiagnosis.service.ts`
  - `backend/src/modules/students/weaknessDiagnosis.schema.ts`
  - `backend/src/modules/wrong-questions/wrongQuestion.service.ts`
- **執行原則：** READ-ONLY FEASIBILITY CHECK（嚴禁預設零 Schema 變更風險，以真實程式碼與模型約束為唯一依據）

---

## 一、核心資料模型結構檢驗 (Schema & Code Audit)

### 1. `ExamAttempt`（模擬考試卷歷程實體）
- **定義位置：** `backend/prisma/schema.prisma` L610–L633
- **模型欄位分析：**
  ```prisma
  model ExamAttempt {
    id                  String    @id @default(uuid()) // UUID v4，唯一且穩定
    userId              String    // 關聯 User.id，具備 @@index([userId, startedAt])
    examPaperId         String    // 關聯 ExamPaper.id
    assignedQuestionIds String?   @db.Text // 序列化之 80 題題目 ID 清單 (JSON 字串)
    startedAt           DateTime  @default(now()) // 測驗開始時間
    submittedAt         DateTime? // 交卷時間 (未完成/進行中為 NULL)
    durationSeconds     Int?      // 實質作答秒數 (交卷時鎖定)
    score               Float?    // 伺服器核算總分 (0.00 ~ 100.00)
    isPassed            Boolean?  // 是否及格 (score >= 60)
    correctCount        Int?      // 答對題數 (0 ~ 80)
    wrongCount          Int?      // 答錯題數 (0 ~ 80)
    status              String    @default("IN_PROGRESS") // "IN_PROGRESS", "SUBMITTED", "ABANDONED"
    createdAt           DateTime  @default(now())
    updatedAt           DateTime  @updatedAt

    user            User                 @relation(...)
    examPaper       ExamPaper            @relation(...)
    answerSnapshots ExamAnswerSnapshot[]
  }
  ```
- **核心發現：**
  1. `id` 採用標準 UUID v4，生命週期完全穩定，可作為歷程回溯與詳解查核之唯一 Primary Key。
  2. `status` 嚴格區分 `IN_PROGRESS`、`SUBMITTED`、`ABANDONED`。未交卷或作答中資料其 `submittedAt`、`score` 為 `NULL`，具備清晰的「未完成」語義邊界。
  3. **關鍵缺口：** `ExamAttempt` 實體表中**沒有直接儲存各考科（四大工作項目）的分數與題數**（僅存全卷總分 `score`、`correctCount`）。

### 2. `ExamAnswerSnapshot`（作答快照實體）
- **定義位置：** `backend/prisma/schema.prisma` L635–L658
- **模型欄位分析：**
  ```prisma
  model ExamAnswerSnapshot {
    id                    String   @id @default(uuid())
    attemptId             String   // FK to ExamAttempt.id (Cascade)
    questionId            String?  // FK to Question.id (SetNull，解耦題庫刪除)
    questionOrder         Int      // 卷內題號 (1 ~ 80)
    questionTypeSnapshot  String   @default("SINGLE_CHOICE")
    questionTextSnapshot  String   @db.Text // 交卷時題幹文字快照
    optionsSnapshot       String   @db.Text // 交卷時選項 JSON 字串
    correctAnswerSnapshot String   // 交卷時正確答案代碼 (如 'A', 'B')
    explanationSnapshot   String?  @db.Text // 解析快照
    userAnswer            String?  // 學生選填代碼 (未答為 NULL)
    isCorrect             Boolean  // 系統判定是否答對
    scoreWeight           Float    @default(1.25) // 單題配分 (80 * 1.25 = 100)
    scoreObtained         Float    @default(0.0)  // 實得分數
    timeSpentSeconds      Int      @default(0)    // 單題秒數
    answeredAt            DateTime @default(now())

    attempt  ExamAttempt @relation(fields: [attemptId], references: [id], onDelete: Cascade)
    question Question?   @relation(fields: [questionId], references: [id], onDelete: SetNull)

    @@unique([attemptId, questionOrder])
    @@index([attemptId, isCorrect])
    @@index([questionId])
  }
  ```
- **核心發現：**
  1. 交卷時由伺服器在同一資料庫交易內一次建立 80 筆快照（`exam.service.ts` L294–L297）。
  2. 每題包含學生答案 `userAnswer`、正確解答 `correctAnswerSnapshot` 與判定 `isCorrect`。
  3. **關鍵依賴：** 單題所屬考科（工作項目科目代碼 `secCode`）並未直接冗餘快照在 `ExamAnswerSnapshot` 本表中，而是透過 `questionId` 外鍵關聯至 `Question` 表再關聯至 `Subject`（見 `exam.service.ts` L368–L393）。
  4. 由於官方 605 題題庫在系統中屬於不可篡改的種子基礎資料，關聯永遠有效，因此在現有資料庫結構下，**完全能即時聚合還原歷次模考的四大工作項目成績與正確率**。

### 3. `StudentWeaknessAnalysis`（弱點診斷模型）
- **定義位置：** `backend/prisma/schema.prisma` L694–L710
- **模型欄位與程式行為分析：**
  ```prisma
  model StudentWeaknessAnalysis {
    id              String   @id @default(uuid())
    userId          String
    subjectId       String
    masteryLevel    Float    @default(0.0) // 掌握度 (0.00 ~ 1.00)
    weaknessTags    String?  @db.Text      // JSON: WeaknessTagsPayload
    suggestedAction String?  @db.Text      // JSON: SuggestedActionPayload
    createdAt       DateTime @default(now())
    updatedAt       DateTime @updatedAt

    user    User    @relation(...)
    subject Subject @relation(...)

    @@unique([userId, subjectId]) // 每個學生每個科目僅能有一筆紀錄！
    @@index([userId])
    @@index([subjectId])
  }
  ```
- **核心發現（重大架構限制）：**
  1. `@@unique([userId, subjectId])` 約束意味著：**此表為覆蓋更新（Upsert-in-place）的最新狀態快取表，並非歷史時間序列日誌（Append-only Event Log）！**
  2. 檢視 `weaknessDiagnosis.service.ts` L554–L570：每次觸發重算時，皆調用 `prisma.studentWeaknessAnalysis.upsert` 覆寫既有記錄。
  3. **結論：現有資料庫中，完全沒有保存歷史每一次弱點診斷（WI）的歷史紀錄！現有資料庫僅保存當前最新的一次 WI 快照！**

---

## 二、任務 A 七大強制提問之具體回覆與程式碼證據

### 提問 1：每次模考是否有獨立且穩定的 Attempt ID？
> **【是】每次模考皆有獨立、唯一且穩定的 UUID。**
- **模型依據：** `backend/prisma/schema.prisma` L611 `id String @id @default(uuid())`。
- **程式碼依據：** `backend/src/modules/exams/exam.service.ts` L114–L122：在 `generateExam` 呼叫時，即透過 `prisma.examAttempt.create` 生成並持久化該 Attempt ID，回傳給前端並用於交卷及核分查詢。

---

### 提問 2：是否能取得每次模考的完成時間、總分及各考科分數？
> **【部分是 (PARTIAL YES)】：完成時間與總分可直接取得；各考科分數需透過 JOIN 聚合即時計算，無法單表直接讀取。**
- **完成時間與總分：** 可直接於 `ExamAttempt` 取得：
  - 完成時間：`submittedAt` (`schema.prisma` L616)。
  - 總分：`score` (`schema.prisma` L618)。
- **各考科分數：**
  - `ExamAttempt` 表中**未開闢**考科拆解欄位。
  - 但每次交卷時皆有 80 筆 `ExamAnswerSnapshot`，可透過 `ExamAnswerSnapshot.question.subject`（`exam.service.ts` L368–L411）進行 `GROUP BY subject` 聚合，即時還原 4 大工作項目的總題數、答對數、配分及百分比。

---

### 提問 3：是否能還原歷次作答的正確率？
> **【是】能 100% 精準還原歷次作答的總體正確率與各題得分。**
- **依據：**
  - 全卷正確率：`ExamAttempt.correctCount / 80`（`schema.prisma` L620）。
  - 單題作答還原：`ExamAnswerSnapshot` 保存了交卷時的學生作答字串（`userAnswer`）、正確解答（`correctAnswerSnapshot`）以及核分布林值（`isCorrect`，`schema.prisma` L646）。即使題庫後續更動，快照亦不受影響。

---

### 提問 4：歷史弱點資料是永久快照、即時計算，還是快取？
> **【現況是可變快取 (Mutable Cache)，非永久歷史快照】**
- **依據：**
  - `backend/prisma/schema.prisma` L707 設有 `@@unique([userId, subjectId])`。
  - `backend/src/modules/students/weaknessDiagnosis.service.ts` L554–L570 執行的是原子 `upsert`，以當前時間點覆蓋舊值。
  - **這意味著：現有系統只有「當前最新弱點快取」，沒有「歷史弱點時間序列」！** 學生過去完成第一、第二次模考時當下的 WI 分數，目前**未被獨立留存**。

---

### 提問 5：若弱點診斷規則未來調整，是否會影響歷史比較的可信度？
> **【會，若採即時重算將造成歷史漂移；若採靜態快照但無版本標籤將造成語義混淆】**
- **分析：**
  - **情境 A（動態回溯重算）：** 若弱點診斷從 V2.2 調整為 V3.0，所有過去時間點的 WI 都按新公式重算。雖然各歷史點在數學標準上一致，但學生在 11 月看見的「68 分」可能會回溯變成「55 分」，違反使用者對歷史紀錄不可篡改之直覺。
  - **情境 B（靜態快照存儲）：** 若在交卷當下將 WI 快照下來，當規則演進時，歷史快照的 68 分（基於舊規則）與新快照的 55 分（基於新規則）直接畫在同一條趨勢線上，會造成比較基準失真。
  - **設計要求：** 歷史弱點紀錄**必須強制具備 `algorithmVersion` 標記**（例如 `V2.2`），且在前端圖表繪製時應給予版本標示或提示說明。

---

### 提問 6：是否需要新增歷史快照模型？
> **【是，若要達成「真正的歷史弱點對比」，強烈建議新增輕量歷史快照實體】**
- **架構評估：**
  - 若堅持不改 Schema，則歷史趨勢只能展示：
    1. 模考總分趨勢（有 `ExamAttempt.score`）。
    2. 各考科掌握度/答對率趨勢（從 `ExamAnswerSnapshot` 聚合）。
    3. **弱點診斷只能展示「當前最新一次」的雷達圖，無法繪製「前次模考 vs 本次模考」的歷史雷達疊圖。**
  - 若專案目標要求「第 4 項：比較歷次弱點診斷結果、第 5 項：了解弱點是否改善、持平或惡化」，就必須記錄每次模考交卷當下的考科 WI 水位。
  - **推薦方案：**
    - **方案 1（正式模型）：** 新增 `ExamWeaknessSnapshot`（或 `WeaknessHistory`）表，於交卷或診斷重算時寫入。
    - **方案 2（零 Schema 擴充相容）：** 將該次模考計算所得之 4 科 WI 與狀態，作為 JSON 字串儲存在 `ExamAttempt`（如現有未使用的 JSON 欄位或擴充新欄位）；但在當前既有 Schema 中，`ExamAttempt` 並無通用 JSON 欄位（`assignedQuestionIds` 僅存題目 ID 清單）。
  - **結論：不可謊稱既有 Schema 能無中生有產出歷史 WI。現有資料庫缺乏歷史 WI 儲存點！**

---

### 7. 是否可以完全使用既有 Schema？
> **【可以，但功能範疇必須明確降級，不可虛構功能】**
- **降級交付邊界（若完全零 Schema 變更）：**
  - ✅ **可完整支援：**
    1. 歷次正式模考紀錄列表（日期、狀態、總分、總題數、花費秒數）。
    2. 歷次模考各考科分數與答對率變化折線圖（即時從 `ExamAnswerSnapshot` 聚合）。
    3. 全真模考成績推移趨勢分析。
  - ⚠️ **受限功能（需採替代邏輯）：**
    1. **歷史弱點比較：** 無法從資料庫取出過去各次的歷史 WI。
    2. **改善/持平/惡化判定：** 必須改為以「**歷次模考中該考科的答對率 (Accuracy Rate) 變化**」作為客觀衡量標準，而非以「歷史 WI」對比；目前的 WI 僅展示當前最新狀態。
- **結論：** 若 PO 明確指示「本階段零 Schema 變更」，則系統應以「模考考科答對率時間序列 + 當前最新弱點雷達」實現閉環；若 PO 期望「歷次弱點雷達圖重疊對比」，則必須排定 Schema 擴充授權。

---

## 三、資料就緒度總結矩陣

| 分析項目 | 所需資料欄位 | 既有 Schema 是否具備 | 取得方式 | 限制與風險 |
|---|---|:---:|---|---|
| **模考歷程列表** | `attemptId`, `submittedAt`, `score`, `durationSeconds`, `status` | **具備 (100%)** | 直接查詢 `ExamAttempt` | 僅限本人或授權教師存取 |
| **歷次總分折線圖** | `startedAt`, `submittedAt`, `score` (時間序列) | **具備 (100%)** | 查詢 `ExamAttempt` 按時間排序 | 未完成/放棄模考須予排除或標記 |
| **各考科成績與掌握度** | 4 大工作項目之 `total`, `correct`, `accuracyRate` | **具備 (100%)** | 透過 `ExamAnswerSnapshot` JOIN `Question.subject` 聚合計算 | 查詢筆數隨模考次數增加，建議限制取最近 10~20 次 |
| **當前最新弱點診斷** | 4 科之 `weaknessIndex`, `status`, `suggestedAction` | **具備 (100%)** | 查詢 `StudentWeaknessAnalysis` (INT-007-B) | 僅有當前最新狀態 |
| **歷史弱點時間序列 (歷次 WI)** | 歷次模考交卷當下的 4 科 WI | **不具備 (0%)** | 現有表僅存最新狀態 (單表 Unique 覆蓋) | **若不改 Schema，無法呈現歷史 WI 折線** |

---
**審查判定：** `PARTIALLY READY`（既有 Schema 足以支援模考與考科成績歷程趨勢；但歷史 WI 儲存點缺失，若需歷史雷達圖需新增快照實體或採降級展示）。  
**記錄者：** Antigravity Engine (CTK-CORE-01)
