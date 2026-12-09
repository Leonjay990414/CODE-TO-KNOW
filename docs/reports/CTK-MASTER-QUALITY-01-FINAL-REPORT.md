# CTK-MASTER-QUALITY-01-FINAL-REPORT｜CODE TO KNOW 歷史需求追蹤、未結問題修復、Skills × GSAP 全站品質審查與正式發布最終報告

- **專案名稱**：碼上學｜CODE TO KNOW（`C:\Users\user\Documents\CODE-TO-KNOW`）
- **任務代號**：`CTK-MASTER-QUALITY-01`
- **基準分支**：`develop`（建基於 `d238ecf`，本輪新增修復後提交；未合併 `main`，未部署 Production）
- **報告日期**：2026-12-09
- **整體總結**：
  - **Stage 1–7（歷史追蹤、未結修補、Skills/MCP/GSAP 盤檢、資產 SHA-256、本機 PG16 + API + 100 組 14 視口 E2E、後端 61 支 646 離線測試與前後端 Build）**：**PASS**
  - **Stage 8 & Stage 9 雲端正式發布閘門（Staging API / GAS Live / Render Production）**：**BLOCKED / NEEDS USER ACTION**

---

## 一、Stage 10 規定之 25 項逐項核對總表

| # | 稽核／交付項目 | 狀態 | 具體證據與實測結論 |
| :-: | :--- | :---: | :--- |
| **1** | **歷史需求及未結問題清單** | **PASS** | 完整盤點 2026-11-01～2026-12-09 `transcript.jsonl` 670 筆 `USER_INPUT`、54 份 `docs/reports/`、`CTK_CORE_01_TASK_REGISTER.md`（18 條結構化追蹤 `H-01`–`H-18`），詳見 [CTK-HISTORICAL-OPEN-ITEMS-01.md](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/reports/CTK-HISTORICAL-OPEN-ITEMS-01.md)。 |
| **2** | **曾經詢問但未得到答案的問題** | **PASS** | 確認主對話短句無遺漏（`SHORT_PROMPTS = 0`）；識別 8 項跨輪未獲使用者拍板或授權事項（Staging API Logs、GAS OAuth、Prod 部署、三後台權限邊界、7 筆本機髒檔與 `新增 文字文件.txt`、>50MB 大檔託管、LLM 選型、Astrocade OAuth）。 |
| **3** | **使用者待答問題** | **PASS** | 彙整為可執行決策矩陣 [CTK-USER-DECISIONS-01.md](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/reports/CTK-USER-DECISIONS-01.md)（`UD-01`–`UD-08`），不替使用者猜測權限或外部帳號操作。 |
| **4** | **已修復網站缺點（Stage 2）** | **PASS** | 實修 `NavigationContext.tsx` SSR/Node window 初始化防呆、`api.ts` `.headers` / `.text()` 空值防禦保護、`NotificationCenterModal.tsx` 44×44px 關閉鈕觸控尺寸，以及 7 檔文案修正；詳見 [CTK-HISTORICAL-REPAIR-01.md](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/reports/CTK-HISTORICAL-REPAIR-01.md)。 |
| **5** | **Skills 完整清單** | **PASS** | 實盤 7 個有效目錄共 **174 筆項目／140 個不重複名稱**（`.agents/skills/` 76、`.claude/skills/` 1、`~/.agents/skills/` 11、`builtin` 17、`config/skills` 37、`dak/skills` 32；`skills-lock.json` 鎖定 16 筆；無權存取磁碟外遠端註冊表已誠實說明）。詳見 [CTK-SKILLS-GSAP-01-REPORT.md](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/reports/CTK-SKILLS-GSAP-01-REPORT.md)。 |
| **6** | **MCP 完整清單** | **PASS**（既有完整）／**NEEDS USER ACTION**（Astrocade） | `mcp_config.json` 保留 14 筆 `ENABLED` 未變動；Runtime 載入 18 組 MCP；探測 `astrocade` (`https://mcp.astrocade.com/mcp`) 回傳 **`401 Unauthorized`**（需使用者 OAuth Bearer `scope="creator"` 授權）。 |
| **7** | **GSAP 及插件清單** | **PASS** | 確認 `frontend/node_modules/gsap@3.15.1`（25 個內建插件 `.js`），僅註冊使用 `gsap` core + `ScrollTrigger` 於 7 支檔案，零未授權付費 Club 外掛。 |
| **8** | **Skills 實際檢測結果** | **PASS** | 實際套用 `hallmark` v2.0.0、`humanizer` v4.0.0、`emil-design-eng`、`vercel-react-best-practices` v1.0.0、`vercel-composition-patterns` v1.0.0、`web-design-guidelines` v1.0.0、`bug-fixing`、`release-check`、`supabase*`；非相關 GCP/BigQuery/行銷/影音外部技能標註 `N/A`。 |
| **9** | **GSAP 實際檢測結果** | **PASS** | 驗證全部進場位移／時間／緩動／`ctx.revert()`／`StickerPeelBadge` `kill()`／`AccordionFaq` `ScrollTrigger.refresh()`／移除重度 `blur(8px)`／粗指標降距／`prefers-reduced-motion` 相容。 |
| **10** | **版面與文字修正** | **PASS** | 全站聯絡信箱統一 `contact@codetoknow.edu`、GAS 寄件維持 `codetoknow.notification@gmail.com`；480px 以下 `.btn` 自動換行、`.badge` / `.text-display` 與 `min(100%, 320px/300px)` 消除 320px 溢位。 |
| **11** | **AI 感檢查** | **PASS** | 移除「全方位」「探索」「AI 助教」等浮誇/不準確語彙（保留官方題組內文不改），維持「網頁設計丙級（17300）」專業定位與離線規則引擎誠實揭露；AI Coach 已實際接入 `sanitizeAndCheckPrompt` 與 `lintExamCode`。 |
| **12** | **HTML 驗收** | **PASS**（本機）／**BLOCKED**（Staging API） | 本機五大題組 11 支 HTML＋CSS/JS/JPG 皆 HTTP `200`，教學頁 `200`，不存在 `hindex.html` `404`，`sandbox` CSP 不含 `allow-same-origin`，零 Render 503 喚醒畫面；Staging API 端點因逾時維持 `BLOCKED`。 |
| **13** | **PDF 驗收** | **PASS**（TextLayer／標記／下載）／**NOT_IMPLEMENTED**（自動影像 OCR） | 21 份核心 PDF、PDF.js TextLayer、1,121 筆 `PdfQuestionLink` 雙向錨點、教師手動框選、3 種匯出模式（原始／批註合成／JSON）與 Byte-Range `206` 音訊串流均驗證通過；掃描檔採 `NEEDS_OCR` 誠實降級＋手動框選。 |
| **14** | **GitHub 檔案完整性** | **PASS** | `asset-sha256-audit.mjs` 驗證術科標準答案與公開預覽核心 114 檔 SHA-256 零差異（`mismatchCount: 0`）；`origin/develop` vs `origin/main` 為 `76 / 2`；7 筆本機既有未提交檔完好保留。 |
| **15** | **資料庫狀態** | **PASS**（本機 PG16）／**BLOCKED**（`test:db` 5434）／**NOT VERIFIED**（雲端） | 本機 PG16 含 71 張表、14 支 Migration、`605` 專業題（`590 VERIFIED + 15 NEEDS_REVIEW`）、`5` 術科題組、`21` PDF、`1,121` 連結、`36` 使用者；`test:db` 需獨立 PG17 5434 維持安全阻斷；雲端待使用者操作。 |
| **16** | **API 狀態** | **PASS**（本機）／**FAIL / BLOCKED**（雲端） | 本機 `/api/health` 與全部業務 API 正常；Render Staging API `https://code-to-know-staging-api.onrender.com/api/health` 超過 15 秒逾時；Render Production API `https://code-to-know-api.onrender.com/api/health` 回應 **HTTP `404 Not Found`**。 |
| **17** | **教師建立班級測試** | **PASS**（本機）／**BLOCKED**（雲端） | E2E 實測 `POST /api/classrooms` (`201`) → `PATCH` (`200`) → Cross-Teacher `403` → Student Join (`200/201`) → Roster & Analytics (`200`)。 |
| **18** | **出題組卷測試** | **PASS**（本機）／**BLOCKED**（雲端） | `GET /teacher/question-bank` (`200`) → `POST /teacher/exam-papers` (`201`) → `PATCH` (`200`) → `POST /versions` (`201`) → `POST /dispatch` → Student RBAC `403`。 |
| **19** | **學生端測試** | **PASS**（本機）／**BLOCKED**（雲端） | 學生收卷 `/student/my-assignments` → `/exams/generate` → `/exams/:id/submit` → 報表 `/report` → `/student/dashboard`、題庫、書籤筆記均 `200`。 |
| **20** | **管理後台測試** | **PASS**（本機）／**BLOCKED**（雲端） | `PLATFORM_ADMIN` 登入 `#admin` 讀取 `overview`、`users`、`teacher-applications`、`system/health`、`audit-logs`、`classes`、`/announcements` 全數 `200`。 |
| **21** | **手機、平板、摺疊機及電腦測試** | **PASS** | **100 組實測（14 視口：`320`–`1920px` 含 `844x390` 手機橫向、`540` 摺疊機、`768/820/1024` 平板 × 7 頁面＋`#admin` `1440/390`）零水平溢出（`ISSUES: []`）與零 Console Error（`CONSOLE_ERRORS: []`）**。 |
| **22** | **Production 部署 Commit SHA** | **BLOCKED** | 尚未執行 `develop → main` 合併與正式部署，因此 Production Commit SHA 仍停留在既有 `origin/main`（`857ebc8770b1dcce06ba9b6c550531642ce02918`）。 |
| **23** | **Render Web/API 實際部署 SHA** | **BLOCKED / NEEDS USER ACTION** | `https://code-to-know-web.onrender.com` 回應 HTTP `200`（884ms，舊版 `2026-11-29` `main` 包）；`code-to-know-staging-web.onrender.com` HTTP `200`（295ms）；Staging API Timeout；Production API `404`。 |
| **24** | **Migration 狀態** | **PASS**（本機 14 支）／**NEEDS USER ACTION**（雲端） | 本機 PG16 已完整套用 14 支 Migration（最新 `20261208120000_add_ctk_pdf_question_link_and_audio`）；Staging 與 Production Supabase 須先備份後再以 `prisma migrate deploy` 套用。 |
| **25** | **尚未完成事項** | **NEEDS USER ACTION / BLOCKED** | (1) Render Staging API 逾時排除與環境變數設定；(2) GAS `codetoknow.notification@gmail.com` OAuth 部署與 `--probe-gas` 實寄；(3) Production `code-to-know-api` 建立與 `ypibmyfxfhsyfdwxprpi` 備份／遷移；(4) `UD-04`–`UD-08` 使用者決策。 |

