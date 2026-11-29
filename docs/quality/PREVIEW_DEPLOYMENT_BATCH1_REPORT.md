# CODE TO KNOW｜Preview Deployment Batch 1 部署前安全核驗與建置準備報告

- **專案名稱**：CODE TO KNOW 碼上學 (Learn Beyond Limits)
- **執行日期**：2026-11-22
- **執行批次**：Preview Deployment Batch 1（部署前安全核驗與 Preview 建置準備）
- **當前分支**：`develop`
- **HEAD Commit**：`bbcfe75da5b432242e1ebf4ec5f12fd9b2956dab` (`chore: save 2026-11-19 P07 and P08 progress`)
- **工作目標**：為 `code-to-know-web-preview` 建立獨立預覽站之部署前安全核驗、環境隔離審查、靜態建置指標確認與配置規格。
- **審核結果判定**：**`READY FOR PREVIEW SERVICE CREATION`**（具備建立獨立預覽服務條件；未進行實際建立，嚴禁直連 Production）

---

## 一、Git 工作目錄安全核驗

### 1.1 工作目錄與版本基線
- **Repository**：`Leonjay990414/CODE-TO-KNOW`
- **當前分支**：`develop`
- **HEAD Commit**：`bbcfe75da5b432242e1ebf4ec5f12fd9b2956dab`
- **保護原則**：執行期間嚴格未執行 `git commit`、`git push`、`git merge`、`git reset`、`git checkout`、`git clean` 或 `git restore`。

### 1.2 檔案狀態盤點與保護確認
1. **原有 29 個未提交修改檔案**（100% 完整保留並受保護）：
   - 後端模組與中介軟體（7 個）：`backend/src/app.ts`、`backend/src/middleware/csrf.ts`、`backend/src/middleware/error-handler.ts`、`backend/src/modules/admin/admin.routes.ts`、`backend/src/modules/classrooms/classroom.routes.ts`、`backend/src/modules/teachers/teacher.routes.ts`、`backend/tests/safe-error-logger.test.ts`
   - 前端共用元件與樣式（11 個）：`frontend/index.html`、`frontend/src/components/AuthLoadingView.tsx`、`frontend/src/components/FeedbackModal.tsx`、`frontend/src/components/Footer.tsx`、`frontend/src/components/Hero.tsx`、`frontend/src/components/Navbar.tsx`、`frontend/src/components/NotificationCenterModal.tsx`、`frontend/src/components/StudentTeacherDual.tsx`、`frontend/src/hooks/useRouteSeo.ts`、`frontend/src/styles/base.css`、`frontend/src/styles/components.css`、`frontend/src/styles/tokens.css`
   - 前端核心頁面與沙盒（6 個）：`frontend/src/pages/public/AICoachPage.tsx`、`frontend/src/pages/public/TeacherDashboardPage.tsx`、`frontend/src/pages/public/TheoryPracticePage.tsx`、`frontend/src/pages/student/practical/PracticalDetailPage.tsx`、`frontend/src/pages/student/practical/PracticalLessonPage.tsx`、`frontend/src/utils/practicalSandboxEngine.ts`
   - 專案規則與原型說明（3 個）：`.agents/rules/03-backend-and-api.md`、`.agents/rules/05-ai-features.md`、`prototype/README.md`
2. **Batch Q1 & Q2 品質修復成果檔案**（完整保留）：
   - `frontend/src/components/ErrorBoundary.tsx`
   - `frontend/src/utils/lazyWithRetry.ts`
   - `frontend/src/app/App.tsx`
   - `frontend/tests/error-boundary.test.tsx`
   - `frontend/tests/route-lazy-loading.test.tsx`
3. **P08 授權管制文件**：
   - `docs/master/wave3/batch1/W3B1_IMPLEMENTATION_APPROVAL_GATE.md` 維持 `NOT AUTHORIZED`。

---

## 二、Preview 建置環境與配置核驗

### 2.1 建置相依性與鎖定檔確認
- `frontend/package.json` 與 `frontend/package-lock.json` 完整存在，版本一致。
- 支援標準靜態 CI 建置指令：`npm ci && npm run build`。

### 2.2 Vite 建置管線與 Rollup 配置
- **配置檔案**：`frontend/vite.config.ts`
- **基礎路徑**：`base: process.env.VITE_BASE_PATH || './'`，支援相對路徑與子目錄部署，具備高度可移植性。
- **手動代碼分塊 (Manual Chunks)**：
  - `vendor-react`：隔離 `react`, `react-dom`。
  - `vendor-icons`：隔離 `lucide-react`。
  - `theory-data`：隔離 `frontend/src/data/theoryQuestions.ts`（605 題題庫數據）。
