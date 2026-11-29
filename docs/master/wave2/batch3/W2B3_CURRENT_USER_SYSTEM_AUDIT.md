# CODE TO KNOW｜Wave 2 Batch 3
# W2B3_CURRENT_USER_SYSTEM_AUDIT.md
## Phase P07 使用者系統現況架構稽核報告 (校正核定版)

**版本**：2.1.0 (校正核定版)  
**稽核日期**：2026-11-19  
**所屬 Phase**：**Phase P07 使用者認證與權限管理**（正式權重 5.0000%）  
**稽核範圍**：認證授權模組 (`backend/src/modules/auth/`)、郵件服務 (`backend/src/services/`)、RBAC 中介層 (`backend/src/middleware/authorize.ts`)、前端 API 與 Context  

---

### 一、使用者註冊、登入與 Session 生命週期核實

#### 1. 使用者註冊 (`POST /api/auth/register` — `P07-USR-001`)
- **實作檔案**：`backend/src/modules/auth/auth.routes.ts`, `auth.controller.ts`, `auth.service.ts`, `auth.schema.ts`
- **核實結果**：**VERIFIED**
  - 輸入檢核：`registerSchema` 強制驗證 Email 格式（小寫正規化）、密碼強度（8～100 字元、英數皆備）、顯示名稱（2～50 字元）。
  - 密碼儲存：使用 `bcrypt.hash(password, 12)`，絕不留存明文。
  - 交易一致性：以 Prisma `$transaction` 原子性完成 User 建立、空 UserProfile 建立、預設 `STUDENT` 角色綁定、EmailVerificationToken 發行（32-byte 亂數，SHA-256 DB 雜湊）。
  - 安全保護：外層掛載 `authRateLimiter` 速率限制與 Double Submit Cookie CSRF 檢查。

#### 2. 登入機制 (`POST /api/auth/login` — `P07-USR-002`)
- **實作檔案**：`backend/src/modules/auth/auth.controller.ts`, `auth.service.ts`
- **核實結果**：**VERIFIED**
  - 列舉防護：找不到使用者或已軟刪除時回傳統一錯誤訊息，防止帳號探測。
  - 狀態攔截：若 `user.status` 為 `SUSPENDED` 或 `DISABLED`，直接回傳 403 Forbidden（`ACCOUNT_DISABLED`）。
  - Session 產生：產生 32-byte 強密碼學亂數 Token，資料庫僅存 SHA-256 雜湊，預設效期 7 天，客戶端透過 `HttpOnly`, `SameSite: Lax`, `Secure: prod` 之 Cookie (`code_to_know_session`) 傳遞，登入時同步刷新 CSRF Token。

#### 3. 登出與 Session 撤銷 (`POST /api/auth/logout` — `P07-USR-003`)
- **實作檔案**：`backend/src/modules/auth/auth.controller.ts`, `auth.service.ts`
- **核實結果**：**VERIFIED**
  - 伺服端註記：將當前 `Session` 之 `revokedAt` 設為當前時間，後續中介層即刻拒絕。
  - 客戶端清除：調用 `res.clearCookie` 徹底清除 Session Cookie。
  - 審計記錄：成功寫入 AuditLog（action: `LOGOUT`）。

#### 4. 當前使用者查詢 (`GET /api/auth/me` — `P07-USR-004`)
- **實作檔案**：`backend/src/modules/auth/auth.controller.ts`, `auth.service.ts`
- **核實結果**：**PARTIAL**
  - 已完成：經由 `authenticate` 中介層提取使用者身分，回傳使用者基本資料、關聯 `UserProfile`、角色列表與教師審批進度。
  - 缺口：僅具備讀取能力，**完全缺乏更新個人檔案（Profile Update）之端點**。

---

### 二、個人檔案更新缺口深度查核 (Profile Update Deep Dive)

針對 `PATCH /api/auth/profile` 缺口，經由程式碼與資料庫結構靜態查核：
1. **端點是否存在？**
   - 搜尋 `backend/src/` 下所有路由與控制器：**確定完全不存在 `PATCH /api/auth/profile` 端點**。
2. **Schema 是否已存在？**
   - 檢視 `backend/src/modules/auth/auth.schema.ts`：僅有 `registerSchema`, `loginSchema`, `verifyEmailSchema`, `forgotPasswordSchema`, `resetPasswordSchema`，**完全沒有 `updateProfileSchema`**。
3. **Prisma UserProfile 實際模型對齊**：
   - 檢視 `backend/prisma/schema.prisma` 中的 `model UserProfile`：
     ```prisma
     model UserProfile {
       id             String   @id @default(uuid())
       userId         String   @unique
       nickname       String?
       timezone       String   @default("Asia/Taipei")
       language       String   @default("zh-TW")
       educationLevel String?
       bio            String?
       createdAt      DateTime @default(now())
       updatedAt      DateTime @updatedAt
       user           User     @relation(fields: [userId], references: [id], onDelete: Cascade)
     }
     ```
   - **本次允許更新之合法欄位（嚴格限定以下 5 個欄位）**：
     - `nickname`（暱稱，字串，選填，長度上限 50 字元）
     - `timezone`（時區，字串，選填，預設 "Asia/Taipei"，長度上限 50 字元）
     - `language`（語系，字串，選填，預設 "zh-TW"，長度上限 20 字元）
     - `educationLevel`（教育程度，字串，選填，長度上限 50 字元）
     - `bio`（個人簡介，字串，選填，長度上限 500 字元）
   - **禁止寫入未定義欄位**：
     - 原草案提及之 `school`, `grade`, `studentId`, `preferences` 確定不在現有 `UserProfile` 模型中。本次實作**嚴格禁止新增或寫入未定義欄位，亦不得發起 Prisma migration 或更動資料庫 Schema**。
   - **後端必須嚴格保護與過濾之欄位**：
     - 系統保留欄位：`id`, `userId`, `createdAt`, `updatedAt`（由系統維護，不可更新）。
     - 帳號核心與權限欄位：`roles`, `status`, `email`, `passwordHash`, `teacherCertNumber` 等嚴格禁止透過本端點修改，後端強制剝除或拒絕。
