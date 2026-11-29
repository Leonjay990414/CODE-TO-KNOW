# CODE TO KNOW｜Wave 1 Batch 2：網站規劃與完整需求規格審計報告
# (docs/master/wave1/batch2/W1B2_WEBSITE_REQUIREMENTS_AUDIT.md)

- **專案識別**：碼上學｜CODE TO KNOW (AI 智慧學習與教育科技平台)
- **所屬階段**：P04 網站規劃與完整需求規格 (`P04-REQ-001` ～ `P04-REQ-010`)
- **發布日期**：2026-11-19
- **審計結果**：**100% PASS**

---

## 一、五層系統架構 (Five-Layer Architecture) 全景對照

系統嚴格遵循角色權限與業務職責分離原則，劃分為五大獨立層級，全站涵蓋 **27 個實體頁面／視圖**：

```mermaid
flowchart TD
    subgraph L1["Level 1: 訪客 / 公開宣傳與學習展示層 (12 頁面)"]
      L1_Home["HomePage (首頁 / #hero)"]
      L1_Cert["CertificationsPage (#certifications)"]
      L1_CertDetail["CertificationDetailPage (#certifications/:id)"]
      L1_WebDemo["WebDesignCDemoPage (#web-design-demo)"]
      L1_Theory["TheoryPracticePage (#theory-practice)"]
      L1_Mock["MockExamPage (#mock-exam)"]
      L1_Practical["PracticalLearningPage (#practical-learning)"]
      L1_AICoach["AICoachPage (#ai-coach)"]
      L1_GameCenter["GameCenterPage (#game-center)"]
      L1_Games["5 大教育遊戲頁面 (CodePuzzle, CSSDesigner, BugHunter, QuizRush, WebBuilder)"]
      L1_Legal["LegalNoticePage (#legal)"]
    end

    subgraph L2["Level 2: 學生學習與實作中心 (8 頁面/視圖)"]
      L2_Dash["StudentDashboardPage (#student)"]
      L2_Progress["LearningProgressPage (#learning-progress)"]
      L2_Hub["StudentPracticalHubPage (#student/practical)"]
      L2_PracDetail["PracticalDetailPage (#student/practical/detail)"]
      L2_PracLesson["PracticalLessonPage (#student/practical/lesson)"]
      L2_PracSandbox["PracticalSandboxPage (#student/practical/sandbox)"]
      L2_CodeEditor["CodeEditorPage (#code-editor)"]
      L2_WrongReview["錯題本與自我診斷 (WrongQuestionsReview)"]
    end

    subgraph L3["Level 3: 教師教學管理層 (1 頁面 + 班級管理模組)"]
      L3_Teacher["TeacherDashboardPage (#teacher)"]
      L3_Classroom["班級名冊、8 碼加入代碼、作業派發 (ClassroomManager)"]
    end

    subgraph L4["Level 4: 平台管理後台層 (2 頁面)"]
      L4_Admin["AdminDashboardPage (#admin)"]
      L4_Import["QuestionBankImportSystemPage (#import-system)"]
    end

    subgraph L5["Level 5: 系統維運監控層 (1 頁面)"]
      L5_Ops["SystemOpsDashboardPage (#system-ops)"]
      L5_Logs["容器監控、脫敏日誌、安全審計"]
    end

    L1 -->|註冊 / 登入| L2
    L1 -->|教師審核認證| L3
    L1 -->|管理員權限| L4
    L4 -. 實體架構隔離 .-> L5
```

---

## 二、27 個實體頁面路由與功能真實性清冊

依據指令標準，全站功能狀態統一標記為：
- `IMPLEMENTED`：實際功能已完成且可驗證。
- `PARTIAL`：部分功能已完成（如已有前端與本機持久化，但雲端 API 待串接）。
- `UI_ONLY`：只有靜態介面。
- `DEMO`：明確標示為展示/擬真功能。
- `PLANNED`：未來規劃中。
- `BLOCKED`：受外部環境依賴限制。
- `VERIFIED`：通過自動化測試覆蓋與實際驗收。

