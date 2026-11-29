# CODE TO KNOW｜Wave 1 頁面數量、路由與子視圖終極核對報告 (W1B3_FINAL_PAGE_ARCHITECTURE_RECONCILIATION)

**文件識別碼**：`W1B3-AUD-004-REV1`  
**建立時間**：2026-11-19（真實檔案與路由對帳版）  
**對應階段**：P04 網站規劃與完整需求規格 (`P04-REQ-001` ～ `P04-REQ-010`)  
**查核目標**：終極核對「27 個實體 `.tsx` 檔案」、「23 個外層路由分支」與「4 個術科子視圖」的實體存在性與對映關係

---

## 一、27 個實體 `.tsx` 頁面檔案盤點清冊 (100% 存在且可驗證)

經實體掃描代碼庫 `frontend/src/pages/` 樹狀目錄，實體存在之頁面檔案確切為 **27 個**，分佈於 3 個真實目錄中：

### 1. `frontend/src/pages/public/` 目錄（共 21 個實體檔案）
1. `frontend/src/pages/public/HomePage.tsx`（平台入口主頁）
2. `frontend/src/pages/public/CertificationsPage.tsx`（檢定證照總覽）
3. `frontend/src/pages/public/CertificationDetailPage.tsx`（檢定職類考點詳情）
4. `frontend/src/pages/public/WebDesignCDemoPage.tsx`（17300 網頁設計丙級示範展示）
5. `frontend/src/pages/public/TheoryPracticePage.tsx`（學科理論與刷題中心）
6. `frontend/src/pages/public/MockExamPage.tsx`（全真模擬測驗入口）
7. `frontend/src/pages/public/PracticalLearningPage.tsx`（術科題組公開學習專區）
8. `frontend/src/pages/public/CodeEditorPage.tsx`（全功能程式碼編輯器）
9. `frontend/src/pages/public/AICoachPage.tsx`（AI 智慧導師對話引導）
10. `frontend/src/pages/public/LearningProgressPage.tsx`（學生個人學習歷程與能力雷達）
11. `frontend/src/pages/public/StudentDashboardPage.tsx`（學生學習儀表板）
12. `frontend/src/pages/public/TeacherDashboardPage.tsx`（教師班級管理儀表板）
13. `frontend/src/pages/public/AdminDashboardPage.tsx`（平台營運管理員儀表板）
14. `frontend/src/pages/public/QuestionBankImportSystemPage.tsx`（題庫匯入與解析校驗系統）
15. `frontend/src/pages/public/LegalNoticePage.tsx`（法律條款、隱私權與免責聲明）
16. `frontend/src/pages/public/GameCenterPage.tsx`（教育遊戲中心大廳）
17. `frontend/src/pages/public/BugHunterPage.tsx`（【遊戲 1】除錯獵人遊戲）
18. `frontend/src/pages/public/CodePuzzlePage.tsx`（【遊戲 2】程式拼圖解謎）
19. `frontend/src/pages/public/CSSDesignerPage.tsx`（【遊戲 3】CSS 樣式排版設計）
20. `frontend/src/pages/public/QuizRushPage.tsx`（【遊戲 4】極速問答快打）
21. `frontend/src/pages/public/WebBuilderPage.tsx`（【遊戲 5】網頁結構拼裝建築師）

### 2. `frontend/src/pages/student/practical/` 目錄（共 5 個實體檔案）
22. `frontend/src/pages/student/practical/StudentPracticalHubPage.tsx`（學生術科中心主樞紐）
23. `frontend/src/pages/student/practical/PracticalHomePage.tsx`（【子視圖 1】術科題組導覽）
24. `frontend/src/pages/student/practical/PracticalDetailPage.tsx`（【子視圖 2】題組考點與要求）
25. `frontend/src/pages/student/practical/PracticalLessonPage.tsx`（【子視圖 3】逐步鷹架引導教學）
26. `frontend/src/pages/student/practical/PracticalSandboxPage.tsx`（【子視圖 4】沉浸式網頁沙盒實驗室）

### 3. `frontend/src/pages/system-ops/` 目錄（共 1 個實體檔案）
27. `frontend/src/pages/system-ops/SystemOpsDashboardPage.tsx`（系統底層運維與服務監控）

> **歷史命名偏差修正**：  
> 先前報告曾出現 `CodeAdventureGamePage`、`FlexboxDefenseGamePage` 等通用猜測名稱。本報告已徹底校準為實體磁碟真實檔案：**`BugHunterPage`**、**`CodePuzzlePage`**、**`CSSDesignerPage`**、**`QuizRushPage`**、**`WebBuilderPage`**。

---

## 二、23 個外層頂層路由 (`frontend/src/app/App.tsx`) 精確對照表

在 `frontend/src/app/App.tsx` 的路由切換邏輯中，共有 **23 個 switch-case 分支**：

