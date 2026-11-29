# CODE TO KNOW｜網站開發下一階段現況盤點報告
## Website Current State Discovery & Next Stage Development Roadmap Report

**任務代號：** `CTK-WEB-NEXT-DISCOVERY-01`  
**WAVE：** UNKNOWN（依專案規範嚴禁自行推算或編造）  
**BATCH：** WEBSITE  
**TASK 階段：** 現有網站功能盤點與下一階段開發規劃  
**執行模式：** READ-ONLY DISCOVERY ONLY  
**盤點日期：** 2026-11-29  
**前置進度基準：** INT-001～INT-007 PASS、INT-008 PASS、INT-009-B-01 PASS WITH OBSERVATIONS、B-01 Governance Closure PASS / CLOSED  

---

## 一、專案核心進度基準（嚴格鎖定無變更）

| 指標項目 | 數值 / 狀態 | 治理備註 |
|---|---|---|
| INT-001～007 | 7/7 PASS | 專案正式基準 |
| INT-008-A | DESIGN COMPLETE | 專案正式基準 |
| INT-008-B | PASS | 專案正式基準 |
| INT-008-C | CLOSED / PASS WITH OBSERVATIONS | 專案正式基準 |
| INT-009-A | DESIGN COMPLETE (R2.1 FINAL) | 專案正式基準 |
| INT-009-B-01 | PASS WITH OBSERVATIONS | 獨立稽核正式核定 |
| B-01 Governance Closure | PASS / CLOSED | 治理校正完成 |
| INT-009-B-02 | NOT AUTHORIZED | 嚴格維持未授權 |
| INT-009-B-03 | NOT AUTHORIZED | 嚴格維持未授權 |
| CTK-CORE-01 整體加權進度 | UNCALCULATED | 嚴禁自行推算 |
| 原 20 Phase 基準 | 49.166860% LOCKED | 嚴禁更動 |
| P10 | 8.00% LOCKED | 嚴禁更動 |
| Master Wave | UNKNOWN | 嚴禁編造 |
| Preview Deployment Batch | UNKNOWN | 嚴禁編造 |
| 最終期限 | 2026-12-13 23:59:59 | 嚴禁更動 |

---

## 二、TASK-01｜網站頁面完整盤點與完成度狀態

經查驗 `frontend/src/app/App.tsx` 路由表、`frontend/src/pages/` 原始碼及後端對應 API 串接狀況，目前系統共計包含 **22 個主要頁面**，依實作深度與閉環程度分類如下：

