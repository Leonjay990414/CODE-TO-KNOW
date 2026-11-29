# CODE TO KNOW (碼上學)｜本機資料庫自動備份與還原防呆操作手冊
## Local Database Backup & Restore Preflight Operational Guide

**文件代號：** `docs/quality/CTK_CORE_01_DATABASE_BACKUP_RESTORE_GUIDE.md`  
**專案代號：** `CTK-CORE-01`  
**所屬任務：** `CTK-CORE-01-DB-003`  
**適用環境：** 本機 Windows 開發環境 + Docker PostgreSQL 17 沙盒 (`code_to_know_pg17_restore_sandbox`)  
**安全性宣告：** 嚴禁連接 Supabase 或任何雲端正式資料庫。預設僅限 Scratch/Test 隔離測試庫。

---

## 一、工具簡介與核心防護原則

為補足 CODE TO KNOW 平台本機 PostgreSQL 17 的資料庫安全基礎，本模組提供雙層操作介面：
1. **後端核心模組：** `backend/src/utils/databaseBackupRestore.ts`（以 TypeScript 實作，內建 Zod Schema、SHA-256 校驗與隔離防呆）。
2. **命令列工具：** `scripts/database/backup_restore_tool.mjs`（可在 Windows 終端直接執行）。

### 核心安全防護原則 (Fail-Closed)
1. **PostgreSQL Custom Format (-Fc)：** 採用原生壓縮自訂格式，支援資料表級別還原與精確 TOC 過濾。
2. **唯一檔名與防覆寫保護：** 每次備份依據資料庫名稱、UTC 時間戳記與 6 碼隨機熵值產生唯一檔名，若目標檔案已存在則立即中止拋錯。
3. **密碼與機敏資訊零洩漏：** Manifest、日誌與終端輸出嚴禁包含密碼、連線字串或認證 Token。
4. **還原前檢查（Restore Preflight）：** 還原前必先校驗檔頭 `PGDMP` Magic、檔案大小、SHA-256 數位指紋與 Manifest 完整性。
5. **雲端與正式環境絕對隔離：** 任何包含 `supabase.co`、`aws.com` 或 `production`、`code_to_know` 的目標主機與庫名一律強制拒絕。
6. **Dry-Run 預設保障：** Preflight 工具預設僅執行唯讀檢查，本任務絕不執行實體資料庫寫入或還原。
7. **保留政策預覽（Zero Deletions）：** 僅預覽過期候選備份清單，保證執行時刪除檔案數嚴格為 0。

---

## 二、命令列工具操作說明 (`backup_restore_tool.mjs`)

工具路徑：`scripts/database/backup_restore_tool.mjs`

### 1. 執行本機隔離庫自動備份

執行備份指令會自動呼叫容器原生 `pg_dump -Fc`，並在完成後立即進行 SHA-256 計算與 Manifest 產製：

```bash
# 語法
node scripts/database/backup_restore_tool.mjs backup --db <scratch_db> [--out-dir <目錄>]

# 範例：備份 DB-001 隔離庫
node scripts/database/backup_restore_tool.mjs backup --db ctk_core01_db001_scratch --out-dir scratch/backups
```

**輸出範例：**
```text
[CTK-BACKUP] Initiating automated backup for 'ctk_core01_db001_scratch'...
[CTK-BACKUP] Output dump path: scratch\backups\ctk_backup_ctk_core01_db001_scratch_20261125104953_2486cf.dump
[CTK-BACKUP] Running pg_dump inside container 'code_to_know_pg17_restore_sandbox'...
[CTK-BACKUP] Backup completed successfully.
[CTK-BACKUP] Dump file: scratch\backups\ctk_backup_ctk_core01_db001_scratch_20261125104953_2486cf.dump (101016 bytes)
[CTK-BACKUP] Header: PGDMP v1.16
[CTK-BACKUP] SHA-256: 914B73A3A4744F73E15B6BB07B89BC96214E9561C6B10EA80C6A62EA77D5CEB9
[CTK-BACKUP] Manifest: scratch\backups\ctk_backup_ctk_core01_db001_scratch_20261125104953_2486cf.dump.manifest.json
```

---

### 2. 執行還原前檢查 (Restore Preflight — Dry Run)

在進行任何還原之前，執行 Preflight 驗證備份檔案與目標隔離庫安全性：

