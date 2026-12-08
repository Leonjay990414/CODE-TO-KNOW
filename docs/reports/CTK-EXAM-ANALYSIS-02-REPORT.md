# CTK-EXAM-ANALYSIS-02-REPORT — 題庫解析全面優化 × 全真模擬考隨機化 × 教師題庫與組卷中心完整升級交付報告

> - **任務代號**：`CTK-EXAM-ANALYSIS-02`
> - **工作專案**：`C:\Users\user\Documents\CODE-TO-KNOW`
> - **開發分支**：`develop`（嚴格維持僅於本機 `develop` 分支開發；未修改 `main`、未部署 Staging／Production、未觸及 Production 資料庫）
> - **產出日期**：2026-12-08
> - **安全保留原則**：既有未提交變更（`Hero.tsx`、`AIScaffoldingDemo.tsx`、`scripts/database/backup-supabase-staging.ps1`、`scripts/database/rollout-supabase-staging.ps1`、`新增 文字文件.txt`、`docs/reports/CTK_AI_01_AUDIT_2026-12-05.md`）均完整保留未動，且絕不納入系統提交。

---

## 一、核心達成摘要（605 題解析改善、模擬考隨機化、教師題庫與組卷中心）

| 面向 | 完成狀態 | 實測關鍵數據與驗證結果 |
| :--- | :--- | :--- |
| **17300 題庫 8 面向深度解析與 PG 同步** | **PASS（本機已驗證）** | **605 題全數升級**：完整核實 **590** 題（`VERIFIED`）、待人工核對 **15** 題（`NEEDS_REVIEW`）、缺失 **0**、重複／疑似套版 **0**、答案不一致 **0**；PostgreSQL 17 `Question.explanation` 舊佔位字串由 **605 → 0**、`QuestionExplanationRecord` 由 **0 → 605** 全數同步。 |
| **全真模擬考題目與選項獨立隨機化** | **PASS（本機＋CDP 實測）** | 每場新測驗建立獨立 `attemptId` 與 128-bit `randomSeed`；題序與選項序各自獨立洗牌並保留真實 `QuestionOption.id`；`F5` 重整頁面自 PostgreSQL 100% 精準復原同場題序、選項序、已選 `optionId` 與剩餘秒數；重新開始則產出全新試卷與排列。 |
| **教師題庫管理與組卷／版本中心** | **PASS（本機＋CDP 實測）** | 新增「教師題庫管理中心」（12 維篩選、獨立題目與選項排序、非破壞性批次操作與品質檢查）與「教師組卷與試卷版本中心」（比例／手選組卷、防重複不足題回報、`ExamPaperVersion` 四種版本、班級派發與作答結果分析）。 |
| **權限隔離（RBAC）與手機版（RWD）** | **PASS（單元＋實機 CDP）** | 學生呼叫 `/api/teacher/*` 嚴格回傳 HTTP `403`；教師不可篡改官方原始題幹/答案且不可跨班派發（`403`）；`390×844` 手機版模擬考與教師介面水平溢位均為 `0`。 |
| **Staging / Production 線上驗證** | **NEEDS USER ACTION** | 本次工作範圍限定 `develop` 與本機環境，**尚未部署至 Render Staging／Production**，線上環境驗證待後續依程序發布後執行。 |

---

## 二、題庫解析品質盤點、全面優化與統計數據

### 1. 原始問題診斷
- **PostgreSQL 資料表：`Question.explanation` 605 題全數為佔位字樣**（「依據勞動部技能檢定 17300 網頁設計丙級官方標準解答」），導致全真模擬考交卷後顯示「`核實解析：依據勞動部技能檢定 17300 網頁設計丙級官方標準解答`」；同時 `QuestionExplanationRecord` 資料表為 **0 筆**。
- **JSON 知識庫殘留高度重複套版**：原 605 題解析雖無空字串，但 `574` 題 `examPoint` 採用固定長句、`454` 題 `distractorAnalysis` 含通用「屬於不同子項目或無關干擾條件」字樣、`598` 題 `practicalApplication` 共用 22 段底稿、且 WWW 等名詞概念分類偶有偏移（例如 `q17300-01-001` WWW 曾落入軟體分類）。

