# 知趣 ZHIQ｜動態效果清單（ZHIQ Motion Map）

| 編號 | 動畫名稱 | 技術方式 | 導入頁面／元件 | 實際效果 | 減少動態 (`prefers-reduced-motion`) | 狀態 |
|---|---|---|---|---|---|---|
| #125 | Gentle Fade Up | GSAP (`useZhiqFadeUp`) | `HomePage`, `AiAssistantPage`, `LearningCenterPage` | 依序淡入並輕微上移進場 | 直接顯示 | **PASS** |
| #117 | Shrinking Sticky Header | CSS + Scroll Listener | `Shell.tsx` (`zhiq-header`) | 捲動後 Header 由 72px 收合為 60px | 關閉高度過渡 | **PASS** |
| #208 | Filterable Grid | GSAP (`useZhiqFadeUp` on filter) | `QuestionBanksPage.tsx` | 切換分類 (`ALL`/`PRIVATE`/`CLASS`/`PUBLIC`) 時卡片重新進場 | 靜態切換 | **PASS** |
| #265 | Lightbox Zoom | GSAP (`LightboxModal`) | `QuestionBanksPage.tsx` | 教材預覽放大彈窗 | 無縮放動畫直接顯示 | **PASS** |
| #304 | Stat Cards | GSAP (`AnimatedStatNumber`) | `LearningCenterPage.tsx` | 統計數字平滑遞增 | 直接顯示目標值 | **PASS** |
| #296 | Chat Message Pop | GSAP (`useChatMessagePop`) | `AiAssistantPage.tsx` | 新對話氣泡彈入進場 | 直接顯示 | **PASS** |
| #309 | Step Progress | CSS (`StepProgressBar`) | `AuthPage.tsx`, `QuestionBanksPage.tsx` | 註冊與教材匯入多步驟進度條 | 關閉過渡 | **PASS** |
| #114 | Skeleton Shimmer | CSS (`zhiq-skeleton`) | `global.css` | 載入中柔和斜向微光 | 靜態底色 | **PASS** |
| #216 / #317 | Command Palette & Expandable Cards | React + CSS | `MotionPrimitives.tsx`, `HomePage.tsx` | `Ctrl+K` 快速跳轉與寬版卡片懸停展開 | 無位移 | **PASS** |
| #174/#177 | Ambient Hero Particles | Canvas (`HeroParticleCanvas`) | `HomePage.tsx`（僅桌面版） | 柔和粉藍微粒慢速漂浮 | `prefers-reduced-motion` 不執行 | **PASS** |