```bash
# 語法
node scripts/database/backup_restore_tool.mjs preflight --dump <備份檔路徑> --target-db <目標隔離庫>

# 範例：對 DB-001 備份進行還原前檢查
node scripts/database/backup_restore_tool.mjs preflight \
  --dump scratch/backups/ctk_backup_ctk_core01_db001_scratch_20261125104953_2486cf.dump \
  --target-db ctk_core01_db001_restore_scratch
```

**輸出範例：**
```text
=== RESTORE PREFLIGHT AUDIT REPORT (DRY-RUN) ===
Dump Path:   scratch/backups/ctk_backup_ctk_core01_db001_scratch_20261125104953_2486cf.dump
Target:      ctk_core01_db001_restore_scratch on 127.0.0.1:5433
Mode:        DRY RUN (Zero restore execution)
------------------------------------------------
[PASS] Format Header: Valid PGDMP (Version 1.16)
[PASS] Manifest Loaded: Version 1.0.0, Engine: PostgreSQL 17.11
[PASS] File Size Check: 101016 bytes matches manifest
[PASS] SHA-256 Checksum: 914B73A3A4744F73E15B6BB07B89BC96214E9561C6B10EA80C6A62EA77D5CEB9 verified
[PASS] Isolation Guard: 'ctk_core01_db001_restore_scratch' on '127.0.0.1' approved as safe scratch target
------------------------------------------------
Status: READY_FOR_RESTORE_DRY_RUN_PASS
Live Restore Executed: FALSE (Dry-Run guaranteed)
```

**防呆攔截示範（若誤填正式庫名稱）：**
```bash
node scripts/database/backup_restore_tool.mjs preflight \
  --dump scratch/backups/...dump \
  --target-db code_to_know
```
**攔截結果：**
```text
[FATAL ERROR] [ISOLATION ERROR: PROTECTED DB] Database 'code_to_know' is a protected database name.
```

---

### 3. 備份保留政策預覽 (Retention Policy Preview)

預覽保留清單與過期候選檔案，本功能嚴格保證不刪除任何檔案：

```bash
# 語法
node scripts/database/backup_restore_tool.mjs retention-preview [--dir <備份目錄>] [--keep <保留筆數>] [--days <保留天數>]

# 範例
node scripts/database/backup_restore_tool.mjs retention-preview --keep 5 --days 7
```

**輸出範例：**
```text
[RETENTION PREVIEW] Directory: C:\Users\user\Documents\CODE-TO-KNOW\scratch\backups
[RETENTION PREVIEW] Rule: Keep latest 5 backups OR within 7 days
Total Backups Found: 1
Backups Retained:    1
  + [KEEP] ctk_backup_ctk_core01_db001_scratch_20261125104953_2486cf.dump
Candidates to Expire: 0
[SAFETY] Files Deleted: 0 (Preview only. No files were removed.)
```

---

## 三、Manifest 詮釋資料結構規範

每個備份檔均對應一個 `<dump_file>.manifest.json`，嚴格遵守 Zod Schema 驗證：

```json
{
  "manifestVersion": "1.0.0",
  "createdAt": "2026-11-25T10:49:53.000Z",
  "database": "ctk_core01_db001_scratch",
  "host": "127.0.0.1",
  "port": 5433,
  "engineVersion": "PostgreSQL 17.11",
  "format": "custom",
  "dumpFileName": "ctk_backup_ctk_core01_db001_scratch_20261125104953_2486cf.dump",
  "dumpFileSize": 101016,
  "dumpFileSha256": "914B73A3A4744F73E15B6BB07B89BC96214E9561C6B10EA80C6A62EA77D5CEB9",
  "environment": "local-sandbox",
  "notes": "Automated CTK PostgreSQL 17 Custom Format Backup"
}
```

---

## 四、常見疑難排解 (Troubleshooting)

1. **問：備份時出現 `[ISOLATION ERROR: BLOCKED CLOUD HOST]`？**
   - 答：目標主機設定了非允許的本地沙盒主機（例如包含 Supabase 或 AWS 網域）。本工具僅允許本機 Docker 沙盒 `127.0.0.1`、`localhost`、`code_to_know_pg17_restore_sandbox`。
2. **問：Preflight 出現 `[SHA256 mismatch]`？**
   - 答：備份檔自產製後曾遭改動、傳輸中斷或檔案損毀。嚴禁使用損毀的備份檔進行還原。
3. **問：備份檔案是否會被 Git 誤追蹤？**
   - 答：專案預設將備份放置於 `scratch/backups`，`scratch/` 已列入 `.gitignore`，不會被 Git 追蹤。請勿將備份輸出目錄設於專案根目錄或一般原始碼目錄。