- **建置目標**：`dist` 目錄。

### 2.3 路由架構與 SPA 重寫規則相容性
- **路由核心**：`NavigationContext.tsx` 採用 Hash-based 路由導航（`#hero`, `#certifications`, `#theory-practice`, `#mock-exam`, `#ai-coach`, `#student`, `#teacher`, `#admin` 等）。
- **伺服器端相容性**：Hash 路由在純靜態主機（如 Render Static Site、GitHub Pages）上天然免疫非根路徑 404 問題，因為 Hash 片段不傳遞給 HTTP 伺服器。
- **Render 建議重寫設定**：為確保未來擴充 Path 路由或直接重新整理的穩健性，建議於 Render 配置 SPA Rewrite 規則：`/* -> /index.html`。

---

## 三、Preview 環境隔離與安全性審查

本次針對預覽站（Preview）與正式生產站（Production）執行 9 大面向安全隔離審查：

| 隔離與安全審查項目 | 審查標的與驗證路徑 | 狀態 | 審查結果說明 |
| :--- | :--- | :---: | :--- |
| **1. 正式 API URL 洩漏** | `frontend/src/services/api.ts` | **PASS** | 前端程式碼庫無任何硬編碼之生產後端 API 網址。`resolveApiConfiguration` 具備安全防護：在生產環境若未配置 `VITE_API_URL`，安全回退為空字串，且 `isProductionApiMissing: true`，自動切入 Demo 模式，嚴防誤呼叫 localhost 或生產端點。 |
| **2. 正式資料庫直連風險** | `frontend/src/**` 編譯產物 | **PASS** | 前端為純靜態單頁應用 (SPA)，經 Rollup 靜態編譯後產物均為純 JS/CSS/HTML，完全不包含任何 Prisma 客戶端、資料庫連接池或 `DATABASE_URL` 連線代碼。 |
| **3. Cookie 網域與 Session 污染** | 預覽與正式網域名稱 | **PASS** | 正式站為 `code-to-know-web.onrender.com`，預覽站為 `code-to-know-web-preview.onrender.com`。依據瀏覽器同源政策 (SOP) 與 Public Suffix List (PSL)，`onrender.com` 之不同子網域間預設互不共用 Host-only Cookies 與 LocalStorage，完全隔離。 |
| **4. 第三方 OAuth 回調衝突** | 認證流程與回調網址 | **N/A (SAFE)** | 目前系統認證採用自主 JWT Token 與 CSRF 雙重提交驗證機制，尚未整合外部第三方 OAuth（如 Google/GitHub OAuth）之固定 Redirect URI，不存在回調混淆風險。 |
| **5. 郵件與外部訊息發送** | 靜態前端通知機制 | **PASS** | 前端通知元件皆為純客戶端 UI 狀態模擬（如 `NotificationCenterModal`、`FeedbackModal`），無直接直連 SMTP 或 SendGrid/Mailgun 等外部發信服務。 |
| **6. 正式金鑰與機密打包審查** | `frontend/dist`、環境變數 | **PASS** | Vite 編譯嚴格僅暴露以 `VITE_` 為前綴之公開變數。掃描原始碼無任何私密 API Key、私鑰或敏感憑證被硬編碼。 |
| **7. 正式資料污染與竄改** | 狀態管理與 LocalStorage | **PASS** | 預覽站運行於獨立 Origin，其 LocalStorage（如進度記錄、做題歷史）與正式站完全分離；在無後端連線下自動運作於 Mock Demo 模式，無法對生產資料庫造成任何寫入或破壞。 |
| **8. CDN 快取與 DNS 碰撞** | Render 邊緣節點快取 | **PASS** | 正式站與預覽站為 Render 平台上兩個完全獨立的 Static Site 服務，具備各自獨立的 DNS 主機名與邊緣快取空間，部署預覽站絕對不會使正式站快取失效或被覆蓋。 |
| **9. 分支混淆與自動部署干擾** | Render Auto-Deploy 觸發源 | **PASS** | 正式服務 `code-to-know-web` 嚴格綁定 `main` 分支；預覽服務 `code-to-know-web-preview` 專屬綁定 `develop` 分支。推送到 `develop` 絕不會觸發正式站自動部署。 |

---

## 四、Preview 服務部署規格

預覽服務具體配置規格定義如下：

