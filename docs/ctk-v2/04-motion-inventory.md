# CODE TO KNOW 2.0｜動態效果全盤點與設計規劃（Motion Inventory）

> **參考基準**：`https://motion.kittenjam.com/`（經搜尋驗證共收錄 **8 大分類、約 347 項 Web 動效**：Text 106、Card & Group 45、Layout & Page 40、Background 36、Shape & SVG 35、Image & Media 24、Form & Control 19、Cursor 16；支援 CSS / GSAP / Canvas）。  
> **實機瀏覽狀態聲明**：因本機 Chrome Remote Debugging（`DevToolsActivePort`）無法連線，前往 `motion.kittenjam.com` 逐項即時操作與本機跨裝置實機效能錄製標記為 **`NOT VERIFIED / BLOCKED`**；下表針對本專案程式碼實際存在之 **80 項動效識別（Master Inventory 74 項＋2 重複對照＋4 項近期捲動/頁首擴充＋2 項延伸元件）** 逐一稽核。

---

## 1. 總體盤點摘要與實作問題警示

| 分類項目 | 數量 | 狀態摘要 |
|---|---|---|
| 已實際整合至運行頁面（且通過 Vitest 驗證） | **67** 項（含 61 項既有 Master + 6 項近期新增捲動/頁首揭露） | 實機跨裝置渲染因 Chrome 未啟用標記 `NOT VERIFIED` |
| **存在於程式碼但 `src/` 未實際掛載**（僅測試用或被取代） | **13** 項 | 2.0 必須決策「啟用、整併或移除」，避免前端 Bundle 膨脹 |
| **已發現執行期衝突缺陷** | **2** 項 | `App.tsx` 重複掛載 `installGlobalRipple` & `Ctrl+K`；`AuthModal` 與 `PasswordStrengthMeter` 重複實作 |
| `prefers-reduced-motion` 支援 | **100%**（CSS `@media` + `usePrefersReducedMotion()`） | 靜態程式碼皆有降級邏輯 |

---

## 2. 點名核心動效與近期新增動效總覽表（重點優先區）

