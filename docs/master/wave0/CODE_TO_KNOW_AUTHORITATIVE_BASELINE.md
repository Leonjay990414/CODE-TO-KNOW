# CODE TO KNOW｜專案權威指標與開發基準規範
# (docs/master/wave0/CODE_TO_KNOW_AUTHORITATIVE_BASELINE.md)

**文件識別碼**：CTK-AUTHORITATIVE-BASELINE-V1  
**發布日期**：2026-11-19  
**專案名稱**：碼上學｜CODE TO KNOW (AI 智慧學習與教育科技平台)  
**主管層級**：第 0 波・第三批 (Wave 0 — Batch 3 核心產出)  
**文件地位**：**全專案唯一最高權威基準規範**。未來任何新開 Chat、AI Agent 或開發者均必須以本文件為專案現況、指標、階段與邊界之第一準則。

---

## 1. 專案識別與核心使命 (Project Identity & Core Mission)

- **中文品牌名稱**：碼上學
- **英文品牌名稱**：CODE TO KNOW
- **專案全稱**：碼上學 AI 智慧學習與教育科技平台
- **官方標語 (Slogan)**：碼上學，學無止境。
- **英文標語 (Tagline)**：Learn Beyond Limits.
- **專案性質**：全新獨立教育科技平台專案（嚴禁與歷史 CodeSolv 專案混淆）。
- **目標受眾**：
  - 準備考取國家技檢「17300 網頁設計丙級」及資訊類證照之技職高中、大專學生與自學者。
  - 需要進行班級管理、即時進度監控、課堂測驗與作業指派之學校與補教機構教師。
  - 負責題庫審核、用戶權限管控之教育平台管理員。
- **核心使命**：
  整合學術理論知識、實作代碼沙盒、全真模擬試場、AI 思考鷹架助教、教育互動遊戲與師生雙端管理。**堅持「AI 輔助獨立思考，而非取代思考」**之教育哲學。

---

## 2. 正式開發階段規則 (Official Development Stages & Waves)

### 2.1 20 個正式階段與 226 個 UID 絕對不可變
- **不可變性**：專案自立項起核定之 **P01 至 P20 共 20 個正式階段**、**226 個正式 UID**，其名稱、順序、隸屬關係與總計 **100.0%** 權重分配為**不可變之基石**。
- **嚴格禁止行為**：
  - 嚴禁擅自新增、刪除、更名或重新排列 P01～P20 階段。
  - 嚴禁將未經核准之功能私自編入 226 個 UID。
  - 嚴禁以任何理由任意稀釋或修改各階段核定之權重值。

### 2.2 候選工作 ID (Candidate Work IDs) 與正式 UID 分離
- 在代碼庫中已存在或未來規劃、但尚未正式核准列入 226 UID 之項目，一律以 `CAND-[Phase]-[Num]` 編號獨立管理（如 `CAND-P01-001`、`CAND-P14-001`）。
- 候選工作僅作為附屬強化或擴充追蹤，未獲使用者明確授權前，不得直接列為正式階段完工之必要驗收指標。

### 2.3 八大波次 (8 Waves: W0～W7) 管理模型
- 專案採用 8 個波次進行里程碑滾動推進：
  - **Wave 0 (W0)**：全專案盤點、交叉核對、歷史成果歸檔與權威基準建立（當前階段）。
  - **Wave 1 (W1)**：核心學習體系深化（P01～P04：品牌規範、首頁優化、題庫與基礎建設）。
  - **Wave 2 (W2)**：學科題庫與測驗系統（P05～P07：567 題庫雲端化、全真模擬考、歷史成績單）。
  - **Wave 3 (W3)**：教師端與班級管理體系（P08～P10：教師審核、班級代碼、學生名冊、RBAC 實作）。
  - **Wave 4 (W4)**：後端 API 與資料庫深度整合（P12～P13, P15：Docker PG17 測試、Prisma 關聯、雲端持久化）。
  - **Wave 5 (W5)**：AI 思考鷹架與遊戲化體系（P11, P14：智慧家教、星幣商城、雲端遊戲作業）。
  - **Wave 6 (W6)**：系統維運與審計安全強化（P16, P18：L4 管理與 L5 運維實體隔離、日誌脫敏）。
  - **Wave 7 (W7)**：全站整合測試、驗收與正式發布（P19～P20：跨端回歸、Git 分支合併、Render 部署）。
