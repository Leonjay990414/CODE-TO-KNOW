# CODE TO KNOW｜CTK-CORE-01-DB-002 官方 611 題學科題庫 Seed 管線與資料驗證報告
## Official 611 Theory Questions Seed Pipeline & Validation Report

**文件識別：** `docs/quality/CTK_CORE_01_DB_002_QUESTION_SEED_PIPELINE_REPORT.md`  
**任務代號：** `CTK-CORE-01-DB-002`  
**任務名稱：** Official 611 Theory Questions Database Seed Pipeline  
**專案代號：** `CTK-CORE-01`  
**品牌識別：** 碼上學｜CODE TO KNOW (AI 智慧學習與教育科技平台)  
**執行模式：** 題庫檢驗、模型映射與 Seed 工具準備（SEED PIPELINE PREPARATION & DRY-RUN ONLY：0 Cloud DB Access、0 Database Writes、0 Schema Modifications、0 Runtime Code Changes、0 Git Publication）  
**當前分支：** `develop`  
**HEAD Commit SHA：** `f617b00eea372fd7b2dd77cf05242016e4c79bba`  
**執行日期：** 2026-11-25  
**最終判定：** **🏆 PASS — SEED PIPELINE & DATA INTEGRITY VERIFIED**

---

## 一、題庫來源與原始版本查核（Source Audit）

- **來源檔案路徑：** `frontend/src/data/officialTheoryQuestionBank.json`
- **官方版本號：** `V115100817`
- **官方依據公文字號/文檔：** 勞動部勞動力發展署技能檢定中心 `173003A17.pdf`（網頁設計丙級學科測試參考資料）
- **公告生效日期：** 115 年 01 月 01 日（公告日：115 年 10 月 08 日）
- **官方考綱廢止題數：** **6 題**（依據官方公告修訂刪除，不納入有效題庫）
  - 工作項目 01：第 94 題、第 102 題、第 166 題、第 197 題、第 232 題
  - 工作項目 02：第 191 題
- **歷史題號最大值：** `611 題`
- **實際在冊有效題目總數：** **`605 題`**（$611 - 6 = 605$ 題，與檔案頭部 `totalOfficialActiveQuestions: 605` 100% 吻合）

---

## 二、題目資料完整性深度檢驗結果（Data Integrity Check）

經執行自動化檢驗程式，全數 605 題之檢驗數據如下：

| 檢驗項目 | 檢驗標準 | 實測統計結果 | 狀態判定 |
|---|---|:---:|:---:|
| **題目總數** | 與官方有效題數完全一致 | 剛好 **605 題** | **PASS** |
| **題目識別碼唯一性** | `q.id` 不得有任何重複 | 605 個 ID 全數唯一，0 重複 | **PASS** |
| **工作項目與題號唯一性** | `(officialSection, questionNumber)` 不得重複 | 605 組複合鍵全數唯一，0 重複 | **PASS** |
| **題幹內文字元齊備** | `q.question` 非空字串、去除空白長度 > 0 | 605 題題幹皆完整非空，0 缺漏 | **PASS** |
| **選項完整性** | 每題必須具備完整 A、B、C、D 四個選項 | 605 題全部具備 4 選項，共 **2,420 選項**，0 缺漏 | **PASS** |
| **選項內容非空** | `options.A/B/C/D` 內容字串長度 > 0 | 2,420 個選項皆有明確內文，0 空項 | **PASS** |
| **正解格式合法性** | `correctAnswer` 必須為 'A', 'B', 'C', 'D' | 605 題全數為單選大寫字母，無非法值 | **PASS** |
| **正解選項對應** | `options[correctAnswer]` 必須存在 | 605 題正解代碼 100% 對應至現有選項 | **PASS** |
| **正解分佈均衡度** | 選項平均分佈，無異常集中偏誤 | A: 144, B: 156, C: 159, D: 146 | **PASS** |
| **特殊符號與 HTML 標記** | 包含 HTML 語法標記之題目編碼完整性 | 38 題包含 HTML 語意符號，已妥善保留 | **PASS** |
| **圖片/附件引用** | 是否存在外部缺失之圖片附件 | 3 題提及圖片檔名，均屬 HTML 語法題幹，無外部附件缺失 | **PASS** |

### 工作項目分類統計比對：
- **工作項目 01（作業準備）：** 236 題（原最大題號 241，扣除廢止 5 題 = 236 題）
- **工作項目 02（應用軟體安裝及使用）：** 233 題（原最大題號 234，扣除廢止 1 題 = 233 題）
- **工作項目 03（系統軟體安裝及使用）：** 71 題（全數有效 = 71 題）
- **工作項目 04（資訊及安全）：** 65 題（全數有效 = 65 題）
- **合計：** $236 + 233 + 71 + 65 = 605$ 題。

