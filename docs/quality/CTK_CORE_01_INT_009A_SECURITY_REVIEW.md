# CTK-CORE-01｜INT-009-A 術科沙盒自動評測安全隔離與濫用防護審查報告
## Sandbox Code Execution Security Review & Threat Mitigation Architecture (R2.1 Revision)

**任務代號：** `CTK-CORE-01-INT-009-A-SECURITY`  
**所屬批次：** `INT-009` (術科沙盒自動評測與 DOM 檢驗規格設計)  
**修訂版本：** `R2.1` (最終安全措辭、執行緒邊界與 postMessage 防護補正)  
**審查日期：** 2026-11-29  
**安全等級：** HIGH (涉及未信任使用者前端代碼之求值與解析)  
**核心修訂：** 誠實界定同步死迴圈對單執行緒之阻塞事實、校正 iframe 銷毀定位為資源清理措施、明訂第一階段僅採 DOMParser 靜態檢驗、嚴格約束 postMessage 多重驗證防線與資料最小化原則、消除絕對化安全措辭。

---

## 一、威脅建模與攻擊面分析 (Threat Modeling)

學生在術科沙盒中自由編輯 HTML、CSS 與 JavaScript，若缺乏嚴密隔離，面臨五大威脅：

1. **跨站腳本與憑證外洩 (XSS & Credential Theft)**：
   - 惡意代碼嘗試讀取主應用的 `document.cookie`、`localStorage`、`sessionStorage`（含使用者身分 Token）。
2. **頂層導覽劫持 (Top-Level Navigation Hijacking)**：
   - 惡意代碼使用 `window.top.location = '...'` 將整個平台轉址至釣魚網站。
3. **客戶端執行緒資源消耗 (Client-side Thread Starvation / DoS)**：
   - 寫入同步死迴圈 (`while(true){}`) 霸佔渲染執行緒，導致瀏覽器分頁凍結無回應。
4. **非預期外部連線與資料外洩 (Unauthorized Exfiltration)**：
   - 透過 `fetch()`、`XMLHttpRequest`、WebSocket 或 `<img src="...">` 向外部傳遞資訊。
5. **評測作弊與偽造 (Evaluation Tampering)**：
   - 偽造 `postMessage` 事件向主應用發送假造的 `ALL_PASSED` 報告。

---

## 二、沙盒隔離能力與真實極限（誠實局限性披露）

### 1. Iframe Sandbox 的防護能力
在 `<iframe>` 設置：
```html
<iframe sandbox="allow-scripts" srcdoc="..." />
```
- **嚴格分離 `allow-scripts` 與 `allow-same-origin`**：
  - **嚴格禁止開啟 `allow-same-origin`**。
  - 沙盒來源被強制設為 `null`（Opaque Origin），瀏覽器同源政策（SOP）禁止沙盒存取主頁面的 DOM、Cookie、LocalStorage 或 IndexedDB。
  - 沙盒內腳本無法存取 `window.parent.document`，若嘗試存取將由瀏覽器直接拋出 `SecurityError`。
- **導覽阻斷**：
  - 未設定 `allow-top-navigation`，沙盒內任何試圖修改 `window.top.location` 的行為均被瀏覽器核心直接阻斷。

### 2. 同步死迴圈與單執行緒真實邊界 (TASK-01 核心修訂)
- **非獨立作業系統程序隔離**：
  - **瀏覽器 Iframe Sandbox 絕不等同於獨立 OS 程序隔離（如 Docker 容器、gVisor 或獨立 VM）**。
  - 在現代瀏覽器中，同一個分頁（Tab）下的 Iframe 與父頁面通常共享同一個渲染行程（Renderer Process）與單一 JavaScript 事件循環（Event Loop）。
- **同步死迴圈之致命阻塞事實**：
  - 若學生代碼中包含**同步無窮迴圈**（如 `while(true){}` 或深層同步遞迴），該迴圈將持續霸佔 JavaScript 執行緒。
  - **父頁面計時器失效風險**：由於主執行緒被完全阻塞，父頁面的計時器（`setTimeout` / `setInterval`）**可能無法準時執行，甚至完全失去執行機會（Thread Starvation）**，直到瀏覽器核心偵測到長任務並彈出「網頁沒有回應」對話框。
  - **`iframe.remove()` 的真實定位**：
    - **絕對不能宣稱 `iframe.remove()` 保證能中斷同步死迴圈**！
    - 當同步死迴圈正在執行時，父頁面的 JavaScript 根本無法獲得控制權來執行 `iframe.remove()`；即使計時器在非同步空檔被觸發，將 iframe 節點從 DOM 樹移除僅屬於**瀏覽器資源清理措施**，並非作業系統層級的搶佔式行程終止（Preemptive Process Kill）。
- **第一階段主要評測策略：DOMParser 靜態檢驗優先**：
  - 鑑於上述執行緒阻塞極限，**第一階段（Stateless MVP）正式評測主要採用 `DOMParser` 進行靜態 HTML/CSS 特徵解析**。
  - **在尚未建立真正具備搶佔中斷能力之獨立執行環境（如 Web Worker 配備強制終止 `worker.terminate()`，或後端隔離沙盒容器）前，系統不支援需要執行不可信任同步腳本的正式評測**！

