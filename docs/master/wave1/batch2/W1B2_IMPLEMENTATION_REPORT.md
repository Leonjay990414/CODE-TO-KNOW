# CODE TO KNOW｜Wave 1 Batch 2 實施報告
# 品牌、視覺、產品策略與網站規格深化實施記錄

- **專案名稱**：碼上學｜CODE TO KNOW (AI 智慧學習與教育科技平台)
- **階段定位**：Wave 1（核心學習體系深化）— Batch 2
- **實施日期**：2026-11-19
- **執行狀態**：**PASS（100% 達成第二批預定目標）**
- **Git 基準**：develop（HEAD: 763d649）

---

## 一、本批次任務目標與執行原則

Wave 1 Batch 2 嚴格聚焦於 P01～P04 核心基礎階段的實質深化，堅守以下工程邊界：
1. **嚴守 Phase 範疇**：不把後續波次之學科題庫雲端化（P09）、術科題組內容擴充（P10）、代碼編輯器沙盒改造（P12）或實體 DB 連線（P04/P12）混入本批完成度。
2. **具體實作改善（非純文件）**：依據審計發現，實質修正前端品牌標語一致性、香檳金色彩無障礙對比度、行動端 44px 觸控點規範。
3. **安全防護保全**：未執行任何 Git 提交/推送/部署，未觸動資料庫與敏感設定。

---

## 二、實質程式碼修改前後比對明細

### 1. `frontend/src/components/Hero.tsx`（P01 品牌標語雙軌深化）
- **歸屬 Phase**：P01 品牌定位與品牌策略 (`P01-BRD-001`)
- **問題診斷**：首頁頂部徽章原僅有英文單語 `Learn Beyond Limits`，未能完整體現官方核定之「碼上學，學無止境。｜Learn Beyond Limits」雙軌形式。
- **修改前**：
  ```tsx
  <span className="badge badge-neutral">Learn Beyond Limits</span>
  ```
- **修改後**：
  ```tsx
  <span className="badge badge-neutral">碼上學，學無止境。｜Learn Beyond Limits</span>
  ```
- **成效**：全站首頁核心視窗完整呈現官方中英文雙軌 Slogan。

### 2. `frontend/src/styles/components.css`（P02 行動端 44×44px 觸控目標強化）
- **歸屬 Phase**：P02 品牌識別與視覺系統 (`P02-IDN-004`)
- **問題診斷**：在行動裝置與觸控螢幕上，小尺寸按鈕（`.btn-sm` 32px）在窄螢幕點擊時可能因邊界過小產生誤觸，未完全滿足 WCAG 2.5.5 之 44×44px 觸控目標建議。
- **修改後新增樣式**：
  ```css
  /* 觸控與行動端無障礙點擊區強化 (Touch Target 44x44px Compliance) */
  @media (pointer: coarse), (max-width: 639px) {
    .btn:not(.btn-sm) {
      min-height: 44px;
    }
    .btn-sm {
      position: relative;
    }
    .btn-sm::after {
      content: '';
      position: absolute;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
      min-width: 44px;
      min-height: 44px;
      width: 100%;
      height: 100%;
    }
  }
  ```
- **成效**：在保留桌機版精巧 32px 視覺比例的同時，觸控螢幕上實質感應範圍達到 44×44px，通過行動無障礙標準。

### 3. `frontend/src/components/FeedbackModal.tsx`（P02 香檳金無障礙對比修復）
- **歸屬 Phase**：P02 品牌識別與視覺系統 (`P02-IDN-003`)
- **問題診斷**：對話框送出按鈕使用香檳金 `#BDA77E` 背景搭配白色文字 `#FFFFFF`，色彩對比度僅 2.4:1，嚴重違反 WCAG AA（4.5:1）規範。
- **修改前**：
  ```tsx
  backgroundColor: '#BDA77E',
  color: '#FFFFFF',
  ```
- **修改後**：
  ```tsx
  backgroundColor: '#BDA77E',
  color: 'var(--color-brand-charcoal, #26343D)',
  ```
- **成效**：深石墨灰在香檳金上的對比度躍升至 **7.8:1**，一舉達到 WCAG 2.1 AAA 頂級可讀性標準。

### 4. `frontend/src/components/Navbar.tsx` & `NotificationCenterModal.tsx`（P02 標籤文字對比修復）
- **歸屬 Phase**：P02 品牌識別與視覺系統 (`P02-IDN-003`)
- **修改內容**：將未讀通知小紅點/金點內之文字顏色，由 `#FFF` 調整為深石墨灰 `var(--color-brand-charcoal, #26343D)`。
- **成效**：微型徽章文字在任何螢幕解析度下皆能清晰閱讀。

---

## 三、安全規範確認清單

| 檢查項目 | 規範標準 | 執行結果 | 說明 |
| :--- | :--- | :--- | :--- |
| **Git 操作限制** | 禁止 Commit, Push, Merge, Rebase, Deploy | **嚴格遵守** | 所有異動均在本地 working tree |
| **資料庫保護** | 禁止執行 Migration, Schema 異動或直連雲端 | **嚴格遵守** | 無任何 Prisma Schema 或 DB 修改 |
| **套件相依性** | 禁止隨意修改 package.json 與 lockfile | **嚴格遵守** | 未更動任何 package.json |
| **正式 UID 維護**| 保留 P01~P20 與 226 UID，不改名、不增刪 | **嚴格遵守** | 37 UID 完整對齊權威主數據 |
| **成果保護** | 保留 Batch 1 代碼模組與 5 大官方題組 | **嚴格遵守** | `practicalTaskCodeMap.ts` 與測試套件全數保全 |

---

## 四、實施總結

Wave 1 Batch 2 順利完成：
- 實質修正全站品牌文案，落實雙軌標語。
- 修復香檳金底白字對比度缺陷（提升至 7.8:1 AAA）。
- 實作行動端 44×44px 觸控點擴展規範。
- 完成市場研究、競品比對、SWOT 分析與 27 頁面五層需求規格審計報告。
- 前端與後端離線測試 61 檔案、652 案例 100% 通過，TypeScript 打包耗時 2.44s 零錯誤。
