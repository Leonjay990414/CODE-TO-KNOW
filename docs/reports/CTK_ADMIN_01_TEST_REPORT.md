# WAVE CTK-ADMIN-01｜測試、編譯與瀏覽器隔離驗證報告

- **日期**：2026-12-06
- **執行環境**：Windows 本機開發環境（離線單元／API 整合測試 ＋ 建置後端 Mocked Prisma 無頭 Chromium E2E）

---

## 1. 靜態編譯與建置驗證

| 檢查項目 | 指令 | 結果 | 備註 |
| :--- | :--- | :---: | :--- |
| Prisma Client 產生 | `npx --prefix backend prisma generate` | **PASS** | Prisma v7.10.1，50 個模型編譯正常 |
| Backend TypeScript 編譯 | `npm --prefix backend run build` | **PASS** | `tsc` 0 錯誤 |
| Frontend TypeScript + Vite 建置 | `npm --prefix frontend run build` | **PASS** | `tsc && vite build` 0 錯誤 |
| ESLint Check | 檢查 `frontend/package.json`、`backend/package.json` | **NOT CONFIGURED** | 專案未設定 ESLint 腳本，依 `tsc` 嚴格檢查把關 |

---

## 2. 自動化測試執行紀錄（Offline Test Suite）

執行指令：`npm --prefix backend run test:offline`（以 `vitest run --exclude tests/**/*.db.test.ts` 排除需本機真實 PostgreSQL 憑證之 `*.db.test.ts`）：
- **Test Files**：**49 passed (49)**
- **Tests**：**588 passed (588)**
- 新增專屬測試檔：[ctk-admin-01.test.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/tests/ctk-admin-01.test.ts)，驗證項目包含：
  1. 11 個 CTK-ADMIN-01 端點未登入皆回傳 `401`。
  2. `STUDENT` 與 `TEACHER` 存取所有 Admin / Ops 端點皆回傳 `403`。
  3. `SYSTEM_OPERATOR` 嚴格 SoD：9 個教學／個人隱私／帳號端點 `403`，`/api/admin/system/health` 與 `/api/admin/ai-status` 回傳 `200`（且 `tokenUsage` 為 `null`）。
  4. `SELF_PRIVILEGE_ESCALATION_FORBIDDEN` 與 `SOD_ROLE_CONFLICT` 雙向阻斷。
  5. `SystemSetting` 拒收密鑰欄位（`400`）與有效更新強制產生 `AuditLog`。
  6. `HomePage.tsx` 與 `AdminDashboardPage.tsx` 檔案隔離檢核，以及 Migration #7 無 `DROP TABLE` 與 Staging RLS `'SecurityEvent'` 涵蓋確認。

> **誠實揭露（Database Integration Tests）**：本機測試環境 PostgreSQL 資料庫憑證（`codetoknow`）未啟動，因此 `test:offline` 排除 `*.db.test.ts`（於 Prisma Mock 上驗證 HTTP Middleware、RBAC、Controller、Service 與 SQL 定義）。真實資料庫連線遷移檢查須於 Staging 部署後實測。

---

## 3. 無頭 Chromium 實機瀏覽器隔離與 RWD 驗證

使用建置後前端產物（`VITE_API_URL=/api`）串接實機 Express App（Mock Prisma）並驅動 Chromium Headless（CDP），共 **10/10 項目全數通過**（`pageErrors: []`、`consoleErrors: []`）：

| # | 測試場景 | 驗證條件 | 結果 |
| :---: | :--- | :--- | :---: |
| 1 | Guest 訪問 Index (`#hero`) | 顯示前台 `<Navbar>`，無 `isolated-admin-shell`、無任何後台導覽文字、無水平捲軸 | **PASS** |
| 2 | `STUDENT` 強制前往 `#admin` | `ProtectedRoute` 顯示「權限不足」，未載入 `AdminLayout` | **PASS** |
| 3 | `SYSTEM_OPERATOR` 開啟 `#admin/teachers` | 保留隔離 `<AdminLayout>`、無前台 `<Footer>`，前端顯示 SoD 阻斷提示 | **PASS** |
| 4 | `SYSTEM_OPERATOR` 開啟 `#admin/system` | 正常呈現「系統健康監控 / PostgreSQL」、零前台導覽與 `<Footer>` | **PASS** |
| 5–9 | `PLATFORM_ADMIN` 巡檢 `#admin`, `#admin/users`, `#admin/ai`, `#admin/roles`, `#admin/settings` | 皆呈現在 `isolated-admin-shell` 內、無前台導覽或頁尾、零水平溢位 | **PASS** |
| 10 | Mobile `390×844` `#admin` RWD | `scrollWidth === 390` (`innerWidth === 390`)、無水平溢位、抽屜殼層正常 | **PASS** |

---

## 4. 雲端 Staging 讀檢查狀態（待更新佈署）

- 先前線上 Staging Health（`https://code-to-know-staging-api.onrender.com/api/health`）與 Smoke Verify（7/7）已通過，唯當時線上版本為 `3ddd7ff`。
- 包含本波 `CTK-ADMIN-01`（Migration #7 + 15+ 後台 API + 隔離版前端）之最新 Commit 推送後，仍需於 Render 觸發部署並執行 Staging Migrate 與 Live Probe。
