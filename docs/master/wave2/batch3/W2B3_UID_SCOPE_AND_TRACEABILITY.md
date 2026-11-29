# CODE TO KNOW｜Wave 2 Batch 3
# W2B3_UID_SCOPE_AND_TRACEABILITY.md
## Phase P07 使用者認證與權限管理｜UID 範圍與追溯矩陣 (校正核定版)

**版本**：2.1.0 (校正核定版)  
**校正日期**：2026-11-19  
**階段定位**：Wave 2 Batch 3 — Phase P07 規劃修正與實作前驗收  
**所屬 Phase**：**Phase P07 使用者認證與權限管理**  
**法定權重**：**5.0000%**（10 項 UID，單項 0.5000%）  

---

### 一、批次定位與前置依賴狀態

依據專案最高權威基準《`CODE_TO_KNOW_AUTHORITATIVE_BASELINE.md`》、《`MASTER_20_PHASE_REORGANIZATION_PLAN.md`》與《`WAVE2_ENTRANCE_SPECIFICATION.md`》，Wave 2 的正式劃分與批次順序確立如下：
- **Batch 1**：Phase P05 資安架構與驗證授權防護（3.5000%，9 UID）— **100% PASS 正式 CLOSED**
- **Batch 2**：Phase P06 MCP 工具鏈與外部服務整合（3.0000%，10 UID）— **100% PASS 正式 CLOSED**
- **Batch 3**：Phase P07 使用者認證與權限管理（5.0000%，10 UID）— **規劃修正完成，準備進入正式實作核准（本文件所屬）**

本文件完整保留歷史稽核證據與測試對帳資料，嚴格鎖定 P07 十項 UID 邊界，不混淆 P06 或 P08 之法定範疇。

---

### 二、Phase P07 正式 UID 清冊與狀態追溯 (10 項 UID)

| UID | 正式工作項目名稱 | 權重 | 當前狀態 | 實作檔案與程式碼路徑 | 測試覆蓋路徑 | 狀態判斷依據 (實證) |
| :--- | :--- | :---: | :---: | :--- | :--- | :--- |
| `P07-USR-001` | 使用者註冊與密碼強度驗證 | 0.5000% | **VERIFIED** | `backend/src/modules/auth/auth.service.ts`<br>`backend/src/modules/auth/auth.schema.ts` | `validation.test.ts`<br>`auth-lifecycle.test.ts` | 8+ 字元、含英數、bcrypt 12 Salt、自動建立學生角色與 Profile。 |
| `P07-USR-002` | 安全登入與 Session 管理 | 0.5000% | **VERIFIED** | `backend/src/modules/auth/auth.controller.ts`<br>`backend/src/middleware/authenticate.ts` | `auth-lifecycle.test.ts`<br>`csrf-protection.test.ts` | 32-byte 強亂數 Token、SHA-256 DB 雜湊、HttpOnly SameSite Cookie。 |
| `P07-USR-003` | 安全登出與 Session 撤銷 | 0.5000% | **VERIFIED** | `backend/src/modules/auth/auth.controller.ts`<br>`backend/src/modules/auth/auth.service.ts` | `auth-lifecycle.test.ts` | 伺服端註記 `revokedAt`，立即清除 Cookie。 |
| `P07-USR-004` | 當前使用者狀態與 Profile 查詢 | 0.5000% | **PARTIAL** | `backend/src/modules/auth/auth.service.ts` | `auth-lifecycle.test.ts` | `GET /api/auth/me` 已驗證；**尚缺 `PATCH /api/auth/profile` 更新端點（限定現有 Schema 5 欄位）**。 |
| `P07-USR-005` | RBAC 角色分級與職責分離 (SoD) | 0.5000% | **VERIFIED** | `backend/src/middleware/authorize.ts`<br>`backend/src/modules/admin/admin.routes.ts` | `rbac-workflow.test.ts`<br>`admin-hardening.test.ts` | 5 大角色分級，ADMIN/PLATFORM_ADMIN 與 SYSTEM_OPERATOR 嚴格分離。 |
| `P07-EML-001` | 電子郵件驗證信件發送機制 | 0.5000% | **PARTIAL** | `backend/src/services/email.provider.ts`<br>`backend/src/services/emailQueueService.ts` | `email-queue.test.ts`<br>`email-mock-transport.test.ts` | 離線 Mock 與佇列完備；**Production Transport 為 DisabledEmailProvider，未配置實體金鑰（保持離線）**。 |
| `P07-EML-002` | 電子郵件驗證 Token 驗收 | 0.5000% | **VERIFIED** | `backend/src/modules/auth/auth.service.ts`<br>`backend/src/modules/auth/auth.routes.ts` | `auth-lifecycle.test.ts` | `POST /api/auth/verify-email`，單次使用、時效檢查、狀態切換 ACTIVE。 |
| `P07-EML-003` | 忘記密碼與重設 Token 發行 | 0.5000% | **PARTIAL** | `backend/src/modules/auth/auth.service.ts`<br>`backend/src/utils/tokens.ts` | `auth-lifecycle.test.ts` | Token 產生與雜湊完備；**實際外部送信依賴 Mock，生產未配置金鑰**。 |
| `P07-EML-004` | 密碼重設與 Session 全面撤銷 | 0.5000% | **VERIFIED** | `backend/src/modules/auth/auth.service.ts`<br>`backend/src/modules/auth/auth.routes.ts` | `auth-lifecycle.test.ts` | `POST /api/auth/reset-password`，重設密碼並強制撤銷該使用者所有有效 Session。 |
| `P07-EML-005` | 已登入密碼變更與安全防護 | 0.5000% | **PARTIAL** | `backend/src/modules/auth/auth.schema.ts` (待實作) | 待新增測試套件驗收 | **尚缺 `POST /api/auth/change-password` 端點（需驗證舊密碼、撤銷其餘 Session）**。 |

---

### 三、P07 盤點統計

- **總項目數**：10 項 UID
- **法定權重**：5.0000%（單項 0.5000%）
- **VERIFIED（已驗證通過）**：6 項（佔比 60.0%）
- **PARTIAL（部分具備待補強）**：4 項（佔比 40.0%）
  - `P07-USR-004`（補強 `PATCH /api/auth/profile`）
  - `P07-EML-005`（補強 `POST /api/auth/change-password`）
  - `P07-EML-001`、`P07-EML-003`（維持安全離線 Mock 邊界）
- **MISSING / NEEDS_REVIEW**：0 項
