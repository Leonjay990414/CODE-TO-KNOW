# CODE TO KNOW｜第 1 波・第一批：P01–P04 正式 UID 範圍與追蹤矩陣
# (docs/master/wave1/batch1/W1B1_UID_SCOPE_AND_TRACEABILITY.md)

**文件識別碼**：W1B1-DOC-001-UID-TRACEABILITY  
**發布日期**：2026-11-19  
**專案名稱**：碼上學｜CODE TO KNOW (AI 智慧學習與教育科技平台)  
**工作階段**：第 1 波・第一批 (Wave 1 — Batch 1: 核心學習體系深化・基礎建構)  
**涵蓋範疇**：正式階段 P01 至 P04，共計 37 個不可變正式 UID，總加權比重 11.5%  
**依據基準**：[CODE_TO_KNOW_AUTHORITATIVE_BASELINE.md](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/master/wave0/CODE_TO_KNOW_AUTHORITATIVE_BASELINE.md)

---

## 一、P01–P04 階段權重與 UID 結構總覽

依據 226 UID 不可變權威標準，Wave 1 聚焦於前四個核心基礎階段：

| 階段代碼 | 官方正式階段名稱 | 階段權重 | 子項目數 | 單項權重 | 當前成熟度狀態 | 本 Wave 核心任務 |
| :---: | :--- | :---: | :---: | :---: | :---: | :--- |
| **P01** | 品牌定位與品牌策略 | 2.5% | 9 項 | 0.2778% | **80.0% PASS** | 品牌使命、定位固化、競品分析與產品策略收斂 |
| **P02** | 品牌識別與視覺系統 | 3.0% | 9 項 | 0.3333% | **90.0% PASS** | 調色板、RWD 規範、香檳金對比修復、44px 觸控點 |
| **P03** | 市場研究與產品策略 | 2.5% | 9 項 | 0.2778% | **77.8% PASS** | 師生痛點調研、價值主張、版權安全、MVP 範圍界定 |
| **P04** | 網站規劃與完整需求規格 | 3.5% | 10 項 | 0.3500% | **96.0% PASS** | 五層 Sitemap、角色矩陣、跨層導流、需求追蹤表 |
| **加總** | **P01～P04 核心基礎** | **11.5%** | **37 項** | — | **平均達成率約 86.8%** | **完成前四階段之最終深化與 100% 驗收** |

---

## 二、37 個正式 UID 逐項規格與對照矩陣

### Phase 1: 品牌定位與品牌策略 (權重 2.5%，共 9 項)

| 正式 UID | 原始工作項目規格與名稱 | 單項權重 | 當前狀態 | 程式碼 / 文件實體佐證路徑 | 本批處理 | 驗收標準與缺口說明 |
| :--- | :--- | :---: | :---: | :--- | :---: | :--- |
| `P01-BRD-001` | 確認品牌名稱：碼上學 CODE TO KNOW；品牌全名與標語的正式寫法。 | 0.2778% | `PASS` | `AGENTS.md`, `CODE_TO_KNOW_AUTHORITATIVE_BASELINE.md` | 是 (對齊) | 品牌全名與 Slogan 唯一權威化，無衝突。 |
| `P01-BRD-002` | 統一品牌核心描述，避免與舊專案名稱或舊標語混用。 | 0.2778% | `PASS` | `AGENTS.md`, `docs/master/wave0/` | 是 (對齊) | 徹底與 CodeSolv 舊專案隔離。 |
| `P01-BRD-003` | 撰寫品牌成立原因、使命、願景、核心價值與品牌承諾。 | 0.2778% | `PASS` | `frontend/src/components/BrandStory.tsx` | 是 (核驗) | 「AI 輔助獨立思考，而非取代思考」理念具體落盤。 |
| `P01-BRD-004` | 定義主要受眾：學生、教師、學校及可能的教育合作單位。 | 0.2778% | `PASS` | `CODE_TO_KNOW_AUTHORITATIVE_BASELINE.md` | 是 (核驗) | 定義 17300 應檢學生、資訊教師、教育平台管理員。 |
| `P01-BRD-005` | 定義品牌個性、語氣、用字、視覺印象及不採用的風格。 | 0.2778% | `PASS` | `.agents/rules/01-brand-and-ui.md` | 是 (核驗) | Editorial Minimalism、柔霧質感、避免廉價促銷風。 |
| `P01-BRD-006` | 研究程式教育、證照學習、線上測驗與 AI 教育產品。 | 0.2778% | `PARTIAL` | `docs/MARKET_RESEARCH_PRODUCT_STRATEGY.md` | 否 (Batch 2) | 調研資料需於 Batch 2 補充收整至 wave1 文檔庫。 |
| `P01-BRD-007` | 整理競品功能、收費方式、差異點及市場缺口。 | 0.2778% | `PARTIAL` | `docs/MARKET_RESEARCH_PRODUCT_STRATEGY.md` | 否 (Batch 2) | 補強雙軌教學與 AI 鷹架之獨特競爭優勢。 |
| `P01-BRD-008` | 訂定短期 MVP、中期擴充、長期品牌發展方向。 | 0.2778% | `PARTIAL` | `CODE_TO_KNOW_AUTHORITATIVE_BASELINE.md` | 是 (對齊) | 確立 8 Waves 里程碑推進藍圖。 |
| `P01-BRD-009` | 建立風險、成本、資源與團隊能力評估。 | 0.2778% | `PARTIAL` | `docs/RELEASE_BLOCKERS_AND_DEPENDENCIES.md` | 否 (Batch 2) | 定義 API 費用與雲端伺服器運維成本模型。 |

