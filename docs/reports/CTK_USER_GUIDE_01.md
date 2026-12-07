# CTK-USER-GUIDE-01｜CODE TO KNOW 網站使用指南建置與整合報告

- **專案名稱**：碼上學 CODE TO KNOW
- **作業分支**：`develop`（嚴格不動用 `main` 與 Production 環境）
- **報告日期**：2026-12-07

---

## 一、本次完成項目總覽

本次 `CTK-USER-GUIDE-01` 已在主專案 `frontend` 實際新增「使用指南｜如何開始學習」頁面並完成全站入口與路由整合，包含以下檔案變更：

1. **新增獨立頁面**：[`frontend/src/pages/public/UserGuidePage.tsx`](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/pages/public/UserGuidePage.tsx)
2. **路由整合**：[`frontend/src/context/NavigationContext.tsx`](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/context/NavigationContext.tsx) 新增 `'user-guide'` 頁面型別、`goToUserGuide()` 及 `#user-guide` / `#guide` / `#how-to-start` 雜湊解析
3. **動態載入掛載**：[`frontend/src/app/App.tsx`](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/app/App.tsx) 以 `lazyWithRetry` 掛載 `UserGuidePage`
4. **導覽列入口**：[`frontend/src/components/Navbar.tsx`](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/Navbar.tsx) 於桌面與行動版主導覽加入「使用指南（`#user-guide`）」連結與啟用指示
5. **首頁整合入口與學習路徑**：[`frontend/src/components/Hero.tsx`](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/Hero.tsx) 新增「開始使用（`#user-guide`）」與「了解平台功能（`#experience`）」主要操作按鈕，並於首屏下方配置「新手學習路徑 4 步驟＋完整使用指南入口」互動卡片條
6. **頁尾與 SEO 補齊**：[`frontend/src/components/Footer.tsx`](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/Footer.tsx) 與 [`frontend/src/hooks/useRouteSeo.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/hooks/useRouteSeo.ts) 補齊頁面標題、描述與入口連結

---

## 二、使用指南頁面結構與實作規格（10 大章節）

`UserGuidePage.tsx` 遵循碼上學現行設計規範（Warm Ivory `#F5F2EA`、Slate `#526B7B`、Champagne Gold `#BDA77E`、`Noto Sans TC` + `Inter`），桌面採左側 Sticky 目錄 + 右側內容雙欄，寬度 `960px` 以下自動切換為頂部橫向快跳膠囊與單欄閱讀（`0px` 水平溢出）。

| 章節 | 標題 | 涵蓋實作內容與互動入口 | 誠實功能揭露重點 |
| :--- | :--- | :--- | :--- |
| **01** | 平台介紹 | 平台目標對象、5 步備考學習流程、連結 `#certifications` 與 `#resources` | 明確說明各角色定位，強調 AI 輔助獨立思考原則 |
| **02** | 新手開始 | 訪客模式 vs 登入帳號持久化差異、第一天點擊順序卡片、觸發 `openAuth('register' / 'login')` | 未登入紀錄僅留存瀏覽器本地；跨裝置同步須登入 PostgreSQL |
| **03** | 教材中心 | `#resources`、`#resources/theory`、`#resources/practical/1`、連續滾輪 PDF、MP3 音訊與雲端標註說明 | 標註畫筆／筆記須登入後方可跨裝置寫回資料庫 |
| **04** | 學科題庫 | `#theory` 章節練習與 `#mock-exam` 80 題／100 分鐘模考說明 | **明確揭露**：173003 專業學科 **605 題**已完成 6 段式深度解析；共同／共用科目 **519 題**尚待補齊深度解析，須搭配原試題 PDF 對照 |
| **05** | 術科實作 | 互動切換 `104301–104305` 五大題組與 4 種模式（教學／練習／挑戰／檢查）+ Version A/B 說明，連結 `#student/practical`（受保護）、`#practical`、`#resources/practical/1/checklist` | 未登入點擊 `#student/practical` 將受 `ProtectedRoute` 保護導引登入 |
| **06** | 程式查核 | `#code-editor` 多頁／單頁模式與 `iframe sandbox="allow-scripts"` CSP 隔離說明 | **明確揭露**：35 項為 `DOMParser` 靜態結構初檢；子頁跨頁排版視覺美觀與 JS 執行成效仍須人工檢查（`manualReviewStatus`），後端自動 Playwright 截圖比對評分尚未建置 |
| **07** | AI 教練 | `#ai-coach` 4 階段蘇格拉底鷹架引導與提問範例 | **明確揭露**：目前運行於 `OFFLINE_RULES` 規則引擎模式（`provider: NONE`，未串接外部 LLM API），登入對話紀錄真實存回資料庫 `AIChatSession` |
| **08** | 遊戲中心 | `#games` 及 5 款子遊戲（Code Puzzle / CSS Designer / Bug Hunter / Quiz Rush / Web Builder）目標、操作、計分倍率、提示扣分與 1–3 星過關規則 | **明確聲明**：遊戲星等與分數為平台練習熟練度指標，**並非**勞動部技能檢定官方評分 |
| **09** | 學習進度 | `#progress` 與 `#student` 追蹤維度與持久化差異 | 受登入保護，不顯示虛構範例成績冒充個人進度 |
| **10** | 教師與管理員 | 教師申請流程、班級教學控制台（`#teacher`）與嚴格 RBAC 隔離說明 | 一般學員與教師導覽列不混入管理後台，各自受角色權限限制 |

---

## 三、未納入本次變更之工作區既有檔案

嚴格保留作業前既有工作區檔案，未覆蓋或混入提交：
- `scripts/database/backup-supabase-staging.ps1`
- `scripts/database/rollout-supabase-staging.ps1`
- `新增 文字文件.txt`
- `docs/reports/CTK_AI_01_AUDIT_2026-12-05.md`
