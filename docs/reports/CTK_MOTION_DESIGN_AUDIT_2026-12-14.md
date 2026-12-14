# CODE TO KNOW｜全站動態效果智慧評估與配置清單

- **專案**：CODE TO KNOW（碼上學 AI 智慧學習與教育科技平台）
- **分支**：`develop`（Staging 基準；`main` 與 Production 零異動）
- **評估日期**：2026-12-14
- **設計原則**：高質感、專業、克制；沿用暖象牙白（`#F5F2EA`）、奶油白（`#FAF8F2`）、藍灰深色（`#526B7B`）、鼠尾草綠（`#5A7D6C`）、香檳金（`#BDA77E`）與深石墨（`#26343D`）；同畫面不同時堆疊重複動畫；全面支援 `prefers-reduced-motion` 與手機觸控。

---

## 一、全站動畫配置評估總表

### A. 導覽與版面互動

| 動態效果 | 適用頁面／區塊 | 使用目的 | 實作方式 | 優先程度 | 是否採用 | 補充說明／不採用原因 |
|---|---|---|---|---|---|---|
| **Shrinking Sticky Header** | 全站導覽列 `Navbar` | 捲動後平滑縮高為 `62px` 與強化毛玻璃對比，騰出學習視窗高度 | CSS `height`/`backdrop-filter` transition + `scrollY > 20` | 高 | **調整強化** | 已具 `.glass-nav.scrolled`，本輪加入平滑高度與 Logo 微縮過渡 |
| **Sliding Nav Capsule Highlight** | 桌機版主導覽列 `Navbar` | 引導目前所在模組位置與游標移動焦點 | React + CSS `transform: translateX()` / `width` | 高 | **採用（已運作）** | 已於 `Navbar` 穩定運作 |
| **Dropdown Reveal** | `Navbar`「實戰與進度」下拉選單 | 明確呈現子工具清單展開層級，取代瞬間突兀顯示 | CSS `transform-origin: top center`、`scaleY`、`--i` 錯開進場 | 高 | **採用新增** | 搭配箭頭 `180°` 旋轉與 ESC/外部點擊安全收合 |
| **Command Palette（`⌘K` / `Ctrl+K`）** | 全站快速跳轉面板 | 取代傳統展開搜尋列佔用導覽寬度，讓學生/教師一鍵直達題庫/五大題組/功能 | React Portal + CSS `scale(.95)->1` + 鍵盤方向鍵 | 高 | **採用新增** | 依登入角色過濾後台項目，不外洩無權限入口 |
| **Collapsible Sidebar** | 管理後台 `AdminLayout` | 收合後台側欄為純圖示模式，放大報表與管理作業區 | CSS `width 0.45s cubic-bezier(.6,0,.2,1)` + tooltip | 高 | **採用（已運作+優化）** | 補上收合後按鈕的優雅 Hover 提示 |
| **Segmented Control** | 首頁統計「日／週／月」切換、測驗篩選 | 明確標示目前統計時間粒度與滑動焦點 | React + CSS `translateX` + `cubic-bezier(.5,1.5,.5,1)` | 高 | **採用（已運作）** | `HomeUsageStatsSection` 已完成 320px 響應式微調 |
| **Top Loading Bar** | 全站路由切換 `App.tsx` | 降低換頁等待焦慮、給予清楚進度回饋 | CSS keyframes `30% -> 70% -> 100%` 非阻塞頂部細條 | 高 | **採用（已運作）** | 已整合至 `TopLoadingBar.tsx` |
| **Tooltip Pop** | 導覽通知鈴鐺、後台收合側欄圖示 | 在不增加文字雜訊下於 Hover／Focus 說明純圖示用途 | CSS `transform-origin` + `pointer-events: none` + `cubic-bezier(.3,1.5,.5,1)` | 中 | **採用新增** | 用於純圖示控制項與快捷鍵提示 |
| **Morphing Pill Nav** | — | — | — | 低 | **不採用** | 現有漢堡三線變形與抽屜錯開已完整覆蓋行動端體驗，避免重複動畫系統 |
| **Push Side Drawer / Push Navigation / Bottom Sheet** | — | — | — | 低 | **不採用** | 避免全頁 `scale(.86)` 造成手機高密度學習頁面文字模糊與水平裁切風險 |
| **Expanding Search / Mega Menu / Link Preview Popover** | — | — | — | 低 | **不採用** | 由精簡 `⌘K` Command Palette 與單層 Dropdown Reveal 統一承接，保持導覽列不擁擠 |
| **Speed Dial FAB** | — | — | — | 低 | **不採用** | 右下角已有 Global Toast 堆疊與多頁底部操作鈕，懸浮 FAB 會遮擋手機觸控區域 |

### B. 卡片與資訊展示

