# CODE TO KNOW 2.0 — 全站動態效果 Master Inventory（2026-12-15 更新）

> **參考來源**：Hannah's Motion Library（`https://motion.kittenjam.com/`、`https://motion.kittenjam.com/en/`、`https://motion.kittenjam.com/faq/`）  
> **實作原則**：所有動效均依原作者互動機制說明，採用 GSAP 3.15.1（`useGsapContext` 清理）、CSS Transitions/Keyframes、SVG Stroke 或 Canvas 2D 原生自寫實作（不使用未授權之付費外掛）；全站支援 `prefers-reduced-motion` 與粗指標／觸控裝置降級。

> **誠實狀態定義（對齊 CODE TO KNOW 2.0 驗收規範）**：
> - `IMPLEMENTED`：已實際整合進運行頁面且通過 TypeScript / Vitest / Vite Build 驗證（對應無頭瀏覽器截圖尚未取得，標記視覺 `NOT VERIFIED`）。
> - `BLOCKED`：本機環境因 Chrome Remote Debugging（`DevToolsActivePort`）未開啟，實機跨裝置瀏覽器視覺截圖（`VISUAL PASS` / `INTERACTION PASS`）受阻。
> - `NOT APPLICABLE`：經設計檢核確認不適合 2.0 大氣視覺方向（如舊型小型跑馬燈）而移除或整合至大型排版方案，完整保留對照原因。

---

## 一、2.0 新增與空間視覺升級動效（SpatialMotionKit & 跨頁整合）

| ID | 效果名稱 | 參考來源 | 技術棧 | 實際使用頁面 | 對應元件／樣式 | 桌面／觸控／鍵盤操作 | 實作狀態（實機視覺） |
|---|---|---|---|---|---|---|---|
| `MOT-SP-01` | Split Rise（大字遮罩升起） | KittenJam *Split Rise* | GSAP `power3.out` + Mask Clip | 首頁 (`#hero`)、證照總覽 (`#certifications`)、空間主區 | `SplitRiseHeading` (`SpatialMotionKit.tsx`) | 進場自動揭露；減動直顯全文 | `IMPLEMENTED` (`VISUAL BLOCKED`) |
| `MOT-SP-02` | Blur In Headline | KittenJam *Blur In Letters*（語意斷詞優化） | GSAP + CSS `filter: blur` | 首頁 2.0 展示區、AI 教練 (`#ai-coach`) | `BlurInHeadline` | 滾動進入視窗顯影；減動直顯 | `IMPLEMENTED` (`VISUAL BLOCKED`) |
| `MOT-SP-03` | Holographic Card（柔和全息閃卡） | KittenJam *Holographic Card* | CSS Specular Gradient + Pointer | 首頁 (`BrandStory`, `LearningExperience`)、證照中心精選卡 | `HolographicCard` | 桌機游標微幅反光；手機點按抬升 | `IMPLEMENTED` (`VISUAL BLOCKED`) |
| `MOT-SP-04` | Magnetic Button（克制磁吸鈕） | KittenJam *Magnetic Button* | GSAP `quickTo` | 首頁 Hero 主行動按鈕 (`開始使用`) | `MagneticButton` | `pointer: fine` 才啟用微磁吸；觸控一般按鈕 | `IMPLEMENTED` (`VISUAL BLOCKED`) |
| `MOT-SP-05` | Wave Divider（多層波浪分隔） | KittenJam *Wave Divider* | SVG 3 層 + CSS `translateX` | 首頁各主題暖底與白底切換處 | `WaveDivider` | 純裝飾性流線分隔，減動靜止 | `IMPLEMENTED` (`VISUAL BLOCKED`) |
| `MOT-SP-06` | Floating Shapes Background | KittenJam *Floating Shapes* | CSS Keyframe (Ivory/Slate/Gold) | 首頁 Hero 背景襯底（管理後台刻意停用） | `FloatingShapesBg` | 純低對比背景氛圍，減動靜止 | `IMPLEMENTED` (`VISUAL BLOCKED`) |
| `MOT-SP-07` | Sticky Stacking Cards | KittenJam *Sticky Stacking Cards* | CSS Sticky + GSAP ScrollTrigger | 首頁 2.0 四大核心學習系統展示 | `StickyStackingShowcase` | 桌機滾動堆疊；`<=959px` 轉垂直卡片堆 | `IMPLEMENTED` (`VISUAL BLOCKED`) |
| `MOT-SP-08` | Expanding Feature Panels | KittenJam *Expanding Panels* | React State + CSS Flex Transition | 首頁 17300 五大題組互動展板 | `ExpandingFeaturePanels` | 桌機點擊／方向鍵橫向展開；手機轉手風琴 | `IMPLEMENTED` (`VISUAL BLOCKED`) |
| `MOT-SP-09` | Directional Tabs（方向滑動膠囊分頁） | KittenJam *Directional Tabs* | CSS Indicator + `ResizeObserver` | 學生中心 (`#student`)、學習進度 (`#progress`)、術科詳情、後台總覽與審核 | `DirectionalTabs` | 滑鼠點擊／鍵盤左右方向鍵切換 | `IMPLEMENTED` (`VISUAL BLOCKED`) |
| `MOT-SP-10` | Line Chart Draw（折線趨勢繪製） | KittenJam *Line Chart Draw* | SVG `stroke-dashoffset` | 學習進度成長線 (`#progress`)、後台即時事件趨勢圖 (`AdminOverviewPanel`) | `LineChartDraw` | 資料載入自動描線（僅吃真實資料） | `IMPLEMENTED` (`VISUAL BLOCKED`) |
| `MOT-SP-11` | Hover Zoom & Filterable Grid Reveal | KittenJam *Card & Group* | CSS Transform + Grid Stagger | 證照總覽、教材中心、學科/術科資源與 PDF 卡片網格 | `.ctk-hover-zoom-card` / `.ctk-filterable-grid` | 滑鼠／觸控聚焦放大卡片，篩選重排進場 | `IMPLEMENTED` (`VISUAL BLOCKED`) |

