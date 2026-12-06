# 碼上學｜CODE TO KNOW 全平台差距、衝突與去重分析（CTK_PLATFORM_GAP_ANALYSIS）

- **日期**：2026-12-06
- **盤點原則**：每項衝突、重複與缺漏均以實際檢視之檔案路徑、程式碼符號及測試輸出為證，不隱瞞未完成實況。

---

## 一、重大衝突與不一致項目（Conflicts & Mismatches）

| 編號 | 衝突類別 | 具體檔案與實碼證據 | 風險與影響 | 建議修正方向 |
| :---: | :--- | :--- | :--- | :--- |
| **C-01** | **術科題組名稱嚴重衝突 & 非官方殘留字樣** | `frontend/src/utils/practicalTaskCodeMap.ts` L22–78 將 `104302~104305` 錯標為「運動休閒廣場 / 線上資訊展 / 國家公園介紹 / 樂活日照中心」；同時 `practicalTasksData.ts` 某預設範本 `defaultHtmlCode` 仍含 `'台灣美食精緻巡禮'`（被 `practicalTaskCodeMap.ts` 自己列為禁用關鍵字）。 | 學生與開發者混淆正式試題題組一～五（「校園社團介紹網 / 運動廣場連結網 / 國家公園介紹網 / 網路行銷購物網 / 書曼的旅遊相簿」）。 | 立即校正 `practicalTaskCodeMap.ts` 名稱與清除「台灣美食」範本字串，改以單一題組常數檔為唯一事實來源。 |
| **C-02** | **L5 系統營運介面雙入口與 403 權限衝突** | 舊頁 [SystemOpsDashboardPage.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/pages/system-ops/SystemOpsDashboardPage.tsx) (`#ops`) 允許 `SYSTEM_OPERATOR` 進入卻呼叫 `GET /api/admin/audit-logs`（後端回傳 **403**）；新頁 [AdminDashboardPage.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/pages/public/AdminDashboardPage.tsx) (`#admin/system`, `database`, `security`, `ai`) 才是完整 L5 控制台。另 [CTK_ADMIN_01_RBAC_MATRIX.md](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/reports/CTK_ADMIN_01_RBAC_MATRIX.md) L41 誤列不存在之 `/api/system/overview`。 | `SYSTEM_OPERATOR` 點入 `#ops` 時稽核區塊報 403 且無實質資源/GAS/安全監控。 | 停用／重導 `#ops` 至 `#admin/system`，移除 `SystemOpsDashboardPage` 冗餘舊頁，並修正文件刪除虛構路由 `/api/system/overview`。 |
| **C-03** | **`ADMIN` 與 `PLATFORM_ADMIN` 後端雙向互擴權限漏洞** | [authorize.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/middleware/authorize.ts) L12–21 `expandCompatibleRoles()` 將 `ADMIN` <-> `PLATFORM_ADMIN` 雙向互擴，導致 `admin.routes.ts` 標記為 `requireRoles(['PLATFORM_ADMIN'])` 的角色授權與系統設定路由實際上對純 `ADMIN` 帳號也放行。 | 業務一般管理員 `ADMIN` 可越界操作僅限平台總管 `PLATFORM_ADMIN` 之角色授權與系統安全參數。 | 將 `expandCompatibleRoles()` 改為**單向繼承**（`PLATFORM_ADMIN` 擁有 `ADMIN` 權限，反之不成立）。 |
| **C-04** | **術科課程資料雙軌分裂（13 步 vs 45+26=71 步）** | `#practical` (`PracticalLearningPage`) 預設模式與 `#student/practical` (`PracticalHomePage` / `LessonPage`) 讀取 `practicalTeachingModules.ts`（僅 13 步、存 `localStorage`），僅 `spec` 模式讀 `unifiedPracticalCurriculumData.ts`（71 步）且 `PracticalSandboxPage` 也只存 `localStorage`。 | 學生在不同術科分頁看到的步驟數與進度條完全不一致，且未同步至後端 PostgreSQL。 | 統一為單一術科學習路由與單一課程資料流，所有步驟與沙盒代碼一律同步 `/api/practical-tasks/*`。 |
| **C-05** | **Staging 前後端嚴重版本落差** | Render Staging Web 已提供新版 `isolated-admin-shell` 與 `ctkResourceCatalog`；但 Render Staging API 仍停留在 `3ddd7ff`（實測 `/api/resources/catalog` 與 `/api/practical-tasks/1?version=VERSION_A` 皆 **HTTP 404**）。 | 線上 Staging 網站部分新介面請求後端遭遇 `404`。 | 依 `CTK_STAGING_DEPLOYMENT_2026-12-06.md` 完成 Staging DB Migration #6/#7 與 Render Staging API 同步重部署。 |
| **C-06** | **歷史 P08 命名衝突與進度文件基準差異** | `PROJECT_20_PHASE_KNOWLEDGE_BASE.md`（Rank 1：P08 = 技術選型與系統架構設計，進度凍結 `49.166860%`）與 `MASTER_20_PHASE_REORGANIZATION_PLAN.md`（Wave 0 將 P08 寫為班級管理）定義不一致。 | 團隊或 Agent 對 P08 與階段權重容易誤判。 | 嚴守 Rank 1 總綱：P08 固定為「技術選型與系統架構設計」，班級管理明確歸屬 P15（L3）。 |
| **C-07** | **小處 UI/文案與實作落差** | (1) `AdminDashboardPage.tsx` 含 4 塊不可達死碼 JSX tab 及誤寫「單選 525 + 複選 80」（JSON 實為 605 單選）；(2) `StudentClassJoinModal.tsx` 已打真實 `/api/classrooms/join` 卻仍顯示「Local Mock」；(3) `Class` 邀碼實為 6 碼但多份舊文件寫 8 碼。 | 造成產品內外呈現不一致。 | 清理死碼與過時文案，對齊真實資料規格。 |