| 動態效果 | 適用頁面／區塊 | 使用目的 | 實作方式 | 優先程度 | 是否採用 | 補充說明／不採用原因 |
|---|---|---|---|---|---|---|
| **Card File Testimonials（平台資訊索引檔案抽屜）** | 首頁核心特色展示區 `CardFileTestimonialsSection` | 以實體木質抽屜＋錯開頂端索引標籤呈現 5 大學習模組實測規格（零虛構見證） | React + GSAP `translateY` (`power3.out ~0.78s`) + 上下阻尼拖曳 + 閒置自動輪播（Hover/手動暫停） | 高 | **重構升級** | 移除原本平面標籤清單，實作真實木框抽屜層次、頂端左中右錯開索引標籤、Hover 探頭、上下拖曳切換與暫停鈕 |
| **Border Spotlight Grid / Spotlight Card** | 首頁學習能力網格 `BorderSpotlightSection` | 單一柔和邊框光暈隨滑鼠自然跨卡移動 | CSS `--x, --y` `radial-gradient` 遮罩 | 高 | **採用（已運作）** | 合併同質 Spotlight，僅保留一組高效能實作 |
| **Bento Learning Showcase** | 首頁學習功能 Bento 導覽卡片 | 視覺化呈現學習模組與互動亮點 | CSS 卡片微交互 + `:hover` 高亮 | 中 | **精簡整併** | 從首頁移除重複度高的 `BrandMarqueeSection`、`FocusCarouselSection`、`BentoGridExpandSection` 與 `SplitDoorsRevealSection`，解決單頁堆疊 18 個動畫區塊的視覺疲勞 |
| **Timeline Draw / Connected Steps** | 首頁學習步驟 / 註冊與申辦進度 `StepProgressBar` | 以 01→02→03 步驟連線引導新學員理解正確學習順序 | React + CSS/SVG 連線延展 | 中 | **採用（已整合）** | `TeacherApplyModal` 與 `AuthModal` 已具備多步驟進度條，並保留 Hero 四步精簡節奏 |
| **Zigzag Cascade / Card Expand / Info Slide Up / Folding Card / Before-After / Flip Layout / Horizontal Scroll** | — | — | — | 低 | **不採用（避免頁面過度複雜）** | 避免 3D 翻卡／Pin ScrollTrigger／全螢幕對開門打斷學員閱讀與捲動慣性 |

### C. 文字與標題效果

| 動態效果 | 適用頁面／區塊 | 使用目的 | 實作方式 | 優先程度 | 是否採用 | 補充說明／不採用原因 |
|---|---|---|---|---|---|---|
| **Hero Text Mask Reveal + Accent Underline** | 首頁 `Hero` 主標題 | 初次進場時沉穩浮現「讓每一次學習，都更接近真正的理解。」 | CSS mask keyframes + 底線延展 | 高 | **採用（已運作）** | 保持穩定不閃爍 |
| **Highlighter Hover** | `BrandStory` / `UserGuidePage` 重點關鍵詞 | 滑鼠滑過重點觀念詞時如手繪螢光筆柔和劃記，不影響正常閱讀對比 | CSS `.ctk-highlighter-mark` 斜角背景 `background-size` 過渡 | 中 | **採用新增** | 以低飽和燕麥金／鼠尾草綠呈現，反差合規 WCAG AA |
| **Gradient Flow / Image Filled Text / Scramble Decode / Punch Zoom / Number Slam / Signature Writing / Text Corridor / Split Text / Word Pulse / Letter Hover Bounce** | — | — | — | 低 | **不採用** | 駭客亂碼、無限 3D 文字走廊、字體砸落與逐字跳動與沉穩耐讀的教育科技平台風格衝突，且干擾長文學習專注度 |

### D. 數據與學習進度

| 動態效果 | 適用頁面／區塊 | 使用目的 | 實作方式 | 優先程度 | 是否採用 | 補充說明／不採用原因 |
|---|---|---|---|---|---|---|
| **實時平台統計 + Odometer 計數器** | 首頁 `HomeUsageStatsSection` + 後端 `/api/public/stats` | 由 PostgreSQL 查核計算「在線會員、累計註冊、不重複訪客、網站訪問次數、實際學習人數、學習活動次數」6 項實測指標 | React `requestAnimationFrame` + `tabular-nums` | 高 | **升級實作** | 後端新增去重 `uniqueVisitorsCount` 與 `uniqueLearningUsersCount` 及 `onlineMembersCount`，嚴禁與瀏覽次數混淆且零個資外洩 |
| **Bar Chart Grow** | 首頁近 7 日 / 6 週 / 6 月統計趨勢長條圖 | 呈現真實平台每日/每週成長趨勢 | CSS `scaleY` 成長 + Hover 數值提示 | 高 | **採用（已運作）** | 支援鍵盤聚焦與無障礙標籤 |
| **Circular Progress + Donut Chart Segments** | 首頁五大學習資源占比圖、學生進度頁 | 同時顯示佔比最高類別百分比（圓環）與五大類別分段比例（甜甜圈圖） | SVG `stroke-dasharray` / `stroke-dashoffset` 平滑過渡 | 高 | **升級整合** | 將原單環升級為分色多段 Donut 弧線＋動態中心摘要 |

### E. 按鈕與操作回饋

