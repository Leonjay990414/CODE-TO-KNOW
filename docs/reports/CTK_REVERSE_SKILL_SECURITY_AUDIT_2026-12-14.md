# CODE TO KNOW SECURITY AUDIT & REMEDIATION REPORT

日期：2026-12-14  
工作分支：`develop`（基準遠端同步 SHA：`1ebd46c`，`main` 維持 `857ebc8` 未異動）  
導入工具包：`C:\Users\user\Documents\AI-Security-Tools\reverse-skill`（MIT License，只讀防禦性引用）

---

## A. 檢查結果

### 1. 檢查範圍與方法
- **Skill 導入與相容性**：檢視 `reverse-skill` 之 `README.md`、`README_AI.md`、`RULES.md`、`LICENSE`、`skills/SKILL.md`、`skills/routing.md`、`skills/code-audit/SKILL.md`、`skills/api-security/SKILL.md`、`skills/database-security/SKILL.md`、`skills/supply-chain-security/SKILL.md` 及 PowerShell 腳本（未執行任何未審查之安裝腳本、未修改 `reverse-skill` 原始碼）。已於本機受 `.gitignore` 保護之工作區規則建立 [10-reverse-skill-defensive-audit.md](file:///C:/Users/user/Documents/CODE-TO-KNOW/.agents/rules/10-reverse-skill-defensive-audit.md)。
- **靜態白盒與設定檢查（Round 1 & Round 2）**：涵蓋機密掃描（`scan-secrets.mjs`）、認證授權（Auth / RBAC / IDOR / CSRF / Session / Cookie）、Prisma Schema & SQL 查詢、Email Service & GAS HMAC、Docker Compose & `.gitignore`、以及 `npm audit --omit=dev` / 全量依賴 CVE 掃描。
- **採行規範**：嚴格遵守只讀／本機 `develop` 範圍，不觸碰 `main`、Production 服務或 Production Supabase（`ypibmyfxfhsyfdwxprpi`），亦未自行執行 Staging Migration 或輸出任何 Secret／PII。

### 2. 第一輪檢查發現之問題清單（依風險排序）

| 問題編號 | 問題名稱 | 風險等級 | 驗證狀態 | 所在檔案／位置 | 證據與影響 |
|---|---|---|---|---|---|
| **SEC-01** | `POST /api/resources/sandbox-preview` 缺少專屬 Rate Limiter | **MEDIUM** | **CONFIRMED** | `backend/src/modules/resources/resource.routes.ts:198`, `backend/src/modules/resources/resource.service.ts:653,715` | 公開端點允許每次 5 MB 且記憶體 LRU 快取 80 筆（理論可達 ~400 MB），若遭短時間高頻呼叫可消耗堆記憶體並驅逐他人有效預覽 |
| **SEC-02** | `PracticalSandboxPage` `postMessage` 監聽器未檢查 `event.origin` 與 `event.source` | **MEDIUM** | **CONFIRMED** | `frontend/src/pages/student/practical/PracticalSandboxPage.tsx:330-351` | 未過濾發訊視窗來源，可能接受非預期第三方視窗或外框之 `C2K_SANDBOX_NAVIGATION` 訊息切換沙盒分頁 |
| **SEC-03** | 後端相依套件高／極高風險 CVE（`zod`、`prisma` / `@prisma/config` / `effect`、`cross-spawn`、dev 套件 `vite`/`vitest`/`tinypool`） | **MEDIUM** | **CONFIRMED** | `backend/package.json`, `backend/package-lock.json` | `npm audit --omit=dev` 顯示 5 項（1 critical, 4 high）；`frontend` 執行期依賴為 `0` 漏洞（僅 dev `vite` high）。`zod` 陣列檢查均受 `.max()` 等上限限制，可達風險低但應排程升版 |
| **SEC-04** | Staging Supabase 尚未套用 Migration #15 導致認證/管理登入受阻 | **HIGH（Staging 可用性）** | **CONFIRMED** | Staging Supabase `jgtmtlrckujfkcyoheqy`；Migration `20261214000000` | Staging `/api/auth/verification-codes/issue` 與 `/api/auth/login` 回傳 `503 DB_SCHEMA_MIGRATION_PENDING`（安全錯誤碼已於 `1ebd46c` 修補，但需管理員安全執行 Staging Rollout） |
| **SEC-05** | `AvatarService.readAvatarFile` 路徑邊界檢查缺少 `path.sep` | **LOW** | **CONFIRMED** | `backend/src/modules/students/avatar.service.ts:137` | 雖已有嚴格正則限制 `avatarKey`，但 `!absPath.startsWith(root)` 缺少目錄分隔符後綴較不嚴謹 |
| **SEC-06** | `auth.service.ts` 登入僅阻擋 `PENDING_VERIFICATION` 而非所有 `emailVerifiedAt === null` | **INFO** | **CONFIRMED** | `backend/src/modules/auth/auth.service.ts:278` | 設計上為保留首次強制改密之預建管理員帳號（`mustChangePassword=true`）之登入路徑；新註冊流程一律經 OTP 並原子設為 `ACTIVE` + `emailVerifiedAt` |
| **SEC-07** | `CODE-TO-KNOW` 本機 `.agents/skills` 與外部工具存在共名 `reverse-skill/`（已被 `.gitignore:50` 排除） | **INFO** | **CONFIRMED** | `.gitignore:50`, `C:\Users\user\Documents\AI-Security-Tools\reverse-skill` | 已由 `.gitignore` 阻擋不會誤入版控，建議本機開發流程固定以獨立目錄 `AI-Security-Tools\reverse-skill` 為準 |

---

## B. 修正紀錄（本輪本機安全修正）

| 問題編號 | 修改檔案 | 修改內容 | 修正原因 |
|---|---|---|---|
| **SEC-01** | `backend/src/middleware/rate-limiter.ts`, `backend/src/modules/resources/resource.routes.ts` | 新增 `sandboxPreviewRateLimiter`（Production 每 5 分鐘 20 次）並掛載於 `POST /api/resources/sandbox-preview` | 防止匿名高頻刷建 5 MB 暫存預覽造成記憶體耗盡或 LRU 驅逐 |
| **SEC-02** | `frontend/src/pages/student/practical/PracticalSandboxPage.tsx` | 於 `handleMessage` 加入 `event.origin !== 'null' && event.origin !== window.location.origin`、`!event.source` 及字串長度限制驗證 | 阻擋非同源且非 null-origin 沙盒 iframe 的偽造導覽訊息 |
| **SEC-05** | `backend/src/modules/students/avatar.service.ts` | 將 `!absPath.startsWith(root)` 強化為 `!absPath.startsWith(\`\${root}\${path.sep}\`)` | 消除路徑前綴比對的相鄰目錄繞過隱患 |
| **回歸測試** | `backend/tests/ctk-auth-email-cookie-hardening.test.ts`, `frontend/tests/ctk-motion-and-stats.test.tsx` | 新增 `sandboxPreviewRateLimiter`、`avatarService` 路徑越權拒絕與 `PracticalSandboxPage` `event.origin` 斷言 | 確保修復可重複驗證並納入回歸保護 |
| **工作區規則** | `.agents/rules/10-reverse-skill-defensive-audit.md` | 建立受 `.gitignore` 保護之防禦性資安稽核規則並綁定只讀能力範圍 | 讓 Antigravity 原生依專案規則套用 `reverse-skill` 方法論且不越權執行攻擊或安裝腳本 |

**需使用者確認而暫不自動執行之項目**：
- **SEC-03 套件跨版本升級（`zod` / `prisma` / `vitest`）**：屬鎖檔大版本/小版本異動，依 `AGENTS.md` 原則須確認兼容性後另行執行。
- **SEC-04 Staging Migration #15 與 Email Service / GAS 上線**：涉雲端資料庫密碼與第三方服務部署，須由使用者確認後執行 `rollout-supabase-staging.ps1`。

---

## C. 測試與第二輪資安覆核結果

- **Secret Scan (`node scripts\security\scan-secrets.mjs`)**：`8,130` 檔 / `0` 機密外洩（**PASS**）。
- **Prisma Validate (`npx --prefix backend prisma validate`)**：Schema 驗證有效（**PASS**）。
- **Backend TypeScript Build + 離線測試** (`npm --prefix backend run build && npm --prefix backend run test:offline`)：`74` 檔 / `699` 項全數通過（**PASS**，包含新增與強化資安測試）。
- **Frontend Typecheck + Vitest + Build** (`npm --prefix frontend run typecheck && npm --prefix frontend run test -- --run && npm --prefix frontend run build`)：`49` 檔 / `470` 項全數通過，`vite build` 產出正常（**PASS**）。
- **AdminDashboardPage 保護**：既有未暫存空白差異完整保留未遭覆寫（**PASS**）。
- **第二輪 SAST 複檢**：已實地確認 `backend/src/` 中無未受 `requireRoles` 保護之 `/api/admin` 路由（`62 / 62` 完全匹配）、無 `$queryRawUnsafe` 於業務輸入、無前端 `VITE_` 機密變數與無驗證 `postMessage`、`AdminDashboardPage` 權限由後端 `authenticate` + `requireRoles` 嚴格把關。

---

## D. 最終驗收與回答（1–9）

1. **reverse-skill 是否成功整合？** — **PASS（相容整合完成）**：已完整審閱官方文檔（MIT 授權），未執行未經審查之安裝腳本，並以 Antigravity 工作區規則 [10-reverse-skill-defensive-audit.md](file:///C:/Users/user/Documents/CODE-TO-KNOW/.agents/rules/10-reverse-skill-defensive-audit.md) 整合防禦性稽核能力。
2. **第一輪與第二輪資安檢查是否完成？** — **PASS（原始碼與本機設定層完成）**；雲端 Staging 實機瀏覽器滲透/端對端複測因 Chrome DevTools 未開啟而屬 **BLOCKED**。
3. **發現多少項問題？** — 共記錄 `7` 項（`1` HIGH［Staging 待執行 Migration］、`3` MEDIUM、`1` LOW、`2` INFO）。
4. **修正多少項問題？** — 已於本機安全修正 `3` 項程式問題（`SEC-01`、`SEC-02`、`SEC-05`），並補齊回歸測試與工作區防禦規則；其餘依安全規範留待確認後執行。
5. **是否還有 HIGH 或 CRITICAL 問題？** — 本機程式碼邏輯層無未處理 CRITICAL；惟執行期依賴套件尚存 `npm audit --omit=dev` 報告之 `cross-spawn` / `prisma` / `zod` / `effect` 待排程升版，且 **Staging Supabase 尚缺 Migration #15（`SEC-04`）**。
6. **修正後測試是否全部通過？** — **PASS**（後端 `699/699`、前端 `470/470`、`tsc` 與 `vite build` 皆通過；`test:db` 獨立隔離庫整合測試因需 `TEST_APP_RUNTIME_URL` 未執行，屬 `NOT TESTED`）。
7. **是否有功能回歸問題？** — 無（現有前後端測試全數維持通過）。
8. **是否可以進入 Staging 驗證？** — 本機修補與建置品質已就緒，**但正式進入 Staging 全功能（註冊/OTP/登入）驗收前，須先由管理員執行 Staging Supabase Migration #15 與 Email Service 部署**。
9. **是否還有需要確認的事項？** — 是（`NEEDS USER ACTION`）：確認本次本機修補提交推送至 `develop`、核准依賴安全升版策略、並執行 `rollout-supabase-staging.ps1` 與 Email Service / GAS 上線。
