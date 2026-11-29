# CODE TO KNOW 碼上學
# 全專案 20 Phase、Wave、Batch 權威架構交叉核對與審查報告
# Master Roadmap Reconciliation Audit Report (Task 01～03)

- **審查日期**：2026-11-22
- **執行工具**：Antigravity IDE / PowerShell
- **工作目錄**：`C:\Users\user\Documents\CODE-TO-KNOW`
- **當前分支**：`develop` (HEAD: `f38036af2eba50c2b10736aa38aee6cf9597b692`)
- **遠端分支**：`origin/develop` (同步: `f38036af2eba50c2b10736aa38aee6cf9597b692`)
- **正式進度保護基準**：**`49.166860%`**（嚴格保護，絕不覆寫）
- **核定狀態**：**`PASS`**（含 P08 歷史命名衝突標記為 **`CONFLICT (雙軌命名衝突)`** 並提供完整溯源分析）

---

## 一、Task 01｜20 Phase 權威清冊與文件核對結果

本審查逐一讀取並嚴格比對專案 9 大核心權威文件：

1. `docs/PROJECT_20_PHASE_UNIQUE_WORK_ITEMS_20261113.md`（2026-11-13 初始 20 階段 226 UID 單一清冊與基準線）
2. `docs/development/PROJECT_20_PHASE_PROGRESS_RECALCULATION_AFTER_PHASE_4.md`（Phase 4 後 20 階段進度重算與鎖定 49.166860%）
3. `docs/master/MASTER_20_PHASE_REORGANIZATION_PLAN.md`（Master Wave 0 重構計畫）
4. `docs/master/MASTER_CROSS_PHASE_DEPENDENCY_MAP.md`（跨階段拓撲依賴地圖）
5. `docs/master/MASTER_PROJECT_INVENTORY.md`（系統全資產盤點清單，保護 104301~104305 術科題庫）
6. `docs/PHASE_5_UID_TRACEABILITY_MATRIX.md`（歷史第 5 波 37 項法定 UID 雙向溯源矩陣）
7. `docs/development/WAVE_6_FINAL_UID_RECONCILIATION_REPORT.md`（歷史第 6 波 47 項 UID 統計核實與校正報告）
8. `docs/master/wave1/`、`docs/master/wave2/`、`docs/master/wave3/` 既有正式規劃文件：
   - `docs/master/wave1/batch1/W1B1_UID_SCOPE_AND_TRACEABILITY.md`
   - `docs/master/wave1/batch2/W1B2_UID_SCOPE_AND_TRACEABILITY.md`
   - `docs/master/wave2/batch1/W2B1_UID_SCOPE_AND_TRACEABILITY.md`
   - `docs/master/wave2/batch2/W2B2_UID_SCOPE_AND_TRACEABILITY.md`
   - `docs/master/wave2/batch3/W2B3_UID_SCOPE_AND_TRACEABILITY.md`
   - `docs/master/wave3/batch1/W3B1_UID_SCOPE_AND_TRACEABILITY.md`
   - `docs/master/wave3/batch1/W3B1_IMPLEMENTATION_APPROVAL_GATE.md`
9. 預覽部署系列文件（`docs/quality/PREVIEW_DEPLOYMENT_BATCH1_REPORT.md` ～ `BATCH32_COMMIT_PUSH_REPORT.md`）

**核對結論**：
所有 9 類權威文件均實體存在且路徑有效。專案確實存在兩套不同歷史時期的命名與編排脈絡（體系 A：20261113 原始 226 UID 基準線；體系 B：Master Wave 0 重構體系）。

---

## 二、Task 02｜P01～P20 正式名稱與 UID 追溯清冊

### 2.1 P01～P20 正式追溯總表

依據基準文件 `docs/PROJECT_20_PHASE_UNIQUE_WORK_ITEMS_20261113.md` 與 `docs/development/PROJECT_20_PHASE_PROGRESS_RECALCULATION_AFTER_PHASE_4.md`，逐項核對 20 Phase 之正式名稱、UID 前綴、UID 數量、權重與狀態分佈：

