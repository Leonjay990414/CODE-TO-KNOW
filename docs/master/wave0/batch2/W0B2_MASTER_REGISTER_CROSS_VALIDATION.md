# CODE TO KNOW｜第 0 波・第二批：第一批清冊交叉驗證與數據校準報告
# (W0B2_MASTER_REGISTER_CROSS_VALIDATION.md)

**文件識別碼**：W0B2-DOC-001-CROSS-VALIDATION  
**發布日期**：2026-11-19  
**專案名稱**：碼上學｜CODE TO KNOW (AI 智慧學習與教育科技平台)  
**工作階段**：第 0 波・第二批 (Wave 0 — Batch 2)  
**核對基準**：`docs/master/` 10 份第一批 Master 清冊 vs 實際專案代碼與 Git 狀態  
**性質**：100% 唯讀盤點、交叉核對與數據校準，不修改任何業務程式碼與資料庫。

---

## 一、核心實體指標交叉核對總表 (Discrepancy & Truth Table)

經比對 `docs/master/` 10 份文件與本機實際檔案系統，各項指標核對結果如下：

| 稽核項目 | 第一批文件記載數字 | 實際代碼檢驗真實數字 | 核對狀態 | 差異說明與最終校準標準 (Source of Truth) |
| :--- | :---: | :---: | :---: | :--- |
| **前端 React 頁面數** | 27 個頁面 | **27 個頁面** | **完全相符 (PASS)** | `pages/public/` 21 頁 + `pages/student/practical/` 5 頁 + `pages/system-ops/` 1 頁，於 `NavigationContext.tsx` 完整註冊 |
| **前端 React 元件數** | 27 個元件 | **22 個 TSX 檔案 (+1 .ts barrel)** | **數據校準 (CALIBRATED)** | `components/` 根目錄 19 個 `.tsx` + `common/` 3 個 `.tsx`（`EmptyState.tsx`, `PageHeader.tsx`, `StatCard.tsx`），計 22 個 TSX 檔案；另有 1 個 barrel 匯出檔 `common/index.ts`（非 TSX 元件）。 |
| **後端 API 端點數** | 21 個端點 | **21 個端點** | **完全相符 (PASS)** | `/api/health` (1) + `/api/auth/*` (8) + `/api/teachers/*` (2) + `/api/admin/*` (4) + `/api/classrooms/*` (6) = 21 個端點 |
| **後端中介軟體數** | 6 個自訂中介層 | **6 個檔案 / 7 個函式** | **完全相符 (PASS)** | `authenticate`, `authorize`, `csrf`, `error-handler`, `rate-limiter` (`generalRateLimiter`, `authRateLimiter`), `validate` |
| **Prisma Models 數** | 36 個 Models | **36 個 Models** | **完全相符 (PASS)** | 早期文檔記載 33 個，經校驗實際定義為 36 個 Models（涵蓋 7 大領域） |
| **Prisma Enums 數** | 1 個 Enum | **1 個 Enum** | **完全相符 (PASS)** | `enum AnnouncementStatus { DRAFT, PUBLISHED, ARCHIVED }` |
| **Prisma 遷移次數** | 2 次 Migrations | **2 次 Migrations** | **完全相符 (PASS)** | `20261103000000_init`, `20261108000000_add_business_models` |
| **自動化測試檔案數** | 58~60 個測試檔 | **62 實體檔 / 60 離線執行** | **結構釐清 (PARTIAL)** | 實體全集為 62 檔（前端 43 + 後端 19）。在安全離線環境中執行 60 檔（前端 43 + 後端離線 17）；其餘 2 檔為 DB 整合測試（1 檔 skip，1 檔因未啟動 PG17 測試容器環境阻擋） |
| **自動化測試案例數** | 620~637 個測試 | **641 實體案例 / 637 離線通過** | **結構釐清 (PARTIAL)** | 實體全集 641 案例（前端 416 + 後端離線 221 + 後端 DB 4 筆 [3 跳過 + 1 阻擋]）。安全離線模式下 637 項 100% 綠燈 |
| **MCP Server 數量** | 14 組 MCP | **14 組 MCP** | **完全相符 (PASS)** | `mcp_config.json` 登記 14 組：3 可用、4 唯讀受限、7 政策阻擋/無回應 |
| **MCP 工具總數** | 110+ 個 Tools | **124 個工具 Schema** | **完全相符 (PASS)** | 涵蓋 Cloud SQL (15), BigQuery (9), GCS (10), AlloyDB (17), Dataproc (17), KC (13), Spanner (15), Android (9), Knowledge (3), Notebooks (8), DAK (8) |
| **專案行為規範 (Rules)** | 8 份 Rules | **8 份 Rules** | **完全相符 (PASS)** | `.agents/rules/` 下 01~07 號規則 + `graphify.md` |
| **代理人技能 (Skills)** | 75 組 Skills | **75 組 Skills** | **完全相符 (PASS)** | `.agents/skills/` 下共 75 個子目錄，皆具備 YAML frontmatter |
| **Git 分支與狀態** | develop / 763d649 | **develop / 763d649** | **完全相符 (PASS)** | 工作目錄 100% Clean，已推送到 `origin/develop` |

