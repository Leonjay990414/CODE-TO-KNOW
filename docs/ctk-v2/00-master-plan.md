# CODE TO KNOW 2.0｜總體升級計畫藍圖（Master Plan）

> **計畫狀態**：Phase 0 盤點與藍圖設計完成（未執行大規模改碼、未部署 Render、未推送 Git、未變動 Staging / Production DB）  
> **程式碼基準**：`C:\Users\user\Documents\CODE-TO-KNOW`｜Git 分支 `develop`｜Commit `c4de588`｜日期 `2026-12-15`  
> **獨立郵件專案**：`C:\Users\user\Documents\CODE-TO-KNOW-EMAIL-SERVICE`  
> **誠實查核原則**：凡未能於本機實機 Chrome／Staging 資料庫實測驗證之項目，一律明確標示 **`NOT VERIFIED`** 或 **`BLOCKED`**，絕不以靜態程式碼推論為通過。

---

## 0. 子文件導覽索引

| 文件 | 內容主軸 |
|---|---|
| `docs/ctk-v2/01-current-site-inventory.md` | 30 路由、34 頁、所有 UI/Motion 元件、4 支 CSS、18 項鎖定與 77 個 `.agents/skills`、8 項程式碼／RWD／無障礙缺陷與重複清單 |
| `docs/ctk-v2/02-information-architecture.md` | 2.0 全站 14 大核心頁面定位、防重複邊界、Navbar/Footer 減負與響應式導覽、原始碼資料夾重組規劃 |
| `docs/ctk-v2/03-design-system.md` | Light-first EdTech 色票、對比度強制修正、Noto Sans TC + Inter 排版防孤兒行規則、6 階裝置 RWD 矩陣 |
| `docs/ctk-v2/04-motion-inventory.md` | 對照 `motion.kittenjam.com` 分類與本專案 80 項動效識別（67 整合 / 13 未使用 / 2 待修復衝突 / 實機 `NOT VERIFIED`） |
| `docs/ctk-v2/05-auth-database-plan.md` | Auth/CSRF/Session/RBAC 盤點、81 Model/16 Migration 狀態、Staging RLS 缺口、雙環境安全管理員帳密方案、會員清理高風險預案 |
| `docs/ctk-v2/06-resource-management-plan.md` | 4 理論原音＋3 術科 Web MP3、112 份磁碟 PDF、119 檔 Storage Bundle 差異、Render 暫存磁碟風險與 PDF 閱讀器 2.0 設計 |
| `docs/ctk-v2/07-visual-assets-plan.md` | Gemini 3 插圖風格規範與 7 大主題視覺素材需求（先審核原則） |

---

## 1. 現有系統架構總覽（Verified from Codebase）

- **前端技術棧（`frontend/package.json`）**：React `18.3.1`、TypeScript `5.6.3`、Vite `5.4.10`、GSAP `3.15.1`（`ScrollTrigger`）、`lucide-react` `0.460.0`、`pdfjs-dist` `6.5.438`。採用無 Tailwind 之自訂 Design Token CSS（`tokens.css` → `base.css` → `components.css` → `motion.css`，共 5,616 行）。
- **後端技術棧（`backend/package.json`）**：Node.js + Express `4.21.1`、TypeScript `5.6.3`、Prisma `7.10.1` (`@prisma/adapter-pg`)、`pg` `8.13.1`、Zod `3.23.8`、`helmet`、`express-rate-limit`、`pdfkit`、Node 原生 Argon2id + `bcryptjs` 漸進雜湊。API 採模組化掛載於 `backend/src/modules/**`（18 組路由）。
- **資料庫（`backend/prisma/schema.prisma`）**：**81 個 Model、9 個 Enum、16 支 Migrations**。本機開發為 Docker PostgreSQL 17 (`code_to_know`)；Staging 為 Supabase (`jgtmtlrckujfkcyoheqy`)；Production (`ypibmyfxfhsyfdwxprpi`) 隔離凍結。
- **郵件與 GAS 架構**：主系統 `persistent-email.service.ts` 串接獨立微服務 `CODE-TO-KNOW-EMAIL-SERVICE` 及 Google Apps Script Webhook（HMAC-SHA256 v1 簽章）。

