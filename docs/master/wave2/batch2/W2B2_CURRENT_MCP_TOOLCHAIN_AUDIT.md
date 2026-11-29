# CODE TO KNOW｜Wave 2 Batch 2
# W2B2_CURRENT_MCP_TOOLCHAIN_AUDIT.md
## Phase P06 MCP 工具鏈、規則庫與外部服務整合現況稽核報告

**版本**：1.0.0  
**稽核日期**：2026-11-19  
**稽核範疇**：`c:\Users\user\.gemini\config\mcp_config.json`, `.agents/rules/*`, `.agents/skills/*`, `AGENTS.md`, 專案外部 API 調用架構  
**安全原則**：**絕不讀取、輸出或洩漏任何 API Keys、Tokens、Passwords、Cookies 或 Secrets**  

---

### 一、MCP 伺服器完整規格與安全治理清查 (14 組 MCP 伺服器)

經唯讀審查全域配置，專案環境目前登錄 14 組 MCP 伺服器，依其安全等級與權限狀態分類如下：

| MCP 伺服器名稱 | 支援工具與用途 | 存取能力 | 認證類型 (遮罩) | 安全治理狀態與限制 | 所屬對應 UID |
| :--- | :--- | :---: | :---: | :--- | :--- |
| **`google-developer-knowledge`** | 3 tools (`search_documents`, `answer_query`, `get_documents`)；查詢開發者技術文檔 | 唯讀 (Read-only) | 環境 ADC / OAuth | **PASS (可用)**：僅限文檔檢索，無資料修改或計費風險。 | `P06-MCP-002` |
| **`notebooks`** | 8 tools (`read_cell`, `insert_cell`, `execute_cell` 等)；IDE 互動式筆記本操作 | 讀寫 (Read/Write) | 本機 Extension | **PASS (可用)**：IDE 原生支援，僅限本地執行。 | `P06-MCP-001` |
| **`data-agent-kit`** | 多項 DAK 輔助工具；資料代理指令碼工具箱 | 唯讀/腳本 | 本機 Extension | **PASS (可用)**：本地擴充套件，指令碼調用安全。 | `P06-MCP-001` |
| **`cloud-sql`** | 15 tools (`list_instances`, `get_instance` 等)；Cloud SQL 實例檢視 | 受限唯讀 | 環境 ADC / 憑證 | **PARTIAL (受限)**：僅可查詢實例狀態，**嚴禁執行任何 DDL / 寫入操作**。 | `P06-MCP-003` |
| **`datacloud_cloud-sql_remote`** | 15 tools；遠端 Cloud SQL 代理通道 | 受限唯讀 | 環境 ADC / 憑證 | **PARTIAL (受限)**：受限於唯讀查詢通道，受資安中介層防護。 | `P06-MCP-004` |
| **`datacloud_bigquery_remote`** | 9 tools (`list_dataset_ids`, `get_dataset_info` 等)；BigQuery 資料集檢視 | 受限唯讀 | 環境 ADC / 憑證 | **PARTIAL (受限)**：**嚴禁提交付費大型 Query Job**。 | `P06-MCP-005` |
| **`datacloud_gcs_remote`** | 10 tools (`list_buckets`, `get_bucket_metadata` 等)；物件儲存檢視 | 受限唯讀 | 環境 ADC / 憑證 | **PARTIAL (受限)**：**嚴格禁止刪除或覆寫桶內檔案**。 | `P06-MCP-006` |
| **`datacloud_alloydb_remote`** | 17 tools；AlloyDB 叢集管理 | 未開通 | 環境憑證 | **BLOCKED (隔離)**：專案無 AlloyDB 實例，**嚴防付費叢集建立**。 | `P06-MCP-007` |
| **`datacloud_dataproc_remote`** | 17 tools；Dataproc 叢集與 Spark 批次 | 未開通 | 環境憑證 | **BLOCKED (隔離)**：專案無 Dataproc 叢集，**嚴禁啟動高額運算實例**。 | `P06-MCP-008` |
| **`datacloud_knowledge_catalog_remote`** | 13 tools；Dataplex 知識目錄檢索 | 未開通 | 環境憑證 | **BLOCKED (隔離)**：目錄未綁定專案資源，保持休眠。 | `P06-MCP-009` |
| **`datacloud_spanner_remote`** | 15 tools；Cloud Spanner 分散式資料庫 | 未開通 | 環境憑證 | **BLOCKED (隔離)**：專案無 Spanner 實例，**嚴防高階分散式實例啟用**。 | `P06-MCP-010` |
| **`android-management-api`** | 9 tools；Android 企業裝置管理 | 未授權 | 企業授權憑證 | **BLOCKED (隔離)**：需 Enterprise 授權，教育平台本體不適用。 | `P06-MCP-001` |
| **`gitlab-orbit`** | GitLab 遠端倉庫代理 | 未連線 | 外部 Token | **BLOCKED (隔離)**：缺少存取 Token，遠端握手失敗，無外洩風險。 | `P06-MCP-001` |
| **`astrocade`** | 外部代理通道 | 無回應 | API Key | **BLOCKED (隔離)**：遠端端點無回應，禁止連線。 | `P06-MCP-001` |

