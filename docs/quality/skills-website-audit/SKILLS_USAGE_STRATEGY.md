# CODE TO KNOW｜Skills 部署與生命週期應用策略
## Document 04: SKILLS_USAGE_STRATEGY.md

**專案名稱**：碼上學 CODE TO KNOW  
**報告類型**：全生命週期 Skills 導入與調度規範  
**目標**：為 Wave 0 至 Wave 5 開發、每日維護、發布閘門與安全防護建立標準化技能調用策略。

---

## 一、生命週期階段與技能映射表

| 生命週期階段 | 核心任務 | 必備主要技能 (Primary) | 輔助驗證技能 (Supporting) |
| :--- | :--- | :--- | :--- |
| **Wave 0｜基礎架構與規範** | 專案初始化、品牌定義、底層 Token 規範 | `hallmark`, `impeccable` | `ui-ux-pro-max`, `web-design-guidelines` |
| **Wave 1｜核心學習與題庫** | 學科理論、歷屆檢定題庫（104301~104305） | `feature-development`, `bug-fixing` | `humanizer`, `copywriting` |
| **Wave 2｜實作沙盒與 AI 導師**| 程式碼編輯器、沙盒執行、AI 提示與排錯機制 | `feature-development`, `emil-design-eng` | `vercel-react-best-practices` |
| **Wave 3｜教師與教室管理** | 班級管理、作業指派、學情分析 (P08) | `feature-development`, `vercel-composition-patterns` | `supabase`, `release-check` |
| **Wave 4｜遊戲化與社群互動**| 學習遊戲、徽章成就、同儕交流 | `feature-development`, `emil-design-eng` | `generative_ui` |
| **Wave 5｜發布、SEO 與增長** | 搜尋引擎收錄、結構化資料、會員註冊轉化 | `seo-audit`, `schema`, `cro`, `onboarding` | `ai-seo`, `copy-editing` |
| **每日維修與發布守門** | 每日代碼收尾、Bug 修復、零回歸檢查 | `bug-fixing`, `release-check` | `accidental-data-loss-prevention` |

---

## 二、日常開發執行標準流程 (SOP)

```mermaid
flowchart TD
    A[收到新需求或缺陷報告] --> B[技能調度評估: 查閱 SKILLS_COMPATIBILITY_MATRIX]
    B --> C{任務類型}
    C -->|UI / 視覺拋光| D[啟用 Hallmark + Impeccable + Emil-Design-Eng]
    C -->|業務邏輯 / 新功能| E[啟用 Feature-Development + Vercel-React-Best-Practices]
    C -->|Bug 修復| F[啟用 Bug-Fixing: 最小改動診斷]
    C -->|文案調整| G[啟用 Humanizer + Copy-Editing]
    D & E & F & G --> H[執行驗證: Web-Design-Guidelines / Unit Test]
    H --> I[發布前閘門: Release-Check + Accidental-Data-Loss-Prevention]
    I --> J[代碼審查與正式落地]
```

---

## 三、四大安全邊界原則

1. **不可越界原則**：前端 UI 技能（如 Hallmark）絕對不得修改後端 API 邏輯或 Prisma 資料庫結構。
2. **破壞性指令攔截**：只要涉及資料庫異動、刪除操作，一律強制啟動 `accidental-data-loss-prevention`，向用戶取得顯式授權。
3. **無同質化保證**：前端開發一律遵循 Hallmark 的三大底線（Floor 1: 禁全大寫寬字距；Floor 2: 禁 `transition: all`；Floor 3: 禁過度徽章堆疊）。
4. **教育本質守護**：文案與提示一律通過 `humanizer` 檢查，嚴禁 AI 模板八股語句，確保符合「碼上學，學無止境。」的純粹教育初衷。
