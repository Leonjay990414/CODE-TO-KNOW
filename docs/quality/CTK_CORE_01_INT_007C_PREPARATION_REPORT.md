# CTK-CORE-01-INT-007-C 前置規格與實作授權審查報告
# 弱點診斷視覺化與推薦閉環前端整合 (Frontend Integration Specification)

> **任務資訊與治理宣告：**  
> - **任務代號：** `CTK-CORE-01-INT-007-C-PREPARATION`  
> - **任務性質：** Read-Only Inspection & Implementation Planning (前置規格審查與實作規劃)  
> - **治理狀態：** **`PREPARATION COMPLETE`**  
> - **INT-007-C 正式實作授權：** **`NOT AUTHORIZED` (未獲授權，嚴禁開始編寫前端程式碼)**  
> - **前置基準狀態：** INT-007-B 已正式結案 (`CLOSED / PASS`)  
> - **報告產出日期：** 2026-11-26  
> - **基準分支與 HEAD：** `develop` (`6191c652715a4ac225dacb61525fd4a80b706ef1`)  

---

## 一、現況分析與實體程式碼位置

### 1. 現有前端架構與組件盤點

經對 `frontend/src/` 進行實體代碼審查，目前前端學生中心相關檔案與功能現況如下：

| 檔案路徑 | 角色與職責 | 現況與 INT-007-C 缺口分析 |
|:---|:---|:---|
| [`frontend/src/pages/public/LearningProgressPage.tsx`](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/pages/public/LearningProgressPage.tsx) | 個人學習歷程與數據儀表板 (`#progress`) | **[主要掛載點]** 目前僅呈現研讀時長卡片、INT-006 基礎答題率長條圖 (`progress-bar`)、艾賓浩斯遺忘卡片與錯題清單。**尚未整合**弱點雷達圖、弱點指數 ($WI$)、嚴重程度徽章、深度建議行動卡片與手動重算按鈕。 |
| [`frontend/src/pages/public/StudentDashboardPage.tsx`](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/pages/public/StudentDashboardPage.tsx) | 學生中心首頁 (`#student`) | 呈現目標檢定進度、快捷操作區塊與班級資訊。未來可於此處嵌入「首要關注弱點警示小卡（Primary Focus Card）」。 |
| [`frontend/src/services/api.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/services/api.ts) | 前端 API 客戶端服務層 | `studentApi` 僅涵蓋 `getDashboard`、`updateProfile`、`recordStudyTime`、`getStudyTime`、`getProgressAnalytics`。**完全未定義**弱點診斷 3 個 API 端點及 Demo Mode 離線模擬資料。 |
| [`frontend/src/types/database-contracts.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/types/database-contracts.ts) | 前端型別定義檔 | 包含使用者與進度型別，**尚無** `WeaknessAnalysisResponse`、`SubjectDiagnosisDto`、`WeaknessStatus` 等強型別宣告。 |
| [`frontend/package.json`](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/package.json) | 依賴套件配置 | 依賴項為 React 18、Vite、Lucide-react，**無任何第三方圖表庫** (如 Recharts/Chart.js)。依專案規則第 9 條「Do not install unnecessary packages」，雷達圖必須採純原生 SVG 實作。 |

---

## 二、後端 API 契約核對表 (Contract Alignment)

INT-007-B 已成功交付並通過獨立驗收之 3 個 REST 端點契約規格核對如下：

### 1. `GET /api/student/weakness-analysis` (全科分析與總覽)

