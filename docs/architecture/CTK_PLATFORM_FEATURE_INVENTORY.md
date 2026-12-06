# 碼上學｜CODE TO KNOW 全平台功能盤點與實作矩陣（CTK_PLATFORM_FEATURE_INVENTORY）

- **日期**：2026-12-06
- **基準分支**：`develop`（`7aac39b`，基於對 `frontend/src` 與 `backend/src` + `prisma/schema.prisma` 之實碼盤點）
- **狀態定義（嚴格遵守，絕不虛報）**：
  - `PASS`：前後端／DB／權限（依功能適用範圍）皆已完成且具備自動化測試或實機驗證證據。
  - `PARTIAL`：已有實質功能或介面，但存在前後端斷裂、僅存 `localStorage`、部分能力缺漏或 Staging API 尚未部署驗證。
  - `NOT STARTED`：僅存在於規劃或空白 Schema，無實際服務與可用頁面。
  - `BLOCKED`：受外部環境／雲端授權／前置條件阻塞而無法完成驗證。
  - `NEEDS USER ACTION`：須由帳號或平台擁有者完成雲端部署、環境變數／密鑰配置或授權操作。

> **欄位完整涵蓋規範（12 維度）**：`所屬系統層級 (L1–L5)`、`所屬開發階段 (P01–P20)`、`前端`、`後端`、`資料庫`、`權限`、`API 串接`、`自動化測試`、`實境驗證`、`尚缺少什麼`、`依賴模組`、`如何驗收`。

---

## 一、Layer 1｜公開宣傳網站（Public Website）

| 功能項目 | 層級 | 階段 | 前端 | 後端 | DB | 權限 | 串接 | 測試 | 實境驗證 | 狀態 | 尚缺少什麼 | 依賴模組 | 如何驗收 |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- | :--- | :--- |
| 品牌首頁 `HomePage` | L1 | P02 / P12 | 完成 | 免 | 免 | 公開 | 已接 (`/api/announcements`) | PASS | 本機 & Staging `200` | **PASS** | 部分宣傳數字維持展示標註；須長期防範後台元件滲入 | `Navbar`, `AnnouncementBanner`, `Footer` | Chromium 檢視 `#hero` 確認無後台 DOM、無 Console 錯、RWD 0 溢位 |
| 認證與註冊 (`AuthModal`, `/verify-email`, `/reset-password`) | L1 | P07 / P09 | 完成 | 完成 | 完成 (`User`, `Session`, Tokens) | HttpOnly Cookie + CSRF | 已接 | PASS | 本機 & Staging Smoke PASS | **PASS** | 實際信箱寄達待雲端 GAS 部署驗證 | `auth.routes`, `csrf.ts`, `PersistentEmailService` | `auth-lifecycle.test.ts` + Staging CSRF/Login API + 實信測試 |
| 證照總覽與 17300 示範頁 (`CertificationsPage`, `WebDesignCDemoPage`) | L1 | P12 | 完成 | 完成 (`/api/certifications`) | 完成 | 公開 | 已接 | PASS | 本機 `3000` PASS | **PARTIAL** | Staging API 尚停 `3ddd7ff` | `question.routes`, `certificationsData` | GET `/api/certifications` HTTP `200` + `#certifications` 載入無 404 |
| 平台公告系統 (`AnnouncementBanner`) | L1 | P12 / P16 | 完成 | 完成 (`/api/announcements`) | 完成 (`Announcement`) | 公開僅見 `PUBLISHED` | 已接 | PASS | 本機 PASS | **PASS** | — | `announcement.routes`, `AdminDashboardPage` | 非登入打 `/api/announcements` 僅見已發布項目，草稿不外洩 |
| 法律條款／隱私／AI 倫理 (`LegalNoticePage`) | L1 | P02 / P04 | 完成 | 免 | 免 | 公開 | N/A | PASS | 本機 PASS | **PASS** | — | `docs/legal/*`, `NavigationContext` | 開啟 `#privacy`, `#terms`, `#ethics` 正確渲染無錯誤 |
| 教師合作與申請入口 (`TeacherApplyModal`) | L1/L3 | P08 / P15 | 完成 | 完成 (`/api/teachers/applications*`) | 完成 | 登入後可用 | 已接 | PASS | 本機 PASS | **PARTIAL** | Staging Storage 實傳憑證待確認 | `teacher.routes`, `teacher-document-storage.service` | 學生登入送出申請＋上傳 5MB PDF 確認 SHA-256 記錄 |
| 獨立 FAQ 頁面／模組 | L1 | P04 / P12 | **無** | 無 | 無 | 公開 | 無 | 無 | 無 | **NOT STARTED** | `#faq` 路由、FAQ 資料結構與搜尋收合元件 | `NavigationContext`, `Footer` | 新增 `#faq` 並通過響應式與導覽測試 |