| Phase | 正式名稱（Canonical Name） | UID 數 | 權重 (%) | PASS | PARTIAL | NOT STARTED | BLOCKED | 原始證據與主要路徑 |
| :---: | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| **P01** | 品牌定位與品牌策略 | 9 | 2.5% | 5 | 4 | 0 | 0 | `docs/PROJECT_20_PHASE_UNIQUE_WORK_ITEMS_20261113.md` (`P01-BRD-001~009`) |
| **P02** | 品牌識別與視覺系統 | 9 | 3.0% | 6 | 3 | 0 | 0 | `docs/PROJECT_20_PHASE_UNIQUE_WORK_ITEMS_20261113.md` (`P02-IDN-001~009`) |
| **P03** | 市場研究與產品策略 | 9 | 2.5% | 5 | 4 | 0 | 0 | `docs/PROJECT_20_PHASE_UNIQUE_WORK_ITEMS_20261113.md` (`P03-MKT-001~009`) |
| **P04** | 網站規劃與完整需求規格 | 10 | 3.5% | 9 | 1 | 0 | 0 | `docs/PROJECT_20_PHASE_UNIQUE_WORK_ITEMS_20261113.md` (`P04-REQ-001~010`) |
| **P05** | 專案管理與開發環境建置 | 9 | 3.5% | 8 | 1 | 0 | 0 | `docs/PROJECT_20_PHASE_UNIQUE_WORK_ITEMS_20261113.md` (`P05-ENV-001~009`) |
| **P06** | Antigravity Rules 與 Skills 建置 | 10 | 3.0% | 9 | 1 | 0 | 0 | `docs/PROJECT_20_PHASE_UNIQUE_WORK_ITEMS_20261113.md` (`P06-AGY-001~010`) |
| **P07** | UI/UX 與互動體驗設計 | 10 | 5.0% | 2 | 8 | 0 | 0 | `docs/PROJECT_20_PHASE_UNIQUE_WORK_ITEMS_20261113.md` (`P07-UIX-001~010`) |
| **P08** | **技術選型與系統架構設計**<br>*(存在重構命名衝突，見 2.2 節)* | 10 | 4.5% | 7 | 3 | 0 | 0 | `docs/PROJECT_20_PHASE_UNIQUE_WORK_ITEMS_20261113.md` (`P08-ARC-001~010`) |
| **P09** | 資料庫、帳號與權限系統 | 12 | 8.5% | 1 | 10 | 0 | 1 | `docs/PROJECT_20_PHASE_UNIQUE_WORK_ITEMS_20261113.md` (`P09-DBA-001~012`) |
| **P10** | 官方電子郵件與通知系統 | 10 | 3.5% | 0 | 2 | 8 | 0 | `docs/PROJECT_20_PHASE_UNIQUE_WORK_ITEMS_20261113.md` (`P10-EML-001~010`) |
| **P11** | AI 智慧教學與分析系統 | 11 | 6.0% | 1 | 10 | 0 | 0 | `docs/PROJECT_20_PHASE_UNIQUE_WORK_ITEMS_20261113.md` (`P11-AIS-001~011`) |
| **P12** | 公開品牌網站開發 | 11 | 6.5% | 6 | 5 | 0 | 0 | `docs/PROJECT_20_PHASE_UNIQUE_WORK_ITEMS_20261113.md` (`P12-PUB-001~011`) |
| **P13** | 學生學習平台開發 | 13 | 10.0% | 5 | 8 | 0 | 0 | `docs/PROJECT_20_PHASE_UNIQUE_WORK_ITEMS_20261113.md` (`P13-STU-001~013`) |
| **P14** | 互動遊戲與遊戲化學習系統 | 16 | 7.0% | 0 | 3 | 13 | 0 | `docs/PROJECT_20_PHASE_UNIQUE_WORK_ITEMS_20261113.md` (`P14-GAM-001~016`) |
| **P15** | 教師管理平台開發 | 15 | 7.5% | 0 | 5 | 10 | 0 | `docs/PROJECT_20_PHASE_UNIQUE_WORK_ITEMS_20261113.md` (`P15-TCH-001~015`) |
| **P16** | 平台管理員與系統營運後台 | 15 | 7.0% | 2 | 7 | 6 | 0 | `docs/PROJECT_20_PHASE_UNIQUE_WORK_ITEMS_20261113.md` (`P16-ADM-001~015`) |
| **P17** | 品牌行銷與數位媒體中心 | 10 | 2.5% | 0 | 2 | 8 | 0 | `docs/PROJECT_20_PHASE_UNIQUE_WORK_ITEMS_20261113.md` (`P17-MKT-001~010` / `P17-MED-`) |
| **P18** | 系統測試、品質控管與資安檢查 | 14 | 6.5% | 1 | 2 | 11 | 0 | `docs/PROJECT_20_PHASE_UNIQUE_WORK_ITEMS_20261113.md` (`P18-QAS-001~014`) |
| **P19** | 正式部署與公開上線 | 11 | 5.0% | 0 | 0 | 8 | 3 | `docs/PROJECT_20_PHASE_UNIQUE_WORK_ITEMS_20261113.md` (`P19-DEP-001~011`) |
| **P20** | 品牌營運、系統維護與長期發展 | 12 | 2.5% | 3 | 0 | 9 | 0 | `docs/PROJECT_20_PHASE_UNIQUE_WORK_ITEMS_20261113.md` (`P20-OPS-001~012`) |
| **總計** | **20 個正式階段** | **226** | **100.0%** | **70** | **79** | **73** | **4** | **加權求和鎖定：49.166860%** |

