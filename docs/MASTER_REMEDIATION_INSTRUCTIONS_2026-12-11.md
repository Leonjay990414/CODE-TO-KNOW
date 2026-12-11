# CODE TO KNOW｜179–188 全站修補與驗收總指令

日期：2026-12-11
目的：將《網站架構完整指南》179–188 對話中的網站、資料庫、API、PDF、帳號、手機版及 DIGITAL ARCHIPELAGO 待辦整合為單一工作指令。

## 執行總則

在 CODE TO KNOW 專案根目錄工作。先讀 `AGENTS.md`、相關設計文件、Git 狀態和既有差異；保留既有修改，不覆蓋或清理其他人的工作。只在本機、`develop` 及 Staging 工作。不得連線、修改、遷移、部署或合併到 Production；不得刪除、重置或清空任何資料。Email 與 Google Apps Script（GAS）不在本輪執行範圍。

將每項結果標成 `PASS`、`FAIL`、`BLOCKED` 或 `NOT RUN`，並附上命令、測試輸出、檔案及環境證據。只有實際驗證成功才能標 `PASS`。不得把規格文件、舊報告或單元測試冒充目前 Staging／真機的驗收結果。

資料庫修改前先確認目標環境、資料影響、可逆性、已驗證備份及回復步驟。若任一項不清楚，停止該項寫入工作，先完成不會改資料的檢查並標示阻塞原因。不得在文件、終端輸出、Git 或前端暴露密碼、Token、Cookie、連線字串或 API Key。

## 工作範圍與驗收清單

### 本機服務、PostgreSQL、Prisma 與資料 API

- 確認本機前端、後端、Docker PostgreSQL、連接埠、環境變數名稱及前後端 API base URL；只檢查機密是否存在，不輸出其值。
- 驗證 Docker PostgreSQL 使用持久化 volume。以專用測試資料做可逆讀寫及容器重啟前後比對；不得碰真實使用者資料或使用破壞性重置命令。
- 執行 Prisma schema 驗證、migration 清單與 schema 差異檢查。不得用 `db push` 或重置取代核准的 migration 流程。
- 檢查一般網站 API 與遊戲相關 API 的讀寫、輸入驗證、登入授權、資料隔離、併發寫入、錯誤回應及日誌脫敏；新增最小必要回歸測試。
- Staging 只做核准且有備份／回復計畫的操作。驗證 API health、資料庫連線與端到端讀寫；不能連線就標 `BLOCKED`，不得宣稱部署健康。

推薦本機唯讀或低風險檢查命令（依專案 package scripts 調整）：

```powershell
git status --short --branch
git diff --check
Push-Location backend
npm run build
npx prisma validate --schema prisma/schema.prisma
npm run test:offline
$testExit = $LASTEXITCODE
Pop-Location
if ($testExit -ne 0) { exit $testExit }
npm --prefix frontend run build
```

資料庫整合測試僅可連到隔離的本機測試資料庫，先核對 `TEST_DATABASE_URL` 指向 `code_to_know_test`；未確認時不得執行資料庫測試或 seed。

### 教師出卷 PDF 繁體中文亂碼

- 從教師實際出卷與下載流程產生學生版和教師版 PDF，涵蓋繁體中文、全形標點、英文、數字、多頁、長題幹與答案解析。
- 驗證字型嵌入、`ToUnicode` 對照、文字擷取結果與每頁視覺呈現；至少在一個 PDF 閱讀器檢查實際產物。只檢查 PDF 二進位字串不足以判定完成。
- 修復確認的字型、編碼、換行、頁首頁尾或下載回應缺陷，補上能重現原問題的測試與操作文件。

### 帳號、密碼、角色及 Staging 管理員登入

- 檢查登入、登出、Session／Cookie、CSRF、密碼雜湊、密碼變更／重設、鎖定及錯誤處理；測試 STUDENT、TEACHER、ADMIN、PLATFORM_ADMIN、SYSTEM_OPERATOR 權限邊界及防止自我提權。
- Staging 管理員重設腳本只有在確認目標為 Staging、確認資料庫備份與作用範圍、以安全隱藏輸入提供臨時密碼後才可執行。保留帳號及角色、撤銷舊 Session、記錄脫敏稽核事件，首次登入後要求更換密碼。
- 不建立公開重設端點、不略過信箱或密碼驗證、不將密碼放入命令列、聊天、文件或 Git。完成後實際登入 Staging 並測試後台權限；無法執行就明確列阻塞原因。

### 全站手機與平板版面

- 對首頁、登入／註冊、學生、教師、管理員、考試／出卷、教材 PDF 等實際主要流程檢查 320、360、375、390、430、768、1024、1280、1440、1920 px。
- 驗證水平溢位、可讀性、彈窗可操作、表格可瀏覽、導覽與表單操作、觸控目標、鍵盤／安全區及錯誤訊息；修復實際缺陷並保存測試結果或截圖。
- 舊報告或單一元件測試不得代表整站通過。若無真機，將真機狀態標示 `NOT RUN`，並分開回報瀏覽器視口測試。

### DIGITAL ARCHIPELAGO｜獨立 Unity 遊戲與會員 API 邊界

- 此遊戲為獨立 Unity 3D 開放世界，支援電腦與手機，核心為探索、建造、經營，可切換第一／第三人稱；它是 CODE TO KNOW 的延伸產品，不得把 Unity 遊戲實作混進網站遊戲頁面或重寫網站會員系統。
- 已定方向：以網站會員授權登入，授權後回到遊戲自動登入；僅同步會員獲准讀取的學習紀錄。保留兩者的服務邊界，網站為會員身分與學習資料的權威來源，遊戲資料按會員 ID 隔離。
- 盤點現有程式、API、資料庫與 Unity 專案。若 Unity 專案不存在或未安裝，不得假裝可端到端驗收；先交付可獨立審查的 API／資料模型設計、測試與明確介面文件。
- 在規格與備份條件允許後，實作短效、一次性授權碼／PKCE 或同等安全授權流程、會員與遊戲玩家綁定、經授權的學習紀錄讀取、遊戲進度／任務／存檔 API、伺服器端權限檢查、輸入驗證、重放防護、稽核脫敏及測試。
- 先確認遊戲資料保存模型和可逆 migration；未有已驗證 Staging 備份及回復策略，不執行 Staging schema 寫入。只部署到 Staging，測試完成後再報告。
- 規格仍待確認的項目：建築能否重複、島嶼形狀、探索獎勵、土地區塊 B、美術策略。工坊已定為玩家觸發每批生產且不耗能源；核對此決定與資源經濟試算表一致。

### AI 工具與網站 AI 功能（與修復分開驗收）

- 核對 Antigravity／DemoLab、Hallmark、OpenCode、NVIDIA 模型與 API 的安裝、版本、額度及費用；未驗證不可聲稱已安裝。API Key 只放後端安全環境變數。
- 網站 AI 大腦需獨立確認產品範圍、資料來源與隱私界線；若實作，模型可替換、後端代理呼叫、逾時／速率限制／錯誤處理，回答以核實的丙級教材與題庫為依據，資料不足時明確說明。
- Email／GAS 本輪明確不處理，即使歷史紀錄有待辦也不得修改。

## 最終交付

逐項提供：`PASS／FAIL／BLOCKED／NOT RUN`、發現與根因、修補檔案、執行命令及實際輸出、資料保存驗證、migration 備份與回復策略、Staging 部署／HTTP 狀態、未完成項目及其阻塞原因。列出 Git 差異；未經明確要求不得提交、推送、合併或部署 Production。不得使用「全部萬無一失」等無法證明的說法。
