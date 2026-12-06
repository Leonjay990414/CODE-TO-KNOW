# 碼上學｜CODE TO KNOW P01–P20 全階段整合演進路線圖（CTK_PLATFORM_IMPLEMENTATION_ROADMAP）

- **日期**：2026-12-06
- **最高紀律**：
  1. 嚴格保留既有 20 個正式階段（**P01～P20**，合計權重 100.0%、226 UIDs），**絕不新增 P21 或其他自創階段**。
  2. 依據 `PROJECT_20_PHASE_KNOWLEDGE_BASE.md`（Rank 1 總綱基準），嚴格維持 **P08 = 技術選型與系統架構設計**，並如實備註早期 `MASTER_20_PHASE_REORGANIZATION_PLAN.md`（Wave 0 草稿）曾將 P08 誤標為「班級管理」、P12 誤標為「雲端程式碼編輯器」等歷史名稱分歧（不覆蓋原檔案）。
  3. 不自行虛構進度百分比，真實功能狀態以程式碼與測試證據判定（見 [CTK_PLATFORM_FEATURE_INVENTORY.md](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/architecture/CTK_PLATFORM_FEATURE_INVENTORY.md)）。

---

## 一、P01～P20 完整權威規劃、五大部分歸屬與現況對照

原架構劃分為五大部分（每部分 4 階段）：**一、品牌產品 (P01–P04)**、**二、專案設計基礎 (P05–P08)**、**三、核心技術智慧服務 (P09–P12)**、**四、學習與管理系統 (P13–P16)**、**五、推廣測試營運 (P17–P20)**。

