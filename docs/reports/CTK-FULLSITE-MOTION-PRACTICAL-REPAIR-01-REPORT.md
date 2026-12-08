# CTK-FULLSITE-MOTION-PRACTICAL-REPAIR-01 驗收與品質報告

**日期**：2026-12-08  
**工作分支**：`develop`（基於前次已推送基線 `42518663f05d360c0ff17452cda45a7da7ee073e`）  
**安全邊界**：未執行 `git reset --hard`、`git clean`、強制推送，未碰觸 `main` 分支或 Production 環境，且完整保留既有 6 項工作區未提交變更（`Hero.tsx`、`AIScaffoldingDemo.tsx`、`backup-supabase-staging.ps1`、`rollout-supabase-staging.ps1`、`新增 文字文件.txt`、`CTK_AI_01_AUDIT_2026-12-05.md`）。

---

## 一、P0 術科標準答案預覽、子頁面與檔案連線故障修補（17300-104301 ～ 104305）

| 項目 | 根因診斷 | 實作修補 | 驗證狀態 |
| :--- | :--- | :--- | :--- |
| 1. 後端未啟動／展示模式報錯「無法連線預覽服務」 | [PracticalAnswerPreviewPanel.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/resources/PracticalAnswerPreviewPanel.tsx) 僅請求 `/api/resources/preview/:edition/:taskNumber/:entryFile`，未串接同源靜態鏡像 `./practical/10430{1..5}/answer/...`。 | 新增 `staticMirrorUrl` 自動降級備援，偵測 HTTP 失敗、網路異常或 Vite SPA fallback (`<div id="root">`) 時自動切換為同源靜態標準答案鏡像預覽並顯示狀態標籤；同時為 [PracticalCodeExplorerPanel.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/resources/PracticalCodeExplorerPanel.tsx) 補齊靜態程式碼與預覽雙重備援。 | **PASS** |
| 2. 預覽多頁密集載入觸發 HTTP 429 流量限制 | [rate-limiter.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/middleware/rate-limiter.ts) 原全域設定 `max: 120 req/min` 計入每張 GIF/JPG/CSS/JS/MP3 子請求，連續切換題組易觸發「伺服器流量限制，請稍後再試」。 | 在保留認證／AI／寫入端點嚴格限流前提下，於 `generalRateLimiter.skip` 排除公開唯讀 `GET/HEAD /api/resources/preview/*`、`GET/HEAD /api/resources/assets/*` 與 `/api/health`。實機重測題組五不再誤跌入備援模式。 | **PASS** |
| 3. 子頁面無法於內嵌預覽直接切換／`_top` 沙盒攔截 | 原清單僅提供 `target="_blank"`，且 `104301`（`guitar_history.html` 等）與 `104303`（`park/*.html`）內含 `<a href="..." target="_top">` 會在無 `allow-top-navigation` 的沙盒中受安全策略攔截。 | 於 [PracticalAnswerPreviewPanel.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/resources/PracticalAnswerPreviewPanel.tsx) 新增 `selectedSubPage` 直接切換按鈕與獨立開頁雙連結，並在 [IsolatedHtmlPreviewPane.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/common/IsolatedHtmlPreviewPane.tsx) 同步更新當前預覽子頁的「開啟完整頁面」目標網址。 | **PASS** |
| 4. 題組三音檔下載屬性與沙盒安全平衡 | 題組三含 `<a href="./others/park.mp3" download>`，原沙盒旗標未含 `allow-downloads`。 | 依最小權限原則：僅於公式術科標準答案預覽 ([resource.controller.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/modules/resources/resource.controller.ts) `streamPreview` 與 [htmlPreviewUtils.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/utils/htmlPreviewUtils.ts)) 補入 `allow-downloads`，維持無 `allow-same-origin`、無 `allow-top-navigation` 之 `null`-origin CSP 隔離；一般使用者上傳 HTML 沙盒端點維持更嚴格政策。 | **PASS** |