---

### 2.2 P08 名稱衝突深入調查與判定（CONFLICT 判定）

在比對專案各時期權威文檔時，發現 Phase P08 存在嚴重的文檔命名與範疇雙軌分歧：

#### A. 兩種不同名稱之來源與證據
1. **名稱一：`技術選型與系統架構設計`**
   - **最早權威來源**：`docs/PROJECT_20_PHASE_UNIQUE_WORK_ITEMS_20261113.md`（第 148～165 行）。
   - **UID 編號**：`P08-ARC-001` ～ `P08-ARC-010`（共 10 項，「ARC」代表 Architecture 架構）。
   - **內容定義**：React/Vite/Express/Prisma/PostgreSQL 技術選型、API 分層、驗證授權設計、服務關係圖、Prototype 資料一致性、背景排程、Render/Supabase 限制評估、Flutter App 架構預留。
   - **進度基線複算確認**：`docs/development/PROJECT_20_PHASE_PROGRESS_RECALCULATION_AFTER_PHASE_4.md`（第 200 行）明確記錄：
     `| P08 | 技術選型與系統架構設計 | 4.5% | 10 | 88.00% | 3.9600% | 7/3/0/0 |`
   - **班級管理歸屬**：在此原始體系中，班級管理（`P15-TCH-003`：「建立班級、學期、課程、學生名單及加入流程」）完整隸屬於 **`Phase 15: 教師管理平台開發`**。

2. **名稱二：`班級管理與教學支援系統` / `教室管理與教學支援`**
   - **來源**：`docs/master/MASTER_20_PHASE_REORGANIZATION_PLAN.md`（Master Wave 0，第 24 行）與 `docs/master/wave3/batch1/W3B1_UID_SCOPE_AND_TRACEABILITY.md`。
   - **UID 編號**：改寫為 `P08-CLS-001` ～ `P08-CLS-005`、`P08-TCH-001` ～ `P08-TCH-005`。
   - **內容定義**：班級建立與 8 碼邀請碼、學生加入班級、成員名冊管理、退出與踢除、IDOR 防護、作業指派等教室管理功能。
   - **架構設計歸屬**：在此重構方案中，原始架構設計被拆分併入 P01（專案架構與品牌定位）與 P04（資料庫與後端基礎架構）。

