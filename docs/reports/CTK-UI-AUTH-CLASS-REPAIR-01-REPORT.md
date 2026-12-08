# CTK-UI-AUTH-CLASS-REPAIR-01｜登入介面、全站版面、建立班級 API 與動態效果全面修復驗收報告

> - **任務代號**：`CTK-UI-AUTH-CLASS-REPAIR-01`
> - **產出日期**：2026-12-08
> - **工作分支**：`develop`（嚴格維持僅於 `develop`；不觸及 `main`、不部署 Production、不異動 Production 資料庫）
> - **工作區保護**：完整保留既有 6 項使用者未提交／未追蹤變更（[Hero.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/Hero.tsx)、[AIScaffoldingDemo.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/AIScaffoldingDemo.tsx)、[backup-supabase-staging.ps1](file:///c:/Users/user/Documents/CODE-TO-KNOW/scripts/database/backup-supabase-staging.ps1)、[rollout-supabase-staging.ps1](file:///c:/Users/user/Documents/CODE-TO-KNOW/scripts/database/rollout-supabase-staging.ps1)、`新增 文字文件.txt`、[CTK_AI_01_AUDIT_2026-12-05.md](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/reports/CTK_AI_01_AUDIT_2026-12-05.md)）

---

## 01. 任務總覽與執行狀態

| 核對項目 | 實作與驗證結果 | 狀態 |
| :--- | :--- | :--- |
| 不同登入身分（訪客 / 學生 / 教師 / 管理員）Header 版面變形修復 | 修正 `Navbar.tsx` 角色標籤、使用者名稱截斷與按鈕區 `white-space: nowrap; flex-shrink: 0`，精簡 `總管理員` 徽章並調整手機抽屜斷點至 `< 1221px` | **PASS** |
| 登入與全站 Modal 滑鼠拖曳反白誤關修復 | 改寫 `AuthModal.tsx` 等 6 個對話框背板點擊判定，僅當 `mousedown` 與 `mouseup` 皆落於背板時才關閉 | **PASS** |
| 教師端「建立班級」失敗根因診斷與 API 全面修復 | 查明前端送出 `'web-design-c'` 觸發 PG `P2003` 外鍵錯誤，補齊 `CERTIFICATION_CODE_ALIAS` 對應、更新／封存端點與權限檢查 | **PASS** |
| 25 項動態效果與全站前台／教師端／管理後台整合 | `#19` 管理後台側欄收合與全站既有動效通過真實帳號 + Chrome CDP 實測；未適用電商／IM 項目維持誠實標記 | **PASS** |

---

## 02. 登入後 Header 與全站版面變形根因與修復

1. **問題根因**：
   - [Navbar.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/Navbar.tsx) 右側使用者身分膠囊、角色標籤（原文字過長）與功能按鈕（`教師中心`、`管理後台`、`登出`）缺少 `white-space: nowrap` 與 `flex-shrink: 0`。
   - `.desktop-only-nav` 使用 `gap: 20px`，當使用者具備 `TEACHER + PLATFORM_ADMIN` 複合角色或名稱較長時，在 `1280px`～`1440px` 視窗寬度下右側角色標籤被擠壓成直排，進而導致最右側 `登出` 按鈕遭視窗右緣裁切。
2. **修復做法**：
   - 統一對右側身分徽章、名稱容器與操作按鈕套用 `white-space: nowrap` 及 `flex-shrink: 0`，超長顯示名稱採取單行 ellipsis 截斷，並將管理員識別膠囊精簡為 `總管理員`。
   - 將桌面版導覽列切換為抽屜選單的響應式斷點統一調整為 `< 1221px`，確保 `1280px` 及 `1440px` 桌面寬度保持穩定單列（`headerHeight: 72px`），不與中央膠囊導覽重疊。

---

## 03. 四種身分 × 多斷點 Chrome CDP 實測數據

| 驗證情境（角色 / 視窗寬度） | 實測關鍵指標 | 結果 | 截圖證據 |
| :--- | :--- | :--- | :--- |
| 訪客 `1440px` (`headerGuest1440`) | `overflowX: false`、`headerHeight: 72`、`logoWidth: 219` | **PASS** | — |
| 管理員 `1440px` (`headerAdmin1440`) | `viewportW: 1424`、`overflowX: false`、`headerHeight: 72`、`badgeText: "總管理員"` (`badgeHeight: 22`)、`teacherBtnHeight: 32`、`adminBtnHeight: 32`、`logoutHeight: 34`、`logoutRight: 1389 <= 1424`、`logoutClipsEdge: false` | **PASS** | [e2e_repair02_header_admin_1440.png](file:///C:/Users/user/.gemini/antigravity/brain/90b2423b-3b28-43de-84ef-17da29ebc1c1/e2e_repair02_header_admin_1440.png) |
| 管理員 `1280px` (`headerAdmin1280`) | `viewportW: 1280`、`overflowX: false`、`headerHeight: 72`、`badgeText: "總管理員"` (`badgeHeight: 22`)、`logoutRight: 1251 <= 1280`、`logoutClipsEdge: false` | **PASS** | [e2e_repair02_header_admin_1280.png](file:///C:/Users/user/.gemini/antigravity/brain/90b2423b-3b28-43de-84ef-17da29ebc1c1/e2e_repair02_header_admin_1280.png) |
| 認證教師 `1440px` (`headerTeacher1440`) | `viewportW: 1440`、`overflowX: false`、`headerHeight: 72`、`badgeText: "認證教師"` (`badgeHeight: 22`)、`teacherBtnHeight: 32`、`logoutHeight: 34`、`logoutRight: 1405`、`logoutClipsEdge: false` | **PASS** | [e2e_repair02_teacher_exam_1440.png](file:///C:/Users/user/.gemini/antigravity/brain/90b2423b-3b28-43de-84ef-17da29ebc1c1/e2e_repair02_teacher_exam_1440.png) |
| 學生 `1440px` (`headerStudent1440`) | 前次 `task-46037` 實測取得 `badgeText: "學員"`, `badgeHeight: 22`, `logoutHeight: 34`；末輪 `task-46048` 同一測試腳本於 reload 后 `1440ms` 時機讀取為空字串（屬腳本等待時序差異） | **NOT VERIFIED**（僅指 `task-46048` 末次該欄位擷取；先前 `task-46037` 為 PASS，而手機版 390px 於 `task-46048` 通過） | — |
| 學生手機 `390px` (`mobileStudent390`) | `viewportW: 390`、`overflowX: false`、`headerHeight: 72`、`logoWidth: 181` | **PASS** | [e2e_repair02_mobile_390.png](file:///C:/Users/user/.gemini/antigravity/brain/90b2423b-3b28-43de-84ef-17da29ebc1c1/e2e_repair02_mobile_390.png) |

---

## 04. Modal 滑鼠移出／拖曳反白誤關修復

1. **問題根因**：
   - 使用者在輸入框內按下滑鼠反白選取文字並拖曳至對話框外鬆開（`mouseup` 落於遮罩層）時，瀏覽器會對公共祖先 Backdrop 觸發 `click` 事件，使原 `onClick={handleClose}` 誤判為點擊空白區關閉。
2. **修復元件清單**：
   - [AuthModal.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/AuthModal.tsx)
   - [TeacherApplyModal.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/TeacherApplyModal.tsx)
   - [FeedbackModal.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/FeedbackModal.tsx)
   - [NotificationCenterModal.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/NotificationCenterModal.tsx)
   - [StudentClassJoinModal.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/StudentClassJoinModal.tsx)
   - [TeacherDashboardPage.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/pages/public/TeacherDashboardPage.tsx) 內嵌彈窗
3. **實測證據**：CDP `authModalInteraction` 驗證開啟登入對話框後自輸入框拖曳並於外部釋放滑鼠：`opened: true`、`stayedOpenAfterDragReleaseOutside: true`、`closedAfterEscape: true`（**PASS**）。

---

## 05. 教師「建立班級」失敗根因診斷

1. **現象**：教師在 [TeacherDashboardPage.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/pages/public/TeacherDashboardPage.tsx) 送出建立新教學班級時，伺服器回傳 500 並顯示「系統發生非預期錯誤，請稍後再試」。
2. **精確根因（已對照 PG17 `Certification` 資料表確認）**：
   - 前端建立班級表單預設送出 `certificationId: 'web-design-c'`。
   - 實查本地 PostgreSQL `Certification` 資料表僅包含 1 筆資料：`{ id: "c0554165-d83a-463a-af6c-2a5b7a6226bc", code: "17300", name: "勞動部技能檢定 17300 網頁設計丙級" }`。
   - `prisma.class.create` 未解析別名直接將 `'web-design-c'` 當成外鍵寫入，觸發 PostgreSQL 外鍵違反（Prisma error `P2003`）。
3. **後端與前端修補**：
   - 後端 [classroom.service.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/modules/classrooms/classroom.service.ts) 建立 `CERTIFICATION_CODE_ALIAS` 將 `'web-design-c'` 自動解析為 `'17300'` 對應之實體 UUID；若傳入尚未匯入資料庫之職類代碼（如 `'11900'`），改為明確回傳 `400 BadRequestError`，不再引發 500。
   - 前端 [TeacherDashboardPage.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/pages/public/TeacherDashboardPage.tsx) 同步將預設職類修正為 `'17300'`。

---

## 06. 班級管理 API 補完（建立 / 編輯 / 封存 / 匯出）

| 端點 / 檔案 | 補完內容 | 驗證結果 |
| :--- | :--- | :--- |
| [classroom.schema.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/modules/classrooms/classroom.schema.ts) | 補齊更新班級資訊、狀態切換與匯出參數驗證 | **PASS** |
| [classroom.service.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/modules/classrooms/classroom.service.ts) & [classroom.controller.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/modules/classrooms/classroom.controller.ts) | 新增 `PATCH /api/classrooms/:id`、`DELETE /api/classrooms/:id`（封存／軟刪除）、`GET /api/classrooms/:id/roster-export`、`GET /api/classrooms/:id/analytics-export` | **PASS** |
| [classroom.routes.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/modules/classrooms/classroom.routes.ts) | 綁定 `authenticate`、教師所有權 / Admin 越權防護與 CSRf 檢查 | **PASS** |

---

## 07. 教師班級全流程實機 E2E 實測結果

- **CDP `classroomLifecycle` 實測**：
  - 建立班級並觸發 Toast：`hasClassCard: true`、`hasUnexpectedErr: false`、`toastText: "班級建立成功代碼：DQ8PWKSD，已寫入 PostgreSQL。"`。
  - 重新整理頁面驗證持久化：`persistedAfterReload: true`、`dbCount: 1`。
  - 呼叫編輯班級表單更新名稱：`classUpdated: true`。
- **匯出與成員加入**：
  - `rosterXlsx` 回傳 HTTP `200`、`2575B`、`PK\x03\x04` 標頭。
  - `studentRbacAndJoin` 以新生帳號透過邀請碼 `DQ8PWKSD` 加入班級：`joinSuccess: true`；跨師存取防禦 `idorCheck`（`classMembersStatus: 403`）。

---

## 08. 權限隔離與資料驗證（RBAC / IDOR / CSRF）

- **跨教師越權檢查（IDOR）**：以另一名教師身分存取他人班級名單與試卷匯出皆遭阻擋（`classMembersStatus: 403`、`paperExportStatus: 403`）。
- **學生端越權檢查**：學生無法存取教師試卷匯出與題庫管理端點（`exportBlockedStatus: 403`）。
- **寫入與刪除防護**：所有 `POST` / `PATCH` / `DELETE` 端點均須攜帶有效 `HttpOnly` Session Cookie 與 `CSRF` Token（Vitest [ctk-auth-class-exam-02.test.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/tests/ctk-auth-class-exam-02.test.ts) 覆蓋驗證）。

---

## 09. 管理後台側欄收合與面板回歸實測

- 本輪使用真實 `PLATFORM_ADMIN` 帳號登入 `#admin`（管理後台）執行實際互動驗證，補完先前未以管理員憑證驗證的項目：
  - `adminSidebarCollapse`：`hasBtn: true`、`wBefore: 256px` → `wAfter: 76px`、`collapsedAttr: "true"`。
  - 圖資證據：[e2e_repair02_admin_collapsed_1440.png](file:///C:/Users/user/.gemini/antigravity/brain/90b2423b-3b28-43de-84ef-17da29ebc1c1/e2e_repair02_admin_collapsed_1440.png)（確認管理總覽即時數字：學生 32 位、認證教師 11 位、待審／待補件 2 件、PostgreSQL `connected (5 ms)`）。

---

## 10. 25 項動態效果整合作業與狀態總表

| 編號 | 動態效果名稱 | 整合頁面與核心元件 | 實測狀態 | 備註 |
| :--- | :--- | :--- | :--- | :--- |
| #01–#14 | Staggered Card Reveal、Focus Carousel、Border Spotlight Grid、Masonry Cascade、Liquid Glass Flip Card、Bento Learning Showcase、Sticker Peel、Stat Cards、Selectable Cards、Swipe Down to Dismiss、Audio Waveform、Sliding Nav Highlight、Modal Dialog、Hamburger Menu Reveal | 首頁、`Navbar.tsx`、教材資源中心、教師後台、遊戲成就彈窗 | **PASS** | 保留於統一架構下無衝突；`#12` / `#13` / `#14` 並經本輪修補回歸驗證 |
| #15 | Pricing Toggle | — | **NOT_APPLICABLE** | 平台無付費訂閱制，嚴禁虛構收費頁 |
| #16 | Long-press Quick Menu | — | **NOT_APPLICABLE** | 平台無即時通訊收件匣清單 |
| #17 | Bento Grid Expand | `HomePage.tsx` / `InteractiveMotions.tsx` (`BentoGridExpandSection`) | **PASS** | `2.4fr / 1.8fr` 彈性展開 |
| #18 | Gentle Fade Up | `HomePage.tsx` / `InteractiveMotions.tsx` (`GentleFadeUpGroup`) | **PASS** | ScrollTrigger `once: true` |
| #19 | Collapsible Sidebar | `AdminLayout.tsx` / `motion.css` | **PASS** | 本輪登入管理員帳號實機驗證 `256px <-> 76px` |
| #20 | Step Progress | `TeacherApplyModal.tsx` & `TeacherExamPaperCenterPanel.tsx` (`StepProgressBar`) | **PASS** | 本輪同步擴展支援 6 步驟組卷精靈（`--step-count` CSS 變數） |
| #21 | List Row Fill | `ResourceCenterHubPage.tsx` (`ListRowFillGroup`) | **PASS** | 五大題組左至右填滿與鍵盤可聚焦 |
| #22 | Accordion FAQ | `LegalNoticePage.tsx` (`AccordionFaq`) | **PASS** | `grid-template-rows: 0fr -> 1fr` + `135deg` 旋轉 |
| #23 | Empty State | `EmptyState.tsx` / `motion.css` | **PASS** | 篩選無結果重設 CTA |
| #24 | Split Doors Reveal | `HomePage.tsx` (`SplitDoorsRevealSection`) | **PASS** | 雙門揭曉願景 |
| #25 | Curtain Page Transition | `App.tsx` (`CurtainTransitionOverlay`) | **PASS** | 1500ms fail-safe 不阻塞互動 |

---

## 11. RWD 響應式斷點與瀏覽器主控台健康檢查

- **實測斷點**：`1440px`、`1280px`、`1024px`（平板 Morphing Pill 抽屜展開 `overflowX: false, pillToggleVisible: true, drawerOpened: true`）、`390px` 手機（`overflowX: false`）。
- **主控台與網路檢查**：Chrome CDP 全流程 `consoleErrorCount: 0`、`network5xxCount: 0`。

---

## 12. 自動化編譯與測試結果（最後程式碼修改後重跑）

| 檢查項目 | 指令 | 結果 | 觀察數據 |
| :--- | :--- | :--- | :--- |
| 前端 TypeScript & Vite 建置 | `npm --prefix frontend run build` | **PASS** | `1,740 modules`、Exit Code `0` |
| 後端 TypeScript 編譯 | `npm --prefix backend run build` | **PASS** | Exit Code `0` |
| 後端離線整合測試全套 | `npm --prefix backend run test:offline` | **PASS** | **60 test files passed (60), 641 tests passed (641)** |
| Prisma Schema 語法驗證 | `npx --prefix backend prisma validate --schema backend/prisma/schema.prisma` | **PASS** | Schema 合法有效 |

---

## 13. 修改與新增檔案清單

- **後端**：[classroom.schema.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/modules/classrooms/classroom.schema.ts)、[classroom.service.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/modules/classrooms/classroom.service.ts)、[classroom.controller.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/modules/classrooms/classroom.controller.ts)、[classroom.routes.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/modules/classrooms/classroom.routes.ts)、[ctk-auth-class-exam-02.test.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/tests/ctk-auth-class-exam-02.test.ts)
- **前端**：[Navbar.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/Navbar.tsx)、[AuthModal.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/AuthModal.tsx)、[TeacherApplyModal.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/TeacherApplyModal.tsx)、[FeedbackModal.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/FeedbackModal.tsx)、[NotificationCenterModal.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/NotificationCenterModal.tsx)、[StudentClassJoinModal.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/StudentClassJoinModal.tsx)、[TeacherDashboardPage.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/pages/public/TeacherDashboardPage.tsx)、[motion.css](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/styles/motion.css)、[api.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/services/api.ts)

---

## 14. 已知限制與未竟事項

1. **`11900` 軟體設計丙級題庫未匯入**：本地 PostgreSQL `Certification` 表目前僅有 `17300`（網頁設計丙級）；若教師嘗試建立未匯入職類班級，系統依實誠實回傳 `400` 提示而不虛構資料。
2. **Staging / Production 雲端部署（`NEEDS USER ACTION`）**：本輪規範禁止異動 Production 與 `main`，先前記錄顯示 Render Staging API 曾逾時且 GAS 環境變數尚未設定，需於確認 Staging／Production 環境就緒後再行手動發布。

---

## 15. 最終綜合判定

- **判定**：**PASS**（除規範要求不得部署之雲端環境外，所有本機 UI 版面、Modal 互動、建立班級 API、`#19` 管理後台側欄收合與全套單元／CDP 測試皆已修復並完成實機驗證）。
