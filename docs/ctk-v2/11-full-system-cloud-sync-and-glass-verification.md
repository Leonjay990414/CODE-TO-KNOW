# CODE TO KNOW 2.0｜全系統整合、雲端架構盤點與全站 Liquid Glass 驗收報告

> 查核日期：2026-12-16｜工作分支：本機 `develop`｜依據規範：嚴格禁止推送 GitHub、嚴禁部署 Render、嚴禁異動 `main` 與 Production 資料庫、嚴禁對未獲授權之雲端資料庫進行寫入操作。

---

## 1. Local / Staging / Production 架構

| 環境 | 前端網址 | 後端 API 網址 | 資料庫目標 | 實測健康與可達性狀態 |
| --- | --- | --- | --- | --- |
| **Local Development** | `http://localhost:3000`（HTTP `200`，**PASS**） | `http://localhost:4001/api`（`VITE_API_URL`；`/api/health` HTTP `200`，`db connected`，`17ms`，**PASS**） | PostgreSQL `127.0.0.1:5432/code_to_know`（16/16 Migrations `up to date`，**PASS**） | 本機前後端與 PG17 運作中 |
| **Staging** | `https://code-to-know-staging-web.onrender.com`（HTTP `200`，**PASS**） | `https://code-to-know-staging-api.onrender.com/api`（`/api/health` HTTP `200`，`status=healthy`，`db connected`，`102ms`，**PASS**） | Staging Supabase `jgtmtlrckujfkcyoheqy`（經 Render `app_runtime` 連線） | 煙霧驗證 7/7 通過（零寫入） |
| **Production** | `https://code-to-know-web.onrender.com`（HTTP `200`，**PASS**） | `https://code-to-know-api.onrender.com/api/health` 回傳 `HTTP 404`（目前尚未於該網址啟用或端點未部署） | Production Supabase `ypibmyfxfhsyfdwxprpi`（嚴格隔離凍結） | 僅確認 Web HTTP 200，DB 零碰觸（`BLOCKED`） |

---

## 2. 實際資料來源

- **本機開發環境**：`frontend/.env` 明確指向 `VITE_API_URL="http://localhost:4001/api"`，本機後端連往獨立的本機 PostgreSQL（`127.0.0.1:5432/code_to_know`），與 Staging / Production 完全分庫。
- **Staging 環境**：`verify:staging:smoke` 確認 Staging Web Bundle（`/assets/index-CGYO55fr.js`）指向 `https://code-to-know-staging-api.onrender.com`，且 CORS 僅允許 Staging Web 並拒絕 Production Web。
- **雙向同步機制（`SyncOutboxEvent` / `SyncInboxReceipt`）**：經檢視 `backend/src/modules/sync/bidirectional-sync.service.ts`、`sync.routes.ts` 與 `backend/.env`，程式已具備 `PLATFORM_ADMIN`/`ADMIN` 保護的 Outbox/Inbound 事件與防機密外洩過濾（`FORBIDDEN_SYNC_FIELDS`），但本機 `.env` 目前未配置 `SYNC_PEER_API_URL` 與 `SYNC_SHARED_SECRET`，屬**尚未啟用點對點自動雲端同步**之獨立環境架構（`NOT VERIFIED`／`BLOCKED`）。

---

## 3. 會員同步結果

