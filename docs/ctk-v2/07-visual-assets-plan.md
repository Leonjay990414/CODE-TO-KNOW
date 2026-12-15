# CODE TO KNOW 2.0｜Gemini 3 視覺資產與插圖規劃書（Visual Assets Plan）

> **執行邊界**：本階段僅建立圖像需求清冊、美學規範、尺寸比例與檔案存放路徑標準，**不大量產生未經審核的圖像素材**。  
> **一致視覺方向**：Warm Ivory (`#F5F2EA`) 暖調畫布 × Misty Blue Gray (`#D9E2EA` / `#8FA9B8`) × Deep Slate (`#26343D` / `#526B7B`) × Champagne Gold (`#BDA77E`) 精緻線稿與柔光幾何插畫，嚴禁暗黑賽博龐克、霓虹紫藍、低品質拼貼或含亂碼文字之 AI 圖。

---

## 1. 現有品牌圖像資產盤點
- **品牌向量 Logo**（一致存於 `frontend/public/images/logo/` 與 `frontend/src/assets/`）：`lockup-dark.svg` (1,880 B)、`lockup-light.svg` (1,845 B)、`symbol-mono.svg` (903 B)、`symbol.svg` (1,217 B)。
- **術科教學圖檔**：`frontend/public/practical/104301..104305/`（共 120 支官方規範圖片/靜態資源）。
- **缺口現況**：除標誌與術科題目原始附圖外，全站 Hero、空狀態（Empty State）、AI 教練、使用指南與遊戲中心目前高度依賴純 Lucide Icon 與 CSS 漸層圓圈，缺乏主題專屬編修插圖（Editorial EdTech Illustration），導致長頁視覺記憶點略弱。

---

## 2. Gemini 3 圖像生成全域風格規範（Style Guardrails）

1. **畫面語言**：Modern Editorial EdTech Illustration（類似幾何建築感暖紙肌理＋微立體紙藝／向量線條混搭），高留白、柔和光影，適配淺色底 `#F5F2EA` / `#FFFFFF` 透明去背或無縫融底。
2. **禁止無意義文字（No Garbled Text in Raster Art）**：AI 圖像中**不得內嵌中英說明段落或假 UI 介面截圖**；所有數據、UI 元件與標籤一律由真實 React / SVG 層疊加上去，避免縮放模糊與翻譯困難。
3. **跨裝置與效能標準**：
   - 輸出格式優先 `.webp`（桌面 `1x/2x`＋手機輕量版 `< 80–150 KB/張`），幾何圖標優先 `.svg`。
   - 所有靜態圖片必附帶正確 `width`/`height` 防 CLS（版面偏移），且於 React 補齊語意化 `alt`（純裝飾圖設 `alt=""`＋`aria-hidden="true"`）。
4. **存放路徑規範**：統一放入 `frontend/public/assets/v2/{category}/`，不得散落專案根目錄。

---

## 3. 7 大主題視覺素材需求清單（待審核分批生成）

| 類別 | 素材 ID | 預計應用頁面／元件 | 視覺內容構想 | 建議比例／規格 | 響應式降級考量 |
|---|---|---|---|---|---|
| **1. 首頁主視覺** | `VIS-HERO-01` | 首頁 (`#hero` 視覺輔圖 / 卡片基底) | 抽象幾何化雙軌結構：左側紙頁書寫與右側網頁網格框線以香檳金流線匯合，象徵「學科思維 × 術科實作」 | `4:3` 桌機主圖 (`960×720` WebP)＋透明邊緣融底 | 手機端 `< 768px` 縮小至卡片下方簡潔插圖或隱藏，避免擠壓首屏 CTA |
| **2. 學習歷程插圖** | `VIS-LEARN-01..02` | `StudentDashboardPage` / `LearningProgressPage` | (1) 階梯與羅盤幾何組合（代表個人進度追蹤與每日節奏）<br>(2) 多面體與準星光點（代表弱點診斷修復） | `16:10` / `1:1` (`640×400` WebP) | 作為卡片右側輔圖，窄螢幕改上方小型置中徽章（`<= 140px`） |
| **3. AI 蘇格拉底導師** | `VIS-AI-01` | `AICoachPage` / `AIScaffoldingDemo` | 溫潤霧藍灰與暖金線條構成的思考棱鏡與問號光軌，強調「啟發思考、不直接給標準答案」 | `1:1` (`560×560` WebP / SVG) | `prefers-reduced-motion` 下保持純靜態，不加繁複光暈 |
| **4. 程式設計與五大術科** | `VIS-CODE-01..05` | `PracticalResourcesCenterPage` / `CodeEditorPage` / 17300 五大題組封面 | 分別以極簡等距線稿（Isometric Wireframe）呈現五大題組特徵：<br>1 社團雙欄框架、2 運動賽程表格、3 國家公園地景熱區、4 行銷商品櫥窗、5 旅遊相簿拼貼 | `16:9` (`800×450` WebP) | 搭配 `AspectRatio` 容器防變形，支援延遲載入 `loading="lazy"` |
| **5. 教材與音訊閱讀** | `VIS-RES-01..02` | `ResourceCenterHubPage` / `PdfReaderHubPage` | 書頁翻開搭配音波曲線與標註筆觸的簡約靜物構圖，呈現「看 PDF＋聽講解＋畫重點」一體感 | `4:3` (`720×540` WebP) | 僅用於導覽卡片封面，閱讀器畫布內保持零插圖幹擾 |
| **6. 空狀態（Empty State）** | `VIS-EMPTY-01..04` | `EmptyState.tsx`（無錯題、無公告、搜尋無結果、尚未加入班級） | 4 組低彩度暖中性線畫：空筆記夾、靜音鈴鐺、放大鏡與微風書籤、空白座位課桌 | `1:1` 輕量 SVG 或 `320×320` WebP (`< 25 KB`) | 小尺寸圖標於手機版維持 `96px–120px` 高，搭配簡短行動引導鈕 |
| **7. 教育遊戲場景素材** | `VIS-GAME-01..05` | `GameCenterPage` 5 張主題卡 & 各遊戲 `GameBriefingModal` | 5 款遊戲統一風格徽章與橫幅背景：積木拼圖、CSS 網格調校、程式碼放大鏡除錯、閃電計時器、語意建築積木 | `16:9` (`800×450` WebP) ＋ `1:1` 徽章圖 | 與 `PunchZoomCard` 整合，禁用內嵌會被裁切的文字 |

---

## 4. 後續生成與審查流程（Phase 2/3 前置閘門）
1. 先生成每大類 **1 張**（共 4–5 張概念驗證）進行 Light Theme 融底、色票一致與無雜訊文字檢核，確認後再擴展其餘 20 餘張。
2. 所有生成檔須通過視覺審查、容量壓縮與無障礙 `alt` 檢核，方可併入 `frontend/public/assets/v2/`。