---

### Phase 2: 品牌識別與視覺系統 (權重 3.0%，共 9 項)

| 正式 UID | 原始工作項目規格與名稱 | 單項權重 | 當前狀態 | 程式碼 / 文件實體佐證路徑 | 本批處理 | 驗收標準與缺口說明 |
| :--- | :--- | :---: | :---: | :--- | :---: | :--- |
| `P02-IDN-001` | 確認 Logo 主版、橫式／直式／小尺寸版本及安全留白。 | 0.3333% | `PASS` | `frontend/public/images/logo/`, `Navbar.tsx` | 是 (核驗) | Logo 向量 SVG、SVG Icon 與安全間距合規。 |
| `P02-IDN-002` | 確認中英文標準字、字體、字級與排版層級。 | 0.3333% | `PASS` | `frontend/src/styles/tokens.css`, `clamp()` | 是 (核驗) | Noto Sans TC + Inter 流動字級 clamp() 零溢出。 |
| `P02-IDN-003` | 建立主色、輔助色、中性色、狀態色及色彩使用比例。 | 0.3333% | `PASS` | `frontend/src/styles/tokens.css` | 是 (核驗) | 暖象牙白、柔霧藍、高對比香檳金 (`#7C663D`)。 |
| `P02-IDN-004` | 建立按鈕、卡片、表單、圖示、插畫與品牌圖形規範。 | 0.3333% | `PASS` | `frontend/src/styles/components.css` | 是 (核驗) | 全站按鈕與表單統一樣式元件。 |
| `P02-IDN-005` | 建立網站、學生端、教師端、管理端及監控端的視覺一致性。 | 0.3333% | `PARTIAL` | `frontend/src/pages/*` | 否 (Batch 2) | L3/L4/L5 儀表板深層頁面之元件間距微調。 |
| `P02-IDN-006` | 製作 SVG、PNG、favicon、社群頭像及分享圖。 | 0.3333% | `PASS` | `frontend/public/` 下 favicon、OG 圖資 | 是 (核驗) | 靜態圖形資源齊備。 |
| `P02-IDN-007` | 定義動畫速度、轉場、hover、載入狀態與減少動態偏好。 | 0.3333% | `PASS` | `tokens.css`, `prefers-reduced-motion` | 是 (核驗) | 支援 `prefers-reduced-motion: reduce` 無障礙跳過。 |
| `P02-IDN-008` | 建立 3D 獎牌、成就徽章及遊戲視覺規範。 | 0.3333% | `PARTIAL` | `GameAchievementsModal.tsx` | 否 (Batch 2) | 遊戲成就徽章待擴充完整 SVG 系列圖。 |
| `P02-IDN-009` | 建立品牌識別手冊與素材授權清單。 | 0.3333% | `PARTIAL` | `docs/DESIGN.md`, `ASSET_LICENSES.md` | 否 (Batch 3) | 整理素材授權與使用條款。 |

---

### Phase 3: 市場研究與產品策略 (權重 2.5%，共 9 項)