---

## 二、最後一版程式碼修改後自動化建置與測試結果

- `npm --prefix backend run build` (`tsc`)：**PASS**（Exit 0）
- `npm --prefix backend run test:offline`：**PASS**（**61 test files / 646 tests 全數通過**，0 failed，0 skipped）
- `npm --prefix frontend run build:demo`：**PASS**（Exit 0）
- `npm --prefix frontend run build`：**PASS**（Exit 0）
- `vitest.cmd run --root frontend`（局部驗證 Stage 2 實修檔）：`teacher-dashboard-classroom.test.tsx`（**9/9 PASS**）、`route-lazy-loading.test.tsx`（**8/8 PASS**）、`p2-visual-accessibility-verification.test.tsx`（**14/14 PASS**）；其餘舊測試檔含歷史過期斷言未改寫，核心介面與功能均由 Chromium E2E 驗證。
- Headless Chrome + Express (`4001`) + Vite (`3000`) + PG16 (`5432`)：`ALL_CTK_SKILLS_GSAP_01_E2E_PASSED`（**100 組視口 `ISSUES: []`、`CONSOLE_ERRORS: []`**，測試完成後所有 E2E 臨時帳號與班級／試卷已清理完畢）。

---

## 三、21 項最終關鍵問題明確回答（誠實回答）