### 2. 八大結構化解析與品質檢查門檻（[explanation-quality.ts](file:///C:/Users/user/Documents/CODE-TO-KNOW/backend/src/modules/questions/explanation-quality.ts)）
每題均完整提供下列 8 項結構（同步寫入 [officialTheoryExplanations.json](file:///C:/Users/user/Documents/CODE-TO-KNOW/frontend/src/data/officialTheoryExplanations.json)、[official-theory-explanations.json](file:///C:/Users/user/Documents/CODE-TO-KNOW/backend/data/official-theory-explanations.json)、PG `Question` 與 `QuestionExplanationRecord`）：
1. **正確答案與選項內容**（`correctAnswer`, `correctAnswerText`）
2. **核心考試觀念**（`conceptTag`，如補齊 [kb_terms_extended.mjs](file:///C:/Users/user/Documents/CODE-TO-KNOW/backend/scripts/kb_terms_extended.mjs) 並修正 WWW/DNS/CSS/RWD/I/O 等分類）
3. **題目專屬考點說明**（`examPoint`）
4. **詳細解題與正解原理**（`correctAnalysis`，補齊 47 題進位／補數／單位換算／IPv4／Web Safe Color／opacity／RGB 等精算步驟）
5. **其他選項逐一分析**（`distractorAnalysis[]`，消滅套版字句，依概念對照、反向陳述、數值／IP／副檔名偏差具體說明混淆點與適用條件）
6. **相關知識與考試重點**（`practicalApplication`、`memoryTip`、`relatedConcepts[]`）
7. **官方資料來源與教材依據**（`officialSource`，標示 `173003A17.pdf` 工作項目、頁碼與題號，絕不拿來源冒充解析）
8. **解析核實狀態**（`status`: `VERIFIED | NEEDS_REVIEW | DRAFT` 與 `reviewReason`）

### 3. 17300 網頁設計丙級學科題庫統計（執行 `auditExplanationSet` 與 `sync-explanations-to-db.ts` 實測）

| 統計指標 | 改善前（舊版 DB + 舊版 JSON） | 改善後（最新實測） |
| :--- | ---: | ---: |
| **題目總數** | 605 | **605** |
| **已有完整解析數（`VERIFIED` + 非套版）** | 0（PG 皆為佔位 / JSON 含大量套版） | **590** |
| **已改善且通過品質門檻數** | — | **605**（100%） |
| **待核實解析數（`NEEDS_REVIEW`）** | 15 | **15** |
| **缺少解析數（`MISSING`）** | 0（JSON）/ 605（PG `QuestionExplanationRecord`） | **0** |
| **重複或疑似套版解析數** | 598（共用句型／實務底稿） | **0** |
| **與官方標準答案不一致數** | 0 | **0** |
| **PG `Question` 殘留佔位句數** | 605 | **0** |
| **PG `QuestionExplanationRecord` 筆數** | 0 | **605** |

> **15 題待核實（`NEEDS_REVIEW`）清單說明**：保留官方題本原字樣與標準答案不更動，誠實標註缺圖／缺程式截圖題（`q17300-01-240`, `q17300-01-241`, `q17300-02-199`, `q17300-02-200`, `q17300-02-224`, `q17300-02-225`, `q17300-03-071`）及官方錯字或標準差異題（`q17300-01-118`, `q17300-01-138`, `q17300-01-141`, `q17300-01-165`, `q17300-01-236`, `q17300-02-096`, `q17300-02-226`, `q17300-03-011`）。

---

## 三、全真模擬考隨機化實作架構

核心實作檔案：[exam-randomizer.ts](file:///C:/Users/user/Documents/CODE-TO-KNOW/backend/src/modules/exams/exam-randomizer.ts)、[exam.service.ts](file:///C:/Users/user/Documents/CODE-TO-KNOW/backend/src/modules/exams/exam.service.ts)、[MockExamPage.tsx](file:///C:/Users/user/Documents/CODE-TO-KNOW/frontend/src/pages/public/MockExamPage.tsx)、[mockExamStorage.ts](file:///C:/Users/user/Documents/CODE-TO-KNOW/frontend/src/utils/mockExamStorage.ts)。

1. **獨立考試識別碼與隨機種子**：每次建立模擬考均產生獨立 UUID `attemptId` 與 128-bit CSPRNG `randomSeed`；以 SHA-256 鍵控 Fisher-Yates（`seededShuffle`）同時獨立洗牌題目順序（4 大工作項目 31/31/9/9 分層抽題後混排，或全庫 605 題隨機抽 80 題）與每題選項順序，維持 80 題、100 分鐘、滿分 100（1.25 分/題）、60 分及格規格；若題數不足則明確拒絕並回報缺額，絕不以重複題目充數。
2. **選項原始 ID（`optionId`）不變性與答案判定**：
   - 進行中測驗僅傳回 `{ optionId, displayLabel ('A'~'D'), text }`，隱藏原始 `QuestionOption.key` 與標準答案。
   - 使用者點擊任一選項或複選項目，前端與草稿 API 均記錄真實 `optionId`（複選以逗號排序串接）。
   - 交卷評分由後端 `evaluateAnswerByOriginalOptionIds` 將學生送出的 `optionId` 集合對應回官方 `QuestionOption.key` 進行單選（`SINGLE_CHOICE`）、多選（`MULTIPLE_CHOICE`）與是非題（`TRUE_FALSE`）嚴格核分，並保留當下展示順序快照 `optionsSnapshot`、`selectedOptionIds` 與 `correctOptionIds`。
3. **重整復原與重新出題隔離**：
   - 作答期間每次選擇與標記皆透過 `PATCH /api/exams/:id/draft` 同步至 PostgreSQL（兼備本機快取）；頁面重新整理（`F5`）後透過 `GET /api/exams/active` 自伺服器重建**完全相同的題目順序、選項順序、已選 `optionId` 與計算後剩餘時間**。
   - 只有在使用者點選重新開始 / 再抽一次試卷呼叫 `POST /api/exams/generate` 時，才會產生新的 `attemptId`、`randomSeed` 與全新題序／選項排列。

---

## 四、教師題庫管理與組卷中心新增功能

核心模組：[teacher-exam.routes.ts](file:///C:/Users/user/Documents/CODE-TO-KNOW/backend/src/modules/teacher-exams/teacher-exam.routes.ts)、[teacher-exam.service.ts](file:///C:/Users/user/Documents/CODE-TO-KNOW/backend/src/modules/teacher-exams/teacher-exam.service.ts)、[TeacherQuestionBankPanel.tsx](file:///C:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/teacher/TeacherQuestionBankPanel.tsx)、[TeacherExamPaperCenterPanel.tsx](file:///C:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/teacher/TeacherExamPaperCenterPanel.tsx)、[TeacherDashboardPage.tsx](file:///C:/Users/user/Documents/CODE-TO-KNOW/frontend/src/pages/public/TeacherDashboardPage.tsx)。

1. **教師題庫管理中心（12 維篩選 × 獨立排序 × 非破壞性批次處理）**：
   - **篩選**：題型（單選／多選／是非）、科目、單元（01–04）、章節、分類標籤、關鍵字、題號／區間、難度、使用狀態（可用／已排除／已入卷／未入卷）、解析核實狀態。
   - **獨立排序**：題目順序（官方原序／題號正序／題號倒序／隨機排列／自訂上下移動）與選項順序（選項原序／選項隨機並顯示 `[原X]` 對照）完全分離控管。
   - **批次與隔離保護**：單選／全選本頁／取消選取、批次加入組卷、批次排除／恢復納入、批次設定分類、批次執行 `CHECK_EXPLANATION_STATUS` 解析品質檢查；教師編修僅寫入專屬 `TeacherQuestionCuration`，**絕不越權修改官方 `Question` 原題幹、選項或標準答案**。
2. **教師組卷中心、版本控制與班級派發**：
   - **組卷設定**：試卷名稱／說明、總題數、單元比例、題型比例、每題配分、及格分數、考試時間、隨機抽題／隨機題序／隨機選項、交卷顯示答案／解析與重複作答開關、開放與截止時間窗。
   - **組卷後操作**：試卷預覽（題數／題型／章節分布與標準答案核對）、儲存、複製試卷（Clone）、編輯設定、以及保存四類可追溯試卷版本（`FIXED_ORDER` 固定題序／`RANDOM_QUESTION_ORDER` 隨機題序／`RANDOM_OPTION_ORDER` 隨機選項／`CLASS_SCOPED` 班級專屬版）。
   - **班級發派與作答分析**：教師只可派發給自己管理的班級（`ClassAssignment.examPaperVersionId`）；學生於 [StudentDashboardPage.tsx](file:///C:/Users/user/Documents/CODE-TO-KNOW/frontend/src/pages/public/StudentDashboardPage.tsx) 點擊指派作業直接啟動對應版本 `#mock-exam?assignmentId=...`；教師可於分析分頁檢視該試卷各版本平均分、及格率、高低分、每題失分率與個別學生作答紀錄。

---

## 五、資料庫變更、Migration 與 API 清單

### 1. Prisma Schema 擴充與 Migration（本機 PG17 已套用；Production 未動）
- **新增 Migration**：[migration.sql](file:///C:/Users/user/Documents/CODE-TO-KNOW/backend/prisma/migrations/20261207210000_ctk_exam_analysis_02_upgrade/migration.sql)（全數加法欄位與新表，零資料遺失）
- **資料表擴充**：
  - `Question`：新增 `chapter`, `categoryTag`, `explanationStatus`
  - `QuestionExplanationRecord`：新增 `officialSource`
  - `ExamPaper`：新增 `description`, `creatorId`, `paperMode`, `drawStrategy`, `questionOrderMode`, `optionOrderMode`, `sectionRatioJson`, `typeRatioJson`, `pointsPerQuestion`, `randomizeDraw`, `randomizeQuestions`, `randomizeOptions`, `showCorrectAnswer`, `showExplanation`, `allowRetry`, `availableFrom`, `availableUntil`
  - `ExamAttempt`：新增 `randomSeed`, `paperVersionId`, `assignmentId`, `questionOrderMode`, `optionOrderMode`, `optionOrderMapJson`, `draftAnswersJson`, `draftMarkedJson`
  - `ExamAnswerSnapshot`：新增 `correctOptionIds`, `selectedOptionIds`
  - `ClassAssignment`：新增 `examPaperVersionId`
- **新增 Model（並已全部登錄於 [ownership.ts](file:///C:/Users/user/Documents/CODE-TO-KNOW/backend/src/utils/ownership.ts) `PRISMA_MODEL_OWNERSHIP_INVENTORY` 共 65 個 Models）**：
  - `ExamPaperItem`、`ExamPaperVersion`、`TeacherQuestionCuration`

### 2. API 端點清冊
- **學生端與共用模擬考端點（`/api/exams`）**：
  - `POST /api/exams/generate`（支援官方 80 題隨機抽卷或指定 `assignmentId` / `paperVersionId` / `examPaperId`）
  - `GET /api/exams/active`（頁面重整後復原進行中場次、完整題序、選項序、`draftAnswers` 與剩餘時間）
  - `GET /api/exams/:id`（依識別碼取得進行中或已交卷報告）
  - `PATCH /api/exams/:id/draft`（即時暫存學生勾選之 `optionId` 與複查標記）
  - `POST /api/exams/:id/submit`（依原始 `optionId` 核分、建立快照、同步錯題本）
  - `GET /api/exams/:id/report` / `GET /api/exams/history`（含來源試卷與版本標籤追溯）
- **教師端專用端點（`/api/teacher`，全面要求 `TEACHER` 或 `ADMIN`，`STUDENT` 回傳 `403`）**：
  - `GET /api/teacher/question-bank`
  - `POST /api/teacher/question-bank/batch`
  - `GET /api/teacher/exam-papers`
  - `POST /api/teacher/exam-papers`
  - `GET /api/teacher/exam-papers/:id`
  - `PATCH /api/teacher/exam-papers/:id`
  - `POST /api/teacher/exam-papers/:id/clone`
  - `POST /api/teacher/exam-papers/:id/versions`
  - `POST /api/teacher/exam-papers/:id/dispatch`
  - `GET /api/teacher/exam-papers/:id/analytics`

---

## 六、修改與新增檔案清冊

- **後端與資料庫**：
  - `backend/prisma/schema.prisma`
  - `backend/prisma/migrations/20261207210000_ctk_exam_analysis_02_upgrade/migration.sql`（新增）
  - `backend/prisma/seed-theory-questions.ts`
  - `backend/scripts/kb_terms.mjs`、`backend/scripts/kb_terms_extended.mjs`（新增）、`backend/scripts/generate_605_explanations.mjs`、`backend/scripts/sync-explanations-to-db.ts`（新增）
  - `backend/data/official-theory-explanations.json`
  - `backend/src/modules/questions/explanation-quality.ts`（新增）、`backend/src/modules/questions/explanation.service.ts`
  - `backend/src/modules/exams/exam-randomizer.ts`（新增）、`backend/src/modules/exams/exam.schema.ts`、`exam.controller.ts`、`exam.routes.ts`、`exam.service.ts`
  - `backend/src/modules/teacher-exams/*`（新增：`teacher-exam.schema.ts`, `teacher-exam.service.ts`, `teacher-exam.controller.ts`, `teacher-exam.routes.ts`）
  - `backend/src/modules/classrooms/classroom.service.ts`、`backend/src/app.ts`、`backend/src/utils/ownership.ts`
  - `backend/tests/ctk-exam-analysis-02.test.ts`（新增）、`backend/tests/idor-ownership.test.ts`
- **前端介面與資料**：
  - `frontend/src/data/officialTheoryExplanations.json`、`frontend/src/data/questionBankAdapter.ts`
  - `frontend/src/services/api.ts`、`frontend/src/context/NavigationContext.tsx`、`frontend/src/utils/mockExamStorage.ts`
  - `frontend/src/components/theory/DeepExplanationAiPanel.tsx`
  - `frontend/src/components/teacher/TeacherQuestionBankPanel.tsx`（新增）、`TeacherExamPaperCenterPanel.tsx`（新增）
  - `frontend/src/pages/public/MockExamPage.tsx`、`StudentDashboardPage.tsx`、`TeacherDashboardPage.tsx`、`frontend/src/styles/components.css`

---

## 七、測試驗證結果與誠實未完成聲明

| 驗證專案 | 執行指令 / 環境 | 最終實測結果 |
| :--- | :--- | :--- |
| 後端 TypeScript 編譯 | `npm --prefix backend run build` | **PASS**（`tsc` Exit `0`） |
| 前端 TypeScript + Vite 打包 | `npm --prefix frontend run build` | **PASS**（`1,723 modules transformed`，Exit `0`） |
| Prisma Schema 與遷移驗證 | `npx prisma validate` & `npx prisma migrate status` | **PASS**（`12 migrations`，本機 PG17 `Database schema is up to date!`） |
| 全套後端 Vitest 測試套件 | `npm --prefix backend run test:offline` | **PASS（57 files / 632 tests passed / 0 failed / 0 skipped）** |
| 605 題解析品質全庫檢查 | `auditExplanationSet` & `sync-explanations-to-db.ts` | **PASS**（`605` 題 0 錯誤、PG 0 佔位殘留、PG 605 筆完整寫入） |
| 實機 Chrome CDP + PG17 E2E | `verify_ctk_exam_analysis_02.mjs`（桌機 1440px & 手機 390px） | **PASS**（模擬考重整同序同選項復原 `reloadExactMatch: true`、再開新卷全新種子與題序 `attempt2IsDifferent: true`、RBAC `403`、教師 605 題篩選／獨立選項洗牌／批次品質檢查、組卷 v1→v2→派發班級→學生應試→教師結果分析全通；手機溢位 `0`、Console Error `0`、Exception `0`、5xx `0`） |

### 尚未完成項目與是否需要人工處理
1. **Staging／Production 雲端部署與雲端資料庫同步（`NEEDS USER ACTION`）**：本次依規定僅在 `develop` 與本機 PostgreSQL 17 執行，**尚未部署至 Staging 或 Production**，亦未對雲端執行 `prisma migrate deploy` 與 `seed:theory:staging`。待雲端依正常程序執行新 Migration（第 12 支 `20261207210000_ctk_exam_analysis_02_upgrade`）及題庫／解析同步並上線後，方可進行線上環境驗收。
2. **`15` 題標記 `NEEDS_REVIEW` 之官方題目對照**：涉及官方試題原件內嵌圖片（如 `q17300-02-199`, `200`, `224`, `225`, `03-071`, `01-240`, `241`）或官方解答文字勘誤（如 IPv6 分隔符、B2C2B/O2O），若日後透過教師／管理員上傳原題圖片切片後，可於後台將該 15 題更新並升格為 `VERIFIED`。
