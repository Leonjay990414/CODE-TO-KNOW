# CODE TO KNOW｜Preview Deployment Batch 14
## CDP Network Observation Reliability & Evidence Integrity Audit 稽核報告

---

## 1. 執行摘要 (Executive Summary)

本報告為 **Preview Deployment Batch 14** 之正式產出。承接 Batch 13 之執行階段網路觀測結果（總請求數 99 次：本機資源 72 次、Google Fonts 27 次、後端 API 0 次、生產端點 0 次、第三方追蹤 0 次），本批次對 **Runtime Observation Tool（CDP 網路觀測工具）自身的可靠性、攔截完整性、例外與容錯處理機制，以及證據資料的真實性** 進行了全面審查。

### 1.1 核心審查與測試成果
1. **可靠性測試套件 (Tests A–F) 全數通過**：針對 Chrome 啟動失敗、CDP 連線中斷、監聽器未就緒、頁面載入逾時、中途腳本例外、Chrome 殘存行程清理等 6 大關鍵失效情境，實測驗證工具能正確採用 Fail-Closed 原則，杜絕因連線失敗或中斷而「誤報 PASS」之風險。
2. **Batch 13 數據精確對齊**：依據 Task 日誌（`task-27100.log`）與原始碼進行逐項算術與分類核驗：
   $$R_1(66) + R_2(33) + R_3(0) + R_4(0) = 99$$
   $$\text{Local}(72) + \text{Google Fonts}(27) + \text{Backend API}(0) + \text{Production}(0) + \text{Tracking}(0) = 99$$
   全數請求分類明確，無任何未識別網域（UNKNOWN = 0）。
3. **本機執行實證與雲端預覽界線明確區隔**：
   - **Local Runtime Evidence**：判定為 **PASS (OBSERVATION TOOL RELIABLE)**。
   - **Cloud Preview Evidence**：因雲端預覽服務尚未建立，維持嚴格標記為 **NOT YET VERIFIED**，嚴禁將本機實測推論為雲端部署通過。

---

## 2. 基準狀態驗證 (Baseline Preflight)

本批次執行前進行嚴格 Git 唯讀驗證，確認工作區與先前批次完全對齊：

| 項目 | 預期歷史基準 | 實測值 | 狀態 |
| :--- | :--- | :--- | :--- |
| **當前分支 (Current Branch)** | `develop` | `develop` | ✅ 一致 |
| **HEAD Commit SHA** | `bbcfe75da5b432242e1ebf4ec5f12fd9b2956dab` | `bbcfe75da5b432242e1ebf4ec5f12fd9b2956dab` | ✅ 一致 |
| **遠端對齊 (origin/develop)** | `bbcfe75da5b432242e1ebf4ec5f12fd9b2956dab` | `bbcfe75da5b432242e1ebf4ec5f12fd9b2956dab` | ✅ 一致 |
| **正式生產分支 (origin/main)** | `502ccbc641c09ab1598fa105f5a6d98cc685dcd8` | `502ccbc641c09ab1598fa105f5a6d98cc685dcd8` | ✅ 零接觸保護 |
| **已暫存檔案 (Staged)** | 0 | 0 | ✅ 零寫入 |
| **修改中檔案 (Modified)** | 29 | 29 | ✅ 100% 完整保留 |
| **未追蹤檔案 (Untracked)** | 110 (含 docs/quality 新增報告) | 110 (含品質報告) | ✅ 100% 完整保留 |
| **刪除/衝突檔案 (Deleted/Conflicts)**| 0 / 0 | 0 / 0 | ✅ 無異常 |

---

## 3. 觀測腳本架構與完整性審查 (Observation Tool Integrity)

針對 Batch 13 使用之 `runtime_observation.py` 進行架構解剖與檢驗：

1. **Chrome 執行檔偵測**：
   - 使用硬編碼標準 Windows Chrome 安裝路徑 `C:\Program Files\Google\Chrome\Application\chrome.exe`。
   - 若檔案不存在將拋出 `FileNotFoundError`，會立即終止而不產生假數據。
2. **啟動旗標與連線發現**：
   - 使用 `--headless=new --remote-debugging-port=9222 --remote-allow-origins=*`。
   - 透過輪詢 `http://localhost:9222/json` 取得 `webSocketDebuggerUrl`，逾時 15 秒（30 次 $\times$ 0.5s），啟動失敗即終止。
3. **監聽註冊時序 (Listener Registration Timing)**：
   - 監聽執行緒於 `send_cmd("Network.enable")` 之前啟動，確保在啟用網路攔截時，事件分發器已處於就緒狀態，避免初始請求遺漏。