| 頁面代號 | 頁面名稱 / 路由 | 負責組件檔案 | 實際功能與後端連通度 | 完成狀態判定 |
|---|---|---|---|:---:|
| **P-01** | 首頁 (Home) | `HomePage.tsx` | 品牌形象展示、核心功能入口卡片、示範帳號一鍵切換、教師認證 Modal。純靜態打包無 API 負擔。 | **已完成 (COMPLETED)** |
| **P-02** | 證照中心 (Certifications) | `CertificationsPage.tsx` | 證照列表展示、17300 網頁設計丙級考綱資訊、考試結構與科目指引。 | **已完成 (COMPLETED)** |
| **P-03** | 證照詳情 (Certification Detail) | `CertificationDetailPage.tsx` | 單一證照詳細標準、工作項目佔比、學科/術科試題大綱與學習路徑連結。 | **已完成 (COMPLETED)** |
| **P-04** | 學科題庫練習 (Theory Practice) | `TheoryPracticePage.tsx` | 官方 605 題題庫練習、四大工作項目分類、即時判定、錯題自動收錄至 PostgreSQL、在線複習模式、筆記與書籤。已串接 `questionApi` 與 `wrongQuestionApi`。 | **已完成 (COMPLETED)** |
| **P-05** | 全真模擬測驗 (Mock Exam) | `MockExamPage.tsx` | 官方 80 題隨機/分層抽卷、100/60 分鐘計時、交卷自動核分、雷達消長連動、歷史紀錄保存。已串接 `examApi`。 | **已完成 (COMPLETED)** |
| **P-06** | 學生學習歷程 (Learning Progress) | `LearningProgressPage.tsx` | 研讀時長動態累加（`useStudyTimer`）、掌握度、弱點診斷雷達圖（INT-007）、模考歷史與考科成長圖（INT-008）。已完整串接 `studentApi`。 | **已完成 (COMPLETED)** |
| **P-07** | 學生個人中心 (Student Dashboard) | `StudentDashboardPage.tsx` | 學生個人資訊、班級代碼加入、每日任務清單、研讀時數概覽、近期模擬考摘要。 | **已完成 (COMPLETED)** |
| **P-08** | 教師管理後台 (Teacher Dashboard) | `TeacherDashboardPage.tsx` | 班級建立、學生名單管理、作業指派、學生進度與弱點大數據檢視。串接 `classroomApi` 與 `teacherApi`。 | **已完成 (COMPLETED)** |
| **P-09** | 平台管理員後台 (Admin Dashboard) | `AdminDashboardPage.tsx` | 系統用戶列表、教師資格審核、全站活動統計、題庫維護日誌。串接 `adminApi`。 | **已完成 (COMPLETED)** |
| **P-10** | 系統維運後台 (System Ops) | `SystemOpsDashboardPage.tsx` | 系統健全檢查、資料庫備份還原工具介面（INT-005）、稽核日誌。 | **已完成 (COMPLETED)** |
| **P-11** | 法律聲明與條款 (Legal Notice) | `LegalNoticePage.tsx` | 隱私權政策、服務條款、版權聲明、免責宣言。靜態完整。 | **已完成 (COMPLETED)** |
| **P-12** | 五大術科實作工作區 (Student Practical Hub) | `StudentPracticalHubPage.tsx` | 術科中心主幹頁，統整 Detail、Lesson、Sandbox 與 Home 視圖切換。 | **已完成 (COMPLETED)** |
| **P-13** | 術科題組詳情 (Practical Detail) | `PracticalDetailPage.tsx` | 五大題組考題需求、步驟分解（71 步驟）、素材清單與下載。 | **已完成 (COMPLETED)** |
| **P-14** | 術科單步互動教學 (Practical Lesson) | `PracticalLessonPage.tsx` | 單一步驟圖文教材、標準代碼提示、步驟完成手動勾選（`PracticalStepProgress`）。 | **已完成 (COMPLETED)** |
| **P-15** | 術科多頁編輯沙箱 (Practical Sandbox) | `PracticalSandboxPage.tsx` | 題組一至五虛擬多頁檔案編輯（`practicalSandboxEngine.ts`）、iframe 即時預覽、跨頁 `postMessage` 導覽。尚未整合 B-01 的自動評測執行按鈕。 | **部分完成 (PARTIAL)** |
| **P-16** | 丙級網頁設計示範展示 (Web Design Demo) | `WebDesignCDemoPage.tsx` | 題組一 104301 完成品標準示範，iframe 嵌入式瀏覽。 | **已完成 (COMPLETED)** |
| **P-17** | 單頁代碼編輯器 (Code Editor) | `CodeEditorPage.tsx` | 輕量化 HTML/CSS/JS 練習沙盒，具備語法提示與即時預覽，適合單一組件練習。 | **已完成 (COMPLETED)** |
| **P-18** | AI 智慧教練 (AI Coach) | `AICoachPage.tsx` | 四階段鷹架引導（觀念、破題、提點、解構）、技術關鍵字過濾。目前採用本地腳手架規格庫與內建備援引擎，尚未串接外部即時 LLM API。 | **原型展示 (PROTOTYPE)** |
| **P-19** | 遊戲學習中心 (Game Center) | `GameCenterPage.tsx` | 五大教育小遊戲入口導覽，整合每日任務與成就點數。 | **已完成 (COMPLETED)** |
| **P-20** | 益智程式拼圖 (Code Puzzle) | `CodePuzzlePage.tsx` | HTML/CSS 代碼塊拖拉排序小遊戲，純前端本地運算。 | **已完成 (COMPLETED)** |
| **P-21** | CSS 排版設計師 (CSS Designer) | `CSSDesignerPage.tsx` | Flexbox/Grid 視覺化調整闖關遊戲，純前端本地運算。 | **已完成 (COMPLETED)** |
| **P-22** | 找錯除錯大師 (Bug Hunter) | `BugHunterPage.tsx` | 挑選有錯誤的代碼片段並修正之過關遊戲。 | **已完成 (COMPLETED)** |
| **P-23** | 競速問答 (Quiz Rush) | `QuizRushPage.tsx` | 學科限時快答遊戲。 | **已完成 (COMPLETED)** |
| **P-24** | 視覺化網頁構建器 (Web Builder) | `WebBuilderPage.tsx` | 拖拉組件快速建構網頁雛形之輔助工具。 | **原型展示 (PROTOTYPE)** |
| **P-25** | 題庫匯入系統 (Import System) | `QuestionBankImportSystemPage.tsx` | 管理員上傳 PDF/JSON 解析試題之工具，目前為純介面原型。 | **原型展示 (PROTOTYPE)** |