| 階段 | 正式名稱（Rank 1 總綱基準） | 歷史文件別名分歧記錄 | 權重 | 工作範圍與核心交付 | 前置依賴 | 驗收條件（必須全數實證） | 目前整體狀態 |
| :---: | :--- | :--- | :---: | :--- | :---: | :--- | :---: |
| **P01** | **品牌定位與品牌策略** | (Wave 0: 專案架構與品牌定位) | 2.5% | 品牌識別「碼上學｜CODE TO KNOW」、教學使命、目標客群定義、移除舊 CodeSolv / CHUANG | 無 | 品牌規範定稿、`AGENTS.md`/`BRAND_GUIDELINES.md` 對齊 | **PASS** |
| **P02** | **品牌識別與視覺系統** | (Wave 0: 訪客首頁與資訊架構) | 3.0% | 暖象牙白＋霧灰藍＋香檳金 Design System、Logo SVG、Noto Sans TC / Inter 字體規範 | P01 | `DESIGN.md`、`public/images/logo/*` 與全站視覺一致 | **PASS** |
| **P03** | **市場研究與產品策略** | (Wave 0: 學生學習中心與進度追蹤) | 2.5% | 技職考照需求分析、MVP 與多領域擴充藍圖 | P01 | 產品策略文件與階段優先級定義完整 | **PASS** |
| **P04** | **網站規劃與完整需求規格** | (Wave 0: 資料庫與後端基礎架構) | 3.5% | 五層網站資訊架構、FRS、法律/隱私/AI 倫理規格 | P02, P03 | 完整架構規格書、使用條款與隱私權政策頁上線 | **PASS** |
| **P05** | **專案管理與開發環境建置** | (Wave 0: 資安架構與驗證授權防護) | 3.5% | Git `main`/`develop` 雙軌、前後端獨立目錄、Docker Staging 備份／遷移工具鏈 | P04 | 前後端建置 0 錯、Vite Port 3000 統一、環境隔離完成 | **PASS** |
| **P06** | **Antigravity Rules 與 Skills 建置** | (Wave 0: MCP 工具鏈與外部服務整合) | 3.0% | `.agents/rules/`、Skills、工程品質與安全守則 | P05 | Rules 與 Skills 完整可用於稽核與開發 | **PASS** |
| **P07** | **UI/UX 與互動體驗設計** | (Wave 0: 使用者認證與權限管理) | 5.0% | 桌面／平板／手機 RWD、載入／空值／錯誤狀態、動態體驗與無障礙設計 | P02, P04 | RWD 跨裝置無水平溢位、核心頁可用性驗證通過 | **PARTIAL**（術科雙套入口與部分提示文案須統一） |
| **P08** | **技術選型與系統架構設計** | *(歷史誤標：班級管理實屬 P15)* | 4.5% | React 18+Vite、Express+Prisma+PostgreSQL、Cookie Session+CSRF+RBAC+IDOR+GAS 架構決策 | P04, P05, P06 | 前後端資料流與 50 Model Schema 架構一致、無未隔離密鑰 | **PASS** |
| **P09** | **資料庫、帳號與權限系統** | (Wave 0: 學科題庫與模擬測驗系統) | 8.5% | 50 Models + 7 Migrations、HttpOnly Session、CSRF、RBAC/SoD、605+519 題庫／80 題模考／錯題狀態機 | P08 | 49 離線測試檔 (589 項) 全綠、Staging RLS 同步完成 | **PARTIAL**（`ADMIN` vs `PLATFORM_ADMIN` 單向權限待鎖緊；Staging #6/#7 待執） |
| **P10** | **官方電子郵件與通知系統** | (Wave 0: 術科 104301~104305 學習系統) | 3.5% | `CTK-EMAIL-01` Outbox 佇列、8 模板、GAS HMAC Relay、`codetoknow.notification@gmail.com`、Fail-Closed | P09 | 7 郵件測試檔 (71 項) PASS + 遠端 `--probe-gas` 10/10 PASS + 受控實信收件 | **NEEDS USER ACTION**（雲端 GAS 部署與 Render Env 待人工操作） |
| **P11** | **AI 智慧教學與分析系統** | (Wave 0: AI 助教與智慧學習輔助) | 6.0% | 確定性弱點診斷 (`StudentWeaknessAnalysis`) 與 AI Coach 4 階鷹架輔導、安全防護網 | P08, P09, P13 | 弱點診斷已 PASS；AI Coach 須接通 DB `AIChatSession`/`Message` 與題庫／沙盒上下文 | **PARTIAL**（弱點診斷 PASS；對話尚為前端規則原型） |
| **P12** | **公開品牌網站開發** | (Wave 0: 雲端程式碼編輯器與執行環境) | 6.5% | Layer 1 首頁、證照介紹、17300 示範、系統公告、法律條款、FAQ、註冊／教師申請入口 | P02, P07, P09 | L1 無後台／個資洩漏、Core Web Vitals／SEO 與 FAQ 齊備 | **PARTIAL**（欠獨立 FAQ 頁面） |
| **P13** | **學生學習平台開發** | (Wave 0: 即時協作與互動功能) | 10.0% | Layer 2 儀表板、605+519 學科、80 題模考、2連對 `MASTERED`、五大術科資源庫 (PDF/MP3/熱區/沙盒)、筆記收藏 | P09, P10, P12 | 學科／術科／筆記／收藏／作業全數經真實 API 持久化 PostgreSQL | **PARTIAL**（術科雙軌分裂＋筆記收藏僅 `localStorage`＋`TheoryPractice` 錯題半套） |
| **P14** | **互動遊戲與遊戲化學習系統** | (Wave 0: 學習遊戲化與激勵機制) | 7.0% | 5 款程式學習遊戲、XP／徽章／連勝／每日任務、班級挑戰／排行榜與管理參數連動 | P07, P13 | 遊戲紀錄、徽章與任務跨裝置寫入 DB 並連動教師指派與管理參數 | **PARTIAL**（遊戲前端完整但 100% 存 `localStorage`，無排行榜與 DB 連動） |
| **P15** | **教師管理平台開發** | (Wave 0: 多媒體與互動教材開發) | 7.5% | Layer 3 教師申請／補件／審核紀錄、班級管理、作業、班級公告、自訂題庫／試卷、即時考試監控、班級熱區、AI 權限 | P09, P10, P13 | 班級與資源複核 PASS；須補班級公告/自訂考/即時監控/班級熱區/AI 權限 | **PARTIAL** |
| **P16** | **平台管理員與系統營運後台** | (Wave 0: 系統管理與營運監控) | 7.0% | Layer 4 (`#admin*` 業務治理／教師審核) ＋ Layer 5 (Health/DB/SecurityEvent/SystemAlert/AI/Email 監控) | P09, P10, P15 | 前後端嚴格隔離、SoD 通過 Chromium E2E；廢棄重複 `#ops` 頁面並補齊 APM 與申請撤銷 | **PARTIAL**（本機完成，Staging API 待更新，#ops 舊頁待收斂） |
| **P17** | **品牌行銷與數位媒體中心** | (Wave 0: 行銷素材與推廣準備) | 2.5% | SEO / OG / JSON-LD 結構化資料、公開推廣與活動內容模組 | P01, P12 | 公開頁面 OG/Schema 完整、無過時品牌資訊 | **PARTIAL** |
| **P18** | **系統測試、品質控管與資安檢查** | (Wave 0: SEO 與社群分享機制) | 6.5% | Vitest 單元／整合、RBAC/CSRF/IDOR 測試、Chromium E2E、真實 Staging DB 整合測試 | P13–P16 | 離線 589 項已綠；Staging DB 真實連線整合測試＋E2E 納入常態回歸 | **PARTIAL**（本地無測試庫故 `*.db.test.ts` 須補齊環境實跑） |
| **P19** | **正式部署與公開上線** | (Wave 0: 系統測試與品質保證) | 5.0% | Render Staging 前後端同版上線、Supabase Migration #6/#7＋Storage、GAS Live Probe 10/10、Production 審核上線 | P10, P16, P18 | Staging 線上全端驗收 PASS → 經授權簽核後再考慮 `main`/Production | **BLOCKED / NEEDS USER ACTION** |
| **P20** | **品牌營運、系統維護與長期發展** | (Wave 0: 正式部署與公開上線) | 2.5% | 定期備份／還原演練記錄、版本追蹤、多證照擴展（11900/17200/AI）、Tauri 桌面監考評估 | P19 | `BackupRecord`/`DeploymentLog` 可於 L5 查詢且多證照資料驅動就緒 | **PARTIAL** |

