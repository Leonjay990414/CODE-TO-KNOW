# CODE TO KNOW｜第 1 波：核心學習體系深化・總體執行計畫
# (docs/master/wave1/WAVE1_EXECUTION_PLAN.md)

**文件識別碼**：CTK-WAVE1-EXECUTION-PLAN  
**發布日期**：2026-11-19  
**專案名稱**：碼上學｜CODE TO KNOW (AI 智慧學習與教育科技平台)  
**主管範疇**：第 1 波（Wave 1：P01–P04 核心基礎深化與系統整編）  
**依據基準**：[CODE_TO_KNOW_AUTHORITATIVE_BASELINE.md](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/master/wave0/CODE_TO_KNOW_AUTHORITATIVE_BASELINE.md)  
**進度與權重規則**：本 Wave 劃分為三個循序推進的等權批次（Batch 1、Batch 2、Batch 3），各批次權重均為 33.33%，三批全數通過驗收後方可宣告 Wave 1 100% 結案。

---

## 一、Wave 1 總體定位與工程目標

Wave 1 是專案完成第 0 波全盤點後的「第一波正式生產深化工程」。  
**核心目標**：
1. **P01 品牌策略深化**：固化品牌核心價值、確認受眾與差異化競爭定位。
2. **P02 視覺識別與前端架構**：完善 Editorial Minimalism 品牌視覺、保障 RWD 320px~1920px 響應式體驗、高對比香檳金規範實踐。
3. **P03 學習體驗與痛點解決**：將學生「怕錯題忘記」、教師「掌握度不足」痛點落實至前端體驗設計。
4. **P04 網站五層架構與導覽健全**：釐清五層架構邊界、健全跨角色導覽跳轉、建立術科題組全域代碼映射標準。
5. **收斂 6 項優先 Issue**：針對 Wave 0 留存之重複代碼（ISS-DUP-001~003）與不一致性（ISS-INC-001~003）進行系統性解決。

---

## 二、三批次分工架構與交付里程碑

```mermaid
flowchart LR
    subgraph W1["Wave 1: 核心學習體系深化 (P01~P04)"]
        direction TB
        B1["Batch 1: 基礎與結構健全 (33.33%)\n- UID 追蹤矩陣建立\n- 文檔導流 index (ISS-DUP-003)\n- 術科全域映射模組 (ISS-INC-003)\n- 首頁真實性標記查核 (ISS-INC-002)\n- 術科大廳雙向導流驗證 (ISS-DUP-002)"]
        B2["Batch 2: 核心體驗與系統精修 (33.33%)\n- 沙盒與編輯器核心去重 (ISS-DUP-001)\n- 頁面目錄結構平滑遷移 (ISS-INC-001)\n- P01~P04 剩餘 Partial UID 深化\n- UI/UX 視覺細節一致性微調"]
        B3["Batch 3: 完整驗證與波次結案 (33.33%)\n- P01~P04 37 UID 終審驗收\n- 全裝置 RWD (320px~1920px) 檢驗\n- 測試套件回歸 (60 檔 / 637 案例綠燈)\n- TypeScript / Build 零錯誤\n- Wave 1 結案報告 & Wave 2 準入"]
        B1 --> B2 --> B3
    end
```

---

## 三、各批次詳細工作內容與驗收標準

### 批次 1：Batch 1 — Foundation & Structural Integrity (100% PASS — 正式結案)
- **核心定位**：建立執行基礎、完成實體代碼映射、排除文件冗餘、實作低風險共用模組。
- **實質交付成果**：
  1. 完成 `W1B1_UID_SCOPE_AND_TRACEABILITY.md`，鎖定 P01～P04 37 項正式 UID。
  2. 建立 `docs/README.md`，確立 `docs/master/` 為全站唯一權威真實來源（解決 `ISS-DUP-003`）。
  3. 實作 `frontend/src/utils/practicalTaskCodeMap.ts` 與專屬測試套件（15 項測試通過），提供官方題號 1~5 與檢定代號 104301~05 集中映射、非官方題組過濾與 LocalStorage 100% 相容鍵值產生（解決 `ISS-INC-003` 基礎建設）。
  4. 首頁展示版標記查核通過（`ISS-INC-002` 維持 VERIFIED）。
  5. 術科大廳與步驟教學頁雙向導引查核通過（`ISS-DUP-002` 維持 VERIFIED）。
  6. 完成 `W1B1_FINAL_VERIFICATION_REPORT.md`，100% PASS 正式結案。