| ID | 效果名稱 | 參考來源 | 技術棧 | 預覽／互動說明 | 適合用途與 2.0 規劃頁面 | 效能成本 | 手機適配 | Reduced Motion | 目前實作狀態 & 問題 |
|---|---|---|---|---|---|---|---|---|---|
| `MOT-01` | Card File Testimonials | KittenJam Card & Group | CSS + React State | 實體資料卡夾層疊點擊／方向鍵翻頁 | 學習成果／考照心得見證區（`#hero`） | 低 | 支援觸控點擊翻卡；窄螢幕防溢位 | 立即切換無滑出動畫 | **IMPLEMENTED** (`CardFileTestimonialsSection`)；實機跨裝置 `NOT VERIFIED` |
| `MOT-02` | Collapsible Sidebar | UI/Layout | CSS Grid/Transition | 管理側欄展開與收合 | 管理後台（`#admin/*`） | 極低 | 平板/手機自動轉頂部抽屜 | 即時無平滑寬度變化 | **IMPLEMENTED** (`AdminLayout`)；實機 `NOT VERIFIED` |
| `MOT-03` | Dropdown Reveal | KittenJam Layout | CSS Keyframe/Opacity | 導覽「學習工具」向下展開清單 | 全站頂部導覽（`Navbar`） | 極低 | 手機版收編入 Push Side Drawer | 瞬間呈現 | **IMPLEMENTED** (`Navbar`) |
| `MOT-09` | Draw Highlight (`MOT-09-DUP`) | KittenJam Shape & SVG | CSS SVG `stroke-dashoffset` | 手繪底線／螢光畫筆進場描邊 | 強調「1,124 道」等關鍵學習數字（`Hero` / 指南） | 低 | 隨文字流自適應縮放 | 靜態直接顯示完整線條 | **IMPLEMENTED** (`DrawHighlight`) |
| `MOT-10` | Neon Glow Button | KittenJam Form & Control | CSS Glow + Shadow | 金色主 CTA 微光暈懸停回饋 | 僅保留於關鍵最終轉換點（`FinalCTA`），避免全站濫用 | 低 | 觸控聚焦時短暫高亮，不鎖定 hover | 關閉脈衝與位移 | **IMPLEMENTED** (`FinalCTA.tsx` 於 `c4de588` 修正) |
| `MOT-21` | Highlighter Hover | KittenJam Text | CSS `background-size` | 滑鼠移入如螢光筆左至右劃過底色 | 教材重點語詞／互動連結 | 極低 | 手機可點按切換或僅保留靜態底襯 | 關閉動畫直接設為高亮色 | **IMPLEMENTED** (`.ctk-highlighter`) |
| `MOT-24` | Shine Sweep Button | KittenJam Form & Control | CSS Pseudo-element Transform | 單道高雅斜角光澤掃過按鈕 | 首頁 Hero 主行動按鈕 | 低 | 僅觸發於 focus/active 或首次入場 | 停用掃光位移 | **IMPLEMENTED** (`ShineSweepButton`) |
| `MOT-27` | Donut Chart Segments | KittenJam Shape & SVG | SVG Stroke Dasharray | 題庫組成比例（605 vs 519）環狀動畫繪製 | 首頁統計區（`HomeUsageStatsSection`）／2.0 進度分析 | 低 | `viewBox` 響應縮放；觸控可點擊圖例 | 直接顯示完整圓環 | **IMPLEMENTED** (`HomeUsageStatsSection` 內建) |
| `MOT-31` | Toggle Switch | KittenJam Form & Control | CSS Transform + `role="switch"` | 滑順雙態開關切換 | 術科檢核篩選、系統設定開關 | 極低 | `44×44px` 擴展熱區＋原生語意 | 瞬間位移 | **IMPLEMENTED** (`ToggleSwitch`)；需將旁標籤改 `<label>` |
| `MOT-36` | Shrinking Sticky Header | KittenJam Layout | CSS `position: sticky` + Scroll Listener | 頁面下捲後頂列微幅緊縮增高閱讀空間 | 全站導覽列（`Navbar` `.ctk-header--shrunk`） | 低（需 throttle/rAF） | 行動裝置縮幅更節制，防高度跳動 | 維持固定高度 | **IMPLEMENTED** (`Navbar`) |
| `MOT-37` | Animated Checkbox | KittenJam Form & Control | SVG Path Stroke Animation | 勾選時產生手繪感對勾路徑繪製 | 術科檢核表、同意條款 | 極低 | 支援觸控大面積點擊盒 | 直接顯示完成勾選 | **IMPLEMENTED** (`AnimatedCheckbox`) |
| `MOT-42` | Ripple Click | KittenJam Form & Control | DOM + CSS Keyframe | 點擊主按鈕產生水波紋擴散 | 全站 `.btn-primary` / `.btn-gold` | 低 | 使用 PointerDown 座標精確定位 | 關閉水波擴散 | **FIX_REQUIRED**：`App.tsx` 兩個 `useEffect` 重複呼叫造成雙層水波 |
| `MOT-44` / `MOT-45` | OTP Input & Success Checkmark | KittenJam Form & Control | CSS + SVG Path Draw | 6 格驗證碼輸入跳格＋成功回彈對勾 | 會員註冊 / 敏感變更驗證（`AuthModal`） | 極低 | 手機調出 `inputMode="numeric"` 數字鍵盤 | 直接顯示靜態勾勾 | **IMPLEMENTED** (`AuthModal` / `SuccessCheckmark`) |
| `MOT-64` | Command Palette | UI Command Pattern | React Modal + CSS Scale | `Ctrl/⌘ + K` 全站快速跳轉功能與頁面 | 全站導覽與學習工具（`App` + `Navbar`） | 低 | 手機改透過點擊搜尋鈕開啟全寬彈窗 | 無縮放過渡 | **FIX_REQUIRED**：`App.tsx` 重複綁定 `Ctrl+K` 導致開了立刻關 |
| `EXP-01` | Editorial Text Reveal | Custom GSAP Timeline (`d941cbe`) | GSAP `power3.out` + Overflow Clip | 徽章→遮罩主標題分兩行揭露→段落→3 按鈕 | 使用指南頁首（`UserGuidePage`） | 低 | `!isCoarse` 時停用背景視差 | 直接設 `opacity:1, transform:none` | **IMPLEMENTED** (`UserGuidePage.tsx`)；實機 `NOT VERIFIED` |
| `EXP-02..05` | ScrollMarqueeText / OutlineTextReveal / ScrollTextReveal / TiltSpotlightCard / ReadingProgress | Scroll Upgrades (`92ab4d0`) | GSAP ScrollTrigger + CSS Transform | 捲動帶動跑馬燈、描邊字現形、段落逐段顯現與頂部進度條 | 首頁（`HomePage`）與長文閱讀進度 | 中（須控管 ScrollTrigger 數） | 行動版與粗指標停用 3D Tilt 與過度視差 | 全部顯示最終靜態樣式 | **IMPLEMENTED** (`ScrollVisualUpgrades.tsx`)；2.0 需確認首頁節奏不過載 |

