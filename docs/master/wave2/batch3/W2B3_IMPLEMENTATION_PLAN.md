# CODE TO KNOW｜Wave 2 Batch 3
# W2B3_IMPLEMENTATION_PLAN.md
## Phase P07 使用者認證與權限管理實施計畫書 (校正核定版)

**版本**：2.1.0 (校正核定版)  
**日期**：2026-11-19  
**所屬 Phase**：**Phase P07 使用者認證與權限管理**（正式權重 5.0000%）  
**執行狀態**：**Batch 3 規劃校正完成，準備提交正式實作核准**  

---

### 一、實施目標與交付範圍

本實施計畫旨在完成 Phase P07 剩餘之 2 項核心功能缺口（`P07-USR-004` 與 `P07-EML-005`），同時嚴格維護專案資安架構、資料庫無損原則與離線安全邊界：

#### 1. 個人檔案更新端點 (`PATCH /api/auth/profile` — 對應 `P07-USR-004`)
- **前置保護**：
  - 強制身分驗證：必須掛載 `authenticate` 中介層。
  - CSRF 防護：必須通過 Double Submit Cookie CSRF 檢查（`x-csrf-token` 與 `XSRF-TOKEN`）。
- **權限與主體錨定**：
  - 更新對象嚴格鎖定伺服端驗證通過之 `req.user.id`。
  - 嚴禁接受客戶端在 URL、Query 或 Request Body 中指定其他 userId，徹底防範水平越權 (BOLA / IDOR)。
- **允許更新欄位（嚴格對齊目前 Prisma `UserProfile` 實際 5 欄位）**：
  - `nickname`（暱稱，字串，選填，長度上限 50 字元）
  - `timezone`（時區，字串，選填，預設 "Asia/Taipei"，長度上限 50 字元）
  - `language`（語系，字串，選填，預設 "zh-TW"，長度上限 20 字元）
  - `educationLevel`（教育程度，字串，選填，長度上限 50 字元）
  - `bio`（個人簡介，字串，選填，長度上限 500 字元）
- **嚴格禁止與過濾欄位**：
  - 原草案提及之 `school`, `grade`, `studentId`, `preferences` 確定不在現有 Schema 中，**本次 API 嚴格禁止寫入上述欄位，不得發起 Prisma migration 或修改資料庫 Schema**。
  - 系統保留欄位（`id`, `userId`, `createdAt`, `updatedAt`）及帳號特權欄位（`roles`, `status`, `email`, `passwordHash`, `teacherCertNumber` 等）必須嚴格禁止修改，後端強制剝除或拋出驗證錯誤。
- **安全防禦與容錯**：
  - 若使用者關聯之 `UserProfile` 尚未建立，系統應以 Upsert 或安全 Create 模式自動建立，避免拋出 500 異常。
  - 回傳資料必須經過過濾，絕不暴露密碼雜湊或 Session 資訊。

#### 2. 已登入密碼變更端點 (`POST /api/auth/change-password` — 對應 `P07-EML-005`)
- **前置保護**：
  - 強制身分驗證：必須掛載 `authenticate` 中介層。
  - CSRF 防護：必須通過 Double Submit Cookie CSRF 檢查。
- **舊密碼驗證**：
  - 必須提供 `currentPassword`，調用 `verifyPassword` / `bcrypt.compare` 與資料庫中的 `user.passwordHash` 進行常數時間比對。
  - 若舊密碼比對失敗，回傳 400 或 401 錯誤（`INVALID_CREDENTIALS`）。
- **新密碼強度與相異性**：
  - 必須提供 `newPassword`，長度介於 8 至 100 字元，且必須同時包含英文字母與數字。
  - 新密碼不得與目前密碼相同（若相同則回傳 400 `SAME_AS_CURRENT_PASSWORD`）。
  - 新密碼使用 `bcrypt.hash(newPassword, 12)` 產生雜湊並更新至資料庫。
- **Session 撤銷策略與操作平滑體驗**：
  - **保留當前操作 Session**：維持目前連線之 `req.sessionId` 為有效狀態（`revokedAt = null`），客戶端 Session Cookie 維持不變，避免使用者在成功變更密碼後遭遇混亂的中斷或強制登出。
  - **撤銷其餘有效 Session**：將該使用者所有其他有效 Session（`userId === req.user.id && id !== req.sessionId && revokedAt === null`）之 `revokedAt` 一律設為當前時間，確保其餘裝置或潛在失竊 Session 即刻失效。