---

## 三、TASK-02｜學生核心使用流程深度檢查

針對學生於平台上的 8 大核心使用動線進行全鏈路盤查：

1. **首頁與平台導覽流程：**
   - **現況：** 頂部導覽列（`Navbar`）與底部頁尾（`Footer`）完整覆蓋，提供一鍵錨點導航至證照、題庫、術科、模考、沙盒、AI、遊戲與進度。
   - **表現：** 示範模式（Demo Mode）切換無縫，未登入訪客可快速體驗。
2. **學生登入與註冊流程：**
   - **現況：** 全域中央認證 Modal（`AuthModal`），支援學生註冊、密碼登入、忘記密碼與示範帳號一鍵切換。
   - **表現：** 具備受保護路由（`ProtectedRoute`）攔截機制，登入成功後可依據 `sessionStorage` 儲存之意圖路徑（`INTENDED_ROUTE_STORAGE_KEY`）自動轉跳回原先瀏覽頁面。
3. **學科題庫練習流程：**
   - **現況：** 題庫練習模式（單題/章節瀏覽）與錯題複習模式（`wrong_notebook`）流暢切換。
   - **表現：** 答錯時自動非同步回報後端 PostgreSQL 建立錯題本紀錄，答對時推進複習狀態機（UNRESOLVED → REVIEWING → 2連對攻克 MASTERED），閉環完整。
4. **模擬測驗流程：**
   - **現況：** 80 題全真測驗、計時器倒數、自動交卷與手動交卷、雷達圖即時更新。
   - **表現：** INT-008 完成後，每次交卷結果均持久化儲存於 PostgreSQL，可於學習進度中心完整回溯考卷詳情與消長曲線。
5. **術科練習流程：**
   - **現況：** 具備題組總覽、步驟詳細分解教材與多頁編輯沙箱。
   - **缺口：** 雖然 INT-009-B-01 已經實作了純靜態 `staticEvaluationEngine.ts`，但**目前沙盒介面（`PracticalSandboxPage.tsx`）尚未安置「執行自動評測」按鈕，亦尚未展示評測報告彈窗**（此為待授權之 B-02/B-03 範疇）。學生目前只能手動肉眼比對預覽畫面，缺乏一鍵即時診斷功能。
6. **學習進度流程：**
   - **現況：** 包含四大考科熟練度、在線時長分佈、錯題本掌握度、弱點雷達圖（INT-007）、模考歷史與成長折線圖（INT-008）。
   - **表現：** 資訊層次清晰，已於 INT-008-C 完成 Chrome CDP 10 視口 0px 溢出 RWD 驗收。
7. **錯題與弱點分析流程：**
   - **現況：** 點擊弱點雷達圖可高亮對應考科卡片，並引導至錯題在線即時複習 Modal。
   - **表現：** 診斷運算具備 10s 冷卻防刷與 Read-Through 快取機制，用戶體驗流暢。
8. **AI 學習輔助流程：**
   - **現況：** `AICoachPage` 提供 4 階段鷹架對話情境；`TheoryPracticePage` 提供「AI 思考引導」點擊展開 4 階段提點。
   - **缺口：** 目前內容均為本地預設之高品質結構化提點（由 `aiFallbackEngine.ts` 驅動），尚未連通雲端 Gemini API 進行自由輸入問答。

---

## 四、TASK-03｜網站介面與 RWD 體驗檢查

1. **桌面版與手機版適配：**
   - 主要核心流程（首頁、題庫、模考、進度、弱點診斷、遊戲）均已通過 320px～1920px 響應式佈局測試。
   - 術科沙箱（`PracticalSandboxPage`）在小螢幕（< 768px）時提供「編輯器 / 預覽」雙分頁切換列（`mobile-pane-switcher`），但在超小手機螢幕（320px）上，多檔案標籤列（Tabs）橫向滾動略顯擁擠，可進一步優化。