---

## 三、Parent <-> Iframe 通訊安全與 DOMParser 限制 (TASK-03 核心修訂)

### 1. `event.origin === "null"` 的安全局限與多重驗證原則
- **`origin === "null"` 絕不可單獨作為信任依據**：
  - 在瀏覽器規範中，任何設定了 `sandbox`（且無 `allow-same-origin`）的 Iframe、透過 `data:` 協定載入的頁面，其來源均會回傳字串 `"null"`。
  - 因此，網頁中若存在其他受限元件或第三方腳本，其發出的 postMessage 之 `event.origin` 同樣為 `"null"`。**單獨檢查 `event.origin === "null"` 無法證明訊息必定來自受信任的評測沙盒**！
- **四道聯合強檢驗防線**：
  Parent 接收訊息時，必須**同時滿足**以下四項條件，缺一不可：
  1. **Source 強實體參照比對**：
     ```typescript
     if (event.source !== sandboxIframe.contentWindow) {
       return; // 嚴格拒絕非當前沙盒實體之訊息
     }
     ```
  2. **單次不可預測 Nonce (`evaluationRunId`) 驗證**：
     - 每次點擊評測由父視窗生成隨機 UUID：`const currentRunId = crypto.randomUUID()`。
     - 訊息 Payload 必須攜帶相同的 `evaluationRunId`。
     - 評測生命週期結束（完成或中斷）後，該 RunId 立即註銷作廢，舊訊息一律拋棄。
  3. **評測生命週期狀態驗證**：
     - 僅在主應用處於 `EVALUATING` 狀態時才接收訊息，其他狀態（如 `DRAFT`, `COMPLETED`, `ABORTED`）一律忽略。
  4. **Payload 結構白名單與長度上限校驗**：
     - 訊息必須符合嚴格的 TypeScript / Zod Schema（僅允許包含合法的布林、分數與診斷文字）。
     - Payload 總長度限制在 2MB 以內，防範大量記憶體灌爆攻擊。

### 2. 向 Opaque Origin 發送訊息之 `targetOrigin: "*"` 條件與資料最小化
- **使用條件**：向無 `allow-same-origin` 之沙盒發送 postMessage 時，因沙盒為 Opaque Origin，指定非 `*` 之目標來源可能導致瀏覽器拋出語法例外。因此允許使用 `targetOrigin = "*"`。
- **資料最小化原則 (Data Minimization)**：
  - 父頁面傳入沙盒的資料，**嚴格限定僅包含當前題組的靜態測試規則定義與不可變代碼快照**。
  - **絕對嚴禁夾帶任何使用者身分識別、Token、Cookie、API Key 或環境機密**。
  - 即使訊息遭廣播攔截，攻擊者亦無法獲取任何敏感隱私資訊。

### 3. DOMParser 解析器之資源限制
雖然 `DOMParser` 不執行 JavaScript 腳本，但惡意代碼仍可能透過超大型 HTML 或深層巢狀標籤引發記憶體與 CPU 消耗：
1. **輸入大小限制**：前端在呼叫 `DOMParser.parseFromString()` 前，強制檢查代碼字串長度，上限為 2MB。超過大小直接判定為 `INSUFFICIENT_DATA` 或格式異常，拒絕解析。
2. **解析頻率節流 (Throttle)**：連續評測請求之間設置至少 500ms 節流閥，防止高頻重複解析造成瀏覽器卡頓。
3. **正規式防範災難性回溯 (ReDoS)**：所有靜態檢核的 Regex 規則必須為線性複雜度 $O(N)$，嚴禁使用帶有巢狀貪婪量詞之複雜正則，防範 CPU 回溯耗竭。

---

## 四、超時中斷與沙盒資源清理程序 (Cleanup Protocol)

當評測流程逾時、使用者點擊取消或發生異常時，執行標準清理作業：

```typescript
function cleanupSandboxResources(
  iframe: HTMLIFrameElement,
  timerId: NodeJS.Timeout | number,
  messageHandler: (event: MessageEvent) => void,
  blobUrl?: string
) {
  // 1. 清除計時器
  clearTimeout(timerId);

  // 2. 移除全域 postMessage 監聽器，防止非同步訊息殘留污染
  window.removeEventListener('message', messageHandler);

  // 3. 資源清理：將 iframe 導向空頁並從 DOM 樹移除
  // 注意：此為資源釋放措施，無法搶佔式中斷已鎖死之同步死迴圈
  try {
    iframe.src = 'about:blank';
    if (iframe.parentNode) {
      iframe.parentNode.removeChild(iframe);
    }
  } catch (err) {
    // 忽略切斷時可能的例外
  }

  // 4. 撤銷 Object URL，釋放記憶體
  if (blobUrl) {
    URL.revokeObjectURL(blobUrl);
  }

  // 5. 註銷當次 evaluationRunId
}
```

---

## 五、安全審查結論

- **架構安全性判定：`APPROVED WITH BOUNDARIES (R2.1 REVISED)`**  
  第一階段評測以 `DOMParser` 靜態檢驗為主，完全規避主執行緒死迴圈風險；跨視窗通訊具備四重檢核防線與資料最小化保證；沙盒資源管理具備規範化清理程序。
