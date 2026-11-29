# CODE TO KNOW｜Wave 2 Batch 1：資安缺口分析與風險矩陣報告 (W2B1_SECURITY_GAP_ANALYSIS)

**文件識別碼**：`W2B1-SEC-003-GAP`  
**建立時間**：2026-11-19（正式實作驗收結案版）  
**執行批次**：Wave 2 Batch 1（P05 正式實作完成驗收）  
**分析目標**：針對 P05 九大正式 UID 進行實作前後之狀態對比與缺口閉環驗證

---

## 一、P05 九大正式 UID 實作前後狀態對比矩陣

| 正式 UID | 正式工作名稱 | 實作前狀態 | 實作後狀態 | 解決之真實缺口 | 最終驗收結論 |
| :---: | :--- | :---: | :---: | :--- | :---: |
| `P05-SEC-001` | Session / Token 身份驗證中介層 | **VERIFIED** | **VERIFIED** | 實體過期清除定位為維運最佳化，讀取時即時阻斷完備 | **PASS (100%)** |
| `P05-SEC-002` | RBAC 角色權限授權中介層 | **VERIFIED** | **VERIFIED** | 五層權限架構與 SoD 隔離已驗證 | **PASS (100%)** |
| `P05-SEC-003` | 雙重 Cookie CSRF 防禦機制 | **PARTIAL** | **VERIFIED** | **已於 `app.ts` 全域掛載 `/api`；移除重複掛載；嚴格 Production 防繞過；新增 14 項專屬測試** | **PASS (100%)** |
| `P05-SEC-004` | 全域安全錯誤處理與格式統一 | **PARTIAL** | **VERIFIED** | **已實作 Prisma P2002 (409 CONFLICT) 與 P2025 (404 NOT_FOUND) 安全映射；遮蔽 Schema 與 SQL；擴充 6 項專屬測試** | **PASS (100%)** |
| `P05-SEC-005` | API 速率限制與防暴力破解中介層 | **VERIFIED** | **VERIFIED** | 全域 120/min 與敏感端點 10/15min 限流已就緒 | **PASS (100%)** |
| `P05-SEC-006` | Zod 請求欄位結構校驗與輸入過濾 | **VERIFIED** | **VERIFIED** | `validateBody/Query/Params` 強型別校驗完整 | **PASS (100%)** |
| `P05-SEC-007` | IDOR 越權存取防護與資源所有權校驗 | **VERIFIED** | **VERIFIED** | 36 個模型所有權策略與交叉越權阻擋完備 | **PASS (100%)** |
| `P05-SEC-008` | 密碼安全雜湊與強度檢驗 | **VERIFIED** | **VERIFIED** | bcrypt（12 rounds）加鹽雜湊與複雜度策略完備 | **PASS (100%)** |
| `P05-SEC-009` | 敏感資訊遮蔽與安全日誌記錄 | **VERIFIED** | **VERIFIED** | 遞迴物件過濾與連線字串正則替換 100% 遮蔽 | **PASS (100%)** |

---

## 二、兩大真實缺口之實作閉環驗證 (Closed Gaps)

### 1. [GAP-01] `P05-SEC-003` CSRF 防護全域覆蓋與測試加固（已完全閉環）
- **實作解決方案**：
  1. 在 `backend/src/app.ts` 之安全標頭、CORS、Body/Cookie 解析與速率限制器之後，正式掛載 `app.use('/api', csrfProtection)`。
  2. 確保安全方法（`GET`, `HEAD`, `OPTIONS`）自動放行，健康檢查 `/api/health` 運作正常，CORS Preflight 不受影響。
  3. 在 `backend/src/middleware/csrf.ts` 內加入 `(req as any)._csrfVerified` 防重複標記與 `res.locals.csrfToken` 暫存，解決重複設定 Cookie 與代碼不同步問題。
  4. 測試豁免條件嚴格限定於 `env.NODE_ENV === 'test'`，在 Production 環境下，即使客戶端提供 `x-skip-csrf: true` 亦一律被拒絕（HTTP 403 `CSRF_VALIDATION_FAILED`）。
  5. 新增 `backend/tests/csrf-protection.test.ts`，14 項專屬測試全數綠燈通過。

---

### 2. [GAP-02] `P05-SEC-004` Prisma 錯誤安全映射與 Schema 防洩漏（已完全閉環）
- **實作解決方案**：
  1. 在 `backend/src/middleware/error-handler.ts` 引入 `isPrismaKnownRequestError`，嚴格檢驗 Prisma 錯誤結構與 `name === 'PrismaClientKnownRequestError'` 簽章，防止惡意物件偽造。
  2. 針對唯一性約束衝突（P2002），映射為 `ConflictError`（HTTP 409，代碼 `'CONFLICT'`），回傳安全訊息：「資源已存在或資料衝突，請確認後重試」，徹底隱藏資料表名稱與 SQL 語句。
  3. 針對記錄不存在（P2025），映射為 `NotFoundError`（HTTP 404，代碼 `'NOT_FOUND'`），回傳安全訊息：「找不到指定的資源或該紀錄已被移除」。
  4. 未知 Prisma 錯誤維持安全的 500 回應，敏感資訊經 `logSafeError` 遮蔽後輸出日誌。
  5. 在 `backend/tests/safe-error-logger.test.ts` 新增 6 項 Prisma 專屬測試，全數綠燈通過。

---

## 三、缺口統計與最終總結

- **VERIFIED（已驗證完備）**：**9 項** (100.00%)
- **PARTIAL（待補強）**：**0 項** (0.00%)
- **MISSING（完全未實作）**：**0 項** (0.00%)
- **NEEDS_REVIEW（待查證）**：**0 項** (0.00%)

> **最終結論**：P05「資安架構與驗證授權防護」的所有 9 項正式 UID 均已達成 100% 完整實作與自動化測試驗證。無任何遺留安全缺口，正式達成 **100% PASS**。