---

## 二、既有 74 項＋擴充動效盤點狀態總表（已補齊原未使用元件之實戰頁面整合）

| ID | 效果名稱 | 實際使用頁面（2.0 更新後） | 實際使用元件 | 觸發方式 | reduced-motion | 對應測試 | 實作狀態 |
|---|---|---|---|---|---|---|---|
| MOT-01 | Card File Testimonials | 首頁 (`#hero`) | `CardFileTestimonialsSection` | 點擊／鍵盤切換 | PASS | `ctk-motion-and-stats.test.tsx` | `IMPLEMENTED` |
| MOT-02 | Collapsible Sidebar | 管理後台 (`#admin/*`) | `AdminLayout` | 點擊／鍵盤收合 | PASS | `admin-dashboard.test.tsx` | `IMPLEMENTED` |
| MOT-03 | Dropdown Reveal | 導覽列全站 | `Navbar` (`ctk-dropdown-panel`) | Hover / Click / Enter | PASS | `nav-rwd-auth-motion.test.tsx` | `IMPLEMENTED` |
| MOT-04 | Gradient Flow | 首頁 (`Hero`) | `GradientFlowText` | 載入動畫 | PASS | `ctk-edtech-motion-kit.test.tsx` | `IMPLEMENTED` |
| MOT-05 | Spotlight Card | 首頁 (`BrandStory`)、學生中心、AI 教練 | `SpotlightCard` | 指標移動 / Focus | PASS | `ctk-edtech-motion-kit.test.tsx` | `IMPLEMENTED` |
| MOT-06 | Border Spotlight Grid | 首頁 | `BorderSpotlightSection` | 指標移動 | PASS | `ctk-motion-and-stats.test.tsx` | `IMPLEMENTED` |
| MOT-07 | Timeline Draw | **使用指南 (`#guide-02` 新手步驟)** | `TimelineDraw` | 進場／捲動 | PASS | `ctk-v2-pages.test.tsx` | `IMPLEMENTED` |
| MOT-08 | Segmented Control | **學習進度 (`#progress`)、學科題庫 (`#theory`)** | `SegmentedControl` | 點擊／方向鍵 | PASS | `ctk-edtech-motion-kit.test.tsx` | `IMPLEMENTED` |
| MOT-09 | Draw Highlight (`MOT-09-DUP` 合併) | 首頁 (`Hero`) | `DrawHighlight` | 進場描邊 | PASS | `ctk-edtech-motion-kit.test.tsx` | `IMPLEMENTED` |
| MOT-10 | Neon Glow Button | 首頁 (`FinalCTA`) | `NeonGlowButton` | Hover / Focus | PASS | `ctk-edtech-motion-kit.test.tsx` | `IMPLEMENTED` |
| MOT-11 | Focus Dim Siblings | 證照總覽 (`#certifications`) | `FocusDimGrid` | Hover / Focus-within | PASS | `ctk-edtech-motion-kit.test.tsx` | `IMPLEMENTED` |
| MOT-12 | Card Expand Detail | 元件庫（已被首頁 `ExpandingFeaturePanels` 取代為實戰面板） | `BentoGridExpandSection` | 點擊展開 | PASS | `ctk-motion-and-stats.test.tsx` | `IMPLEMENTED` |
| MOT-13 | Card Info Slide Up | 證照總覽 (`#certifications`) | `CardInfoSlideUp` | Hover / Focus | PASS | `ctk-edtech-motion-kit.test.tsx` | `IMPLEMENTED` |
| MOT-14 | Bar Chart Grow | 學習進度 (`#progress`)、管理後台 (`#admin/analytics`) | `BarChartGrow` | 資料載入 | PASS | `ctk-edtech-motion-kit.test.tsx` | `IMPLEMENTED` |
| MOT-15 | Particle Network | 首頁 (`Hero`)、**AI 教練 (`#ai-coach` 桌機版)** | `ParticleNetworkCanvas` | Canvas 2D（<=24 節點） | PASS | `ctk-edtech-motion-kit.test.tsx` | `IMPLEMENTED` |
| MOT-16 | Speed Dial FAB | 全站 (`Navbar`) | `SpeedDialFab` | 點擊展開快捷動作 | PASS | `ctk-edtech-motion-kit.test.tsx` | `IMPLEMENTED` |
| MOT-17 | Expanding Search | 已併入全站 `CommandPalette` (`⌘K`) 避免 Navbar 重複搜尋欄 | `CommandPalette` | `Ctrl/⌘ + K` / 點擊 | PASS | `ctk-v2-shell.test.tsx` | `NOT APPLICABLE` (併入 `MOT-64`) |
| MOT-18 | File Drop Upload | 教師申請 (`TeacherApplyModal`) | `FileDropUpload` | 拖曳／選檔驗證 `.pdf` | PASS | `ctk-edtech-motion-kit.test.tsx` | `IMPLEMENTED` |
| MOT-19 | Direction-aware Fill Button | **證照總覽 (`#certifications` 行動按鈕)** | `DirectionFillButton` | 滑鼠移入方向 | PASS | `ctk-edtech-motion-kit.test.tsx` | `IMPLEMENTED` |
| MOT-20 | Zoom Through Text | 首頁 (`HomePage` -> `BrandStory`) | `ZoomThroughText` | 區塊顯示 | PASS | `ctk-edtech-motion-kit.test.tsx` | `IMPLEMENTED` |
| MOT-21 | Highlighter Hover | 導覽／重點文字 (`motion.css`) | `.ctk-highlighter` | Hover / Focus | PASS | `ctk-edtech-motion-kit.test.tsx` | `IMPLEMENTED` |
| MOT-22 | Circular Progress | 學習進度 (`#progress`)、**後台 AI 遙測 (`AdminAiGovernancePanel`)** | `CircularProgressRing` | 數據計算 | PASS | `ctk-v2-pages.test.tsx` | `IMPLEMENTED` |
| MOT-23 | Flowing Connectors | 首頁 (`AIScaffoldingDemo`)、**AI 教練 (`#ai-coach`)** | `FlowingConnectors` | SVG 流動連線 | PASS | `ctk-edtech-motion-kit.test.tsx` | `IMPLEMENTED` |
| MOT-24 | Shine Sweep Button | 首頁 (`Hero`) | `ShineSweepButton` | Hover / Focus | PASS | `ctk-edtech-motion-kit.test.tsx` | `IMPLEMENTED` |
| MOT-25 | Confetti Burst | 模擬測驗 (`#mock-exam`) | `ConfettiBurst` | 及格觸發 | PASS | `ctk-edtech-motion-kit.test.tsx` | `IMPLEMENTED` |
| MOT-26 | Scramble Decode | 首頁 (`Hero`) | `ScrambleDecodeText` | Hover / Focus | PASS | `ctk-edtech-motion-kit.test.tsx` | `IMPLEMENTED` |
| MOT-27 | Donut Chart Segments | **學習進度 (`#progress`)、管理後台 (`#admin`)**、首頁統計 | `DonutChartSegments` | 真實比例渲染 | PASS | `ctk-edtech-motion-kit.test.tsx` | `IMPLEMENTED` |
| MOT-28 | Signature Writing | 教師申請 (`TeacherApplyModal`) | `SignaturePad` | 畫布簽署 | PASS | `ctk-edtech-motion-kit.test.tsx` | `IMPLEMENTED` |
| MOT-29 | Connected Steps | 首頁 (`BrandStory`) | `ConnectedSteps` | 步驟連接 | PASS | `ctk-edtech-motion-kit.test.tsx` | `IMPLEMENTED` |
| MOT-30 | Odometer | 首頁統計 (`HomeUsageStatsSection`) | `OdometerNumber` | 進入視窗 | PASS | `ctk-motion-and-stats.test.tsx` | `IMPLEMENTED` |
| MOT-31 | Toggle Switch | 術科檢核表 (`PracticalChecklistPage`) | `ToggleSwitch` | 點擊／Space | PASS | `a11y-keyboard-navigation.test.tsx` | `IMPLEMENTED` |
| MOT-32 | Bottom Sheet | **模擬測驗手機題號盤 (`#mock-exam`)、管理後台手機跳轉 (`AdminLayout`)** | `BottomSheet` | 開啟／Escape 關閉 | PASS | `ctk-v2-pages.test.tsx` | `IMPLEMENTED` |
| MOT-33 | Morphing Pill Nav | 全站 (`Navbar`) | `.ctk-nav-capsule` / `.ctk-nav-slider` | 導覽切換 | PASS | `nav-rwd-auth-motion.test.tsx` | `IMPLEMENTED` |
| MOT-34 | Picker Wheel | 學習進度 (`#progress`) | `PickerWheel` | 設定每日目標 | PASS | `ctk-edtech-motion-kit.test.tsx` | `IMPLEMENTED` |
| MOT-35 | Split Doors Reveal | 轉場元件庫 | `SplitDoorsRevealSection` | 進場揭示 | PASS | `ctk-motion-and-stats.test.tsx` | `IMPLEMENTED` |
| MOT-36 | Shrinking Sticky Header | 全站 (`Navbar`) | `.ctk-header--shrunk` | 頁面捲動 | PASS | `nav-rwd-auth-motion.test.tsx` | `IMPLEMENTED` |
| MOT-37 | Animated Checkbox | 術科檢核表 (`PracticalChecklistPage`) | `AnimatedCheckbox` | 勾選／取消 | PASS | `a11y-keyboard-navigation.test.tsx` | `IMPLEMENTED` |
| MOT-38 | Tooltip Pop | 全站 (`Navbar` 指令／鈴鐺) | `.ctk-tooltip-pop` | Hover / Focus | PASS | `ctk-edtech-motion-kit.test.tsx` | `IMPLEMENTED` |
| MOT-39 | Horizontal Scroll | 術科學習 (`#practical`) | `HorizontalScrollStrip` | 橫向滾動＋按鈕 | PASS | `ctk-edtech-motion-kit.test.tsx` | `IMPLEMENTED` |
| MOT-40 | Folding Card | 學科練習 (`#theory`) | `FoldingCard` | 點擊展開／收合 | PASS | `ctk-edtech-motion-kit.test.tsx` | `IMPLEMENTED` |
| MOT-41 | Punch Zoom | 互動遊戲中心 (`#games`) | `PunchZoomCard` | Hover / Focus | PASS | `ctk-edtech-motion-kit.test.tsx` | `IMPLEMENTED` |
| MOT-42 | Ripple Click | 全站互動按鈕 (`App`) | `installGlobalRipple` | 點擊／PointerDown | PASS | `ctk-motion-and-stats.test.tsx` | `IMPLEMENTED` |
| MOT-43 | Slide to Confirm | 模擬測驗 (`#mock-exam`) | `SlideToConfirm` | 滑動確認交卷 | PASS | `ctk-edtech-motion-kit.test.tsx` | `IMPLEMENTED` |
| MOT-44 | OTP Input | 登入註冊 (`AuthModal`) | OTP 6 格輸入 | 鍵盤／貼上 | PASS | `ctk-membership-ui.test.tsx` | `IMPLEMENTED` |
| MOT-45 | Success Checkmark | 登入註冊 (`AuthModal`)、AI 複製確認 | `SuccessCheckmark` | 操作成功 | PASS | `ctk-membership-ui.test.tsx` | `IMPLEMENTED` |
| MOT-46 | Before / After Slider | 首頁 (`LearningExperience`) | `BeforeAfterSlider` | 拖曳／方向鍵 | PASS | `ctk-edtech-motion-kit.test.tsx` | `IMPLEMENTED` |
| MOT-47 | Scratch Reveal | 學科練習 (`#theory`) | `ScratchRevealCard` | 刮開／按鈕揭示 | PASS | `ctk-edtech-motion-kit.test.tsx` | `IMPLEMENTED` |
| MOT-48 | Push Side Drawer | 全站行動導覽 (`Navbar`) | `#mobile-navigation-drawer` | 漢堡選單切換 | PASS | `nav-rwd-auth-motion.test.tsx` | `IMPLEMENTED` |
| MOT-49 | Circle Reveal Transition | 全站路由切換 (`App`) | `CurtainTransitionOverlay` | 路由切換 | PASS | `nav-rwd-auth-motion.test.tsx` | `IMPLEMENTED` |
| MOT-50 | Long-press Quick Menu | 術科教材中心 (`#practical/resources`) | `LongPressQuickMenu` | 長按／快捷鈕 | PASS | `ctk-edtech-motion-kit.test.tsx` | `IMPLEMENTED` |
| MOT-51 | Draw Your SVG | 術科學習 (`#practical`) | `DrawYourSvgPad` | 點擊繪製草圖 | PASS | `ctk-edtech-motion-kit.test.tsx` | `IMPLEMENTED` |
| MOT-52 | Floating Label Input | 教師申請 (`TeacherApplyModal`) | `FloatingLabelInput` | 聚焦／輸入 | PASS | `ctk-edtech-motion-kit.test.tsx` | `IMPLEMENTED` |
| MOT-53 | Top Loading Bar | 全站路由切換 (`App`) | `TopLoadingBar` | 頁面載入 | PASS | `loading-screen.test.tsx` | `IMPLEMENTED` |
| MOT-54 | Number Slam | 模擬測驗 (`#mock-exam`) | `NumberSlam` | 及格門檻強調 | PASS | `ctk-edtech-motion-kit.test.tsx` | `IMPLEMENTED` |
| MOT-55 | Headline Swap | 首頁 (`Hero`) | `HeadlineSwap` | 輪替標語 | PASS | `ctk-edtech-motion-kit.test.tsx` | `IMPLEMENTED` |
| MOT-56 | Hold to Confirm | **模擬測驗清空重來 (`#mock-exam`)、後台快照／AI 切換 (`Admin`)** | `HoldToConfirmButton` | 長按／鍵盤確認 | PASS | `ctk-v2-pages.test.tsx` | `IMPLEMENTED` |
| MOT-57 | Tag Input | 學科練習 (`#theory`) | `TagInput` | 輸入＋Enter | PASS | `ctk-edtech-motion-kit.test.tsx` | `IMPLEMENTED` |
| MOT-58 | Text Corridor (舊小型跑馬燈) | **已從 `HomePage` 與 `ExtendedMotionKit` 移除**（對照改採 `StickyStackingShowcase` + `SplitRiseHeading` 大字空間視覺） | — | — | — | `ctk-v2-shell.test.tsx` | `NOT APPLICABLE` (已移除) |
| MOT-59 | Mega Menu | 全站 (`Navbar`) | `.ctk-dropdown-panel` | Hover / Click | PASS | `nav-rwd-auth-motion.test.tsx` | `IMPLEMENTED` |
| MOT-60 | Cookie Banner | 全站底部 (`App`) | `CookieBanner` | 進站／設定 | PASS | `ctk-edtech-motion-kit.test.tsx` | `IMPLEMENTED` |
| MOT-61 | Zigzag Cascade | 術科學習 (`#practical`) | `ZigzagCascade` | 五大題組交錯 | PASS | `ctk-edtech-motion-kit.test.tsx` | `IMPLEMENTED` |
| MOT-62 | Password Strength | **登入註冊 (`AuthModal` 已整併去重)** | `PasswordStrengthMeter` | 密碼強度計算 | PASS | `auth-modal.test.tsx` | `IMPLEMENTED` |
| MOT-63 | Push Navigation | 全站行動導覽 (`Navbar`) | `#mobile-navigation-drawer` | 選單推進切換 | PASS | `nav-rwd-auth-motion.test.tsx` | `IMPLEMENTED` |
| MOT-64 | Command Palette | 全站 (`App` + `Navbar`) | `CommandPalette` | `Ctrl/⌘ + K` | PASS | `ctk-v2-shell.test.tsx` | `IMPLEMENTED` |
| MOT-65 | Liquid Radio | 學科練習 (`#theory`) | `LiquidRadioGroup` | 點擊選項 | PASS | `ctk-edtech-motion-kit.test.tsx` | `IMPLEMENTED` |
| MOT-66 | Audio Waveform | 教材中心、PDF 閱讀器 | `AudioWaveformPlayer` | 音檔播放 | PASS | `ctk-edtech-motion-kit.test.tsx` | `IMPLEMENTED` |
| MOT-67 | Range Slider Bubble | **學科練習 (`#theory` 題數與字體滑桿)** | `RangeSliderBubble` | 拖曳數值 | PASS | `ctk-edtech-motion-kit.test.tsx` | `IMPLEMENTED` |
| MOT-68 | Split Text Hover | 首頁 (`FinalCTA`) | `SplitTextHover` | Hover 逐字彈起 | PASS | `ctk-edtech-motion-kit.test.tsx` | `IMPLEMENTED` |
| MOT-69 | Hold to Record | 學科練習 (`#theory`) | `HoldToRecordVoiceNote` | 本機語音筆記 | PASS | `ctk-edtech-motion-kit.test.tsx` | `IMPLEMENTED` |
| MOT-70 | Image Filled Text (舊版遺留) | **已移除 (`HomeExtraVisionMotions`)，改採 `OutlineTextReveal` + `SplitRiseHeading`** | — | — | — | — | `NOT APPLICABLE` (已移除) |
| MOT-71 | Letter Hover Bounce (`MOT-72-DUP` 合併) | 首頁 (`Hero`) | `LetterHoverBounce` | Hover 字母彈跳 | PASS | `ctk-edtech-motion-kit.test.tsx` | `IMPLEMENTED` |
| MOT-72 | Word Pulse Grid | 學科練習 (`#theory`) | `WordPulseGrid` | 點擊考點關鍵字 | PASS | `ctk-edtech-motion-kit.test.tsx` | `IMPLEMENTED` |
| MOT-73 | Flip Layout | 展示元件庫 (`HomeMotionShowcases`) | `LiquidGlassFlipSection` | Hover / 點擊翻轉 | PASS | `ctk-motion-and-stats.test.tsx` | `IMPLEMENTED` |
| MOT-74 | Link Preview Popover | **AI 教練 (`#ai-coach`)、AI 助教抽屜 (`AiAssistantDrawer`) 引用出處預覽** | `LinkPreviewPopover` | Hover / Focus | PASS | `ctk-v2-pages.test.tsx` | `IMPLEMENTED` |
| MOT-REV-01 | BrandMarqueeSection / ScrollMarqueeText | **已依 2.0 指示全面移除舊小型跑馬燈**（改採 `WaveDivider` + `SplitRiseHeading`） | — | — | — | — | `NOT APPLICABLE` (已移除) |
| MOT-EXP-01 | Editorial Text Reveal & StatCard & TiltCard | 使用指南 (`UserGuidePage`)、學生/後台 `StatCard`、PDF Hub `TiltSpotlightCard` | GSAP Timeline + Tilt | 進場 / 指標移動 | PASS | `ctk-v2-pages.test.tsx` | `IMPLEMENTED` |

> **實機瀏覽器截圖狀態**：因 `C:\Users\user\AppData\Local\Google\Chrome\User Data\DevToolsActivePort` 不存在，目前全表實機視覺與跨裝置（桌機／筆電／平板直橫／摺疊機內外／手機直橫）截圖皆誠實標示為 **`BLOCKED / NOT VERIFIED`**，待開啟 Chrome Remote Debugging 後補測。
