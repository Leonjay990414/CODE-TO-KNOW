# CODE TO KNOW｜Wave 2 Batch 1：現有安全架構全域稽核報告 (W2B1_CURRENT_SECURITY_ARCHITECTURE_AUDIT)

**文件識別碼**：`W2B1-SEC-002-ARCH`  
**建立時間**：2026-11-19（正式實作驗收結案版）  
**執行批次**：Wave 2 Batch 1（P05 正式實作完成驗收）  
**審查性質**：正式實作後全域架構稽核與代碼覆核  
**審查範疇**：認證、授權、API 安全、Session/Cookie 機制、CSRF 機制、錯誤處理與既有測試套件

---

## 一、身份驗證架構稽核 (Authentication Architecture)

### 1. 現有登入與登出流程
- **登入流程 (`POST /api/auth/login`)**：
  1. 客戶端透過 `validateBody(loginSchema)` 檢驗 Email 與密碼格式（Zod Schema 嚴格校驗）。
  2. 通過 `authRateLimiter`（15分鐘內最多 10 次）防線。
  3. 通過全域 `csrfProtection` 防線。
  4. 查詢 `prisma.user` 比對帳號是否存在，檢查 `deletedAt === null` 與 `status === 'ACTIVE'`。
  5. 透過 `verifyPassword(password, user.passwordHash)` 使用 bcrypt（12 rounds）進行安全比對。
  6. 登入成功後，以 `generateSecureToken(32)` 生成 64 字元十六進制不透明 Session Token（Opaque Token）。
  7. 建立 `prisma.session` 記錄，儲存 `tokenHash = hashToken(token)`（SHA-256 雜湊），設定 7 天過期時間（`expiresAt`）。
  8. 透過 HTTP Response 寫入 HttpOnly Cookie：`code_to_know_session`。
  9. 同步刷新 CSRF Cookie：呼叫 `setCsrfCookie(res)`，生成並寫入 `XSRF-TOKEN` Cookie。
- **登出流程 (`POST /api/auth/logout`)**：
  1. 經全域 `csrfProtection` 檢驗突變權杖。
  2. 經 `authenticate` 中介層校驗客戶端當前 Session。
  3. 執行伺服器端狀態失效（Server-side Invalidation）：將該 Session 記錄標記 `revokedAt = new Date()`。
  4. 清除客戶端 Cookie：`res.clearCookie(SESSION_COOKIE_NAME)` 與 `res.clearCookie(CSRF_COOKIE_NAME)`。

### 2. Token 架構確認（權威結論：不透明 Token，非 JWT）
- **使用的架構**：
  - 專案**完全採用不透明 Session Token (Opaque Cryptographic Token) 搭配資料庫 SHA-256 雜湊比對**。
  - 明文 Token 僅儲存於使用者瀏覽器之 `HttpOnly` Cookie，後端資料庫僅存儲 SHA-256 雜湊值（`tokenHash`）。
- **是否有使用 JWT？**：
  - **完全沒有使用 JWT**。專案無 JWT 簽名依賴，亦無需非對稱金鑰簽章。
  - 所有技術規格已全面剔除 JWT 要求，確保架構純淨。

---

## 二、權限授權架構稽核 (Authorization & RBAC)

### 1. 角色權限判斷機制 (`authorize.ts`)
- **五層使用者角色架構**：
  - `GUEST`（未登入訪客）
  - `STUDENT`（註冊學員）
  - `TEACHER`（通過審核之認證教師）
  - `PLATFORM_ADMIN`（平台管理員）
  - `SYSTEM_OPERATOR`（系統運維工程師）
- **過渡相容與特權隔離**：
  - `expandCompatibleRoles()`：支援歷史代碼中 `'ADMIN'` 與 `'PLATFORM_ADMIN'` 互通，平滑過渡。
  - **職責分離 (Separation of Duties)**：`SYSTEM_OPERATOR` 嚴格被排除於 `ADMIN` 互通範圍外，運維人員無法存取學生與教學業務個資。

---

## 三、API 安全、CSRF 與中介軟體管線稽核 (API Security & Pipeline)

### 1. 安全中介軟體執行順序審查 (`backend/src/app.ts`)
目前在 `createApp()` 中之掛載順序如下：

```mermaid
flowchart TD
    Req["客戶端 HTTP 請求"] --> M1["1. helmet() 安全標頭防禦"]
    M1 --> M2["2. cors() 來源白名單與憑證"]
    M2 --> M3["3. express.json() 請求主體解析 (1mb 限制)"]
    M3 --> M4["4. cookieParser(SESSION_SECRET) Cookie 解析"]
    M4 --> M5["5. generalRateLimiter 全域流量限制器"]
    M5 --> M6["6. /api/health 公開健康檢查端點"]
    M6 --> M7["7. csrfProtection 全域雙重 Cookie CSRF 防禦 (/api)"]
    M7 --> M8["8. 模組路由掛載 (/api/auth, teachers, admin, classrooms)"]
    M8 --> M9["9. 404 NotFoundError 攔截器"]
    M9 --> M10["10. errorHandler 全域安全錯誤處理器 (含 Prisma 映射)"]
```