2. **導覽列與操作一致性：**
   - 全站採用統一色系（Warm Ivory、Misty Blue Gray、Muted Blue Gray、Champagne Gold），卡片與按鈕風格統一。
   - Navbar 具備漢堡選單，點擊項目後自動關閉並滾動至指定位置，按鍵 Esc 關閉符合無障礙規範。
3. **按鈕功能實質性：**
   - 核心功能按鈕（答題、交卷、篩選、分頁、重新診斷、複習）均具備實質 API 呼叫或狀態流轉。
   - 少數原型功能（如題庫匯入系統中的上傳按鈕、視覺化 Web Builder 的匯出按鈕）為展示性質，尚未串接後端儲存。
4. **載入中、錯誤與空資料處理：**
   - 全站具備統一度高之 `GameLoadingFallback`（雙環旋轉金色光澤）與 `PageLoadingFallback`。
   - `LearningProgressPage` 與 `TheoryPracticePage` 具備清晰的 `EmptyState` 與 `AlertCircle` 錯誤重試機制。

---

## 五、TASK-04｜下一階段開發規劃與優先順序建議

依據任務書排定原則（1. 學生使用重大問題 → 2. 核心學習缺漏 → 3. AI 智慧學習 → 4. UI/UX 改善 → 5. 競賽展示），下一階段建議開發任務依序如下：

```
┌────────────────────────────────────────────────────────────────────────┐
│ 第一優先 (P0)：術科沙盒自動評測閉環 (INT-009-B-02 & B-03)              │
│ 讓學生在多頁沙盒中編寫 HTML 時，能一鍵執行自動評測，取得評分與診斷指引 │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │
                                    ▼
┌────────────────────────────────────────────────────────────────────────┐
│ 第二優先 (P1)：AI 智慧助教真實雲端串接 (Gemini API Integration)        │
│ 將 AICoachPage 與學科/術科題目，串接真實 Gemini 1.5 進行互動式鷹架解題 │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │
                                    ▼
┌────────────────────────────────────────────────────────────────────────┐
│ 第三優先 (P1)：術科步驟代碼雲端儲存與班級批改 (Teacher Practical Review)│
│ 讓學生沙盒進度可同步至伺服器，教師可在後台檢視學生代碼與評測分數      │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │
                                    ▼
┌────────────────────────────────────────────────────────────────────────┐
│ 第四優先 (P2)：競賽展示模式與成果匯出 (Competition Showcase Mode)      │
│ 提供「競賽展示儀表板」、PDF 學習成果報告匯出、離線展示封裝            │
└────────────────────────────────────────────────────────────────────────┘
```

### 任務細部提案說明：

#### 建議 1：【核心閉環】術科沙盒自動評測規則庫整合與前端介面 (INT-009-B-02 & B-03)
- **開發目的：** 將已通過獨立驗收之 `staticEvaluationEngine.ts` 正式裝配至 `PracticalSandboxPage`，完成官方題組一至五之自動評測閉環。
- **使用者需求：** 學生在寫完題組代碼後，不必肉眼盲測，點擊「執行評測」即可在 500ms 內得知哪裡漏寫標籤、哪個屬性錯誤、獲得多少分數與具體修正指引。
- **預計修改頁面：** `StudentPracticalHubPage.tsx`、`PracticalSandboxPage.tsx`。
- **可能修改/新增檔案：**
  - `frontend/src/data/officialPracticalRules.ts` (五大題組標準測資規則庫)
  - `frontend/src/components/practical/EvaluationResultModal.tsx` (評測結果彈窗)
  - `frontend/src/pages/student/practical/PracticalSandboxPage.tsx` (整合觸發按鈕)
- **前置依賴：** INT-009-B-01 (已 PASS)。
- **測試與驗收標準：** 五大題組各自至少 10 項標準測資、評測結果彈窗 RWD 實機測試、診斷指引正確顯示、全後端迴歸測試無副作用。
- **預估工作量：** 中等（預計 2 個衝刺批次：B-02 規則庫、B-03 UI 整合）。