- **認證需求：** `authenticateToken`, `requireStudent` (Cookie Session / Bearer Token)
- **IDOR 安全隔離：** 學生身分強制源自伺服器 JWT `req.user.id`，前端無需且不可在 query/body 帶入 `studentId`。
- **Response HTTP 200 結構：**
```typescript
interface WeaknessAnalysisResponse {
  success: true;
  data: {
    summary: {
      totalSubjects: number;        // 考科總數 (4)
      evaluatedSubjects: number;    // 已評估科目數 (CRITICAL + MODERATE + STEADY + EXCELLENT)
      criticalCount: number;        // 重度弱點數 (WI >= 65)
      moderateCount: number;        // 中度弱點數 (40 <= WI < 65)
      steadyCount: number;          // 穩步前進數 (20 <= WI < 40)
      masteryCount: number;         // 精通掌握數 (WI < 20)
      insufficientCount: number;    // 樣本不足數 (1 <= N < 5)
      noDataCount: number;          // 無作答數據 (N = 0)
      primaryFocusSubject: {        // 兩階段排序首位之核心關注考科
        id: string;
        code: string;               // e.g. "17300-01"
        name: string;               // e.g. "作業準備"
        status: WeaknessStatus;
        weaknessIndex: number;
        suggestedAction: SuggestedActionPayload | null;
      } | null;
      overallDiagnosisZh: string;   // 系統宏觀能力評價文字
      lastAnalyzedAt: string;       // ISO 8601 分析時間戳
    };
    subjects: SubjectDiagnosisDto[]; // 依兩階段排序之 4 大考科明細
  };
}
```

### 2. `GET /api/student/weakness-analysis/:subjectId` (單科快照明細)

- **Path 參數：** `subjectId` (UUID string)
- **Response HTTP 200 結構：**
```typescript
interface SubjectDiagnosisResponse {
  success: true;
  data: SubjectDiagnosisDto;
}
```

### 3. `POST /api/student/weakness-analysis/recalculate` (強制重新計算)

- **Request Body：** `{ "subjectId"?: string }` (選填，若無則重算全科)
- **防偽造中介層：** `rejectForgedOwnerFields(['id', 'userId', 'user'])`
- **Rate Limit 錯誤回應 (HTTP 429)：**
```json
{
  "success": false,
  "error": {
    "code": "TOO_MANY_REQUESTS",
    "message": "請勿頻繁觸發弱點診斷重算，冷卻時間剩餘 7 秒"
  }
}
```

### 4. 前後端相容性檢核結論
後端資料格式非常嚴整，所有數字皆經四捨五入（WI 取 1 位、AccuracyRate 取 3 位），JSON Payloads 皆具備安全防禦。前端可 100% 直連串接，**無需修改任何後端程式碼**。

---

## 三、前端組件與資料流規劃 (Architecture & Data Flow)

### 1. 組件樹階層規劃 (Component Hierarchy)

在 `frontend/src/components/` 規劃新增專屬模組資料夾 `weakness/`：

```
frontend/src/
├── components/
│   └── weakness/
│       ├── WeaknessRadarChart.tsx      # 原生 SVG 四軸能力雷達圖 (輕量無依賴)
│       ├── WeaknessSummaryBanner.tsx   # 宏觀診斷總覽橫幅 + 10s 冷卻重算按鈕
│       ├── WeaknessSubjectCard.tsx     # 單科弱點指數指標卡 (WI 評級、掌握度、錯題積壓)
│       ├── AdaptiveActionCard.tsx      # 個人化學習推薦閉環導引卡 (直接發起複習)
│       ├── WeaknessEmptyState.tsx      # 零作答資料 (NO_DATA) 與樣本不足導引視圖
│       └── WeaknessDetailModal.tsx     # (選用) 單科弱點與歷史水位彈窗
```

### 2. 資料流架構圖 (Mermaid Data Flow)

```mermaid
flowchart TD
    A["用戶進入 #progress 頁面"] --> B["LearningProgressPage useEffect"]
    B --> C["studentApi.getWeaknessAnalysis()"]
    C --> D{"檢查是否處於 Demo 模式?"}
    D -- 是 --> E["回傳 Mock 四科示範弱點資料"]
    D -- 否 --> F["HTTP GET /api/student/weakness-analysis"]
    F --> G{"API 回傳結果"}
    G -- 失敗 (401/500) --> H["觸發 ErrorBanner，提供重試按鈕"]
    G -- 成功 (200) --> I["更新 React State (summary, subjects)"]
    I --> J["WeaknessSummaryBanner 渲染宏觀進展"]
    I --> K["WeaknessRadarChart 繪製 SVG 四軸雷達"]
    I --> L["WeaknessSubjectCard 渲染 4 大考科指標"]
    I --> M["AdaptiveActionCard 推薦優先攻克路徑"]
    
    subgraph 重算流程 ["手動重新診斷閉環 (10s Cooldown)"]
        N["點擊『重新診斷』按鈕"] --> O{"冷卻計時中 (> 0s)?"}
        O -- 是 --> P["前端按鈕禁用，顯示倒數秒數"]
        O -- 否 --> Q["發送 POST /api/student/weakness-analysis/recalculate"]
        Q --> R{"後端回傳 429?"}
        R -- 是 --> S["解析錯誤訊息，同步剩餘冷卻秒數"]
        R -- 否 (200) --> T["更新快照資料，啟動 10 秒倒數計時器"]
    end
```