---

## 二、依賴驅動後續落地開發波次（從收斂止血到完整上線）

為避免重複開發與資源浪費，後續開發必須依循下列 4 個清晰順序執行：

### Wave R1｜立即可執行的雲端 Staging 同步與人工授權解除（P10, P19）
1. **優先級：P0（阻斷中）**
2. **目標**：解除 Staging 前後端不一致（Web 已含新版、API 仍為 `3ddd7ff`）與 GAS 遠端未知狀態。
3. **動作**：依 [CTK_STAGING_DEPLOYMENT_2026-12-06.md](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/reports/CTK_STAGING_DEPLOYMENT_2026-12-06.md) 完成 Staging DB 備份、`prisma migrate deploy` (#6+#7)、Bucket/RLS SQL、`seed:resources:staging`、GAS 5 檔新部署、Render Staging API/Web 同 SHA 重部署與 Live `--probe-gas` 10/10 PASS。

### Wave R2｜去重、修正衝突與安全細化（P07, P09, P13, P16）
1. **優先級：P0**
2. **依賴**：無外部阻塞，隨時可修程式碼。
3. **工作**：
   - **安全強化**：修正 `authorize.ts` `expandCompatibleRoles()` 為單向繼承（`PLATFORM_ADMIN` -> `ADMIN`），確保角色授權與系統設定真正鎖死於 `PLATFORM_ADMIN`。
   - **架構去重**：廢除重複的 `SystemOpsDashboardPage.tsx`（將 `#ops` 重導至 `#admin/system`）；清理 `AdminDashboardPage.tsx` 內 4 塊死碼 JSX 及錯誤文案「單選 525 + 複選 80」；將 `StudentClassJoinModal` 過時 Mock 文案與 6 碼文檔統一。
   - **術科名稱與資料收斂**：修復 `practicalTaskCodeMap.ts` T2–T5 名稱衝突與清除 `practicalTasksData.ts` 殘留之「台灣美食精緻巡禮」範本；合併 `practicalTeachingModules.ts` (13 步) 與 `unifiedPracticalCurriculumData.ts` (71 步) 並統一由 `#student/practical`／`/api/practical-tasks/*` 保存進度與沙盒程式；補齊 `TheoryPracticePage` 直接串接 `wrongQuestionApi.practiceReview`。
   - **L1 補齊**：新增公開 FAQ 頁面與資料結構；L4 補齊教師資格申請單「撤銷狀態 (`REVOKED`)」與對應審核紀錄。

### Wave R3｜學生端雲端持久化、遊戲化接通與 AI 上下文實作（P11, P13, P14）
1. **優先級：P1**
2. **依賴**：R1 + R2。
3. **工作**：
   - **個人學習管理 API**：實作 `/api/student/bookmarks`（接通既有 `QuestionBookmark`）、筆記與教材收藏表。
   - **遊戲化 DB 閉環**：新增 `GameProfile`、`GameScoreRecord`、`AchievementBadge`、`DailyQuestProgress` 資料表與 `/api/games/*`（含班級安全排行榜），並將管理員遊戲設定存至 `SystemSetting`、教師遊戲任務指派接通 DB。
   - **AI Coach 實作落地**：實作 `/api/ai/sessions*` 接通既有 `AIChatSession`/`AIChatMessage`；於 UI 與後端同時掛載已寫好的 `aiSafetyFilter.ts` 與 `codeLintRuleEngine.ts`，注入題目解析／錯題與沙盒代碼評測結果，實現有真實上下文的 **進階離線規則輔導 (`OFFLINE_RULES`)** 並為未來 LLM API 預留標準 Adapter。

### Wave R4｜教師教學後台進階閉環與營運可觀測性（P15, P16, P20）
1. **優先級：P1–P2**
2. **依賴**：R2 + R3。
3. **工作**：
   - **教師 L3 完備**：新增教師班級公告 API (`ClassAnnouncement`)、對教師開放所屬班級錯題熱區圖 (`/api/classrooms/:id/hotspots`)、教師自訂題庫／試卷 (`Question.creatorId` / `ExamPaper.classId`)、課堂即時考試監控 (`ExamAttemptProgress`／切窗異常事件) 與班級 AI 助教提示權限設定。
   - **營運 L5 完備**：新增 API 效能／錯誤率 APM 中介層彙總、429 Rate Limit 寫入 `SecurityEvent`、自動化週期巡檢產生 `SystemAlert`、`BackupRecord`/`DeploymentLog` 表與 L5 檢視面板，並於前台 `App` 消費 `maintenance_notice` 設定。
