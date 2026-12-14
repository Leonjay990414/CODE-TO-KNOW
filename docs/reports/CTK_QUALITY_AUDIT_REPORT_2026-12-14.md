# CODE TO KNOW WEBSITE QUALITY AUDIT REPORT

日期：2026-12-14  
工作分支：`develop`（基準遠端同步 SHA：`1ebd46c`，`main` 維持 `857ebc8` 未異動）  
參考稽核 Skill：Frontend Design、UI/UX Pro Max、Hallmark（不觸發重設計）、Impeccable（Craft Floor）、Web Interface Guidelines

---

## 1. 網站總體品質評估

CODE TO KNOW 整體已具備成熟一致的品牌設計系統（暖象牙白 `#F5F2EA` / 奶油白 `#FAF8F2` / 深霧藍灰 `#526B7B` / 深石墨 `#26343D` / 鼠尾草綠 `#5A7D6C` / 香檳金文字 `#7C663D`），字體採用 `Noto Sans TC` + `Inter`，具備完整 CSS 變數 Token、RWD 斷點、鍵盤 `:focus-visible` 系統與全域 `prefers-reduced-motion` 動畫降級。本次依要求**不進行整頁重設計或架構重構**，僅透過五項 AI Skill 檢查出 **4 項低風險局部 UX／對比／無障礙／行動端細節**並完成安全修正，同時保留既有的 `AdminDashboardPage.tsx` 空白差異與所有既有功能。

---

## 2. 各區域檢查結果

| 檢查區域 | 主要檢查頁面／元件 | 狀態 | 備註 |
|---|---|---|---|
| **首頁** | `HomePage`, `Navbar`, `Hero`, `HomeUsageStatsSection`, `CardFileTestimonialsSection`, `Footer` | **FIXED（局部改善）** | 修正次要文字低對比度（`#8FA9B8`/`#6E7F8D` → `#566573`/`#526B7B`）與 320px 分段切換按鍵內距 |
| **學生使用介面** | `TheoryPracticePage`, `MockExamPage`, `PracticalSandboxPage`, `ResourceCenterHubPage`, `LearningProgressPage`, `StudentDashboardPage` | **PASS** | 各功能區表格均有 `overflowX: 'auto'`、44px 觸控高度規範與前輪完成之沙盒安全加固 |
| **會員系統** | `AuthModal`（註冊 4 步驟、OTP 6 格輸入、密碼強度、登入、忘記密碼） | **FIXED（局部改善）** | 補全 OTP 方塊 `spellCheck={false}` 及高對比相容 `:focus-visible` 焦點環（移除裸 `outline: none`） |
| **管理後台** | `AdminLayout`, `AdminOverviewPanel`, `AdminUsersAndStudentsPanel`, `AdminEmailManagementPanel` | **FIXED（局部改善）** | 將概覽 4 張 `<div onClick>` 狀態卡改為語意 `<button type="button" className="card interactive-card">`；補上行動版抽屜關閉按鈕 `aria-label` 與 `44×44px` 觸控區；`AdminDashboardPage.tsx` 完整保留未動 |
| **整體網站 & 效能** | `tokens.css`, `components.css`, `motion.css`, `index.html`, `vite build` | **PASS** | 全站保留統一色票／字體／RWD／減弱動畫規則；唯即時瀏覽器截圖及實機 Console 因 Chrome DevTools 未啟用屬 **BLOCKED** |

---

## 3. 問題分級與改善明細（UI/UX、視覺、RWD、前端品質）

