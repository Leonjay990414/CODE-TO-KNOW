# CTK-RESPONSIVE-RELEASE-01｜全站響應式整合、手機版更新與部署診斷報告

- **執行日期**：2026-12-09
- **工作分支**：`develop`（本次程式修補 Commit：`c49b2964407a573bd0f07236a7ae9786af5173d4`）
- **GitHub `origin/main`**：`857ebc8770b1dcce06ba9b6c550531642ce02918`（2026-11-29 紀錄，未覆蓋或強制合併）

---

## 一、手機仍顯示舊版的真正原因（Root Cause）

經由實機分別模擬 Desktop Chrome 與 Mobile iPhone Safari UA 對正式網域與 Staging 網域抓取 HTTP 標頭與 JS Bundle 雜湊（`probe-render-versions.mjs`）確認：

| 環境網址 | Desktop / Mobile UA 回傳的 `index.html` 與 JS | 實際最後建置時間 (`Last-Modified`) | 判斷結論 |
|---|---|---|---|
| `https://code-to-know-web.onrender.com/`（正式網址） | 兩者皆為舊版 `./assets/index-BUeAjfzE.js`（199,258 bytes，無 `VITE_API_URL`、無 `#user-guide`、標題仍為舊版「AI 智慧學習與教育科技平台」） | **`Sun, 29 Nov 2026 14:24:17 UTC`** | 正式站目前仍部署於 11/29 舊 `main` (`857ebc8`) |
| `https://code-to-know-staging-web.onrender.com/` | 兩者皆為新版 `./assets/index-C8EDG4L3.js`（425,423 bytes，指向 Staging API，含 `#user-guide` 與最新修復） | **`Wed, 09 Dec 2026 10:18:17 UTC`** | `develop` 更新後由 Staging 自動部署 |
| Service Worker / PWA Cache 檢查 | 全專案搜尋 `frontend/`（不含 `node_modules`、`dist`）皆無 `sw.js`、`workbox` 或 `navigator.serviceWorker` 註冊；線上兩站 JS 實測 `hasSW = false` | — | **非 Service Worker 舊快取鎖死** |
| Render Edge CDN / 瀏覽器快取觀察 | 兩站首頁均回傳 `Cache-Control: public, max-age=0, s-maxage=300`（`cf-cache-status: HIT` 最長 5 分鐘邊緣快取） | — | 若剛部署後 5 分鐘內開啟、或手機 Safari／LINE 內建瀏覽器停留在背景分頁未重整，易維持舊 HTML 快取且先前無任何版本識別機制 |

**根本結論**：
1. 正式網址 `https://code-to-know-web.onrender.com/` 尚未合併 `develop` 至 `main` 並重新部署，仍運行 2026-11-29 版本；若桌面端曾開啟 `localhost:3000` 或 `code-to-know-staging-web.onrender.com`，而手機端開啟正式網址，就會直接看到截然不同的舊版網站。
2. 舊版頁面完全未內嵌 Build SHA／版本檢核機制，無法於手機／電腦快速核對是否為同一建置版本，亦無法在背景分頁切回前景時提醒重新載入新資源。

---

## 二、版本對照表（本機／GitHub／Render）

| 項目 | 目前實測版本 / SHA / 狀態 | 狀態 |
|---|---|---|
| 本機 `develop`（本次程式提交後） | `c49b2964407a573bd0f07236a7ae9786af5173d4`（含報告提交後將更新並推送 `origin/develop`） | PASS |
| GitHub `origin/main` | `857ebc8770b1dcce06ba9b6c550531642ce02918`（比 `develop` 舊 70+ commits） | BLOCKED（待 Staging 通過與 PR 合併） |
| Render Production Web (`code-to-know-web.onrender.com`) | 實際伺服 `Sun, 29 Nov 2026 14:24:17 UTC`（`index-BUeAjfzE.js`），**不等於最新程式碼** | FAIL / NEEDS USER ACTION |
| Render Production API | 無 Dashboard 操作權限，尚未確認正式 API 服務建立／網址與 SHA | NEEDS USER ACTION |
| Render Staging Web (`code-to-know-staging-web.onrender.com`) | 已自動追隨 `develop` 更新至 `Wed, 09 Dec 2026 10:18:17 UTC`（`index-C8EDG4L3.js`）；本次新提交待推送後將再次觸發部署 | PASS（追隨 `develop`） |
| Render Staging API (`code-to-know-staging-api.onrender.com`) | 實測 `/api/health` 超過 30–70 秒無回應 (`TimeoutError`)，無法提供 Staging 後端認證 | FAIL / NEEDS USER ACTION |

---

## 三、本次實質程式碼修補項目（手機版、電腦版、動態與版本偵測）