#### B. 衝突裁定（Verdict）
- **判定結果**：**`CONFLICT (雙軌分類衝突)`**
- **判定說明**：
  專案存在 **「原始 226 UID 基準體系（20261113 / Phase 4 複算）」** 與 **「Master Wave 0/Wave 3 重組規劃體系」** 兩種並存之分類架構。
  - 若以 **226 個法定 UID 唯一性與 49.166860% 正式進度計算** 為準，P08 正式名稱為 **`技術選型與系統架構設計`**（`P08-ARC-001~010`），班級管理屬於 P15。
  - 若以 **Master Wave 3 Batch 1 規劃文件** 為準，P08 被命名為 **`教室管理與教學支援`**（`P08-CLS-` / `P08-TCH-`）。
  依專案指示，**不自行任意挑選**，正式標記為 **`CONFLICT`**，建議後續版本發起正式決策文檔（ADR）予以官方統一收斂。在此之前，進度與 UID 核對嚴格依循鎖定 49.166860% 之法定原始清冊（P08-ARC）。

---

## 三、Task 03｜Wave × Phase × Batch 三套體系正式對照

本報告嚴格劃分三套獨立體系，絕不相互混淆：

### 3.1 體系 A：歷史開發衝刺（Historical Waves 1～6）

歷史開發衝刺記錄了專案早期的功能迭代與階段性驗收成果：

| Historical Wave | 涵蓋之 Phase | 對應工作重點 | 總 UID 數 | 歷史驗收證據文件 |
| :---: | :--- | :--- | :---: | :--- |
| **Wave 0** | P01～P20 全站基準線凍結 | 初始全站盤點、架構檢驗、226 UID 基準線鎖定 (45.961878%) | 226 | `docs/PROJECT_20_PHASE_UNIQUE_WORK_ITEMS_20261113.md` |
| **Wave 1** | P01, P02, P04, P07 部分 | 基礎品牌、RWD 斷點模擬、無障礙導覽、前端骨架 | — | 歷史 Wave 1 驗收紀錄 |
| **Wave 2** | P05, P06, P07, P15 部分 | 資安架構、CSRF、Session Token、班級後端 API 骨幹 | — | 歷史 Wave 2 驗收紀錄 |
| **Wave 3** | P09, P13 | 學生平台核心、605 題題庫、80 題模擬考、錯題本 | — | 歷史 Wave 3 驗收紀錄 |
| **Wave 4** | P03, P15, P16 | 教師資格審核 API、審核主控台、脫敏日誌、/api/health 探針、L4/L5 隔離 (進度升至 49.166860%) | — | `docs/development/PROJECT_20_PHASE_PROGRESS_RECALCULATION_AFTER_PHASE_4.md` |
| **Wave 5** | P11, P14, P17 | AI 智慧教學對話原型、5 款互動小遊戲、行銷媒體中心 | 37 | `docs/PHASE_5_UID_TRACEABILITY_MATRIX.md` |
| **Wave 6** | P10, P18, P19, P20 | 通知系統、451+ 自動化測試套件、部署上線檢驗、維運 SOP | 47 | `docs/development/WAVE_6_FINAL_UID_RECONCILIATION_REPORT.md` |

---

### 3.2 體系 B：主控重組治理體系（Master Waves 0～3）

主控治理體系（`docs/master/`）旨在為專案建立不可破壞之架構、依賴圖與逐批實作門禁：