### 五大題組實體與實機驗證結果（1440×900 Chrome CDP + 後端測試）

- **檔案完整度**：五大題組 `frontend/public/practical/104301..104305/answer/` 及後端 `backend/data/practical-ref/{original,teaching}/set1..5/` 全數可讀取（註：CSS/JS 僅題組五 `jquery-2.1.4.min.js` 等實際存在，無 `set5/css/style.css`）。
- **實機 Chrome CDP 預覽切換**：
  - `T1` (`104301`): `index.html` → 點擊切換 `guitar_history.html`、`HasErrorAlert=false`、CSP=`allow-scripts allow-forms allow-modals allow-popups allow-downloads` (**PASS**)
  - `T2` (`104302`): `index.html` → 點擊切換 `results/baseball.html`、`HasErrorAlert=false` (**PASS**)
  - `T3` (`104303`): `index.html` → 點擊切換 `park/yangmingshan.html`、`HasErrorAlert=false` (**PASS**)，並於 `Fetch.failRequest` 模擬後端斷線時自動顯示 `同源靜態標準答案鏡像模式` (`./practical/104303/answer/index.html`) (**PASS**)
  - `T4` (`104304`): `index.html` → 點擊切換 `results/leather1.html`、`HasErrorAlert=false` (**PASS**)
  - `T5` (`104305`): `index.html` → 點擊切換 `album5/album5.html`，於放寬靜態資產限流後直接透過後端 API `http://localhost:4001/api/resources/preview/answer/5/album5/album5.html` 呈現 (`fallbackVisible=false`) (**PASS**)

---

## 二、全站頁尾、文案一致性與重複入口稽核

- **頁尾結構 (`Footer.tsx`)**：維持 4 欄均衡配置；移除對一般訪客暴露直接連往 `#teacher` 後台的視覺混淆，改依登入角色動態切換（「教師班級教學後台」僅對 `TEACHER`/`ADMIN` 顯示，一般使用者導向 `#dual-audience` 師生雙端與教師申請說明）；第 3 欄清楚區隔 `#resources/practical`（唯讀標準答案預覽）與 `#practical`（步驟教學與實作沙盒）；底部版權與政策列加上 `flexWrap: 'wrap'` 確保 390px 手機無溢位。
- **全站文字與信箱掃描**：搜尋 `frontend/src/**/*.{ts,tsx}` 確認零殘留 `contact@codetoknow`，聯絡與官方通知信箱統一為 `codetoknow.notification@gmail.com`；核心品牌文案統一包含「碼上學｜CODE TO KNOW」、「學習開新頁，程式玩出新境界」、「自主學習 × 知識創造的未來」與「碼上學，學無止境。｜Learn Beyond Limits.」。

---

## 三、25 項全站動態效果盤點與實作／驗證狀態

> 註：第 `01–16` 項基線已於基線 commit `4251866` 完成並在先前回合通過驗證；本輪新增補齊 **第 17–25 項（共 9 項）** 並重新驗證全站。

