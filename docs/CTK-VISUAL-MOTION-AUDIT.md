# CODE TO KNOW 2.0｜全站視覺與動態效果盤點報告

日期：2026-12-15  
工作分支：`develop`（基準 Commit：`6155866`；`main` 維持 `857ebc8` 未異動）  

## 1. 既有視覺與定位問題盤點

1. **導覽列通知鈴鐺 Tooltip 定位超出視窗上緣（最高優先級）**
   - **定位**：[Navbar.tsx](file:///C:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/Navbar.tsx#L551-L600) 與 [motion.css](file:///C:/Users/user/Documents/CODE-TO-KNOW/frontend/src/styles/motion.css#L2183-L2211)。
   - **根因**：`.ctk-tooltip-pop` 原設 `bottom: calc(100% + 8px)`，使位於視窗最頂端 sticky `Navbar` 內的「通知中心 (X)」與「快速跳轉模組 (Ctrl/⌘+K)」提示文字被推往 `y < 0` 視窗上緣外而遭裁切；右側鈴鐺若靠螢幕右緣亦可能外溢。
   - **行動版缺口**：行動抽屜未提供直接開啟通知中心的快速按鈕。
2. **首頁資訊與互動節奏**
   - 首頁 `Hero`、`BrandStory`、`LearningExperience`、`AIScaffoldingDemo` 既有區塊文字偏密，缺乏步驟連線、AI 流程流動與傳統／互動對比滑桿等視覺化引導。
   - 既有設計系統已具備明亮的暖象牙白 `#F5F2EA`、奶油白 `#FAF8F2`、深霧藍灰 `#526B7B`、香檳金 `#BDA77E` 與鼠尾草綠 `#5A7D6C` Token（[tokens.css](file:///C:/Users/user/Documents/CODE-TO-KNOW/frontend/src/styles/tokens.css)），本輪延續該 Bright Premium EdTech 色系強化視覺層次，不任意更換品牌色。

## 2. 既有動態系統與套件盤點

- **已安裝套件**：`gsap ^3.15.1`、`lucide-react ^0.460.0`、`react ^18.3.1`、`pdfjs-dist ^6.5.438`。未安裝也不使用付費外掛（`DrawSVGPlugin`、`Physics2DPlugin` 等改以原生 SVG `stroke-dasharray`／CSS／Pointer Events 合法實作）。
- **既有動態模組**：`CardFileTestimonialsSection`、`HomeUsageStatsSection`（`OdometerNumber`、Bar Chart、Circular Progress）、`AudioWaveformPlayer`、`HomeMotionShowcases`（`BorderSpotlightSection`、`StaggeredCoreModulesSection`）、`InteractiveControls`（`CommandPalette`、`AnimatedCheckbox`、`ToggleSwitch`、`HoldToConfirmButton`、`SuccessCheckmark`、`installGlobalRipple`）、`InteractiveMotions`（`SplitDoorsRevealSection`、`StepProgressBar`、`AccordionFaq`、`CurtainTransitionOverlay`）。

## 3. 保留與安全邊界

- `frontend/src/pages/public/AdminDashboardPage.tsx` 既有空白差異完整保留不覆蓋。
- 嚴格不建立假錄音、假付款、假刮刮樂或假上傳流程；無對應功能者明確標註「目前沒有對應功能」。