### 3. 原生 SVG 四軸雷達圖數學公式與渲染邏輯

不依賴外部龐大套件，採用高精度原生 SVG（直徑 300px，中心點 $(150, 150)$，最大半徑 $R = 100$px）：

- 四大考科軸向分布：
  - 軸 1（上方 $0^\circ$ / $-90^\circ$）：`17300-01` 作業準備
  - 軸 2（右方 $90^\circ$ / $0^\circ$）：`17300-02` 應用軟體安裝及使用
  - 軸 3（下方 $180^\circ$ / $90^\circ$）：`17300-03` 系統軟體安裝及使用
  - 軸 4（左方 $270^\circ$ / $180^\circ$）：`17300-04` 資訊及安全
- 坐標映射公式（以掌握度 $M \in [0.0, 1.0]$ 為軸距）：
  $$x_i = 150 + R \times M_i \times \cos(\theta_i)$$
  $$y_i = 150 + R \times M_i \times \sin(\theta_i)$$
- 視覺反饋：
  - 背景網格：繪製 25%、50%、75%、100% 四層同心菱形網格與十字軸線。
  - 多邊形填充：香檳金半透明漸層 (`rgba(189, 167, 126, 0.35)`)，搭配深藍石板邊框 (`#1E293B`)。
  - 數據頂點：標註各考科掌握度百分比，支援 Hover 互動 Tooltip。

---

## 四、UI 狀態與錯誤處理規格 (States & Error Handling)

| UI 狀態 | 觸發條件 | 視覺表現與行為規格 | 互動機制 |
|:---|:---|:---|:---|
| **Loading 載入中** | API 請求在途中 (`loading === true`) | 骨架屏（Skeleton Pulse）覆蓋雷達圖與卡片區域，展示「正在自資料庫同步最新弱點快照...」微文字。 | 按鈕全面禁用，避免重複點擊。 |
| **Fresh 正常新鮮** | `isFresh === true` 且資料完備 | 顯示完整雷達圖、4 科評級徽章、主推建議卡片。右上角顯示「資料已同步最新水位 (綠色圓點)」。 | 「重新診斷」按鈕可用。 |
| **Recalculating 運算中** | 使用者主動點擊重新計算 | 重新診斷按鈕轉為旋轉 Loader (`<RefreshCw className="animate-spin" />`)，卡片保持半透明蒙版。 | 按鈕鎖定，單飛防禦。 |
| **Cooldown 冷卻中** | 重算後 10 秒內或遭 429 攔截 | 按鈕顯示「重新診斷 (X秒)」，樣式轉為次要置灰。 | 內部啟動 `setInterval` 倒數計時，歸零後恢復。 |
| **NO_DATA 全無數據** | 4 個科目作答題數皆為 0 | 雷達圖顯示 4 個零點基準菱形，展示空狀態卡片，提示「尚未累積作答數據，立即從官方基礎題開始探索」。 | 提供「前往學科刷題」主按鈕，引導至第 1 題。 |
| **INSUFFICIENT 樣本不足** | 某科目作答數在 1～4 題之間 | 該科徽章顯示「樣本累積中」，標註「已完成 X/5 題，尚差 Y 題啟用深度診斷」，WI 強制標註為 `--`。 | 點擊卡片跳轉至該科專案題組。 |
| **Degraded 降級保護** | `isDegraded === true` (資料損毀或熔斷) | 顯示琥珀色警告橫幅「分析引擎處於防護降級狀態，呈現最後安全快照」，不阻斷使用者閱讀。 | 提供手動回報或離線練習導引。 |
| **Error 請求失敗** | 網路中斷或後端 500 錯誤 | 呈現紅色錯誤提示盒，明確顯示後端回傳之錯誤訊息。 | 提供「重新載入」重試按鈕。 |