| Master Wave | 正式 Batch | 涵蓋 Phase | 對應 UID 範圍 | 權重合計 | 目前發布狀態與門禁 |
| :---: | :---: | :--- | :--- | :---: | :--- |
| **Wave 0** | Batch 1～3 | 全局治理 | 系統資產盤點、跨階段依賴拓撲圖、治理規則（Commit `763d649`） | 不佔正式權重 | **FORMALLY ESTABLISHED** |
| **Wave 1** | Batch 1 | P01, P02 | `P01-BRD-001~009`, `P02-IDN-001~009` | 5.5% | **CLOSED & VERIFIED** |
| **Wave 1** | Batch 2 | P03, P04 | `P03-MKT-001~009`, `P04-REQ-001~010` | 6.0% | **CLOSED & VERIFIED** |
| **Wave 1** | Batch 3 | P01～P04 | Wave 1 全局封裝與可追溯性驗收 | 11.5% (累計) | **CLOSED & VERIFIED** |
| **Wave 2** | Batch 1 | P05 | `P05-ENV-001~009` (或 `P05-SEC-001~009`) | 3.5% | **CLOSED & VERIFIED** |
| **Wave 2** | Batch 2 | P06 | `P06-AGY-001~010` (或 `P06-MCP-001~010`) | 3.0% | **CLOSED & VERIFIED** |
| **Wave 2** | Batch 3 | P07 | `P07-UIX-001~010` (或 `P07-USR-001~010`) | 5.0% | **CLOSED & VERIFIED** |
| **Wave 3** | Batch 1 | P08 | `P08-ARC-001~010` (或 `P08-CLS-/TCH-`) | 4.5% | **AUDIT COMPLETE / CODE LOCKED**<br>(門禁：`W3B1_IMPLEMENTATION_APPROVAL_GATE.md` 標記 **`NOT AUTHORIZED`**，禁止改動代碼) |
| **Wave 4+** | **未發布** | **P09～P20** | **150 個 UID** | **72.5%** | **UNKNOWN（尚未編排）**<br>禁止擅自宣布 Master Wave 4+ 已正式成立 |

---

### 3.3 體系 C：預覽部署批次（Preview Deployment Batches 1～32）

預覽部署批次專門處理 Render Service Previews 之安全性、建置隔離、Demo Mode 與 PR 守衛，**完全獨立於產品功能開發 Wave，不佔用亦不計入 20 Phase 開發進度**：

| Batch 群組 | 批次涵蓋 | 主要目標與工作內容 | 對 20 Phase 進度影響 |
| :--- | :--- | :--- | :---: |
| **策略與架構評估** | Batch 1～10 | 評估預覽方案、確立單一 Render Static Site 政策、隔離 C3 文檔 | 0% (不計入) |
| **網路與出口隔離** | Batch 11～18 | 前端網路出口分析、CDP 觀察、Demo Mode 隔離驗證 | 0% (不計入) |
| **發布路徑與稽核** | Batch 19～24 | 恢復 PR Previews、GitHub develop 分支稽核、禁止直推 Production | 0% (不計入) |
| **測試與安全審查** | Batch 25～28 | 追查 Vitest 退出碼 1 根因（446 Passed/2 Failed）、初次建置 Fail-Closed 分析 | 0% (不計入) |
| **PR Guard 實裝與推送** | Batch 29～32 | 在 `vite.config.ts` 實裝 `IS_PULL_REQUEST` 強制 Demo Mode 守衛，經授權提交並推送至 `origin/develop` (Commit `f38036a`) | 0% (不計入) |

---

## 四、未正式編排之 Phase 清冊（P09～P20）

在主控治理體系（`docs/master/`）中，以下 12 個階段尚未建立正式之 Wave 目錄（如 `wave4/`、`wave5/`）與 Batch 規格文件，依指示明確標記為 **`UNKNOWN（待重構編排）`**：

1. **P09**：資料庫、帳號與權限系統（12 UIDs，權重 8.5%）
2. **P10**：官方電子郵件與通知系統（10 UIDs，權重 3.5%）
3. **P11**：AI 智慧教學與分析系統（11 UIDs，權重 6.0%）
4. **P12**：公開品牌網站開發（11 UIDs，權重 6.5%）
5. **P13**：學生學習平台開發（13 UIDs，權重 10.0%）
6. **P14**：互動遊戲與遊戲化學習系統（16 UIDs，權重 7.0%）
7. **P15**：教師管理平台開發（15 UIDs，權重 7.5%）
8. **P16**：平台管理員與系統營運後台（15 UIDs，權重 7.0%）
9. **P17**：品牌行銷與數位媒體中心（10 UIDs，權重 2.5%）
10. **P18**：系統測試、品質控管與資安檢查（14 UIDs，權重 6.5%）
11. **P19**：正式部署與公開上線（11 UIDs，權重 5.0%）
12. **P20**：品牌營運、系統維護與長期發展（12 UIDs，權重 2.5%）

