# CODE TO KNOW — 全站動態效果 Master Inventory（2026-12-15）

本文件盤點使用者指定之全部 **74 項獨立動態效果**（另保留 2 項清單重複出現之對照 ID：`MOT-09-DUP` Draw Highlight、`MOT-72-DUP` Letter Hover Bounce），記錄實際整合頁面、元件、觸發方式、無障礙／`prefers-reduced-motion` 支援及測試狀態。

> **誠實狀態定義**：
> - `PASS`：已實際整合至網站頁面並通過 Vitest / TypeScript / Build 驗證。
> - `PARTIAL`：已實際整合且通過 Vitest／Build，但因本機 Chrome Remote Debugging（`DevToolsActivePort` ENOENT）阻擋，跨斷點實機瀏覽器截圖尚待補驗。

| ID | 效果名稱 | 實際使用頁面 | 實際使用元件 | 觸發方式 | reduced-motion | 對應測試 | 狀態 |
|---|---|---|---|---|---|---|---|
| MOT-01 | Card File Testimonials | 首頁 (`#hero`) | `CardFileTestimonialsSection` | 點擊／鍵盤切換 | PASS | `ctk-motion-and-stats.test.tsx` | PARTIAL (待實機截圖) |
| MOT-02 | Collapsible Sidebar | 管理後台 (`#admin/*`) | `AdminLayout` | 點擊／鍵盤收合 | PASS | `admin-dashboard.test.tsx` | PARTIAL |
| MOT-03 | Dropdown Reveal | 導覽列全站 | `Navbar` (`ctk-dropdown-panel`) | Hover / Click / Enter | PASS | `nav-rwd-auth-motion.test.tsx` | PASS |
| MOT-04 | Gradient Flow | 首頁 (`Hero`) | `GradientFlowText` | 載入動畫 | PASS | `ctk-edtech-motion-kit.test.tsx` | PASS |
| MOT-05 | Spotlight Card | 首頁 (`BrandStory`) | `SpotlightCard` | 指標移動 / Focus | PASS | `ctk-edtech-motion-kit.test.tsx` | PASS |
| MOT-06 | Border Spotlight Grid | 首頁 | `BorderSpotlightSection` | 指標移動 | PASS | `ctk-motion-and-stats.test.tsx` | PARTIAL |
| MOT-07 | Timeline Draw | 學習指引／流程區 | `TimelineDraw` | 進場／捲動 | PASS | `ctk-edtech-motion-kit.test.tsx` | PASS |
| MOT-08 | Segmented Control | 互動切換區 | `SegmentedControl` | 點擊／方向鍵 | PASS | `ctk-edtech-motion-kit.test.tsx` | PASS |
| MOT-09 | Draw Highlight (`MOT-09-DUP` 重複對照) | 首頁 (`Hero`) | `DrawHighlight` | 進場描邊 | PASS | `ctk-edtech-motion-kit.test.tsx` | PASS |
| MOT-10 | Neon Glow Button | 首頁 (`FinalCTA`) | `NeonGlowButton` | Hover / Focus | PASS | `ctk-edtech-motion-kit.test.tsx` | PASS |
| MOT-11 | Focus Dim Siblings | 證照總覽 (`#certifications`) | `FocusDimGrid` | Hover / Focus-within | PASS | `ctk-edtech-motion-kit.test.tsx` | PASS |
| MOT-12 | Card Expand Detail | 首頁 (`BentoGridExpandSection`) | `BentoGridExpandSection` | 點擊展開 | PASS | `ctk-motion-and-stats.test.tsx` | PARTIAL |
| MOT-13 | Card Info Slide Up | 證照總覽 (`#certifications`) | `CardInfoSlideUp` | Hover / Focus | PASS | `ctk-edtech-motion-kit.test.tsx` | PASS |
| MOT-14 | Bar Chart Grow | 學習進度 (`#progress`)、管理後台 (`#admin/analytics`) | `BarChartGrow` | 資料載入 | PASS | `ctk-edtech-motion-kit.test.tsx` | PASS |
| MOT-15 | Particle Network | 首頁 (`Hero`) | `ParticleNetworkCanvas` | Canvas 2D 背景（<=32 節點） | PASS (停用動畫) | `ctk-edtech-motion-kit.test.tsx` | PASS |
| MOT-16 | Speed Dial FAB | 全站 (`Navbar`) | `SpeedDialFab` | 點擊展開快捷動作 | PASS | `ctk-edtech-motion-kit.test.tsx` | PASS |
| MOT-17 | Expanding Search | 全站 (`Navbar`) | `ExpandingSearch` | 點擊展開站內搜尋 | PASS | `ctk-edtech-motion-kit.test.tsx` | PASS |
| MOT-18 | File Drop Upload | 教師申請 (`TeacherApplyModal`) | `FileDropUpload` | 拖曳／選檔驗證 `.pdf` | PASS | `ctk-edtech-motion-kit.test.tsx` | PASS |
| MOT-19 | Direction-aware Fill Button | 首頁互動區 | `DirectionFillButton` | 滑鼠移入方向 | PASS | `ctk-edtech-motion-kit.test.tsx` | PASS |
| MOT-20 | Zoom Through Text | 首頁 (`HomePage` -> `BrandStory`) | `ZoomThroughText` | 區塊顯示 | PASS | `ctk-edtech-motion-kit.test.tsx` | PASS |
| MOT-21 | Highlighter Hover | 導覽／重點文字 (`motion.css`) | `.ctk-highlighter` | Hover / Focus | PASS | `ctk-edtech-motion-kit.test.tsx` | PASS |
| MOT-22 | Circular Progress | 學習進度 (`#progress`) | `CircularProgressRing` | 學習熟練度計算 | PASS | `ctk-edtech-motion-kit.test.tsx` | PASS |
| MOT-23 | Flowing Connectors | 首頁 (`AIScaffoldingDemo`) | `FlowingConnectors` | SVG 流動連線 | PASS | `ctk-edtech-motion-kit.test.tsx` | PASS |
| MOT-24 | Shine Sweep Button | 首頁 (`Hero`) | `ShineSweepButton` | Hover / Focus | PASS | `ctk-edtech-motion-kit.test.tsx` | PASS |
| MOT-25 | Confetti Burst | 模擬測驗 (`#mock-exam`) | `ConfettiBurst` | 模擬考 >= 60 分及格觸發 | PASS | `ctk-edtech-motion-kit.test.tsx` | PASS |
| MOT-26 | Scramble Decode | 首頁 (`Hero` 17300 徽章) | `ScrambleDecodeText` | Hover / Focus | PASS | `ctk-edtech-motion-kit.test.tsx` | PASS |
| MOT-27 | Donut Chart Segments | 首頁統計 (`HomeUsageStatsSection`) | `DonutChartSegments` | 題庫比例顯示 | PASS | `ctk-edtech-motion-kit.test.tsx` | PASS |
| MOT-28 | Signature Writing | 教師申請 (`TeacherApplyModal`) | `SignaturePad` | 畫布簽署／鍵盤確認 | PASS | `ctk-edtech-motion-kit.test.tsx` | PASS |
| MOT-29 | Connected Steps | 首頁 (`BrandStory`) | `ConnectedSteps` | 步驟連接呈現 | PASS | `ctk-edtech-motion-kit.test.tsx` | PASS |
| MOT-30 | Odometer | 首頁統計 (`HomeUsageStatsSection`) | `OdometerNumber` | 數據進入視窗 | PASS | `ctk-motion-and-stats.test.tsx` | PASS |
| MOT-31 | Toggle Switch | 術科檢核表 (`PracticalChecklistPage`) | `ToggleSwitch` | 點擊／Space | PASS | `a11y-keyboard-navigation.test.tsx` | PASS |
| MOT-32 | Bottom Sheet | 行動版輔助面板 | `BottomSheet` | 開啟／Escape 關閉 | PASS | `ctk-edtech-motion-kit.test.tsx` | PASS |
| MOT-33 | Morphing Pill Nav | 全站 (`Navbar`) | `.ctk-nav-capsule` / `.ctk-nav-slider` | 導覽切換 | PASS | `nav-rwd-auth-motion.test.tsx` | PASS |
| MOT-34 | Picker Wheel | 學習進度 (`#progress`) | `PickerWheel` | 轉動設定每日學習分鐘數 | PASS | `ctk-edtech-motion-kit.test.tsx` | PASS |
| MOT-35 | Split Doors Reveal | 首頁 (`HomePage`) | `SplitDoorsRevealSection` | 進場揭示 | PASS | `ctk-motion-and-stats.test.tsx` | PASS |
| MOT-36 | Shrinking Sticky Header | 全站 (`Navbar`) | `.ctk-header--shrunk` | 頁面捲動 | PASS | `nav-rwd-auth-motion.test.tsx` | PASS |
| MOT-37 | Animated Checkbox | 術科檢核表 (`PracticalChecklistPage`) | `AnimatedCheckbox` | 勾選／取消 | PASS | `a11y-keyboard-navigation.test.tsx` | PASS |
| MOT-38 | Tooltip Pop | 全站 (`Navbar` 通知鈴鐺／指令) | `.ctk-tooltip-pop` | Hover / Focus | PASS | `ctk-edtech-motion-kit.test.tsx` | PASS |
| MOT-39 | Horizontal Scroll | 術科學習 (`#practical`) | `HorizontalScrollStrip` | 橫向拖曳／左右鍵鈕 | PASS | `ctk-edtech-motion-kit.test.tsx` | PASS |
| MOT-40 | Folding Card | 學科練習 (`#theory`) | `FoldingCard` | 點擊展開／收合 | PASS | `ctk-edtech-motion-kit.test.tsx` | PASS |
| MOT-41 | Punch Zoom | 互動遊戲中心 (`#games`) | `PunchZoomCard` | Hover / Focus | PASS | `ctk-edtech-motion-kit.test.tsx` | PASS |
| MOT-42 | Ripple Click | 全站互動按鈕 (`InteractiveControls`) | `installGlobalRipple` | 點擊／PointerDown | PASS | `ctk-motion-and-stats.test.tsx` | PASS |
| MOT-43 | Slide to Confirm | 模擬測驗 (`#mock-exam`) | `SlideToConfirm` | 滑動／鍵盤確認交卷 | PASS | `ctk-edtech-motion-kit.test.tsx` | PASS |
| MOT-44 | OTP Input | 登入註冊 (`AuthModal`) | OTP 6 格輸入 | 鍵盤／貼上 | PASS | `ctk-membership-ui.test.tsx` | PASS |
| MOT-45 | Success Checkmark | 登入註冊 (`AuthModal`) | `SuccessCheckmark` | 驗證成功 | PASS | `ctk-membership-ui.test.tsx` | PASS |
| MOT-46 | Before / After Slider | 首頁 (`LearningExperience`) | `BeforeAfterSlider` | 拖曳／方向鍵 | PASS | `ctk-edtech-motion-kit.test.tsx` | PASS |
| MOT-47 | Scratch Reveal | 學科練習 (`#theory`) | `ScratchRevealCard` | 刮開／按鈕揭示口訣 | PASS | `ctk-edtech-motion-kit.test.tsx` | PASS |
| MOT-48 | Push Side Drawer | 全站行動導覽 (`Navbar`) | `#mobile-navigation-drawer` | 漢堡選單切換 | PASS | `nav-rwd-auth-motion.test.tsx` | PASS |
| MOT-49 | Circle Reveal Transition | 全站路由／行動抽屜 (`Navbar` / `App`) | `CurtainTransitionOverlay` | 路由切換 | PASS | `nav-rwd-auth-motion.test.tsx` | PASS |
| MOT-50 | Long-press Quick Menu | 術科教材中心 (`#practical/resources`) | `LongPressQuickMenu` | 長按／右鍵／快捷鈕 | PASS | `ctk-edtech-motion-kit.test.tsx` | PASS |
| MOT-51 | Draw Your SVG | 術科學習 (`#practical`) | `DrawYourSvgPad` | 點擊繪製版面草圖 | PASS | `ctk-edtech-motion-kit.test.tsx` | PASS |
| MOT-52 | Floating Label Input | 教師申請 (`TeacherApplyModal`) | `FloatingLabelInput` | 聚焦／輸入 | PASS | `ctk-edtech-motion-kit.test.tsx` | PASS |
| MOT-53 | Top Loading Bar | 全站路由切換 (`App` / `StepProgressBar`) | `StepProgressBar` / `TopLoadingBar` | 頁面載入 | PASS | `loading-screen.test.tsx` | PASS |
| MOT-54 | Number Slam | 模擬測驗 (`#mock-exam`) | `NumberSlam` | 進場強調及格門檻 | PASS | `ctk-edtech-motion-kit.test.tsx` | PASS |
| MOT-55 | Headline Swap | 首頁 (`Hero`) | `HeadlineSwap` | 輪替標語 | PASS | `ctk-edtech-motion-kit.test.tsx` | PASS |
| MOT-56 | Hold to Confirm | 互動控制 (`InteractiveControls`) | `HoldToConfirmButton` | 長按／鍵盤確認 | PASS | `ctk-motion-and-stats.test.tsx` | PASS |
| MOT-57 | Tag Input | 學科練習 (`#theory`) | `TagInput` | 輸入＋Enter 新增標籤 | PASS | `ctk-edtech-motion-kit.test.tsx` | PASS |
| MOT-58 | Text Corridor | 首頁 (`HomePage`) | `TextCorridor` | 水平流動＋Hover 暫停 | PASS | `ctk-edtech-motion-kit.test.tsx` | PASS |
| MOT-59 | Mega Menu | 全站 (`Navbar` 工具選單) | `.ctk-dropdown-panel` | Hover / Click | PASS | `nav-rwd-auth-motion.test.tsx` | PASS |
| MOT-60 | Cookie Banner | 全站底部 (`App`) | `CookieBanner` | 進站／Footer 重開 | PASS | `ctk-edtech-motion-kit.test.tsx` | PASS |
| MOT-61 | Zigzag Cascade | 術科學習 (`#practical`) | `ZigzagCascade` | 五大題組交錯呈現 | PASS | `ctk-edtech-motion-kit.test.tsx` | PASS |
| MOT-62 | Password Strength | 登入註冊 (`AuthModal` / `PasswordStrengthMeter`) | `.ctk-pw-meter-track` / `PasswordStrengthMeter` | 密碼輸入即時計算 | PASS | `ctk-edtech-motion-kit.test.tsx` | PASS |
| MOT-63 | Push Navigation | 全站行動導覽 (`Navbar`) | `#mobile-navigation-drawer` | 選單推進切換 | PASS | `nav-rwd-auth-motion.test.tsx` | PASS |
| MOT-64 | Command Palette | 全站 (`App` + `Navbar`) | `CommandPalette` | `Ctrl/⌘ + K` 或點鈕 | PASS | `ctk-edtech-motion-kit.test.tsx` | PASS |
| MOT-65 | Liquid Radio | 學科練習 (`#theory`) | `LiquidRadioGroup` | 點擊切換節奏 | PASS | `ctk-edtech-motion-kit.test.tsx` | PASS |
| MOT-66 | Audio Waveform | 教材中心 (`TheoryResourcesCenterPage` / `PracticalResourcesCenterPage`) | `AudioWaveformPlayer` | 實際播放／暫停／進度 | PASS | `ctk-edtech-motion-kit.test.tsx` | PASS |
| MOT-67 | Range Slider Bubble | 音訊／互動區 | `RangeSliderBubble` | 拖曳數值 | PASS | `ctk-edtech-motion-kit.test.tsx` | PASS |
| MOT-68 | Split Text Hover | 首頁 (`FinalCTA`) | `SplitTextHover` | Hover 逐字彈起 | PASS | `ctk-edtech-motion-kit.test.tsx` | PASS |
| MOT-69 | Hold to Record | 學科練習 (`#theory`) | `HoldToRecordVoiceNote` | 明確按住錄製本機語音筆記（不上傳） | PASS | `ctk-edtech-motion-kit.test.tsx` | PASS |
| MOT-70 | Image Filled Text | 首頁 (`HomeExtraVisionMotions`) | `ImageFilledBannerSection` | 區塊進場 | PASS | `ctk-motion-and-stats.test.tsx` | PASS |
| MOT-71 | Letter Hover Bounce (`MOT-72-DUP` 重複對照) | 首頁 (`Hero`) | `LetterHoverBounce` | Hover 字母彈跳 | PASS | `ctk-edtech-motion-kit.test.tsx` | PASS |
| MOT-72 | Word Pulse Grid | 學科練習 (`#theory`) | `WordPulseGrid` | 點擊考點關鍵字 | PASS | `ctk-edtech-motion-kit.test.tsx` | PASS |
| MOT-73 | Flip Layout | 首頁 (`HomeMotionShowcases`) | `LiquidGlassFlipSection` | Hover / 點擊翻轉 | PASS | `ctk-motion-and-stats.test.tsx` | PASS |
| MOT-74 | Link Preview Popover | 連結預覽卡片 | `LinkPreviewPopover` | Hover / Focus | PASS | `ctk-edtech-motion-kit.test.tsx` | PASS |