---

## 二、Layer 2｜學生學習平台（Student Learning Platform）

| 功能項目 | 層級 | 階段 | 前端 | 後端 | DB | 權限 | 串接 | 測試 | 實境驗證 | 狀態 | 尚缺少什麼 | 依賴模組 | 如何驗收 |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- | :--- | :--- |
| 學生儀表板與個人設定 (`StudentDashboardPage`, `ProfileSettingsModal`) | L2 | P03 / P13 | 完成 | 完成 (`/api/student/dashboard`, `/api/auth/profile`, `change-password`) | 完成 | `STUDENT` + CSRF | 已接 | PASS | 本機 PASS | **PASS** | 與遊戲化徽章／教師遊戲任務連動 | `student.routes`, `auth.routes` | `int004` / `int007` 測試＋跨帳號 403/IDOR 隔離測試 |
| 加入班級 (`StudentClassJoinModal`) | L2 | P13 / P15 | 完成 | 完成 (`/api/classrooms/join`) | 完成 (`ClassEnrollment`) | `STUDENT` + CSRF | 已接（另存 cache） | PASS | 本機 PASS | **PARTIAL** | 需移除 Modal 中過時「Local Mock」文案與統一 6 碼說明 | `classroom.routes`, `Class` | 輸入有效 6 碼加入碼確認寫入 `ClassEnrollment` |
| 學科題庫練習 `TheoryPracticePage`（605＋519 題） | L2 | P09 / P13 | 完成 | 完成 (`/api/questions*`)＋靜態 JSON | 完成 (`Question`, `UnitProgress`) | 公開試刷／登入存進度 | **半串接** | PASS | 本機 PASS | **PARTIAL** | 單題現場複習答對需直接呼叫 `/api/wrong-questions/:id/practice` | `question.routes`, `wrongQuestion.routes`, `commonTheoryQuestionBank.json` | 驗證單題錯題複習寫入 DB 且重整不遺失 |
| 80 題模擬測驗 (`MockExamPage`) | L2 | P09 / P13 | 完成 | 完成 (`/api/exams/*`) | 完成 (`ExamPaper`, `ExamAttempt`, `ExamAnswerSnapshot`) | 登入隔離 + 交卷前遮蔽正解 | 已接（含離線 fallback） | PASS | 本機 PASS | **PASS** | 作答中未即時逐題存檔至後端 | `exam.routes`, `wrongQuestion.service` | `POST /api/exams/generate` 回 80 題無答案；交卷核分入庫 |
| 錯題本與 2 連對升級 `MASTERED` | L2 | P09 / P13 | 完成 | 完成 (`/api/wrong-questions/*`) | 完成 (`WrongQuestionRecord`) | IDOR 隔離 | **部分串接** | PASS | 後端單測 PASS | **PARTIAL** | 統一 `TheoryPracticePage` 與 `LearningProgressPage` 的錯題 API 呼叫 | `wrongQuestion.service` (`MASTERY_CONSECUTIVE_THRESHOLD=2`) | 1 對轉 `REVIEWING`、連續 2 對轉 `MASTERED`、答錯重置 `UNRESOLVED` |
| 學習時間與考題成長曲線 (`LearningProgressPage`, `useStudyTimer`) | L2 | P03 / P13 | 完成 | 完成 (`/api/student/study-time`, `exam-history`, `exam-growth-analytics`) | 完成 (`StudyTimeLog`) | 登入隔離 | 已接 | PASS | 本機 PASS | **PASS** | — | `student.routes`, `ExamAttempt` | `int006` / `exam-history-and-growth.test.ts` 全過 |
| 確定性弱點診斷 (`WeaknessDiagnosisService`) | L2 | P11 / P13 | 完成 | 完成 (`/api/student/weakness-analysis*`) | 完成 (`StudentWeaknessAnalysis`) | 登入隔離 | 已接 | PASS | 本機 PASS | **PASS** | 與 AI Coach 對話面板聯動（目前各自獨立） | `weaknessDiagnosis.service`, `WrongQuestionRecord` | `weakness-diagnosis.test.ts` 全過＋UI 雷達圖渲染 |
| 術科五大題組學習 (`PracticalLearningPage`, `StudentPracticalHubPage`, `CodeEditorPage`) | L2 | P10 / P13 | **雙套 UI 重複** | 完成 (`/api/practical-tasks*`) | 完成 (`PracticalTask`, `PracticalStep`, `PracticalProgress`) | 依路由分別開放/保護 | **分裂** | PASS | 本機 PASS；Staging API `404` | **PARTIAL** | 合併 `13 步` vs `71 步` 課程來源；修正 `practicalTaskCodeMap.ts` 名稱衝突；沙盒代碼同步 DB | `practical.routes`, `staticEvaluationEngine`, `resource.routes` | 統一單一頁面完成步驟打勾與沙盒程式存檔重整保留 |
| T1–T5 教材資源庫（11 PDF / MP3 / 10 配對 / 熱區圖 / 173003B13） | L2 | P10 / P15 | 完成 (`PracticalResourcesWorkspace`) | 完成 (`/api/resources/*`) | 完成 (4 張 Resource 表) | 公開目錄／登入串流／CSP 沙盒 | 已接 | PASS | 本機 `4001` HTTP `200`；Staging **`404`** | **PARTIAL（Staging 未部署）** | Staging 部署 `1f09c92+` 與執行 Migration #6／Seed／Storage 上傳 | `resource.routes`, `PdfViewerPanel`, `AudioPairingPlayer` | Range 206 MP3 串流、PDF `nosniff` 檢視、Traversal 400 防護 |
| 個人筆記、題目／教材收藏、最近瀏覽 | L2 | P03 / P13 | 完成（無教材收藏 UI） | **無** | `QuestionBookmark` 已建表但 0 API | N/A | **未串接** (`localStorage`) | 無後端測試 | 本機可用 | **PARTIAL** | 實作 `/api/student/study-tools/*` 與教材收藏表以跨裝置同步 | `Question`, `LearningResourceAsset`, `studentStudyToolsStorage` | 跨瀏覽器登入可取回同一份筆記與收藏 |
| 遊戲化（5 遊戲／XP／徽章／每日任務） | L2 | P14 | 完成 (`GameCenterPage` + 5 遊戲) | **無** | **無** | 無後端保護 | **未串接** (`localStorage`) | 僅前端單元測試 | 本機可用 | **PARTIAL** | 遊戲分數、徽章、任務進度入庫與班級任務連動 | `gameStorage`, `dailyQuestEngine`, `teacherGameTaskManager` | 過關後寫入 DB，重登與教師端皆可見成績 |
| 排行榜與挑戰機制 | L2 | P14 | **無** | **無** | **無** | N/A | 無 | 無 | 無 | **NOT STARTED** | 班級內安全匿名／暱稱排行榜表與 API | `ClassEnrollment`, 遊戲分數表 | 同班學生僅見同班榜單，禁止洩露個資或跨班窺探 |
| AI 學習助理 (`AICoachPage`) | L2 | P11 | 原型介面 | **無** (`/api/ai*` 缺) | `AIChatSession`/`Message` 0 讀寫 | 無 | **未串接** | 僅 `aiFallbackEngine` 單測 | 本機規則演示 | **PARTIAL** | 實作 `/api/ai/sessions*`、掛接 `aiSafetyFilter`＋`codeLintRuleEngine`＋題庫/沙盒上下文 | `Question`, `WrongQuestionRecord`, `PracticalTask`, AI Adapter | 送出含個資／作弊要求觸發安全阻斷，且對話紀錄持久化 |

