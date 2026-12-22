# 知趣 ZHIQ｜設計系統規範（Soft Light Liquid Glass Design System）

- **主題方針**：僅使用淺色模式（`color-scheme: light`），禁止暗色系與作業系統暗色自動切換。
- **寬版容器 Tokens**：
  - `--page-gutter: clamp(18px, 2.8vw, 58px)`
  - `--page-max-width: 2400px`
  - `.page-container { width: min(calc(100% - var(--page-gutter) * 2), var(--page-max-width)); margin-inline: auto; }`
  - `.bento-grid`：12 欄響應式網格（支援 `col-span-12` / `8` / `6` / `4` / `3`）。
- **核心色彩**：`#F7F9FB`（主背景）、`#EFF5F8`（次背景）、`#B9D8E8`（天空藍）、`#DCEAF3`（冰川藍）、`#EAE6F7`（AI 淡紫）、`#DFF1E8`（薄荷綠）、`#FDECE4`（柔和蜜桃）、`#F9F2DE`（淺金黃）、`#E0F4F6`（湖水青）、`#344653`（主文字）、`#81919B`（次文字）、`rgba(255,255,255,0.68)`（液態玻璃卡片，含 `@supports not (backdrop-filter)` 退回樣式）。
- **品牌標誌**：統一使用 `/brand/zhiq-logo.png`（複製自根目錄 `知趣科技學習吉祥物標誌.png`）搭配「知趣 ZHIQ」文字標示，應用於 Header、Favicon、OG Image、登入／註冊頁與 Footer。
