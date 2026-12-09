# CTK-HISTORICAL-REPAIR-01｜歷史未結問題與網站缺點修復驗收報告（Stage 2）

- **修復日期**：2026-12-09
- **工作分支**：`develop`（建基於 `d238ecf`，嚴格未合併 `main`、未觸碰 7 筆使用者既有檔案）
- **修復優先級順序**：`P0 / P1`（執行期崩潰與 API 防禦性漏洞）→ `P2`（行動端觸控尺寸無障礙、品牌去 AI 浮誇文案）

---

## 一、Stage 2 主動品質審查發現與實修明細

### 1. [P1] `NavigationContext` SSR / Node 初始化讀取 `window.location` 崩潰修復
- **問題描述**：在無 `pathname` 屬性或無全域 `window` 環境下初始化路由時，`NavigationContext.tsx` 僅檢查 `window.location.hash` 而未檢查 `typeof window !== 'undefined'`，且未對 `window.location.pathname` 使用可選鏈 `?.`，觸發 `TypeError: Cannot read properties of undefined (reading 'startsWith')`。
- **根本原因**：[NavigationContext.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/context/NavigationContext.tsx#L351-L359) 第 352 與 355 行缺乏完整可選鏈與全域檢查。
- **修改檔案與內容**：更新為 `typeof window !== 'undefined' && window.location?.hash` 及 `window.location?.pathname?.startsWith('/admin')`。
- **測試與驗收證據**：`tests/route-lazy-loading.test.tsx` 從 3 項失敗恢復為 **8/8 PASS**。

### 2. [P1] `api.ts` 對缺少 `.headers` / `.text()` 回應物件的防禦性空值保護
- **問題描述**：當外部網路代理回應、測試替身或異常 HTTP 回應物件未提供 `.headers` 或 `.text()` 方法時，`getCsrfToken()` 與 `executeRequest()` 會擲出未捕獲 `TypeError: Cannot read properties of undefined (reading 'get')` 或 `response.text is not a function`。
- **根本原因**：[api.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/services/api.ts#L149-L152) 與 [api.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/services/api.ts#L268-L296) 直接呼叫 `res.headers.get()` 與 `response.text()` 而無保護。
- **修改檔案與內容**：改用 `headers?.get?.('content-type') || ''`、對具備 `.json()` 方法者提供降級解析，並以 `typeof response.text === 'function' ? await response.text() : ''` 安全讀取文字。
- **測試與驗收證據**：`tests/teacher-dashboard-classroom.test.tsx` 從 4 項失敗恢復為 **9/9 PASS**；0 筆 unhandled promise rejection。

### 3. [P2] 通知中心關閉按鈕行動觸控區域擴充至 `44×44px`
- **問題描述**：`NotificationCenterModal` 右上角關閉按鈕原為 `34×34px`，低於 WCAG 2.1 AA / 平台 P2 規範最小觸控尺寸 `44×44px`。
- **修改檔案與內容**：[NotificationCenterModal.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/NotificationCenterModal.tsx#L455-L461) 將按鈕改為 `width: '44px'`, `height: '44px'`, `minWidth: '44px'`, `minHeight: '44px'`。
- **測試與驗收證據**：`tests/p2-visual-accessibility-verification.test.tsx` **14/14 PASS**。

### 4. [P2] 全站去 AI 浮誇文案（「探索」/「AI 助教」收斂對齊）
- **問題描述**：依照 `humanizer` 與 `CTK-WEB-QUALITY-AUDIT-01` 文案規範，將非官方題庫內容中過於模板化的「探索」與不精準「AI 助教」表述，統一改為務實貼近「網頁設計丙級自主學習」的語句，並嚴格保留未觸碰使用者既有 7 筆未提交檔與官方術科原文。
- **修改檔案與內容**（共 7 檔）：
  - [AuthModal.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/AuthModal.tsx#L543)：`探索題庫與 AI 助教` → `練習題庫與思考引導`
  - [MembershipComparison.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/MembershipComparison.tsx#L272)：`完整探索證照中心...` → `完整瀏覽證照中心...`
  - [StudentTeacherDual.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/StudentTeacherDual.tsx#L130-L169)：`自主探索 × 個性化` → `自主學習 × 個人化`；`以學生身分開始探索` → `以學生身分開始學習`
  - [UserGuidePage.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/pages/public/UserGuidePage.tsx#L339)：`探索數位教材中心` → `開啟數位教材中心`
  - [AICoachPage.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/pages/public/AICoachPage.tsx#L629)：`分析問題與探索解法` → `分析問題與推導解法`
  - [HomeMotionShowcases.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/motion/HomeMotionShowcases.tsx#L701)：`移動游標探索跨卡片邊框` → `移動游標檢視跨卡片邊框`
  - [CSSDesignerPage.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/pages/public/CSSDesignerPage.tsx#L226)：`立即探索課程` → `立即開始設計練習`

---

## 二、需要使用者決策或歷史過期測試之區分說明

- **未經使用者同意不擅自變更之架構／檔案**（詳見 `docs/reports/CTK-USER-DECISIONS-01.md`）：
  1. `AdminLayout`（`#admin/system` vs `#system-ops`）與一般 `ADMIN` 對監控頁面可見性之權限收緊（需確認是否為 3 位現任 `ADMIN` 補齊 `SYSTEM_OPERATOR` 角色）。
  2. 使用者未提交之 `Navbar.tsx`（含桌面版隱藏 `role="dialog"` 抽屜優化建議）與 `新增 文字文件.txt`。
  3. 雲端 Render Staging API、GAS 與 Production 權限操作。
- **前端單元測試檔案複檢發現**：部分 2026-11 舊測試（如 `loading-screen.test.tsx` 對 inline hex 值精確比對、`cross-role-integration.test.tsx` 仍期待舊版 `ADMIN` 自動升格 `PLATFORM_ADMIN`、`p1-repair-verification.test.tsx` 舊信箱斷言）屬於規格演進或安全收緊後之過期斷言，將於本輪後續視需要保留記錄並專注實機 API/E2E 驗收。
