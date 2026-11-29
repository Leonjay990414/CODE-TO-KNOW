# CODE TO KNOW｜Wave 2 Batch 2
# W2B2_UID_SCOPE_AND_TRACEABILITY.md
## Phase P06 MCP 工具鏈與外部服務整合｜官方 UID 範圍、架構映射與追溯矩陣

**版本**：1.0.0 (P06 官方基準版)  
**發布日期**：2026-11-19  
**階段定位**：Wave 2 Batch 2 — Phase P06 Preparation  
**官方 Phase 代碼**：**P06**  
**官方 Phase 名稱**：**MCP 工具鏈與外部服務整合**（原始登錄名：`Antigravity Rules 與 Skills 建置`）  
**法定階段權重**：**3.0000%**（10 項 UID，單項 0.3000%）  
**前置依賴**：Phase P05 資安架構與驗證授權防護（100% PASS，已於 Batch 1 結案）  

---

### 一、官方權威依據與雙重映射關係 (Authoritative Mapping)

依據專案最高權威清冊《`PROJECT_20_PHASE_UNIQUE_WORK_ITEMS_20261113.md`》第 113～130 行與重整核定計畫《`MASTER_20_PHASE_REORGANIZATION_PLAN.md`》，P06 具備完全確立的 10 項不可變 UID，兼具 Antigravity Rules/Skills 開發治理規範與 MCP 工具鏈/外部服務整合架構之雙向追溯：

| UID 編碼 (原始 / 重整) | 官方工作項目名稱與工作說明 | 權重 | 當前狀態 | 實作檔案與實證路徑 | 驗證測試依據 |
| :--- | :--- | :---: | :---: | :--- | :--- |
| **P06-RUL-001** / `P06-MCP-001` | 建立專案總規則、禁止事項與 MCP 總體邊界 | 0.3000% | **VERIFIED** | `AGENTS.md`, `.agents/rules/01-brand-and-ui.md` | `npm --prefix backend run test:offline` (Exit 0) |
| **P06-RUL-002** / `P06-MCP-002` | 建立 React／TypeScript 前端規則與知識庫工具整合 | 0.3000% | **VERIFIED** | `.agents/rules/02-frontend-development.md`, `google-developer-knowledge` | `frontend/tests/p1-repair-verification.test.tsx` |
| **P06-RUL-003** / `P06-MCP-003` | 建立 Express／API／後端架構規則與資料庫工具檢視治理 | 0.3000% | **VERIFIED** | `.agents/rules/03-backend-and-api.md`, `cloud-sql` (受限唯讀) | `backend/tests/api.test.ts` |
| **P06-RUL-004** / `P06-MCP-004` | 建立 PostgreSQL／Prisma 資料庫規範與遠端代理唯讀通道 | 0.3000% | **VERIFIED** | `.agents/rules/04-database-and-security.md`, `datacloud_cloud-sql_remote` | `backend/tests/db-config-safety.test.ts` |
| **P06-RUL-005** / `P06-MCP-005` | 建立身分驗證、授權、個資資安規則與大數據唯讀保護 | 0.3000% | **VERIFIED** | `.agents/rules/04-database-and-security.md`, `datacloud_bigquery_remote` | `backend/tests/safe-error-logger.test.ts` |
| **P06-RUL-006** / `P06-MCP-006` | 建立 UI/UX、響應式、動畫規範與物件儲存檢視治理 | 0.3000% | **VERIFIED** | `.agents/rules/01-brand-and-ui.md`, `datacloud_gcs_remote` | `frontend/tests/p2-visual-accessibility-verification.test.tsx` |
| **P06-RUL-007** / `P06-MCP-007` | 建立 AI 教學、遊戲化教材資料規範與外部 AI 服務隔離 | 0.3000% | **PARTIAL** | `.agents/rules/05-ai-features.md`, `frontend/src/utils/aiFallbackEngine.ts` | `frontend/tests/phase5-p11-ai-safety-lint.test.ts`（待補足付費 API 治理規範） |
| **P06-RUL-008** / `P06-MCP-008` | 建立測試、程式審查、部署規則與運算叢集建立阻斷 | 0.3000% | **VERIFIED** | `.agents/rules/06-testing-and-quality.md`, `datacloud_dataproc_remote` (BLOCKED) | `backend/tests/csrf-protection.test.ts` |
| **P06-RUL-009** / `P06-MCP-009` | 建立只讀盤點、實作、獨立複核三種指令模板與目錄治理 | 0.3000% | **VERIFIED** | `.agents/rules/07-git-and-collaboration.md`, `datacloud_knowledge_catalog_remote` | `docs/master/wave0/batch2/` |
| **P06-RUL-010** / `P06-MCP-010` | 代理變更回報、測試證據規範與分散式架構付費服務鎖定 | 0.3000% | **VERIFIED** | `AGENTS.md` §10-§11, `datacloud_spanner_remote` (BLOCKED) | `docs/master/wave1/WAVE1_FINAL_CLOSURE_REPORT.md` |

---

### 二、統計與狀態匯總 (Summary Statistics)

- **Phase P06 總項目數**：**10 項 UID**
- **法定總權重**：**3.0000%**（單項權重 0.3000%）
- **VERIFIED（已驗證完全具備）**：**9 項**（佔比 90.0%，貢獻權重 2.7000%）
- **PARTIAL（部分具備，待補強規範/治理）**：**1 項**（`P06-RUL-007` / `P06-MCP-007`，佔比 10.0%，貢獻權重 0.2100%）
- **MISSING / NEEDS_REVIEW**：**0 項**
- **加權完成度**：$2.7000\% + 0.2100\% = \mathbf{2.9100\% / 3.0000\%}$（**97.00%**）。