---

## 2. 前台 2.0 改版與關鍵缺陷修正計畫

詳見 `01`、`02`、`03`、`04`：
1. **立即修復既有 P0/P1 程式碼缺陷**：
   - 合併/刪除 `App.tsx:411-428` 與 `463-480` 重複 `useEffect`，還原 `Ctrl/⌘ + K` 開啟 Command Palette 並消除雙倍水波紋。
   - 補齊 `@keyframes spin` 或統一改用 `ctk-spin`，修復後台／登入權限 Loading 轉圈靜止問題。
   - 修正 `useRouteSeo.ts` 鍵名錯置（`practical-learning` / `game-center`）並補齊 15 個缺漏頁面標題。
   - 移除 `StudentDashboardPage.tsx` 硬編碼假數據（`275/605`、`45%`、`剩餘 28 天`）。
   - 修復 `Footer.tsx` 跨頁錨點（`#story` 等）未自動捲動至首頁指定區塊。
2. **頁面瘦身與去重複**：
   - 收斂 `HomePage.tsx`（17 區段精簡為 7 聚焦區段，消除重複跑馬燈與遺留 Banner）。
   - 釐清 `#practical`（公開規格總覽＋唯讀預覽）與 `#student/practical`（登入後互動進度與沙盒）角色權限邊界。
   - 拆分超過 2,100–3,400 行的單檔頁面（`TheoryPracticePage`、`PdfViewerPanel`、`TeacherDashboardPage`、`AdminDashboardPage`）。
   - 清理未在 `src/` 使用之冗餘匯出（`common/FileDropUpload.tsx`、`PageHeader.tsx`、13 項未掛載 Motion 元件及遺留 CSS）。
3. **跨裝置 RWD 與無障礙強化**：
   - 全面替換 15+ 處無斷點 inline grid（特別是 `MockExamPage` 的 8 欄題號盤），建立 `280–374px`（摺疊機外螢幕）至 `1440px+` 的 6 階 RWD 矩陣與 `env(safe-area-inset-*)`。
   - 修正 `.btn-nowrap` 覆寫 `<480px` 折行規則的 CSS 順序問題，導入 `text-wrap: balance` / `pretty` 防中文孤兒行。
   - 清除淺底低對比字色（`#8FA9B8` / `#94A3B8` / `#BDA77E`），補齊 5 處可點擊 `<div>/<span>` 鍵盤與 ARIA 語意、2 個彈窗 `Escape` 關閉及 `HtmlMaterialViewerPage` `<h1>`。

---

## 3. 後台 2.0 管理介面設計藍圖（Admin & Ops 2.0 Blueprint）

現行後台以 `AdminLayout`（可收合側欄＋頂部狀態列）包覆 `AdminDashboardPage.tsx`（3,410 行，21 個 hash sub-sections）且遺留未接線之 `SystemOpsDashboardPage.tsx`。2.0 維持既有 RBAC (`PLATFORM_ADMIN` / `ADMIN` / `SYSTEM_OPERATOR` SoD) 與資料契約，重新組織為 **13 大結構清晰之管理領域**（並移除孤立 `SystemOpsDashboardPage.tsx`）：