| 編號 | 動態效果名稱 | 整合頁面與元件 | 實測狀態 | 備註／依據 |
| :--- | :--- | :--- | :--- | :--- |
| #01–#14 | 首頁與核心元件既有機制（Staggered Cards, Focus Carousel, Border Spotlight, Liquid Glass Flip, Audio Waveform, Masonry+Lightbox, Sticker Peel, Bento Morph, Multi-Select Dock, Sliding Nav Capsule, Modal Overshoot, Hamburger Drawer） | 首頁、Navbar、教材中心、教師後台、Modal | **PASS** | 沿用自基線 `4251866` 實作並通過本輪回歸建置 |
| #15–#16 | 定價切換開關／長按快捷選單 | 評估項目 | **NOT_APPLICABLE** | 本教育平台非電商 SaaS 收費牆（免付費開源教學規格），保留純淨學習介面 |
| #17 | Bento Grid Expand（3×2 滑動展開 `2.4fr / 1.8fr`） | `InteractiveMotions.tsx` / `HomePage.tsx` | **PASS** | 實機滑鼠懸停 `widthBefore: 382.67px -> widthAfter: 626.17px`, `colTemplate: 1fr 2.4fr 1fr` |
| #18 | Gentle Fade Up（18px、`0.14s` stagger、`0.9s power2.out`） | `InteractiveMotions.tsx` / `HomePage.tsx` | **PASS** | GSAP ScrollTrigger `once: true` 且支援 `prefers-reduced-motion` |
| #19 | Collapsible Sidebar（`256px <-> 76px`、`0.45s cubic-bezier(.6,0,.2,1)`） | `AdminLayout.tsx` / `motion.css` | **NOT VERIFIED** | 已實作收合切換按鈕與純圖示提示文字並通過 `tsc && vite build`；因無匿名管理員憑證未能於訪客 CDP 中登入 `#admin` 實操按鈕 |
| #20 | Step Progress（圓形步驟／打勾／線性填滿） | `InteractiveMotions.tsx` / `TeacherApplyModal.tsx` | **PASS** | 實機註冊測試帳號後開啟教師申請表單，依序填寫欄位即時切換 `is-completed` 與 `is-active` |
| #21 | List Row Fill（左至右背景掃描填滿＋箭頭位移） | `InteractiveMotions.tsx` / `ResourceCenterHubPage.tsx` | **PASS** | 實機偵測 5 列題組索引列正確渲染並可鍵盤／點擊切換 |
| #22 | Accordion FAQ（`grid-template-rows: 0fr -> 1fr` + `135deg` 旋轉） | `InteractiveMotions.tsx` / `LegalNoticePage.tsx` | **PASS** | 實機點擊第 2 題後 `aria-expanded` 由 `true/false` 切換為 `false/true`（同組單一展開） |
| #23 | Empty State（盒蓋彈跳開合＋浮動 `?` 動畫＋真實重設 CTA） | `EmptyState.tsx` / `motion.css` | **PASS** | 於 `#certifications` 搜尋無結果觸發空狀態圖示與「重設條件」CTA，點擊後正確清除恢復列表 |
| #24 | Split Doors Reveal（`ScrollTrigger scrub` 雙門揭曉願景） | `InteractiveMotions.tsx` / `HomePage.tsx` | **PASS** | 僅置於首頁願景區塊（不影響閱讀與考試頁）；`prefers-reduced-motion` 下自動隱藏門板顯示純淨內容 |
| #25 | Curtain Page Transition（3 條垂直布簾非阻塞轉場） | `InteractiveMotions.tsx` / `App.tsx` | **PASS** | 1500ms fail-safe 保底機制確保不鎖死點擊；切頁後 `data-active="false"`；減少動態模式完全移除 |

---

## 四、自動化建置、單元測試、RWD 與瀏覽器健康總表

| 驗證項目 | 指令／範圍 | 結果 | 關鍵數據 |
| :--- | :--- | :--- | :--- |
| 後端 TypeScript 編譯 | `npm --prefix backend run build` | **PASS** | Exit Code `0` |
| 前端 TypeScript & Vite 建置 | `npm --prefix frontend run build` | **PASS** | Exit Code `0`，`✓ built` |
| Prisma Schema 驗證 | `backend/node_modules/.bin/prisma.cmd validate` | **PASS** | Schema 合法有效 |
| 後端離線整合測試全套 | `npm --prefix backend run test:offline` | **PASS** | **59 test files passed / 636 tests passed**（含新增 `ctk-practical-preview-csp.test.ts` 與更新後 `ctk-practical-answer-integration.test.ts`） |
| Chrome CDP RWD 檢查 | `1440×900` / `768×1024` / `390×844` | **PASS** | 首頁、教材資源中心、五大題組預覽頁 `horizontal overflow = false` (`scrollWidth <= innerWidth`) |
| Chrome Console & API 5xx | 全程 CDP 監聽 | **PASS** | `consoleErrorCount = 0`、`network5xxCount = 0` |
