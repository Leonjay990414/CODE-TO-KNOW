# CODE TO KNOW｜全系統 Skills 主目錄清冊（Skills Master Catalog）

**文件編號**：`CTK-SKILL-CATALOG-20261120`  
**盤點範圍**：專案級（`.agents/skills/`）與全域環境（Built-in、Config、DAK Plugin）  
**盤點日期**：2026-11-20  
**總不重複 Skills 數**：**130 個**（專案級 76 個，全域獨有 54 個，專案與全域重疊 2 個，全域備份目錄 1 個）  

---

## 一、Skills 分類總表（18 大專業領域）

| 代碼 | 能力領域類別 | 包含 Skills 數量 | 代表性 Skills 範例 |
| :---: | :--- | :---: | :--- |
| **A** | 前端開發與 React 架構 | 6 | `vercel-react-best-practices`, `vercel-composition-patterns`, `web-design-engineer` |
| **B** | 後端、API、資料庫與雲端管線 | 28 | `bigquery-sql`, `dbt-bigquery`, `dataform-bigquery`, `cloud-databases-onboarding` |
| **C** | UI、UX 與視覺設計系統 | 7 | `hallmark`, `impeccable`, `frontend-design`, `ui-ux-pro-max`, `design-taste-frontend` |
| **D** | 響應式設計與行動端體驗 | 4 | `emil-design-eng`, `ui-ux-pro-max`, `web-design-guidelines` |
| **E** | 無障礙與使用者友善性 (A11y) | 3 | `web-design-guidelines`, `impeccable` |
| **F** | 效能最佳化與 Web Vitals | 5 | `vercel-react-best-practices`, `bigquery-optimization` |
| **G** | 資安、隱私與資料防禦 | 5 | `accidental-data-loss-prevention`, `gcs-security-assessment` |
| **H** | 錯誤排查與 Bug 修復 | 5 | `bug-fixing`, `skill-repair`, `gcp-spark-troubleshooting` |
| **I** | 測試、QA 與發布檢驗 | 3 | `release-check`, `ab-testing` |
| **J** | 品牌識別、Logo 與色彩系統 | 3 | `logo-design`, `hallmark` |
| **K** | 內容文案、行銷心理學與轉換 | 20 | `copywriting`, `copy-editing`, `humanizer`, `marketing-psychology`, `cro` |
| **L** | SEO、分析追蹤與歸因模型 | 14 | `seo-audit`, `ai-seo`, `analytics`, `conversion-tracking`, `attribution` |
| **M** | AI 功能治理與安全防護 | 3 | `05-ai-features` (Rules), `ml-best-practices` |
| **N** | 動態特效、影片與圖像生成 | 6 | `motion-showreel`, `video`, `image`, `gpt-image-2` |
| **O** | 產品策略、客戶研究與旅程 | 8 | `customer-research`, `product-marketing`, `onboarding`, `churn-prevention` |
| **P** | 專案架構、知識庫與文檔管理 | 7 | `graphify`, `kb-retriever`, `antigravity-guide`, `agy-customizations` |
| **Q** | 遊戲開發與互動式學習 | 2 | `ui-ux-pro-max`, `practicalInteractive` |
| **R** | 工作流自動化與 Swarm 協同 | 7 | `run-workflow`, `automation`, `swarm_monitor`, `plugin` |

---

## 二、全系統 130 Skills 完整盤點清單

*(以下詳列專案級 76 個、全域 54 個，依字母排序並標註其安裝位置、核心功能與專案適用性)*