- **進階準則**：**各 Wave 必須達成 100% 驗收通過，方可取得授權進入下一 Wave**。Wave 與 Phase 不可混淆（Wave 為工程交付波次，Phase 為功能架構領域）。

---

## 3. Wave 完成度計算規則 (Completion Rate Calculation Standard)

### 3.1 狀態定義標準
- `PASS`：工作完全實現，且具備客觀測試或程式碼證據，符合驗收標準。
- `PARTIAL`：部分功能已實現（如前端原型已完成，但後端未串接），明確標記完成百分比。
- `BLOCKED`：受外部依賴、安全性限制或缺乏環境而無法繼續執行。
- `NOT STARTED`：尚未開始進行任何工程實作。
- `GATED`：受專案最高安全限制（如禁止連線生產庫、禁止啟動付費服務）而主動設置之環境閘門。

### 3.2 階層完成度分離原則
為杜絕灌水與虛報，必須嚴格區分以下 5 種維度，不可相互替代：
1. **任務完成度 (Task Completion)**：單一檔案或單項工具之實作度。
2. **批次完成度 (Batch Completion)**：單一批次內所有規範事項之平均達成率。
3. **波次完成度 (Wave Completion)**：該 Wave 內所有批次加權之實質完成度（等權 3 批次時：1 批 PASS = 33.3%，2 批 PASS = 66.7%，3 批全 PASS = 100%）。
4. **20 階段完成度 (20-Phase Completion)**：226 個 UID 依原始加權模型計算之進度（如歷史核定之 49.166860%）。
5. **整體專案生產就緒度 (Production Readiness)**：包含雲端基礎設施、真實資料庫與金鑰部署之整體指標。  
*嚴禁將「文件完成率 100%」直接宣稱為「專案生產就緒度 100%」。*

---

## 4. 測試統計權威基準 (Canonical Testing Standard)

依據第 0 波第二批最終檢驗證據，專案測試數據基準嚴格鎖定如下：

```text
全專案實體測試檔案全集：62 個檔案 (前端 43 + 後端 19)
全專案實體測試案例全集：641 個案例 (前端 416 + 後端離線 221 + 後端 DB 4 案例)
========================================================================
【安全離線模式 (Offline Verified Baseline)】
- 執行測試檔案數：60 個檔案 (前端 43 + 後端 17)
- 測試案例通過數：637 個案例 (前端 416 + 後端 221)
- 測試案例失敗數：0 (Zero Failed Test Cases)
- 離線套件通過率：100% PASS (Exit Code: 0)
========================================================================
【實體資料庫整合測試 (Live DB Integration - Gated to Wave 4)】
- 測試檔案數：2 個檔案 (app-runtime.db.test.ts, integration.db.test.ts)
- 測試案例跳過數：4 個案例 (app-runtime 3 個 + integration 1 個)
- 測試套件阻擋數：1 個套件 (integration.db.test.ts beforeAll Hook 拋出環境提示)
- 當前狀態：GATED (受限於本機未啟動 Docker PG17 5434 埠容器)
```

- **計數規範**：
  - Failed Test Case（測試案例斷言失敗）與 Failed Test Suite（前置 Hook/連線失敗）必須嚴格分開。
  - 100% Offline Pass 僅代表程式碼邏輯與模擬資料流健全，**不代表全環境實體資料庫 Integration Pass**。

---

## 5. 功能完成狀態規範 (Feature Implementation Classifications)

全專案功能模組必須嚴格標記為以下 7 種狀態之一，杜絕模糊界定：

1. **`PRODUCTION VERIFIED`**：具備完整前後端程式碼、通過真實 API 或雲端持久化驗證、有自動化測試覆蓋。
2. **`IMPLEMENTED — NOT FULLY VERIFIED`**：程式碼已完成實作，但因外部依賴未完全打通或環境受限，尚未進行全鏈路驗證。
3. **`PARTIAL`**：核心邏輯或單端已完成，但關鍵依賴尚有缺口（例如：P14-GAM-014 具備前端 UI 與 LocalStorage，判定為 PARTIAL 70%）。
4. **`PROTOTYPE`**：純前端原型或展示用介面，依賴假資料或模擬回傳，未串接後端。
5. **`MOCK / DEMO`**：明確標註為展示示範用之模組（如首頁展示版數據、AI Coach 離線擬真提示）。
6. **`BLOCKED`**：因缺乏必要環境、金鑰或授權而完全無法運作。
7. **`NOT STARTED`**：尚未撰寫任何實體業務代碼。

---