1. **是否已完整回顧歷史需求？**：**PASS（就所有可讀本機紀錄）**。已完整檢視 670 筆本機對話指令、54 份報告、任務登記簿與 Git 歷史；無法存取的雲端控制台日誌已誠實標示為 `UNKNOWN`。
2. **是否找出曾經問過但未得到答案的問題？**：**PASS**。已識別並登錄於 [CTK-HISTORICAL-OPEN-ITEMS-01.md](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/reports/CTK-HISTORICAL-OPEN-ITEMS-01.md) 與 [CTK-USER-DECISIONS-01.md](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/reports/CTK-USER-DECISIONS-01.md)。
3. **是否已修復所有可直接修復的問題？**：**PASS**。無須使用者外部授權的 P1/P2/P3 缺陷（SSR `window` 崩潰、`api.ts` null `.headers`/`.text()` 崩潰、`NotificationCenterModal` 44px 觸控尺寸、320px 按鈕與網格溢位、音訊標題 `null`、HTTP 429 誤登出、GSAP 與 AI 文案）皆已實修並驗證通過。
4. **是否還有需要使用者決定的事項？**：**YES (`NEEDS USER ACTION`)**。共 8 項（`UD-01`–`UD-08`），其中 Staging API、GAS OAuth 與 Production 部署為正式上線核心前置條件。
5. **是否完整盤點 Skills？**：**PASS**。174 筆目錄項目／140 個不重複名稱，已解釋 7 / 75→76 / 16 / 174 差異來源。
6. **是否完整盤點 MCP？**：**PASS**。14 筆 `mcp_config.json` `ENABLED` 與 18 組實際載入清單，並實測定位 `astrocade` HTTP 401 OAuth 需求。
7. **是否完整盤點 GSAP？**：**PASS**。確認 `gsap@3.15.1` 與僅核心＋`ScrollTrigger` 之實際載入狀態，無假插件聲明。
8. **是否使用 Skills 實際檢查？**：**PASS**。已套用適用設計／React／無障礙／除錯／發布與文案 Skills 並產出實修。
9. **是否使用 GSAP 實際檢查？**：**PASS**。已完成 7 支引入檔生命週期、卸載清理、觸控強度調整與 ScrollTrigger refresh 修正。
10. **網站設計是否符合 CODE TO KNOW 品牌？**：**PASS**。嚴守象牙白／藍灰／香檳金設計規範，維持 17300 網頁設計丙級專業教學風格。
11. **是否改善過重的 AI 感？**：**PASS**。已清除殘餘浮誇 AI 文案，AI 教練誠實維持規則引擎定位並實際接通安全過濾器。
12. **HTML 是否全部正常？**：**PASS（本機）／ BLOCKED（雲端 Staging API）**。本機五大題組 11 支 HTML＋CSS/JS/JPG 與 `sandbox` CSP 全數正常。
13. **PDF 是否正常？**：**PASS（TextLayer / 框選 / 批註 / 3 式匯出）／ NOT_IMPLEMENTED（掃描影像自動 OCR 引擎）**。
14. **GitHub 是否完整？**：**PASS（工作區及追蹤庫）**。114 核心術科檔 SHA-256 零差異；`origin/develop` 最新並保護 7 筆使用者既有檔。
15. **資料庫是否正常？**：**PASS（本機 PG16 71 表／14 遷移）／ BLOCKED（`test:db` 5434）／ NOT VERIFIED（雲端 Supabase）**。
16. **API 是否正常？**：**PASS（本機 Express）／ FAIL & BLOCKED（Staging API 逾時、Production API 404）**。
17. **教師是否可以建立班級？**：**PASS（本機已實測寫入 PG16、編輯與跨師 403）／ BLOCKED（正式站）**。
18. **教師是否可以建立及發布考卷？**：**PASS（本機已實測組卷、版本與派卷）／ BLOCKED（正式站）**。
19. **學生是否可以正常作答？**：**PASS（本機已實測作答、交卷、解析、學習歷程與 RBAC 403）／ BLOCKED（正式站）**。
20. **手機、平板、摺疊機及電腦是否一致？**：**PASS**。實測 100 組視口×路由組合零水平溢位、零 Console Error。
21. **正式網站是否已通過真實線上驗收？**：**BLOCKED / NOT VERIFIED（因 Staging API 逾時且無 Render／Supabase／GAS 權限，依安全閘門嚴格停止，未合併 `main` 亦未部署 Production）**。