---

## 五、安全與學生資料隔離檢查 (Security & Data Isolation)

1. **零 IDOR 洩漏可能：**
   - 前端發起請求時，嚴禁於 URL Query String 或 POST Body 夾帶 `userId` 或 `studentId`。
   - 所有前端 API 呼叫僅透過 HttpOnly Cookie 或授權 Header 由後端解析 `req.user.id`，杜絕任何竄改他人 ID 窺探弱點數據的攻擊面。
2. **Body 鍛造欄位防禦：**
   - 前端呼叫 `/recalculate` 時，Body 僅允許 `{ subjectId?: string }`，嚴禁傳送包含 `userId`、`roles`、`status` 等欄位，符合後端 `rejectForgedOwnerFields` 檢核。
3. **敏感資訊過濾：**
   - 前端 UI 僅展示診斷指標（數值、評級、建議文字），不輸出任何資料庫內部 SQL 錯誤、堆疊追蹤或環境配置。

---

## 六、響應式驗收規格 (RWD Acceptance Criteria)

依據專案規範與歷史稽核標準，必須通過 5 大典型裝置尺寸檢驗：

| 裝置類型 | 測試寬度 | 版面佈局規格 | 互動與元件細節要求 |
|:---|:---:|:---|:---|
| **Desktop 桌面大螢幕** | **1440px / 1920px** | 雙欄佈局（左欄 1.2fr：雷達圖 + 四科診斷卡；右欄 0.8fr：宏觀總覽 + 推薦學習閉環卡）。 | 間距遵循 `--space-6`，雷達圖直徑 300px，文字清晰對稱。 |
| **Laptop / Tablet 橫向** | **1024px ~ 1280px** | 維持雙欄佈局，左右欄比例動態調整為 1fr : 1fr。 | 卡片內 padding 自動收縮為 20px，保持圖表居中。 |
| **Tablet 直向平板** | **768px ~ 884px** | 自動斷點重排為**單欄垂直堆疊**（上方總覽橫幅 $\to$ 中間雷達圖 $\to$ 下方推薦卡與考科列表）。 | SVG 雷達圖透過 `viewBox` 自適應縮放，避免寬度破版。 |
| **Mobile 標準手機** | **375px ~ 430px** | 單欄緊湊流動佈局，考科卡片採垂直列表卡片呈現。 | 觸控目標高度 $\ge 44$px，按鈕文字與秒數清楚可讀。 |
| **Folded 摺疊外螢幕** | **280px ~ 344px** | 超窄極限佈局，雷達圖縮減邊界 padding，隱藏次要輔助說明微文字。 | 嚴禁出現水平滾動條（Horizontal Overflow），所有卡片內距緊湊化。 |

---

## 七、測試案例及驗收標準 (Test Plan & Acceptance Criteria)

### 1. 前端單元與整合測試案例規劃

| 案例代號 | 測試目標 | 模擬情境與輸入 | 預期斷言與驗收成果 |
|:---:|---|---|---|
| **FE-007C-01** | 雷達圖坐標轉換正確性 | 輸入 4 科掌握度分別為 `[1.0, 0.5, 0.0, 0.75]` | 原生 SVG `<polygon>` 之 `points` 坐標計算無 `NaN`，頂點位置嚴格吻合數學四軸。 |
| **FE-007C-02** | 評級狀態視覺樣式對應 | 輸入 4 組不同 `status`（CRITICAL、MODERATE、STEADY、EXCELLENT） | 徽章與進度條分別渲染對應色彩（琥珀紅、提示黃、穩健藍、精通金綠）。 |
| **FE-007C-03** | 10 秒重算防抖倒數計時 | 點擊「重新診斷」，成功觸發後立即模擬 5 秒後狀態 | 按鈕呈現禁用狀態，文字顯示「重新診斷 (5秒)」，10 秒後恢復為可用狀態。 |
| **FE-007C-04** | 後端 429 錯誤捕獲與同步 | 模擬後端回傳 HTTP 429 與剩餘 8 秒訊息 | 前端不崩潰，解析錯誤訊息並將按鈕鎖定為 8 秒倒數。 |
| **FE-007C-05** | 零作答資料 (NO_DATA) 視圖 | API 回傳 `totalSubjects=4, evaluatedSubjects=0, noDataCount=4` | 顯示原生空狀態組件，呈現「尚未累積作答數據」與導引練習按鈕。 |
| **FE-007C-06** | 樣本不足 (INSUFFICIENT) 視圖 | 科目 01 樣本數為 3 題 ($N_{att}=3$) | 卡片標記「樣本累積中 (3/5 題)」，弱點分數顯示 `--`，不誤判為精通或弱點。 |
| **FE-007C-07** | Demo 模式離線展示保證 | 在 `isDemoMode = true` 靜態環境下載入 | 順暢載入預設示範資料，雷達圖與卡片正常互動，零網路拋錯。 |
| **FE-007C-08** | TypeScript 編譯與打包驗證 | 執行 `npm --prefix frontend run build` | `tsc` 與 `vite build` 全程 Exit Code 0，無任何型別錯誤。 |