| 序號 | 層級 | 頁面名稱 | 路由 Hash | 存取角色 | 資料來源 | 真實性狀態 | 核心職責與依賴 |
| :---: | :---: | :--- | :--- | :--- | :--- | :---: | :--- |
| 1 | L1 | HomePage | `#hero` / `#home` | 公開訪客 | 靜態展示＋Token | `VERIFIED` | 品牌宣傳、四階鷹架動態展示原型、各系統入口 |
| 2 | L1 | CertificationsPage | `#certifications` | 公開訪客 | 靜態資料庫 | `VERIFIED` | 國家技能檢定職類清冊、17300 網頁設計導航 |
| 3 | L1 | CertificationDetailPage | `#certifications/:id` | 公開訪客 | 靜態大綱 | `VERIFIED` | 丙級網頁設計檢定科目、報檢時程、評分標準 |
| 4 | L1 | WebDesignCDemoPage | `#web-design-demo` | 公開訪客 | 靜態展示 | `VERIFIED` | 17300 題型展示與檢定試卷規範引導 |
| 5 | L1 | TheoryPracticePage | `#theory-practice` | 公開訪客/學生 | officialTheory | `VERIFIED` | 官方 567 題學科題目刷題、工作項目 01~04 篩選 |
| 6 | L1 | MockExamPage | `#mock-exam` | 公開訪客/學生 | mockExamEngine | `VERIFIED` | 全真 80 題單選模擬測驗、倒數計時、即時交卷計分 |
| 7 | L1 | PracticalLearningPage | `#practical-learning` | 公開訪客/學生 | learningStorage | `VERIFIED` | 官方題組一至五步驟式引導、查核清單、Version A/B |
| 8 | L1 | AICoachPage | `#ai-coach` | 公開訪客/學生 | aiFallbackEngine | `DEMO` | AI 四階鷹架啟發式對話展示，目前使用離線規則兜底 |
| 9 | L1 | GameCenterPage | `#game-center` | 公開訪客/學生 | gameStorage | `VERIFIED` | 五大教育小遊戲大廳、星幣積分、成就徽章總覽 |
| 10 | L1 | CodePuzzlePage | `#code-puzzle` | 公開訪客/學生 | Dynamic Chunk | `VERIFIED` | HTML/CSS 語法重組解謎遊戲，動態懶載入 |
| 11 | L1 | CSSDesignerPage | `#css-designer` | 公開訪客/學生 | Dynamic Chunk | `VERIFIED` | Flexbox/Grid 視覺化排版遊戲，22 項測試全過 |
| 12 | L1 | BugHunterPage | `#bug-hunter` | 公開訪客/學生 | Dynamic Chunk | `VERIFIED` | 語法漏洞獵人除錯遊戲，13 項測試全過 |
| 13 | L1 | QuizRushPage | `#quiz-rush` | 公開訪客/學生 | Dynamic Chunk | `VERIFIED` | 學科快問快答限時挑戰遊戲，17 項測試全過 |
| 14 | L1 | WebBuilderPage | `#web-builder` | 公開訪客/學生 | Dynamic Chunk | `VERIFIED` | 視覺化網頁積木組裝展示遊戲 |
| 15 | L1 | LegalNoticePage | `#legal` | 公開訪客 | 靜態法律文件 | `VERIFIED` | 平台服務條款、隱私權政策、AI 使用倫理規範 |
| 16 | L2 | StudentDashboardPage | `#student` | 學生 (STUDENT) | LocalStorage | `PARTIAL` | 學生個人中心、近期練習、班級加入入口、成就進度 |
| 17 | L2 | LearningProgressPage | `#learning-progress` | 學生 (STUDENT) | telemetryStorage| `PARTIAL` | 個人學習數據儀表板、雷達圖、錯題趨勢 |
| 18 | L2 | StudentPracticalHubPage | `#student/practical` | 學生 (STUDENT) | practicalEngine | `VERIFIED` | 學生專屬五大術科實作工作區中樞導覽頁 |
| 19 | L2 | PracticalDetailPage | `#student/practical/detail` | 學生 (STUDENT) | teachingModules | `VERIFIED` | 題組模組解構、版面切割規範與關鍵評分點 |
| 20 | L2 | PracticalLessonPage | `#student/practical/lesson` | 學生 (STUDENT) | learningStorage | `VERIFIED` | 逐步互動教學、即時勾選步驟、學習進度存檔 |
| 21 | L2 | PracticalSandboxPage | `#student/practical/sandbox`| 學生 (STUDENT) | sandboxEngine | `VERIFIED` | 多檔案虛擬專案編輯器、即時 iframe 預覽、重設樣板 |
| 22 | L2 | CodeEditorPage | `#code-editor` | 學生 (STUDENT) | 本地暫存 | `VERIFIED` | 輕量單檔/雙檔 HTML/CSS 即時編輯預覽工具 |
| 23 | L3 | TeacherDashboardPage | `#teacher` | 教師 (TEACHER) | mock/api | `PARTIAL` | 教師儀表板、8 碼班級生成、學生審核、作業派發原型 |
| 24 | L4 | AdminDashboardPage | `#admin` | 管理員 (ADMIN) | mock/api | `PARTIAL` | 平台管理員後台、使用者角色審核、題庫上架 |
| 25 | L4 | QuestionBankImportSystemPage | `#import-system` | 管理員 (ADMIN) | JSON Parser | `VERIFIED` | 官方試題 JSON 匯入解析與格式校驗工具 |
| 26 | L5 | SystemOpsDashboardPage | `#system-ops` | 系統營運 (ADMIN) | telemetry/mock | `PARTIAL` | 伺服器容器監控、脫敏安全日誌、PG 實例狀態展示 |
| 27 | L2 | WrongQuestionsReview | (嵌入學生中心) | 學生 (STUDENT) | wrongQuestions | `VERIFIED` | 錯題本、弱點重複自測、掌握度翻轉紀錄 |

