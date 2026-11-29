# CODE TO KNOW 碼上學
# 架構決策記錄提案 (ADR Proposal)
# Phase P08 命名衝突、工作範疇重疊與 UID 溯源架構決策提案
# Architecture Decision Record: P08 Scope, Nomenclature & UID Reconciliation

- **文件編號**：`ADR-20261122-P08-SCOPE-UID`
- **狀態**：**`PROPOSAL`（待負責人正式審查與核定）**
- **建立日期**：2026-11-22
- **決策範疇**：Phase P08 官方命名、工作範圍定義、UID 前綴歸屬與關聯 Phase P15 之權責邊界
- **依據清冊**：
  1. `docs/PROJECT_20_PHASE_UNIQUE_WORK_ITEMS_20261113.md`（原始法定 226 UID 基準清冊）
  2. `docs/development/PROJECT_20_PHASE_PROGRESS_RECALCULATION_AFTER_PHASE_4.md`（Phase 4 核定進度 49.166860% 複算報告）
  3. `docs/master/MASTER_20_PHASE_REORGANIZATION_PLAN.md`（Master Wave 0 重構計畫）
  4. `docs/master/wave2/WAVE2_SCOPE_RECONCILIATION.md`（Wave 2 範疇校準報告）
  5. `docs/master/wave3/batch1/W3B1_UID_SCOPE_AND_TRACEABILITY.md`（Wave 3 Batch 1 P08 追溯矩陣）
  6. `docs/master/wave3/batch1/W3B1_IMPLEMENTATION_APPROVAL_GATE.md`（Wave 3 Batch 1 實作門禁）
  7. `docs/quality/MASTER_ROADMAP_RECONCILIATION_AUDIT.md`（全專案對照稽核報告）

---

## 一、決策背景與核心衝突現象（Context）

在執行全專案 20 Phase、226 UID 與 Master Wave 的總表對照過程中，發現專案核心文件中針對 **Phase P08** 出現嚴重的「雙軌命名」與「UID 實質衝突」現象：

1. **體系 A（法定 226 UID 基準線 · 20261113）**：
   - **Phase 8 名稱**：**`技術選型與系統架構設計`**（權重 4.5%，10 項 UID）。
   - **UID 編號**：`P08-ARC-001` ～ `P08-ARC-010`。
   - **工作範疇**：前端 React/Vite、後端 Express/Prisma、資料庫 PostgreSQL、API 分層、身份授權設計、服務關係圖、Prototype 一致性、背景排程、雲端服務限制與 Flutter App 架構預留。
   - **班級管理歸屬**：班級管理與教學功能完整隸屬於 **`Phase 15: 教師管理平台開發`**（`P15-TCH-001~015`，特別是 `P15-TCH-003`「建立班級、學期、課程、學生名單及加入流程」）。
   - **進度核定**：在鎖定 **49.166860%** 之《Phase 4 後 20 階段進度重算報告》中，官方完全沿用此體系。

2. **體系 B（Master Wave 重構規劃 · Wave 0 / Wave 3）**：
   - **Phase P08 名稱**：改寫為 **`班級管理與教學支援系統`** / **`教室管理與教學支援`**（權重 4.5%，10 項 UID）。
   - **UID 編號**：改寫為 `P08-CLS-001` ～ `005`（Classroom Core）與 `P08-TCH-001` ～ `005`（Teaching & Analytics）。
   - **工作範疇**：8 碼班級邀請碼、學生加入班級、名冊查詢、踢除成員、班級歸檔、教學儀表板、作業派發、學習進度檢視、弱點分析與 IDOR 防護。
   - **架構設計歸屬**：原始架構工作被拆散併入 P01（專案架構）與 P04（後端基礎）。

**核心問題**：
Master Wave 3 Batch 1 建立時，直接依據體系 B 定義了 `P08-CLS` 與 `P08-TCH`，但其工作實質與體系 A 中已取得進度分的 `P15-TCH-003` 及 `P15-TCH-002` 高度重疊。若將兩者同時實作，將導致「**相同教室管理功能重複計分、UID 實質衝突、而原始 P08-ARC 架構設計流失**」之嚴重問題。

---