---

## 三、Prisma Model 資料模型映射矩陣（Data Mapping Specification）

建立官方題庫 JSON 與既有 Prisma 資料模型之正式欄位映射規範：

### 1. `Certification`（檢定證照）
- **來源：** 勞動部 17300 網頁設計丙級全域配置
- **欄位映射：**
  - `id`: `generateDeterministicUuid('CERTIFICATION_17300')`（決定性 UUID，保證冪等）
  - `code`: `"17300"`（唯一鍵 `@unique`）
  - `name`: `"勞動部技能檢定 17300 網頁設計丙級"`
  - `level`: `"LEVEL_C"`
  - `category`: `"WEB_DESIGN"`
  - `officialVersion`: `"113/114年版 (V115100817)"`
  - `status`: `"ACTIVE"`

### 2. `Subject`（檢定科目 / 工作項目，共 4 筆）
- **來源：** `data.sections["01" ~ "04"]`
- **欄位映射：**
  - `id`: `generateDeterministicUuid('SUBJECT_17300_' + secCode)`
  - `certificationId`: `Certification.id`
  - `code`: `"17300-01"` 至 `"17300-04"`（唯一鍵 `@@unique([certificationId, code])`）
  - `title`: `"工作項目 01：作業準備"`、`"工作項目 02：應用軟體安裝及使用"`、`"工作項目 03：系統軟體安裝及使用"`、`"工作項目 04：資訊及安全"`
  - `examType`: `"THEORY"`
  - `displayOrder`: 1 至 4

### 3. `Question`（題目實體，共 605 筆）
- **來源：** `q in data.questions`
- **欄位映射：**
  - `id`: `generateDeterministicUuid('QUESTION_17300_' + q.id)`（決定性 UUID，解耦自增 ID，防重複灌入）
  - `subjectId`: 對應工作項目之 `Subject.id`
  - `officialNumber`: `q.questionNumber`（官方原始題號）
  - `questionText`: `q.question`（完整題幹）
  - `codeSnippet`: `null`
  - `questionType`: `"SINGLE_CHOICE"`
  - `difficulty`: `"MEDIUM"`
  - `correctAnswer`: `q.correctAnswer` ('A'/'B'/'C'/'D')
  - `explanation`: `q.explanation || "依據勞動部技能檢定 17300 網頁設計丙級官方標準解答"`
  - `sourceName`: `"勞動部技能檢定中心 173003A17 測試參考資料"`
  - `sourceUrl`: `"https://techbank.wdasec.gov.tw/examweb/owInform/TestReferData.aspx"`
  - `sourceVersion`: `"V115100817 (173003A17.pdf)"`
  - `status`: `"ACTIVE"`

### 4. `QuestionOption`（選項實體，共 2,420 筆）
- **來源：** `key in ['A', 'B', 'C', 'D']`
- **欄位映射：**
  - `id`: `generateDeterministicUuid('OPTION_17300_' + q.id + '_' + key)`
  - `questionId`: `Question.id`
  - `key`: `"A"`, `"B"`, `"C"`, `"D"`（唯一約束 `@@unique([questionId, key])`）
  - `text`: `q.options[key]`
  - `displayOrder`: 1 ('A'), 2 ('B'), 3 ('C'), 4 ('D')

---

## 四、Seed 工具實作與特色（Seed Tool Architecture）