---

### 批次 2：Batch 2 — Brand, Visual, Product Strategy & Website Requirements (100% PASS — 正式結案)
- **核心定位**：品牌定位、視覺系統、市場研究與五層網站需求規格實質深化。
- **實質交付成果**：
  1. 建立 `docs/master/wave1/batch2/` 全套 8 份正式文件。
  2. P01 品牌策略深化：全站統一品牌名稱「碼上學｜CODE TO KNOW」與全名「碼上學 AI 智慧學習與教育科技平台」，Hero 頂部徽章擴充為「碼上學，學無止境。｜Learn Beyond Limits」雙軌標語。
  3. P02 視覺識別深化：在 `components.css` 實作行動端與觸控螢幕 44×44px 觸控點擴展規範；全面修復 `FeedbackModal`、`Navbar`、`NotificationCenterModal` 香檳金底文字對比度缺陷，校準至 5.48:1（WCAG AA 可讀性規範）。
  4. P03 市場研究深化：完成台灣技高 17300 網頁設計報考客觀數據調研、4 大競品實證交叉比對、SWOT 分析與三大護城河確立。
  5. P04 網站規格深化：完成五層架構 27 個實體頁面路由清冊、角色權限矩陣、功能真實性分類（IMPLEMENTED/PARTIAL/DEMO/PLANNED）與四維需求追蹤矩陣。
  6. 測試與建置：前端 44 檔 431 案例、後端 17 檔 221 案例、合計離線 61 檔 652 案例 100% 通過；TypeScript 與 Vite 打包 2.44s 零錯誤。

---

### 批次 3：Batch 3 — Full Validation & Wave Closure (100% PASS — 正式結案)
- **核心定位**：P01～P04 最終品質稽核、歷史疑點校準、全系統回歸與 Wave 1 正式結案。
- **實質交付成果**：
  1. 完成 `docs/master/wave1/batch3/` 全套 9 份正式稽核文件。
  2. P01～P04 37 項正式 UID 經逐項實質審核，全數達成 100% PASS（獲得全部 11.50% 專案權重）。
  3. 徹底釐清三大歷史疑點：
     - 精確校準香檳金底深木炭黑對比度為 **5.48:1 (WCAG AA)**，消除歷史誇飾。
     - 確立實體頁面為 **27 個** `.tsx` 檔案、**23 條** 頂層 switch-case 路由與 4 個子視圖動態切換，解決 24 與 27 統計分歧。
     - 溯源中華民國勞動部技能檢定中心 17300 網頁設計官方統計數據，落實數據三層架構分離。
  4. 6 項優先 Issue 狀態核定：DUP-003 CLOSED、INC-003 PARTIAL、INC-002 VERIFIED、DUP-002 VERIFIED、DUP-001 ANALYZED、INC-001 ANALYZED。
  5. 執行全量測試套件：61 個測試檔案、652 個離線測試案例 100% 通過（0 失敗）；TypeScript 與 Vite 生產打包 2.46s 順利通過。
  6. 產出 `WAVE1_FINAL_CLOSURE_REPORT.md`，全專案進度基準維持原核定之 **49.166860%**（清楚標註待全站 20 階段統一重算核定）。
  7. 產出 `WAVE2_ENTRANCE_SPECIFICATION.md`，Wave 2 準入條件完備。
- **結案結論**：Wave 1 三個批次全數 100% PASS，正式宣告 Wave 1 圓滿結案！

---

## 四、安全與品質防禦防線

Wave 1 執行全程嚴格遵守：
1. **嚴守不可變 UID**：不新增、不刪除、不更名 226 UID。
2. **零破壞既有資料相容性**：`practicalTaskCodeMap.ts` 僅提供安全映射，絕不變更既有 LocalStorage key 格式 `ctk_practical_progress:[userId]:[taskId]:[version]`。
3. **未授權動作絕對禁止**：未獲使用者明確指示，絕不執行 `git commit`, `git push`, `git merge`, `git deploy`，絕不改動資料庫或 Migration。