## 二、六大關鍵問題深入調查分析（Problem Investigation）

### 2.1 P08-ARC-001～010 的原始定義與工作範圍
- **最早權威來源**：`docs/PROJECT_20_PHASE_UNIQUE_WORK_ITEMS_20261113.md`（lines 154–165）。
- **工作範圍**：
  - `P08-ARC-001`：確認 React、TypeScript、Vite 前端架構（PASS，100%）。
  - `P08-ARC-002`：確認 Express、TypeScript、Prisma 後端架構（PASS，100%）。
  - `P08-ARC-003`：確認 PostgreSQL／Supabase 資料庫與儲存方案（PASS，100%）。
  - `P08-ARC-004`：設計 API 分層、錯誤格式、驗證與速率限制（PASS，100%）。
  - `P08-ARC-005`：設計身份驗證、角色授權及資源層級權限（PARTIAL，60%）。
  - `P08-ARC-006`：設計前端、後端、資料庫、AI、郵件及監控服務關係圖（PASS，100%）。
  - `P08-ARC-007`：規劃 Prototype 與 React 正式前端資料一致策略（PASS，100%）。
  - `P08-ARC-008`：規劃背景工作、郵件佇列、AI 任務及排程（PARTIAL，60%）。
  - `P08-ARC-009`：評估 Render／Supabase 免費層休眠、容量與流量限制（PARTIAL，60%）。
  - `P08-ARC-010`：預留 Flutter App 與桌面端共用 API 架構（PASS，100%）。
- **現行完成度**：7 項 PASS，3 項 PARTIAL，完成率 **88.00%**，加權貢獻 **3.9600%**。

### 2.2 P08-CLS、P08-TCH 的來源、建立時間與實際工作範圍
- **來源文件**：`docs/master/MASTER_20_PHASE_REORGANIZATION_PLAN.md`（Wave 0，2026-11-18 前後）及 `docs/master/wave3/batch1/W3B1_UID_SCOPE_AND_TRACEABILITY.md`（2026-11-20）。
- **實際工作範圍**：
  - `P08-CLS-001~005`：班級生命週期（邀請碼生成、防重加入、名冊、退班軟刪除、歸檔）。
  - `P08-TCH-001~005`：教師教學管理（儀表板聚合、作業指派、作答歷程檢視、弱點分析、IDOR 權限隔離）。
- **本質**：這是 Master Wave 規劃者為了建立獨立之「教室管理衝刺」而**人為重新組合命名之虛擬別名 UID**。

### 2.3 是否存在 UID 重複、工作內容重疊或錯誤歸屬？
- **存在嚴重工作內容重疊**：
  `P08-CLS-001`～`004` 與 `P15-TCH-003`（建立班級、學期、課程、學生名單及加入流程）完全對應同一組後端 API（`POST /api/classrooms`, `POST /api/classrooms/join`, `GET /api/classrooms/:id/members`, `DELETE /api/classrooms/:id/members/:userId`）及前端組件（`TeacherDashboardPage.tsx`, `StudentClassJoinModal.tsx`）。
- **存在錯誤歸屬**：
  將教室管理歸入 P08 屬於重構期間的單方重編，未同步修改原始 20261113 清冊，導致 Phase 4 複算報告依然把上述成果計入 P15。

### 2.4 P15-TCH-003 與 P08-TCH 是否有工作範圍衝突？
- **有直接衝突**：
  - `P15-TCH-003` 在法定基準中獲得 **80% 完成度**（貢獻 0.4000% 權重分），其審驗證據正是 `classroom.routes.ts`、`joinCode.ts` 與 `classroom-routes.test.ts`。
  - `W3B1_UID_SCOPE_AND_TRACEABILITY.md` 卻將相同的程式碼與測試案例標記為 `P08-CLS-001`（VERIFIED）與 `P08-CLS-002`（VERIFIED）。
  - 若 P08 與 P15 同時成立，同一份代碼將在專案中重複計分兩次（Double Counting）。