| # | 2.0 管理領域 | 對應現行面板／路由整合 | 權限需求 (`authorize.ts`) | 2.0 升級改善重點 |
|---|---|---|---|---|
| **1** | **Dashboard 總覽** | `AdminOverviewPanel` (`#admin/overview`) | `ADMIN`, `PLATFORM_ADMIN`, `SYSTEM_OPERATOR` | 呈現平台核心 KPI、待審教師件數、異常告警摘要與快速捷徑；修復系統轉圈與手機卡片雙欄折疊 |
| **2** | **會員管理** | `AdminUsersAndStudentsPanel` (`users`, `students`, `teachers`) | `ADMIN`, `PLATFORM_ADMIN` | 整合帳號列表、教師申請審核與證件私有檢視、停權/恢復狀態及學習統計明細 |
| **3** | **角色權限** | `AdminRolesAndSettingsPanel` (`roles`) | **`PLATFORM_ADMIN` 專屬** | 強化權限矩陣說明、`SYSTEM_OPERATOR` 種子角色補齊與跨身分調整二次確認＋必填變更理由 |
| **4** | **題庫管理** | `questions`, `question-explanations`, `standards`, `#sources` | `ADMIN`, `PLATFORM_ADMIN` | 整合題庫 CRUD、JSON 匯入匯出、8 段深度解析治理卡片及官方來源登記頁面 (`#sources`)，避免分頁跳出 |
| **5** | **模擬考管理** | 整合至考試與班級管理 (`classes`, 教師組卷治理) | `ADMIN`, `PLATFORM_ADMIN` | 新增官方試卷版本（如 `paper-17300-official-80`）、題組權重設定與跨班測驗成績彙總檢視 |
| **6** | **術科管理** | `practicals`, `AdminDigitalResourcesGovernanceCard` | `ADMIN`, `PLATFORM_ADMIN` | 管理 17300-104301～104305 題組步驟定義、35 項查核標準對照與教學覆寫提示 |
| **7** | **教材管理** | `AdminHtmlMaterialsPanel` (`html-materials`, `admin-items`) | `ADMIN`, `PLATFORM_ADMIN` | 管理互動 HTML/CSS/JS 教材多檔版本、`null-origin` 預覽驗證與學習資源庫條目上下架 |
| **8** | **音檔管理** | 新增於資源治理面板 (`#admin/resources` 分頁) | `ADMIN`, `PLATFORM_ADMIN` | 檢視 4 首理論＋3 首術科 Web MP3 的本機/Storage 同步狀態、配對狀態（如 `P-01`..`P-10`）與串流健康度（不刪除原音） |
| **9** | **PDF 管理** | `TeacherPdfQuestionLinkPanel` (`pdf-links`) + PDF Uploads | `ADMIN`, `PLATFORM_ADMIN` | 管理官方 21 份教材 PDF 與 `PdfQuestionLink` 雙向題目框選核定、版本號遞增與使用者上傳空間監控 |
| **10** | **通知中心** | `announcements` + 站內通知推播 (`NotificationCenterModal`) | `ADMIN`, `PLATFORM_ADMIN` | 統一發佈全站／班級公告、排程公告與維護模式通知條 |
| **11** | **Email 管理** | `AdminEmailManagementPanel` (`email`) | `ADMIN`, `PLATFORM_ADMIN` | 對齊 11 種官方範本即時預覽、檢視 `EmailQueue`/`EmailDeliveryLog`、重試失敗隊列與 GAS 服務心跳健康狀態 |
| **12** | **系統設定** | `settings`, `game-configs`, `system`, `database` | `PLATFORM_ADMIN` (設定修改) / `ADMIN` & `SYSTEM_OPERATOR` (維運健康) | 吸收原孤立 `SystemOpsDashboardPage` 功能；展示 PG 連線、Migration 同步檢查結果、備份與部署紀錄、維護模式開關 |
| **13** | **稽核紀錄** | `audit-logs`, `security`, `analytics` | `ADMIN`, `SYSTEM_OPERATOR` (`security`) | 檢視不可竄改之 7+4 張 append-only 稽核軌跡、Rate-limit/CSRF 安全事件、Cookie Analytics 統計與 90 天清理執行 |

---

## 4. 系統同步、資料一致性、Email 與資源計畫

1. **三環境與雙向同步策略（詳 `05`）**：
   - **開發中缺口**：`DB_SCHEMA_MIGRATION_PENDING` 來自 Staging Supabase 尚未套用 Migration #15/#16；同時 `supabase_staging_least_privilege_rls.sql` 尚未涵蓋 #8–#16 新建表之安全權限與 append-only 保護，`verify-supabase-staging-db.ts` 亦缺 `DB-11` 驗證。
   - **安全次序**：必須待使用者確認 Staging `postgres.jgtmtlrckujfkcyoheqy` 密碼並讓 `backup-supabase-staging.ps1`（`pg_dump -Fc` + `pg_restore --list`）成功取得可復原備份後，始得於 Phase 4 執行 `rollout-supabase-staging.ps1`。
   - **新增同步檢核儀表版項目**：後台 `#admin/system` 新增顯示 Git SHA、Prisma Schema Migration 狀態、API `/api/health` 與 `/api/analytics/catalog`、Resource Storage 同步率。
