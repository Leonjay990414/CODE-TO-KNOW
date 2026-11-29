# CODE TO KNOW (碼上學)｜CTK-CORE-01-DB-003 品質報告
## Automated Database Backup & Restore Scripts Quality Report

**文件代號：** `docs/quality/CTK_CORE_01_DB_003_BACKUP_RESTORE_AUTOMATION_REPORT.md`  
**專案代號：** `CTK-CORE-01`  
**任務代號：** `CTK-CORE-01-DB-003`  
**任務名稱：** Automated Database Backup & Restore Scripts  
**優先等級：** P0 — Critical  
**執行時間：** 2026-11-25  
**驗收狀態：** **PASS**  
**安全邊界：** LOCAL DEVELOPMENT ONLY / 0 雲端連線 / 0 正式庫寫入 / 0 實體還原執行 (Dry-Run Only)

---

## 一、任務目標與執行邊界

建立 CODE TO KNOW 本機 PostgreSQL 17 資料庫的可重複使用自動備份與還原防呆工具，補足資料庫安全基礎。

本任務嚴格遵守下列限制：
- **禁止連線雲端：** 絕對禁止連線 Supabase 或任何雲端正式資料庫。
- **禁止修改 Schema：** 未修改 `backend/prisma/schema.prisma`，未建立任何 Migration。
- **禁止修改正式資料：** 未更動任何正式資料庫資料。
- **禁止實體資料庫還原：** Restore Preflight 預設且嚴格執行 Dry-Run，不刪庫、不建庫、不執行 `pg_restore` 實體寫入。
- **禁止覆蓋既有備份：** 嚴格防覆寫機制。
- **保留政策不自動刪除：** 保留政策預覽保證 0 刪除。

---

## 二、第一階段：現況盤點結果

| 盤點項目 | 檢查結果與實測事實 | 安全判定 |
|---|---|:---:|
| **PostgreSQL 容器與引擎版本** | 容器 `code_to_know_pg17_restore_sandbox`，映像檔 Alpine Linux 15.2.0，PostgreSQL 版本：`17.11`。 | **PASS** |
| **原生工具版本相容性** | 容器內 `pg_dump (PostgreSQL) 17.11`、`pg_restore (PostgreSQL) 17.11`，與引擎版本 100% 完全相符。Windows Host PATH 未安裝 pg_dump，由 Docker 工具鏈提供跨平台保障。 | **PASS** |
| **本機隔離資料庫連線設定** | 主機 `127.0.0.1`，連接埠 `5433`，超級帳號 `postgres`，專用還原帳號 `codetoknow_restore`，隔離測試庫 `ctk_core01_db001_scratch`。 | **PASS** |
| **WAL 歸檔與 PITR 現況** | `wal_level = replica`，`archive_mode = off`，`archive_command = (disabled)`。無任何連續 WAL 歸檔目錄與常駐程序。 | **PASS (確切記錄)** |
| **備份目錄 Git 追蹤風險** | 盤點 `.gitignore`：僅包含 `scratch/`、`tmp/`、`work/`，若建立根目錄 `backups/` 會遭 Git 誤追蹤。因此工具預設輸出至 `scratch/backups`，杜絕備份外洩。 | **PASS** |
| **既有備份檔保護** | 本地既有備份：`scratch/ctk_core01_db001_scratch.dump` 與暫存區 dump。防覆寫機制（`wx` 旗標與檔案存在檢查）確保既有檔案絕對不被覆蓋。 | **PASS** |

---

## 三、第二階段：備份工具實作 (`databaseBackupRestore.ts` & `backup_restore_tool.mjs`)

實作完成雙層架構工具：
1. **核心模組：** `backend/src/utils/databaseBackupRestore.ts`
2. **CLI 工具：** `scripts/database/backup_restore_tool.mjs`

### 具備核心功能：
1. **PostgreSQL Custom Format (-Fc)：** 原生自訂壓縮格式，具備 TOC 清單與跨表篩選能力。
2. **唯一檔名產生器 (`generateBackupFilename`)：** 檔名格式 `ctk_backup_<db>_<timestamp>_<entropy>.dump`，具備毫秒級 UTC 時間戳與 6 碼隨機熵，杜絕碰撞。
3. **SHA-256 數位指紋 (`calculateFileSha256`)：** 產製後立即計算全檔 SHA-256 Checksum。
4. **Manifest 詮釋資料 (`createBackupManifest`)：** 產製同名 `.manifest.json`，記錄時間戳、資料庫名稱、主機、埠位、引擎版本、檔案大小與 SHA-256。
5. **機敏資訊零洩漏：** 嚴格 Zod Schema 驗證，禁止包含 `password`、`token`、`secret`、`connectionString` 等任何機敏欄位。
6. **防覆寫保護：** 檔案寫入強制使用 `flag: 'wx'`，若目標檔案已存在立即拋出錯誤中止。
7. **備份完整性驗證：** 檢查檔案大小大於 0、二進位 Magic Header 為 `PGDMP`（`0x50 0x47 0x44 0x4D 0x50`）。