### 2.5 Master Wave 3 的 Batch 1 是否混合了不同 Phase 的工作？
- **是**。
  Master Wave 3 Batch 1 名義上掛在「Phase P08」，但其規格實質上包含了：
  - Phase 15 的班級管理（`P15-TCH-003`）
  - Phase 15 的教師儀表板（`P15-TCH-002`）
  - Phase 15 的作業派發（`P15-TCH-004`）
  - Phase 15 的弱點統計（`P15-TCH-012`）
  完全脫離了原始 P08 的系統架構與技術選型範疇。

### 2.6 P08 的實際工作究竟是系統架構、教室管理，或兩者被錯誤合併？
- **歷史事實還原**：
  - P08 的**原始法定身分 100% 為系統架構設計（`P08-ARC`）**。
  - 教室管理從一開始就屬於 **Phase 15（`P15-TCH`）**。
  - 兩者並非原本就合併，而是在撰寫 `MASTER_20_PHASE_REORGANIZATION_PLAN.md` 時，作者嘗試將 P08「置換」為班級管理，但未能完成全局 20 Phase 骨牌效應的閉環更新，導致後續文檔分裂為雙軌體系。

---

## 三、解決方案比較（Proposed Options）

### 方案 A：守護基準線方案（Preserve Canonical Baseline & Reconcile W3B1）
> **核心概念**：維持原始法定 226 UID 清冊（P08 = 技術選型與系統架構設計），將教室管理工作正式回歸其法定歸屬 Phase 15，廢除或將 W3B1 重構對齊為 Phase 15 專項批次。

- **具體作法**：
  1. 恢復並正式確立 P08 官方名稱為 **`技術選型與系統架構設計`**（`P08-ARC-001～010`，權重 4.5%）。
  2. 將既有 Master Wave 3 Batch 1（班級管理）定義為 **`Phase 15: 教師管理平台開發` 之先行子批次**（例如重編為 Master Wave 6 Batch 1 或 Phase 15 Classroom Sub-batch）。
  3. 將別名 UID（`P08-CLS-001~005`、`P08-TCH-001~005`）映射回法定清冊之 `P15-TCH-002`、`P15-TCH-003`、`P15-TCH-004`、`P15-TCH-012`。
  4. 既有 P08 架構設計工作（88.00% PASS）維持在 Master Wave 2 或設立獨立架構維護批次。
- **優點**：
  - **進度零破壞**：完全保全核定之 **49.166860%** 進度基準，各 Phase 權重加總嚴格維持 100.0%，杜絕重複計分。
  - **歷史一致性**：與 2026-11-13 初始清冊、Phase 4 複算報告、Wave 5 溯源矩陣、Wave 6 報告 100% 吻合。
  - **職責單一**：P08 專注底層架構，P15 專注教師與教學業務，權責邊界清晰。
- **缺點**：
  - 需修訂 `docs/master/wave3/` 目錄下的文件標題，將其重編碼為 Phase 15 相關批次。
- **影響評估**：
  - **受影響 Phase**：P08（恢復架構名稱）、P15（正式吸納班級管理批次）。
  - **受影響 UID**：0 個法定 UID 變更（廢除虛擬別名 P08-CLS / P08-TCH）。
  - **受影響 Master Wave**：Master Wave 3 重新定義其對應 Phase 為 P15，或將 Wave 3 移至 P15 編排。
  - **對正式進度 49.166860% 的影響**：**0%（完全無衝擊，精確吻合）**。
  - **遷移成本**：低（僅需修改文檔註記，不改動業務代碼）。

---

### 方案 B：正式重構修訂方案（Formal Taxonomy Revision & Re-baseline）
> **核心概念**：正式廢除 20261113 原始清冊，全面採納 `MASTER_20_PHASE_REORGANIZATION_PLAN.md` 的重組架構，發布《全專案 20 Phase 規格修訂案 v2.0》，重新核定 UID 與進度基線。

- **具體作法**：
  1. 正式將 Phase P08 更名為 **`班級管理與教學支援系統`**，正式採用 `P08-CLS-001~005` 與 `P08-TCH-001~005`。
  2. 廢除 `P08-ARC-001~010`，將其內容分別拆解灌入 P01（專案架構）與 P04（後端基礎）。
  3. 將 Phase 15 更名為 **`多媒體與互動教材開發`**（`P15-MED-001~015`）。
  4. 全面重新計算 226 個 UID 的個別完成度與加權得分，重新產出進度基線（廢止 49.166860%）。