---

## 三、Layer 3｜教師教學後台（Teacher Teaching Dashboard）

| 功能項目 | 層級 | 階段 | 前端 | 後端 | DB | 權限 | 串接 | 測試 | 實境驗證 | 狀態 | 尚缺少什麼 | 依賴模組 | 如何驗收 |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- | :--- | :--- |
| 教師資格申請／補件／狀態查詢 | L3 | P15 | 完成 | 完成 (`/api/teachers/*`) | 完成 (`TeacherApplication*`) | 本人驗證 | 已接 | PASS | 本機 PASS | **PARTIAL** | `TeacherProfile` 無維護端點；Staging Storage Env 待驗證 | `teacher.routes`, `teacher-document-storage.service` | `NEEDS_REVISION` 補件重送＋5MB 上限與 120s Signed URL 檢查 |
| 班級建立／名冊／6 碼加入碼／退選 | L3 | P15 | 完成 | 完成 (`/api/classrooms*`) | 完成 (`Class`, `ClassEnrollment`) | `TEACHER` + `assertClassroomOwnership` | 已接 | PASS | 本機 PASS | **PASS** | — | `classroom.routes`, `User` | 跨教師查詢他班成員回傳 HTTP `403` |
| 指派作業與繳交狀態檢視 | L3 | P15 | 完成 | 完成 (`/api/classrooms/:id/assignments*`) | 完成 (`ClassAssignment`) | `TEACHER` + IDOR | 已接 | PASS | 本機 PASS | **PASS** | 頂端兩顆「指派模考／匯出成績」仍跳預告視窗 | `ExamAttempt`, `PracticalProgress` | 派發作業後同班學生 `/api/student/my-assignments` 立即可見 |
| 教材與音訊/PDF 配對複核 | L3 | P15 | 完成 | 完成 (`PATCH /api/resources/pairings/:pairingKey`) | 完成 (`ResourceAudioPairing`) | `TEACHER` / `ADMIN` + CSRF | 已接 | PASS | 本機 PASS | **PARTIAL** | Staging API 尚為 `404` | `resource.routes`, `AuditLog` | 教師核定配對後同步寫入 `AuditLog` 與 `ResourceAccessLog` |
| 班級學習分析與學生進度追蹤 | L3 | P15 | 完成（混靜態基準卡） | 完成 (`GET /api/classrooms/:id/analytics`) | 聚合統計 | `TEACHER` + IDOR | **部分完整** | PASS | 本機 PASS | **PARTIAL** | 對教師開放班級錯題熱區圖 API（現僅 admin 端點有） | `WrongQuestionRecord`, `ExamAttempt`, `PracticalProgress` | `/api/classrooms/:id/hotspots` 回傳僅該班 Top 錯題 |
| 班級公告與教師遊戲任務派送 | L3 | P15 | 僅 `localStorage` 草稿 | **無** | `Announcement` 缺 `classId` | N/A | **未串接** | 無 | 本機原型 | **PARTIAL** | `ClassAnnouncement` 模型與 DB 化遊戲作業寫入 API | `Class`, `ClassEnrollment`, 遊戲任務表 | 教師送出班級公告後學生儀表板即時同步收到 |
| 教師自訂題庫／自訂試卷／成績統計 | L3 | P15 | **無** | **無** | `Question` / `ExamPaper` 缺 `creatorId`／`classId` | N/A | 無 | 無 | 無 | **NOT STARTED** | 教師專屬出題與自訂班級測驗發布流程 | `Question`, `ExamPaper`, `ClassAssignment` | 教師僅能編修自建或班級題目，不可污染官方總題庫 |
| 教師即時考試監控 | L3 | P15 | **無** | **無** | `ExamAttempt` 無即時進度／異常表 | N/A | 無 | 無 | 無 | **NOT STARTED** | 作答心跳、已答題數與異常切窗記錄及教師監考儀表板 | `ExamAttempt`, `ClassAssignment` | 考試中教師畫面可看到同班實時作答進度與異常標記 |
| 教師端 AI 助教班級派送與權限控制 | L3 | P11 / P15 | **無** | **無** | 無 | N/A | 無 | 無 | 無 | **NOT STARTED** | 班級 AI 助教開關與鷹架層級許可設定 | `Class`, `AIChatSession` | 教師關閉特定測驗期間 AI 助教後學生端即時禁止提示 |

