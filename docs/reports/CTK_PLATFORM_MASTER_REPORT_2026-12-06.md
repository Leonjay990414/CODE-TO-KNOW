# WAVE CTK-PLATFORM-MASTER-01｜CODE TO KNOW 全平台總體盤點與整合總報告

- **報告日期**：2026-12-06
- **專案**：碼上學｜CODE TO KNOW
- **作業模式**：嚴格唯讀盤點、架構整合與藍圖重建（無程式碼改動、無破壞性 Migration、未覆蓋使用者髒檔、未觸動 `main` 與 Production）
- **Git 基準**：`develop`（`HEAD = origin/develop = 7aac39bf1b3b467f5b52c330ce2f8dbeb5efb4dd`，簡碼 `7aac39b`）

---

## 一、交付文件全集索引（共 7 份正式文件）

本次整合審計於不製造重複架構文件之前提下，正式建立下列 7 份權威統合文件：

1. **全平台總體藍圖**：[CTK_PLATFORM_MASTER_BLUEPRINT.md](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/architecture/CTK_PLATFORM_MASTER_BLUEPRINT.md)
2. **全功能真實盤點清冊**：[CTK_PLATFORM_FEATURE_INVENTORY.md](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/architecture/CTK_PLATFORM_FEATURE_INVENTORY.md)
3. **角色權限與 SoD 矩陣**：[CTK_PLATFORM_ROLE_PERMISSION_MATRIX.md](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/architecture/CTK_PLATFORM_ROLE_PERMISSION_MATRIX.md)
4. **五大層級資料流架構**：[CTK_PLATFORM_DATA_FLOW.md](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/architecture/CTK_PLATFORM_DATA_FLOW.md)
5. **跨端差距、衝突與去重分析**：[CTK_PLATFORM_GAP_ANALYSIS.md](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/architecture/CTK_PLATFORM_GAP_ANALYSIS.md)
6. **P01–P20 整合演進路線圖**：[CTK_PLATFORM_IMPLEMENTATION_ROADMAP.md](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/architecture/CTK_PLATFORM_IMPLEMENTATION_ROADMAP.md)
7. **本整合總報告**：[CTK_PLATFORM_MASTER_REPORT_2026-12-06.md](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/reports/CTK_PLATFORM_MASTER_REPORT_2026-12-06.md)

---

## 二、本次實碼與資料庫深度核查關鍵證據

1. **Prisma Schema 與 Migration 實況**：[backend/prisma/schema.prisma](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/prisma/schema.prisma) 共定義 **50 個 Model**、**9 個 Enum**，對應 `backend/prisma/migrations/` **7 份遷移檔**。其中 `AIChatSession`、`AIChatMessage`、`QuestionBookmark` 與 `TeacherProfile` 屬已建表但尚未建置對應 REST API。
2. **後端路由實際掛載**：[backend/src/app.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/app.ts) 掛載 14 組路由器（`auth`, `teachers`, `admin`, `classrooms`, `certifications`, `questions`, `exams`, `wrong-questions`, `practical-tasks` + `/api/practicals` 別名, `student`, `announcements`, `notifications`, `admin/email`, `resources`）＋公開 `GET /api/health`；**不存在** `/api/ai*`、`/api/games*` 與 `/api/system/*`。
3. **錯題 `MASTERED` 規則實證**：[wrongQuestion.service.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/modules/wrong-questions/wrongQuestion.service.ts) L6 與 L160–197 確實以 `MASTERY_CONSECUTIVE_THRESHOLD = 2` 執行（1 對升級 `REVIEWING`、連續 2 對升級 `MASTERED`、任一錯誤重設 `UNRESOLVED`）。缺口在於前端 `TheoryPracticePage.tsx` 單題現場答對尚未全面呼叫 `/api/wrong-questions/:id/practice`。
4. **AI Coach 真相核對**：後端 [WeaknessDiagnosisService](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/modules/students/weaknessDiagnosis.service.ts) 連接真實 DB 做確定性 WI 弱點運算；`AICoachPage.tsx` 則為前端離線規則展示原型，且 `aiSafetyFilter.ts`、`codeLintRuleEngine.ts` 兩支已完成單測的模組目前呈孤立未掛接 UI 狀態；`/api/admin/ai-status` 誠實回傳 `OFFLINE_RULES` 與 `tokenUsage: null`。
5. **官方題庫與術科素材數量實核**：
   - `officialTheoryQuestionBank.json`：**605 題單選**（01:236、02:233、03:71、04:65；0 題複選；與 `#admin/standards` 舊文案「525+80」不符）。
   - `commonTheoryQuestionBank.json`：**519 題共同科目**（90006:99, 90007:100, 90008:100, 90009:100, 90011:120）。
   - `officialPracticalRules.ts`：**35 條靜態評測規則**（題組一～題組五各 7 條）。
   - `practicalTeachingModules.ts`（13 步，含 `localStorage`）與 `unifiedPracticalCurriculumData.ts`（Version A 45 步 + Version B 26 步 = 71 步）雙軌並存；且 `practicalTaskCodeMap.ts` T2–T5 名稱與其他資料檔衝突、某預設 HTML 範本殘留 `'台灣美食精緻巡禮'`。
