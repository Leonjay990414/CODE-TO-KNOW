# 知趣 ZHIQ｜Skills 與套件資源盤點（Skills & Resource Inventory）

> 本盤點表依實機檔案檢查結果記錄，僅將確認存在於專案／使用者外掛目錄之項目標記為 `INSTALLED`。

| 名稱 | 來源／檢查路徑 | 狀態 | 實際導入位置與用途 |
|---|---|---|---|
| `ui-ux-pro-max` | `.agents/skills/ui-ux-pro-max/SKILL.md` | **INSTALLED** | 寬版 Bento 排版、色彩對比、響應式規則 (`tokens.css`, `global.css`, `HomePage.tsx`) |
| `frontend-design` | `.agents/skills/frontend-design/SKILL.md` | **INSTALLED** | 視覺層次與非模板化版面設計 (`Shell.tsx`, `HomePage.tsx`) |
| `web-design-guidelines` | `.agents/skills/web-design-guidelines/SKILL.md` | **INSTALLED** | 無障礙、語意化與互動規範檢查 |
| `superpowers` (15 skills) | `C:\Users\user\.gemini\config\plugins\superpowers\skills` | **INSTALLED** | 系統化除錯、測試驅動與驗證流程 |
| `zhiq-frontend-code-review` | `.agents/skills/zhiq-frontend-code-review/SKILL.md` | **INSTALLED** | ZHIQ 專屬前端架構、GSAP、寬版與資安檢查 |
| `zhiq-webapp-testing` | `.agents/skills/zhiq-webapp-testing/SKILL.md` | **INSTALLED** | Logo 200、多視窗響應式、Console/Network 驗收規範 |
| GreenSock `gsap-skills` (`gsap-core` 等 8 項) | `.agents/skills/gsap-core/SKILL.md` | **NOT INSTALLED** | 尚未安裝官方 GSAP Skill 包；前端已實際安裝 `gsap@3.15.1` 與 `@gsap/react` 並依 `useGSAP` / `gsap.matchMedia` 規範實作 |
| Anthropic `webapp-testing` | `.agents/skills/webapp-testing/SKILL.md` | **NOT INSTALLED** | 本專案改用自建 `zhiq-webapp-testing` |

### 已安裝前端動態與圖示套件
- `gsap` (`^3.15.1`) + `@gsap/react` (`^2.x`)：實作 `#125`、`#208`、`#265`、`#296`、`#304` 並透過 `gsap.matchMedia()` 完整支援 `prefers-reduced-motion`。
- `lucide-react` (`^0.460.0`)：全站統一圖示系統。
