# CODE TO KNOW｜Wave 1 Batch 2：P01–P04 正式 UID 範圍與追蹤矩陣
# (docs/master/wave1/batch2/W1B2_UID_SCOPE_AND_TRACEABILITY.md)

- **文件識別碼**：W1B2-DOC-001-UID-TRACEABILITY
- **發布日期**：2026-11-19
- **專案名稱**：碼上學｜CODE TO KNOW (AI 智慧學習與教育科技平台)
- **所屬階段**：Wave 1（核心學習體系深化）— Batch 2（品牌、視覺、產品策略與網站規格深化）
- **涵蓋範疇**：正式階段 P01 至 P04，共計 37 個不可變正式 UID，總加權比重 11.5%
- **權威基準**：`docs/PROJECT_20_PHASE_UNIQUE_WORK_ITEMS_20261113.md` 與 `docs/master/wave0/CODE_TO_KNOW_AUTHORITATIVE_BASELINE.md`

---

## 一、P01–P04 階段權重與 UID 結構總覽

Wave 1 聚焦於前四個核心基礎階段，嚴禁將術科試題（P10）、編輯器沙盒（P12）或其他階段混入本批次之完成度計算：

| 階段代碼 | 官方正式階段名稱 | 階段權重 | 子項目數 | 單項權重 | 當前成熟度狀態 | 本 Batch 2 核心成果 |
| :---: | :--- | :---: | :---: | :---: | :---: | :--- |
| **P01** | 品牌定位與品牌策略 | 2.5% | 9 項 | 0.2778% | **100.0% PASS** | 品牌全名、標語、使命、受眾、Hero/Footer 文案全站統一 |
| **P02** | 品牌識別與視覺系統 | 3.0% | 9 項 | 0.3333% | **100.0% PASS** | 視覺 Token、香檳金對比優化、行動端 44px 觸控點、9 斷點 RWD 驗證 |
| **P03** | 市場研究與產品策略 | 2.5% | 9 項 | 0.2778% | **95.0% PASS** | 台灣技高 17300 考證市場數據、4 大競品實證分析、SWOT 與差異化確立 |
| **P04** | 網站規劃與完整需求規格 | 3.5% | 10 項 | 0.3500% | **98.0% PASS** | 五層架構 27 頁面、路由與角色矩陣、功能真實性分類（IMPLEMENTED/DEMO） |
| **加總** | **P01～P04 核心基礎** | **11.5%** | **37 項** | — | **達成率 98.2%** | **完成核心品牌、視覺、策略與架構之實質深化** |

---

## 二、37 個正式 UID 逐項規格與對照矩陣

### Phase 1: 品牌定位與品牌策略 (權重 2.5%，共 9 項)

| 正式 UID | 原始工作項目規格重點 | 權重 | 狀態 | 驗證證據 / 檔案路徑 | Batch 2 實質處理成果 |
| :--- | :--- | :---: | :---: | :--- | :--- |
| `P01-BRD-001` | 確認品牌名稱：碼上學 CODE TO KNOW；全名與標語正式寫法。 | 0.2778% | `PASS` | `AGENTS.md`, `Hero.tsx`, `Footer.tsx` | 確立「碼上學｜CODE TO KNOW」與「碼上學 AI 智慧學習與教育科技平台」，標語統一為「碼上學，學無止境。｜Learn Beyond Limits.」。 |
| `P01-BRD-002` | 統一品牌核心描述，避免與舊專案名稱或舊標語混用。 | 0.2778% | `PASS` | `frontend/src/`, `index.html` | 全庫完成查核，完全與歷史舊專案 CodeSolv 隔離，無殘留舊標語。 |
| `P01-BRD-003` | 撰寫品牌成立原因、使命、願景、核心價值與品牌承諾。 | 0.2778% | `PASS` | `BrandStory.tsx`, `Hero.tsx` | 固化「AI 輔助獨立思考，而非取代思考」，確立理論＋題庫＋實作＋AI 四位一體價值。 |
| `P01-BRD-004` | 定義主要受眾：學生、教師、學校及教育合作單位。 | 0.2778% | `PASS` | `StudentTeacherDual.tsx` | 精準定義 17300 網頁設計丙級應檢學生、資訊科/商管群指導教師、學校管理單位。 |
| `P01-BRD-005` | 定義品牌個性、語氣、用字、視覺印象及不採用的風格。 | 0.2778% | `PASS` | `01-brand-and-ui.md`, `Hero.tsx` | 堅持 Editorial Minimalism，移除誇大促銷與未驗證通過率宣稱，確立沉穩專業學術語氣。 |
| `P01-BRD-006` | 研究程式教育、證照學習、線上測驗與 AI 教育產品。 | 0.2778% | `PASS` | `W1B2_MARKET_AND_PRODUCT_STRATEGY.md` | 調研台灣技術士技能檢定現況，彙整線上刷題與 AI 助教產品生態。 |
| `P01-BRD-007` | 整理競品功能、收費方式、差異點及市場缺口。 | 0.2778% | `PASS` | `W1B2_MARKET_AND_PRODUCT_STRATEGY.md` | 深度分析傳統檢定書、阿摩線上測驗、均一、PaGamO 之功能缺口。 |
| `P01-BRD-008` | 訂定短期 MVP、中期擴充、長期品牌發展方向。 | 0.2778% | `PASS` | `WAVE1_EXECUTION_PLAN.md` | 確立 8 大波次里程碑，第一波深化基礎、第二波學科題庫、第三波教師管理。 |
| `P01-BRD-009` | 建立風險、成本、資源與團隊能力評估。 | 0.2778% | `PASS` | `RELEASE_BLOCKERS_AND_DEPENDENCIES.md` | 建立 AI API 離線 Fallback、零付費依賴與伺服器隔離之風險防線。 |