### 實機備份演練結果：
- **備份來源庫：** `ctk_core01_db001_scratch`
- **產出檔案：** `scratch/backups/ctk_backup_ctk_core01_db001_scratch_20261125104953_2486cf.dump`
- **檔案大小：** `101,016 bytes`
- **檔頭識別：** `PGDMP v1.16` (PostgreSQL 17 Custom Format)
- **SHA-256 Checksum：** `914B73A3A4744F73E15B6BB07B89BC96214E9561C6B10EA80C6A62EA77D5CEB9`
- **Manifest 路徑：** `scratch/backups/ctk_backup_ctk_core01_db001_scratch_20261125104953_2486cf.dump.manifest.json`
- **結果：** **PASS (100% 成功)**

---

## 四、第三階段：還原安全防呆工具 (Restore Preflight)

實作 `runRestorePreflight` 檢查工具，預設且嚴格限制為 **Dry Run**，執行項目：
1. **備份檔案存在性與大小查核：** 排除檔案遺失或 0 位元組空檔案。
2. **檔頭二進位格式查核：** 驗證前 5 位元組是否為 `PGDMP`。
3. **Manifest 完整性與 Schema 驗證：** 檢查必要欄位存在性、合法 JSON 與 Zod 驗證。
4. **檔案大小一致性：** 磁碟實體位元組數與 Manifest 紀錄比對。
5. **SHA-256 指紋精確比對：** 實時重算雜湊值，比對 Manifest 之 SHA-256。
6. **引擎版本相容性：** 查核是否為 PostgreSQL 17 相容備份。
7. **目標主機隔離防呆 (Target Host Guard)：**
   - 拒絕雲端主機：包含 `supabase.co`、`supabase.com`、`aws.com`、`neon.tech`、`render.com` 等一律拒絕。
   - 僅允許本機沙盒：`127.0.0.1`、`localhost`、`code_to_know_pg17_restore_sandbox`。
8. **目標資料庫隔離防呆 (Target Database Guard)：**
   - 拒絕系統與正式庫：`code_to_know`、`postgres`、`template0`、`template1`、`production`、`main`、`supabase` 等一律拒絕。
   - 僅允許 Scratch 命名規則：`^ctk_core\d{2}_db\d{3}_.*scratch$`。
9. **Dry Run 保證：** 本任務嚴格保證不執行實體 `pg_restore`，不刪庫、不建庫。

### Preflight 實測結果：
- 對產出之備份檔執行 Preflight，輸出 `READY_FOR_RESTORE_DRY_RUN_PASS`。
- 測試將目標設為 `code_to_know`：成功觸發 `[ISOLATION ERROR: PROTECTED DB]` 並中斷退出。
- 測試將目標設為 `db.xyz.supabase.co`：成功觸發 `[ISOLATION ERROR: BLOCKED CLOUD HOST]` 並中斷退出。
- 結果：**PASS (100% 安全攔截)**

---

## 五、第四階段：PITR 可行性獨立評估

依據現有 Docker PostgreSQL 17 容器實測數據，進行 PITR（Point-in-Time Recovery）可行性評估：

### 1. 現況設定參數查核：
- `wal_level`：`replica`（雖然具備 replica 級別，但無歸檔聯動）
- `archive_mode`：`off`（未啟用 WAL 歸檔）
- `archive_command`：`(disabled)`（未設定歸檔指令）
- `data_directory`：`/var/lib/postgresql/data`
- 連續 WAL 歸檔保存目錄：無掛載專用磁碟區
- 基礎實體備份（Base Backup）：無 `pg_basebackup` 定期基線與排程

### 2. PITR 核心條件落差：
PITR 的核心本質是「實體基礎備份 (Base Backup) + 連續無中斷的 WAL 記錄檔串流 (WAL Archiving) + 重放復原標記 (recovery.signal / recovery_target_time)」。
現有的 `pg_dump` 僅為「邏輯快照」，不包含交易日誌序列，無法回滾或前滾至任意微秒時間點。