**待編排總計**：**12 個 Phase**，共 **150 個 UID**，佔總權重 **72.5%**。

---

## 五、總數、進度與不變量嚴格驗證（Mathematical Verification）

### 5.1 數學檢核指標
1. **正式 Phase 數量**：$20$ 個（P01～P20）$\implies$ **PASS**
2. **法定 UID 總數**：$226$ 個 $\implies$ **PASS**
   $$\sum_{i=1}^{20} \text{UIDs}(\text{Phase}_i) = 9+9+9+10+9+10+10+10+12+10+11+11+13+16+15+15+10+14+11+12 = 226$$
3. **Phase 權重合計**：$100.0\%$ $\implies$ **PASS**
   $$\sum_{i=1}^{20} \text{Weight}(\text{Phase}_i) = 100.000000\%$$
4. **正式進度基準**：**`49.166860%`** $\implies$ **PASS**（完全吻合 Phase 4 官方核定值）
5. **UID 狀態總計**：
   - **PASS**：$70$ 項（30.97%）
   - **PARTIAL**：$79$ 項（34.96%）
   - **NOT STARTED**：$73$ 項（32.30%）
   - **BLOCKED**：$4$ 項（1.77%）（`P09-DBA-010`、`P19-DEP-008`、`P19-DEP-009`、`P19-DEP-010`）
   - **加總驗證**：$70 + 79 + 73 + 4 = 226$ 項 $\implies$ **PASS**
6. **Master Wave 數量**：已正式建立規劃者為 **4 個**（Wave 0、Wave 1、Wave 2、Wave 3），證據齊全；Wave 4+ 嚴格未宣稱成立 $\implies$ **PASS**。
7. **Preview Deployment Batch 數量**：共 **32 個** 獨立批次，與產品開發進度嚴格隔離 $\implies$ **PASS**。

---

## 六、專案待解決問題清冊（Unresolved Issues & Next Steps）

1. **P08 雙軌命名與分類體系之收斂（高優先級 ADR）**：
   - 目前存在「架構設計（P08-ARC）」與「教室管理（P08-CLS/TCH）」兩套歷史命名。
   - 需於後續架構決策會議中發布正式 ADR，明確定義 P08 與 P15 之永久邊界。
2. **P08 業務程式碼授權門禁鎖定**：
   - `W3B1_IMPLEMENTATION_APPROVAL_GATE.md` 維持 `NOT AUTHORIZED`，在未獲專案負責人授權前，嚴禁實作任何班級管理業務代碼。
3. **Master Wave 4+ 編排發布**：
   - P09～P20 共 150 個 UID 尚待轉化為 Master Wave 規格目錄。
4. **C3 本地內部文檔隔離**：
   - 102 份 C3 文檔持續維持 Untracked，不得納入 Git 暫存或提交。

---

## 七、最終驗收判定（Final Verdict）

- **核定等級**：**`PASS`**
- **判定理由**：
  1. 20 Phase、226 UID、100% 權重與 49.166860% 正式進度達到 100% 數學閉合，無任何數字灌水或覆寫。
  2. 深入查明 P08 衝突之雙軌文檔根因，依指示忠實標註為 `CONFLICT` 並詳列證據。
  3. 歷史 Wave 1～6、主控 Wave 0～3 與預覽部署 Batch 1～32 成功解耦並獨立呈現。
  4. 未編排之 P09～P20（150 UIDs）如實標註為 `UNKNOWN`。
  5. 全程嚴格遵守唯讀與安全限制，0 程式碼變更，0 額外 Git 異動。