- **AuthContext / 前端跨元件同步**：**PASS**（已完成修復，見 [10-member-profile-sync-verification.md](file:///C:/Users/user/Documents/CODE-TO-KNOW/docs/ctk-v2/10-member-profile-sync-verification.md)；`hasUserSnapshotChanged` 已納入 `UserProfile` 全 5 欄位，且後端 `login`、`register`、`updateSensitiveProfile`、`studentService.getDashboard` 皆補齊 `profile` / `nickname` / `avatarType` / `avatarPresetId` 回傳）。
- **本機 ↔ Staging 雲端會員即時雙向資料同步**：**BLOCKED / NOT VERIFIED**（本階段禁止異動雲端資料庫、禁止推送部署與配置跨環境密鑰，無法驗證真實本機寫入自動同步至 Staging）。

---

## 4. 教師申請同步結果

- **程式追蹤與既有權限驗證**：教師申請寫入目標由呼叫之 API 所連接之資料庫決定，本機寫入 Local DB、Staging Web 寫入 Staging Supabase；前端 `AuthContext` 與 `ProtectedRoute` 具備切換頁面及角色變更之靜默 `/auth/me` 同步機制，後端整合測試（`int004-student-teacher-admin.test.ts`）離線 Mock 測試通過。
- **本機 Local Staging Preview 與跨端異動驗證**：**BLOCKED / NOT VERIFIED**（目前無安全的 `SYNC_PEER_API_URL`／Staging 管理員憑證可供本機唯讀預覽並執行 Staging 實寫驗收，且嚴禁未授權寫入雲端教師申請）。

---

## 5. 管理員帳號建立結果

- **既有安全 Provisioning 機制檢查**：**PASS**（`backend/src/modules/auth/admin-bootstrap.service.ts`、`backend/scripts/provision-test-admin.ts` 具備 Production 阻斷、高強度密碼要求、Argon2id/Bcrypt 雜湊、`mustChangePassword` 強迫首登換密及 RBAC 職責分離檢查）。
- **雲端專用管理員帳號建立**：**NEEDS USER ACTION / BLOCKED**（本階段不得在無授權環境修改 Staging/Production DB，亦不得在程式碼寫死或於終端機代輸密碼；請由管理員依 `docs/reports/CTK_ADMIN_TEST_ACCOUNT_SETUP_2026-12-14.md` 於 Render Staging Dashboard 設定一次性 `ADMIN_BOOTSTRAP_ENABLED` 環境變數，或透過 `npm --prefix backend run admin:provision-test` 於隔離安全終端建立與輪替）。

---

## 6. API 測試結果

| 驗證範圍 | 檢查方法 | 結果 | 狀態 |
| --- | --- | --- | --- |
| Local `/api/health`、`ai/status`、`system/status` | 即時 HTTP 探測 | HTTP 200、DB connected (17ms)、Qwen3 RAG Ready | **PASS** |
| Local `/api/sync/status` 權限門禁 | 未登入 HTTP 探測 | 回應 `401 Unauthorized`（RBAC + Auth 阻斷正常） | **PASS** |
| Staging 煙霧驗證（7 項） | `npm --prefix backend run verify:staging:smoke` | `7/7 PASS`（Health/DB 102ms、CORS、CSRF Cookie、無 CSRF 403、Web SPA、Prod 隔離） | **PASS** |
| Staging `/api/student/avatars/presets` | 公開唯讀 GET | HTTP 200，回傳 6 組預設頭像 | **PASS** |
| Backend 全量離線整合測試（涵蓋 Auth/Profile/Teacher/Email/Admin） | `npm --prefix backend run test:offline` | `Test Files 79 passed (79)` / `Tests 762 passed (762)` | **PASS** |
| 需帳號密碼登入之 Staging POST 寫入端點 | 受限未授權憑證與禁寫政策 | 未執行實寫請求 | **BLOCKED** |

---

## 7. Database 測試結果

| 檢查範圍 | 指令／對象 | 結果 | 狀態 |
| --- | --- | --- | --- |
| Local Prisma Schema 合法性 | `npx --prefix backend prisma validate` | `schema.prisma is valid` | **PASS** |
| Local Migrations 同步狀態 | `npx --prefix backend prisma migrate status` | 16 migrations，`Database schema is up to date!` | **PASS** |
| Staging Database 實連狀態 | 透過 Staging API `/api/health` | `connected (latencyMs: 102)` | **PASS** |
| Staging Migration #15/#16 與 RLS | 唯讀盤點文件與遠端 `psql` 限制 | 本機無 Staging 連線字串與 Migration 授權，列為唯讀／未執行 | **BLOCKED / NEEDS USER ACTION** |
| Production Database | Project Ref `ypibmyfxfhsyfdwxprpi` | 嚴格零連線、零異動 | **BLOCKED（依安全規定）** |

---

## 8. 個人資料修改結果

- 全流程實測結果（涵蓋暱稱、個人簡介、學習程度、時區、語言編輯，AuthContext、Navbar、Mobile Drawer、Student/Teacher/Admin 儀表板同步，以及失敗不覆蓋舊資料）已完整記錄於 [10-member-profile-sync-verification.md](file:///C:/Users/user/Documents/CODE-TO-KNOW/docs/ctk-v2/10-member-profile-sync-verification.md)：
  - 單元／SSR 整合測試與模擬 API Chrome CDP 實機互動：**PASS**。
  - 頭像檔案實際跨裝置雲端 Storage 遷移與真實帳號 DB 寫入驗收：**BLOCKED / NOT VERIFIED**。

---

## 9. Email OTP 寄送結果

| 檢查項目 | 實測設定與結果 | 狀態 |
| --- | --- | --- |
| **本機 `.env` Provider 設定** | `backend/.env` 僅設定 `EMAIL_FROM="codetoknow.notification@gmail.com"`，**未設定 `EMAIL_PROVIDER`、`EMAIL_SERVICE_URL`、`EMAIL_SERVICE_API_KEY`、`GAS_WEBHOOK_URL`、`GAS_HMAC_SECRET`**，因此系統處於 Fail-Closed / Disabled 安全模式（不對外寄信） | **NEEDS USER ACTION（未設定本地寄信傳輸）** |
| **後端 Email 安全機制與白名單規則測試** | `tests/ctk-email-01-final-hardening.test.ts`、`ctk-email-01-gas-security.test.ts`、`ctk-membership-sync-email.test.ts` 全數通過（OTP 冷卻、試錯鎖定、Staging 白名單 Fail-Closed） | **PASS（離線單元／安全測試）** |
| **Staging 真實 Gmail OTP 收信驗收** | 本階段無允許清單測試收件人憑證亦不得修改 Staging Render / GAS Script Properties | **BLOCKED / NEEDS USER ACTION** |

---

## 10. 全站 Liquid Glass 頁面檢查清單

| 區塊／頁面／元件 | Liquid Glass 整合檢查結果 | 狀態 |
| --- | --- | --- |
| **設計系統基底** (`tokens.css`, `components.css`, `GlassSurface`) | 維持 Warm Ivory `#F5F2EA` / Misty Blue Gray `#D9E2EA` / Champagne Gold `#BDA77E`，支援 `backdrop-filter blur` + 高光內描邊 + 3D 陰影 + `prefers-reduced-motion` | **PASS** |
| **公開頁面** (`HomePage`, `PracticalLearningPage`, `TheoryPracticePage`, `MockExamPage`, `CodeEditorPage`, `AICoachPage`, `ResourceCenterHubPage`, `TheoryResourcesCenterPage`, `PracticalResourcesCenterPage`, `UserGuidePage`, `LegalNoticePage`) | 首頁／教材雙中心／術科學習路徑／模擬考／沙盒／法規頁面皆已納入 `GlassSurface` / `GlassCard` / `GlassPanel`（本輪新增補強 `TheoryResourcesCenterPage` 與 `PracticalResourcesCenterPage` 卡片與區塊玻璃質感）；其他遊戲／詳細子頁（如 `CertificationsPage`、`GameCenterPage`）沿用統一色票卡片系統但尚未逐一拆改為 `GlassCard` | **PASS（主要頁面）／NOT VERIFIED（次要子頁尚未全數實機逐頁擷圖）** |
| **學生／教師／管理後台** (`StudentDashboardPage`, `TeacherDashboardPage`, `AdminDashboardPage`, `AdminLayout`, `AdminOverviewPanel`) | 三大身分後台皆採用 `GlassSurface`、`GlassCard`、`GlassPanel`、`GlassButton` 與 `.ctk-glass-card` / `.ctk-glass-panel`；並已完成桌機與手機模擬實機截圖驗收 | **PASS** |
| **共用元件與 Modal** (`Navbar`, `ProfileSettingsModal`, `AuthModal`, `TeacherApplyModal`, `MustChangePasswordModal`, `ProtectedRoute`, `CookieBanner`, `BackToTopControl`) | 統一套用 `ctk-glass-panel` / `ctk-glass-button`；修正 `tokens.css` `--z-index-modal: 1500` 以避免行動端導覽列／Cookie Banner 遮擋登入與申請對話框 | **PASS** |

---

## 11. 登入及註冊頁面檢查結果

- 本系統以全域 **`AuthModal`（`login` / 4 步驟 `register` / `forgot-password` / `reset-password`）** 搭配 **`ProtectedRoute`** 作為統一認證入口：
  - 使用 `.ctk-auth-dialog.ctk-glass-panel` 呈現 3D 液態玻璃對話框（Chrome 實測：`backdropFilter: blur(16px) saturate(1.6)`、`borderRadius: 32px`）。
  - **已修復實機缺陷**：將 `--z-index-modal` 自 `100` 升至 `1500` 後，`390×844` 手機註冊第 1 步實測 `modalOverlayZIndex: 1500`、`overflowPx: 0`、`dialogFitsWidth: true`，不再被 Navbar 或 Cookie Banner 遮擋。
  - **狀態**：**PASS**（實機 Live Chrome `1440×900` 與 `390×844` + `auth-modal.test.tsx`）。

---

## 12. 手機及桌面實機截圖

- 所有 Round 7 實機截圖清單與驗證結果均與 [10-member-profile-sync-verification.md](file:///C:/Users/user/Documents/CODE-TO-KNOW/docs/ctk-v2/10-member-profile-sync-verification.md) 第 7 節一致（含 Live 首頁、AuthModal 登入／註冊、術科資源中心，及模擬 Student／Teacher／Admin／Profile Modal／Mobile Drawer 共 12 張 PNG）。

---

## 13. TypeScript 結果

- `npm --prefix frontend run typecheck` (`tsc --noEmit`)：**PASS**（0 errors）
- `npm --prefix backend run build` (`tsc`)：**PASS**（0 errors）

---

## 14. Frontend Tests 結果

- `npm --prefix frontend test`：**PASS** — **`Test Files 54 passed (54)` / `Tests 517 passed (517)`**

---

## 15. Backend Tests 結果

- `npm --prefix backend run test:offline`：**PASS** — **`Test Files 79 passed (79)` / `Tests 762 passed (762)`**
- `backend/tests/integration.db.test.ts`（需獨立 PG17 測試庫 port 5434 `TEST_DATABASE_URL`）：**NOT TESTED / NOT VERIFIED**（本輪維持不動外部測試庫）

---

## 16. Build 結果

- `npm --prefix frontend run build` (`tsc && vite build`)：**PASS**（`5.09s` 完成）

---

## 17. Secret Scan 結果

- `node scripts/security/scan-secrets.mjs`：**PASS**（`scanned 8184 tracked file(s), 0 secret findings`）

---

## 18. 修改檔案清單

- 完整 19 個修改檔與 4 個新增檔見 [10-member-profile-sync-verification.md](file:///C:/Users/user/Documents/CODE-TO-KNOW/docs/ctk-v2/10-member-profile-sync-verification.md) 第 3 節。

---

## 19. Git Commit

- 分支：本機 `develop`（僅本機提交，未推送 `origin/develop`，`main` 維持不變）
- Commit Hash 見本次最終總結輸出。

---

## 20. 尚未完成項目（需環境授權或人工配合）

1. **GitHub Push 與 Render Staging Web / API 部署** — **BLOCKED**（依本輪安全限制禁止推送與部署；待使用者確認後再行整合推送與執行部署後煙霧驗收）。
2. **Staging Supabase Migration #15 / #16 與備份還原** — **BLOCKED / NEEDS USER ACTION**（須於 Render / Supabase 備份與資料庫憑證確認後執行）。
3. **Staging Email OTP（GAS / Email Service）真實收件驗證** — **NEEDS USER ACTION**（須設定 Staging 白名單測試收件信箱、GAS Webhook／HMAC 或 standalone Email Service 連線並實收 OTP）。
4. **Staging 專用系統管理員帳號密碼建立** — **NEEDS USER ACTION**（請依 `CTK_ADMIN_TEST_ACCOUNT_SETUP_2026-12-14.md` 透過 Render Staging 一次性環境變數或互動式 CLI 建立）。
5. **Production API（`https://code-to-know-api.onrender.com` HTTP 404）與 Production Supabase** — **BLOCKED**（尚未授權啟用或驗證 Production 後端服務）。
6. **次要子頁（遊戲子頁／證照詳情頁）獨立 Liquid Glass 實機逐頁截圖** — **NOT VERIFIED**。