| 動態效果 | 適用頁面／區塊 | 使用目的 | 實作方式 | 優先程度 | 是否採用 | 補充說明／不採用原因 |
|---|---|---|---|---|---|---|
| **Shine Sweep Button** | 首頁主 CTA「開始使用」、末段主 CTA（克制使用） | 突顯核心行動按鈕而不讓全站按鈕發光 | CSS `.ctk-btn-shine::after` `skewX(-20deg)` 光帶 | 中 | **採用新增** | 僅套用主要入口 CTA，非全站濫用 |
| **Ripple Click** | 全站主色／金色實心按鈕（`.btn-primary`, `.btn-gold`, `.ctk-ripple-btn`） | 提供即時、明確的點擊位置波紋手感 | 全域輕量 `pointerdown` 事件委派 + `.ctk-ripple-wave` `animationend` 清理 | 高 | **採用新增** | 零 React 重繪成本，無記憶體洩漏，遇 `prefers-reduced-motion` 自動關閉 |
| **Animated Checkbox** | 術科五大題組檢核頁 `PracticalChecklistPage` | 勾選自檢項目時提供筆畫打勾與完成的確定感 | React 共用 `AnimatedCheckbox` + SVG `stroke-dashoffset` | 高 | **採用新增** | 保留原 `<label>` 聯動與 `:focus-visible` 外框 |
| **Toggle Switch** | 術科檢核篩選開關、`ProfileSettingsModal` | 切換布林設定狀態時呈現清楚的彈性軌道轉換 | React 共用 `ToggleSwitch`（`role="switch"` + `aria-checked`） | 高 | **採用新增** | 支援鍵盤空白/Enter 切換 |
| **Hold to Confirm** | 不可逆清理/重設等高風險按鈕共用元件 | 防止手機/桌面誤觸刪除或重設學習紀錄 | React 共用 `HoldToConfirmButton`（`1.2s` 線性填充，中途放開取消） | 中 | **採用新增** | 提供鍵盤與明確文字倒數輔助 |
| **Success Checkmark** | 會員註冊完成 Step 4 `AuthModal` / 交卷完成狀態 | 成功完成時給出安心、乾淨的圓環＋勾勾繪製動畫 | 共用 `SuccessCheckmark` SVG `stroke-dashoffset` | 高 | **採用新增** | 取代靜態 icon，節制一次播放不循環 |
| **Neon Glow / Liquid Radio / Slide to Confirm / Loop Confetti** | — | — | — | 低 | **不採用** | 高彩霓虹發光與每 2 秒噴發彩紙會破壞閱讀寧靜感並干擾答題專心度 |

### F. 表單與會員功能

| 動態效果 | 適用頁面／區塊 | 使用目的 | 實作方式 | 優先程度 | 是否採用 | 補充說明／不採用原因 |
|---|---|---|---|---|---|---|
| **6-Box OTP Input + Multi-Step Progress + Password Strength** | `AuthModal`、忘記密碼、教師申請 | 分步驗證資料、清楚指示填寫進度、保護註冊與重設密碼流程 | React + CSS `:focus-visible` + `scaleX` | 高 | **採用（已運作）** | 已於前輪完成 6 格貼上、退格與強度條 |
| **File Drop Upload** | 教師教材上傳 `FileDropUpload` | 拖曳檔案清晰提示狀態、上傳進度條與完成打勾 | React + XHR 上傳進度回饋 + CSS `.ctk-dropzone` | 高 | **採用（已運作）** | 持續沿用現有後端整合 |
| **Floating Label Input / Tag Input / Range Slider Bubble / Picker Wheel / Scratch Reveal / Long-press Menu** | — | — | — | 低 | **不採用** | 本平台表單以標準清晰上置標籤最不易截斷中文提示；不需抽獎刮刮樂與時間滾輪 |

### G. 背景與視覺轉場

| 動態效果 | 適用頁面／區塊 | 使用目的 | 實作方式 | 優先程度 | 是否採用 | 補充說明／不採用原因 |
|---|---|---|---|---|---|---|
| **柔和 Hero Aurora Backdrop** | 首頁 `HeroAuroraStage` | 暖色系低飽和靜謐氛圍光暈襯托主題文字 | CSS 低透明度緩慢漂移（可被 `prefers-reduced-motion` 自動關閉） | 中 | **採用（已運作）** | 降低視覺存在感不遮蔽前景文案 |
| **Particle Network / Circle Reveal / Split Doors Reveal / Draw Your SVG** | — | — | — | 低 | **不採用** | Canvas 粒子持續耗電影響筆電/手機續航；大型捲動遮罩轉場會干擾跳轉流暢度 |

### H. 其他互動

| 動態效果 | 適用頁面／區塊 | 使用目的 | 實作方式 | 優先程度 | 是否採用 | 補充說明／不採用原因 |
|---|---|---|---|---|---|---|
| **Audio Waveform** | 學科音訊配對播放器 `AudioWaveformPlayer` | 清楚呈現目前正在播放導讀音訊之生動狀態 | React / CSS 波形動態與播放控制 | 中 | **採用（已運作）** | 與 PDF 講義／題目導讀連動 |
| **Cookie Banner / Hold to Record / Headline Swap** | — | — | — | 低 | **不採用** | 本站 Session 屬於必要登入安全 Cookie，無需彈出商業追蹤同意橫幅；目前無即時語音聊天功能 |
