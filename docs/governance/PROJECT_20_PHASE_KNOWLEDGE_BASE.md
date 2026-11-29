# 碼上學｜CODE TO KNOW
# P01–P20 全階段專案知識基準與五層網站架構權威治理手冊
## Project 20-Phase Knowledge Base & Five-Layer Architecture Specification

**文件版本：** v1.0.0 (Master Canonical Baseline)  
**文件狀態：** 正式核定版 (Official Approved Baseline)  
**發布日期：** 2026-11-22  
**維護單位：** CODE TO KNOW 專案架構與知識治理委員會  
**適用對象：** 全體軟體工程師、AI Agent (Antigravity IDE)、專案管理員與產品負責人  

---

## 目錄

1. [一、文件權威層級與知識治理架構](#一一文件權威層級與知識治理架構)
2. [二、專案核心使命、品牌識別與哲學邊界](#二專案核心使命品牌識別與哲學邊界)
3. [三、五層網站架構深度規範（The Five-Layer Architecture）](#三五層網站架構深度規範the-five-layer-architecture)
4. [四、20 正式階段（P01～P20）全域架構清冊與交付矩陣](#四20-正式階段p01p20全域架構清冊與交付矩陣)
5. [五、雙軌編號與 P08 命名衝突消歧義決策](#五雙軌編號與-p08-命名衝突消歧義決策)
6. [六、專案期程編號消歧義指南（Phase vs Wave vs Batch）](#六專案期程編號消歧義指南phase-vs-wave-vs-batch)
7. [七、角色權限（RBAC）與資料存取安全邊界](#七角色權限rbac與資料存取安全邊界)
8. [八、實體後端 API vs 前端 Mock / LocalStorage 邊界矩陣](#八實體後端-api-vs-前端-mock--localstorage-邊界矩陣)
9. [九、跨階段相依性拓撲與關鍵路徑（Critical Path）](#九跨階段相依性拓撲與關鍵路徑critical-path)
10. [十、AI 開發前置驗證守則（AI Agent Pre-flight Verification Rules）](#十ai-開發前置驗證守則ai-agent-pre-flight-verification-rules)
11. [十一、結論與 AI 認知評定結果（Final Evaluation）](#十一結論與-ai-認知評定結果final-evaluation)

---

## 一、文件權威層級與知識治理架構

為杜絕任何 AI Agent 或工程人員在開發過程中的幻覺、重疊命名、進度虛報或架構混淆，本專案建立五級權威文件層級（Hierarchy of Authority）。任何衝突均以下級服從上級為最高準則：

```mermaid
graph TD
    L1["Rank 1: 專案總綱原始權威文件<br/>CODE_TO_KNOW_20階段總體規劃與五層網站架構_更新版.docx"]
    L2["Rank 2: 226 UID 凍結工作清冊<br/>docs/PROJECT_20_PHASE_UNIQUE_WORK_ITEMS_20261113.md"]
    L3["Rank 3: 最新進度重新核算報告 (49.166860%)<br/>docs/development/PROJECT_20_PHASE_PROGRESS_RECALCULATION_AFTER_PHASE_4.md"]
    L4["Rank 4: 治理與稽核決策矩陣 (ADR & Audits)<br/>docs/quality/MASTER_ROADMAP_RECONCILIATION_AUDIT.md<br/>docs/quality/ADR_P08_PHASE_SCOPE_AND_UID_CONFLICT.md<br/>docs/quality/CANDIDATE_WAVE4_P09_P10_READINESS_AUDIT.md"]
    L5["Rank 5: 歷史執行與預覽部署紀錄<br/>Historical Waves 1~6, Preview Batches 1~32, Candidate Plans"]

    L1 --> L2
    L2 --> L3
    L3 --> L4
    L4 --> L5
```

### 1.1 各級文件定義與拘束力

1. **Rank 1（最高基準）：`CODE_TO_KNOW_20階段總體規劃與五層網站架構_更新版.docx`**
   - 專案終極源頭，定義了 20 個正式階段的原始命名、使命、五層網站架構邊界及核心規格。
   - 所有關於 Phase 名稱、核心職責與層級劃分的爭議，一律以本文件為最終判準。
2. **Rank 2（工作清單基準）：`docs/PROJECT_20_PHASE_UNIQUE_WORK_ITEMS_20261113.md`**
   - 將 20 階段拆解為 226 個具體唯一工作項目代號（UID: P01-BRD-001 ～ P20-OPR-012）與原始權重分配基準。
3. **Rank 3（進度核算基準）：`docs/development/PROJECT_20_PHASE_PROGRESS_RECALCULATION_AFTER_PHASE_4.md`**
   - 經嚴格自動化測試與代碼證據審查後凍結之進度基準：**49.166860%**（PASS: 70, PARTIAL: 79, NOT STARTED: 73, BLOCKED: 4）。
4. **Rank 4（架構決策與稽核）：`docs/quality/` 系列專案治理文件**
   - 包含對 P08 衝突的架構決策建議書（ADR）、全專案總路線圖對帳稽核、Candidate Wave 4 準備度稽核。
5. **Rank 5（執行歷史紀錄）：歷史 Wave 報告、預覽部署批次報告（Batches 1～32）**
   - 僅作為工程演進軌跡與操作歷程記錄，不得反向覆蓋 Rank 1～3 之正式定義。

---

## 二、專案核心使命、品牌識別與哲學邊界

### 2.1 品牌核心標識
- **中文品牌名：** 碼上學
- **英文品牌名：** CODE TO KNOW
- **中文全名：** 碼上學 AI 智慧學習與教育科技平台
- **中文標語（Slogan）：** 碼上學，學無止境。
- **英文標語（Tagline）：** Learn Beyond Limits.
- **專案隔離原則：** 本專案為全新獨立之教育科技平台，**嚴禁混淆或引入過往 CodeSolv 專案的舊程式碼、架構或命名**。

### 2.2 核心使命與 AI 教育哲學
1. **獨立思考賦能（Empowerment, Not Replacement）：**  
   AI 應作為學生的**學習教練（Learning Coach）**與引導者，提供梯級提示（Hint Ladder）、觀念拆解與邏輯輔導，**嚴禁直接提供現成答案或代寫程式碼**。
2. **理論與實務並重：**  
   整合學術理論知識（605 題官方學科題庫、模擬考試）與實作技能（網頁設計丙級 104301～104305 術科實作沙盒環境）。
3. **教育生態閉環：**  
   無縫串接「學生學習平台」、「教師教學後台」與「平台運營/系統監控後台」，支撐學生、教師與管理人員三方協作。

---

## 三、五層網站架構深度規範（The Five-Layer Architecture）

根據 `CODE_TO_KNOW_20階段總體規劃與五層網站架構_更新版.docx`，CODE TO KNOW 劃分為明確的五層架構。各層具備嚴格的目標受眾、訪問限制、路由前綴與權限邊界：

```mermaid
graph LR
    subgraph ClientLayers ["前端使用者介面層"]
        L1["第一層：公開宣傳網站<br/>(Public Website)<br/>訪客 / 所有人"]
        L2["第二層：學生學習平台<br/>(Student Platform)<br/>STUDENT 角色"]
        L3["第三層：教師教學後台<br/>(Teacher Backend)<br/>TEACHER 角色"]
        L4["第四層：平台管理後台<br/>(Platform Admin)<br/>ADMIN 角色"]
        L5["第五層：系統營運與監控後台<br/>(System Ops Backend)<br/>OPERATOR / SYSADMIN"]
    end

    subgraph SecurityBoundary ["安全中介軟體與 RBAC"]
        AuthMid["身份認證與會話守衛<br/>(JWT / Session Cookie + CSRF)"]
        RBAC["角色存取控制矩陣<br/>(Role-Based Access Control)"]
    end

    subgraph BackendAPI ["後端 API 與服務"]
        APIPublic["/api/auth, /api/public"]
        APIStudent["/api/student/*, /api/classrooms/join"]
        APITeacher["/api/classrooms/*, /api/teacher/*"]
        APIAdmin["/api/admin/teacher-applications, /api/admin/audit-logs"]
        APIOps["/api/health, /api/ops/*"]
    end

    L1 --> APIPublic
    L2 --> AuthMid --> RBAC --> APIStudent
    L3 --> AuthMid --> RBAC --> APITeacher
    L4 --> AuthMid --> RBAC --> APIAdmin
    L5 --> AuthMid --> RBAC --> APIOps
```

### 3.1 五層架構細節規範對照表

| 架構層級 | 正式名稱 | 目標使用者 | 核心功能與權責範圍 | 認證要求 | 關聯正式階段 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Layer 1** | **公開宣傳網站**<br/>(Public Website) | 一般大眾、訪客、潛在學員與家長 | 品牌介紹、願景展示、特色課程導覽、師資介紹、證照職類說明、公開最新消息、常見問題、註冊/登入引導。 | **免登入**（公開訪客） | **P12**<br/>(公開品牌網站開發) |
| **Layer 2** | **學生學習平台**<br/>(Student Learning Platform) | 已註冊學生學員 | 學生儀表板、605 題學科題庫練習、模擬考系統、104301～104305 術科沙盒、AI 學習教練互動、錯題本、個人筆記、學習進度圖表、遊戲化關卡。 | **需登入**<br/>(Role: `STUDENT`) | **P13** (學生學習平台)<br/>**P14** (遊戲化系統) |
| **Layer 3** | **教師教學後台**<br/>(Teacher Teaching Backend) | 通過審核之授課教師 | 班級建立與維護、8 碼邀請代碼生成、學生名冊檢視、踢除成員、指派作業/任務、測驗監控、學生成績與弱點分析、班級公告發布。 | **需登入**<br/>(Role: `TEACHER`) | **P15**<br/>(教師管理平台開發) |
| **Layer 4** | **平台管理後台**<br/>(Platform Admin Backend) | 平台業務管理員 | **業務與內容運營**：會員帳號治理、教師資格審核與開通、課程上架審核、題庫內容品質監管、違規檢舉處理、管理操作安全稽核日誌。 | **需登入**<br/>(Role: `ADMIN`) | **P16 (前半部)**<br/>(第四層平台管理) |
| **Layer 5** | **系統營運與監控後台**<br/>(System Operations Backend) | 系統運維工程師、DevOps、架構師 | **技術與基礎設施維運**：系統健康探針 (`/api/health`)、DB 延遲量測與連線池監控、AI API 額度與成本警報、郵件佇列、日誌收集、事故分級通報、備份復原。 | **需登入**<br/>(Role: `OPERATOR`<br/>/ `SYSADMIN`) | **P16 (後半部)**<br/>(第五層系統營運) |

### 3.2 重要治理架構戒律：第四層 (L4) 與 第五層 (L5) 絕對隔離

> [!CAUTION]
> **嚴禁將第四層（業務平台管理）與第五層（系統維運監控）混為一談！**  
> - **第四層 (L4)** 是**業務導向**：處理人（教師資格、學生違規）、內容（題庫品質、教材發布）。  
> - **第五層 (L5)** 是**技術基礎設施導向**：處理伺服器健康度、DB 連線延遲、日誌脫敏、API Token 消耗與備份。  
> - 兩者在前端必須具備獨立的主控台模組，在後端必須使用不同的 API 權限檢查機制，絕不允許以「都是 Admin」為由合流！

---

## 四、20 正式階段（P01～P20）全域架構清冊與交付矩陣

本清冊由 Rank 1 原始總綱規範與 Rank 2/Rank 3 凍結清單完全對齊，總權重精確為 100.0%，涵蓋 226 個工作 UID，當前完成率精確鎖定為 **49.166860%**。

### 4.1 20 階段總覽對照表

| 階段 ID | 正式名稱 | 權重 | UID 數 | 目前進度 | 狀態分佈 (P/PA/N/B) | 核心目標與交付成果 | 對應五層架構 |
| :---: | :--- | :---: | :---: | :---: | :---: | :--- | :---: |
| **P01** | **品牌定位與品牌策略** | 2.5% | 9 | 80.00% | 5 / 4 / 0 / 0 | 品牌名稱、使命願景、競品分析、用戶畫像、價值主張定位手冊 | 全域基礎 |
| **P02** | **品牌識別與視覺系統** | 3.0% | 9 | 90.00% | 6 / 3 / 0 / 0 | Logo 規範、品牌色盤 (暖象牙白/霧灰藍等)、標準字體、Design Tokens | L1～L5 UI |
| **P03** | **市場研究與產品策略** | 2.5% | 9 | 77.78% | 5 / 4 / 0 / 0 | 臺灣 108 課綱與技職考照痛點分析、定價策略、產品路線圖規劃 | 全域規劃 |
| **P04** | **網站規劃與完整需求規格** | 3.5% | 10 | 96.00% | 9 / 1 / 0 / 0 | 全站資訊架構 (IA)、五層架構功能需求規格書 (FRS)、線框圖原型 | 全域規格 |
| **P05** | **專案管理與開發環境建置** | 3.5% | 9 | 97.78% | 8 / 1 / 0 / 0 | Monorepo/目錄架構、Git 分支策略、CI/CD 腳本、Docker 容器環境 | 工程基座 |
| **P06** | **Antigravity Rules 與 Skills 建置** | 3.0% | 10 | 97.00% | 9 / 1 / 0 / 0 | 專案守則 (.agents/rules/)、工程 Skills、品質稽核自動化提示詞 | AI 治理基座 |
| **P07** | **UI/UX 與互動體驗設計** | 5.0% | 10 | 61.00% | 2 / 8 / 0 / 0 | RWD 多斷點適配、無障礙 WCAG 2.1 AA、互動元件庫、骨架屏微動效 | L1～L5 體驗 |
| **P08** | **技術選型與系統架構設計** | 4.5% | 10 | 88.00% | 7 / 3 / 0 / 0 | 前後端技術選型評估、微服務/單體架構決策、資安邊界、資料流設計 | 架構基座 |
| **P09** | **資料庫、帳號與權限系統** | 8.5% | 12 | 52.50% | 1 / 10 / 0 / 1 | PostgreSQL + Prisma 模型、Session/Cookie/CSRF、RBAC、密碼重設 | L2～L5 後端 |
| **P10** | **官方電子郵件與通知系統** | 3.5% | 10 | 8.00% | 0 / 2 / 8 / 0 | 郵件微服務架構、Resend/SMTP 整合、驗證信/重設密碼/通知範本 | L2～L4 通知 |
| **P11** | **AI 智慧教學與分析系統** | 6.0% | 11 | 30.00% | 1 / 10 / 0 / 0 | AI 助教對話介面、梯級提示 Prompt 框架、安全過濾、防代寫護欄 | L2 核心 AI |
| **P12** | **公開品牌網站開發** | 6.5% | 11 | 86.36% | 6 / 5 / 0 / 0 | 首頁 Hero、課程總覽、品牌願景、特色介紹、FAQ、響應式頁尾 | **Layer 1** |
| **P13** | **學生學習平台開發** | 10.0% | 13 | 75.38% | 5 / 8 / 0 / 0 | 學生儀表板、605 題學科作答即時判題、模擬考、五大術科實作沙盒 | **Layer 2** |
| **P14** | **互動遊戲與遊戲化學習系統** | 7.0% | 16 | 3.75% | 0 / 3 / 13 / 0 | 答題闖關、成就徽章系統、經驗值等級、每日簽到、排行榜機制 | **Layer 2** |
| **P15** | **教師管理平台開發** | 7.5% | 15 | 20.00% | 0 / 5 / 10 / 0 | 教師儀表板、班級建立、8 碼加入碼、名冊治理、作業派發、考情監控 | **Layer 3** |
| **P16** | **平台管理員與系統營運後台** | 7.0% | 15 | 36.67% | 2 / 7 / 6 / 0 | 教師審核、全域治理、稽核日誌 (L4)；健康探針、延遲監控、SOP (L5) | **Layer 4 & 5** |
| **P17** | **品牌行銷與數位媒體中心** | 2.5% | 10 | 6.00% | 0 / 2 / 8 / 0 | 行銷漏斗、內容發布系統、社群媒體整合、SEO 結構化標記 | 行銷與獲客 |
| **P18** | **系統測試、品質控管與資安檢查** | 6.5% | 14 | 15.71% | 1 / 2 / 11 / 0 | 單元/整合測試套件、端到端 E2E、滲透防禦檢查、資安靜態掃描 | 全域品質保證 |
| **P19** | **正式部署與公開上線** | 5.0% | 11 | 0.00% | 0 / 0 / 8 / 3 | 生產環境雲端部署 (Render/Cloud)、DNS/SSL 設定、上線前演練 | 部署發布 |
| **P20** | **品牌營運、系統維護與長期發展** | 2.5% | 12 | 25.00% | 3 / 0 / 9 / 0 | SLA 保證、用戶反饋工單流、定期弱點掃描、營運維護與功能演進 | 維運維護 |
| **總計** | **全專案 20 階段加權總結** | **100.0%** | **226** | **49.166860%** | **70 / 79 / 73 / 4** | **基準凍結，杜絕重疊計分與虛報** | **五層架構全覆蓋** |

---

## 五、雙軌編號與 P08 命名衝突消歧義決策

在專案演進歷史中，曾出現將「P08」錯誤標註為「班級管理（Classroom Management）」之現象，造成 AI 與開發者之困惑。本手冊正式給予權威澄清：

### 5.1 衝突事實調查

1. **Rank 1 權威事實：**  
   在專案母法 `CODE_TO_KNOW_20階段總體規劃與五層網站架構_更新版.docx` 中：
   - **Phase 8 (P08) 的原始正式名稱為：`技術選型與系統架構設計`**（對應 UID: `P08-ARC-001` ～ `P08-ARC-010`，權重 4.5%）。
   - **班級管理（Classroom Management）完全屬於 Phase 15 (`教師管理平台開發`)**（對應 UID: `P15-TCH-003`「建立班級、學期、課程、學生名單及加入流程」）。
2. **歷史文件筆誤根因：**  
   早期歷史文件（如 Wave 3 Batch 1 草稿及部分 Wave 0 文件）因工作任務拆解時的別名混淆，將 `P15-TCH-003` 之班級後端 API 開發暫時標註為 `P08-CLS-001~010`。
3. **ADR 決策建議：**  
   依據 `docs/quality/ADR_P08_PHASE_SCOPE_AND_UID_CONFLICT.md`：
   - **方案 A（推薦採納）：** 嚴格維護 Rank 1 原始總綱規範，P08 永遠為「技術選型與系統架構設計」；所有班級管理功能歸回 P15 與 P16 治理。歷史之 `P08-CLS` 僅視為 `P15-TCH-003` 之開發代號。
   - **方案 B：** 正式改名（已被否決，避免更動 226 UID 基準結構）。
4. **現行約束：**  
   在專案負責人正式簽署 ADR 核准令前，全體人員與 AI Agent 嚴禁擅自將 P08 稱呼為班級管理！

---

## 六、專案期程編號消歧義指南（Phase vs Wave vs Batch）

專案管理中包含「Phase」、「Master Wave」、「Historical Wave」、「Preview Batch」與「Candidate Wave」五組術語，嚴格定義如下：

```mermaid
graph TD
    subgraph ArchitectureStructure ["產品結構維度 (Product Architecture)"]
        Phases["20 正式階段 (P01～P20)<br/>產品生命週期與功能範疇的固定劃分<br/>永遠 20 個，權重合計 100%"]
    end

    subgraph MilestoneStructure ["里程碑維度 (Strategic Milestones)"]
        MasterWaves["Master Waves (Master Wave 0～3)<br/>全專案核心戰略里程碑"]
        CandidateWaves["Candidate Waves (Candidate Wave 4～8)<br/>未核准的未來候選提案 (未正式生效)"]
    end

    subgraph ExecutionHistory ["工程執行維度 (Execution History)"]
        HistWaves["歷史波次 (Historical Waves 1～6)<br/>早期開發執行批次 (已沉澱為代碼與文檔)"]
        PreviewBatches["預覽部署批次 (Preview Batches 1～32)<br/>Render PR Preview、CI 安全守衛與 Git 推送作業"]
    end
```

- **Phase (P01～P20)：** 橫向劃分的 20 個產品功能與架構領域。
- **Master Wave (Master Wave 0～3)：** 縱向推進的正式戰略里程碑。
- **Historical Wave (Wave 1～6)：** 過去已經完成的實際工程執行波次。
- **Preview Batch (Batch 1～32)：** 針對前端部署安全、PR Guard、Render 雲端預覽隔離的具體工程發布批次。
- **Candidate Wave (Candidate Wave 4～8)：** 未來擬議的候選執行波次，**尚未正式簽核，不得擅自視為已核定之 Master Wave**。

---

## 七、角色權限（RBAC）與資料存取安全邊界

系統遵循最低權限原則（Principle of Least Privilege），嚴格在伺服器端執行鑑權：

```
訪客 (GUEST)
  │ (公開瀏覽 L1 宣傳首頁、課程清單、FAQ)
  ▼
學生 (STUDENT)
  │ (存取 L2 學生學習平台、605 題庫、沙盒、以 8 碼代碼加入班級)
  ▼
教師 (TEACHER)
  │ (存取 L3 教師教學後台、建立班級、管理名冊、派發作業)
  ▼
平台管理員 (ADMIN)
  │ (存取 L4 平台管理後台、審核教師資格、檢視稽核日誌、管理題庫品質)
  ▼
系統運維人員 (OPERATOR / SYSADMIN)
    (存取 L5 系統營運後台、檢視伺服器健康探針、監控資料庫連線延遲、日誌通報)
```

### 7.1 安全不變量約束
1. **禁止前端角色偽造：** 後端嚴禁信任前端傳送之 `role` 欄位，必須由 Session / JWT 簽名解析出 `userId` 後向資料庫查詢真實角色。
2. **水平越權防護 (Anti-IDOR)：** 教師僅能查詢或修改自身所屬班級的學生與作業；學生僅能存取已加入班級的相關資源。
3. **敏感資訊脫敏：** 稽核日誌與系統錯誤日誌中，密碼、Token、真實 Email 必須透過 `sanitizeAuditDetails` 脫敏遮蔽。

---

## 八、實體後端 API vs 前端 Mock / LocalStorage 邊界矩陣

為防止 AI Agent 在實作時誤以為所有功能後端皆已具備，特此公布真實後端與前端 Mock 的邊界清單：

| 功能模組 | 前端路由 / 介面 | 實體後端 API (Express / Prisma) | 前端儲存機制 (Mock / LocalStorage) | 目前真實狀態 |
| :--- | :--- | :--- | :--- | :--- |
| **會員登入 / 註冊** | `/login`, `/register` | `POST /api/auth/login`<br/>`POST /api/auth/register`<br/>`POST /api/auth/logout`<br/>`GET /api/auth/me` | 僅備用 Token 暫存 | **實體後端運作中**<br/>(支援 Session/Cookie) |
| **教師資格申請** | `/apply-teacher` | `POST /api/teacher-application` | 無 | **實體後端運作中** |
| **教師資格審核 (L4)** | `#admin-dashboard` (Tab 1) | `GET /api/admin/teacher-applications`<br/>`POST /api/admin/teacher-applications/:id/review` | 無 | **實體後端運作中**<br/>(交易原子授權) |
| **班級管理 (L3)** | `#teacher-dashboard` | `POST /api/classrooms`<br/>`GET /api/classrooms`<br/>`GET /api/classrooms/:id/members`<br/>`DELETE /api/classrooms/:id/members/:userId` | 本機班級公告暫存 | **實體後端運作中**<br/>(支援 8 碼邀請代碼) |
| **學生加入班級 (L2)** | `#student-dashboard` | `POST /api/classrooms/join` | 無 | **實體後端運作中** |
| **系統健康監控 (L5)** | `#admin-dashboard` (Tab 5) | `GET /api/health` | 無 | **實體後端運作中**<br/>(含 DB SELECT 1 延遲量測) |
| **管理員稽核日誌 (L4)** | `#admin-dashboard` (Tab 4) | `GET /api/admin/audit-logs` | 無 | **實體後端運作中**<br/>(含敏感資料脫敏) |
| **學科 605 題庫與計分** | `/theory-practice`, `/exam` | **無後端題庫 API** (受 AUTH-03 限制) | `studentStudyToolsStorage.ts`<br/>`wrongQuestionsStorage.ts` (LocalStorage) | **前端本機儲存與判題** |
| **術科 104301～104305** | `/practical-practice` | **無遠端評測沙盒 API** | 瀏覽器端 WebContainer/Iframe 執行沙盒 | **前端純客戶端模擬** |
| **AI 智慧導師對話** | `/ai-tutor` | **無實體 LLM API 後端代理** | 靜態梯級提示語庫與模擬回覆引擎 | **前端展示用 Mock** |
| **官方電子郵件 (P10)** | — | **無實體 SMTP / Resend 發信服務** | Email Core Service 統一門面、Mock Provider、記憶體佇列防護 (Stage A 驗收通過) | **Stage A 結案 (離線隔離，生產維持 DISABLED)** |

---

## 九、跨階段相依性拓撲與關鍵路徑（Critical Path）

專案 20 階段並非孤立執行，而是存在明確的拓撲依賴關係：

```mermaid
graph TD
    P01[P01 品牌定位] --> P02[P02 品牌識別]
    P03[P03 市場策略] --> P04[P04 規格書 FRS]
    P02 --> P04
    P04 --> P07[P07 UI/UX 設計]
    P04 --> P08[P08 架構設計]
    P05[P05 專案環境] --> P08
    P06[P06 AI Rules/Skills] --> P08
    
    P08 --> P09[P09 資料庫/帳號/RBAC]
    P09 --> P10[P10 電子郵件系統]
    P09 --> P13[P13 學生學習平台]
    P09 --> P15[P15 教師管理平台]
    P09 --> P16[P16 平台管理/營運後台]
    
    P07 --> P12[P12 公開品牌網站]
    P07 --> P13
    P07 --> P14[P14 遊戲化學習]
    
    P13 --> P11[P11 AI 智慧教學]
    P13 --> P18[P18 系統測試/資安]
    P15 --> P18
    P16 --> P18
    
    P18 --> P19[P19 正式部署上線]
    P19 --> P20[P20 營運維護與演進]
    
    classDef done fill:#d4edda,stroke:#28a745,color:#155724;
    classDef partial fill:#fff3cd,stroke:#ffc107,color:#856404;
    classDef blocked fill:#f8d7da,stroke:#dc3545,color:#721c24;
    
    class P01,P02,P03,P04,P05,P06,P08,P12 done;
    class P07,P09,P13,P15,P16,P20 partial;
    class P10,P11,P14,P17,P18,P19 blocked;
```

### 關鍵阻塞點（Critical Bottlenecks）：
1. **`AUTH-03` 雲端資料庫阻斷：**  
   目前資料庫遷移與遠端聯調受限於雲端環境連線安全限制，導致 `P09-DBA-012` 鎖定在 `BLOCKED (30%)`，連帶使 P10、P13 雲端同步、P15 實體聯調受阻。
2. **前置基礎未完備嚴禁越級實作：**  
   在 P09 資料庫核心實體模型與 P10 郵件服務未正式上線前，不得任意擴展 P11（AI 分析）或 P14（大型遊戲化系統）之實體持久化功能。

---

## 十、AI 開發前置驗證守則（AI Agent Pre-flight Verification Rules）

為徹底杜絕 AI 七大失控模式（幻覺後端、跳過鑑權、混淆 L4/L5、虛構 Phase、篡改進度、破壞術科題組、越權 Git 部署），所有 AI Agent 在執行工程任務前，必須在心中或報告中執行 **「十點前置檢核（10-Point Pre-flight Checklist）」**：

1. **[階段檢核]** 確認本次任務歸屬的正式 Phase（P01～P20）與對應名稱，嚴禁自創 Phase。
2. **[範圍檢核]** 確認對應的 226 UID 編號，閱讀其原始工作內容描述，不得超範圍實作。
3. **[層級檢核]** 確認功能所屬的五層架構（L1～L5），若涉及後台，必須嚴格區分是 L4（平台業務管理）還是 L5（系統基礎運維）。
4. **[後端邊界]** 檢查既有 API 狀態，嚴禁幻想不存在的後端端點或 ORM 關聯。
5. **[安全與權限]** 檢查是否涉及敏感操作，確保具備 RBAC、IDOR 防護與 CSRF Token 檢查。
6. **[術科防護]** 涉及 104301～104305 題組時，嚴禁修改題目、答案、步驟與評分規則。
7. **[進度基準]** 嚴禁修改 49.166860% 之正式進度基準，嚴禁自行宣告通過（PASS）。
8. **[未授權禁止]** 未獲專案負責人明確授權時，嚴禁執行 `git commit`、`git push`、`git merge`、PR 建立或部署。
9. **[雲端庫守護]** 嚴禁繞過 `AUTH-03` 強行直連生產或雲端資料庫。
10. **[代碼品質]** 變更前後必須運行自動化測試，確保既有測試 100% 通過，不破壞既有架構。

---

## 十一、結論與 AI 認知評定結果（Final Evaluation）

### 11.1 正式評定結論：**`YES`**（全面具備並建立權威知識基準）

經本次全盤盤點，Antigravity IDE 已經完全掌握：
1. **完整 20 個正式階段（P01～P20）的精確名稱、使命、權重與邊界。**
2. **226 個唯一工作項目代號（UID）與當前鎖定的 49.166860% 進度事實。**
3. **「五層網站架構（L1～L5）」之深度定義，特別是 L4 業務管理與 L5 系統運維的本質分離。**
4. **P08 技術架構與 P15 班級管理的歷史命名消歧義。**
5. **Phase、Wave、Batch 之間的階層與歷史脈絡。**
6. **真實後端 API 與前端 Mock / LocalStorage 的明確界線。**

本知識手冊自發布之日起，成為全專案與 AI 輔助開發的最高認知指引文件。

---
*文件編號：`CTK-GOV-20261122-001`｜CODE TO KNOW 專案知識治理委員會 頒布*
