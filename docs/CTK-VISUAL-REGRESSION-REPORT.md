# CODE TO KNOW 2.0｜視覺與回歸測試報告

日期：2026-12-15  
工作分支：`develop`  

## 1. 通知鈴鐺定位修正驗證

- **狀態**：**PASS**（程式碼、CSS 規則與元件單元測試皆已驗證）
- **根因**：[Navbar.tsx](file:///C:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/Navbar.tsx) 之通知鈴鐺 Tooltip 原使用 `.ctk-tooltip-pop`（`bottom: calc(100% + 8px)`），導致位於頁面頂端的 sticky `Navbar` 提示超出視窗上緣。
- **修正**：於 [motion.css](file:///C:/Users/user/Documents/CODE-TO-KNOW/frontend/src/styles/motion.css) 實作 `.ctk-tooltip-pop--bottom` 與 `.ctk-tooltip-pop--align-end`，改為從按鈕下方展開並靠右對齊，且於行動抽屜補齊通知中心按鈕。

## 2. 自動化檢查結果（於最後一次程式修改後重跑）

- **Frontend TypeScript (`npx tsc --noEmit`)**：`exit 0`（**PASS**）
- **Frontend Vitest (`npm test`)**：**50 個測試檔 / 476 項測試全數通過**（0 失敗、0 略過，含新增 [ctk-edtech-motion-kit.test.tsx](file:///C:/Users/user/Documents/CODE-TO-KNOW/frontend/tests/ctk-edtech-motion-kit.test.tsx) 與既有 [animation-and-interactions.test.tsx](file:///C:/Users/user/Documents/CODE-TO-KNOW/frontend/tests/animation-and-interactions.test.tsx)）（**PASS**）
- **Frontend Production Build (`npm run build`)**：`tsc && vite build` 於 `4.85s` 完成（**PASS**）
- **Secret Scan (`node scripts/security/scan-secrets.mjs`)**：掃描 `8,141` 個追蹤檔案，`0` 項發現（**PASS**）

## 3. 瀏覽器實機 RWD 檢查狀態

- **390px / 768px / 1024px / 1440px 實機瀏覽器截圖與 Console 檢查**：**BLOCKED**
  - 原因：本機 Chrome Remote Debugging 尚未開啟（`C:\Users\user\AppData\Local\Google\Chrome\User Data\DevToolsActivePort` ENOENT），依規範不偽造截圖，須由使用者於 Chrome 啟用 `chrome://inspect/#remote-debugging` 後復測。