---

## 3. 完整 80 項動效清冊明細（Master Inventory 歸納）

### 3.1 文字類動效（Text — 共 16 項，取自 KittenJam Text 分類）
| ID | 效果名稱 | 技術 | 預計／目前頁面 | 手機與 Reduced Motion | 狀態與 2.0 處置建議 |
|---|---|---|---|---|---|
| `MOT-04` | Gradient Flow | CSS Gradient | 首頁 Hero `理解` 關鍵字 | 停用色流位移 | `IMPLEMENTED`（保留） |
| `MOT-09` | Draw Highlight | CSS SVG | 首頁 Hero `1,124 道` | 靜態底線 | `IMPLEMENTED`（保留；併除 `MOT-09-DUP` 重複名） |
| `MOT-20` | Zoom Through Text | CSS Transform | 首頁 `BrandStory` | 手機減小縮放比例 | `IMPLEMENTED`（檢查避免水平溢位） |
| `MOT-21` | Highlighter Hover | CSS Background | 全站 `.ctk-highlighter` | 觸控停用懸停依賴 | `IMPLEMENTED`（保留） |
| `MOT-26` | Scramble Decode | JS Interval/RAF | 首頁 Hero `17300 核心能力` | Reduced-motion 直接顯示最終文字 | `IMPLEMENTED`（保留） |
| `MOT-54` | Number Slam | CSS Keyframe | 模擬考及格門檻強調 | 靜態顯示 | `IMPLEMENTED`（保留） |
| `MOT-55` | Headline Swap | CSS + Timer | 首頁 Hero 4 項核心輪替標語 | 停用輪替顯示第一句 | `IMPLEMENTED`（保留） |
| `MOT-58` | Text Corridor | CSS Infinite Translate | 首頁水平文字廊道＋懸停暫停 | 手機降速並設 `prefers-reduced-motion` 靜止 | `IMPLEMENTED`（2.0 評估是否與 `ScrollMarqueeText` 合併減負） |
| `MOT-68` | Split Text Hover | CSS Span Bounce | 首頁 `FinalCTA` 主標題 | 已於 `c4de588` 補 `.sr-only` 與移除暗色懸停 | `IMPLEMENTED`（保留） |
| `MOT-70` | Image Filled Text | CSS `background-clip` | `HomeExtraVisionMotions` | 無動畫 | **`UNUSED_IN_SRC`**（已被 `OutlineTextReveal` 取代，2.0 建議移除） |
| `MOT-71` | Letter Hover Bounce (`MOT-72-DUP`) | CSS Letter Transition | 首頁 Hero 標語徽章 | 觸控無 hover 彈跳，維持靜態可讀 | `IMPLEMENTED`（窄螢幕改允許徽章換行） |
| `MOT-72` | Word Pulse Grid | CSS Pulse | 學科練習考點關鍵字 | 點擊直接選取不強制懸停 | `IMPLEMENTED`（保留） |
| `EXP-01` | Editorial Text Reveal | GSAP Timeline | 使用指南頁首 (`d941cbe`) | 粗指標關視差 | `IMPLEMENTED`（實機 `NOT VERIFIED`） |
| `EXP-02` | ScrollMarqueeText | GSAP ScrollTrigger | 首頁過場文字帶 (`92ab4d0`) | `overflow: clip` 防撐寬 | `IMPLEMENTED`（保留其一，避免與 `MOT-58` 重複感） |
| `EXP-03` | OutlineTextReveal | CSS + GSAP ScrollTrigger | 首頁體驗分區 (`92ab4d0`) | 直接顯示實色字 | `IMPLEMENTED`（保留） |
| `EXP-04` | ScrollTextReveal | GSAP ScrollTrigger | 首頁／導覽段 (`92ab4d0`) | 直接 `opacity: 1` | `IMPLEMENTED`（保留） |