- **審計與安全回傳**：
  - 成功變更後寫入 AuditLog（action: `USER_PASSWORD_CHANGED`，記錄 userId、ipAddress、userAgent）。
  - **嚴禁在日誌或 API 回應中包含明文密碼、密碼雜湊或 Session Token**。

---

### 二、郵件服務邊界鎖定說明

本次 Phase P07 恪守專案離線安全規範，**明確不啟用正式外部郵件發送服務**：
1. **維持現狀**：保持 `DisabledEmailProvider`、現有離線 Mock 佇列與 Token 驗證邏輯。
2. **零金鑰配置**：不新增付費 API，不設定 SMTP 或 Resend 外部憑證，不修改環境變數或 Secrets。
3. **四層次清晰區隔**：
   - **Token 邏輯**：100% 具備並已通過驗收（`P07-EML-002`, `P07-EML-004`）。
   - **樣板與佇列**：100% 具備記憶體非同步重試機制（`emailQueueService.ts`）。
   - **實體發送能力**：維持安全離線 Mock。
   - **生產環境外部設定**：暫未配置，留待生產運維階段統一核准。
4. **UID 定位不虛報**：`P07-EML-001` 與 `P07-EML-003` 依既有標準維持 **PARTIAL**，不宣稱外部實體發信已完工。

---

### 三、分階段實施步驟

- **步驟 1：定義資料驗證 Schema (`backend/src/modules/auth/auth.schema.ts`)**
  - 新增 `updateProfileSchema`：
    - `nickname`: `z.string().trim().max(50).optional()`
    - `timezone`: `z.string().trim().max(50).optional()`
    - `language`: `z.string().trim().max(20).optional()`
    - `educationLevel`: `z.string().trim().max(50).optional()`
    - `bio`: `z.string().trim().max(500).optional()`
  - 新增 `changePasswordSchema`：
    - `currentPassword`: `z.string().min(1, '請輸入目前密碼')`
    - `newPassword`: `z.string().min(8, '新密碼至少需 8 個字元').max(100).regex(/[A-Za-z]/, '新密碼需包含英文字母').regex(/[0-9]/, '新密碼需包含數字')`
- **步驟 2：擴充服務層業務邏輯 (`backend/src/modules/auth/auth.service.ts`)**
  - 新增 `updateProfile(userId: string, input: UpdateProfileInput)`：
    - 透過 Prisma 執行安全 Upsert / Update，更新限定之 5 欄位。
  - 新增 `changePassword(userId: string, currentSessionId: string, input: ChangePasswordInput, ip?: string, ua?: string)`：
    - 驗證舊密碼、檢查新舊相異、更新密碼雜湊、撤銷其餘 Session、寫入 AuditLog。
- **步驟 3：擴充控制器與路由掛載 (`backend/src/modules/auth/auth.controller.ts`, `auth.routes.ts`)**
  - `authController.updateProfile` 與 `authController.changePassword`。
  - `auth.routes.ts` 掛載：
    - `router.patch('/profile', authenticate, ...)`
    - `router.post('/change-password', authenticate, ...)`
  - 確保受外層 `csrfProtection` 中介層全面保護。
- **步驟 4：建立專屬自動化測試套件 (`backend/tests/user-profile-and-password.test.ts`)**
  - 實作涵蓋 Profile 6 項案例與 Change Password 9 項案例，共計 15 項自動化測試，確保 100% PASS。

---

### 四、安全風險控管與回復策略

1. **資料庫無損 (Zero DB Mutation)**：完全依託既有 Prisma Schema，不執行任何 Migration 或 Schema 更動，零資料庫結構風險。
2. **零功能回歸 (Zero Regression)**：既有 `register`, `login`, `logout`, `getMe`, `verifyEmail`, `resetPassword`, `teachers`, `admin` 端點完全保持未動。
3. **版本控制防護**：本次為規格核定，正式實作時僅更動指定之 4 個後端檔案與 1 個新測試檔案，不觸碰非授權檔案。
