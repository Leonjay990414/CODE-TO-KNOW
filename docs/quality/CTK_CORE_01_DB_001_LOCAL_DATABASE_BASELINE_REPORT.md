# CODE TO KNOW｜CTK-CORE-01-DB-001 資料庫連線池與本機 PG17 初始化基準驗收報告
## Database Connection Pool & Local PG17 Initialization Baseline Report

**文件識別：** `docs/quality/CTK_CORE_01_DB_001_LOCAL_DATABASE_BASELINE_REPORT.md`  
**任務代號：** `CTK-CORE-01-DB-001`  
**任務名稱：** Database Connection Pool & Local PG17 Initialization Baseline  
**專案代號：** `CTK-CORE-01`  
**品牌識別：** 碼上學｜CODE TO KNOW (AI 智慧學習與教育科技平台)  
**執行模式：** 本機環境專用基準驗證（LOCAL DEVELOPMENT ONLY：0 Cloud DB Access、0 Schema Modifications、0 Runtime Code Changes、0 Package Installation、0 Git Publication）  
**當前分支：** `develop`  
**HEAD Commit SHA：** `f617b00eea372fd7b2dd77cf05242016e4c79bba`  
**執行日期：** 2026-11-25  
**最終判定：** **🏆 PASS — LOCAL PG17 BASELINE VERIFIED**

---

## 一、本機 Docker 與 PostgreSQL 17 環境檢查（Environment Discovery）

### 1. Docker Desktop 運行狀態
- **Docker 桌面引擎：** Docker Desktop 4.98.0 (245422)。
- **Docker Engine 版本：** 29.9.2（API: 1.56, Go: go1.26.10, OS/Arch: windows/amd64）。
- **Containerd 版本：** v2.4.2。
- **守護程序狀態：** 運行中且健康正常。

### 2. PostgreSQL 容器實體盤點
經執行 `docker ps -a` 盤點本機既有容器：
1. **`code_to_know_pg17_restore_sandbox` (目標驗證容器)：**
   - 映像檔：`postgres:17.11-alpine` (Digest: sha256:3540c0362c80...)。
   - 網路埠位映射：`127.0.0.1:5433 -> 5432/tcp`（綁定本機安全迴圈，不暴露公網）。
   - 狀態：`Up (healthy)`。
   - 資料庫版本：**`PostgreSQL 17.11 on x86_64-pc-linux-musl, compiled by gcc (Alpine 15.2.0) 15.2.0, 64-bit`**。
   - 身分角色：具備超級使用者 `postgres` 與專用還原帳號 `codetoknow_restore`。
2. **`code_to_know_postgres` (既有開發容器)：**
   - 映像檔：`postgres:16-alpine`，埠位 `127.0.0.1:5432 -> 5432/tcp`。
   - 用途：既有專案初始開發庫。
3. **安全隔離確認：**
   - 本次驗證目標**嚴格鎖定於本機 PostgreSQL 17.11 容器 (`code_to_know_pg17_restore_sandbox`)**。
   - 嚴格隔離，完全未觸碰任何 Supabase 正式雲端資料庫。
   - 機密安全：連線憑證自安全保管路徑讀取，未在終端機或報告中輸出任何明文密碼或完整連線字串。

---

## 二、隔離測試資料庫建立與安全驗證（Isolated Database Setup）

為嚴格杜絕污染或覆蓋既有開發庫（`code_to_know`）與還原庫，本次驗證建立獨立專用測試庫：

- **測試資料庫名稱：** `ctk_core01_db001_scratch`
- **資料庫擁有者：** `codetoknow_restore`
- **編碼與排序：** `UTF8`, `libc`, `en_US.utf8`
- **衝突檢查：** 建立前比對 `pg_database`，確認該資料庫名稱此前完全不存在。
- **初始狀態檢查：** 執行 `\dt` 確認初始資料表數量為 0（`Did not find any relations.`），為純淨空白庫。

---

## 三、Migration 可重現性驗證結果（Migration Reproducibility）

在純淨的 `ctk_core01_db001_scratch` 資料庫中，逐一重現並驗證既有 2 個 Migration 檔案：

### 1. 執行歷程與結果
1. **Migration 1 (`20261103000000_init`)：**
   - 內容：身分、角色、權限、使用者檔案、Session、教師申請與審計日誌基礎模型。
   - 執行結果：**SUCCESS (0 Error)**。
   - 產出物件：9 張資料表、31 個索引、8 個外鍵約束。
2. **Migration 2 (`20261108000000_add_business_models`)：**
   - 內容：公告、證照、題庫、學習進度、錯題本、班級、作業、術科題組、模擬試卷、AI 對話等 27 個業務模型與 `AnnouncementStatus` 列舉型別。
   - 執行方式：透過容器內部原生 UTF-8 管道執行，杜絕 Windows 終端管線編碼截斷問題。
   - 執行結果：**SUCCESS (0 Error)**。
   - 產出物件：27 張業務資料表、1 個 Enum、101 個索引、39 個外鍵約束、1 個互斥檢查約束 (`ClassAssignment_target_xor_check`)。