## 6. 五層架構權威規範 (Five-Layer Architecture & Security Standard)

系統劃分為清晰的五層架構，每一層均具備明確的使用者角色與存取限制：

```mermaid
flowchart TD
    L1["L1: 訪客 / 公開行銷層\n(12 頁面，免驗證公開存取)"]
    L2["L2: 學生學習層\n(8 頁面，個人學習歷程、錯題本、離線沙盒)"]
    L3["L3: 教師教學層\n(1 頁面，班級管理、學生表現、作業派發)"]
    L4["L4: 平台管理層\n(1 頁面，使用者帳號審核、全站內容管理)"]
    L5["L5: 系統營運層\n(1 頁面，容器監控、效能指標、安全稽核日誌)"]
    
    L1 --> L2
    L2 --> L3
    L3 --> L4
    L4 -. 嚴格實體隔離 .-> L5
```

- **安全邊界核心準則**：
  1. **前端路由隔離 $\neq$ 後端安全授權**：前端 `ProtectedRoute.tsx` 僅提供使用者體驗分流，後端必須透過 `authenticateToken` 與 `requireRoles` 在每一條 API 端點實施嚴格授權。
  2. **L4（平台管理）與 L5（系統運維）實體隔離**：
     - L4 管理員處理教育業務（教師資格審核、題目與檢定大綱上架）。
     - L5 系統運維處理伺服器維運（PostgreSQL 實例狀態、日誌脫敏審計、錯誤堆疊）。
     - 兩者不得混為同一角色。目前 Prisma Schema 僅定義 `Role`（STUDENT, TEACHER, ADMIN），尚未建立 `SYSTEM_OPERATOR`，因此目前禁止宣稱已完成角色權限的物理分離，需待第 6 波進行 Schema 擴充。

---

## 7. 技術現況權威數據 (Canonical Technical Inventory)

截至第 0 波結案，全專案可實體驗證之權威數字如下：

| 技術維度 | 權威數據 | 實體檔案佐證與細部定義 |
|:---|:---:|:---|
| **註冊頁面 (Pages)** | **27 頁面** | `pages/public/` (21 頁) + `pages/student/practical/` (5 頁) + `pages/system-ops/` (1 頁)，於 `NavigationContext.tsx` 完整註冊。 |
| **前端元件 (Components)** | **22 個 TSX 檔**<br>(+1 .ts barrel) | `frontend/src/components/` 根目錄 19 個 `.tsx` + `common/` 3 個 `.tsx`（`EmptyState.tsx`, `PageHeader.tsx`, `StatCard.tsx`）。另有 1 個 barrel 匯出檔 `common/index.ts`。 |
| **後端 API 端點** | **21 個端點** | `app.ts` (`/api/health` 1) + `auth.routes.ts` (8) + `teacher.routes.ts` (2) + `admin.routes.ts` (4) + `classroom.routes.ts` (6) = 21 個端點。 |
| **自訂中介軟體** | **6 檔案 / 7 函式** | `authenticate.ts`, `authorize.ts`, `csrf.ts`, `error-handler.ts`, `rate-limiter.ts` (`generalRateLimiter`, `authRateLimiter`), `validate.ts`。 |
| **Prisma 資料模型** | **36 Models, 1 Enum** | `backend/prisma/schema.prisma` 實體定義 36 個 Models，1 個 `enum AnnouncementStatus`。 |
| **資料庫遷移次數** | **2 次 Migrations** | `backend/prisma/migrations/`：`20261103000000_init`, `20261108000000_add_business_models`。 |
| **測試檔案全集** | **62 個實體檔案** | 前端 `frontend/tests/` 43 檔 + 後端 `backend/tests/` 19 檔（17 離線 + 2 DB）。 |
| **測試案例全集** | **641 個實體案例** | 前端 416 通過 + 後端離線 221 通過 + 後端 DB 4 案例跳過。離線通過率 100% (637 通過)。 |
| **MCP 伺服器配置** | **14 組 MCP** | `c:\Users\user\.gemini\config\mcp_config.json` 登記 14 組（3 可用、4 唯讀受限、7 政策阻擋/未回應）。 |
| **MCP 工具 Schema** | **124 個工具** | 涵蓋 Cloud SQL, BigQuery, GCS, AlloyDB, Dataproc, KC, Spanner, Android, Developer Knowledge, Notebooks, DAK。 |
| **行為規則 (Rules)** | **8 份 Rules** | `.agents/rules/` 包含 01~07 號規則檔 + `graphify.md`。 |
| **代理人技能 (Skills)** | **75 組 Skills** | `.agents/skills/` 包含 75 個子目錄，皆具備 frontmatter 與 SKILL.md。 |
| **全專案問題收斂** | **21 項 Issues** | 收錄於 `W0B2_ISSUE_MASTER_LIST.md`，涵蓋 6 重複、11 缺口、4 矛盾。 |
| **候選工作編號** | **9 項 Candidates** | `CAND-P01-001` 至 `CAND-P16-002`，獨立於 226 UID 之外追蹤。 |
| **Git 分支與發布狀態** | **develop / 763d649** | `develop` 領先 `main` 1 個 Commit（`763d649`）；Render 正式站部署自 `main`，狀態為 **BLOCKED-GATED**。 |