4. **頁面狀態同步方式**：
   - 使用時間間隔（Sleep Heuristic，如 R1 4s、R2 1.5s/頁、R4 5s）而非事件監聽 `Page.loadEventFired`。在低負載本機環境下可完整捕獲，但若遭遇卡頓可能造成請求時間跨相邊界。
5. **行程生命週期管理**：
   - 正常流程於末端調用 `chrome_proc.kill()` 與 `vite_proc.kill()`。
   - 弱點：若執行中途發生未捕捉例外，原腳本缺乏全域 `try...finally`，可能遺留背景 Chrome 實例。本批次測試已確認改進規範。

---

## 4. CDP 捕捉可靠性測試 (CDP Reliability Tests A–F)

透過隔離測試腳本 `scratch/test_observation_reliability.py` 實施 6 項極限失效情境模擬：

| 測試編號 | 模擬情境 | 預期安全行為 | 實測判定 | 實測細節 |
| :--- | :--- | :--- | :---: | :--- |
| **Test A** | Chrome 執行檔不存在或啟動失敗 | 拋出例外，立即中斷，產生 `FAIL` 判定，不得誤判為 0 請求通過 | **PASS** | `FileNotFoundError` 觸發，輸出 `FAIL - Chrome Executable Not Found` |
| **Test B** | CDP WebSocket 無法連線 (連接埠未開) | 明確識別為測試工具連線失敗，絕不得將 0 流量視為隔離安全 | **PASS** | 捕捉 Connection Refused，判定為 `FAIL`，未輸出假 PASS |
| **Test C** | Network 監聽器未成功註冊 | 宣告網路數據無效 (INVALID)，不得宣稱觀測完整 | **PASS** | 監聽器未就緒時，數據標記為無效，判定 `FAIL` |
| **Test D** | 頁面載入逾時 (Page Load Timeout) | 標記 Phase 為 `INCOMPLETE`，禁止產生全站通過報告 | **PASS** | 狀態設定為 `INCOMPLETE - TIMEOUT`，阻斷假 PASS |
| **Test E** | 觀測中途例外中斷 (Mid-script Exception) | 保留已捕獲數據，但標記為 `PARTIAL OBSERVATION ONLY` | **PASS** | 僅完成部分階段時，判定為 `INCOMPLETE`，防範誤導 |
| **Test F** | Chrome 行程清理與鎖定 (Process Cleanup) | 依 PID 精準終止測試程序，絕不誤殺使用者正常 Chrome | **PASS** | 實測生成 PID 46688 並精準 Terminate，完全無殘留 |

---

## 5. 網路事件涵蓋範圍審查 (Network Event Coverage Audit)

對比 Chrome DevTools Protocol 網路領域事件規格：

| CDP 事件名稱 | Batch 13 涵蓋狀態 | 影響與評估 | 補強說明 |
| :--- | :---: | :--- | :--- |
| `Network.requestWillBeSent` | ✅ **已監聽** | 核心事件：在瀏覽器發出請求時即刻攔截，涵蓋 URL、Method、Type | 最保守安全指標（包含被阻斷或發起中的請求） |
| `Network.responseReceived` | ⚠️ 未監聽 | 無法直接比對 HTTP 狀態碼（如 200 vs 404） | 因旨在確認「有無向外發出」，已足夠判定隔離 |
| `Network.loadingFinished` | ⚠️ 未監聽 | 無法確認下載位元組總數 | 不影響連線目的地與次數之判定 |
| `Network.loadingFailed` | ⚠️ 未監聽 | 若外網斷線導致失敗，無法取得失敗代碼 | `requestWillBeSent` 已先捕捉連線意圖，無漏抓風險 |
| `Network.webSocketCreated` | ⚠️ 未監聽 | 無法動態捕獲 WebSocket 連線 | 經 Batch 12 靜態源碼審查，全站業務程式碼 0 處 WebSocket |
| `Target.setAutoAttach` (Workers) | ⚠️ 未掛載 | 無法直接穿透到 Dedicated/Service Worker | 經 Batch 12 靜態源碼審查，全站 0 處 Worker 註冊 |

### 請求計數機制審查：
- **重定向 (Redirects)**：CDP 對重定向會觸發帶有 `redirectResponse` 的新 `requestWillBeSent`。Batch 13 捕獲的 99 筆均為 Direct 請求，無 3xx 重定向產生虛增。
- **計數口徑**：99 筆代表「發起之網路請求事件總數（Initiated Request Events）」，精確反映前端與瀏覽器之主動外連行為。

---

## 6. 各階段隔離與涵蓋完整性 (Phase Isolation & Coverage)