3. **Prisma 遷移元資料 (`_prisma_migrations`)：**
   - 成功寫入 2 筆遷移歷史紀錄，校驗碼與完成時間完整登記，`applied_steps_count = 1`。

### 2. Schema 結構一致性比對矩陣 (Schema Parity Matrix)

經查詢 `information_schema` 與 `pg_catalog`，結構數據統計如下：

| 結構指標 (Schema Metric) | `schema.prisma` 規格定義 | `ctk_core01_db001_scratch` 實測結果 | 一致性判定 |
|---|:---:|:---:|:---:|
| **業務資料表總數 (Tables)** | **36 張** | **36 張** | **100% 吻合** |
| **列舉型別 (Enums)** | **1 個** (`AnnouncementStatus`) | **1 個** (`AnnouncementStatus`) | **100% 吻合** |
| **索引總數 (Indexes)** | **132 個** (含 PK 與複合索引) | **132 個** | **100% 吻合** |
| **外鍵約束 (Foreign Keys)** | **47 個** | **47 個** | **100% 吻合** |
| **檢查約束 (Check Constraints)** | **247 個** (含 NOT NULL 與業務 Check) | **247 個** | **100% 吻合** |
| **Prisma 遷移表** | `_prisma_migrations` (2 筆) | `_prisma_migrations` (2 筆) | **100% 吻合** |

**36 張業務資料表清單驗收：**  
`AIChatMessage`, `AIChatSession`, `Announcement`, `AnnouncementRead`, `AuditLog`, `Certification`, `CertificationEnrollment`, `Class`, `ClassAssignment`, `ClassEnrollment`, `EmailVerificationToken`, `ExamAnswerSnapshot`, `ExamAttempt`, `ExamPaper`, `PasswordResetToken`, `PracticalProgress`, `PracticalStep`, `PracticalStepProgress`, `PracticalTask`, `Question`, `QuestionBookmark`, `QuestionOption`, `QuestionTag`, `QuestionTagRelation`, `Role`, `Session`, `StudentWeaknessAnalysis`, `StudyTimeLog`, `Subject`, `TeacherApplication`, `TeacherProfile`, `UnitProgress`, `User`, `UserProfile`, `UserRole`, `WrongQuestionRecord`。全數順利建立無遺漏。

---

## 四、連線池生命週期與健康檢查實測（Connection Pool & Health Check）

透過 `scratch/test_db001_connection_pool.mjs`，針對 PostgreSQL 17.11 隔離庫執行深入測試：

### 1. 連線池配置與基本連線
- **連線池參數：**
  - 主機與埠號：`127.0.0.1:5433` (PostgreSQL 17.11)
  - 帳號：`codetoknow_restore`
  - 容量：`max: 5`
  - 逾時配置：`idleTimeoutMillis: 10000`, `connectionTimeoutMillis: 5000`
- **`SELECT 1` 健康檢查：**
  - 實測延遲：**16.54ms ～ 21.38ms**。
  - 連線回傳：`healthy = 1`, `db = ctk_core01_db001_scratch`。
  - 狀態：**PASS**。

### 2. 並發查詢與連線複用 (Connection Reuse)
- 發起 10 筆並發查詢（`SELECT $1::int as query_id, pg_backend_pid() as pid`）。
- 實測結果：10 筆查詢全數成功，使用的後端 PID 集合為 5 個獨立進程，完全吻合連線池 `max: 5` 之上限，驗證連線池隊列排程與連線重用機制正常。
- 狀態：**PASS**。

### 3. 正常關閉與重新連線測試
- 調用 `pool1.end()` 執行正常資源釋放。
- 建立 `pool2` 重新發起連線查詢，成功回傳 `reconnected = 1`。
- 狀態：**PASS**。

### 4. Prisma Client 生命週期與模型查詢
- 透過 `@prisma/adapter-pg` 將 `pg.Pool` 封裝注入 `PrismaClient`。
- 實測執行查詢：
  - `prisma.$queryRaw`SELECT 1 as raw_val`` -> `[ { raw_val: 1 } ]` (**PASS**)
  - `prisma.user.count()` -> `0` (**PASS**)
  - `prisma.certification.count()` -> `0` (**PASS**)
  - `prisma.practicalTask.count()` -> `0` (**PASS**)
  - `prisma.examPaper.count()` -> `0` (**PASS**)
- 調用 `await prisma.$disconnect()` 正常斷開連線，無未釋放連線或懸掛 Handle。
- 狀態：**PASS**。

---

