# CODE TO KNOW WEBSITE QUALITY & PRE-COMMIT SECURITY AUDIT REPORT

日期：2026-12-14  
工作分支：`develop`（本機最新基準 Commit：`1661297`；`main` 維持 `857ebc8` 未異動）  
參考稽核 Skill：Frontend Design、UI/UX Pro Max、Hallmark（未觸發重設計）、Impeccable（Craft Floor）、Web Interface Guidelines

---

## 1. 網站總體品質評估（PASS / FIXED）

CODE TO KNOW 整體具備一致的設計 Token 系統（暖象牙白 `#F5F2EA`、奶油白 `#FAF8F2`、深霧藍灰 `#526B7B`、深石墨 `#26343D`、鼠尾草綠 `#5A7D6C`、香檳金文字 `#7C663D`），字體採用 `Noto Sans TC` + `Inter`，完整支援 RWD 斷點、`:focus-visible` 與 `prefers-reduced-motion: reduce`。在前序品質／動態升級基礎上，本次再針對 `PracticalSandboxPage.tsx` 的跨文件 `postMessage` 進行來源窗口精確身分比對補強，並完成提交前最終依賴與回歸查核。

---

## 2. 各區域與第二階段檢查結果

| 檢查項目 | 檢查標的 | 狀態 | 備註／實際證據 |
|---|---|---|---|
| **首頁 & 視覺對比** | `HomePage`, `HomeUsageStatsSection`, `CardFileTestimonialsSection` | **PASS / FIXED** | 前序 `#8FA9B8`/`#6E7F8D` 已升為 WCAG AA 可讀色階；木框檔案抽屜＋6 項 PostgreSQL 數據回歸正常 |
| **會員系統 & OTP** | `AuthModal`, `motion.css` | **PASS / FIXED** | 4 步驟進度條、6 格 OTP `spellCheck={false}` 及 `:focus-visible` 顯式焦點框維持通過 |
| **管理後台 UX & RWD** | `AdminLayout`, `AdminOverviewPanel` | **PASS / FIXED** | 4 張狀態卡為語意 `<button>`；行動抽屜寬度 `min(270px, 85vw)` 與關閉按鈕 `aria-label`／`44×44px` 正常；`AdminDashboardPage.tsx` 原有空白差異完整保留 |
| **postMessage 安全性** | [PracticalSandboxPage.tsx](file:///C:/Users/user/Documents/CODE-TO-KNOW/frontend/src/pages/student/practical/PracticalSandboxPage.tsx), [IsolatedHtmlPreviewPane.tsx](file:///C:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/common/IsolatedHtmlPreviewPane.tsx) | **FIXED** | 新增精確窗口參考比對（`event.source === previewIframeRef.current?.contentWindow \|\| zoomIframeRef.current?.contentWindow`）與獨立 `isTrustedSandboxMessageEvent`／`resolveTrustedSandboxNavigationHref`（過濾協定前綴、`..`、`//`、`Array`、`>260` 長度與非 HTML 目標），並保留 opaque `'null'` origin 沙盒隔離 |
| **npm 依賴安全掃描** | `backend` / `frontend` `npm audit` | **NEEDS REVIEW** | 見第 5 節明細；依規範未經確認不擅自執行 Major SemVer 升級 |
| **本機實機 Chrome 畫面與 Console** | `localhost:3000` (`320 / 390 / 768 / 1024 / 1440px`) | **BLOCKED** | Chrome DevTools 無法連線（`DevToolsActivePort` ENOENT：`C:\Users\user\AppData\Local\Google\Chrome\User Data\DevToolsActivePort` 不存在）；無法實機擷圖與讀 Console |
| **後端整合實庫測試** | `backend/tests/*.db.test.ts` | **NOT TESTED** | 本輪執行離線單元與整合 Mock 測試套件（74 檔 / 700 項） |

---

## 3. UI/UX 與安全修正明細

| 編號 | 級別 | 所在頁面／檔案 | 問題描述與具體證據 | 處理狀態 |
|---|---|---|---|---|
| **UX-01** | **P1** | `HomeUsageStatsSection.tsx`, `CardFileTestimonialsSection.tsx` | 補助文字原使用 `#8FA9B8`（`2.46:1`）／`#6E7F8D`（`4.13:1`）低於 WCAG AA `4.5:1` | **FIXED**（升為 `#566573` / `#526B7B`） |
| **UX-02** | **P1** | `AdminOverviewPanel.tsx`, `AdminLayout.tsx` | 4 張 `<div onClick>` 概覽卡不支援鍵盤；行動關閉鈕缺 `aria-label` 與熱區不足 | **FIXED**（改語意 `<button>`、補 `aria-label="關閉管理後台選單"` 與 `min(270px, 85vw)`） |
| **UX-03 / 04** | **P2** | `motion.css`, `AuthModal.tsx` | OTP 裸 `outline: none`、缺 `spellCheck={false}` 與 320px 切換鍵內距過窄 | **FIXED** |
| **UX-05** | **P3** | `AdminDashboardPage` | Operate 區塊卡片邊框密度較高（屬既有設計風格） | **NEEDS REVIEW** |
| **SEC-PM-01** | **P1** | [IsolatedHtmlPreviewPane.tsx](file:///C:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/common/IsolatedHtmlPreviewPane.tsx#L38-L41), [PracticalSandboxPage.tsx](file:///C:/Users/user/Documents/CODE-TO-KNOW/frontend/src/pages/student/practical/PracticalSandboxPage.tsx#L101-L148) | 原僅檢查 `!event.source` 而未驗證 `event.source` 是否嚴格等於預覽 `iframe.contentWindow`，且 opaque `'null'` origin 可與其他沙盒頁共用 `'null'` 字串 | **FIXED**（以 `iframeRef`／`zoomIframeRef` 驗證精確 `Window` 參照並過濾危險 URI 協定與路徑穿越，且於 [ctk-motion-and-stats.test.tsx](file:///C:/Users/user/Documents/CODE-TO-KNOW/frontend/tests/ctk-motion-and-stats.test.tsx) 新增正負向驗證） |

---

## 4. `npm audit` 依賴安全掃描明細

### Frontend (`frontend/`)
- **Production Dependencies（`npm audit --omit=dev`）**：`Critical: 0`、`High: 0`、`Moderate: 0`、`Low: 0`（**共 0 項**）
- **全部含 Dev Dependencies（`npm audit`）**：`Critical: 0`、`High: 1`、`Moderate: 1`、`Low: 0`（**共 2 項**：`vite` 5.x 開發伺服器鏈連帶 `esbuild`；建議安全評估升級目標為 `vite@8.4.3`，屬 Major SemVer 變動，暫不自動升級）
- `cross-spawn` / `prisma` / `zod` / `effect` 於前端依賴樹為**空（未安裝）**。

### Backend (`backend/`)
- **Production Dependencies（`npm audit --omit=dev`）**：`Critical: 1`、`High: 4`、`Moderate: 0`、`Low: 0`（**共 5 項**）
  - `cross-spawn@7.0.6`（**Critical**）：經由 `@prisma/client` → `prisma@7.10.1` → `@prisma/dev@0.24.17` → `foreground-child@3.3.1` → `cross-spawn@7.0.6` 引入（Windows 批次／指令參數注入漏洞，主要影響本機/CLI 子程序調用）。
  - `effect@3.20.0` → `@prisma/config@7.10.1` → `prisma@7.10.1`（**High**）：`Effect` `Schema.TemplateLiteral` ReDoS；`npm audit` 自動報告建議 `prisma@6.12.0`（屬降版 Major 變動且與目前 Prisma 7.10.1 Schema 設定不相容，需評估 Prisma 7.x 修補版本或上游更新，禁止直接 `npm audit fix --force`）。
  - `zod@3.25.76`（**High**，直接依賴）：驗證超大受限集合時可能耗盡記憶體（`<4.6.6`）；升級目標為 Zod 4.x（Major breaking change，影響現有後端數十支 Zod schema 與驗證仲介層，應列專項測試排程）。
- **全部含 Dev Dependencies（`npm audit`）**：`Critical: 3`、`High: 5`、`Moderate: 3`、`Low: 0`（**共 11 項**）：除上述 5 項外，其餘 6 項為開發與測試工具鏈（`vitest@2.1.x`、`tinypool`、`@vitest/mocker`、`vite`、`vite-node`、`esbuild`；修補需跨 Major 升級至 `vitest@5.1.2`）。

---

## 5. 本輪最終回歸測試結果（於最後一次程式修改後執行）

- **Frontend Typecheck (`npm --prefix frontend run typecheck`)**：`tsc --noEmit` exit 0（**PASS**）
- **Frontend Vitest (`npm --prefix frontend run test -- --run`)**：`49` 個測試檔 / **472 項測試全數通過**，0 失敗、0 略過（**PASS**）
- **Frontend Production Build (`npm --prefix frontend run build`)**：`tsc && vite build` 於 `9.32s` 完成（**PASS**）
- **Backend Build (`npm --prefix backend run build`)**：`tsc` exit 0（**PASS**）
- **Backend Offline Tests (`npm --prefix backend run test:offline`)**：`74` 個測試檔 / **700 項測試全數通過**，0 失敗、0 略過（**PASS**）
- **Secret Scan (`node scripts/security/scan-secrets.mjs`)**：掃描 `8,134` 個追蹤檔案，**0 findings（PASS）**
- **Prisma Validate (`npx --prefix backend prisma validate`)**：`backend/prisma/schema.prisma` valid（**PASS**）
- **Git 狀態與安全性**：位於 `develop` 分支，無新增任何機密、無破壞 `main` (`857ebc8`)；本輪修改檔案尚未 `commit`／`push`，等候使用者確認。

---

## 6. 提交建議與未動清單

- **本輪新修改檔案（待確認後可安全納入 `develop` 提交）**：
  - [IsolatedHtmlPreviewPane.tsx](file:///C:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/common/IsolatedHtmlPreviewPane.tsx)
  - [PracticalSandboxPage.tsx](file:///C:/Users/user/Documents/CODE-TO-KNOW/frontend/src/pages/student/practical/PracticalSandboxPage.tsx)
  - [ctk-motion-and-stats.test.tsx](file:///C:/Users/user/Documents/CODE-TO-KNOW/frontend/tests/ctk-motion-and-stats.test.tsx)
  - [CTK_QUALITY_AUDIT_REPORT_2026-12-14.md](file:///C:/Users/user/Documents/CODE-TO-KNOW/docs/reports/CTK_QUALITY_AUDIT_REPORT_2026-12-14.md)
- **不可提交／應排除檔案**：
  - [AdminDashboardPage.tsx](file:///C:/Users/user/Documents/CODE-TO-KNOW/frontend/src/pages/public/AdminDashboardPage.tsx)（既有空白差異，必須持續保留不得覆蓋或誤送）
  - `.adal/`、`.agents/`、`.claude/`、`.codex/`、`.gemini/` 等外部工具與 Skills 同步異動、`.env` 與本機機密檔。
- **結論**：無發現任何功能回歸問題。待使用者確認本輪 `postMessage` 修補報告及進行一次實機 Chrome 目視抽檢後，**適合提交至 `develop` 並同步 Staging**（`main` / Production 持續維持隔離）。