6. **L5 營運系統衝突與權限細節**：
   - 舊 `SystemOpsDashboardPage.tsx` (`#ops`) 與新 `AdminDashboardPage.tsx` (`#admin/system|database|security|ai`) 重複，且 `#ops` 誤導 `SYSTEM_OPERATOR` 請求 `/api/admin/audit-logs` 遭後端 403。
   - `authorize.ts` `expandCompatibleRoles()` 雙向互擴 `ADMIN` <-> `PLATFORM_ADMIN`，導致原本限定 `PLATFORM_ADMIN` 的路由對 `ADMIN` 也放行，建議改為單向繼承。
   - `CTK_ADMIN_01_RBAC_MATRIX.md` 誤列不存在之 `/api/system/overview`，須在下次文件修訂同步移除。
7. **郵件架構統一狀況**：`auth.service.ts` 等全部活躍模組已全面強制透過 PostgreSQL 持久化管線 [persistent-email.service.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/services/persistent-email.service.ts) 送往 GAS，舊版 `email.service.ts` 已被硬性阻斷不得降級使用。

---

## 三、Git、工作區與環境實況（截至 2026-12-06）

- **目前 Git 分支與 SHA**：`develop`（`HEAD = origin/develop = 7aac39bf1b3b467f5b52c330ce2f8dbeb5efb4dd`）；`main` 未觸動。
- **保留中未提交／未追蹤之使用者既有檔案**（本次唯讀盤點完整保留、絕不覆蓋）：
  - `M scripts/database/backup-supabase-staging.ps1`（僅 LF/CRLF 差異）
  - `M scripts/database/rollout-supabase-staging.ps1`（僅 LF/CRLF 差異）
  - `M 新增 文字文件.txt`（本機密鑰筆記檔，不提交、不輸出）
  - `?? docs/reports/CTK_AI_01_AUDIT_2026-12-05.md`
  - 本次新建 7 份正式架構與總報告文件（見第一節）。
- **自動化測試與本機實況**（最新執行記錄）：
  - Backend `tsc` 0 錯誤；Frontend `tsc && vite build` 0 錯誤；離線測試 `npm --prefix backend run test:offline`：**49 檔 / 589 項 PASS**（排除需本機 DB 憑證之 `*.db.test.ts`）。
  - 本機單一前端 `http://localhost:3000` + 後端 `http://localhost:4001`（`/api/health` HTTP 200、`db: connected`）運行穩定。
- **Staging 現況**：
  - `verify:staging:smoke` **7/7 PASS**、Staging `/api/health` HTTP 200。
  - Render Staging Web (`https://code-to-know-staging-web.onrender.com`) 已自動載入新版前端 (`isolated-admin-shell`、`ctkResourceCatalog`)，**但 `code-to-know-staging-api` 仍停留在舊提交 `3ddd7ff`（`/api/resources/catalog` 與 `/api/practical-tasks/1?version=VERSION_A` 皆回傳 `404`）**，屬前後端版本不一致待部署狀態。
- **Production 狀態**：`main` 分支、Production Supabase `ypibmyfxfhsyfdwxprpi` 與正式站 `https://code-to-know-web.onrender.com`（HTTP `200`）完全保持未變更。