## 五、備份與復原基礎驗證（Backup & Disaster Recovery Drill）

在隔離測試環境中執行完整的冷備份與還原演練：

### 1. 備份程序驗證
- **備份工具：** 原生 PostgreSQL 17 `pg_dump`（版本：PostgreSQL 17.11）。
- **備份指令：** `pg_dump -U postgres -Fc -f /tmp/ctk_core01_db001_scratch.dump ctk_core01_db001_scratch`。
- **格式：** Custom-format compressed (`-Fc`)。
- **備份產物：**
  - 檔案路徑：`scratch/ctk_core01_db001_scratch.dump`
  - 檔案大小：**109,400 bytes (約 106.8 KB)**。
  - 完整性校驗：非空且二進位標頭校驗正確。
  - 狀態：**PASS**。

### 2. 還原程序驗證
- **還原目標庫：** 建立全新空白庫 `ctk_core01_db001_restore_scratch`。
- **還原工具：** 原生 PostgreSQL 17 `pg_restore`。
- **還原指令：** `pg_restore -U postgres -d ctk_core01_db001_restore_scratch /tmp/ctk_core01_db001_scratch.dump`。
- **還原後物件統計比對：**
  - 資料表總數：**37 張**（36 張業務表 + `_prisma_migrations`）。
  - 列舉型別：**1 個** (`AnnouncementStatus`)。
  - 索引總數：**133 個**。
  - 外鍵約束：**47 個**。
  - 遷移紀錄：**2 筆**完整保留（`20261103000000_init`、`20261108000000_add_business_models`）。
- **清理暫存：** 還原驗收完成後，已主動移除暫存驗證庫 `ctk_core01_db001_restore_scratch`，維持本機容器整潔。
- **狀態：** **PASS**。

---

## 六、環境風險與發現事項（Findings & Risks）

1. **Prisma CLI 與本機 PG17 埠位相容性注意事項：**
   - 現有 `backend/src/config/db-validation.ts` 中的 `validateDevelopmentDatabaseUrl` 硬性鎖定 `5432` 埠位（`allowed: 5432`）。
   - 當前本機 Docker 的 PostgreSQL 17 容器運行於 `5433` 埠位。
   - 在後續開發中，若需直接透過 `prisma` CLI 進行本機 PG17 操作，建議在未來受控的環境設定調整任務中，將 `5433` 正式增列為允許之本機開發/測試埠位，以利統一使用標準 CLI 命令。
2. **端到端無障礙驗證：**
   - 透過 Node.js 原生 `@prisma/adapter-pg` 與 `pg.Pool` 連線至本機 PG17（埠位 5433）之運行機制 100% 暢通，無任何語法、型別或版本不相容問題。

---

## 七、受保護操作執行數量統計（Zero-Touch Audit）

- **正式雲端資料庫操作：** `0 連線、0 寫入、0 變更`。
- **Prisma Schema 修改：** `0 行修改`（維持 `schema.prisma` 原始內容）。
- **Migration 原始檔修改：** `0 行修改`。
- **Runtime 程式碼修改：** `backend/src/` 與 `frontend/src/` `0 行修改`。
- **.env 機密檔案修改：** `0 行修改`。
- **套件安裝：** `0 套件安裝`。
- **Git 提交或發布：** `0 Commit、0 Push、0 Merge、0 Deploy`。
- **既有工作區變更保護：** 6 個追蹤中修改檔案與未追蹤文檔目錄完整保留。
- **P10 任務狀態：** 未變更 P10 任務狀態，未代為核准 Gate 1。

---

## 八、下一個正式任務建議（Next Official Step Recommendation）

- **當前系統停靠點：** 本機 PostgreSQL 17 基準已完全確立，36 張業務資料表在 PG17 上的遷移可重現性、連線池、Prisma Client 生命週期以及備份還原能力均經實測合格。
- **建議下一個任務：**  
  **`CTK-CORE-01-DB-002`**  
  **`Official 611 Theory Questions Database Seed Pipeline`**
- **下一個任務執行範疇：**
  1. 撰寫正式 Seed 資料腳本（讀取 `frontend/src/data/officialTheoryQuestionBank.json`）。
  2. 將官方 611 題學科題目完整灌入本機資料庫之 `Certification`, `Subject`, `Question`, `QuestionOption` 表中。
  3. 驗證入庫資料之科目分類（工作項目 01～04）、題號、正解選項完整性。

---

## 九、最終驗收判定（Final Verdict）

本任務已圓滿達成所有驗收標準，在全新隔離的本機 PostgreSQL 17.11 測試庫中重現全部 36 個模型之資料結構，連線池與健康檢查通過，完成備份還原演練，且嚴格守護受保護資產。

最終判定：

# 🏆 **PASS — LOCAL PG17 BASELINE VERIFIED**
