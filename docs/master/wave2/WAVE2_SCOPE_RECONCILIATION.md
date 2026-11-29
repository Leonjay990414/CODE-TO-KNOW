# CODE TO KNOW｜Wave 2 範疇、Phase 名稱與 UID 權威核對報告 (WAVE2_SCOPE_RECONCILIATION)

**文件識別碼**：`W2-RECON-SCOPE-001`  
**建立時間**：2026-11-19  
**核對目標**：Wave 2 所屬階段範圍（P05～P07 vs P05～P08）、正式 Phase 名稱、UID 編號與權重之權威對帳  
**最高依據**：
1. `docs/PROJECT_20_PHASE_UNIQUE_WORK_ITEMS_20261113.md`（20 階段 226 UID 原始清冊）
2. `docs/master/wave0/CODE_TO_KNOW_AUTHORITATIVE_BASELINE.md`（Wave 0 權威基線 §2.3）
3. `docs/master/wave0/batch2/W0B2_P01_P20_UID_CROSSCHECK.md`（Wave 0 Batch 2 交叉檢驗清冊）
4. `docs/master/MASTER_20_PHASE_REORGANIZATION_PLAN.md`（20 階段重整規劃清冊）

---

## 一、Wave 2 範疇爭議核心釐清（P05～P07 還是 P05～P08？）

經跨文件核對，發現專案存在歷史版本波次切分口徑差異：

| 文件來源 | Wave 2 記載範疇 | 記載階段內容與說明 |
| :--- | :---: | :--- |
| **`CODE_TO_KNOW_AUTHORITATIVE_BASELINE.md` §2.3** | **P05 ～ P07** | 明確規範：<br>- **Wave 2**：P05～P07（3 個階段）<br>- **Wave 3**：P08～P10（3 個階段） |
| **`MASTER_20_PHASE_REORGANIZATION_PLAN.md`** | **P05 ～ P08** | 第 70 行 Mermaid 圖示寫 `W2: P05~P08`，將 P08（班級管理）併入 Wave 2 |
| **Wave 2 入口規格初版** | **標題 P05~P07，內文列 P05~P08** | 出現標題與內文範圍不同步之重大矛盾 |

### 【權威裁定】
依據 Wave 0 最終權威基準《`CODE_TO_KNOW_AUTHORITATIVE_BASELINE.md`》第 2.3 節法定劃分：
- **Wave 2 的正式範圍為：P05、P06、P07（共 3 個階段）**。
- **P08 屬於 Wave 3（Wave 3: P08～P10 教師端與班級管理體系）**。
- 因此，Wave 2 入口規格書應剔除 P08，回歸 **P05～P07**！

---

## 二、P05～P08 正式 Phase 名稱、UID 數量與權重權威核對表

| 階段代碼 | 原始清冊名稱 (`PROJECT_20_PHASE...`) | 重整清冊名稱 (`W0B2_P01_P20...`) | 正式 UID 數量 | 正式 UID 編碼前綴 | 原始正式權重 | 波次歸屬 | 備註說明 |
| :---: | :--- | :--- | :---: | :--- | :---: | :---: | :--- |
| **P05** | 專案管理與開發環境建置 | 資安架構與驗證授權防護 | **9 項** | `P05-ENV-001`~`009` / `P05-SEC-001`~`009` | **3.50%** | **Wave 2** | 包含 JWT, CSRF, 安全中介層 |
| **P06** | Antigravity Rules 與 Skills 建置 | MCP 工具鏈與外部服務整合 | **10 項** | `P06-RUL-001`~`010` / `P06-MCP-001`~`010` | **3.00%** | **Wave 2** | 包含外部 API 閘道與 MCP 治理 |
| **P07** | UI/UX 與互動體驗設計 | 使用者認證與權限管理 | **10 項** | `P07-DES-001`~`010` / `P07-USR-001`~`005`, `P07-EML-001`~`005` | **5.00%** | **Wave 2** | 包含認證、Session 與信箱服務 |
| **P08** | 技術選型與系統架構設計 | 班級管理與教學支援系統 | **10 項** | `P08-ARC-001`~`010` / `P08-CLS-001`~`005`, `P08-TCH-001`~`005` | **4.50%** | **Wave 3** | **移出 Wave 2，歸入 Wave 3** |

---

## 三、Wave 2 正式校準後範疇總結

1. **所屬階段**：**P05、P06、P07**（共 3 個 Phase）。
2. **UID 總數**：$9 + 10 + 10 = \mathbf{29}$ 項 UID。
3. **Wave 2 正式總權重**：$3.50\% (\text{P05}) + 3.00\% (\text{P06}) + 5.00\% (\text{P07}) = \mathbf{11.50\%}$。
4. **P08 歸宿**：P08（4.50%，10 UID）確認屬於 **Wave 3（教師端與班級管理體系）**，嚴禁混入 Wave 2 入口規格。
5. **代碼凍結原則**：本階段僅做文件規格修訂，嚴禁提前執行 Wave 2 的任何 Phase。