| # | Skill 名稱 | 安裝來源路徑 | 所屬類別 | 核心用途與能力摘要 | CODE TO KNOW 適用場景 | 推薦 Tier |
|---|---|---|:---:|---|---|:---:|
| 1 | `ab-testing` | 專案級 | I, L | A/B 測試規劃、樣本量與顯著性檢定 | 測驗引導頁與定價頁轉換測試 | Tier 2 |
| 2 | `accidental-data-loss-prevention` | 全域 Config / DAK | G | 防止 SQL DROP/DELETE 或 GCS rm 誤刪 | 資料庫遷移與後端生產維運 | Tier 1 |
| 3 | `ad-creative` | 專案級 | K | 廣告文案、廣告創意生成 | 行銷推廣素材製作 | Tier 3 |
| 4 | `ads` | 專案級 | K, L | Google/Meta/LinkedIn 付費廣告策略 | 推廣獲客渠道規劃 | Tier 3 |
| 5 | `agy-customizations` | 全域 Builtin | P | Antigravity 定制系統參考指南 | IDE 與專案 Customization 治理 | Tier 2 |
| 6 | `ai-seo` | 專案級 | L | AI 搜尋 (ChatGPT/Perplexity) 引用最佳化 | 官方題庫與教育資源 AI 可檢索性 | Tier 2 |
| 7 | `analytics` | 專案級 | L | GA4, PostHog, GTM 追蹤方案設定 | 學生學習歷程與答題點擊追蹤 | Tier 2 |
| 8 | `antigravity-guide` | 全域 Builtin | P | Antigravity 完整架構與快捷操作手冊 | 專案開發流程與 IDE 操作遵循 | Tier 1 |
| 9 | `aso` | 專案級 | L | 應用程式商店 ASO 關鍵字優化 | 未來行動 App 上架應用 | Tier 4 |
| 10 | `attribution` | 專案級 | L | 行銷成效歸因模型與增量測試 | 招生渠道成效評估 | Tier 3 |
| 11 | `automation` | 全域 Builtin | R | 背景自動化任務設計與排程 | 每日定期數據備份與日誌整理 | Tier 2 |
| 12 | `beautiful-article` | 專案級 | K, C | 高質感長篇排版文章排印 | 官方題組教材長文導讀頁面 | Tier 2 |
| 13 | `bigquery-ai-ml` | 全域 Config / DAK | B | BigQuery 機器學習模型訓練與評估 | 平台全域學習行為大數據分析 | Tier 3 |
| 14 | `bigquery-bigframes` | 全域 Config / DAK | B | BigQuery DataFrames Python 分析代碼 | 學習大數據清洗與統計 | Tier 3 |
| 15 | `bigquery-data-transfer-service` | 全域 Config / DAK | B | DTS 外部數據定期排程匯入管線 | 勞動部題庫外部數據更新同步 | Tier 3 |
| 16 | `bigquery-graph-author` | 全域 Config / DAK | B | BigQuery 屬性圖建模與 DDL | 知識點關聯圖譜建構 | Tier 3 |
| 17 | `bigquery-graph-query` | 全域 Config / DAK | B | GQL 圖查詢與關聯探索 | 知識點依賴拓撲查詢 | Tier 3 |
| 18 | `bigquery-observability` | 全域 Config | B | BigQuery 監控日誌與稽核追蹤 | 查詢稽核與用量監控 | Tier 4 |
| 19 | `bigquery-optimization` | 全域 Config | B, F | 查詢成本與效能優化 | 題庫大數據查詢效能加速 | Tier 3 |
| 20 | `bigquery-sql` | 全域 DAK | B | BigQuery SQL 語法與高階查詢優化 | 班級學生成績分析統計查詢 | Tier 2 |
| 21 | `bigquery-troubleshooting` | 全域 Config | B, H | BigQuery 失敗診斷與配額排錯 | 雲端資料庫故障排除 | Tier 4 |
| 22 | `bug-fixing` | 專案級 | H | 系統化軟體缺陷診斷、修復與驗收 | 全站程式碼 Bug 修復 | **Tier 1** |
| 23 | `building-data-apps` | 全域 Config / DAK | B, A | 數據驅動型 Web 應用架構建構 | 學生學習分析數據看板實作 | Tier 2 |
| 24 | `churn-prevention` | 專案級 | O, K | 降低學員流失、挽留流程設計 | 學生學習倦怠預警與關懷通知 | Tier 3 |
| 25 | `cloud-databases-onboarding` | 全域 Config | B | Google Cloud 資料庫評估與建立指引 | 雲端 PostgreSQL 架構優化參考 | Tier 2 |
| 26 | `co-marketing` | 專案級 | K | 跨界合作、聯合網絡活動規劃 | 高職與大專院校合作方案 | Tier 3 |
| 27 | `cold-email` | 專案級 | K | B2B 外發開發信與學校拜訪推廣 | 學校與補教機構業務洽談 | Tier 3 |
| 28 | `community-marketing` | 專案級 | K | Discord / 討論區社群運營策略 | 考生交流社群與題組解題討論區 | Tier 3 |
| 29 | `competitor-profiling` | 專案級 | O | 競品深入規格、定價與特點調研 | 業界競品功能與題庫模式分析 | Tier 3 |
| 30 | `competitors` | 專案級 | O, K | 競品對比頁與功能優勢呈現頁面 | 官方網站「功能特色 vs. 傳統題庫」 | Tier 2 |
| 31 | `content-strategy` | 專案級 | K, P | 考科教材內容主題群與編輯路徑 | 605 題考科知識點內容策展 | Tier 2 |
| 32 | `conversion-tracking` | 專案級 | L | GTM / 轉換追蹤與事件埋點 | 註冊、選課、交卷關鍵事件埋點 | Tier 2 |
| 33 | `copy-editing` | 專案級 | K | 去除 AI 語病、潤飾教育科技文案 | 全站繁體中文說明與題解潤飾 | **Tier 1** |
| 34 | `copywriting` | 專案級 | K | 首頁、功能頁核心文案撰寫 | 官方首頁與特色功能文案定義 | **Tier 1** |
| 35 | `cro` | 專案級 | K, C | 轉換率優化、落地頁資訊流改善 | 註冊引導、試聽與題庫導購優化 | Tier 2 |
| 36 | `customer-research` | 專案級 | O | 訪談、VoC、JTBD 需求提煉 | 技職學生與指導教師教學痛點調研 | Tier 2 |
| 37 | `dak-setup` | 全域 DAK | B | Google Cloud DAK 整合與配置 | GCP 數據插件環境設置 | Tier 3 |
| 38 | `data-autocleaning` | 全域 Config / DAK | B | 自動化數據清洗、缺失值修補與對齊 | 題庫資料整編與匯入防呆 | Tier 2 |
| 39 | `dataform-bigquery` | 全域 Config / DAK | B | Dataform ELT 數據轉化管線 | 每日學生成績大數據轉換 | Tier 3 |
| 40 | `dbt-bigquery` | 全域 Config / DAK | B | dbt 模型設計與資料倉儲建構 | 學習分析指標倉儲層建模 | Tier 3 |
| 41 | `design-taste-frontend`| 專案級 | C | 現代前端美學指引、避免模板感 | 全站介面質感提升與自定義元件 | **Tier 1** |
| 42 | `directory-submissions`| 專案級 | L | 教育產品與 SaaS 目錄提交 | 平台外部反向連結與曝光 | Tier 4 |
| 43 | `discovering-gcp-data-assets` | 全域 Config / DAK | B | GCP 數據資產探索與中繼資料檢索 | 雲端資源清查 | Tier 4 |
| 44 | `emails` | 專案級 | K | 會員歡迎信、測驗提醒與學習週報 | 學生入班通知、忘記密碼與進度信 | Tier 2 |
| 45 | `emil-design-eng` | 專案級 | C, D | 互動細節、微動效、按鈕按壓回饋 | 答題按鈕、卡片懸停與抽屜微動效 | **Tier 1** |
| 46 | `enforcing-resource-attribution` | 全域 Config / DAK | B, G | CLI 資源標籤與配額合規檢查 | 雲端運算資源歸屬審計 | Tier 4 |
| 47 | `events` | 專案級 | K | 研討會、競賽與線上工作坊策劃 | 技檢衝刺線上模擬考活動籌辦 | Tier 3 |
| 48 | `feature-development` | 專案級 | A, B | 端到端新功能規範、實作與測試 | Wave 3 各 Phase 新功能落地實作 | **Tier 1** |
| 49 | `federate-lakehouse-catalog` | 全域 Config / DAK | B | 連接外部 Iceberg/Glue 數據目錄 | 跨雲大數據整合 | Tier 4 |
| 50 | `free-tools` | 專案級 | K, A | 免費試用工具與落點預測器開發 | 網頁設計丙級落點分析免費工具 | Tier 2 |
| 51 | `frontend-design` | 專案級 | C | 獨特視覺方向、字體搭配與版面佈局 | 首頁與各專屬儀表板視覺昇華 | **Tier 1** |
| 52 | `gcp-data-pipelines` | 全域 Config / DAK | B | GCP 數據管線總架構調度 | 雲端大數據管線架構 | Tier 3 |
| 53 | `gcp-dataflow` | 全域 Config / DAK | B | Apache Beam 即時流式數據處理 | 實時答題事件串流分析 | Tier 4 |
| 54 | `gcp-managed-spark-upgrades` | 全域 Config / DAK | B | Spark 版本升級與維護 | 大數據集群維運 | Tier 4 |
| 55 | `gcp-pipeline-orchestration` | 全域 Config / DAK | B | Cloud Composer (Airflow) 排程 | 定期學習報表生成與批次派工 | Tier 3 |
| 56 | `gcp-pipeline-resource-provisioning` | 全域 Config / DAK | B | 數據資源配置與效能調優 | 運算資源調整 | Tier 4 |
| 57 | `gcp-spark` | 全域 Config | B | Spark 分散式運算腳本設計 | 題庫錯題大數據關聯探勘 | Tier 3 |
| 58 | `gcp-spark-observability` | 全域 Config | B | Spark 執行效能監控與記錄 | 運算任務觀察 | Tier 4 |
| 59 | `gcp-spark-troubleshooting` | 全域 Config / DAK | B, H | Spark 故障排查與 Root Cause Analysis | 雲端運算除錯 | Tier 4 |
| 60 | `gcs-security-assessment` | 全域 Config / DAK | G | Cloud Storage 權限與安全審查 | 術科靜態素材儲存桶安全配置 | Tier 2 |
| 61 | `generative_ui` | 全域 Builtin | A, C | 動態渲染互動式 HTML/React 小工具 | 測驗結果動態互動圖表展示 | Tier 2 |
| 62 | `google-cloud-auth-verification` | 全域 DAK | B, G | ADC、gcloud 憑證驗證前置檢查 | 雲端指令執行防呆 | Tier 3 |
| 63 | `google-cloud-storage-basics` | 全域 Config / DAK | B | GCS 儲存桶基本讀寫操作 | 學生上傳頭像與作業靜態檔存取 | Tier 2 |
| 64 | `google-cloud-storage-bucket-architect` | 全域 Config / DAK | B | 儲存桶架構設計、分層與生命週期 | 題組大容量影音教材架構設計 | Tier 3 |
| 65 | `google-cloud-storage-fuse` | 全域 Config / DAK | B | GCS 掛載為本機檔案系統 | 術科沙盒本地讀取雲端素材 | Tier 3 |
| 66 | `gpt-image-2` | 專案級 | N | 圖像生成 Prompt 工程與樣板顧問 | 官方首頁與題庫概念插圖設計 | Tier 2 |
| 67 | `graphify` | 專案級 | P | 專案知識圖譜建立與關聯探索 | 程式庫架構與依賴關係可視化 | Tier 1 |
| 68 | `hallmark` | 專案級 | C, J | 網頁專業設計品質檢測與審美標準 | 全站介面品質審查與設計底線防護 | **Tier 1** |
| 69 | `humanizer` | 專案級 | K | 去除 AI 腔調、重寫具人情味文案 | 教學指導引言、解題技巧文字潤飾 | **Tier 1** |
| 70 | `image` | 專案級 | N | 行銷配圖、社群預覽 OG Image 製作 | 官方 Facebook/Line 宣傳圖設計 | Tier 2 |
| 71 | `impeccable` | 專案級 / 全域 | C, D, E | 前端介面全方位審美、無障礙與微互動 | 全站元件細緻打磨與無障礙加固 | **Tier 1** |
| 72 | `influencer-marketing` | 專案級 | K | 網紅與教育創作者合作策略 | 程式教學 YouTuber 合作推廣 | Tier 4 |
| 73 | `kb-retriever` | 專案級 | P | 本地知識庫分層檢索與問答 | 勞動部題庫與專案架構文件快速檢索 | Tier 2 |
| 74 | `launch` | 專案級 | K, O | 新功能與產品正式發布 GTM 計畫 | Wave 3 教室系統正式發布宣傳 | Tier 2 |
| 75 | `lead-magnets` | 專案級 | K | 試讀試卷、題庫精華包下載設計 | 17300 考前必讀重點精華包 | Tier 2 |
| 76 | `link-building` | 專案級 | L | 反向連結建立與外鏈拓展 | 技檢相關權威站點收錄 | Tier 4 |
| 77 | `logo-design` | 專案級 / 全域 | J | 品牌 Logo、標誌與字標設計 | 碼上學官方 Logo 與 Favicon 優化 | Tier 2 |
| 78 | `managing-python-dependencies` | 全域 Config / DAK | B, H | Python 虛擬環境與套件依賴隔離 | AI 與數據分析腳本依賴管理 | Tier 3 |
| 79 | `marketing-council` | 專案級 | K, O | 多位行銷大師視角決策模擬 | 商業策略與定價方案多角評估 | Tier 3 |
| 80 | `marketing-ideas` | 專案級 | K | 軟體產品增長與冷啟動點子庫 | 初期獲客與校園推廣點子 | Tier 3 |
| 81 | `marketing-loops` | 專案級 | K, R | 自動化循環行銷檢查與提醒 | 每週學習成果自動通知循環 | Tier 3 |
| 82 | `marketing-plan` | 專案級 | K, O | 完整行銷與商業落地計畫 | 年度校園推廣計畫書 | Tier 3 |
| 83 | `marketing-psychology`| 專案級 | K, O | 心理學引導、學習動機與激勵機制 | 遊戲化升級獎勵與考過徽章激勵 | Tier 2 |
| 84 | `mcp-app-development` | 全域 Builtin | B, A | MCP Server 開發與工具介面規範 | 專案 MCP 工具鏈擴充 | Tier 2 |
| 85 | `migrate-agent-settings` | 全域 Builtin | P | 跨 Agent 工具與設定檔遷移整合 | 開發環境設定遷移 | Tier 3 |
| 86 | `migrate-workflows` | 全域 Builtin | P, R | 舊版 Workflow 遷移至現代 Skills | 專案工作流標準化 | Tier 3 |
| 87 | `ml-best-practices` | 全域 Config / DAK | M, B | 機器學習與統計檢定最佳實踐 | 學生弱點預測模型與題庫難度校驗 | Tier 2 |
| 88 | `motion-showreel` | 專案級 | N | 代碼驅動之動畫影片與產品展示 | 官方展示影片與術科操作示範短片 | Tier 2 |
| 89 | `native_swarm` | 全域 Builtin | R | 多 Agent 協同作戰機制 | 大規模多模組並行維護 | Tier 3 |
| 90 | `notebook-guidance` | 全域 Config / DAK | B, P | Jupyter Notebook 交互式分析手冊 | 題庫數據分析研究筆記 | Tier 3 |
| 91 | `offers` | 專案級 | K, O | 課程方案、付費解鎖與促銷組合 | 專業版題庫與教師專用班級功能定價 | Tier 2 |
| 92 | `onboarding` | 專案級 | O, C | 新使用者首次啟用、Aha 時刻引導 | 學生第一次測驗與加入班級引導 | **Tier 1** |
| 93 | `paywalls` | 專案級 | O, C | 應用內升級頁面與權限攔截彈窗 | 高級功能與題目解析付費解鎖彈窗 | Tier 2 |
| 94 | `permissioned-github` | 全域 Builtin | G, P | 受控 GitHub API 存取與操作 | 安全 PR 與 Issue 查詢 | Tier 2 |
| 95 | `plugin` | 全域 Builtin | R | Antigravity 插件包打包與管理 | 自定義插件發布 | Tier 3 |
| 96 | `popups` | 專案級 | C, K | 彈窗、通知條、底部提示列優化 | 系統公告、交卷確認與即時提示 Modal | Tier 2 |
| 97 | `pricing` | 專案級 | K, O | 定價架構、階梯定價與商業模式 | 個人自學版 vs. 學校團案定價 | Tier 2 |
| 98 | `product-marketing` | 專案級 | O, K | 產品定位、ICP、競品差異定位 | 產品定位文檔 `.agents/product-marketing.md` | Tier 2 |
| 99 | `programmatic-seo` | 專案級 | L | 大規模結構化 SEO 頁面生成 | 605 題個別詳解與知識點 SEO 頁 | Tier 2 |
| 100 | `prospecting` | 專案級 | K | 潛在目標學校與教育機構篩選 | 技職學校科主任接觸名單 | Tier 4 |
| 101 | `public-relations` | 專案級 | K | 媒體報導、公關新聞稿與發布會 | 競賽獲獎或重大版本公開發布 | Tier 4 |
| 102 | `referrals` | 專案級 | K | 邀請碼推薦好友、學生互助獎勵 | 學生邀請同學加入班級激勵機制 | Tier 3 |
| 103 | `release-check` | 專案級 | I | 發布前品質、安全性與回歸檢核 | 正式發布與版本部署前最後閘門 | **Tier 1** |
| 104 | `resolving-mcp-region-configs` | 全域 DAK | B | 雲端 MCP 區域配置衝突修復 | 雲端服務區域配置 | Tier 4 |
| 105 | `reverse-engineer-marketing` | 專案級 | O | 競品成長軌跡與營銷動作逆向分析 | 傳統考照題庫 App 增長路徑研究 | Tier 3 |
| 106 | `revops` | 專案級 | K, O | 收入運營、線索評分與 CRM 流水線 | 學校合作案轉換追蹤 | Tier 4 |
| 107 | `run-workflow` | 全域 Builtin | R | Python 工作流動態協同調度 | 大規模批次檢查指令調度 | Tier 2 |
| 108 | `sales-enablement` | 專案級 | K | 學校推廣簡報、Demo 腳本與異議處理 | 拜訪高職資訊科簡報與試用指南 | Tier 3 |
| 109 | `schema` | 專案級 | L | 結構化資料 (JSON-LD) 標記規範 | 官方題庫與教育資源 Rich Snippets | Tier 2 |
| 110 | `schema-mapping` | 全域 Config / DAK | B | 資料庫異構資料來源 Schema 映射規格 | 題庫資料格式轉換與校驗 | Tier 2 |
| 111 | `seo-audit` | 專案級 | L | 技術 SEO、網站效能與搜尋索引檢測 | 全站 SEO 架構與中繼資料審查 | **Tier 1** |
| 112 | `signup` | 專案級 | O, C | 註冊登入流程優化、降低跳出率 | 快速註冊、身分選擇與防呆流程 | **Tier 1** |
| 113 | `site-architecture` | 專案級 | P, L | 全站資訊架構、五層目錄與導覽體系 | 既有五層網站架構維護與導覽優化 | **Tier 1** |
| 114 | `skill-repair` | 全域 Config | H | 損壞或安裝失敗之 Skill 修復 | 技能異常狀態修復 | Tier 2 |
| 115 | `sms` | 專案級 | K | 簡訊認證與重要考前通知 | 手機驗證碼與考前緊急簡訊 | Tier 4 |
| 116 | `social` | 專案級 | K | 社群貼文、學習打卡與公開承諾 | 學生測驗破千分社群分享圖文 | Tier 3 |
| 117 | `supabase` | 專案級 | B | Supabase 整合與客戶端資料庫操作 | 雲端資料庫操作參考 | Tier 3 |
| 118 | `supabase-postgres-best-practices` | 專案級 | B | PostgreSQL 索引最佳化與效能加固 | 資料庫查詢效能調優 | Tier 2 |
| 119 | `swarm_monitor` | 全域 Builtin | R | 多 Agent 協同卡死監控與解鎖 | 複雜任務監控 | Tier 4 |
| 120 | `swarm_narrator` | 全域 Builtin | R | 多 Agent 執行進度與故事旁白 | 協同進度記錄 | Tier 4 |
| 121 | `swarm_pane` | 全域 Builtin | R | Swarm 面板視覺化操作 | 介面操作 | Tier 4 |
| 122 | `ui-plugin-navigation` | 全域 Builtin | P | IDE UI 插件快捷導航 | 介面導航 | Tier 4 |
| 123 | `ui-ux-pro-max` | 專案級 | C, D, Q | 介面美學設計、配色、元件系統與圖表 | 全站介面改造、圖表與遊戲化體驗 | **Tier 1** |
| 124 | `vercel-composition-patterns` | 專案級 | A | React 複合元件設計與架構解耦 | 題庫題幹/選項、彈窗元件架構重構 | **Tier 1** |
| 125 | `vercel-react-best-practices` | 專案級 | A, F | Vercel 官方 React/Next.js 效能準則 | 避免無效重繪、清理監聽、提升載入 | **Tier 1** |
| 126 | `video` | 專案級 | N | 影片腳本、Remotion 代碼驅動影片 | 術科解題示範動態影片 | Tier 3 |
| 127 | `web-design-engineer` | 專案級 | A, C | 兼具工程與美學之高品質前端實作 | 現代感網頁組裝與高品質 CSS 排版 | **Tier 1** |
| 128 | `web-design-guidelines`| 專案級 | E, C | 網頁介面無障礙、可用性與設計審查 | 全站 A11y 審查與焦點動線加固 | **Tier 1** |
| 129 | `web-video-presentation` | 專案級 | N | 網頁演示影片與點擊簡報互動 | 平台功能導覽互動演示 | Tier 3 |
| 130 | `logo-design.backup-20261102-193416` | 全域 Config | J | 備份技能目錄 | 歷史存檔（不主動使用） | Tier 4 |

---

## 三、Skills 使用策略分級（Tiering Strategy）

- **Tier 1（核心必備 · 17 個）**：日常開發、視覺審查、效能優化與發布防線必備，優先採用。
  - `bug-fixing`, `feature-development`, `release-check`, `hallmark`, `impeccable`, `design-taste-frontend`, `frontend-design`, `ui-ux-pro-max`, `emil-design-eng`, `web-design-engineer`, `web-design-guidelines`, `vercel-react-best-practices`, `vercel-composition-patterns`, `copy-editing`, `copywriting`, `humanizer`, `seo-audit`。
- **Tier 2（任務導向 · 38 個）**：針對特定模組（如註冊登入、A11y、特定題庫功能、數據庫調優）觸發使用。
- **Tier 3（專業領域 · 45 個）**：大數據分析、特定行銷宣傳、影片生成、進階圖形處理等特定 Phase 使用。
- **Tier 4（暫不使用 / 歷史備份 · 30 個）**：外部雲端維運（GCP/Spark）、過度行銷（SMS/冷信）或重複備份目錄。