---

## 二、歷史矛盾與數據歧異深度解析

經比對歷史各階段文檔，發現以下 4 項認知歧異，已在本次交叉驗證中明確收斂：

### 1. 題組名稱爭議（官方題組 vs 坊間自製）
- **歷史問題**：部分過往文檔曾提及「台灣美食精緻巡禮」作為示範題組。
- **校準結果**：勞動部技檢中心官方發布之 17300 網頁設計丙級試題僅有 **104301 至 104305 五大題組**。台灣美食非官方題目，專案中已被徹底隔離，所有文檔統一以 104301~104305 為唯一標準。

### 2. 全站進度百分比試算口徑差異
- **歷史問題**：歷史進度模型記載全站達成度為 `49.166860%`，而第五波局部試算曾出現 `45.9620%`。
- **校準結果**：`45.9620%` 僅為第五波所屬 P11、P14、P17 局部 37 UID 之切片權重試算；全站權威基準必須以 20 階段、226 個 UID 總體加權計算（目前客觀成熟度約 82.5%）。

### 3. 前端 Prototype 與生產代碼的混淆
- **歷史問題**：早期將 `prototype/` 原生靜態切版展示頁面視為正式交付，或將 LocalStorage 暫存誤標為正式雲端功能。
- **校準結果**：`prototype/` 僅為早期 HTML/JS 靜態參考概念；現代化正式系統全數由 React 18 + Vite 6 實作。本地儲存與模擬資料一律標記為 `PROTOTYPE` 或 `PARTIAL`，未接雲端資料庫前絕不標為 `PASS`。

### 4. 實體組件檔案數的計算標準
- **歷史問題**：文檔記載 27 個前端元件，與實體檔案數不一致。
- **校準結果**：實體檔案為 22 個 `.tsx` 檔案（19 個頂層 + 3 個通用組件），另有 1 個 barrel 匯出檔 `index.ts`。過去計入頁面內部子元件造成數量落差，未來統一以實體檔案數 22 檔為基準。

---

## 三、尚未驗證與阻擋事項 (Unverified & Blocked Register)

| 阻擋/未驗證項目 | 當前判定 | 原因與依賴 | 影響範圍 | 解除條件 |
| :--- | :---: | :--- | :--- | :--- |
| **Supabase 雲端正式連線** | `BLOCKED` | 受 `AUTH-03` 政策保護，禁止未授權寫入與 Migration | P04, P07, P08, P16 雲端持久化 | 需在正式切換前獲得使用者授權，進行唯讀握手測試 |
| **GCP 付費雲端 MCP 服務** | `BLOCKED` | 專案未開通付費帳號（AlloyDB, Spanner, Dataproc） | P06 工具鏈整合 | 保持鎖定，禁止開通付費服務 |
| **真實外部發信商 (SMTP/Resend)**| `NOT VERIFIED` | 目前使用記憶體離線佇列 `emailQueueService.ts` | P07 註冊驗證信寄發 | 正式營運前需注入真實發信金鑰 |
| **雲端 LLM API (Gemini)** | `PROTOTYPE` | 採用 `aiFallbackEngine.ts` 擬真輸出，未綁定外部 API Key | P11 智慧家教動態推論 | 前端保持展示版標示，待雲端 API 接軌 |

---

## 四、第一批 10 份 Master 清冊品質確認

本批已對 `docs/master/` 10 份文件進行逐一核驗：
1. `MASTER_PROJECT_INVENTORY.md`：專案定位與 20 階段模型對齊。
2. `MASTER_FOLDER_FILE_CATALOG.md`：檔案角色、UID 與依賴明確。
3. `MASTER_DATABASE_INVENTORY.md`：36 Models、1 Enum、2 Migrations 準確無誤。
4. `MASTER_API_INVENTORY.md`：21 端點規格與中介軟體矩陣完備。
5. `MASTER_MCP_RULES_SKILLS_INVENTORY.md`：14 MCP、8 Rules、75 Skills 一一核實。
6. `MASTER_FEATURE_STATUS_REGISTER.md`：28 項功能層次與判定客觀嚴格。
7. `MASTER_GIT_AND_ENVIRONMENT_STATUS.md`：版本與環境實測數據無誤。
8. `MASTER_20_PHASE_REORGANIZATION_PLAN.md`：226 UID 不可變基準鎖定。
9. `MASTER_CROSS_PHASE_DEPENDENCY_MAP.md`：Mermaid 拓撲與資料流向清晰。
10. `MASTER_EXISTING_WORK_AND_DUPLICATION_AUDIT.md`：10 大凍結成果與去重清單明確。

**結論**：第一批 10 份清冊數據真實、結構完整，經本次校準後可作為後續批次之唯一權威依據。