| # | Case 路由代碼 | 渲染之頁面元件 | 元件所在真實檔案路徑 | 五層架構歸屬 |
| :-: | :--- | :--- | :--- | :---: |
| 1 | `certifications` | `CertificationsPage` | `pages/public/CertificationsPage.tsx` | L1 公開存取層 |
| 2 | `certification-detail` | `CertificationDetailPage` | `pages/public/CertificationDetailPage.tsx` | L1 公開存取層 |
| 3 | `web-design-demo` | `WebDesignCDemoPage` | `pages/public/WebDesignCDemoPage.tsx` | L1 公開存取層 |
| 4 | `theory-practice` | `TheoryPracticePage` | `pages/public/TheoryPracticePage.tsx` | L1 公開存取層 |
| 5 | `mock-exam` | `MockExamPage` | `pages/public/MockExamPage.tsx` | L1 公開存取層 |
| 6 | `practical-learning` | `PracticalLearningPage` | `pages/public/PracticalLearningPage.tsx` | L1 公開存取層 |
| 7 | `student-practical` | `StudentPracticalHubPage` | `pages/student/practical/StudentPracticalHubPage.tsx` | L2 學生核心層 |
| 8 | `code-editor` | `CodeEditorPage` | `pages/public/CodeEditorPage.tsx` | L2 學生核心層 |
| 9 | `ai-coach` | `AICoachPage` | `pages/public/AICoachPage.tsx` | L2 學生核心層 |
| 10 | `learning-progress` | `LearningProgressPage` | `pages/public/LearningProgressPage.tsx` | L2 學生核心層 |
| 11 | `student-dashboard` | `StudentDashboardPage` | `pages/public/StudentDashboardPage.tsx` | L2 學生核心層 |
| 12 | `teacher-dashboard` | `TeacherDashboardPage` | `pages/public/TeacherDashboardPage.tsx` | L3 教師教學層 |
| 13 | `admin-dashboard` | `AdminDashboardPage` | `pages/public/AdminDashboardPage.tsx` | L4 平台營運層 |
| 14 | `system-ops` | `SystemOpsDashboardPage` | `pages/system-ops/SystemOpsDashboardPage.tsx` | L5 系統運維層 |
| 15 | `import-system` | `QuestionBankImportSystemPage` | `pages/public/QuestionBankImportSystemPage.tsx` | L4 平台營運層 |
| 16 | `legal` | `LegalNoticePage` | `pages/public/LegalNoticePage.tsx` | L1 公開存取層 |
| 17 | `game-center` | `GameCenterPage` | `pages/public/GameCenterPage.tsx` | L1 公開存取層 |
| 18 | `code-puzzle` | `CodePuzzlePage` | `pages/public/CodePuzzlePage.tsx` | L1 遊戲（獨立頁面） |
| 19 | `css-designer` | `CSSDesignerPage` | `pages/public/CSSDesignerPage.tsx` | L1 遊戲（獨立頁面） |
| 20 | `bug-hunter` | `BugHunterPage` | `pages/public/BugHunterPage.tsx` | L1 遊戲（獨立頁面） |
| 21 | `quiz-rush` | `QuizRushPage` | `pages/public/QuizRushPage.tsx` | L1 遊戲（獨立頁面） |
| 22 | `web-builder` | `WebBuilderPage` | `pages/public/WebBuilderPage.tsx` | L1 遊戲（獨立頁面） |
| 23 | `home` (含 default) | `HomePage` | `pages/public/HomePage.tsx` | L1 公開存取層 |

---

## 三、4 個術科子視圖掛載機制 (Sub-Views)

4 個術科子頁面均非由外層 `App.tsx` 獨立切換，而是完全掛載於 `StudentPracticalHubPage.tsx` 內部，依據內部 `subView` 狀態進行切換：

1. **`PracticalHomePage`**：對應路徑 `#student/practical`
2. **`PracticalDetailPage`**：對應路徑 `#student/practical/detail?task=taskId`
3. **`PracticalLessonPage`**：對應路徑 `#student/practical/lesson?task=taskId&step=step`
4. **`PracticalSandboxPage`**：對應路徑 `#student/practical/sandbox?task=taskId`

---

## 四、架構對帳加總驗證

$$22 \text{ 個直接路由頁面} + 4 \text{ 個術科內部子視圖頁面} + 1 \text{ 個兼具路由與掛載功能的 Hub 頁面} = \mathbf{27} \text{ 個實體頁面檔案}$$

這三個維度的數字：
- **實體頁面檔案數**：**27**
- **外層路由分支數**：**23**
- **內部專用子視圖**：**4**
- **獨立遊戲頁面數**：**5**（均含獨立外層路由）
- **Modal 元件**：**3**（`AuthModal`, `FeedbackModal`, `NotificationCenterModal`，均為彈窗，未被誤算為頁面）

經實體代碼核對，各數字彼此勾稽嚴密，完全成立且具備 100% 程式碼真實證據。
