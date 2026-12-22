# 知趣 ZHIQ｜動態效果清單（ZHIQ Motion Map）

| 編號 | 動畫名稱 | 技術方式 | 導入頁面／元件 | 實際效果 | 使用理由 | 減少動態 (`prefers-reduced-motion`) | 測試狀態 |
|---|---|---|---|---|---|---|---|
| #125 | Gentle Fade Up | GSAP (`useGSAP` + `gsap.matchMedia`) | `HomePage`, `AiAssistantPage`, `LearningCenterPage` | 依序淡入並輕微上移進場 | 建立柔和且有層次的閱讀進場節奏 | 靜態直接顯示 | PASS |
| #304 | Stat Cards | GSAP (`AnimatedStatNumber`) | `LearningCenterPage` | 統計數字平滑遞增 | 讓學習進度與練習統計更具回饋感 | 直接顯示目標數字 | PASS |
| #117 | Shrinking Sticky Header | CSS + Scroll Listener | `Shell.tsx` (`zhiq-header`) | 捲動後 Header 由 72px 收合為 60px 並加上柔和陰影 | 保留寬版閱讀空間同時維持導覽可達性 | 關閉高度過渡 | PASS |
| #112 | Hover Lift Card | CSS (`zhiq-glass-hover`) | 全站 Bento Cards | 懸停／聚焦時微幅上浮與邊框高光 | 強化液態玻璃卡片可點擊回饋 | 取消位移 | PASS |
| #109 | Shine Sweep Button | CSS (`zhiq-btn-shine`) | `Button` (`variant="primary"`) | 主要按鈕柔和反光掃過 | 突顯核心行動按鈕而不刺眼 | 停用掃光動畫 | PASS |
| #114 | Skeleton Shimmer | CSS (`zhiq-skeleton`) | 載入中佔位元件 | 柔和斜向微光閃爍 | 降低等待焦慮 | 靜態淺底色 | PASS |
| #317 | Command Palette | React + Keyboard (`Ctrl+K`/`⌘K`) | `CommandPaletteModal` | 全站快速跳轉視窗 | 桌面寬版高效操作 | 無動畫直接開啟 | PASS |
| #174/#177 | Ambient Hero Particles | Canvas (`HeroParticleCanvas`) | `HomePage` Hero（僅桌面版） | 柔和淺粉藍／淡紫微粒慢速漂浮 | 增添科技感與空間生命力而不遮擋文字 | `prefers-reduced-motion` 或行動裝置不執行 | PASS |