---

## 四、Layer 4｜平台管理後台（Platform Administration）

| 功能項目 | 層級 | 階段 | 前端 | 後端 | DB | 權限 | 串接 | 測試 | 實境驗證 | 狀態 | 尚缺少什麼 | 依賴模組 | 如何驗收 |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- | :--- | :--- |
| 獨立後台殼層 `AdminLayout` (`#admin*`) 與 Index 隔離 | L4 | P16 | 完成 | N/A | N/A | 區塊級保護 | 已接 | PASS | Chromium 10/10 PASS | **PARTIAL** | 移除 `AdminDashboardPage.tsx` 4 塊無法抵達之死碼 tab；Staging 部署待更新 | `NavigationContext`, `ProtectedRoute` | 訪客 `#hero` 零後台 DOM；`#admin` 零 `<Navbar>`/`<Footer>` |
| 平台總覽 (`#admin`, `/api/admin/dashboard`) | L4 | P16 | 完成 | 完成 | 真實 DB 聚合 | `ADMIN` (`SYSTEM_OPERATOR` 403) | 已接 | PASS | 本機 Chromium PASS | **PARTIAL** | Staging API 尚待更新部署 | `admin-governance.service`, 全業務表 | KPI 數字隨 DB 變動，無資料顯示「資料不足」 |
| 使用者、學生、班級管理與角色 SoD | L4 | P16 | 完成 | 完成 (`/api/admin/users*`, `/students`, `/classes*`, `/roles`) | 完成 | `ADMIN` / `PLATFORM_ADMIN` + 防自我提權/SoD | 已接 | PASS | 本機 PASS | **PARTIAL** | 將 `authorize.ts` 改為單向權限；Staging API 待更新 | `admin.service`, `AuditLog`, `SecurityEvent` | 自我提權與混授 `SYSTEM_OPERATOR` 回 `400`；`STUDENT`/`TEACHER` `403` |
| 教師資格審核（含 120s 私有證明檢視） | L4 | P15 / P16 | 完成 | 完成 (`/api/admin/teacher-applications*`) | 完成 (`TeacherApplication*`) | `ADMIN` | 已接 | PASS | 本機 PASS | **PARTIAL** | 缺獨立申請單撤銷狀態端點 (`revoke`)；Staging Storage Env 待人工確認 | `teacher-document-storage.service`, `PersistentEmailService` | 核准／補件／駁回皆寫入 `AuditLog`＋寄發通知信 |
| 題庫、術科、公告管理 (`#admin/questions`, `/announcements`) | L4 | P16 | 完成 | 完成 | 完成 | `ADMIN` | 已接 | PASS | 本機 PASS | **PASS**（待 Staging 部署） | `#admin/standards` 修正「單選 525+複選 80」錯字 | `question.routes`, `practical.routes`, `announcement.routes` | 新增／封存題目皆留下 `AuditLog` 紀錄 |
| 全域學習歷程監控 (`#admin/learning`) | L4 | P16 | 完成 | 完成 (`/api/admin/learning-analytics`) | 完成 | `ADMIN` | 已接 | PASS | 本機 PASS | **PARTIAL** | Staging API 待部署 | `ExamAttempt`, `PracticalProgress`, `WrongQuestionRecord` | 完整顯示 5 大題組完成率與卡關步驟 |
| 操作稽核日誌 (`#admin/audit-logs`) | L4 | P16 | 完成 | 完成 (`/api/admin/audit-logs`) | 完成 (`AuditLog` Append-Only) | `ADMIN` (`SYSTEM_OPERATOR` 403) | 已接 | PASS | 本機 PASS | **PASS**（待 Staging 部署） | — | `supabase_staging_least_privilege_rls.sql` | 條件篩選 (`action`/日期)＋DB 端 `REVOKE UPDATE, DELETE` |
| 遊戲全域參數設定 (`#admin/game-configs`) | L4 | P14 / P16 | 僅前端原型 | **無** | **無** | 僅 UI | **未串接** | 無 | 本機原型 | **PARTIAL** | 接軌 `SystemSetting` 後端鍵值並供遊戲頁面讀取 | `SystemSetting`, L2 遊戲頁 | 關閉某遊戲或調難度後前台遊戲頁實際同步套用 |