2. **唯一官方 Email 對齊（詳 `05`）**：
   - 前台 `Footer.tsx:94` 與 `marketingUtils.ts:43` 改為 `codetoknow.notification@gmail.com`；雙專案 GAS 模板對齊為 11 種。
3. **音檔／PDF／Storage 與 Ephemeral Disk 計畫（詳 `06`）**：
   - `173003B13-official.7z` (`86.87 MiB`) 超出 Supabase Free 50 MiB 上限，其餘 118 檔 (`165.51 MiB`) 採轉碼後 Web MP3 (`102.10 MiB`) 為主；規劃將使用者上傳 PDF / 教師附件 / 頭像自本機 `storage/` 遷移至持久物件儲存，防 Render 重啟遺失。
4. **專用管理員帳號與高風險資料清理方案（詳 `05`）**：
   - 本機與 Staging 透過 `provision-test-admin.ts` 分別獨立雜湊寫入同識別管理員；會員資料清理列為高風險專章，本階段絕對禁止執行。

---

## 5. 效能規劃與實測基線計畫

目前本機與雲端真實操作效能數據（首頁 LCP、TBT、頁切換、題庫篩選渲染、PDF 翻頁與 Audio 緩衝時間）均標記為 **`NOT VERIFIED`**（僅觀察到 Vite Build 產出大型 chunk 如 `official-01`/`02` 約 460–477 KB、`index` 約 521 KB、`pdf` 約 500 KB）。

| 效能檢核項目 | 現況觀察證據 | 2.0 優化目標與手段 |
|---|---|---|
| **首頁載入 & 主 Bundle** | `index` 521 KB、大量 Hero/Showcases 元件同時載入 | 清理 13 個未用 Motion 元件、將非首屏區段（`CardFileTestimonials` / `Bento` / `Chart`）延遲掛載；減少主頁 ScrollTrigger 同時計算數，目標改善 LCP `< 2.5s` |
| **頁面切換與拆檔** | `AdminDashboardPage` (3,410 行)、`TeacherDashboardPage` (3,368 行)、`PdfViewerPanel` (3,112 行) 過大 | 按 `vercel-react-best-practices` 拆分元件與 sub-route lazy loading |
| **題庫載入與篩選** | 已拆 `explanations/common-*.json` 與 `official-*.json`；但部分狀態變更觸發整列表重繪 | 以 `useMemo` + 題目列表虛擬化/分頁強化渲染效率 |
| **PDF 翻頁與縮放** | 已具備 5 頁虛擬畫布視窗與本地 Worker (`pdfjs-dist`) | 補齊 `TextLayer` 跨頁搜尋高亮快取與雙指縮放流暢度節流 |
| **後端與 API 回應** | Staging Health DB ping ~101ms（曾實測）；`auth`/`admin` 部分多表查詢待檢視 | 檢核潛在 N+1 查詢、加上合適資料庫複合索引與查詢超時保護 |

---

## 6. 正式 19 類全面 QA 測試矩陣（Phase 5 驗收標準）

