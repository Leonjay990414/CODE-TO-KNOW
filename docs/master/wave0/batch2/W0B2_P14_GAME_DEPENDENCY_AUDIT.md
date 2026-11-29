# CODE TO KNOW｜第 0 波・第二批：P14 遊戲模組依賴與接軌稽核報告
# (W0B2_P14_GAME_DEPENDENCY_AUDIT.md)

**文件識別碼**：W0B2-DOC-006-GAME-DEPENDENCY-AUDIT  
**發布日期**：2026-11-19  
**專案名稱**：碼上學｜CODE TO KNOW (AI 智慧學習與教育科技平台)  
**工作階段**：第 0 波・第二批 (Wave 0 — Batch 2)  
**重點核對項目**：P14 遊戲模組全清冊、`P14-GAM-014` (教師遊戲作業)、`P14-GAM-015` (管理員遊戲配置)  
**原則**：本批只進行依賴盤點與規格比對，不得擅自新增資料庫表、API 或修改功能程式碼。

---

## 一、P14 遊戲化學習全模組 16 項 UID 實況核對矩陣

| UID 代碼 | 功能名稱 | 實作檔案與程式碼路徑 | 前端 React 實作 | 後端 API 依賴 | 資料庫依賴 | 權限要求 | 測試覆蓋檔案 | 成熟度判定 |
| :---: | :--- | :--- | :---: | :---: | :---: | :---: | :--- | :---: |
| **P14-GAM-001** | 遊戲學習中心大廳 | `frontend/src/pages/public/GameCenterPage.tsx` | ✓ (正式頁) | - | - | 公開/學生 | `game-center.test.ts` | **PASS** |
| **P14-GAM-002** | HTML 程式拼圖遊戲 | `frontend/src/pages/public/CodePuzzlePage.tsx` | ✓ (正式頁) | - | - | 公開/學生 | `code-puzzle.test.ts` | **PASS** |
| **P14-GAM-003** | CSS 樣式大師解題 | `frontend/src/pages/public/CSSDesignerPage.tsx` | ✓ (正式頁) | - | - | 公開/學生 | `css-designer-game.test.ts` | **PASS** |
| **P14-GAM-004** | BugHunter 除錯獵人 | `frontend/src/pages/public/BugHunterPage.tsx` | ✓ (正式頁) | - | - | 公開/學生 | `bug-hunter-game.test.ts` | **PASS** |
| **P14-GAM-005** | QuizRush 競速問答 | `frontend/src/pages/public/QuizRushPage.tsx` | ✓ (正式頁) | - | - | 公開/學生 | `quiz-rush-game.test.ts` | **PASS** |
| **P14-GAM-006** | WebBuilder 網頁冒險家| `frontend/src/pages/public/WebBuilderPage.tsx` | ✓ (正式頁) | - | - | 公開/學生 | `web-builder-game.test.ts` | **PASS** |
| **P14-GAM-007** | 競速問答倒數引擎 | `frontend/src/utils/quizRushEngine.ts` | ✓ (引擎) | - | - | 學生 | 單元測試通過 | **PASS** |
| **P14-GAM-008** | 遊戲成就與徽章核發 | `frontend/src/utils/gameAchievementEngine.ts` | ✓ (引擎) | 待接 | 待接 | 學生 | `phase5-p14-gam-advanced.test.tsx`| **PASS (本地)** |
| **P14-GAM-009** | 遊戲關卡任務簡報 | `frontend/src/components/GameBriefingModal.tsx` | ✓ (組件) | - | - | 公開/學生 | `game-onboarding-ux.test.ts` | **PASS** |
| **P14-GAM-010** | 每日任務生成引擎 | `frontend/src/utils/dailyQuestEngine.ts` | ✓ (引擎) | 待接 | 待接 | 學生 | `phase5-p14-gam-advanced.test.tsx`| **PASS (本地)** |
| **P14-GAM-011** | 遊戲 Session 防作弊 | `frontend/src/utils/gameStorage.ts` | ✓ (儲存層) | 待接 | 待接 | 學生 | `game-session-resilience.test.ts` | **PASS (本地)** |
| **P14-GAM-012** | 遊戲與課綱互鎖機制 | `frontend/src/utils/gameLearningInterlock.ts` | ✓ (引擎) | 待接 | 待接 | 學生 | `phase5-p14-gam-advanced.test.tsx`| **PASS** |
| **P14-GAM-013** | 排行榜與計分規則 | `frontend/src/data/gameAchievementsData.ts` | ✓ (靜態規則)| 待接 | 待接 | 學生 | 單元測試通過 | **PARTIAL** |
| **P14-GAM-014** | 教師遊戲作業派發管理 | `frontend/src/utils/teacherGameTaskManager.ts` | ✓ (本地原型)| 待接 API | `ClassAssignment` | TEACHER | `phase5-teacher-admin-game-integration.test.tsx`| **PARTIAL (70%)** |
| **P14-GAM-015** | 管理員遊戲全域配置 | `frontend/src/utils/adminGameConfigManager.ts` | ✓ (本地原型)| 待接 API | `SystemConfig` (待建)| ADMIN | `phase5-teacher-admin-game-integration.test.tsx`| **PARTIAL (70%)** |
| **P14-GAM-016** | 多角色遊戲權限互鎖 | `TeacherDashboardPage`, `AdminDashboardPage` | ✓ (整合介面)| 待接 API | 待接 | TEACHER/ADMIN | 整合測試通過 | **PARTIAL** |