### 3.2 卡片與內容群組（Card & Group — 共 15 項）
| ID | 效果名稱 | 技術 | 預計／目前頁面 | 2.0 處置與狀態 |
|---|---|---|---|---|
| `MOT-01` | Card File Testimonials | CSS + State | 首頁見證區 | `IMPLEMENTED`（保留並補多裝置實機檢查） |
| `MOT-05` | Spotlight Card | CSS Radial + Pointer | 首頁 `BrandStory` | `IMPLEMENTED`（保留，手機關閉游標跟隨計算） |
| `MOT-06` | Border Spotlight Grid | CSS Pointer Mask | 首頁焦點網格 | `IMPLEMENTED`（保留） |
| `MOT-11` | Focus Dim Siblings | CSS `:has()` / Focus | 證照總覽 `#certifications` | `IMPLEMENTED`（手機點選不永久遮暗其他卡） |
| `MOT-12` | Card Expand Detail | CSS Grid/Height Transition | `BentoGridExpandSection` | **`UNUSED_IN_SRC`**（僅定義於 `InteractiveMotions.tsx`，建議併入常見問題或移除） |
| `MOT-13` | Card Info Slide Up | CSS Transform | 證照總覽卡片 | `IMPLEMENTED`（手機改常駐顯示副標，不依賴 hover 才看到介紹） |
| `MOT-29` | Connected Steps | CSS Flex + SVG Line | 首頁 `BrandStory` 4 步 | `IMPLEMENTED`（手機轉直式連接） |
| `MOT-39` | Horizontal Scroll | CSS Overflow Snap + Controls | 術科頁五大題組橫向瀏覽 | `IMPLEMENTED`（必須保留左右切換按鈕，方便非觸控／鍵盤） |
| `MOT-40` | Folding Card | CSS Rotate/Expand | 學科練習考前提示卡 | `IMPLEMENTED`（保留） |
| `MOT-41` | Punch Zoom | CSS Scale Spring | 遊戲中心 `#games` | `IMPLEMENTED`（保留） |
| `MOT-47` | Scratch Reveal | Canvas / Mask Erase | 學科練習「記憶口訣刮刮卡」 | `IMPLEMENTED`（保留並必留一鍵揭示無障礙按鈕） |
| `MOT-61` | Zigzag Cascade | CSS Stagger + Grid | 術科教學題組排列 | `IMPLEMENTED`（手機/窄平板改單欄對齊） |
| `MOT-73` | Flip Layout (`LiquidGlassFlipSection`) | CSS 3D RotateY | `HomeMotionShowcases` | **`UNUSED_IN_SRC`**（首頁改用 `BentoLearningShowcaseSection`；2.0 建議移除以減輕 GPU 負載） |
| `EXP-05` | TiltSpotlightCard | Pointer Tilt + Spotlight | 模組介紹／首頁 | `IMPLEMENTED`（粗指標 `pointer: coarse` 停用 Tilt） |
| `EXP-06` | BentoLearningShowcase / Masonry Gallery | CSS Grid + Columns | 首頁 Bento 與 教材燈箱牆 | `IMPLEMENTED`（補充平板 2 欄斷點） |