---

### 二、Antigravity 規則庫現況核實 (`.agents/rules/*`)

專案現存 8 份核心規則文件，完整覆蓋軟體工程與安全治理各維度：
1. **`01-brand-and-ui.md`**：規範品牌色（香檳金 `#9B7E4B`、WCAG AA 5.48:1 對比度）、RWD 斷點與字體標準。
2. **`02-frontend-development.md`**：規範 React 18 / TypeScript 元件設計、無障礙觸控點（44x44px）與狀態分離。
3. **`03-backend-and-api.md`**：規範 Express 4 分層架構、RESTful 端點命名、統一錯誤代碼與速率限制。
4. **`04-database-and-security.md`**：規範 PostgreSQL 17 / Prisma 安全存取、零明文儲存、嚴禁危險 SQL 操作。
5. **`05-ai-features.md`**：規範 AI 思考鷹架（提示不給答案）、降級保護（Fallback Engine）、敏感詞過濾。
6. **`06-testing-and-quality.md`**：規範離線安全測試優先、零外部服務依賴測試、Vitest 執行標準。
7. **`07-git-and-collaboration.md`**：規範 Conventional Commits、分支管理（main/develop）、變更最小化與不洩漏 Secrets。
8. **`graphify.md`**：知識圖譜更新與架構查詢指引。

---

### 三、Antigravity Skills 現況核實 (`.agents/skills/*`)

專案目錄內包含 **75 組 Skills**，涵蓋工程、測試、資安與產品面向。
- **資安核心 Skill**：`accidental-data-loss-prevention`（強制在危險 SQL/儲存操作前停下並取得授權）。
- **架構核心 Skill**：`feature-development`, `bug-fixing`, `release-check`, `graphify`。
- **品質核心 Skill**：`vercel-react-best-practices`, `web-design-guidelines`。

---

### 四、既有外部 API 整合與安全隔離現況

1. **AI 服務調用**：
   - 前端 `AICoachPage.tsx` 使用本地 `aiFallbackEngine.ts` 提供離線思考鷹架與題組解題引導。
   - 雲端 LLM API（如 Gemini）處於安全解耦狀態，未硬編碼任何 API Key，無帳單暴增風險。
2. **電子郵件服務**：
   - 後端使用 `ConsoleEmailProvider` 進行本機測試，生產環境配置為 `DisabledEmailProvider`。
   - 未配置外部真實 SMTP 或 Resend 密鑰，維持安全離線沙盒。
3. **敏感資料防洩漏保證**：
   - 所有原始碼、測試、設定檔與日誌皆不包含任何私密 Token 或金鑰。
   - `safe-error-logger.test.ts` 已驗證所有後端日誌皆經過正則脫敏處理。
