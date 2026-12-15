# CODE TO KNOW 2.0｜視覺升級與動態效果實作紀錄

日期：2026-12-15  
工作分支：`develop`  

## 1. 通知鈴鐺與導覽列定位修正

- **[motion.css](file:///C:/Users/user/Documents/CODE-TO-KNOW/frontend/src/styles/motion.css)**：
  - 新增 `.ctk-tooltip-pop--bottom`（`top: calc(100% + 10px)`、`bottom: auto`、`transform-origin: top center` 及上方指向三角箭頭）與 `.ctk-tooltip-pop--align-end`（靠右對齊、防止右側貼邊溢出）。
- **[Navbar.tsx](file:///C:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/Navbar.tsx)**：
  - 通知鈴鐺 Tooltip 套用 `ctk-tooltip-pop--bottom ctk-tooltip-pop--align-end`；`⌘K` 按鈕套用 `ctk-tooltip-pop--bottom`。
  - 頁面位於最頂端（`scrollY === 0`）或捲動狀態時，Tooltip 均向下展開於鈴鐺正下方且右緣齊平，不再超出視窗上緣。
  - 行動版抽屜新增 `data-testid="mobile-notification-trigger"` 通知中心開啟按鈕，支援手機／平板直接操作。

## 2. 新增共用動態套件 `EdTechMotionKit`

建立 [EdTechMotionKit.tsx](file:///C:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/motion/EdTechMotionKit.tsx) 並自 [index.ts](file:///C:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/motion/index.ts) 匯出，搭配 [motion.css](file:///C:/Users/user/Documents/CODE-TO-KNOW/frontend/src/styles/motion.css) 與 `@media (prefers-reduced-motion: reduce)` 降級支援：

| 元件 | 實作方式 | 整合頁面／區塊 |
|---|---|---|
| `GradientFlowText` | CSS 漸層流動文字 | [Hero.tsx](file:///C:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/Hero.tsx) 主標題「理解」 |
| `DrawHighlight` | 原生 SVG `stroke-dashoffset` 手繪底線／圓圈 | [Hero.tsx](file:///C:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/Hero.tsx)「1,124 道」 |
| `LetterHoverBounce` | 逐字 `pointerenter` 彈跳＋螢幕報讀安全 `aria-label` | [Hero.tsx](file:///C:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/Hero.tsx) `Learn Beyond Limits.` |
| `HeadlineSwap` | 垂直滑動亮點輪播（Hover／Focus 自動暫停） | [Hero.tsx](file:///C:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/Hero.tsx) 平台能力亮點 |
| `SpotlightCard` | 游標跟隨暖象牙／香檳金柔光邊框卡片 | [BrandStory.tsx](file:///C:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/BrandStory.tsx) CODE / KNOW 雙欄卡 |
| `ConnectedSteps` | 3 步驟水平連接線動畫 | [BrandStory.tsx](file:///C:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/BrandStory.tsx) 3 步驟學習路徑 |
| `FlowingConnectors` | SVG 流動虛線與動態資料圓點 | [AIScaffoldingDemo.tsx](file:///C:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/AIScaffoldingDemo.tsx) 四階 AI 引導流程 |
| `BeforeAfterSlider` | `clip-path: inset`＋鍵盤左右鍵支援對比滑桿 | [LearningExperience.tsx](file:///C:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/LearningExperience.tsx) 傳統 vs 碼上學比較 |
| `CookieBanner` | `localStorage`（`ctk_cookie_consent_v1`）真實偏好保存橫幅 | [App.tsx](file:///C:/Users/user/Documents/CODE-TO-KNOW/frontend/src/app/App.tsx) 全站掛載 |
| `DonutChartSegments`、`SegmentedControl`、`TimelineDraw`、`LinkPreviewPopover`、`DirectionFillButton`、`RangeSliderBubble`、`BottomSheet` | 純 SVG／CSS／Pointer Events 共用元件 | 納入 `EdTechMotionKit` 並通過元件測試，可供學習進度與教材頁沿用 |