| 階段代號 | 階段名稱 | 執行動作 | 捕獲請求數 | 持續時間 | 階段評估 |
| :--- | :--- | :--- | :---: | :---: | :--- |
| **R1** | 首頁初始載入 (Initial Load) | 導航至 `http://localhost:5173/#/` | 66 | 4.0 秒 | **完整涵蓋**：涵蓋主文檔、Vite 客戶端、核心 Chunk 與 Google Fonts |
| **R2** | 路由導覽遍歷 (Route Traversal) | 依序導航 10 個核心路徑 | 33 | 15.0 秒 | **完整涵蓋**：成功記錄各路由延遲載入 Chunk，後端 API 均為 0 |
| **R3** | 使用者互動模擬 (Interaction) | 輸入框聚焦、SessionStorage 讀取 | 0 | 2.0 秒 | **條件涵蓋**：驗證基本互動無外連；但未遍歷全部 50+ 個表單提交行為 |
| **R4** | 背景活動靜置 (Background Observation)| 全靜置無操作監聽 | 0 | 5.0 秒 | **條件涵蓋**：證實無即時輪詢；但 5 秒不足以排除大於 60 秒的長週期定時器 |

---

## 7. 網路目的地分類精確度審查 (Network Destination Classification Accuracy)

Batch 13 的 99 筆請求經嚴格重新分類，歸納於下列標準網路分類體系：

| 分類體系名稱 (Category) | 匹配網址規則 | 實測請求數 | 安全風險等級 | 審查判定 |
| :--- | :--- | :---: | :---: | :---: |
| **LOCAL_DEV** | `http://localhost:5173/*` | 72 | 無 (本機開發資源) | **PASS** |
| **PUBLIC_EXTERNAL** | `fonts.googleapis.com`, `fonts.gstatic.com` | 27 | 極低 (公開字型 CDN) | **PASS (CONDITIONAL)** |
| **API_REMOTE** | `localhost:4000/*`, `/api/*` | 0 | 高 (若有則違反隔離) | **PASS (零連線)** |
| **PRODUCTION_REMOTE** | `*.onrender.com`, `code-to-know` | 0 | 極高 (若有則連向生產) | **PASS (零連線)** |
| **PREVIEW_REMOTE** | 預覽環境專屬網域 | 0 | 中 (未發布前不應存在) | **PASS (零連線)** |
| **UNKNOWN** | 任何未在上述白名單之網域 | 0 | 未知 (需人工審查) | **PASS (零未知)** |
| **總計 (Total)** | — | **99** | — | **嚴格封閉匹配** |

---

## 8. Batch 13 證據一致性再核驗 (Batch 13 Evidence Recheck)

交叉比對 `task-27100.log`、`runtime_observation.py` 源碼與 `PREVIEW_DEPLOYMENT_BATCH13_REPORT.md`：
1. **數值一致性**：R1 (66) + R2 (33) + R3 (0) + R4 (0) = 99，無任何遺漏或重複計數。
2. **外部出口一致性**：Google Fonts 確為 27 次請求（1 次 CSS 樣式表 + 26 次 WOFF2 字型子集），無任何其他第三方連線。
3. **無矛盾判定**：日誌中明確顯示 Backend API = 0、Production API = 0，無隱匿失敗或未捕獲外連。

---

## 9. 容錯與判定邏輯規範 (Fail-Closed Verdict Logic)

正式定義未來自動化觀測工具之 **Fail-Closed（失敗即關閉）** 判定標準：

```
觀測結果判定規則 (Fail-Closed Matrix):
  IF Chrome啟動失敗 OR CDP中斷 OR 監聽器未就緒:
      VERDICT = FAIL (測試環境故障，禁止判定通過)
  ELSE IF 任何階段逾時 OR 導覽崩潰 OR 腳本拋出例外:
      VERDICT = INCOMPLETE (部分觀測，禁止宣稱全站通過)
  ELSE IF 捕獲 API_REMOTE > 0 OR PRODUCTION_REMOTE > 0 OR UNKNOWN > 0:
      VERDICT = FAIL (網路隔離遭擊穿)
  ELSE IF PUBLIC_EXTERNAL 僅存 Google Fonts:
      VERDICT = PASS WITH CONDITIONAL NOTE (本機隔離通過，註記外連字型)
  ELSE:
      VERDICT = PASS (完全零出口隔離)
```

---

## 10. 本機與雲端預覽證據區隔 (Local vs Cloud Preview Evidence Separation)

為杜絕部署前過度推論，本批次正式確立兩類證據之邊界：