---

## 二、重點核對：P14-GAM-014 (教師遊戲作業派發)

### 1. 現況深度查驗
- **前端實作位置**：`frontend/src/utils/teacherGameTaskManager.ts` (260 行)
- **接入頁面**：`frontend/src/pages/public/TeacherDashboardPage.tsx`
- **當前機制**：採用 `LocalStorage` 儲存，Key 為 `ctk_teacher_game_tasks:${teacherId}:${classroomId}`，具備嚴格的**班級與教師資料隔離**。
- **支援功能**：
  - 選擇班級、遊戲類型 (5 大遊戲)、關卡編號 (Level 1~5)。
  - 設定 1～3 星通關目標、繳交截止日、作業說明備註。
  - 支援作業讀取、修改與撤銷（軟刪除/切換 `isActive`）。
- **當前限制與缺口**：作業資料僅存在於指派教師的當前瀏覽器中，學生端無法透過網路即時接收。
- **後端與資料庫依賴**：
  - 前置依賴 UID：`P08-CLS-001` (班級管理), `P04-DB-003` (Prisma Schema)。
  - 資料庫實體：Prisma 綱要已有 `model ClassAssignment`，具備 `classId`, `title`, `description`, `dueDate` 等欄位。
  - 所需後端 API：`POST /api/classrooms/:id/assignments`、`GET /api/classrooms/:id/assignments`。

---

## 三、重點核對：P14-GAM-015 (管理員遊戲全域配置)

### 1. 現況深度查驗
- **前端實作位置**：`frontend/src/utils/adminGameConfigManager.ts` (240 行)
- **接入頁面**：`frontend/src/pages/public/AdminDashboardPage.tsx`
- **當前機制**：採用 `LocalStorage` 儲存，Key 為 `code_to_know_admin_game_configs`。
- **支援功能**：
  - 5 大遊戲全域開關 (`isEnabled`)。
  - 關卡難度參數覆寫 (`timeLimitSeconds`, `minPassScore`, `maxHintsAllowed`)。
  - 恢復出廠預設值 (`resetToDefaultGameConfigs`)。
- **當前限制與缺口**：配置變更僅影響本機前端遊戲運行，未持久化至雲端伺服器。
- **後端與資料庫依賴**：
  - 前置依賴 UID：`P16-ADM-001` (管理員後台), `P05-SEC-002` (RBAC ADMIN 權限)。
  - 資料庫實體：Prisma 尚缺少專屬之 `SystemConfig` 或 `GameGlobalConfig` 模型。
  - 所需後端 API：`GET /api/admin/game-configs`、`PUT /api/admin/game-configs/:gameType`。

---

## 四、P14 接軌雲端之前置依賴鏈條 (Prerequisites Chain)

```mermaid
flowchart TD
    P04_DB["P04-DB-003: Prisma Schema 定義"]
    P05_SEC["P05-SEC-002: RBAC 角色授權 (TEACHER/ADMIN)"]
    P08_CLS["P08-CLS-001: 班級建立與成員管理 API"]
    
    API_Assign["待建: /api/classrooms/:id/assignments API"]
    API_Config["待建: /api/admin/game-configs API"]
    
    GAM_014["P14-GAM-014: 教師遊戲作業派發 (目前 70%)"]
    GAM_015["P14-GAM-015: 管理員遊戲全域配置 (目前 70%)"]
    
    P04_DB & P05_SEC & P08_CLS --> API_Assign --> GAM_014
    P04_DB & P05_SEC --> API_Config --> GAM_015
```

> **結論**：
> `P14-GAM-014` 與 `P14-GAM-015` 目前已在前端層次完成 70% 的規格驗證與單元測試。其邁向 100% PASS 的關鍵在於後端開闢正式作業 API 與資料庫連線，此工作規劃於後續正式波次執行，本批次保持 70% 客觀標記。
