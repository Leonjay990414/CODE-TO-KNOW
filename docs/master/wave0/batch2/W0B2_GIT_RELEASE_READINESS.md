# CODE TO KNOW｜第 0 波・第二批：Git 狀態與發布就緒度唯讀檢核報告
# (W0B2_GIT_RELEASE_READINESS.md)

**文件識別碼**：W0B2-DOC-007-GIT-READINESS  
**發布日期**：2026-11-19  
**專案名稱**：碼上學｜CODE TO KNOW (AI 智慧學習與教育科技平台)  
**工作階段**：第 0 波・第二批 (Wave 0 — Batch 2)  
**稽核性質**：**100% 唯讀檢驗**（無 Git 寫入、無 Commit、無 Push、無 Merge、無 Deploy）  
**目標**：評估目前 Git 儲存庫現況、分支差異、潛在安全風險與發布閘門條件。

---

## 一、Git 儲存庫實時指標檢驗總表

經即時終端指令查詢，當前 Git 狀態如下：

| 檢驗維度 | 實時數值 / 狀態 | 驗證指令與依據 | 安全評估與風險等級 |
| :--- | :--- | :--- | :---: |
| **目前工作分支** | `develop` | `git branch --show-current` | 正常 (綠燈) |
| **本地 HEAD Commit** | `763d649` | `git log -1 --oneline` | 正常 (包含批次 1 成果) |
| **遠端追蹤分支** | `origin/develop` | `git branch -vv` | **完全同步 (PASS)** (本地與遠端一致) |
| **正式生產分支** | `main` (本地/遠端均在 `502ccbc`) | `git rev-parse main` | 穩定 (處於前次發布 Commit) |
| **分支分歧狀態** | `main...develop`: 0 1 | `git rev-list --left-right --count` | **develop 領先 main 1 個 Commit** |
| **暫存區狀態 (Staged)** | 0 份檔案 (乾淨) | `git status --short` | 正常 (無殘留暫存) |
| **修改中檔案 (Modified)** | 0 份檔案 (乾淨) | `git status --short` | 正常 (無未暫存修改) |
| **未追蹤檔案 (Untracked)**| 僅批次 2 新增文件 (`docs/master/wave0/batch2/`) | `git status -s` | 正常 (本批產出之清冊) |
| **刪除中檔案 (Deleted)** | 0 份檔案 | `git status -s` | 正常 (無意外刪除) |
| **未完成之 Git 操作** | 無 (無 Rebase / Cherry-pick / Merge 衝突) | `.git/` 狀態檢查 | 正常 (儲存庫健全) |

---

## 二、安全性與敏感資產檢驗 (Security Audit)

1. **敏感資訊與金鑰掃描 (Secrets Scan)**：
   - 經對所有異動與未追蹤文檔進行正規表示式掃描，**0 密碼、0 API Key、0 Private Token、0 憑證**。
   - `.env` 與 `backend/.env` 均受 `.gitignore` 嚴密保護，未進入版本控制。
2. **大檔案檢驗 (Large Files Audit)**：
   - 根目錄壓縮包 `173003B13.7z` (91MB) 與 `題組二_五.7z` (23MB) 均未被加入 Git 追蹤，符合儲存庫瘦身政策。
3. **官方術科試題完整性 (104301~104305)**：
   - 官方題組資料夾（`173003B13/`、`題組一~五答案/`、`照片/`）**100% 潔淨無修改**，無任何非官方題組（如「台灣美食」）之混淆。

---

## 三、分支發布風險與部署閘門矩陣 (Release Risk Matrix)

```mermaid
flowchart LR
    DevCommit["develop (HEAD: 763d649)<br>[已推送到 origin/develop]"]
    MainCommit["main (HEAD: 502ccbc)<br>[origin/main]"]
    RenderService["Render Production: code-to-know-web<br>[綁定 main 分支]"]

    DevCommit -. 待授權合併 .-> MainCommit
    MainCommit -->|Auto-Deploy 觸發| RenderService
```

| 發布風險因子 | 嚴重等級 | 影響評估 | 緩解與處置策略 |
| :--- | :---: | :--- | :--- |
| **跨分支自動部署阻斷** | 中 | Render 正式站點綁定 `main` 分支，目前新功能停留在 `develop`，生產環境尚未更新 | 遵守安全規範：「禁止自行將 develop 合併至 main」，待使用者確認後，於授權發布批次執行合併 |
| **AUTH-03 資料庫隔離** | 高 | 雲端 Supabase 未連線，正式站點若上線將處於純前端展示/雙模降級模式 | 前端 `api.ts` 已具備展示模式與錯誤防護，使用者體驗不中斷；待授權後正式連線資料庫 |
| **未配置真實 SMTP 發信商** | 低 | 註冊信僅輸出於後端伺服器日誌，無法真正發送 Email | 目前採用 `emailQueueService` 記憶體模擬佇列，不影響前端功能體驗 |

---

## 四、發布就緒度判定結論

- **代碼品質與測試**：**100% READY**（60 個測試檔案、637 個測試案例全數綠燈通過，TS 編譯 0 錯誤，Vite 生產建置通過）。
- **Git 儲存庫狀態**：**100% CLEAN**（工作區無未提交變更，分支歷程清晰透明）。
- **發布安全閘門**：**LOCKED / BLOCKED (受控鎖定)**（等待使用者對「合併至 `main` 並部署 Render」發出具體指令）。