| 配置項目 | 建議設定值 | 說明與安全約束 |
| :--- | :--- | :--- |
| **Service Name** | `code-to-know-web-preview` | 明確區隔預覽性質，避免與生產服務混淆 |
| **Service Type** | `Static Site` | 靜態站點，符合 \$0 免費額度與高可靠性 |
| **Repository** | `Leonjay990414/CODE-TO-KNOW` | 專案正式 Git 倉庫 |
| **Branch** | **`develop`** | 開發驗證分支，與 `main` 實體隔離 |
| **Root Directory** | `frontend` | 鎖定前端目錄，不觸及後端 |
| **Build Command** | `npm ci && npm run build` | 嚴格依據 `package-lock.json` 執行純淨建置 |
| **Publish Directory**| `dist` | Vite 建置產物目錄 |
| **Auto-Deploy** | `Yes` (建議啟用) | 當 `develop` 分支更新時自動構建預覽 |
| **Routes Rewrite** | `/* -> /index.html` (Rewrite) | SPA 統一導向防護（避免未來深層路徑 404） |
| **Environment Vars** | `VITE_DEMO_MODE=true`<br>`NODE_VERSION=20.18.0` | 強制開啟獨立展示模式，鎖定 Node.js 版本 |

---

## 五、部署前品質與測試實測核驗

### 5.1 品質測試套件實測
執行指令：
```powershell
npx vitest run frontend/tests/error-boundary.test.tsx frontend/tests/route-lazy-loading.test.tsx
```
**實測結果**：
- **`17 passed / 17 total (100% PASS)`**，耗時 664ms。
- Q1 雙層 ErrorBoundary 容錯、按鈕復原、隔離性測試：9 項全數通過。
- Q2 路由動態載入、分塊隔離、重試機制、未授權阻斷測試：8 項全數通過。

### 5.2 前端 Production Build 實測
執行指令：
```powershell
npm run --prefix frontend build
```
**實測結果**：
- **`0 errors, 1667 modules transformed`**，耗時 2.89s，**0 Warnings**。
- Vite 超過 500 kB 警示維持**完全消除**狀態。

**產物分塊與體積實測數據**：
- 主 Entry Chunk (`index-Unf-8qOq.js`)：**195.19 kB**（Gzip：**50.80 kB**），相較原始 800.08 kB 縮減 **75.60%**。
- 題庫分離 Chunk (`theoryQuestions-D8q753n_.js`)：**152.01 kB**（Gzip：**42.50 kB**），成功延遲至進入題庫時才加載。
- 首頁初始載入 JavaScript 總體積：**377.19 kB**（Gzip：**104.88 kB**），相較原始 1,134.53 kB 縮減 **66.8%**。

### 5.3 後端離線回歸測試實測
執行指令：
```powershell
npm run --prefix backend test:offline
```
**實測結果**：
- **`19 test files passed / 256 tests passed (100% PASS)`**。

### 5.4 既有歷史測試狀態註記
- `frontend/tests/loading-screen.test.tsx` 存在 1 項因先前 Hallmark Batch 3 將硬編碼顏色升級為 CSS 變數（`var(--color-brand-deep-slate, #526B7B)`）所產生的樣式字串比對歷史問題。依專案保護規範未任意修改無關測試，維持記錄備查。

---

## 六、風險評估與限制事項

1. **尚未建立實體 Render 服務**：
   - 本批次為純部署前安全審查與規格準備，**尚未在 Render 控制台實際建立 `code-to-know-web-preview` 服務**。
2. **公網 Chunk 斷網極限條件實機驗收**：
   - `lazyWithRetry` 在 Vitest 模擬之網路中斷與 sessionStorage 防無窮重試已 100% 驗證通過；公網實體斷網及快取穿透需待預覽站建立後於實機環境檢驗。
3. **P08 授權管制**：
   - `W3B1_IMPLEMENTATION_APPROVAL_GATE.md` 維持 `NOT AUTHORIZED`，CTK-QUAL-006 與 CTK-QUAL-008 依規定延後至 P08。
4. **Production 發布限制**：
   - 預覽站建立僅供內部測試與驗收，**嚴格禁止以任何形式直接發布至 Production 正式站點**。

---

## 七、最終審核與閘門結論

- **Preview 部署準備狀態**：**`READY FOR PREVIEW SERVICE CREATION`**
  - 前端 Production Build 乾淨無警告，TypeScript 零錯誤，Q1/Q2 單元測試 100% 通過，九大生產隔離指標全數合格，規格已齊備。
- **後續建議行動**：
  - 由操作者依本報告第四節規格，於 Render 儀表板手動或透過授權流程建立 `code-to-know-web-preview` 靜態站點，綁定 `develop` 分支進行預覽驗收。
- **正式環境結論**：
  - **`STRICTLY BLOCKED FROM PRODUCTION`**（正式站 `code-to-know-web` 維持現狀，不得更動）。