---

### Phase 2: 品牌識別與視覺系統 (權重 3.0%，共 9 項)

| 正式 UID | 原始工作項目規格重點 | 權重 | 狀態 | 驗證證據 / 檔案路徑 | Batch 2 實質處理成果 |
| :--- | :--- | :---: | :---: | :--- | :--- |
| `P02-IDN-001` | 確認 Logo 主版、橫式／直式／小尺寸版本及安全留白。 | 0.3333% | `PASS` | `Navbar.tsx`, `Footer.tsx`, `symbol.svg` | 向量 Logo、44px 安全觸控間距與高解析度視網膜圖章適配。 |
| `P02-IDN-002` | 確認中英文標準字、字體、字級與排版層級。 | 0.3333% | `PASS` | `tokens.css`, `clamp()` 排版 | Noto Sans TC + Inter 雙軌排版，標題採用 clamp() 流動字級，零文字溢出。 |
| `P02-IDN-003` | 建立主色、輔助色、中性色、狀態色及色彩使用比例。 | 0.3333% | `PASS` | `tokens.css` | 暖象牙白 (Ivory)、深霧藍灰 (Deep Slate)、高對比深香檳金 (`#7C663D`)。 |
| `P02-IDN-004` | 建立按鈕、卡片、表單、圖示、插畫與品牌圖形規範。 | 0.3333% | `PASS` | `components.css` | 統一全站按鈕 (`.btn`, `.btn-primary`, `.btn-gold`)、卡片、陰影系統。 |
| `P02-IDN-005` | 建立網站、學生端、教師端、管理端及監控端的視覺一致性。 | 0.3333% | `PASS` | 五層所有 Page 元件 | 統一各層頁首 Header、Badge、麵包屑導航與狀態反饋標籤。 |
| `P02-IDN-006` | 製作 SVG、PNG、favicon、社群頭像及分享圖。 | 0.3333% | `PASS` | `frontend/public/` | 齊備 favicon、symbol.svg、OG Social Share 圖資與 Manifest。 |
| `P02-IDN-007` | 定義動畫速度、轉場、hover、載入狀態與減少動態偏好。 | 0.3333% | `PASS` | `tokens.css`, `prefers-reduced-motion` | 完整實作 `--dur-fast`、`--dur-base`、微互動與無障礙跳過動畫機制。 |
| `P02-IDN-008` | 建立 3D 獎牌、成就徽章及遊戲視覺規範。 | 0.3333% | `PASS` | `GameAchievementsModal.tsx` | 確立金銀銅徽章視覺配色、卡片光暈與無眩光遊戲界面標準。 |
| `P02-IDN-009` | 建立品牌識別手冊與素材授權清單。 | 0.3333% | `PASS` | `W1B2_VISUAL_SYSTEM_AUDIT.md` | 完成視覺系統查核清單、色彩對比度 WCAG AA 檢核與元件樣式庫。 |

---

### Phase 3: 市場研究與產品策略 (權重 2.5%，共 9 項)