4. **安全錨定原則**：
   - 更新目標必須由伺服端通過驗證之 `req.user.id` 唯一決定，不接受客戶端在 URL、Query 或 Body 指定其他 userId，徹底杜絕水平越權 (BOLA / IDOR)。
   - 若使用者尚無 `UserProfile` 關聯紀錄，應安全採取建立或 Upsert 邏輯，避免拋出 500 異常。
   - 回傳資料必須經過過濾，絕不暴露密碼雜湊或 Session 資訊。

---

### 三、已登入密碼變更缺口深度查核 (Change Password Deep Dive)

針對 `POST /api/auth/change-password` 缺口，經由程式碼靜態全文搜尋驗證：
1. **端點是否存在？**
   - 搜尋 `backend/src/modules/auth/auth.routes.ts`：**確定不存在 `POST /api/auth/change-password` 端點**。
2. **是否有相近端點或服務？**
   - 目前僅有未登入狀態下的忘記密碼重設流程（`POST /api/auth/forgot-password` 與 `POST /api/auth/reset-password`）。已登入使用者若需變更密碼，系統無法支援驗證其「目前舊密碼」。
3. **舊密碼驗證重用方法**：
   - 調用 `backend/src/utils/password.ts` 之 `verifyPassword` (`bcrypt.compare`) 驗證目前密碼。
4. **新密碼強度檢核**：
   - 沿用既有標準正則規則（8～100 字元、至少 1 英文字母與 1 數字），並增加「新密碼不可與目前密碼相同」之相異性檢查。新密碼以 `bcrypt.hash(newPassword, 12)` 雜湊儲存。
5. **Session 撤銷策略與使用者體驗**：
   - 變更密碼成功時，**保留當前操作 Session（`req.sessionId`）**，確保操作者不會在成功變更密碼後遭遇混亂的中斷或立即被強制踢出。
   - 同時將該使用者**其餘所有有效 Session（`id !== req.sessionId`）之 `revokedAt` 設為當前時間**，確保其他裝置或潛在失竊 Session 即刻失效。
6. **審計記錄**：
   - 寫入 AuditLog（action: `USER_PASSWORD_CHANGED`，記錄 userId、ipAddress、userAgent），**嚴禁記錄明文密碼、密碼雜湊或 Token**。

---

### 四、Email 功能與傳輸機制核實 (Email Capability Audit)

四層次邊界明確核實：
1. **第一層：Email Token 發行與驗證邏輯**：**100% 完成**。`EmailVerificationToken` 與 `PasswordResetToken` 具備 32-byte 亂數、SHA-256 雜湊儲存、過期檢查與單次使用標記 (`usedAt`)。
2. **第二層：Email 樣板與佇列機制**：**100% 完成**。`backend/src/services/emailQueueService.ts` 提供記憶體非同步佇列、指數退避重試與日發送上限警報。
3. **第三層：實際郵件發送能力**：**僅限離線 Mock**。由 `ConsoleEmailProvider` 與 `email-mock-transport.test.ts` 驗證。
4. **第四層：正式環境外部郵件服務**：**未啟用且未配置**。生產環境目前固定綁定為 `DisabledEmailProvider`。本次 P07 恪守專案安全邊界，不配置外部付費 SMTP / Resend 金鑰，不修改環境變數或 Secrets。
5. **正式 UID 驗收判定**：
   - `P07-EML-001`：**PARTIAL**（離線 Mock 完備，生產發信未配置）
   - `P07-EML-002`：**VERIFIED**（Token 驗收與狀態轉移已完成）
   - `P07-EML-003`：**PARTIAL**（Token 邏輯完備，實體發信未配置）
   - `P07-EML-004`：**VERIFIED**（密碼重設與 Session 撤銷已完成）
   - `P07-EML-005`：**PARTIAL**（已登入密碼變更端點缺失，待補足）

---

### 五、角色分級 (RBAC) 與前端 UX 現況核實

1. **RBAC 職責分離 (`P07-USR-005`)**：
   - 實作於 `backend/src/middleware/authorize.ts`。
   - `STUDENT`、`TEACHER`、`ADMIN`、`PLATFORM_ADMIN`、`SYSTEM_OPERATOR` 五大角色分級明確。
   - `ADMIN` 與 `PLATFORM_ADMIN` 雙向相容過渡；`SYSTEM_OPERATOR` 嚴格獨立，防止權限垂直越權。已由 `rbac-workflow.test.ts` 充分驗證（**VERIFIED**）。
2. **前端 AuthContext 與 AuthModal**：
   - `frontend/src/context/AuthContext.tsx` 具備登入、註冊、登出、Session 還原及展示模式切換能力。
   - `frontend/src/components/AuthModal.tsx` 提供登入、註冊與忘記密碼等 Tab 模式，無障礙觸控與響應式排版正常。