### 3.3 版面與頁面切換（Layout & Page — 共 12 項）
| ID | 效果名稱 | 技術 | 預計／目前頁面 | 2.0 處置與狀態 |
|---|---|---|---|---|
| `MOT-02` | Collapsible Sidebar | CSS Width + State | 管理後台 `AdminLayout` | `IMPLEMENTED`（保留） |
| `MOT-03` | Dropdown Reveal | CSS Transition | `Navbar` 工具選單 | `IMPLEMENTED`（保留） |
| `MOT-32` | Bottom Sheet | CSS Slide Up | 行動版輔助抽取面板 | **`UNUSED_IN_SRC`**（2.0 **建議啟用於手機版模擬考題號盤與教材工具列**） |
| `MOT-33` | Morphing Pill Nav | CSS Slider Indicator | `Navbar` 主膠囊切換 | `IMPLEMENTED`（Resize 時重新量測 Active Tab 座標） |
| `MOT-35` | Split Doors Reveal | CSS Split Clip | `InteractiveMotions.tsx` | **`UNUSED_IN_SRC`**（2.0 建議移除，減少多餘首頁區塊） |
| `MOT-36` | Shrinking Sticky Header | CSS + Scroll State | `Navbar` | `IMPLEMENTED`（保留） |
| `MOT-48` | Push Side Drawer | CSS Transform | `Navbar` 手機漢堡抽屜 | `IMPLEMENTED`（補安全區內距與焦點鎖定） |
| `MOT-49` | Circle Reveal Transition | CSS Curtain Strip | 路由切換轉場（`App`） | `IMPLEMENTED`（Reduced Motion 直接切頁） |
| `MOT-53` | Top Loading Bar | CSS Progress | 路由與非同步載入 | `IMPLEMENTED`（保留） |
| `MOT-59` | Mega Menu | CSS Grid Dropdown | `Navbar` 工具大選單 | `IMPLEMENTED`（保留） |
| `MOT-60` | Cookie Banner | CSS Slide Up + Modal | 全站隱私偏好管理（`App`） | `IMPLEMENTED`（保留） |
| `MOT-63` | Push Navigation | CSS Drawer Nested | 行動抽屜子層導覽 | `IMPLEMENTED`（確保子層可按返回與 Escape） |

### 3.4 圖表、數據與背景／SVG（Shape, Chart, Background — 共 12 項）
- **`MOT-14` Bar Chart Grow** (`IMPLEMENTED`：進度頁與管理分析)
- **`MOT-15` Particle Network** (`IMPLEMENTED`：首頁 Hero `<=24` 節點 Canvas；手機/減動可降幀或停用，2.0 建議於低階裝置/省電自動停繪)
- **`MOT-22` Circular Progress** (`IMPLEMENTED`：學習進度頁熟練度圓環)
- **`MOT-23` Flowing Connectors** (`IMPLEMENTED`：首頁 `AIScaffoldingDemo` SVG 虛線流動)
- **`MOT-27` Donut Chart Segments** (`IMPLEMENTED`：首頁題庫佔比圓餅圖；`EdTechMotionKit` 另有一份獨立匯出元件 `UNUSED_IN_SRC` 需去重)
- **`MOT-30` Odometer** (`IMPLEMENTED`：首頁統計數字滾動，啟用 `tabular-nums`)
- **`MOT-07` Timeline Draw** (**`UNUSED_IN_SRC`**，2.0 可整併進 `UserGuidePage` 學習路線或移除)
- **`MOT-25` Confetti Burst** (`IMPLEMENTED`：模擬考 >=60 及格慶祝，尊重 Reduced Motion)
- **`MOT-46` Before / After Slider** (`IMPLEMENTED`：首頁體驗區；支援鍵盤左右鍵與觸控拖曳)
- **`MOT-51` Draw Your SVG Pad** (`IMPLEMENTED`：術科學習版面草圖手繪區；手機端防頁面同步捲動)
- **`MOT-66` Audio Waveform** (`IMPLEMENTED`：教材中心與 PDF 閱讀器 Canvas 波形＋WebAudio EQ 備援)
- **`EXP-07` ScrollReadingProgressBar / StickerPeelBadge / FocusCarousel / BrandMarquee** (`ScrollReadingProgressBar` 與 `StickerPeelBadge` 已使用；`FocusCarouselSection` 與 `BrandMarqueeSection` 為 **`UNUSED_IN_SRC`** 建議移除)