| 正式 UID | 原始工作項目規格與名稱 | 單項權重 | 當前狀態 | 程式碼 / 文件實體佐證路徑 | 本批處理 | 驗收標準與缺口說明 |
| :--- | :--- | :---: | :---: | :--- | :---: | :--- |
| `P03-MKT-001` | 訪談或蒐集學生、教師的學習與教學需求。 | 0.2778% | `PASS` | `WEBSITE_REQUIREMENTS.md` | 是 (對齊) | 學生「怕錯題忘記」、教師「難即時掌握進度」痛點。 |
| `P03-MKT-002` | 整理學科題庫、術科實作、考試、AI 輔助的使用痛點。 | 0.2778% | `PASS` | `WEBSITE_REQUIREMENTS.md` | 是 (對齊) | 術科三大痛點：版型跑位、地雷扣分、跨題混淆。 |
| `P03-MKT-003` | 分析競品及替代方案。 | 0.2778% | `PARTIAL` | `MARKET_RESEARCH_PRODUCT_STRATEGY.md` | 否 (Batch 2) | 針對傳統檢定書籍與一般刷題網站進行深度對照。 |
| `P03-MKT-004` | 建立產品價值主張與差異化。 | 0.2778% | `PASS` | `HomePage.tsx`, `MembershipComparison.tsx` | 是 (核驗) | 四階思考鷹架助教 + 術科多檔案虛擬沙盒。 |
| `P03-MKT-005` | 將功能分為 MVP、第二版、長期規劃。 | 0.2778% | `PASS` | `CODE_TO_KNOW_AUTHORITATIVE_BASELINE.md` | 是 (對齊) | 8 大波次階梯式遞進路線已確立。 |
| `P03-MKT-006` | 定義成功指標：完成率、持續度、錯題改善、教師採用。 | 0.2778% | `PARTIAL` | `DEPLOYMENT_OPERATIONS_ARCHITECTURE.md` | 否 (Batch 2) | 定義產品數據指標埋點與 Telemetry 規格。 |
| `P03-MKT-007` | 評估免費方案限制、雲端服務限制、AI API 費用成本。 | 0.2778% | `PARTIAL` | `docs/master/wave0/` | 是 (鎖定) | 嚴守付費服務隔離防線，採用 Fallback 兜底。 |
| `P03-MKT-008` | 建立功能風險清單與依賴關係。 | 0.2778% | `PARTIAL` | `docs/master/MASTER_CROSS_PHASE_DEPENDENCY_MAP.md` | 是 (核驗) | 跨階段資料流與依賴拓撲已清查完畢。 |
| `P03-MKT-009` | 確認不使用未經授權教材或未核實題目。 | 0.2778% | `PASS` | `officialTheoryQuestionBank.json` | 是 (核驗) | 學科 567 題與術科 104301~05 全數為官方公版試題。 |

---

### Phase 4: 網站規劃與完整需求規格 (權重 3.5%，共 10 項)

