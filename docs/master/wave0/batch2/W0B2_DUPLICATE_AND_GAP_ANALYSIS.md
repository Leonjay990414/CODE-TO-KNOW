# CODE TO KNOW｜第 0 波・第二批：重複工作、遺漏需求與不一致性深度分析報告
# (W0B2_DUPLICATE_AND_GAP_ANALYSIS.md)

**文件識別碼**：W0B2-DOC-003-GAP-ANALYSIS  
**發布日期**：2026-11-19  
**專案名稱**：碼上學｜CODE TO KNOW (AI 智慧學習與教育科技平台)  
**工作階段**：第 0 波・第二批 (Wave 0 — Batch 2)  
**分析維度**：A. 重複實作與冗餘 ｜ B. 遺漏需求與斷層 ｜ C. 跨層級不一致性  
**規則**：每項問題均配賦唯一 ID，禁止重複計算，提供具體程式路徑與下一步改善建議。

---

## 一、A 類：重複實作與冗餘項目清單 (Duplications)

| 唯一問題 ID | 類別 | 重複現象描述 | 涉及檔案與路徑 | 影響與風險評估 | 處置建議 (Proposed Action) |
| :---: | :--- | :--- | :--- | :--- | :--- |
| **DUP-001** | 代碼與頁面 | 術科沙盒與獨立編輯器功能高度重疊 | `frontend/src/pages/student/practical/PracticalSandboxPage.tsx`<br>`frontend/src/pages/public/CodeEditorPage.tsx` | 兩者皆提供 HTML/CSS/JS 即時 iframe 沙盒與代碼編輯，造成維護成本倍增 | 抽離共用之 `SandboxEditorCore` 組件，沙盒專注題目驗證，編輯器專注自由創作 |
| **DUP-002** | 頁面與路由 | 術科舊版步進頁與新版術科大廳雙軌並存 | `frontend/src/pages/public/PracticalLearningPage.tsx`<br>`frontend/src/pages/student/practical/StudentPracticalHubPage.tsx` | 舊版頁面雖已加掛橫幅引導至新大廳，但兩個 Page Key 同時註冊於導航 | 第三批維持相容橫幅，後續版本標記舊版為廢棄（Deprecated） |
| **DUP-003** | 文件與清冊 | 根目錄 `docs/` 與 `docs/master/` 存在重複 Master 檔 | `docs/MASTER_*.md` (根層)<br>`docs/master/MASTER_*.md` (正規子目錄) | 歷史多輪產出導致根目錄與 `master/` 各有一份 Master 清冊，易致讀取混淆 | 統一確立 `docs/master/` 為唯一事實來源，根層舊檔標記歸檔指引 |
| **DUP-004** | 素材檔案 | 壓縮封存包與解壓目錄同時存在於專案中 | 根目錄 `173003B13.7z` (91MB), `題組二_五.7z` (23MB)<br>目錄 `173003B13/`, `題組一~五答案/` | 大體積壓縮檔佔據空間，若誤加入 Git 將致儲存庫急遽肥大 | 嚴格確保 `.7z` 檔案受 `.gitignore` 排除，靜態資產全數由解壓目錄提供 |
| **DUP-005** | 空目錄冗餘 | 根目錄 `games/` 為空資料夾 | 根目錄 `games/` | 早期規劃遊戲獨立放置，後已全數重構為 React 組件置於 `pages/public/` | 第三批評估移除該空資料夾或建立 `README.md` 說明遷移歷程 |
| **DUP-006** | 代理人快取 | 50+ 個外部代理人小數點快取目錄堆積 | 根目錄 `.adal/`, `.aider-desk/`, `.codeartsdoer/` 等 | 多工具切換時產生的臨時快取，使根目錄過於雜亂 | 確認已被 `.gitignore` 排除，第三批建立安全清理或忽略規則 |
| **DUP-007** | 技能庫副本 | 全域與外掛技能存在同名副本 | `C:\Users\user\.gemini\config\skills\` vs `.agents/skills/` (如 `dbt-bigquery` 等) | 外部外掛載入時覆蓋本機設定 | 鎖定專案 `.agents/skills/` 為唯一專案優先層級 |

---

## 二、B 類：遺漏需求與系統斷層分析 (Gaps)

| 唯一問題 ID | 斷層類別 | 缺口詳細描述 | 涉及檔案與模組 | 阻斷或缺漏程度 | 補強方案 (Mitigation Plan) |
| :---: | :--- | :--- | :--- | :---: | :--- |
| **GAP-001** | UI 有 / 後端無 | 教師遊戲作業派發僅使用 LocalStorage | `teacherGameTaskManager.ts`<br>`TeacherDashboardPage.tsx` | **PARTIAL (70%)** | Prisma 已具 `ClassAssignment`，待實作 `/api/classrooms/:id/assignments` 路由 |
| **GAP-002** | UI 有 / 後端無 | 管理員遊戲全域配置僅存於當前瀏覽器 | `adminGameConfigManager.ts`<br>`AdminDashboardPage.tsx` | **PARTIAL (70%)** | 待於 Prisma 建立 `SystemConfig` 表，並新增管理員配置 API |
| **GAP-003** | UI 有 / 後端無 | AI 家教互動採用擬真離線生成 | `AICoachPage.tsx`<br>`aiFallbackEngine.ts` | **PROTOTYPE** | 介面已標註展示版；待後端開闢 `/api/ai/chat` 連接正式 LLM API |
| **GAP-004** | UI 有 / 後端無 | 個人錯題本與標記複習未跨裝置同步 | `wrongQuestionsStorage.ts`<br>`LearningProgressPage.tsx` | **PROTOTYPE** | Prisma 已具 `WrongQuestionRecord`，待實作錯題本同步 API |
| **GAP-005** | UI 有 / 後端無 | 模擬測驗歷史成績單僅存本機瀏覽器 | `mockExamStorage.ts`<br>`MockExamPage.tsx` | **PROTOTYPE** | Prisma 已具 `ExamAttempt`，待實作測驗歷程上傳 API |
| **GAP-006** | UI 有 / 後端無 | 系統通知中心目前僅使用本機暫存 | `NotificationCenterModal.tsx`<br>`notificationStorage.ts` | **PARTIAL** | Prisma 已具 `Announcement`，待實作公告拉取與已讀 API |
| **GAP-007** | 後端有 / UI 缺 | 驗證信箱與重設密碼缺少獨立前端頁面 | `backend/src/modules/auth/`<br>`AuthModal.tsx` | **PARTIAL** | 目前依賴 Modal 流程，缺少 `/verify-email?token=...` 與 `/reset-password?token=...` 獨立路由頁 |
| **GAP-008** | DB 有 / 後端缺 | 知識標籤與弱點分析 Model 尚未實作控制器 | `backend/prisma/schema.prisma`<br>(`QuestionTag`, `StudentWeaknessAnalysis`)| **NOT STARTED** | 待在後端建立對應之 Service 與 Controller 邏輯 |
| **GAP-009** | 外部通訊斷層 | 電子郵件發送服務目前為離線 Mock 佇列 | `backend/src/services/email.provider.ts`<br>`emailQueueService.ts` | **NOT VERIFIED** | 正式上線前需於環境變數注入 Resend 或 SendGrid 發信金鑰 |
| **GAP-010** | 資料庫雲端斷層 | 正式 Supabase 雲端資料庫連線受安全隔離 | `backend/src/config/db-validation.ts` | **BLOCKED (AUTH-03)**| 未獲授權前嚴禁連線，待發布前夕進行專屬連線握手 |

---

## 三、C 類：跨層級不一致性問題清冊 (Inconsistencies)

| 唯一問題 ID | 不一致範疇 | 不一致實況說明 | 影響元件/檔案 | 修正難度 | 建議校準方案 |
| :---: | :--- | :--- | :--- | :---: | :--- |
| **INC-001** | 實體目錄 vs 邏輯層次 | 21 個前端頁面扁平置於 `pages/public/`，而非歸入對應之五層架構子目錄 | `frontend/src/pages/public/*`<br>`frontend/src/pages/student/`, `teacher/`, `platform-admin/` | 中 | 目前五層子目錄僅放 `README.md`；待後續重構批次逐步遷移頁面至對應子目錄，保持 Import 路徑不中斷 |
| **INC-002** | 數據真實性 vs 首頁標籤 | 首頁統計數字展示「98% 通過率」、「12,000+ 題庫」等指標，目前雖加註展示標籤，但非即時 SQL 計算 | `frontend/src/components/Hero.tsx`<br>`frontend/src/pages/public/HomePage.tsx` | 低 | 嚴格維持【展示版/預設數據】標示，待雲端資料庫正式連線後串接即時統計 API |
| **INC-003** | 登入模式切換行為 | `api.ts` 在 Demo 模式下優雅降級為 SessionStorage；但當非 Demo 且後端斷線時，部分頁面呈現 Network Error 而非友善提示 | `frontend/src/services/api.ts`<br>`frontend/src/context/AuthContext.tsx` | 低 | 強化全站錯誤邊界 (Error Boundary)，在 API 斷線時給予清晰之「切換至展示模式」按鈕 |
| **INC-004** | 術科題組代碼引用差異 | 部分元件以 `task-1`~`task-5` 稱呼，部分以官方代號 `104301`~`104305` 稱呼 | `practicalTasksData.ts`<br>`unifiedPracticalCurriculumData.ts` | 低 | 建立統一之 `TASK_CODE_MAP` 對照常數，全面強制雙向映射 |
| **INC-005** | L4 與 L5 後台共用問題 | 早期將伺服器健康度與資料庫延遲置於 `AdminDashboardPage.tsx`，混淆 L4 管理與 L5 營運責任 | `AdminDashboardPage.tsx`<br>`SystemOpsDashboardPage.tsx` | **已修正 (PASS)** | 本次已徹底分流：L4 專注審核與業務日誌，L5 專注系統連線即時探測 |