| 編號 | 級別 | 所在頁面／檔案 | 問題描述與具體證據 | 影響範圍 | 處理狀態與風險 |
|---|---|---|---|---|---|
| **UX-01** | **P1** | [HomeUsageStatsSection.tsx](file:///C:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/motion/HomeUsageStatsSection.tsx), [CardFileTestimonialsSection.tsx](file:///C:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/motion/CardFileTestimonialsSection.tsx) | 補助提示與時間戳原使用 `#8FA9B8`（白底對比 `2.46:1`、奶油白底 `2.32:1`）與 `#6E7F8D`（`4.13:1`），低於 WCAG AA 小字 `4.5:1` | 首頁統計區與模組檔案卡閱讀對比 | **FIXED**（改為 `#566573` `5.64:1` / `#526B7B` `5.60:1`，風險極低） |
| **UX-02** | **P1** | [AdminOverviewPanel.tsx](file:///C:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/admin/AdminOverviewPanel.tsx#L238-L280), [AdminLayout.tsx](file:///C:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/admin/AdminLayout.tsx#L278-L290) | 1) 4 張 `<div onClick>` 狀態卡無法由鍵盤 `Tab`/`Enter` 操作；2) 行動選單關閉按鈕缺 `aria-label` 且抽屜寬度固定 `270px` | 管理後台鍵盤導覽、螢幕閱讀器、平板／手機版觸控 | **FIXED**（改為語意 `<button>`、補 `aria-label="關閉管理後台選單"`、`44px` 熱區與 `min(270px, 85vw)`，風險低） |
| **UX-03** | **P2** | [motion.css](file:///C:/Users/user/Documents/CODE-TO-KNOW/frontend/src/styles/motion.css#L1728-L1795) | `.ctk-otp-box:focus` 使用 `outline: none` 且 `.ctk-segmented-btn` 固定左右 `14px` 內距於 `320px` 較緊迫 | 註冊 Step 3 高對比模式與極窄手機螢幕顯示 | **FIXED**（改用 `:focus-visible` 實線框與響應式 `clamp()` 內距，風險低） |
| **UX-04** | **P2** | [AuthModal.tsx](file:///C:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/AuthModal.tsx#L1561) | 6 格數字 OTP 輸入框未設定 `spellCheck={false}` | 行動瀏覽器自動拼字干擾 | **FIXED**（補上 `spellCheck={false}`，風險極低） |
| **UX-05** | **P3** | `AdminDashboardPage` 整體卡片結構 | 管理後台 Operate 面板存在較多白底圓角卡片邊框並存 | 管理後台視覺節奏 | **NEEDS REVIEW**（屬既有設計風格，依規範不進行大幅重構） |

---

## 4. 修改前後差異與測試結果

- **修改檔案**：[HomeUsageStatsSection.tsx](file:///C:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/motion/HomeUsageStatsSection.tsx)、[CardFileTestimonialsSection.tsx](file:///C:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/motion/CardFileTestimonialsSection.tsx)、[AdminOverviewPanel.tsx](file:///C:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/admin/AdminOverviewPanel.tsx)、[AdminLayout.tsx](file:///C:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/admin/AdminLayout.tsx)、[motion.css](file:///C:/Users/user/Documents/CODE-TO-KNOW/frontend/src/styles/motion.css)、[AuthModal.tsx](file:///C:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/AuthModal.tsx)、[ctk-motion-and-stats.test.tsx](file:///C:/Users/user/Documents/CODE-TO-KNOW/frontend/tests/ctk-motion-and-stats.test.tsx)。
- **修改前後差異**：僅調整低對比文字色票、4 張後台概覽卡的語意 `<button>` 與關閉鈕 `aria-label`、320px 切換按鈕響應式內距與 OTP 焦點環／`spellCheck={false}`；**未更動任何主配色、字體、頁首結構、路由或 `AdminDashboardPage.tsx`**。
- **驗證狀態**：
  - `npm --prefix frontend run typecheck`：0 錯誤（**PASS**）
  - `npm --prefix frontend run test -- --run`：`49` 檔 / `471` 項測試全數通過（**PASS**）
  - `npm --prefix frontend run build`：`vite build` 於 `4.89s` 完成（**PASS**）
  - `node scripts\security\scan-secrets.mjs`：`8,130` 檔 / `0` 機密發現（**PASS**）
  - 實機 Chrome 截圖與 Console 檢查：因 `DevToolsActivePort` ENOENT 未啟動（**BLOCKED**）