| 正式 UID | 原始工作項目規格與名稱 | 單項權重 | 當前狀態 | 程式碼 / 文件實體佐證路徑 | 本批處理 | 驗收標準與缺口說明 |
| :--- | :--- | :---: | :---: | :--- | :---: | :--- |
| `P04-REQ-001` | 建立五層系統 Sitemap 與頁面清單。 | 0.3500% | `PASS` | `CODE_TO_KNOW_AUTHORITATIVE_BASELINE.md`, 27 頁面 | 是 (核驗) | 27 頁面五層歸屬與路由清冊完備。 |
| `P04-REQ-002` | 建立訪客、學生、教師、平台管理員、系統管理者角色矩陣。 | 0.3500% | `PASS` | `PERMISSION_MATRIX.md`, `rbac-workflow.test.ts` | 是 (核驗) | 5 大角色矩陣與 17 項 RBAC 測試全數通過。 |
| `P04-REQ-003` | 定義各角色登入後預設入口與跨層導覽規則。 | 0.3500% | `PASS` | `NavigationContext.tsx`, `ProtectedRoute.tsx` | 是 (核驗) | 依據 Role 導流學生大廳、教師後台或平台管理。 |
| `P04-REQ-004` | 繪製註冊、登入、教師審核、加入班級、練習、考試流程。 | 0.3500% | `PASS` | `docs/auth/`, `auth-lifecycle.test.ts` | 是 (核驗) | 前後端認證生命週期與加入班級流程通過驗證。 |
| `P04-REQ-005` | 繪製平台管理與系統監控的獨立流程。 | 0.3500% | `PASS` | `W0B2_FIVE_LAYER_ARCHITECTURE_AUDIT.md` | 是 (核驗) | L4（審核/題庫）與 L5（運維監控）實體分流確立。 |
| `P04-REQ-006` | 定義題庫、課程、遊戲、公告、檔案與使用者資料需求。 | 0.3500% | `PASS` | `backend/prisma/schema.prisma` (36 Models) | 是 (核驗) | 36 個實體資料模型滿足全領域資料結構需求。 |
| `P04-REQ-007` | 定義訪客／會員功能比較及每項功能真實狀態。 | 0.3500% | `PASS` | `MembershipComparison.tsx`, `Hero.tsx` | 是 (核驗) | 明確呈現公開體驗 vs 會員專屬權限對比。 |
| `P04-REQ-008` | 規劃公開網站頁面、FAQ、聯絡、SEO 與法律頁面。 | 0.3500% | `PASS` | `LegalNoticePage.tsx`, `useRouteSeo.ts` | 是 (核驗) | 法律聲明、隱私權政策與 SEO Meta 全數註冊。 |
| `P04-REQ-009` | 定義個資、未成年人資料、Cookie、資料保存與刪除規則。 | 0.3500% | `PARTIAL` | `backend/src/utils/audit-redaction.ts` | 否 (Batch 2) | 日誌脫敏完成；待補強前端 Cookie 同意提示。 |
| `P04-REQ-010` | 建立需求追蹤矩陣，讓每項需求連到頁面、API、資料表。 | 0.3500% | `PASS` | 本文檔 (`W1B1_UID_SCOPE_AND_TRACEABILITY.md`) | 是 (實作) | 37 UID 與實體程式碼完全對應貫通。 |

---

## 三、六項優先 Issue 與 P01–P04 關聯追蹤

| Issue 識別碼 | 優先級 | 涉及 Phase | 具體涉及檔案 | 本批 (Batch 1) 處理範圍 | 後續批次處理範疇 |
|:---:|:---:|:---:|:---|:---|:---|
| **ISS-DUP-001** | Medium | P01, P12 | `CodeEditorPage.tsx`<br>`PracticalSandboxPage.tsx` | **架構定位與重複代碼分析**：確認兩者職責分工（單頁試驗 vs 多頁檢定沙盒），分析共用核心。 | **Batch 2**：抽離共用之代碼編譯或 CSP 生成輔助模組。 |
| **ISS-DUP-002** | Low | P02, P10 | `PracticalLearningPage.tsx`<br>`StudentPracticalHubPage.tsx` | **雙向導流平滑化驗證**：確保舊版步進頁明確導流新大廳，返回大廳連結順暢，題號參數無縫傳遞。 | **Batch 3**：完整回歸測試確認舊版廢棄標記。 |
| **ISS-DUP-003** | Low | P01, P04 | `docs/MASTER_*.md`<br>`docs/master/` | **根目錄 Master 文件導流建立**：新增 `docs/README.md`，引導所有讀者至 `docs/master/` 為唯一事實來源。 | **Batch 1 (本批直接完成)**。 |
| **ISS-INC-001** | Low | P02, P04 | `frontend/src/pages/public/*` | **目錄結構依賴性分析**：盤點 21 頁面之 import 與路由依賴，產出平滑遷移藍圖，避免盲目搬檔。 | **Batch 2**：在保證測試綠燈前提下逐步實施目錄分層。 |
| **ISS-INC-002** | Low | P01, P02 | `Hero.tsx`<br>`HomePage.tsx` | **首頁展示版標示全面查核**：確認 Demo 標記醒目、精緻、不具誤導性，維持真實性原則。 | **Batch 1 (本批直接完成)**。 |
| **ISS-INC-003** | Low | P01, P10 | `practicalTasksData.ts`<br>`practicalTeachingModules.ts` | **建立官方術科全域映射工具**：實作 `frontend/src/utils/practicalTaskCodeMap.ts` 與專屬單元測試。 | **Batch 1 (本批直接完成)**。 |