---

## 二、前端／Schema 有雛形但後端未補齊之功能（Frontend-Only / DB-Only）

| 類別 | 缺漏功能 | 現況盤點細節 | 補強價值（高／中／低） |
| :--- | :--- | :--- | :---: |
| **學生學習管理** | 筆記、題目收藏、教材收藏、最近瀏覽雲端持久化 | Schema 已有 `QuestionBookmark`（含 `note`）但 **0 支 API**，全部存 `localStorage` (`studentStudyToolsStorage.ts`)；`TheoryPracticePage` 單題對錯也未完整調用 `wrongQuestionApi.practiceReview`。 | **高**（學生換電腦／機房練習資料會遺失） |
| **遊戲化與排行榜** | 5 款遊戲分數、XP、徽章、每日任務、排行榜後端持久化 | Schema **0 張遊戲表**、後端 **0 支遊戲 API**，全靠 `localStorage`；`teacherGameTaskManager` 與 `adminGameConfigManager` 皆為彼此孤立原型。 | **高**（實現真實師生任務閉環與防作弊成績） |
| **AI 學習助理** | AI Coach 後端對話 API 與既有防護引擎掛接 | Schema 已有 `AIChatSession`/`AIChatMessage` 但 **0 支 API**；`aiSafetyFilter.ts` 與 `codeLintRuleEngine.ts` 已寫完並有單測卻完全沒被 `AICoachPage.tsx` 呼叫；未串接題庫／沙盒代碼。 | **高**（讓 AI 從前端玩具展示升級為有上下文的學習助教） |
| **教師進階教學 (L3)** | 教師班級公告、班級錯題熱區、自訂試卷題庫、即時考試監控、AI 權限派送 | 教師公告目前只存 `localStorage`；班級熱區僅寫在限管理員的 `admin/classes/:id`；`ExamAnswerSnapshot` 只在交卷寫入故無即時考試監控；無教師自建題庫 `creatorId` 欄位。 | **高**（補齊真實高中職課堂教學痛點） |
| **公開網站 (L1)** | 獨立 FAQ 頁面 | 無任何 `/faq` 路由或獨立 FAQ 元件。 | **中**（降低新生與申請教師疑問） |
| **管理後台 (L4)** | 教師申請單撤銷狀態端點 (`revoke`) | 目前只有管理員撤銷角色 `PATCH /api/admin/users/:id/role`，申請單本身沒有「已撤銷」狀態與原因紀錄表單。 | **中** |
| **系統監控 (L5)** | APM API 延遲／錯誤率統計、自動化巡檢寫入 `SystemAlert`、429 Rate Limit 寫入 `SecurityEvent`、`maintenance_notice` 前台橫幅、雲端備份紀錄持久化 | `SystemAlert`/`SecurityEvent`/`SystemSetting` 表已備齊，但缺乏背景 API 指標收集器與 429 Hook，前台亦未讀取 `maintenance_notice`。 | **中～高**（真正滿足正式營運級可觀測性） |

---

## 三、外部環境／雲端阻塞項目（Blocked / Needs User Action）

1. **Staging 雲端未對齊**：Migration #6（`CTK-RESOURCE-01`）、Migration #7（`CTK-ADMIN-01`）＋ `seed:resources:staging`＋ Render `code-to-know-staging-api` 重新部署（目前仍於 `3ddd7ff`）。
2. **GAS 官方郵件閘道**：遠端 Google Apps Script 版本 `UNKNOWN`，需帳號擁有者覆蓋貼入最新 5 檔、確認 Google 帳號名稱為 `CODE TO KNOW`、設定 Script Properties 並完成 `--probe-gas` 10/10 驗收。
3. **Private Storage 環境變數驗證**：Supabase Staging `teacher-verification-docs` 與 `learning-resources` Bucket 須配合 Render 環境變數（`SUPABASE_STORAGE_URL`, `SUPABASE_STORAGE_SERVICE_KEY`）實傳驗證。
4. **獨立後端 LLM API 金鑰**：若未來決定啟用外部雲端 LLM（非離線規則），須另行評估預算、模型選定與配額熔斷機制（現有 `OFFLINE_RULES` 仍為完全合規之無費率安全方案）。
