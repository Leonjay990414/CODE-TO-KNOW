# CODE TO KNOW｜Wave 2 Batch 3
# W2B3_IMPLEMENTATION_APPROVAL_GATE.md
## Phase P07 實作核准閘門與校正報告 (校正核定版)

**階段**：Wave 2 Batch 3 — Phase P07 Preparation 規劃校正完成  
**目標 Phase**：**Phase P07 使用者認證與權限管理**（正式權重 5.0000%）  
**前置狀態**：
- Phase P05 資安架構與驗證授權防護（3.5000%）：**100% PASS 正式 CLOSED**
- Phase P06 MCP 工具鏈與外部服務整合（3.0000%）：**100% PASS 正式 CLOSED**
**閘門狀態**：**READY FOR IMPLEMENTATION APPROVAL（具備提交正式實作核准資格）**  

---

### 一、查核清單 (Verification Checklist)

- [x] **P07 官方 10 UID 全數完整登錄**：`P07-USR-001～005` 與 `P07-EML-001～005` 完整登錄，無任意增刪或改名。
- [x] **P07 權重精確錨定**：法定權重精確鎖定為 **5.0000%**（單項 0.5000%），Wave 2 總權重 11.5000% 嚴格一致。
- [x] **UserProfile 欄位規格嚴格校正**：實施計畫已完全對齊目前 Prisma `UserProfile` 實際 5 欄位（`nickname`, `timezone`, `language`, `educationLevel`, `bio`），徹底移除原草案之 `school`, `grade`, `studentId`, `preferences`，承諾 0 Schema 更動、0 Migration。
- [x] **已登入密碼變更安全規格完備**：明確規範舊密碼比對、新密碼強度檢核、新舊相異性檢查、除當前 Session 外其餘全面撤銷、當前 Session 維持有效以避免中斷、AuditLog 嚴格脫敏。
- [x] **郵件服務四層次邊界鎖定**：維持安全離線原則，維持 `DisabledEmailProvider` 與離線 Mock，不新增外部付費 API，不配置生產機密。
- [x] **測試基準完整核實**：既有 692 測試案例維持 100% PASS 記錄，新增 15 項專屬測試案例規劃完備。
- [x] **嚴格遵循專案約束**：本次僅修正規劃文件，維持 0 業務程式碼修改，0 資料庫操作，0 Git commit/push。

---

### 二、實作授權範圍界定 (Authorized Scope on Approval)

當使用者發出正式實作核准後，唯一允許更動之檔案範圍：
1. `backend/src/modules/auth/auth.schema.ts`（新增 `updateProfileSchema`, `changePasswordSchema`）
2. `backend/src/modules/auth/auth.service.ts`（新增 `updateProfile`, `changePassword`）
3. `backend/src/modules/auth/auth.controller.ts`（新增 `updateProfile`, `changePassword` 方法）
4. `backend/src/modules/auth/auth.routes.ts`（掛載 `PATCH /profile`, `POST /change-password`）
5. `backend/tests/user-profile-and-password.test.ts`（新增 15 項專屬測試案例）

其餘任何檔案（包括前端、資料庫 Schema、環境變數等）均維持零變更。