### 3. 本機 Docker 環境風險：
1. **磁碟膨脹風險：** 在本機開發環境啟用持續 WAL 歸檔，每天將產生數十 GB 的未壓縮 WAL 檔案，極易導致本機 Docker 虛擬硬碟爆滿。
2. **非必要維運負擔：** 本機主要作為功能開發、測試與沙盒演練，冷備份 (`pg_dump -Fc`) 已足以達成測試重現與災難復原需求。

### 4. 評估結論：
**明確標記：`PITR NOT IMPLEMENTED`**  
本專案現階段本機環境不具備 PITR 實作條件，亦未啟用伺服器端 WAL 歸檔。未來若於生產伺服器評估實作，需建立專用 S3 / GCS WAL 串流管道與定期 `pg_basebackup` 排程。

---

## 六、第五階段：自動化單元測試結果 (`backend/tests/db-backup-restore.test.ts`)

採用專案既有 Vitest 框架，針對 Section 七 所列之 12 項驗證情境建立完整測試套件：

| 編號 | 測試案例說明 | 測試結果 |
|:---:|---|:---:|
| 1 | 備份檔名產生（包含時間戳、庫名與熵值，保證唯一性） | **PASS** |
| 2 | Manifest 格式與嚴格 Schema 驗證（機敏欄位零洩漏） | **PASS** |
| 3 | SHA-256 計算正確性（比對加密雜湊演算法） | **PASS** |
| 4 | SHA-256 不一致時拒絕通過（模擬竄改或不符情境） | **PASS** |
| 5 | 缺少備份檔時立即拒絕操作（Fail-Closed） | **PASS** |
| 6 | 不完整或損毀之 Manifest 拒絕通過 | **PASS** |
| 7 | Production 與 Supabase 雲端目標拒絕規則 | **PASS** |
| 8 | 非 Scratch/Test 隔離庫名稱拒絕規則 | **PASS** |
| 9 | Dry Run 保證（0 實體寫入，0 資料庫修改） | **PASS** |
| 10 | 備份失敗錯誤回報（空檔案或不存在時拋錯） | **PASS** |
| 11 | 防覆寫保護（禁止覆蓋同名 Manifest/Dump） | **PASS** |
| 12 | 保留政策預覽（候選標記，嚴格保證 0 檔案刪除） | **PASS** |

**測試執行數據：**
- **Test Files：** 1 passed (1)
- **Tests：** 12 passed (12)
- **通過率：** **100%**
- **執行耗時：** 557 ms

---

## 七、新增與修改檔案清單

### 1. 新增檔案
1. `backend/src/utils/databaseBackupRestore.ts`：備份還原核心模組（包含 Zod Schema、隔離防呆、SHA-256 校驗、Preflight 與保留政策預覽）。
2. `scripts/database/backup_restore_tool.mjs`：跨平台命令列工具（支援 `backup`、`preflight`、`retention-preview`）。
3. `backend/tests/db-backup-restore.test.ts`：12 項自動化測試套件。
4. `docs/quality/CTK_CORE_01_DATABASE_BACKUP_RESTORE_GUIDE.md`：本機備份與還原操作防呆手冊。
5. `docs/quality/CTK_CORE_01_DB_003_BACKUP_RESTORE_AUTOMATION_REPORT.md`：本品質驗收報告。

### 2. 修改檔案
1. `docs/master/CTK_CORE_01_TASK_REGISTER.md`：將 `CTK-CORE-01-DB-003` 標記為 `PASS`。

---

## 八、安全邊界與資料庫寫入查核

1. **是否有任何雲端資料庫連線：** **否 (0)**。未發起任何外部網路或 Supabase 連線。
2. **是否有任何正式資料庫寫入：** **否 (0)**。正式庫 `code_to_know` 與系統庫未受任何影響。
3. **是否有實體還原或刪除操作：** **否 (0)**。Preflight 嚴格保證 Dry Run，Retention Preview 保證 0 刪除。
4. **是否有 Schema 或 Migration 異動：** **否 (0)**。未改動 `backend/prisma/schema.prisma`。
5. **是否有安裝新 npm 套件：** **否 (0)**。完全使用現有 Node.js 原生模組、`crypto`、`zod` 與 `vitest`。

---

## 九、結論與下一步建議

`CTK-CORE-01-DB-003` 已完整具備自動化備份、SHA-256 數位指紋、詮釋資料 Manifest、Restore Preflight 隔離防呆與 12 項單元測試，全部達到驗收標準，判定為 **PASS**。

**下一個建議任務：**
- `CTK-CORE-01-DB-004`：Practical Task Baseline Data Verification & Step Seeding（術科題組一至五基礎資料與步驟結構盤點）。
- 或啟動 `CTK-CORE-01-BE-001`（題庫查詢 API 實作）。