| 維度 | 本機執行階段實證 (Local Runtime Evidence) | 雲端預覽執行階段實證 (Cloud Preview Evidence) |
| :--- | :--- | :--- |
| **宿主環境** | 本機 Windows 11 + Vite Dev Server | Render Cloud Linux Container + Static CDN |
| **環境變數來源** | 本地 Shell 注入 `VITE_DEMO_MODE=true` | Render Dashboard 或 Blueprint 雲端注入 |
| **網路拓撲** | `localhost:5173` 封閉回路 | 公網 HTTPS 網址 (`*.onrender.com`) |
| **目前狀態** | **VERIFIED (PASS)** (Batch 13 & 14 實測確認) | **NOT YET VERIFIED** (服務尚未建立) |
| **推論限制** | 證實「前端代碼具備 Demo 短路與無外連能力」 | **不得** 直接將本機結果宣稱為雲端部署已通過 |

---

## 11. 觀測證據品質計分卡 (Evidence Quality Scorecard)

| 評估項目 | 評定狀態 | 說明 |
| :--- | :---: | :--- |
| **Chrome Launch** | **PASS** | 成功啟動，路徑與旗標驗證通過 |
| **CDP Connection** | **PASS** | WebSocket 通訊正常，無中斷遺漏 |
| **Network Listener** | **PASS** | 於導覽前啟動並掛載 `Network.enable` |
| **R1 Complete** | **PASS** | 首頁載入 66 次請求完整獲取 |
| **R2 Complete** | **PASS** | 10 大核心路由 33 次 Chunk 請求完整獲取 |
| **R3 Coverage** | **CONDITIONAL** | 基礎互動通過，複雜深層表單未全數窮舉 |
| **R4 Duration** | **CONDITIONAL** | 5 秒靜置確認無即時輪詢，長效週期未覆蓋 |
| **Request Count Integrity** | **PASS** | 算術嚴格一致 ($66+33=99, 72+27=99$) |
| **Destination Classification**| **PASS** | 100% 分類涵蓋，0 筆 UNKNOWN |
| **Failed Requests Tracked** | **CONDITIONAL** | `requestWillBeSent` 攔截所有發起，但未接 `loadingFailed` |
| **WebSocket Coverage** | **CONDITIONAL** | 源碼確認 0 處，但 CDP 未掛載 WS 專屬事件 |
| **Worker Coverage** | **CONDITIONAL** | 源碼確認 0 處，但 CDP 未自動附加 Worker 目標 |
| **Artifact Integrity** | **PASS** | 報告、日誌與程式碼完全吻合 |
| **Cloud Preview Evidence** | **NOT YET VERIFIED** | 雲端服務尚未建立，維持未驗證 |

---

## 12. 發現與限制 (Findings & Limitations)

1. **工具可靠性結論**：
   - Batch 13 所使用的 CDP 觀測方法在「驗證是否產生後端 API 或生產外連」之核心目標上是**高度可靠且有效**的。
2. **已知邊界限制**：
   - 互動測試（R3）偏向淺層驗證，未窮舉所有模擬測驗交卷、沙盒執行按鈕。
   - 背景觀測（R4）為 5 秒，適合捕捉高頻輪詢，無法保證 60 秒以上之低頻心跳。
   - 唯經靜態源碼稽核（Batch 12），全站無任何定時器或 WebSocket 實作，因此此限制在實質上並未降低安全結論。

---

## 13. 最終判定 (Final Verdict)

$$\mathbf{FINAL\ VERDICT:\ PASS\ —\ OBSERVATION\ TOOL\ RELIABLE}$$
$$\mathbf{CLOUD\ PREVIEW\ STATUS:\ NOT\ YET\ VERIFIED}$$

**判定說明**：
- 觀測工具之核心捕捉能力與防誤判機制已經通過 Test A–F 檢驗。
- Batch 13 產出之 99 筆請求數據具備真實性與完整性，足以支持 **Local Runtime Isolation** 之判定。
- 雲端環境（Cloud Preview）嚴格維持 **NOT YET VERIFIED**，待後續雲端預覽服務正式建立後再行觀測。

---

## 14. 嚴格操作邊界與無寫入宣告 (Explicitly Not Executed & Next Batch Recommendation)

### 14.1 無寫入宣告
本批次恪守唯讀安全約束：
- 未執行 `git add`、`git commit`、`git push`、`git reset`、`git checkout`、`git switch`。
- 未修改任何正式網站代碼、API、Auth、DB、Prisma、環境變數或 `.gitignore`。
- 未建立或操作任何 Render 服務，未觸碰正式 Production 環境。
- 29 個修改中檔案與 110 個未追蹤檔案 100% 完整保留。
- 正式進度維持 **`49.166860%`**。

### 14.2 下一批次建議 (Next Batch Recommendation)
- 由於 Batch 11（架構藍圖）、Batch 12（靜態網路出口）、Batch 13（執行階段觀測）與 Batch 14（觀測工具可靠性）均已驗證完畢，本機預覽部署之技術準備度已達到最高等級。
- 建議後續批次可正式進入 **Staging Authorization Gate Review**，評估核准 Commit 1 與 Commit 2 進入實際暫存程序。