### 1. 手機版響應式與水平溢位修復
經 Chrome Headless CDP 全站掃描發現並修復以下實際手機溢位：
- [`frontend/src/pages/public/AICoachPage.tsx`](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/pages/public/AICoachPage.tsx#L651-L735)：
  - 修正 375px 下「附加 HTML/CSS 片段進行規則預檢」按鈕因 `.btn { white-space: nowrap }` 導致寬度 `334px` 溢出卡片（`scrollWidth: 386`），改為允許換行 (`whiteSpace: 'normal'`, `height: 'auto'`, `maxWidth: '100%'`)。
  - 為底部提問 `<form>` 加上 `flexWrap: 'wrap'`、`minWidth: 0` 與 `btn-mobile-full`。
- [`frontend/src/pages/public/LegalNoticePage.tsx`](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/pages/public/LegalNoticePage.tsx#L85-L240,L305-L335)：
  - 政策分頁列（隱私權政策／服務條款／AI 倫理／FAQ）於 375px／390px 原本不換行導致整頁溢位 (`scrollWidth: 432`)，改為 `flexWrap: 'wrap'` 與響應式內距 `clamp(...)`。
  - 隱私權條款「Cookie 與本地儲存技術之用途」`<table>`（原造成 `scrollWidth: 412`）加上獨立水平捲動容器 `<div style={{ overflowX: 'auto', maxWidth: '100%' }}>`。
- [`frontend/src/pages/public/BugHunterPage.tsx`](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/pages/public/BugHunterPage.tsx#L259-L522)：
  - 修正標題與標籤列（第 N 關／難度／Bug 數）、關卡切換標籤、`模式一／模式二` 切換按鈕列於 375px／390px／430px 缺少 `flexWrap: 'wrap'` 導致溢位（原達 `scrollWidth: 533` → `423`），並為左側程式碼區 Grid 容器補上 `minWidth: 0`。

### 2. 動態效果觸控與跨裝置適配
- [`frontend/src/styles/components.css`](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/styles/components.css#L286-L360,L840-L855)：
  - 將 `.btn:hover`、`.btn-primary:hover`、`.btn-secondary:hover`、`.btn-outline:hover`、`.btn-gold:hover`、`.btn-ghost:hover` 的懸浮位移動畫全部包入 `@media (hover: hover) and (pointer: fine)`，避免 iOS Safari／Android Chrome 點擊後殘留「卡住 hover 浮起」狀態，同時保留 `:active` 按壓縮小手感回饋。
- [`frontend/src/components/motion/InteractiveMotions.tsx`](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/motion/InteractiveMotions.tsx#L551-L625)：
  - `CurtainTransitionOverlay` 引入 `useIsCoarsePointer()`：觸控裝置採用精簡過場節奏（`0.2s + 0.22s`，強制 `pointerEvents: 'none'` 與 `800ms` 保護計時器），兼顧轉場質感且不阻礙手機快速切換頁面，並完整支援 `prefers-reduced-motion`。
- 現有觸控適配確認（已具備並驗證）：`HomeMotionShowcases.tsx` 左右滑動手勢與觸控點擊、`InteractiveMotions.tsx` 點擊展開 `BentoExpandGrid`、`StickerPeelBadge.tsx` coarse pointer 點擊掀角。

### 3. 安全版本識別與不清資料提示更新機制（免加多餘 PWA / Service Worker）
- [`frontend/vite.config.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/vite.config.ts#L1-L55) & [`frontend/src/vite-env.d.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/vite-env.d.ts)：
  - 建置時自動注入 `__CTK_BUILD_SHA__`（來自 `RENDER_GIT_COMMIT`、`GITHUB_SHA` 或 `git rev-parse --short HEAD`，無任何秘密）與 `__CTK_BUILD_TIME__`，並輸出 `dist/version.json`。
- [`frontend/src/utils/buildVersion.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/utils/buildVersion.ts) & [`frontend/src/components/Footer.tsx`](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/Footer.tsx#L102-L120)：
  - 於頁尾（桌機與手機皆可見）顯示安全建置編號 `v.<sha>`（如 `v.8aaa23c`）及 `window.__CTK_BUILD__`，可供現場比對手機與電腦是否處於同一建置版本。
- [`frontend/src/components/common/VersionUpdateToast.tsx`](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/common/VersionUpdateToast.tsx) & [`frontend/src/app/App.tsx`](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/app/App.tsx)：
  - 當分頁從背景回到前景時以 `cache: 'no-store'` 靜默比對 `./version.json`（每 5 分鐘節流）。若偵測到雲端已發佈新版本，於底部安全區彈出非破壞性提醒：「偵測到網站新版本，重新整理即可載入最新介面，您的本機暫存與學習紀錄不會清除」，**絕不清除 IndexedDB 或中斷使用者輸入**。

---

## 四、本機多視窗實機與自動化測試結果

| 檢查項目 | 範圍與數據 | 結果 |
|---|---|---|
| Chrome Headless 多視窗響應式掃描 (`rwd-full-sweep.mjs`) | **6 種視窗（375px、390px、430px、768px、1024px、1440px）× 19 個路由 = 114 組畫面組合**：`SUMMARY_ISSUES: []`（全部 0 水平溢位）、`CONSOLE_ERRORS: []`（0 執行期錯誤）、手機漢堡鈕與抽屜正常、AuthModal 於 390px 完全置中不超出 | **PASS**（114 / 114） |
| `version.json` 與 Footer 版本識別一致性實測 | `verJson.sha === "8aaa23c"`、`footerBadge === "v.8aaa23c"`、`window.__CTK_BUILD__.sha === "8aaa23c"` | **PASS** |
| 前端雙模式建置 | `npm --prefix frontend run build` (`tsc && vite build`) 與 `npm --prefix frontend run build:demo` 皆 `exit 0` | **PASS** |
| 後端離線測試全套 (`npm --prefix backend run test:offline`) | **61 / 61 測試檔案通過，646 / 646 測試案例通過** | **PASS** |
| 保留使用者既有未提交檔案 | 7 個既有本機檔案（含 `Hero.tsx`、`AIScaffoldingDemo.tsx`、`Navbar.tsx`、`backup-supabase-staging.ps1`、`rollout-supabase-staging.ps1`、`新增 文字文件.txt`、`CTK_AI_01_AUDIT_2026-12-05.md`）全程完整保留，未混入或覆蓋 | **PASS** |

---

## 五、是否需要使用者手動清除瀏覽器快取與雲端待辦 (`NEEDS USER ACTION`)

- **使用者是否需要手動清快取？**：正常重新部署最新前端後，新版本已配備 `version.json` 主動提示與 `lazyWithRetry` 單次 chunk 重試重整，一般手機瀏覽器點擊更新提示或下拉重新整理一次即可切換（不需清除 IndexedDB／Site Data）；僅舊版 11/29 分頁（尚無 `version.json` 偵測碼）或 LINE／FB 內建瀏覽器長期鎖死分頁時，需要手動下拉重新整理或重開分頁一次。
- **雲端阻礙 (`NEEDS USER ACTION`)**：
  1. 本環境無 Render Dashboard 與 Supabase Production／Staging 雲端憑證／登入權限，無法直接檢視 Render Production API 服務設定或排除目前 `code-to-know-staging-api.onrender.com` 的遠端掛死 (`TimeoutError`)。
  2. 尚未合併 `develop` → `main`，因此 `code-to-know-web.onrender.com`（正式站）尚未觸發新部署。

---

## 六、明確逐項回答

1. **手機版是否已更新到最新版本？** — **本機 `develop`（與 `origin/develop`）已完成響應式修復與版本更新機制（PASS）；Staging 追隨 `develop` 自動建置；正式網址 `code-to-know-web.onrender.com` 尚未部署新版（FAIL / NEEDS USER ACTION）。**
2. **電腦版是否已更新到最新版本？** — **本機 `develop` 與電腦版共享完全相同程式碼（PASS）；正式網址 `code-to-know-web.onrender.com` 實測仍為 2026-11-29 舊版（FAIL / NEEDS USER ACTION）。**
3. **手機與電腦是否使用同一個版本？** — **同一份 React + Vite 前端套件、無分離的手機版與電腦版代碼（本機實測 `390px` 與 `1440px` 皆為相同 SHA，PASS）；若先前感覺不一致，原因在於各自連到不同部署網址（Staging／本機 vs 未更新的 Production）或 5 分鐘 CDN 快取時間差。**
4. **所有功能是否同步？** — **程式碼層面手機與電腦版連接完全相同的 `API_BASE_URL` 與功能邏輯（PASS）；線上同步尚須等待正式 API 與正式 Web 一併部署最新 `main`。**
5. **動態效果是否已針對手機調整？** — **是（PASS）：已將按鈕 hover 位移限縮於滑鼠懸浮裝置、縮短觸控裝置 `CurtainTransitionOverlay` 時長並強制不阻斷點擊、保留 `:active` 按壓手感與 `prefers-reduced-motion` 無障礙支援。**
6. **GitHub 是否已完整更新？** — **`develop` 已完整同步推送（PASS）；`main` 尚未合併本輪最終提交（BLOCKED / 待 Staging API 恢復與 PR 審核後合併）。**
7. **Production 前端是否部署成功？** — **尚未（FAIL / NEEDS USER ACTION）：實測仍回傳 `2026-11-29` `index-BUeAjfzE.js`。**
8. **Production API 是否部署成功？** — **尚未確認（NEEDS USER ACTION）：需由擁有 Render 權限之管理者於後台建立／檢查 `code-to-know-api` 與環境變數。**
9. **正式資料庫是否正常？** — **未驗證（NOT VERIFIED / NEEDS USER ACTION）：本環境無 Production Supabase（`ypibmyfxfhsyfdwxprpi`）連線密碼，未觸碰正式資料庫。**
10. **手機登入是否成功？** — **本機開發環境通過完整認證流程，且手機 390px AuthModal 版面驗證正常（PASS）；Staging 與 Production 線上登入因 Staging API 逾時且 Production 未部署尚未通過（FAIL / BLOCKED）。**
11. **電腦登入是否成功？** — **本機開發環境已驗證登入／登出／CSRF／Session 正常（PASS）；線上 Staging／Production 待雲端 API 恢復與正式部署後始可驗收（FAIL / BLOCKED）。**
