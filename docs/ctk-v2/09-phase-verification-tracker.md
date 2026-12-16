# CODE TO KNOW 2.0 — 視覺與互動修正待辦／驗收追蹤總表

> 最後查核日期：2026-12-16（本機 `develop` 分支，未推送、未部署、未更動 `main` 與雲端資料庫）

## A. 第一階段 4 項實機視覺修復項目

| 編號 | 項目 | 實作位置 | 狀態 |
| --- | --- | --- | --- |
| 1 | 手機版 Cookie Banner（`320×640` / `390×844` / `430×932`）避讓底部導覽列、漢堡抽屜與 `+` FAB，且支援 safe-area | `motion.css`, `components.css`, `Navbar.tsx`, `EdTechMotionKit.tsx` | **PASS**（Round 5 `320×640`–`1920×1080` 全數 `cookieMounted: true`、`cookieOverlapsBottomNav: false`、`fabOverlapsCookie: false`；抽屜 `z-index: 1010 > 985`） |
| 2 | 首頁 Hero `<h1>` 初始首屏立即可見（不延遲隱藏），左下角 `+` FAB 閃避底部導覽列 | `HomeExtraVisionMotions.tsx`, `SpatialMotionKit.tsx`, `motion.css` | **PASS**（8 尺寸皆 `h1Visible: true`、`fabOverlapsBottomNav: false`、`overflowPx: 0`） |
| 3 | 首頁 `#home-highlights` 三張卡片改用共用 `<GlassCard as="button" interactive spotlight>` 啟用 `--gx`/`--gy` 聚光反射 | `GlassSurface.tsx`, `HomePage.tsx` | **PASS**（桌機實測 `<BUTTON>`、`is-spotlight-active`、`--gx: 32%`、`--gy: 43%`、`--tilt-x: -0.65deg`、`--tilt-y: 0.23deg`） |
| 4 | `#admin-dashboard` `ProtectedRoute` 權限門禁依實際頁面標題動態顯示，不再誤植固定字串 | `ProtectedRoute.tsx` | **PASS**（實機文字：「CODE TO KNOW 獨立中央管理後台 (Admin Console)」僅限具備平台管理員身分之帳號登入存取） |

## B. 擴展整合項目清單（Phase 1–6）

| 編號 | 項目 | 實作與驗證狀況 | 目前狀態 |
| --- | --- | --- | --- |
| 1 | 教材中心 HTML 標準答案預覽上下左右捲動 | `htmlPreviewUtils.ts` + `resource.controller.ts` + `IsolatedHtmlPreviewPane.tsx` + `PracticalAnswerPreviewPanel.tsx`；已補齊 `390×844` 手機實測（`scrolledLeft: 240` / `scrolledTop: 140`、`pageOverflowPx: 0`） | **PASS** |
| 2 | 程式沙盒 HTML 預覽上下左右捲動 | `practicalSandboxEngine.ts` + `CodeEditorPage.tsx` + `PracticalSandboxPage.tsx`；已測 `1440×900` 與 `390×844` 雙向捲動 | **PASS** |
| 3 | 使用指南左側與右側之間大型空白修正 | `UserGuidePage.tsx` (`240px minmax(0, 1fr)`、移除 `.container-prose` 置中限制，間距實測 `32px`) | **PASS** |
| 4 | 全站快速回頂端功能 | `BackToTopControl.tsx` + `App.tsx` + `components.css`；桌機圓弧膠囊進度環＋手機 `44×44px` | **PASS** |
| 5 | 服務條款、隱私權政策、資料安全中心的文字及表格斷行 | `LegalNoticePage.tsx` + `components.css`；`#cookies`、`#terms`、`#security` 於 `390×844` 皆 `overflowPx: 0` | **PASS** |
| 6 | 全站 Liquid Glass 3D 液態透明質感升級 | `tokens.css` / `components.css` / `GlassSurface.tsx`；桌機滑鼠聚光與微傾斜實測驗證 | **PASS** |
| 7 | Gemini Veo 3 首頁影片素材可用性及整合 | 無 Veo 3 API 憑證；已產出 `docs/ctk-v2/08-veo3-hero-media-spec.md` 與 `.ctk-hero-liquid-caustics` 本機替代 | **BLOCKED**（無 Veo 3 憑證） |
| 8 | 登入後會員／教師／Admin 2.0 控制台內部畫面 | 本機隔離設定檔維持未登入，僅驗證公開門禁擋關 | **NOT VERIFIED**（未提供測試帳號登入） |

## C. 最新自動化品質檢查（最終修改後執行）

- Frontend `tsc --noEmit`：**PASS**
- Frontend Vitest：**PASS**（`52 passed (52)` files / `505 passed (505)` tests）
- Frontend `tsc && vite build`：**PASS**（1,771 modules，`7.16s`）
- Secret Scan (`scripts/security/scan-secrets.mjs`)：**PASS**（`8181 tracked file(s), 0 secret findings`）
- Backend `test:offline`（於 `10f00f6`，後端檔案未再變動）：**PASS**（`79 passed` / `762 passed`）
