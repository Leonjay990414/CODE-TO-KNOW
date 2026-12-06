# WAVE CTK-ADMIN-01｜資料庫結構變更、Migration #7 與 Staging RLS 說明

- **日期**：2026-12-06
- **目標資料庫**：Local PostgreSQL / Supabase Staging（**嚴禁**連接或變更 Production `ypibmyfxfhsyfdwxprpi`）
- **遷移檔案**：`backend/prisma/migrations/20261206120000_add_ctk_admin_01_governance_telemetry/migration.sql`

---

## 1. Prisma Schema 擴充（純增補、不刪除既有表）

本次在 `backend/prisma/schema.prisma` 新增 2 個 Enum 與 3 個 Model，總模型數為 `50`（均已同步加入 `backend/src/utils/ownership.ts` 擁有者治理清單）：

### 1.1 新增 Enum
- `SystemAlertStatus`: `'OPEN' | 'ACKNOWLEDGED' | 'RESOLVED'`
- `SystemAlertSeverity`: `'INFO' | 'WARNING' | 'CRITICAL'`

### 1.2 新增資料表

| 資料表名稱 | 主要欄位 | 索引與外鍵 |
| :--- | :--- | :--- |
| `SystemAlert` | `id`, `alertKey` (unique), `category`, `severity`, `status`, `title`, `message`, `source`, `detailsJson`, `acknowledgedById`, `acknowledgedAt`, `resolvedById`, `resolvedAt`, `resolutionNote`, `createdAt`, `updatedAt` | `[status, createdAt]`, `[category, status]`, `[severity, createdAt]`；外鍵關聯 `User(id)` (`ON DELETE SET NULL`) |
| `SecurityEvent` | `id`, `eventType`, `severity`, `userId`, `actorEmailMasked`, `ipAddress`, `userAgent`, `requestPath`, `requestMethod`, `requestId`, `detailsJson`, `createdAt` | `[eventType, createdAt]`, `[userId, createdAt]`, `[severity, createdAt]`；外鍵關聯 `User(id)` (`ON DELETE SET NULL`) |
| `SystemSetting` | `id`, `key` (unique), `category`, `valueJson`, `description`, `isPublic`, `updatedById`, `createdAt`, `updatedAt` | `[category]`；外鍵關聯 `User(id)` (`ON DELETE SET NULL`) |

---

## 2. Migration #7 冪等與安全性檢查

- 所有 DDL 皆採用 `CREATE TABLE IF NOT EXISTS`、`CREATE INDEX IF NOT EXISTS` 與 `DO $$ BEGIN IF NOT EXISTS ...` 條件式外鍵建立，無任何 `DROP TABLE`、`TRUNCATE` 或破壞性欄位移除。
- 遷移結尾主動執行：
  ```sql
  IF to_regprocedure('public.apply_ctk_staging_rls_policies()') IS NOT NULL THEN
    PERFORM public.apply_ctk_staging_rls_policies();
  END IF;
  ```
  確保 Staging 建立新表後立即自動啟用 RLS 並鎖定 `anon` / `authenticated` 權限。

---

## 3. Supabase Staging 最小權限 RLS 與不可變日誌設計

更新檔案：`scripts/database/supabase_staging_least_privilege_rls.sql`
- `SecurityEvent` 正式納入與 `AuditLog`、`EmailDeliveryLog`、`TeacherApplicationReviewLog`、`ResourceAccessLog` 相同的 Append-Only 集合：
  1. `REVOKE UPDATE, DELETE, TRUNCATE ON TABLE public."SecurityEvent" FROM app_runtime;`
  2. 對 `app_runtime` 僅建立 `app_runtime_append_select`（`FOR SELECT`）與 `app_runtime_append_insert`（`FOR INSERT`）兩條 RLS 策略。
  3. 對 `PUBLIC`、`anon`、`authenticated` 及 `_prisma_migrations` 維持零直接存取保護。
- 本地已通過 `npx prisma generate`（Prisma Client v7.10.1）與 SQL 靜態稽核；**Staging 雲端套用需人工於部署時執行 `npx prisma migrate deploy`（NEEDS USER ACTION）**。