| 類別 | 2.0 驗收要求 | 現況驗證狀態（Phase 0） |
|---|---|---|
| 1. 前端 | 全部頁面載入無 Console Error / 畫面崩潰（修復 `App.tsx` 重複 Effect、`@keyframes spin`） | `PARTIAL`（單元/build PASS；實機瀏覽器 `NOT VERIFIED`） |
| 2. 後端 | API 路由回應、狀態碼（含 `DB_SCHEMA_MIGRATION_PENDING` 處理）正確 | `NOT TESTED`（本輪未重跑後端全量測試） |
| 3. 資料庫 | Local PG17 與 Staging Supabase 16 支 Migrations、RLS 與讀取完整一致 | Staging `BLOCKED`（待備份＋Migration #15/#16） |
| 4. 會員 | 註冊、登入、登出、強制改密碼流程正常（無假預設統計） | `NOT VERIFIED`（存在已知硬編碼 UI 問題待修） |
| 5. OTP | 6 碼 CSPRNG 寄送、冷卻、試錯上限與一次性消耗 | Code Verified；Staging 實寄 `NOT VERIFIED` |
| 6. 忘記密碼 | 重設連結／OTP 完成後強制撤銷所有既有 Session | Code Verified；Staging 實測 `NOT VERIFIED` |
| 7. Email | 統一 `codetoknow.notification@gmail.com`、11 模板與 GAS 簽章派送 | `PARTIAL`（兩專案存在 9 vs 11 模板漂移待修） |
| 8. Cookie | 同意管理、撤回停止寫入與偏好保存 | Code Verified；Staging 因缺表 `503 DB_SCHEMA_MIGRATION_PENDING` |
| 9. 通知 | 站內通知鈴鐺定位、已讀同步與公告顯示 | `NOT VERIFIED`（實機瀏覽器受阻） |
| 10. 權限 | 學生／教師／`ADMIN`／`PLATFORM_ADMIN`／`SYSTEM_OPERATOR` SoD 隔離 | Code Verified；須補齊 `SYSTEM_OPERATOR` 種子與 `optionalAuthenticate` 停權阻擋 |
| 11. 題庫 | 1,124 題題幹、標準答案與 8 段解析正確無誤 | `PASS`（既有 Vitest 驗證存在，2.0 不改原題正解） |
| 12. 模擬考 | 80 題隨機種子打散（語意不變）、計時、交卷與 F5 續考 | `PASS` (單元測試)；手機 8 欄題號盤 `FAIL`（待改響應式） |
| 13. 術科 | 17300-104301～104305 教材、唯讀預覽與沙盒 35 項查核 | `PASS` (單元測試)；實機與角色邊界分離待重整 |
| 14. 音訊 | 4 理論 + 3 術科 Web MP3 播放、Seek (206) 與下載 (`?download=1`) | 本機可行；**Staging `FAIL / 404`**（Storage 待同步上傳） |
| 15. PDF | 閱讀、縮放（含雙指）、搜尋多命中高亮、頁碼翻轉與批註匯出 | 基礎閱讀 `PASS` (Code)；雙指縮放／搜尋高亮／單雙頁待實作 |
| 16. 管理後台 | 13 領域寫入、審核、稽核紀錄與雙環境獨立測試管理員 | `NOT VERIFIED`（待後台整併與 Staging 資料庫就緒） |
| 17. 響應式 | 6 階裝置（摺疊機 280px–桌面 1920px）零橫向溢位與孤兒行 | **`FAIL` (發現 15+ 固定 Grid 與按鈕換行問題)**；實機 `NOT VERIFIED` |
| 18. 動畫 | 動效流暢不遮擋、粗指標停視差、Reduced Motion 必顯全文 | Code `PASS`；`App.tsx` 衝突 `FAIL`；實機 FPS `NOT VERIFIED` |
| 19. 安全 | `null-origin` 沙盒、CSRF、Rate Limit、RLS append-only、秘密零洩漏 | Scan PASS (0 secrets)；RLS #8-#16 缺口待補 |

---

## 7. 本機開發順序（Phase 1 → Phase 6）、風險清單與工作量估算