---

## 八、技術風險與未解決事項 (Technical Risks & Blockers)

1. **圖表依賴原則：**
   - 專案嚴格要求不隨意安裝套件。雖然社群常用 `recharts` 或 `chart.js`，但本次必須採原生 SVG 撰寫，實作者需確保 SVG 坐標計算與角度旋轉在各式瀏覽器（Safari、Chrome、Firefox）中的一致性。
2. **Demo 模式支援：**
   - CODE TO KNOW 包含 GitHub Pages 靜態示範模式。在正式實作時，必須於 `frontend/src/services/api.ts` 的 mock 回應中同步擴充 `getWeaknessAnalysis` 模擬數據，否則靜態展示將產生未捕獲例外。
3. **與現有進度條之視覺協調：**
   - 目前 `LearningProgressPage.tsx` 已有四科掌握度長條圖。INT-007-C 引入雷達圖後，需調整版面階層，避免「掌握度長條圖」與「弱點指數雷達圖」造成視覺資訊重複或互相競爭焦點。

---

## 九、實作工作拆分及依賴關係 (Work Breakdown & Dependencies)

建議正式獲得授權後，依以下 4 個 Sub-tasks 依序推展：

```
[Phase 1: API & 型別基礎建設] (0.3 人天)
  ├── 擴充 frontend/src/types/database-contracts.ts
  └── 擴充 frontend/src/services/api.ts (含 Demo Mock)
       ↓
[Phase 2: 原生 SVG 雷達圖與組件開發] (0.5 人天)
  ├── 撰寫 WeaknessRadarChart.tsx (原生 SVG 四軸)
  ├── 撰寫 WeaknessSubjectCard.tsx (色彩與徽章對應)
  └── 撰寫 AdaptiveActionCard.tsx (閉環行動卡)
       ↓
[Phase 3: 頁面整合與狀態機防抖] (0.4 人天)
  ├── 整合至 LearningProgressPage.tsx
  ├── 串接 10 秒冷卻倒數與 429 容錯處理
  └── 建立 NO_DATA 與 INSUFFICIENT_DATA 邊界狀態視圖
       ↓
[Phase 4: RWD 跨裝置測試與驗收] (0.3 人天)
  ├── 執行 280px ~ 1920px 響應式佈局驗收
  └── 執行 npm --prefix frontend run build
```
**預估總開發工作量：** 約 1.5 人天。

---

## 十、PO 實作授權確認欄位 (PO Authorization Gate)

依據專案治理要求，此欄位保留供 PO 簽核，在簽核前維持未授權狀態：

| 欄位名稱 | 狀態與紀錄 |
|:---|:---|
| **前置規格審查判定** | **PREPARATION COMPLETE (審查通過，規格已完備)** |
| **INT-007-C 實作授權狀態** | **`NOT AUTHORIZED` (保留待簽核)** |
| **PO 審核簽章** | `[ PENDING PO REVIEW ]` |
| **授權生效日期** | `[ UNSET ]` |
| **實作啟動許可** | **STRICTLY BLOCKED (未獲指令前嚴禁變更前端程式碼)** |

---
*報告完成日期：2026-11-26*  
*報告制定：CODE TO KNOW 核心技術架構小組*