---

## 8. 最高安全與授權規則 (Safety & Authorization Rules)

任何在此專案工作的 AI 代理人或開發人員，必須嚴格遵守以下安全限制：

1. **資料庫安全防線**：
   - 嚴禁擅自連線正式 Supabase / PostgreSQL 資料庫進行寫入。
   - 嚴禁擅自執行 `prisma migrate dev` 或 `prisma migrate deploy`。
   - 嚴禁執行破壞性 DDL/DML（DROP, TRUNCATE, 無 WHERE 條件之 DELETE）。
2. **Git 版本控制防線**：
   - 未經使用者對當次操作明確具體授權，**絕對禁止**執行 `git commit`, `git push`, `git merge`, `git rebase`, `git tag`。
   - 嚴禁覆蓋既有程式碼或使用 `git add .`。
3. **雲端部署環境防線**：
   - Production（生產環境）與 Preview（預覽環境）嚴格隔離。
   - 嚴禁觸發 Render Production 或 Preview 部署，防範未經審核之代碼上線。
4. **機密資料保護防線**：
   - 嚴禁讀取或將 `.env`、API Keys、JWT Secrets、MCP Token 提交至 Git 倉庫。
   - 嚴禁在日誌中輸出未脫敏之使用者密碼、Token 或個人敏感資料。
5. **雲端費用防線**：
   - 嚴禁開通未授權之 GCP 付費服務（如 AlloyDB, Spanner, Dataproc 實例），嚴禁產生任何計費資源。

---

## 9. 國家官方術科題組唯一基準 (Official Practical Curriculum)

勞動部技檢中心發布之「17300 網頁設計丙級」試題，其正式術科實作僅包含以下五大題組：

1. **104301：校園社團介紹網**
2. **104302：運動廣場連結網**
3. **104303：國家公園介紹網**
4. **104304：網路行銷購物網**
5. **104305：書曼的旅遊相簿**

- **題組權威規則**：
  - 專案**僅承認**上述 104301～104305 五大官方題組。
  - 歷史上坊間出現之**「台灣美食精緻巡禮」嚴格判定為非官方題組**，在專案中徹底隔離，絕不計入正式題組體系。
  - 術科題組之雙軌教學架構（Version A 經典版型 vs Version B 現代響應式語法）必須完整保留。
  - 學生進度儲存機制必須嚴格依據 `ctk_practical_progress:[userId]:[taskId]:[version]` 實施三維隔離。

---

## 10. 文件權威階層與衝突處理解決規則 (Document Hierarchy & Conflict Resolution)

當專案文檔或各代理人認知產生衝突時，依以下優先級順序作為唯一判定依據：

```text
第 1 級：使用者於當前會話中明確核准的最新決策與授權指令 (最高優先)
第 2 級：P01～P20 正式 20 階段與 226 UID 原始加權定義文件
第 3 級：docs/master/wave0/CODE_TO_KNOW_AUTHORITATIVE_BASELINE.md (本文檔)
第 4 級：docs/master/ 10 份第 0 波第一批 Master 清冊
第 5 級：docs/master/wave0/batch2/ 11 份第二批交叉檢驗與補驗證據報告
第 6 級：docs/ 各階段詳細工程規格與測試報告
第 7 級：prototype/ 目錄下之歷史展示網頁與說明文檔
第 8 級：AI 代理人推論、摘要或未附代碼證據之估算 (最低優先)
```

- **衝突處置規範**：
  發現數據或規格衝突時，嚴禁直接以較低優先級之文件覆蓋較高優先級。必須詳細記錄衝突位置、原因與影響，提報使用者確認，並在歷史變更紀錄中保留決策軌跡。
