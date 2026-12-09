# CTK-SKILLS-GSAP-01-REPORT｜全環境 Skills、MCP、GSAP 盤點與全站品質審查報告（Stage 3 & 4）

- **審查日期**：2026-12-09
- **工作分支**：`develop`（納入 Stage 2 實修：`NavigationContext.tsx`、`api.ts`、`NotificationCenterModal.tsx` 及 7 檔文案修正）
- **核心原則**：不虛構未安裝工具、不破壞既有 `mcp_config.json` 設定、不為套用外部 Skill 規範而推翻 CODE TO KNOW 既定品牌設計。

---

## 一、Stage 3-1：全環境 Skills 完整盤點與歷次數量差異說明

### 1.1 為何歷史紀錄出現「7 項 / 75 項 / 16 筆鎖定 / 174 筆」不同數字？

經實際核對磁碟目錄與版本鎖定檔，四組數字分別對應不同統計口徑，並無衝突：
1. **「7 項專案早期 Skills」**：2026-11 專案建置初期優先啟用與提交的 7 支核心工程與設計技能（`bug-fixing`、`feature-development`、`logo-design`、`release-check`、`vercel-composition-patterns`、`vercel-react-best-practices`、`web-design-guidelines`）。
2. **「`.agents/skills/` 75 → 76 項」**：後續批次匯入設計與系統技能，現有 **76 個子目錄**（含新增 `graphify` / `hallmark` 等；`CTK_SKILLS_AUDIT_INVENTORY.md` 統計當時為 75→76）。
3. **「16 筆版本鎖定」**：[skills-lock.json](file:///c:/Users/user/Documents/CODE-TO-KNOW/skills-lock.json) v2 明確追蹤並校驗雜湊的 GitHub 來源 Skills（`beautiful-article`、`design-taste-frontend`、`emil-design-eng`、`frontend-design`、`gpt-image-2`、`impeccable`、`kb-retriever`、`motion-showreel`、`supabase`、`supabase-postgres-best-practices`、`ui-ux-pro-max`、`vercel-composition-patterns`、`vercel-react-best-practices`、`web-design-engineer`、`web-design-guidelines`、`web-video-presentation` 共 **16 項**）；其餘 60 項屬本地整合或社群技能目錄。
4. **「174 筆目錄項目／140 個不重複名稱」**：將專案層級與使用者系統層級（`~/.agents/skills`、`~/.gemini/antigravity/builtin/skills`、`~/.gemini/config/skills`、`~/.gemini/config/plugins/dak/skills`）全部合併掃描之實際總數（其中 34 筆跨目錄重複；無法驗證磁碟與 Antigravity 載入清單外之遠端帳號目錄）。

### 1.2 核心與適用 Skills 盤點對照表

| 名稱 | 位置 | 版本 | 用途 | Agent 是否可用 | 是否適合 CTK | 實際執行與結論 |
|---|---|---:|---|---|---|---|
| `hallmark` | `.agents/skills/hallmark` | `2.0.0` | 網站排版、視覺層次、卡片一致與留白品檢 | 是 | **高** | 已讀取並核對全站象牙白／藍灰／香檳金視覺與雙欄卡片高度／溢位 (**PASS**) |
| `humanizer` | `.agents/skills/humanizer` | `4.0.0` | 移除 AI 浮誇修飾語與模板腔文案 | 是 | **高** | 已套用清理 9 檔頁面之「全方位」「探索」「AI 助教」文案 (**PASS**) |
| `emil-design-eng` | `.agents/skills/emil-design-eng` | - | 微互動物理手感、按壓與觸控裝置回饋 | 是 | **高** | 已套用調整觸控裝置位移距離並保留點擊替代懸停 (**PASS**) |
| `vercel-react-best-practices` | `.agents/skills/vercel-react-best-practices` | `1.0.0` | React hooks 清理、渲染效能與防禦性設計 | 是 | **高** | 已實修 `StickerPeelBadge` 卸載 kill、`NavigationContext` SSR 防呆與 `api.ts` null 保護 (**PASS**) |
| `vercel-composition-patterns` | `.agents/skills/vercel-composition-patterns` | `1.0.0` | 元件組合隔離與共用預覽邏輯 | 是 | **高** | 已核對 `PracticalAnswerPreviewPanel` 與 `IsolatedHtmlPreviewPane` 共用安全沙盒架構 (**PASS**) |
| `web-design-guidelines` | `.agents/skills/web-design-guidelines` | `1.0.0` | WCAG 對比、觸控目標 44×44px 與 RWD | 是 | **高** | 已修補 `.btn` 480px 換行與 `NotificationCenterModal` 關閉鈕 44×44px；另標註未動檔 `Navbar.tsx` 抽屜優化建議 (**PASS**) |
| `bug-fixing` | `.agents/skills/bug-fixing` | - | 根因重現與非破壞性修復驗證 | 是 | **高** | 已定位並修復 `resource.service.ts` 音訊標題 `null` 與 `AuthContext` 429 誤登出 (**PASS**) |
| `release-check` | `.agents/skills/release-check` | - | 上線前品質、安全性與部署門檻檢查 | 是 | **高** | 已強制守衛 Staging 門檻並嚴格阻斷未驗收前合併 `main` (**PASS**) |
| `supabase` / `supabase-postgres-best-practices` | `.agents/skills/supabase*` | `0.1.2` / `1.1.1` | PostgreSQL Migration、RLS 與索引隔離 | 是 | **高** | 已核對 PG16 71 表／14 Migrations；雲端 Staging/Prod 待使用者連線操作 (**PASS 本機 / BLOCKED 雲端**) |
| `design-taste-frontend` / `frontend-design` / `ui-ux-pro-max` / `logo-design` | 專案／使用者環境 | `4.9.1` (`impeccable`) 等 | 前端設計參考 | 是 | 中 | 僅作為輔助審美參考，優先遵從 `DESIGN.md` (**PASS**) |
| 其餘 GCP BigQuery / Spark / GCS / Cold-Email / Paid-Ads / 影音剪輯等（~120 項） | 專案／使用者目錄 | 各異 | 資料倉儲、廣告投放與獨立影音生成 | 是 | 否 | 明確標記 **`N/A`**，不為湊數而強行套用 (**N/A**) |

---

## 二、Stage 3-2：MCP 完整盤點（實查 `mcp_config.json` 與 Runtime 載入狀態）

- **設定檔來源**：`c:\Users\user\.gemini\config\mcp_config.json`（完整保留，零刪改）。
- **設定檔實際啟用條目（共 14 筆 `ENABLED`）**：`android-management-api`、`cloud-sql`、`datacloud_alloydb_remote`、`datacloud_bigquery_remote`、`datacloud_cloud-sql_remote`、`datacloud_dataproc_remote`、`datacloud_gcs_remote`、`datacloud_knowledge_catalog_remote`、`datacloud_spanner_remote`、`gitlab-orbit`、`google-developer-knowledge`、`notebooks`、`data-agent-kit`、`astrocade`。
- **目前 Antigravity Runtime 實際已載入可用 MCP（共 18 組）**：`android-management-api`、`cloud-sql`、`dak_dak-alloydb`、`dak_dak-bigquery`、`dak_dak-bigtable`、`dak_dak-bigtable-data`、`dak_dak-cloudsql`、`dak_dak-gcs`、`dak_dak-notebook`、`dak_dak-spanner`、`dak_dak-viz`、`datacloud_alloydb_remote`、`datacloud_bigquery_remote`、`datacloud_cloud-sql_remote`、`datacloud_gcs_remote`、`datacloud_knowledge_catalog_remote`、`datacloud_spanner_remote`、`google-developer-knowledge`。
- **尚未載入／需處理之 MCP**：
  - **`astrocade`**（`https://mcp.astrocade.com/mcp`）：設定檔標記為 `ENABLED`，但實測 `POST initialize` 回傳 **`HTTP 401 Unauthorized`**（`WWW-Authenticate: Bearer resource_metadata="https://mcp.astrocade.com/.well-known/oauth-protected-resource/mcp", scope="creator"`）。因缺 OAuth Bearer 授權，IDE 無法抓取 Tool Schema，屬 **`NEEDS USER ACTION`**（非設定毀損，亦無須移除其餘 MCP）。
  - `gitlab-orbit`、`datacloud_dataproc_remote`、`notebooks`、`data-agent-kit`：存在於設定與本機快取目錄 `C:\Users\user\.gemini\antigravity\mcp\`，但目前工作階段未掛載工具集（與 CODE TO KNOW 開發任務無阻礙）。

---

## 三、Stage 3-3 & Stage 4：GSAP `3.15.1` 動畫規格明細與全站視覺品檢

- **已安裝套件與真實插件**：`gsap@3.15.1`（`frontend/node_modules/gsap/` 內含 25 支 `.js` 檔，包含免費外掛 `ScrollTrigger`、`Flip`、`Draggable`、`Observer` 等，**本專案僅於 [motion.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/utils/motion.ts) 單次註冊 `gsap` core + `ScrollTrigger`**，絕不宣稱或使用未授權付費 Club 外掛）。
- **全站 GSAP 引入與清理檔案（共 7 檔）**：`utils/motion.ts`、`components/common/StatCard.tsx`、`components/motion/HomeExtraVisionMotions.tsx`、`components/motion/HomeMotionShowcases.tsx`、`components/motion/InteractiveMotions.tsx`、`components/motion/MasonryAndLightbox.tsx`、`components/motion/StickerPeelBadge.tsx`。

### 全站重點動態效果規格與手機／無障礙驗證表

| 動畫名稱 | 元件 / 檔案 | 初始狀態 | 觸發方式 | 位移 / 時間 / 緩動 / 順序 | 互動回饋與裝置差異 | 清理與 `reduced-motion` | 狀態 |
|---|---|---|---|---|---|---|---|
| **Hero Z-Pattern & Aurora** | `HomeExtraVisionMotions.tsx` | 徽章／標題／副標 `opacity: 0, y: 18px`；Aurora 光暈 CSS radial blur | 掛載進場 (`0ms`) + 背景無限緩動 | Stagger `0.14s`、`0.9s power2.out`；光暈 `10s–15s` alternate | 手機 `<768px` 關閉 orb-3/4 與降低 blur (`48px`) 節省 GPU | `gsap.context().revert()` ＋ `clearProps: 'transform,opacity'`；減動模式下直接靜態呈現 | **PASS** |
| **Staggered Card Reveal** | `HomeMotionShowcases.tsx` (`StaggeredCoreModulesSection`) | `opacity: 0, y: 20px`（手機 `12px`） | `ScrollTrigger` `top 88%`, `once: true` | 桌機 `0.7s` stagger `0.09s`；觸控 `0.5s` stagger `0.06s`（**已移除 `blur(8px)` GPU 重載**） | 卡片點擊導覽對應學習模組，無懸停阻擋 | `ctx.revert()`；減動模式下直接維持 `opacity: 1` | **PASS** |
| **Gentle Fade Up Reveal** | `InteractiveMotions.tsx` (`GentleFadeUpGroup`) | 子節點 `opacity: 0, y: 18px`（粗指標 `12px`） | `ScrollTrigger` `once: true` | 桌機 `0.9s` stagger `0.14s`；手機縮短為 `0.65s` stagger `0.08s` (`power2.out`) | 純閱讀引導，不阻擋按鍵操作 | `ctx.revert()`；減動模式停用入場位移 | **PASS** |
| **Stat Cards Count-up** | `StatCard.tsx` | 數值由 `0`（或初始數）、趨勢線 SVG `strokeDashoffset` | 掛載 / `ScrollTrigger` 進入可視區 | `0.85s power2.out` 平滑跳表至真實後端 DB 數值 | 桌機手機字級自適應，無跳動溢位 | `ctx.revert()`；減動模式直接呈現最終數值 | **PASS** |
| **Accordion FAQ** | `InteractiveMotions.tsx` (`AccordionFaq`) | `grid-template-rows: 0fr`，箭頭 `0deg` | 點擊展開／收合 (`aria-expanded`) | CSS `320ms cubic-bezier(.22,1,.36,1)`＋**展開後 `480ms` 自動呼叫 `ScrollTrigger.refresh()`** | 鍵盤 `Enter`/`Space` 與手機單指點按皆順暢 | 減動模式改瞬時開合 | **PASS** |
| **Sticker Peel** | `StickerPeelBadge.tsx` | 平貼徽章 `clip-path` | 滑鼠移入或點擊翻頁掀角 | `0.38s power2.out` 角折變形 | 手機點擊直接切換成就細節視窗 | **實修**：Unmount 時執行 `peelTlRef.current?.kill()` | **PASS** |
| **Swipe-Down Lightbox & Masonry** | `MasonryAndLightbox.tsx` | Lightbox 全屏開展／卡片瀑布 `y: 22px` | `ScrollTrigger` / Pointer vertical drag `>15%` | 縮放飛回對應卡片 `DOMRect` (`0.34s power2.out`) | 手機設 `touchAction: 'none'`、桌機支援 `Escape` 鍵關閉 | `ctx.revert()`；減動模式直接關閉 | **PASS** |
| **Audio Waveform** | `AudioWaveformPlayer.tsx` | 26 根 SVG 音軌條 `scaleY(0.25)` | 綁定真實 `<audio>` `play`/`pause` 事件 | 播放時即時波形震動、暫停即復位 | 行動與桌機均搭進度條與 `0.75x–2x` 語速按鈕 | Unmount 清除 GSAP tween；減動模式保持靜止長條 | **PASS** |
| **Nav / Modal / Hamburger / Split Doors / Curtain** | `Navbar.tsx`、`motion.css`、`InteractiveMotions.tsx` | 依據視口顯示單列膠囊滑塊或 `<1221px` 全螢幕圓形展開 | Hover / Focus / Click / Route Change（考場測驗中不觸發 Curtain） | Modal 彈入 `0.28s`、Curtain 轉場 `1500ms` fail-safe 安全解除 | Touch 無 `translateY` hover 黏滯（僅 `@media (hover: hover) and (pointer: fine)`） | 全部符合 `prefers-reduced-motion: reduce` | **PASS** |

---

## 四、Stage 4 UI 版面與文案逐區檢視總結

- **Header & Navbar**：四身分（訪客／學生／教師／管理員）單列高度穩定、角色徽章無直排擠壓（惟保留未動檔 `Navbar.tsx` 桌面版抽屜 `role="dialog"` 建議項待使用者授權處理）。
- **公開前台與品牌視覺**：Hero、比較卡、四大核心模組、頁尾均嚴守象牙白 `#F5F2EA`／藍灰／香檳金 `#BDA77E` 系統；Stage 2 已進一步清除殘餘「探索」／「AI 助教」文案並驗證 320px 無溢位。
- **Modal 與觸控元件**：`AuthModal`、`FeedbackModal`、`TeacherApplyModal`、`StudentClassJoinModal` 與 `NotificationCenterModal` 皆具備防拖曳誤關與 ≥44×44px 關閉鈕。
- **PDF Viewer / HTML Preview / Audio Player**：統一 `PdfViewerPanel`（TextLayer＋批註＋雙向題號框）、獨立沙盒 `IsolatedHtmlPreviewPane`（`sandbox` CSP 不含 `allow-same-origin`）及真實 `<audio>` 串流撥放器全數協調無衝突。