### 3.5 表單、按鈕與互動控制項（Form & Control — 共 25 項）
- **保留並持續優化（`IMPLEMENTED`）**：`MOT-10` Neon Glow CTA、`MOT-16` Speed Dial FAB（手機注意不遮擋右下角內容）、`MOT-17` Expanding Search（建議整併至單一 Command Palette 入口）、`MOT-18` File Drop Upload（修正 `common/` 重名冗餘）、`MOT-24` Shine Sweep Button、`MOT-28` Signature Writing（`SignaturePad` 支援觸控繪圖＋無障礙按鈕）、`MOT-31` Toggle Switch、`MOT-34` Picker Wheel（每日目標分鐘轉輪）、`MOT-37` Animated Checkbox、`MOT-38` Tooltip Pop、`MOT-43` Slide to Confirm（模擬考交卷滑桿＋鍵盤備援）、`MOT-44` OTP Input（6 格獨立輸入）、`MOT-45` Success Checkmark、`MOT-50` Long-press Quick Menu（術科教材捷徑＋明確點擊按鈕備援）、`MOT-52` Floating Label Input、`MOT-57` Tag Input、`MOT-62` Password Strength（2.0 統整使用 `PasswordStrengthMeter` 移除 `AuthModal` 重複 inline 程式碼）、`MOT-65` Liquid Radio、`MOT-69` Hold to Record（學科本機語音筆記，不上傳）。
- **需修補衝突**：`MOT-42` Ripple Click 與 `MOT-64` Command Palette（立即修復 `App.tsx` 重複 `useEffect`）。
- **未使用（2.0 決策整併或刪除）**：`MOT-08` Segmented Control、`MOT-19` Direction-aware Fill Button、`MOT-56` Hold to Confirm、`MOT-67` Range Slider Bubble、`MOT-74` Link Preview Popover。

---

## 4. 2.0 動態效能與響應式安全守則

1. **首頁節奏收斂**：首頁目前同時掛載 Canvas (`ParticleNetworkCanvas`) + Aurora 漸層 + TextCorridor + ScrollMarquee + OutlineTextReveal + Bento，2.0 建議將首頁動畫總量控制在 **「進場 Hero 1 主軸 + 每螢幕視口 <= 1 個捲動觸發效果」**，並清理未用的舊展示元件減少 Bundle Size。
2. **裝置適配防呆**：
   - `window.matchMedia('(pointer: coarse)')` 停用所有游標位置計算（`SpotlightCard`、`BorderSpotlightSection`、`TiltSpotlightCard`）與視差移動。
   - 裝置旋轉／摺疊展開時監聽 `resize` 與 `orientationchange`，呼叫 `ScrollTrigger.refresh()` 與重算 Nav Slider 寬度。
3. **無障礙底線**：所有非純視覺效果必須於 `(prefers-reduced-motion: reduce)` 下直接顯示完整內容（`opacity: 1; transform: none;`），不得讓文字卡在揭露前的隱藏態。