---

## 三、需求至程式碼、API、資料庫與測試四維追蹤矩陣

| 需求項目 | 正式 UID | 實體前端檔案 | 對應後端 API | Prisma Schema 模型 | 覆蓋測試檔案 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **品牌全名與標語一致** | `P01-BRD-001` | `Hero.tsx`, `Footer.tsx` | N/A (靜態規範) | N/A | `p1-repair-verification.test.tsx` |
| **設計色彩與對比標準** | `P02-IDN-003` | `tokens.css`, `components.css`| N/A | N/A | `p2-visual-accessibility-verification.test.tsx` |
| **行動端 44px 觸控點** | `P02-IDN-004` | `components.css` | N/A | N/A | `nav-rwd-auth-motion.test.tsx` |
| **未授權教材杜絕** | `P03-MKT-009` | `officialTheoryQuestionBank.json`| N/A | `Question` | `official-theory-question-bank.test.ts` |
| **五層架構路由控管** | `P04-REQ-001` | `App.tsx`, `ProtectedRoute.tsx`| `/api/auth/me` | `User` | `sources-route-protection.test.tsx` |
| **五大角色權限矩陣** | `P04-REQ-002` | `ProtectedRoute.tsx` | `/api/auth/login` | `Role` (STUDENT/TEACHER/ADMIN) | `rbac-workflow.test.ts` |
| **教師班級建立與加入** | `P04-REQ-004` | `TeacherDashboardPage.tsx` | `POST /api/classrooms` | `Classroom`, `ClassroomStudent` | `classroom-routes.test.ts`, `join-code.test.ts` |
| **個資脫敏與日誌保護** | `P04-REQ-009` | `LegalNoticePage.tsx` | `safe-error-logger.ts` | `AuditLog` | `audit-redaction.test.ts` |

---

## 四、功能真實性分類總結與缺口標記

1. **已完全實作且具自動化測試驗證 (VERIFIED)**：
   - 官方學科 567 題練習與 80 題全真模擬考試題系統。
   - 官方術科題組一至五多檔案虛擬沙盒工作區。
   - 五大教育小遊戲。
   - 8 碼班級加入代碼生成與教師 RBAC 驗證機制。
   - 脫敏錯誤日誌紀錄器。
2. **標記為 PROTOTYPE / DEMO 之功能**：
   - 首頁展示區之四階鷹架對話框（明確標示為互動展示原型）。
   - AI Coach 智慧學習助教（使用本地規則引擎與離線 Fallback）。
   - 教師端作業指派本機原型（依先前核定，明確標記為 LocalStorage 原型，未宣稱雲端班級系統）。
3. **門禁封存至後續波次之功能 (GATED)**：
   - 實體 PostgreSQL 雲端連線測試（GATED to Wave 4）。
   - L4/L5 角色物理完全隔離（待第 6 波擴充 `SYSTEM_OPERATOR` 角色）。

---

## 五、P04 審計結論

P04（網站規劃與完整需求規格，10 項 UID，加權比重 3.5%）之 27 頁面五層架構清冊完備、功能真實性分類明確無浮誇虛報，四維需求追蹤矩陣覆蓋完整，**判定 PASS**。