---

## 五、Layer 5｜系統營運與監控後台（System Operations & Monitoring）

| 功能項目 | 層級 | 階段 | 前端 | 後端 | DB | 權限 | 串接 | 測試 | 實境驗證 | 狀態 | 尚缺少什麼 | 依賴模組 | 如何驗收 |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- | :--- | :--- |
| 系統健康、資料庫與 Migration 監控 (`#admin/system`, `/database`) | L5 | P16 / P20 | 完成 (`AdminSystemAndDatabasePanel`) | 完成 (`/api/admin/system/health`) | 實查 `pg_tables`, `_prisma_migrations` | `ADMIN` & `SYSTEM_OPERATOR` | 已接 | PASS | 本機 Chromium PASS | **PARTIAL** | 廢棄重複舊頁 `#ops` (`SystemOpsDashboardPage`)；Staging API 待部署 | `admin-governance.service`, `GasEmailProvider`, Storage API | `SYSTEM_OPERATOR` 正常讀取 DB 延遲、Migration 與 Storage 狀態 |
| `SystemAlert` 系統告警開案與閉環 | L5 | P16 / P20 | 完成 | 完成 (`/api/admin/system/alerts*`) | 完成 (`SystemAlert`) | `ADMIN` & `SYSTEM_OPERATOR` | 已接 | PASS | 本機單測 PASS | **PARTIAL** | 缺自動背景巡檢寫入告警排程（DB 異常/GAS 失敗自動開案） | `SystemAlert`, `AuditLog`, `PersistentEmailService` | 變更狀態 (`ACKNOWLEDGED`/`RESOLVED`) 留 `AuditLog` 與處理人員 |
| `SecurityEvent` 資安監控中心 (`#admin/security`) | L5 | P16 / P18 | 完成 | 完成 (`/api/admin/security-events`) | 完成 (`SecurityEvent` Append-Only) | `ADMIN` & `SYSTEM_OPERATOR` | 已接 | PASS | 本機單測 PASS | **PARTIAL** | 補掛 429 Rate Limit 與 Session 異常事件寫入；Staging 待部署 | `security-events.ts`, `auth`, `csrf`, `authorize` | 觸發登入失敗/CSRF/403 後即時出現在 `#admin/security` 且信箱脫敏 |
| AI 服務真實狀態與用量監控 (`#admin/ai`) | L5 | P11 / P16 | 完成 | 完成 (`/api/admin/ai-status`) | 讀 `AIChatSession`/`Message` ＋ `SystemSetting` | `ADMIN` & `SYSTEM_OPERATOR` | 已接 | PASS | 本機 Chromium PASS | **PASS** | 未來串接外部 AI 後補充實際 Token／費用／延遲遙測 | `SystemSetting`, AI Adapter | 未接外部 LLM 時 `tokenUsage` 與 `estimatedCostUsd` 必為 `null` |
| 郵件與 GAS 郵件閘道監控 (`#admin/email` ＋ `CTK-EMAIL-01`) | L5/L4 | P10 / P16 | 完成 (`AdminEmailManagementPanel`) | 完成 (`/api/admin/email/*`) | 完成 (5 張 Email 表) | 寫操作限 `ADMIN`（待抽只讀健康給 Ops） | 已接 | PASS (71/71) | 本機 PASS；GAS 雲端 **UNKNOWN** | **NEEDS USER ACTION** | 遠端 GAS 5 檔新部署、Render Env、`--probe-gas` 10/10 與白名單實信驗證 | `PersistentEmailService`, `GasEmailProvider`, GAS Web App | `--probe-gas` 10/10 PASS + 1 封受控白名單測試信成功送達 |
| 系統非密鑰設定 (`#admin/settings`) | L5/L4 | P16 | 完成 | 完成 (`/api/admin/settings*`) | 完成 (`SystemSetting`) | 修改限 `PLATFORM_ADMIN`（須鎖緊） | 已接 | PASS | 本機 Chromium PASS | **PARTIAL** | 正則攔截密鑰已 PASS；前台尚需消費 `maintenance_notice` | `App.tsx`, `AuditLog`, `SecurityEvent` | 寫入含 `secret`/`token` 鍵值回 `400`；合法寫入留 `AuditLog` |
| 備份與部署版本追蹤 | L5 | P19 / P20 | 顯示 `RENDER_GIT_COMMIT` | `/api/admin/system/health` | 缺 `BackupRecord`/`DeploymentLog` 表 | `ADMIN` & `SYSTEM_OPERATOR` | **部分** | PASS | 本機顯示 `UNAVAILABLE` | **PARTIAL** | `backup-supabase-staging.ps1` 執行結果尚未入庫可查 | `backup-supabase-staging.ps1`, Render Runtime Env | L5 可查詢最近備份成功時間、SHA-256 與 Render Live SHA |
| API 延遲、HTTP 狀態碼與錯誤率監控 (APM) | L5 | P16 / P20 | **無** | **無** | **無** | N/A | 無 | 無 | 無 | **NOT STARTED** | Express 請求耗時／5xx 計數環狀彙總中介層與趨勢圖 | `app.ts`, `/api/admin/system/health` | `#admin/system` 即時顯示各主要路由近 1h QPS、P95 延遲與 5xx 錯誤率 |
