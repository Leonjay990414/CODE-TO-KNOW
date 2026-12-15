# CODE TO KNOW｜73 項動態效果完整對照與驗收清單

日期：2026-12-15  
說明：誠實區分 `PASS`（已實作且通過測試）、`NOT IMPLEMENTED`（尚未個別納入頁面）與「目前沒有對應功能」（依規範不捏造假付款／假錄音／假刮刮樂流程）。

| 類別 | 效果名稱 | 元件／檔案位置 | 實際功能對應 | 狀態 |
|---|---|---|---|---|
| A. 卡片與內容 | 檔案抽屜推薦卡 | `CardFileTestimonialsSection.tsx` | 首頁學習引導推薦抽屜 | PASS |
| A. 卡片與內容 | 光暈邊框卡片 | `EdTechMotionKit.tsx` (`SpotlightCard`) | `BrandStory.tsx` CODE/KNOW 卡片 | PASS |
| A. 卡片與內容 | 邊框聚光網格 | `HomeMotionShowcases.tsx` (`BorderSpotlightSection`) | 首頁功能網格 | PASS |
| A. 卡片與內容 | 聚焦淡化其他 | `HomeMotionShowcases.tsx` (`FocusCarouselSection`) | 卡片聚焦導覽 | PASS |
| A. 卡片與內容 | 卡片展開詳情 | `InteractiveMotions.tsx` (`BentoGridExpandSection`) | 模組展開檢視 | PASS |
| A. 卡片與內容 | 資訊面板滑上 | `HomeMotionShowcases.tsx` / `motion.css` | 模組預覽滑出 | PASS |
| A. 卡片與內容 | 左右交錯淡入 | `InteractiveMotions.tsx` (`GentleFadeUpGroup`) | 首頁區塊交錯進場 | PASS |
| A. 卡片與內容 | 橫向捲動 | `HomeExtraVisionMotions.tsx` (`BrandMarqueeSection`) | 橫向學習軌道 | PASS |
| A. 卡片與內容 | 版面重排 | `HomeMotionShowcases.tsx` (`BentoLearningShowcaseSection`) | 區塊版面切換 | PASS |
| A. 卡片與內容 | 連結預覽卡 | `EdTechMotionKit.tsx` (`LinkPreviewPopover`) | 官方參考連結預覽元件 | PASS |
| A. 卡片與內容 | 前後對比滑桿 | `EdTechMotionKit.tsx` (`BeforeAfterSlider`) | `LearningExperience.tsx` 學習對比 | PASS |
| A. 卡片與內容 | 對折邀請卡 | `HomeMotionShowcases.tsx` (`LiquidGlassFlipSection`) | 3D 翻轉資訊卡 | PASS |
| B. 導覽與轉場 | 側欄收合 | `AdminLayout.tsx` / `motion.css` | 管理後台側欄收合 | PASS |
| B. 導覽與轉場 | 下拉選單展開 | `Navbar.tsx` (`ctk-dropdown-panel`) | 實戰與進度下拉選單 | PASS |
| B. 導覽與轉場 | 分段控制器 | `EdTechMotionKit.tsx` (`SegmentedControl`) | 統計與檢視切換元件 | PASS |
| B. 導覽與轉場 | 浮動按鈕展開選單 | — | — | NOT IMPLEMENTED |
| B. 導覽與轉場 | 展開搜尋框 | `Navbar.tsx` (`⌘K` 快速跳轉) | 導覽列快速搜尋觸發 | PASS |
| B. 導覽與轉場 | 膠囊導覽變形 | `Navbar.tsx` (`ctk-pill-morph-btn`) | 行動版膠囊漢堡選單 | PASS |
| B. 導覽與轉場 | 側邊抽屜推移 | `Navbar.tsx` (`ctk-mobile-drawer-overlay`) | 行動版抽屜選單 | PASS |
| B. 導覽與轉場 | 大型下拉選單 | `Navbar.tsx` 桌面分類下拉 | 實戰與進度多項選單 | PASS |
| B. 導覽與轉場 | 推入換頁 | `InteractiveMotions.tsx` (`CurtainTransitionOverlay`) | 路由切換轉場 | PASS |
| B. 導覽與轉場 | 導覽列捲動縮小 | `Navbar.tsx` + `components.css` (`.glass-nav.scrolled`) | 頂部黏滯縮小毛玻璃 | PASS |
| B. 導覽與轉場 | 頂部載入進度條 | `TopLoadingBar.tsx` | 跨頁與資源載入提示 | PASS |
| B. 導覽與轉場 | 底部抽屜 | `EdTechMotionKit.tsx` (`BottomSheet`) | 行動／快速面板元件 | PASS |
| B. 導覽與轉場 | 圓形擴張轉場 | `Navbar.tsx` 行動抽屜遮罩 | 行動選單進場 | PASS |
| B. 導覽與轉場 | 對開門轉場 | `InteractiveMotions.tsx` (`SplitDoorsRevealSection`) | 願景章節對開揭露 | PASS |
| B. 導覽與轉場 | 穿越大字轉場 | — | 避免過度遮擋閱讀未強制全頁套用 | NOT IMPLEMENTED |
| B. 導覽與轉場 | 指令面板 | `InteractiveControls.tsx` (`CommandPalette`) | `Ctrl/⌘+K` 模組快速跳轉 | PASS |
| C. 文字與標題 | 漸層流動 | `EdTechMotionKit.tsx` (`GradientFlowText`) | `Hero.tsx` 主標題關鍵詞 | PASS |
| C. 文字與標題 | 手繪圈重點 | `EdTechMotionKit.tsx` (`DrawHighlight`) | `Hero.tsx`「1,124 道」 | PASS |
| C. 文字與標題 | 螢光筆劃記 | `motion.css` (`.ctk-highlighter-mark`) | `BrandStory.tsx`／推薦卡 | PASS |
| C. 文字與標題 | 亂碼解讀 | — | 保留簡潔閱讀動線未於正文中強套 | NOT IMPLEMENTED |
| C. 文字與標題 | 手寫簽名 | — | 無簽名功能需求 | 目前沒有對應功能 |
| C. 文字與標題 | 衝擊放大 / 倒數砸落 / 文字走廊 | — | 避免過度動畫干擾題庫學習未強套 | NOT IMPLEMENTED |
| C. 文字與標題 | 上下切開文字 | — | — | NOT IMPLEMENTED |
| C. 文字與標題 | 逐字跳動 | `EdTechMotionKit.tsx` (`LetterHoverBounce`) | `Hero.tsx` 標語 | PASS |
| C. 文字與標題 | 圖片填字 | `HomeExtraVisionMotions.tsx` (`ImageFilledBannerSection`) | 品牌視覺橫幅 | PASS |
| C. 文字與標題 | 脈動格子 | — | — | NOT IMPLEMENTED |
| C. 文字與標題 | 標題切換 | `EdTechMotionKit.tsx` (`HeadlineSwap`) | `Hero.tsx` 平台能力輪播 | PASS |
| D. 圖表與流程 | 時間軸延伸 | `EdTechMotionKit.tsx` (`TimelineDraw`) | 學習旅程時間軸元件 | PASS |
| D. 圖表與流程 | 長條圖成長 | `HomeUsageStatsSection.tsx` | 首頁真實統計長條圖 | PASS |
| D. 圖表與流程 | 圓環進度 | `HomeUsageStatsSection.tsx` | 首頁真實佔比圓環 | PASS |
| D. 圖表與流程 | 圓餅圖分段 | `EdTechMotionKit.tsx` (`DonutChartSegments`) | 多區段 SVG 圓餅元件 | PASS |
| D. 圖表與流程 | 流程連線流動 | `EdTechMotionKit.tsx` (`FlowingConnectors`) | `AIScaffoldingDemo.tsx` 四階流程 | PASS |
| D. 圖表與流程 | 計數器 | `HomeUsageStatsSection.tsx` (`OdometerNumber`) | 首頁真實計數動畫 | PASS |
| D. 圖表與流程 | 步驟依序連接 | `EdTechMotionKit.tsx` (`ConnectedSteps`) | `BrandStory.tsx` 三步驟路徑 | PASS |
| D. 圖表與流程 | 上傳 SVG 描繪 | — | 無使用者上傳 SVG 描繪功能 | 目前沒有對應功能 |
| E. 按鈕與表單 | 霓虹呼吸按鈕 | — | 依「不改成廉價霓虹風」原則改以霧藍／香檳金替代 | NOT IMPLEMENTED |
| E. 按鈕與表單 | 游標擴散填滿按鈕 | `EdTechMotionKit.tsx` (`DirectionFillButton`) | 次要行動按鈕元件 | PASS |
| E. 按鈕與表單 | 光澤掃過按鈕 | `motion.css` (`.ctk-btn-shine`) | `Hero.tsx`／`FinalCTA.tsx` 主按鈕 | PASS |
| E. 按鈕與表單 | 按鈕漣漪回饋 | `InteractiveControls.tsx` (`installGlobalRipple`) | 全站按鈕點擊漣漪 | PASS |
| E. 按鈕與表單 | 彩紙爆發 | — | 無慶祝抽獎觸發場景 | 目前沒有對應功能 |
| E. 按鈕與表單 | 開關切換 | `InteractiveControls.tsx` (`ToggleSwitch`) | 設定／通知開關 | PASS |
| E. 按鈕與表單 | 勾選框打勾 | `InteractiveControls.tsx` (`AnimatedCheckbox`) | 檢核／待辦勾選 | PASS |
| E. 按鈕與表單 | 水滴單選 | — | 保留清楚穩定之測驗選項避免干擾作答 | NOT IMPLEMENTED |
| E. 按鈕與表單 | 提示框彈出 | `motion.css` (`.ctk-tooltip-pop--bottom`) | `Navbar.tsx` 通知鈴鐺／`⌘K` | PASS |
| E. 按鈕與表單 | 滑動確認 / 長按快速選單 | — | — | NOT IMPLEMENTED |
| E. 按鈕與表單 | 長按確認 | `InteractiveControls.tsx` (`HoldToConfirmButton`) | 高風險確認按鈕 | PASS |
| E. 按鈕與表單 | 輸入框浮動標籤 / 標籤輸入 | — | 保留既有表單穩定性 | NOT IMPLEMENTED |
| E. 按鈕與表單 | 密碼強度條 | `AuthModal.tsx` | 註冊與重設密碼強度指示 | PASS |
| E. 按鈕與表單 | 驗證碼輸入 | `AuthModal.tsx` | 6 格分段 Email OTP 驗證 | PASS |
| E. 按鈕與表單 | 滑桿數值氣泡 | `EdTechMotionKit.tsx` (`RangeSliderBubble`) | 數值微調滑桿元件 | PASS |
| F. 檔案與媒體 | 拖放上傳 | `motion.css` (`.ctk-dropzone`) | 教材／沙盒檔案匯入區 | PASS |
| F. 檔案與媒體 | 刮刮樂揭示 | — | 無抽獎／優惠券功能（不捏造假資料） | 目前沒有對應功能 |
| F. 檔案與媒體 | 音訊波形 | `AudioWaveformPlayer.tsx` | 教材與題庫音訊同步波形 | PASS |
| F. 檔案與媒體 | 按住錄音 | — | 無麥克風錄音與語音上傳 API | 目前沒有對應功能 |
| F. 檔案與媒體 | Cookie 同意橫幅 | `EdTechMotionKit.tsx` (`CookieBanner`) | `App.tsx` 全站 `localStorage` 偏好橫幅 | PASS |
| F. 檔案與媒體 | 滾輪選擇器 | — | 無排程鬧鐘時間選擇功能 | 目前沒有對應功能 |
| F. 檔案與媒體 | 成功打勾 | `InteractiveControls.tsx` (`SuccessCheckmark`) | 完成狀態回饋 | PASS |
