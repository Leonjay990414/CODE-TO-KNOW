# 知趣 ZHIQ — Design System 2.0 與全站體驗分階段實施路線圖

> **總則**：所有修改皆於 `deploy/zhiq-staging` 進行並先在本機驗證，絕不影響舊版 CODE TO KNOW（`main` / `develop` / 舊版 Render / 舊版資料庫）。每個階段必須先獲得使用者確認後再動工。

---

## 階段總覽與優先順序

| 階段 | 主題 | 核心交付項目 | 預估工作量 | 前置依賴 |
|---|---|---|---|---|
| **Phase 23** | **Design System 2.0 地基與全站佈局整頓** | 導入 CSS `@layer`、補齊 Dark Mode Tokens（Slate Ink）、完成桌面可收合側欄 + `Ctrl+K` Command Palette + 手機底部 4–5 項導覽、寬表轉摘要卡 | 3–4 個工作天 | Phase 22 藍圖確認 |
| **Phase 24** | **圖表與公式升級 + 學生專注刷題體驗** | 安裝 `recharts`、`katex`（按需）；重構 `TheoryPracticePage` / `MockExamPage` 加入「專注模式」與「答錯 5 大主動式 AI 提示」 | 3–4 個工作天 | Phase 23 完成 |
| **Phase 25** | **NotebookLM／Heptabase 知識流整合** | 導入 `@xyflow/react` + `@dagrejs/dagre`（MIT 核心）建置知識圖譜；建立 `Citation`、`SourceCard`、`KnowledgeCard` 與 PDF 反白問 AI 工具列 | 4–5 個工作天 | Phase 24 + `ai-gateway` 來源定位欄位擴充 |
| **Phase 26** | **教師「圖表即工作流」與題目編輯器升級** | 整合 `@tiptap/react`（MIT 核心）+ 自訂 KaTeX 公式節點；打通教師點擊錯誤率長條圖→篩選學生→產生補強題→派發作業閉環；管理者高密度表單優化 | 4–5 個工作天 | Phase 23 & 24 |

---

## 各階段詳細驗收標準與風險控管

### Phase 23：Design System 2.0 地基與響應式骨架
- **具體任務**：
  1. 在 `frontend/src/styles/` 建立 `@layer reset, tokens, base, components, layout, utilities`。
  2. 新增 `[data-theme="dark"]`（ZHIQ Slate Ink）Token 對照與切換元件，逐項驗證 WCAG AA（≥ 4.5:1）。
  3. 實作共用 `Drawer`（手機自動轉 Bottom Sheet）、`CommandPalette`（`Ctrl+K`）與 `ResponsiveTable`（≤ 767px 自動轉摘要卡）。
  4. 清理各頁面中殘留的內聯響應式 Grid 樣式。
- **驗收標準**：
  - `360 / 390 / 768 / 1024 / 1440px` 五種寬度在首頁、AI 聊天、題庫中心、教師中心、管理後台均無橫向溢出。
  - `tsc --noEmit` 與 `npm run build` 0 錯誤，現有 63 支前端測試全數通過。
- **風險與緩解**：CSS `@layer` 改寫可能短暫影響舊頁面權重；採「單頁逐頁遷移驗證」策略避免一次破壞全站。

### Phase 24：圖表、公式與學生刷題專注模式
- **具體任務**：
  1. 引入 `recharts`（MIT）與 `katex`（MIT），替換重複手刻圖表並支援練習題／AI 回覆公式渲染；評估按需引入 `echarts/core` 繪製學習熱力圖。
  2. 為 `TheoryPracticePage`、`MockExamPage` 加入可切換的「專注模式」與錯題主動式 5 項 AI 快捷提示。
  3. 若導入 `@base-ui-components/react`（MIT），統一改造高互動 Select / Dialog / Popover 無障礙。
- **驗收標準**：
  - 公式題目與 AI 數學推導正確渲染、手機端不溢出。
  - AI 提示嚴格在點擊後才發送請求，並通過權限與 CSRF 測試。
- **風險與緩解**：`recharts` / `echarts` 增加打包體積；使用 Vite Dynamic Import（路由懶載入）控制首屏 JS 體積。

### Phase 25：AI 全站融入與知識圖譜
- **具體任務**：
  1. 擴充 `ai-gateway` `ZHIQ_KB_QA` 回傳來源 `resourceId` 與頁碼定位，實作可點擊 `Citation` `[1]` 與 `SourceCard`。
  2. 在 `PdfReaderHubPage` 加入文字選取浮動選單（解釋／摘要／轉知識卡）。
  3. 以 `@xyflow/react` + `@dagrejs/dagre` 實作互動式知識圖譜，串接 `KnowledgeCard` 與間隔複習。
- **驗收標準**：
  - 知識問答回答點擊 `[1]` 可跳轉並高亮來源片段。
  - `@xyflow/react` 與 `@dagrejs/dagre` 僅使用 MIT 核心套件，無商用授權風險。

### Phase 26：教師工作流閉環與編輯器強化
- **具體任務**：
  1. 導入 `@tiptap/core` + `@tiptap/react`（MIT）建置教師題目與教材編輯器（含程式碼區塊與免費 KaTeX 公式節點）。
  2. 在 `TeacherDashboardPage` 實作「錯題率圖表點擊→學生篩選→AI 生成補強題→派發作業」一體化流程。
- **驗收標準**：
  - 教師可在單一流程內完成錯題診斷到補強作業派發，資料正確寫入 PostgreSQL。
  - 不使用任何 Tiptap Pro / BlockNote XL / React Flow Pro 付費擴充。