- **工具路徑：** [`backend/prisma/seed-theory-questions.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/prisma/seed-theory-questions.ts)
- **架構特點：**
  1. **型別安全：** 內建完整 Zod Schema，於執行時即刻嚴格檢驗來源 JSON，杜絕髒資料流入。
  2. **決定性 UUID (Deterministic UUIDv5/SHA256)：** 所有主鍵均依據固定命名空間與來源唯一鍵生成，**無論執行多少次，同一題目之 UUID 永遠相同**，具備完美的冪等性（Idempotency）。
  3. **預設安全 Dry-Run 模式：** 執行時若未明確指定 `--execute`，預設一律採 `--dry-run` 模擬模式，僅在記憶體中建立模型與驗證關聯，**嚴格 0 資料庫寫入**。
  4. **錯誤回報機制：** 若 JSON 出現任何結構缺漏或非法選項，立即中斷並列出具體錯誤路徑與題目 ID，不靜默吞沒異常。

---

## 五、Dry Run 模擬執行與自動化測試（Dry Run & Test Results）

### 1. Dry Run 模擬執行成果
執行指令：`npx tsx prisma/seed-theory-questions.ts --dry-run`  
輸出紀錄摘錄：
```text
=============================================================================
  CODE TO KNOW (碼上學) - 官方 611 題學科題庫 Seed 管線工具
  執行模式：DRY-RUN 模擬檢驗模式 (0 資料庫寫入)
  來源檔案：frontend/src/data/officialTheoryQuestionBank.json
=============================================================================
[1/4] 來源 JSON 解析與 Zod 校驗：PASS (605 題有效，6 題官方刪除)
[2/4] 工作項目分類統計：
      - 工作項目 01: 236 題
      - 工作項目 02: 233 題
      - 工作項目 03: 71 題
      - 工作項目 04: 65 題
[3/4] Prisma 模型記憶體映射構建：
      - Certification 模型：1 筆 (17300 網頁設計丙級)
      - Subject 模型：4 筆 (工作項目 01～04)
      - Question 模型：605 筆
      - QuestionOption 模型：2,420 筆
[4/4] 執行結果：
      [DRY-RUN SUCCESS] 全部 605 題與 2,420 選項通過格式、關聯與約束驗證。
      [ZERO-WRITE AUDIT] 本次為 DRY-RUN 模式，資料庫寫入數量嚴格為 0。
=============================================================================
```

### 2. Vitest 自動化測試套件驗證
- **測試檔案路徑：** [`backend/tests/seed-theory-questions.test.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/tests/seed-theory-questions.test.ts)
- **執行指令：** `npx vitest run tests/seed-theory-questions.test.ts`
- **測試結果：** **10/10 測試全數通過（100% PASS）**，耗時 219ms。
  1. `should successfully parse official JSON and verify official header metadata` (PASS)
  2. `should contain exactly 605 active questions with non-empty text` (PASS)
  3. `should have zero duplicate IDs and zero duplicate (section, questionNumber) pairs` (PASS)
  4. `should have exactly 4 non-empty options (A, B, C, D) for every question` (PASS)
  5. `should have single valid uppercase correctAnswer in A, B, C, D matching an existing option` (PASS)
  6. `should correctly partition questions into 4 official sections matching header specification` (PASS)
  7. `should construct valid in-memory Prisma payloads for Certification, Subject, Question, and QuestionOption` (PASS)
  8. `should generate consistent and deterministic UUIDs across multiple invocations` (PASS)
  9. `should throw an error and list issues when validating invalid question payloads` (PASS)
  10. `should run Dry Run successfully with 0 database writes` (PASS)

---

## 六、資料庫零寫入稽核確認（Database Zero-Write Verification）

經由獨立檢查腳本 `scratch/verify_zero_writes.mjs` 直連本機隔離測試資料庫 `ctk_core01_db001_scratch`：
- **`Certification` 筆數：** **`0`**
- **`Subject` 筆數：** **`0`**
- **`Question` 筆數：** **`0`**
- **`QuestionOption` 筆數：** **`0`**
- **稽核判定：** **確認本次任務完全未向資料庫寫入任何一筆題庫資料，100% 恪守規範。**

---

## 七、受保護操作與專案規範查核

- **正式雲端資料庫操作：** `0 連線、0 寫入`。
- **Prisma Schema 修改：** `0 行修改`。
- **Migration 建立或執行：** `0 執行`。
- **Runtime 程式碼修改：** `backend/src/` 與 `frontend/src/` `0 行修改`。
- **.env 機密檔案修改：** `0 行修改`。
- **套件安裝：** `0 套件安裝`。
- **Git 提交或發布：** `0 Commit、0 Push、0 Merge、0 Deploy`。
- **既有工作區變更：** 6 個追蹤中修改檔案與未追蹤文檔目錄完整保留。
- **P10 任務狀態：** 未變更 P10 任務狀態，未代為核准 Gate 1。

---

## 八、下一個正式任務建議（Next Official Step Recommendation）

- **當前系統停靠點：** 官方 611 題題庫格式查核、資料映射矩陣、Seed 管線工具（含 Zod 校驗與決定性 UUID）以及 Dry Run 模擬全數就緒通過。
- **建議下一個任務：**  
  **`CTK-CORE-01-DB-003`**  
  **`Automated Database Backup & Point-in-Time Restore Scripts`**  
  *(或依據專案負責人授權，執行本機隔離庫的正式 Seed 匯入作業)*
- **授權提醒：** 後續若要執行實體資料庫寫入，必須取得專案負責人針對本機隔離庫 `ctk_core01_db001_scratch` 之「正式匯入執行授權（Execute Authorization）」。

---

## 九、最終驗收判定（Final Verdict）

本任務已徹底查明官方學科題庫資料結構與 605 題實體資料，完成全模型映射，完成 Seed 工具與 10 項單元測試，達成 100% 格式防呆與冪等性設計，且資料庫實體寫入嚴格為 0。

最終判定：

# 🏆 **PASS — SEED PIPELINE & DATA INTEGRITY VERIFIED**