#### 建議 2：【智慧學習】AI 學習輔助雲端 API 正式整合 (CTK-AI-01)
- **開發目的：** 將目前的本地靜態鷹架（`aiFallbackEngine.ts`）升級為「本地優先 + 雲端智慧增強」，串接 Google Gemini API。
- **使用者需求：** 學生遇到題目卡關時，可自由輸入提問，AI 扮演專業技術士教練，依據四階段鷹架理論循序漸進引導，而非直接給解答。
- **預計修改頁面：** `AICoachPage.tsx`、`TheoryPracticePage.tsx`。
- **可能修改/新增檔案：**
  - `backend/src/modules/ai/ai.service.ts`、`ai.controller.ts`、`ai.routes.ts`
  - `backend/src/services/gemini.provider.ts`
  - `frontend/src/services/api.ts`
- **前置依賴：** 後端安全 API Key 管理與 Rate Limiter。
- **測試與驗收標準：** API Key 不洩漏至前端、安全內容過濾、每日/每小時配額防刷限制、離線無網路時自動無縫降級回本地 fallback 引擎。
- **預估工作量：** 待確認（需評估外部 API 配額與架構審查）。

#### 建議 3：【教學管理】學生術科進度雲端同步與教師批改中心 (CTK-PRACTICAL-SYNC-01)
- **開發目的：** 突破目前術科代碼僅存於學生端 `localStorage` 的限制，提供可選之雲端快照備份，並使教師端可調閱學生沙盒進度。
- **使用者需求：** 學生換電腦練習代碼不遺失；指導教師可在班級後台直接看到學生題組實作的進度與評測得分。
- **預計修改頁面：** `PracticalSandboxPage.tsx`、`TeacherDashboardPage.tsx`。
- **可能修改檔案：**
  - `backend/src/modules/practicals/practical.service.ts`
  - `frontend/src/services/api.ts`
  - `frontend/src/pages/public/TeacherDashboardPage.tsx`
- **前置依賴：** Option A 資料庫結構評估（需確認是否使用既有 `PracticalTask` 與 JSON 欄位儲存快照）。
- **測試與驗收標準：** IDOR 權限隔離測試（學生只能存取自己的沙盒快照；教師只能查看自己班級學生）、快照大小限制（<= 2MB）。
- **預估工作量：** 待確認。

#### 建議 4：【體驗拋光】競賽展示模式與學習成果報告匯出 (CTK-SHOWCASE-01)
- **開發目的：** 針對教育科技競賽或專案發表評審展示，提供一鍵切換之展示模式與學生履歷級 PDF 成果匯出。
- **使用者需求：** 學生可匯出個人的「技術士檢定衝刺成效報告書」（含雷達圖、刷題統計、模考成長趨勢），作為學習歷程檔案。
- **預計修改頁面：** `LearningProgressPage.tsx`、`StudentDashboardPage.tsx`。
- **前置依賴：** INT-008 考科成長圖表完成品。
- **測試與驗收標準：** 列印樣式（`@media print`）適配、A4 單頁排版無截斷、圖表清晰。
- **預估工作量：** 較小。

---

## 六、Git 與環境邊界安全確認

1. **Git 分支：** `develop`
2. **Git HEAD：** `d89511b95d84094ff6b9c6b82c8ca35f0a716d66`
3. **工作目錄狀態：** 僅新增盤點報告，無任何未授權之功能程式碼修改或刪除。
4. **禁止事項遵守確認：**
   - 零程式碼變更。
   - 零 Prisma Schema 修改與 Migration。
   - 零資料庫連線或寫入。
   - 零 Git commit、push 或 merge。
   - 未啟動 INT-009-B-02 或 INT-009-B-03。

---

## 七、盤點總結與建議結論

目前 CODE TO KNOW（碼上學）在**學科題庫、全真模考、學習數據追蹤、弱點分析雷達圖與考科消長**等核心主鏈路上，已達 100% 完整可用且具備健全的後端閉環支援。

當前網站最顯著的核心缺口在於：**「術科沙盒編輯」與「剛完成驗收之靜態自動評測引擎」之間尚未進行 UI 裝配與規則庫整合**。學生目前在沙盒中編寫題組代碼後，尚無法直接點擊按鈕獲取系統自動核分與診斷建議。

因此，**下一階段最具效益且邏輯最連貫的開發首選，應為申請授權啟動 `INT-009-B-02`（五大題組測資規則庫整合）與 `INT-009-B-03`（沙盒評測前端 UI 整合）**。