| 階段 | 核心工作任務 | 預估工作量（人日） | 前置依賴 / 風險控管 |
|---|---|---|---|
| **Phase 1：架構與介面確定** | 審查本 Phase 0 八份文件、確認導覽 2.0 命名與首頁精簡方案、確認管理後台 13 領域清單與 Visual Assets 試點 | 1–2 天 | 需使用者確認 2.0 導覽減負與移除冗餘元件之取捨 |
| **Phase 2：前端 2.0 升級** | 修復 `App.tsx` 重複綁定 / `spin` / `useRouteSeo` / 假數據；重組頁面目錄與 `HomePage`/`Navbar`/`Footer`（單一官方 Email）；導入 6 階 RWD、對比度修復與排版規則；升級 `PdfViewerPanel` 雙指/多命中搜尋/單雙頁與拆分肥大檔案 | 5–7 天 | 風險：拆檔與調整 Grid 易影響舊測試 selector → 必須每模組即時執行 Vitest + Typecheck + Build |
| **Phase 3：後端與帳號／Email 系統** | 統一 `optionalAuthenticate` 檢查停權狀態；`seed.ts` 補 `SYSTEM_OPERATOR`；對齊 `CODE-TO-KNOW` 與 `CODE-TO-KNOW-EMAIL-SERVICE` 的 11 模板與環境驗證；升級 `ownership.ts` 覆蓋 81 models；規劃私有 Storage 取代本機臨時 `storage/` | 3–4 天 | 風險：更動 auth 中介層需全量跑完 79+ 後端離線安全測試 |
| **Phase 4：資料庫備份與 Staging 同步** | 使用者確認 `postgres.jgtmtlrckujfkcyoheqy` 密碼並完成 `backup-supabase-staging.ps1` + 沙盒還原驗證；修補 `supabase_staging_least_privilege_rls.sql` (#8-#16) 與 `verify-supabase-staging-db.ts` (`DB-11`)；執行 `rollout-supabase-staging.ps1`；分批同步 Storage 資源 | 1–2 天 | **最高風險**：無可復原 `.dump` 備份前嚴禁執行任何雲端 Migration；86.87MB 檔受限 50MB Free Limit 須拆檔或決策 |
| **Phase 5：整合驗收與跨裝置實機測試** | 開啟 Chrome Remote Debugging 實機截取 6 階解析度＋摺疊機雙態＋效能度量；以專用隔離測試管理員於 Local 與 Staging 完成 19 類全檢 | 2–3 天 | 風險：需有真實 Chrome 偵錯連線及 Staging GAS/Email Allowlist 測試信箱可用 |
| **Phase 6：交付與上線前檢查** | 執行 `release-check` 11 點檢查、機密掃描與完整報告交付（未經明確授權仍絕不動 `main` / Production） | 1 天 | — |

---

## 8. Phase 0 誠實結案與「尚待確認／需人工授權事項」

### 8.1 Phase 0 執行檢查狀態
- **`PASS`（已完成靜態盤點與藍圖產出）**：30 路由、34 頁面、全部 UI/Motion 元件、4 支 CSS、18 項鎖定與 77 個目錄 Skills（含重點 9 項 `SKILL.md`）、80 項動效識別、18 組後端路由、81 Model / 16 Migrations、119 檔 Storage Bundle 與 PDF/音訊實檔核對，並產出 `docs/ctk-v2/00`～`07` 共 8 份藍圖文件。
- **`FAIL`（程式碼已發現確定缺失，待 Phase 2/3/4 修復）**：`App.tsx` 重複 `useEffect`、無 `@keyframes spin`、`StudentDashboardPage` 硬編碼假數據、`Footer` 跨頁錨點與 Email 不一致、`useRouteSeo` 漏頁、15+ 無斷點 Grid、淺底低對比字色、`.btn-nowrap` 順序衝突、`ownership.ts` & RLS 脚本滯後、Email 模板 9 vs 11 漂移。
- **`BLOCKED / NOT VERIFIED`**：
  1. `https://motion.kittenjam.com/` 逐項即時瀏覽與本機全站跨 6 階裝置視覺／效能實測（因 Chrome Remote Debugging `DevToolsActivePort` 未開啟）。
  2. Staging Supabase `_prisma_migrations` 直接線上查詢（本輪依最高安全原則未連線操作；從公開程式碼與先前回報確認處於等待 Migration #15/#16 狀態）。

### 8.2 進入 Phase 1 / Phase 2 前尚待使用者確認（`NEEDS USER ACTION`）
1. **確認首頁精簡與 13 個未使用 Motion 元件處置**：是否同意將 13 個僅存於測試、未掛載於頁面之重複／遺留動效移除以瘦身 Bundle，並將 `HomePage` 收斂為 7 個聚焦區段。
2. **確認 `#practical`（公開）與 `#student/practical`（登入後）邊界**：是否同意公開訪客預設僅看規格與單頁體驗，完整步驟紀錄與沙盒儲存要求登入會員。
3. **提供或重設 Staging `postgres.jgtmtlrckujfkcyoheqy` 資料庫密碼**（用於 Phase 4 前置強制邏輯備份）及決定 `173003B13-official.7z` (`86.87 MiB`) 是否以 5 份個別 `task-*.zip` 取代。
4. **開啟 Google Chrome Remote Debugging（`chrome://inspect/#remote-debugging`）**：以便後續階段實際截取手機／平板／摺疊機／筆電畫面作為驗收證據。