- **優點**：
  - 與 `MASTER_20_PHASE_REORGANIZATION_PLAN.md` 描述完全一致。
- **缺點**：
  - **連鎖骨牌崩潰**：必須重寫 20261113 初始清冊、廢除並重新核算 Phase 4 報告、Wave 5 矩陣與 Wave 6 報告。
  - **進度基線動搖**：49.166860% 官方基準將被打破，產生新的進度百分比，引發歷史交付物驗收爭議。
  - **極高遷移成本**：全專案超過 20 份權威文件需要同步修訂 UID 編號與公式。
- **影響評估**：
  - **受影響 Phase**：P01, P04, P08, P10, P12, P15 等至少 6 個 Phase。
  - **受影響 UID**：至少 50+ 個 UID 前綴與內容需重新定義與編號。
  - **受影響 Master Wave**：Master Wave 0～3 需全數重新發行。
  - **對正式進度 49.166860% 的影響**：**直接失效，需重新計算基線**。
  - **遷移成本**：極高（跨週期文檔審查與工程代碼重測成本巨大）。

---

## 四、方案比較矩陣（Trade-off Analysis）

| 比較維度 | 方案 A（守護基準線 · 推薦提案） | 方案 B（正式重構修訂） |
| :--- | :---: | :---: |
| **符合原始法定 226 UID 清冊** | **100% 完全符合** | 否（需全面改版清冊） |
| **保護 49.166860% 正式進度** | **100% 絕對保護（0 變更）** | 否（基線失效需重算） |
| **避免功能重複計分（Double Counting）** | **完全杜絕** | 需重新梳理消歧 |
| **對歷史交付物（Wave 4～6 報告）影響** | **0 衝擊（完全相容）** | 極大衝擊（需廢止或修訂） |
| **文檔修改範圍** | 僅需微調 `docs/master/wave3/` 關聯描述 | 需修訂 20+ 份跨階段核心文件 |
| **實施風險** | **低（安全可控）** | **極高（架構震盪）** |

---

## 五、推薦提案（PROPOSAL & Recommendation）

### 5.1 推薦採納：【方案 A（守護基準線方案）】
**推薦理由**：
1. **最高進度原則**：專案歷次批次均將「保護 49.166860% 官方進度基準」列為不可違反的最高不變量。方案 A 是**唯一**能完全保全此數學不變量之方案。
2. **消弭重複計分**：將教室管理回歸 P15，立即解開 `P15-TCH-003` 與 `P08-CLS` 對同一套程式碼的重複爭奪，維護工程誠信與嚴謹度。
3. **架構資產保護**：保留 `P08-ARC`（技術選型與系統架構設計），使前後端架構、API 分層、資料庫選型與服務關係圖等關鍵架構成果擁有明確之法定歸屬，不被湮沒。
4. **低摩擦實施**：Master Wave 3 Batch 1 現有之架構審查成果（`W3B1_CURRENT_SYSTEM_AUDIT.md` 等）依然 100% 有效，僅需將其業務代碼實作範疇正式掛接至 Phase 15 之管理之下。

### 5.2 待專案負責人正式核定事項（Pending Approvals）
- [ ] **決策 1**：正式核准 Phase P08 之法定名稱維持為 **`技術選型與系統架構設計`**，對應 UID 為 `P08-ARC-001～010`。
- [ ] **決策 2**：核准將既有 Master Wave 3 Batch 1（班級管理）定義為 **`Phase 15: 教師管理平台開發` 之先行驗證批次**，別名 UID 映射回 `P15-TCH` 序列。
- [ ] **決策 3**：核准在後續主控編排中，將 Master Wave 3 重新命名或正式歸併入教師與教學管理波次。

> [!IMPORTANT]
> **聲明**：本 ADR 僅為工程與品質審查提案（`PROPOSAL`），在專案負責人正式簽核前，系統**絕不擅自執行任何檔案更名、UID 調整或架構改動**。P08 業務實作門禁繼續維持 **`NOT AUTHORIZED`**。
