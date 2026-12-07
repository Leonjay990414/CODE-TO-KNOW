# CTK_WEB_QUALITY_AUDIT_REPORT — 全站文字、字體、視覺、內容與 Skills 品質總稽核及修補報告

> 任務代號：`CTK-WEB-QUALITY-AUDIT-01`
> 專案路徑：`C:/Users/user/Documents/CODE-TO-KNOW`
> 開發分支：`develop`（基底提交 `f316678`；未修改 `main`、未執行 Production 部署或正式環境資料遷移）
> 稽核日期：2026-12-07
> 關聯清冊：[CTK_SKILLS_AUDIT_INVENTORY.md](file:///C:/Users/user/Documents/CODE-TO-KNOW/docs/reports/CTK_SKILLS_AUDIT_INVENTORY.md)

---

## 一、執行結果總覽與四級分類統計

| 狀態分類 | 項目數 | 涵蓋範圍說明 |
| --- | ---: | --- |
| **PASS** | **13** | 聯絡信箱與通知信箱雙軌隔離（100% 吻合）、UserGuide 主標題兩行強制排版與「有效學習」不拆字（Desktop/Tablet/Mobile 四寬度實測）、Noto Sans TC `400;500;600;700;800` + Inter 字體載入、AI 套語清除與真實功能對齊、字面 Markdown 反引號清除、按鈕/教學流程與題數勘誤修補、Canvas `aria-label` 與表單 `:focus-visible` 無障礙補齊、173 項已安裝 Skills 全數掃描盤點、Hallmark `sloplint.mjs` 掃描與處置評估、後端 `tsc` 建置、前端 `tsc && vite build`（1,718 modules）、後端 55 檔 621 項離線單元測試全數通過、`prefers-reduced-motion` (`1e-06s`) 與全站 20 路由 × 3 解析度（60/60）+ 36 視窗學習端到端巡檢零溢出/零主控台錯誤/零未載入請求 |
| **FAIL** | **0** | 本次所有程式、文字、字體、排版、無障礙與功能連結缺口均已於提交前修復並通過 Round 2 實測；未發現未修復之阻斷性程式碼錯誤 |
| **NEEDS USER ACTION** | **2** | 1. Google Apps Script（`gas/Code.gs` + `gas/Security.gs`）由使用者帳號 `codetoknow.notification@gmail.com` 上傳佈署、取得 `/exec` URL 與驗證 Staging 寄信流程。<br>2. Render Staging / Production 雲端環境部署、PostgreSQL 資料庫遷移與正式網域切換（須由具備雲端權限與帳密之維護者核准執行）。 |
| **BLOCKED** | **1** | 本對話無外部雲端平台（Render、Supabase Production、Google Cloud / Gmail Apps Script Console）寫入憑證與授權，且專案原則禁止修改 `main` 或執行未授權正式遷移與部署，故無法由本機代理驗證雲端真實發信與線上 Production 頁面。 |

---

## 二、網站公開聯絡信箱與系統寄信帳號總清查

對 `frontend/index.html`、`frontend/src`、`backend/src`、`gas` 與 `docs/legal` 執行全域精準搜尋（`contact@codetoknow.edu`、`codetoknow.notification@gmail.com`、`codetoknow.com`、`info@codetoknow`、`support@codetoknow`）：

### 實測吻合清單
- **公開聯絡信箱（統一為 `contact@codetoknow.edu`）：**
  - `frontend/src/components/Footer.tsx:85` — `聯絡信箱：<a href="mailto:contact@codetoknow.edu" ...>contact@codetoknow.edu</a>`
  - `frontend/src/pages/public/LegalNoticePage.tsx:340` — 隱私權政策聯絡窗口 `contact@codetoknow.edu`
  - `frontend/src/pages/public/LegalNoticePage.tsx:394` — 服務條款新增網站聯絡信箱 `contact@codetoknow.edu`（本次補齊）
  - `frontend/src/pages/public/LegalNoticePage.tsx:478` — FAQ Q5 明確區分公開聯絡信箱 `contact@codetoknow.edu` 與系統寄信信箱 `codetoknow.notification@gmail.com`（本次補齊）
  - `frontend/src/pages/public/UserGuidePage.tsx:916` — 使用指南第 10 節「對外聯絡與系統寄信區分」
  - `frontend/src/utils/marketingUtils.ts:43` — `contactEmail: 'contact@codetoknow.edu'`
  - `docs/legal/PRIVACY_POLICY.md:119, 137` — 權利行使與官方聯絡窗口 `contact@codetoknow.edu`
- **系統通知專用寄信帳號（統一為 `codetoknow.notification@gmail.com`，僅限後端設定與 GAS 文件）：**
  - `backend/src/config/env.ts:6` — `export const DESIGNATED_OFFICIAL_EMAIL_FROM = 'codetoknow.notification@gmail.com'`
  - `gas/Security.gs:10, 28, 91` 與 `gas/README_GAS_DEPLOYMENT.md:13, 22, 26, 49, 57`
- **表單 Placeholder 範例：** 登入／回饋彈窗保留無混淆之泛用格式範例（如 `name@example.com`），Footer 未誤用 `@gmail.com`（`noGmailInFooter: true`）。

---

## 三、品牌識別、口號、核心主題與過時文案修補

核對全站對外呈現品牌資訊：
- 官方品牌：`碼上學｜CODE TO KNOW`
- 年度主題與理念：`學習開新頁，程式玩出新境界`、`自主學習 × 知識創造的未來`
- 中英文口號：`碼上學，學無止境。` / `Learn Beyond Limits.`（補齊 `Hero.tsx` 原漏失之句點）
- 實質教學核心：對準勞動部 **網頁設計丙級（17300）** 學科題庫（含共用 90011、共同 90006–90009）、五大術科題組（104301–104305）、35 項程式規範查核與學習歷程紀錄。

### 關鍵修補明細
1. **`frontend/index.html` & `frontend/src/hooks/useRouteSeo.ts`**
   - 移除誇大字眼「打造最前瞻的教育科技學習平台」，統一為 `碼上學｜CODE TO KNOW — 學習開新頁，程式玩出新境界` 與 17300 丙級檢定務實介紹；更新首頁與使用指南頁面 `<title>` 與 SEO meta description。
2. **去除 AI 套語與抽象演算法假象（對齊 `humanizer` + `copy-editing`）**
   - `frontend/src/components/Hero.tsx`：移除原演算法括號與雙整數和範例，改為真實 `DEMO // 17300 網頁設計丙級版面引導`（`104301 校園社團介紹網` 容器置中與 `iframe target` 除錯引導），並清除 `scaffoldingSteps` JSX 內的字面 Markdown 反引號。
   - `frontend/src/components/AIScaffoldingDemo.tsx`：改寫為 17300 CSS 置中／`iframe`／圖檔檢核示範，誠實標示 `目前運行模式：OFFLINE_RULES 規則引導引擎（無串接外部商業 LLM API）`，移除過時「正式功能開發中」描述並清除反引號。
   - `frontend/src/components/BrandStory.tsx`：將「激發你內心探尋真理的火花」改為「協助你建立自行除錯與結構拆解的能力」。
   - `frontend/src/components/LearningExperience.tsx`：移除「學習閉環」、「肌肉記憶」、「學習旅程」、「打造有深度」、「龐雜的電腦科學」、「演算法實作」，改為對應平台現有五大題組、PDF 畫筆標註與錯題檢索機制。
   - `frontend/src/components/StudentTeacherDual.tsx`：全面移除「賦能」（如「為自主學習者賦能」、「數據賦能」）及「解放批改重複勞動」、「智慧題庫組卷引擎」等誇飾與未實作功能名稱，改為對應真實教師後台班級任務與練習進度追蹤。
   - `frontend/src/components/MembershipComparison.tsx`：修正訪客與會員比較表中過時標籤（「規劃中」、「使用規則待確認」、「尚未串接後端儲存 API」），準確對照實作狀態：訪客採本機瀏覽器 `localStorage / IndexedDB` 暫存，正式登入會員資料寫入 PostgreSQL 資料庫，AI 教練明確註明採 `OFFLINE_RULES` 規則引擎。
   - `frontend/src/components/Footer.tsx` & `frontend/src/components/FinalCTA.tsx`：對齊 17300 學科／五大題組與 `使用指南（如何開始學習）` 導覽文字。
3. **跨頁字面錯漏、過時提示與統計勘誤**
   - `frontend/src/pages/public/WebDesignCDemoPage.tsx:488`：修正題庫總數誤寫 `611 題`，對齊官方專業學科實測題庫 `605 題`。
   - `frontend/src/pages/public/TeacherDashboardPage.tsx`：修正「指派模擬測驗」按鈕不再彈出過時假通知視窗，直接切換至真實班級任務頁籤 `setActiveTab('assignments')`（另「匯出成績報表」則誠實標示 `P15-TCH-007` 尚在開發中）。
   - `frontend/src/pages/public/ResourceCenterHubPage.tsx` & `frontend/src/pages/public/UserGuidePage.tsx`：清除 JSX 純文字內的反引號（改用純文字或 `<code>` 語意標籤，避免畫面上印出字面 `` ` `` 符號）。

---

## 四、`UserGuide` 主標題排版與手機不斷行實測

針對 `#user-guide` 頁面 Hero 主標題進行結構與樣式修正（`frontend/src/pages/public/UserGuidePage.tsx` & 頁面樣式）：
- 移除第一行與第二行之間的分隔符號 `｜`（`noSeparator: true`）。
- 強制分為兩區塊結構：
  - 第一行：`<span className="guide-hero-lead">使用指南</span>`（`display: block`）
  - 第二行：`<span className="guide-hero-sub">如何開始在 <span className="guide-nowrap">CODE TO KNOW</span> <span className="guide-nowrap">有效學習</span></span>`（其中 `.guide-nowrap { display: inline-block; white-space: nowrap; }`）
- Chrome DevTools CDP 實測 `Range.getClientRects()` 跨四種寬度結果（Round 2）：

| 視窗寬度 | 實測文字（`\n` 為行界） | 無 `｜` 分隔 | 第二行確實低於第一行 | 「有效學習」單行未拆斷 | `scrollWidth - innerWidth` |
| --- | --- | :---: | :---: | :---: | ---: |
| `desktop-1440` | `使用指南\n如何開始在 CODE TO KNOW 有效學習` | true | true | true | `-15` (<=0) |
| `tablet-768` | `使用指南\n如何開始在 CODE TO KNOW 有效學習` | true | true | true | `0` |
| `mobile-390` | `使用指南\n如何開始在 CODE TO KNOW 有效學習` | true | true | true | `0` |
| `mobile-360` | `使用指南\n如何開始在 CODE TO KNOW 有效學習` | true | true | true | `0` |

視覺截圖存證：
- [audit_home_1440.png](file:///C:/Users/user/.gemini/antigravity/brain/90b2423b-3b28-43de-84ef-17da29ebc1c1/audit_home_1440.png)
- [audit_userguide_title_1440.png](file:///C:/Users/user/.gemini/antigravity/brain/90b2423b-3b28-43de-84ef-17da29ebc1c1/audit_userguide_title_1440.png)
- [audit_userguide_title_360.png](file:///C:/Users/user/.gemini/antigravity/brain/90b2423b-3b28-43de-84ef-17da29ebc1c1/audit_userguide_title_360.png)

---

## 五、字體、排版層級與無障礙（Accessibility）修補

1. **字重與 Web Font 補全（`frontend/index.html`）：**
   - 將 Google Fonts `Noto Sans TC` 請求權重由缺漏 `800` 補全為 `wght@400;500;600;700;800`，搭配 `Inter` 形成完整字重階梯，避免瀏覽器合成假粗體（synthetic bold）；實測 `document.fonts` 已載入面數達 **101**。
2. **無障礙與鍵盤操作修補（Hallmark Gate 33 / Gate 39a & Web Design Guidelines）：**
   - `frontend/src/components/resources/PdfViewerPanel.tsx:323-336`：為 PDF 主渲染 `<canvas>` 補齊 ``aria-label={`PDF 講義第 ${pageNum} 頁渲染畫面`}``，並為覆蓋層手繪標註 `<canvas>` 補齊 ``aria-label={`PDF 講義第 ${pageNum} 頁標註圖層`}``。
   - `frontend/src/styles/components.css:539-555, 933-940`：移除無替代方案之 `outline: none`，為 `.search-input-wrap input:focus-visible` 及全站 `input:focus-visible, select:focus-visible, textarea:focus-visible` 新增高對比 `2px solid` 焦點外框（`outline` +既有 `box-shadow` 雙重識別）。
   - `prefers-reduced-motion: reduce` 實測：`window.matchMedia('(prefers-reduced-motion: reduce)').matches === true`，動畫收斂為 `1e-06s`。

---

## 六、已安裝 Skills 完整盤點與 Hallmark (`v2.0.0`) 稽核摘要

- 本機與專案工作區共 5 個 Skills 根目錄已完成自動化磁碟掃描與 `SKILL.md` 可讀性驗證：
  - **總計 173 個 Skills**（`workspace .agents/skills` 76、`user .agents/skills` 11、`builtin` 17、`config` 37、`plugin:dak` 32），**0 缺漏、0 損毀**。
  - **全部 173 項逐筆盤點、領域分類與本次適用性標記見**：[CTK_SKILLS_AUDIT_INVENTORY.md](file:///C:/Users/user/Documents/CODE-TO-KNOW/docs/reports/CTK_SKILLS_AUDIT_INVENTORY.md)。

### Hallmark (`v2.0.0`) 全前端掃描（`sloplint.mjs`）實測分析
- 執行指令：`node c:\Users\user\Documents\CODE-TO-KNOW\.agents\skills\hallmark\scripts\sloplint.mjs frontend/src --scope app --tier floor --json`
- 涵蓋規模：共檢查 **92 檔**、`1,927` 筆 `floor` 階規約輸出（`warns: 0`）。

| Hallmark Gate | 輸出筆數 | 規則內容說明 | 本次處置決定與依據 |
| --- | ---: | --- | --- |
| `Gate 33` | 2 | `<canvas>` 缺少 `aria-label` / `aria-hidden` | **已修補**（於 `PdfViewerPanel.tsx` 補齊兩個 `<canvas>` 的明確中文 `aria-label`） |
| `Gate 39a` | 2 | Focus 狀態僅改變 `border` 未設定 `outline` | **已修補**（於 `components.css` 補齊 `:focus-visible` 2px `outline`） |
| `Gate 48` | 1,827 | React TSX 中使用 inline `style={{ color: '#...' }}` | **保留觀察**（多為既有儀表板與教材預覽樣式，為避免大規模變動既有版面與破壞穩態而保留；後續可漸進 token 化） |
| `Gate 63` / `30a` / `19` / `54` | 62 | 中文 UI 文字中含箭頭 `→`、中圓點 `·` 分隔統計、提示符號 Emoji（💡）與破折號 | **刻意保留既有語言習慣**（台灣教育平台按鈕「開始使用 →」與考綱指標分隔屬清晰可控之資訊呈現，不強制以英文雜誌規約改寫） |
| `Gate 7a` / `67` / `24a` / `4` / `62` / `10a` / `20` | 34 | 純白 `#FFFFFF` 卡片、12px `.badge` 字距、`fade-in-section` 滾動出現、Hallmark CSS 檔頭宣告等 | **刻意保留現有 CODE TO KNOW 色彩系統與動畫結構**（已另驗證 `.fade-in-section` 與 `prefers-reduced-motion` 在所有視窗正常顯現，不破壞既有設計規範） |

---

## 七、Round 1 & Round 2 整合編譯、測試與瀏覽器實測紀錄

### 本輪 Round 2（所有程式碼與報告修改完成後最終實測）

| 檢查項目 | 指令 / 腳本 | 實際結果 |
| --- | --- | --- |
| 後端 TypeScript 編譯 | `npm --prefix backend run build` | **PASS**（`tsc` exit code `0`，0 errors） |
| 前端 TypeScript + Vite 正式打包 | `npm --prefix frontend run build` | **PASS**（`tsc && vite build`，`1,718 modules transformed`，費時 `3.83s`，0 errors） |
| 後端離線完整單元／安全／API 測試 | `npm --prefix backend run test:offline` | **PASS**（**55** test files passed / **621** tests passed / **0** failed / **0** skipped） |
| 全站品質稽核 Chrome CDP（20 路由 × 3 解析度） | `node .../scratch/verify_web_quality_audit_01.mjs` | **PASS**（`totalRouteViewportChecks: 60`、`overflowCount: 0`、`blankCount: 0`、`consoleErrors: []`、`exceptions: []`、`failedNetworkCount: 0`、`titleChecks` 4 寬度全數通過、`homeAudit` & `faqCheck` 全數通過） |
| 學科＋術科沙盒＋遊戲中心端到端 CDP 驗證 | `node .../scratch/verify_final_completion_e2e.mjs` | **PASS**（五大術科靜態預覽 HTTP `200`、`totalViewportChecks: 36`、`overflowCount: 0`、`blankCount: 0`、學科共同 519 題＋深度解析通過、遊戲會話建立 HTTP `201`、`consoleErrors: []`、`exceptions: []`） |

---

## 八、本次修改檔案清冊與版本控管隔離原則

本次僅修改與稽核相關之 **17 個前端檔案**，以及新增 **2 份稽核報告**（未碰觸工作區中使用者先前保留的 4 個檔案：`scripts/database/backup-supabase-staging.ps1`、`scripts/database/rollout-supabase-staging.ps1`、`新增 文字文件.txt`、`docs/reports/CTK_AI_01_AUDIT_2026-12-05.md`）：

- `frontend/index.html`
- `frontend/src/styles/components.css`
- `frontend/src/hooks/useRouteSeo.ts`
- `frontend/src/components/Hero.tsx`
- `frontend/src/components/BrandStory.tsx`
- `frontend/src/components/LearningExperience.tsx`
- `frontend/src/components/AIScaffoldingDemo.tsx`
- `frontend/src/components/StudentTeacherDual.tsx`
- `frontend/src/components/MembershipComparison.tsx`
- `frontend/src/components/Footer.tsx`
- `frontend/src/components/FinalCTA.tsx`
- `frontend/src/components/resources/PdfViewerPanel.tsx`
- `frontend/src/pages/public/LegalNoticePage.tsx`
- `frontend/src/pages/public/ResourceCenterHubPage.tsx`
- `frontend/src/pages/public/TeacherDashboardPage.tsx`
- `frontend/src/pages/public/UserGuidePage.tsx`
- `frontend/src/pages/public/WebDesignCDemoPage.tsx`
- `docs/reports/CTK_SKILLS_AUDIT_INVENTORY.md`（新增）
- `docs/reports/CTK_WEB_QUALITY_AUDIT_REPORT.md`（新增，本報告）

---

## 九、待人工處理與環境限制項目（Honest Reporting）

1. **[NEEDS USER ACTION] Google Apps Script 正式佈署：** 需由系統寄信帳號 `codetoknow.notification@gmail.com` 登入 Google Apps Script，將 `gas/` 目錄程式碼發布為 Web App 並填入 Staging 環境變數進行真實寄信測試。
2. **[NEEDS USER ACTION] Render / PostgreSQL 雲端發布流程：** 待核准後再將 `develop` 整合至對應分支並於雲端執行線上資料庫遷移及環境變數核對。
3. **[BLOCKED] 線上 Production / 正式寄信通道實機驗證：** 本機未持有雲端正式環境管理權限與憑證，亦嚴格遵守不得動用 `main` 分支之安全限制，故雲端真實連線不在本報告標記為 PASS。