### 2. 全域 CSRF 防禦實作驗證 (`backend/src/middleware/csrf.ts`)
- **防禦模式**：Double Submit Cookie（`XSRF-TOKEN` Cookie + `x-csrf-token` Header）。
- **掛載位置**：已集中掛載於 `app.ts` 之 `app.use('/api', csrfProtection)`，覆蓋率 100%。
- **安全排除與豁免**：
  - 安全方法自動放行：`['GET', 'HEAD', 'OPTIONS'].includes(req.method)`。
  - 公開健康檢查端點 `/api/health` 位於 CSRF 掛載前，健康檢查完全不受影響。
  - 測試豁免：`env.NODE_ENV === 'test' && req.headers['x-skip-csrf'] === 'true'`。在 Production 環境中，此條件永遠為 false，徹底杜絕利用測試標頭繞過 CSRF 防禦之漏洞。
- **測試驗證**：新增 `backend/tests/csrf-protection.test.ts`（14 項測試案例 100% 通過）。

### 3. 全域錯誤處理與 Prisma 映射驗證 (`backend/src/middleware/error-handler.ts`)
- **Prisma 原生錯誤辨識**：實作 `isPrismaKnownRequestError`，嚴格校驗 Prisma 錯誤結構與簽章，防止惡意物件偽造。
- **P2002 唯一性衝突**：轉換為 `ConflictError`（HTTP 409，代碼 `'CONFLICT'`，訊息「資源已存在或資料衝突，請確認後重試」），不洩漏資料表結構與 SQL。
- **P2025 記錄不存在**：轉換為 `NotFoundError`（HTTP 404，代碼 `'NOT_FOUND'`，訊息「找不到指定的資源或該紀錄已被移除」）。
- **未知資料庫錯誤**：維持安全的 500 回應，敏感資訊經 `logSafeError` 遮蔽後輸出日誌。
- **測試驗證**：擴充 `backend/tests/safe-error-logger.test.ts` 至 25 項測試案例，全數通過。

---

## 四、安全測試套件涵蓋度審查

在 `backend/tests/` 中，目前共有 **18 個專屬離線測試檔案**（全數為離線測試，不依賴 live DB）：

1. **`csrf-protection.test.ts` (新增)**：14 案例，全面驗證 CSRF 全域防護、安全方法、Production 安全性與業務隔離。
2. **`safe-error-logger.test.ts` (擴充)**：25 案例，全面驗證 Prisma P2002/P2025 映射、偽造代碼防禦與連線字串去敏。
3. **`security.test.ts`**：5 案例，檢驗 bcrypt 加密、密碼強度、SHA-256 與常數時間字串比對。
4. **`auth-lifecycle.test.ts`**：6 案例，檢驗註冊、重複 Email 拒絕、登入失敗、Session 簽發與登出失效。
5. **`rbac-workflow.test.ts`**：17 案例，檢驗角色相容性、越權 403 阻擋、未登入 401 阻擋。
6. **`idor-ownership.test.ts`**：7 案例，檢驗 36 個模型所有權清冊與越權阻擋。
7. **`admin-hardening.test.ts`**：10 案例，檢驗管理員端點加固與特權分離。
8. **`audit-redaction.test.ts`**：10 案例，檢驗 AuditLog 遮蔽率 100%。
9. **`validation.test.ts`**：12 案例，檢驗 Zod Schema 請求欄位結構校驗。
10. **`api.test.ts`**：5 案例，檢驗健康檢查與中介層整合。
11. **`classroom-routes.test.ts`**：11 案例，檢驗班級端點與所有權安全。
12. **`classroom-permission.test.ts`**：8 案例，檢驗班級權限邊界。
13. **`join-code.test.ts`**：17 案例，檢驗加入代碼生成安全性。
14. **`db-config-safety.test.ts`**：69 案例，檢驗資料庫配置安全。
15. **`database-ssl-config.test.ts`**：7 案例，檢驗 SSL 連線憑證驗證。
16. **`email-queue.test.ts`**：6 案例，檢驗郵件隊列安全性。
17. **`email-templates.test.ts`**：8 案例，檢驗郵件模板輸入安全性。
18. **`email-mock-transport.test.ts`**：4 案例，檢驗郵件傳輸隔離。

**離線測試總計：18 個檔案、241 個測試案例 100% PASS**。

---

## 五、現有安全架構結案結論

CODE TO KNOW 後端資安防護體系經本次正式實作加固後，已達成：
1. **CSRF 全域防護 100% 覆蓋**，無漏掛死角。
2. **Prisma 錯誤安全映射與 Schema 遮蔽 100% 就緒**。
3. **離線安全測試套件 100% 通過（241 Passed / 0 Failed）**。
4. **TypeScript 編譯與建置 100% 成功（0 錯誤）**。

P05 正式實作圓滿結案，正式達成 **100% PASS**。