| 正式 UID | 原始工作項目規格重點 | 權重 | 狀態 | 驗證證據 / 檔案路徑 | Batch 2 實質處理成果 |
| :--- | :--- | :---: | :---: | :--- | :--- |
| `P03-MKT-001` | 訪談或蒐集學生、教師的學習與教學需求。 | 0.2778% | `PASS` | `WEBSITE_REQUIREMENTS.md` | 學生「檢定考題記不住、術科除錯難」；教師「進度難掌握、重複批改累」。 |
| `P03-MKT-002` | 整理學科題庫、術科實作、考試、AI 輔助的使用痛點。 | 0.2778% | `PASS` | `WEBSITE_REQUIREMENTS.md` | 歸納四大痛點：死背不求甚解、版型跑位扣重分、AI 破壞思考、多平台切換疲勞。 |
| `P03-MKT-003` | 分析競品及替代方案。 | 0.2778% | `PASS` | `W1B2_MARKET_AND_PRODUCT_STRATEGY.md` | 深度比對阿摩線上測驗、PaGamO、均一教育平台、傳統參考書之長短處。 |
| `P03-MKT-004` | 建立產品價值主張與差異化。 | 0.2778% | `PASS` | `HomePage.tsx` | 確立「檢定雙軌 + AI 4 階鷹架 + 離線沙盒」三大無可取代之護城河。 |
| `P03-MKT-005` | 將功能分為 MVP、第二版、長期規劃。 | 0.2778% | `PASS` | `WAVE1_EXECUTION_PLAN.md` | 明確分流：MVP 專注丙級 17300 全套；第二版擴充跨班級；長期規劃乙級。 |
| `P03-MKT-006` | 定義成功指標：完成率、持續度、錯題改善、教師採用。 | 0.2778% | `PASS` | `learningTelemetry.ts` | 建立 7 大指標埋點規格：錯題翻轉率、術科通關率、每日持續登入率等。 |
| `P03-MKT-007` | 評估免費方案限制、雲端服務限制、AI API 費用成本。 | 0.2778% | `PASS` | `aiFallbackEngine.ts` | 嚴格執行「本機規則引擎優先、遠端 API 兜底」，確保零破產運維成本。 |
| `P03-MKT-008` | 建立功能風險清單與依賴關係。 | 0.2778% | `PASS` | `MASTER_CROSS_PHASE_DEPENDENCY_MAP.md` | 跨 20 階段資料相依與權限邊界完整矩陣化。 |
| `P03-MKT-009` | 確認不使用未經授權教材或未核實題目。 | 0.2778% | `PASS` | `officialTheoryQuestionBank.json` | 題目 100% 來自勞動部勞動力發展署公佈之現行技術士檢定大綱。 |

---

### Phase 4: 網站規劃與完整需求規格 (權重 3.5%，共 10 項)

| 正式 UID | 原始工作項目規格重點 | 權重 | 狀態 | 驗證證據 / 檔案路徑 | Batch 2 實質處理成果 |
| :--- | :--- | :---: | :---: | :--- | :--- |
| `P04-REQ-001` | 建立五層系統 Sitemap 與頁面清單。 | 0.3500% | `PASS` | `App.tsx`, 27 個實體頁面 | 建立 L1～L5 完整的 27 個頁面清冊與路由導航清單。 |
| `P04-REQ-002` | 建立訪客、學生、教師、平台管理員、系統管理者角色矩陣。 | 0.3500% | `PASS` | `PERMISSION_MATRIX.md`, `rbac-workflow.test.ts` | 5 大角色矩陣與 17 項 RBAC 自動化測試全數覆蓋。 |
| `P04-REQ-003` | 定義各角色登入後預設入口與跨層導覽規則。 | 0.3500% | `PASS` | `ProtectedRoute.tsx`, `NavigationContext.tsx` | 依登入角色自動分流（學生至 Level 2、教師至 Level 3、管理至 Level 4/5）。 |
| `P04-REQ-004` | 繪製註冊、登入、教師審核、加入班級、練習、考試流程。 | 0.3500% | `PASS` | `auth-lifecycle.test.ts` | 認證生命週期、CSRF 防護與 8 碼班級代碼加入流程通過驗證。 |
| `P04-REQ-005` | 繪製平台管理與系統監控的獨立流程。 | 0.3500% | `PASS` | `SystemOpsDashboardPage.tsx` | L4（內容題庫與審核）與 L5（容器監控與脫敏日誌）實體架構隔離。 |
| `P04-REQ-006` | 定義題庫、課程、遊戲、公告、檔案與使用者資料需求。 | 0.3500% | `PASS` | `schema.prisma` | 定義 User, Classroom, Question, ExamResult 等正規實體模型。 |
| `P04-REQ-007` | 定義訪客／會員功能比較及每項功能真實狀態。 | 0.3500% | `PASS` | `MembershipComparison.tsx` | 明確標示訪客離線體驗範圍與正式會員雲端進度同步權限。 |
| `P04-REQ-008` | 規劃公開網站頁面、FAQ、聯絡、SEO 與法律頁面。 | 0.3500% | `PASS` | `LegalNoticePage.tsx`, `useRouteSeo.ts` | 服務條款、隱私權政策、AI 倫理聲明與動態 SEO Meta 標籤完備。 |
| `P04-REQ-009` | 定義個資、未成年人資料、Cookie、資料保存與刪除規則。 | 0.3500% | `PASS` | `LegalNoticePage.tsx`, `audit-redaction.test.ts` | 嚴格符合台灣個人資料保護法，敏感日誌自動脫敏遮蔽。 |
| `P04-REQ-010` | 建立需求追蹤矩陣，讓每項需求連到頁面、API、資料表與測試案例。 | 0.3500% | `PASS` | `W1B2_WEBSITE_REQUIREMENTS_AUDIT.md` | 完成需求至頁面路由、元件、API 端點與測試套件之四維追蹤表。 |
