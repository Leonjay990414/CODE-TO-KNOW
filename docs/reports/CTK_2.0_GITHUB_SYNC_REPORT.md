# CODE TO KNOW 2.0｜第一階段 GitHub 同步與 Skill 安全整理報告

- **執行時間**：2026-12-17T17:58+08:00
- **專案目錄**：`C:\Users\user\Documents\CODE-TO-KNOW`
- **目標遠端與分支**：`origin/develop`（`Leonjay990414/CODE-TO-KNOW`）
- **嚴格限制遵循**：未修改 `main`、未部署 Production、未執行 Staging／Production Migration、未異動任何 Supabase 或正式會員／Storage 資料、未刪除或還原任何 Skill。

---

## 一、安全審查與 Secret Scan 結果

| 檢查項目 | 執行方法 / 指令 | 結果 | 備註 |
| --- | --- | --- | --- |
| 全倉庫追蹤檔案機密掃描 | `node scripts/security/scan-secrets.mjs` | **PASS** | 掃描 **8,194** 個已追蹤檔案，**0** secret findings。 |
| 12 個 Commit 敏感檔案檢查 | `git diff --name-only` / `git log` (`c4de588..a111a34`) | **PASS** | **0** 個 `.env`、金鑰（`.pem`/`.key`/`.p12`）、資料庫 Dump 或真實會員資料；`ai/.env` 已由 `.gitignore` 忽略。 |
| 未追蹤資料夾敏感副檔名與文本掃描 | `.codex/` 與 `geo-seo-claude/` 掃描 | **PASS** | **0** 個 `.env*`、`.sqlite`、`.db`、`.pem`、`.key`、`.dump`、`.bak`；純文字檔案掃描 **0** 機密命中。 |
| Skill 檔案保留與完整性保護 | 本輪零 `rm` / `restore` / `checkout` | **PASS** | 全數 55 項本機 Skill 與設定皆完整保留，無任何資料遺失。 |
| 無法安全分類之檔案偵測 | 全數 55 項逐一比對內容與引用路徑 | **PASS（0 筆異常）** | 55 項皆可明確歸類，無無法安全分類或疑似機密外洩之檔案。 |

---

## 二、55 項未提交 Skill／設定異動分類報告（保留於本機）

### 1. 四維度總分類摘要

| 分類 | 項目數量 | 包含檔案 | 處理方式 |
| --- | :---: | --- | --- |
| **網站必要檔案** | **0** | （專案運作必要檔案均已納入 12 個 Commit 並同步於 `develop`，工作區無遺漏之網站程式碼或資源檔） | 已納入 GitHub `develop` |
| **AI Agent 開發設定** | **54** | 52 個 `*/skills/web-design-guidelines/SKILL.md`、`skills-lock.json`、`.codex/hooks.json` | 保留於本機工作目錄，**排除**於本次業務部署推送外 |
| **本機快取 / 外部獨立工具倉** | **1** | `geo-seo-claude/`（外部獨立 Repo clone，1,808 檔，內含嵌入式 `.git` 物件與參考快取文字檔 `hot-cache.md` 等） | 保留於本機，**嚴禁納入** CODE TO KNOW GitHub 倉 |
| **機密資料（Secrets / PII）** | **0** | 無任何密碼、API Key、Token、資料庫連線字串或會員個資 | **0 項發現** |

*(註：工作目錄另有 `docs/reports/CTK_2.0_PRE_DEPLOYMENT_FULL_INVENTORY.md` 與本報告 `docs/reports/CTK_2.0_GITHUB_SYNC_REPORT.md` 兩份本階段報告檔，屬純紀錄文件，不影響本次 `a111a34` 同步範圍。)*

### 2. 55 項清單逐一分類與 GitHub 納入／排除決策

| # | 路徑 | 狀態 | 分類 | 納入／排除 GitHub 決策 | 原因說明 |
| --- | --- | :---: | --- | --- | --- |
| 1 | `.adal/skills/web-design-guidelines/SKILL.md` | `M` | AI Agent 開發設定 | **排除（保留本機）** | Skill 工具更新版本 `1.0.0 -> 1.1.0` 改讀本地 `references/command.md`（SHA-256 Diff `56FBBB1287A0`），非網站執行碼。 |
| 2 | `.agents/skills/web-design-guidelines/SKILL.md` | `M` | AI Agent 開發設定 | **排除（保留本機）** | 同 #1，共 52 份不同 IDE/Agent 適配目錄的相同 Skill 更新。 |
| 3 | `.aider-desk/skills/web-design-guidelines/SKILL.md` | `M` | AI Agent 開發設定 | **排除（保留本機）** | 同 #1 |
| 4 | `.augment/skills/web-design-guidelines/SKILL.md` | `M` | AI Agent 開發設定 | **排除（保留本機）** | 同 #1 |
| 5 | `.autohand/skills/web-design-guidelines/SKILL.md` | `M` | AI Agent 開發設定 | **排除（保留本機）** | 同 #1 |
| 6 | `.bob/skills/web-design-guidelines/SKILL.md` | `M` | AI Agent 開發設定 | **排除（保留本機）** | 同 #1 |
| 7 | `.claude/skills/web-design-guidelines/SKILL.md` | `M` | AI Agent 開發設定 | **排除（保留本機）** | 同 #1 |
| 8 | `.codeartsdoer/skills/web-design-guidelines/SKILL.md` | `M` | AI Agent 開發設定 | **排除（保留本機）** | 同 #1 |
| 9 | `.codebuddy/skills/web-design-guidelines/SKILL.md` | `M` | AI Agent 開發設定 | **排除（保留本機）** | 同 #1 |
| 10 | `.codemaker/skills/web-design-guidelines/SKILL.md` | `M` | AI Agent 開發設定 | **排除（保留本機）** | 同 #1 |
| 11 | `.codestudio/skills/web-design-guidelines/SKILL.md` | `M` | AI Agent 開發設定 | **排除（保留本機）** | 同 #1 |
| 12 | `.commandcode/skills/web-design-guidelines/SKILL.md` | `M` | AI Agent 開發設定 | **排除（保留本機）** | 同 #1 |
| 13 | `.continue/skills/web-design-guidelines/SKILL.md` | `M` | AI Agent 開發設定 | **排除（保留本機）** | 同 #1 |
| 14 | `.cortex/skills/web-design-guidelines/SKILL.md` | `M` | AI Agent 開發設定 | **排除（保留本機）** | 同 #1 |
| 15 | `.crush/skills/web-design-guidelines/SKILL.md` | `M` | AI Agent 開發設定 | **排除（保留本機）** | 同 #1 |
| 16 | `.devin/skills/web-design-guidelines/SKILL.md` | `M` | AI Agent 開發設定 | **排除（保留本機）** | 同 #1 |
| 17 | `.forge/skills/web-design-guidelines/SKILL.md` | `M` | AI Agent 開發設定 | **排除（保留本機）** | 同 #1 |
| 18 | `.goose/skills/web-design-guidelines/SKILL.md` | `M` | AI Agent 開發設定 | **排除（保留本機）** | 同 #1 |
| 19 | `.grok/skills/web-design-guidelines/SKILL.md` | `M` | AI Agent 開發設定 | **排除（保留本機）** | 同 #1 |
| 20 | `.hermes/skills/web-design-guidelines/SKILL.md` | `M` | AI Agent 開發設定 | **排除（保留本機）** | 同 #1 |
| 21 | `.iflow/skills/web-design-guidelines/SKILL.md` | `M` | AI Agent 開發設定 | **排除（保留本機）** | 同 #1 |
| 22 | `.inferencesh/skills/web-design-guidelines/SKILL.md` | `M` | AI Agent 開發設定 | **排除（保留本機）** | 同 #1 |
| 23 | `.jazz/skills/web-design-guidelines/SKILL.md` | `M` | AI Agent 開發設定 | **排除（保留本機）** | 同 #1 |
| 24 | `.junie/skills/web-design-guidelines/SKILL.md` | `M` | AI Agent 開發設定 | **排除（保留本機）** | 同 #1 |
| 25 | `.kimchi/skills/web-design-guidelines/SKILL.md` | `M` | AI Agent 開發設定 | **排除（保留本機）** | 同 #1 |
| 26 | `.kiro/skills/web-design-guidelines/SKILL.md` | `M` | AI Agent 開發設定 | **排除（保留本機）** | 同 #1 |
| 27 | `.kode/skills/web-design-guidelines/SKILL.md` | `M` | AI Agent 開發設定 | **排除（保留本機）** | 同 #1 |
| 28 | `.lingma/skills/web-design-guidelines/SKILL.md` | `M` | AI Agent 開發設定 | **排除（保留本機）** | 同 #1 |
| 29 | `.mcpjam/skills/web-design-guidelines/SKILL.md` | `M` | AI Agent 開發設定 | **排除（保留本機）** | 同 #1 |
| 30 | `.minimax/skills/web-design-guidelines/SKILL.md` | `M` | AI Agent 開發設定 | **排除（保留本機）** | 同 #1 |
| 31 | `.moxby/skills/web-design-guidelines/SKILL.md` | `M` | AI Agent 開發設定 | **排除（保留本機）** | 同 #1 |
| 32 | `.mux/skills/web-design-guidelines/SKILL.md` | `M` | AI Agent 開發設定 | **排除（保留本機）** | 同 #1 |
| 33 | `.neovate/skills/web-design-guidelines/SKILL.md` | `M` | AI Agent 開發設定 | **排除（保留本機）** | 同 #1 |
| 34 | `.ona/skills/web-design-guidelines/SKILL.md` | `M` | AI Agent 開發設定 | **排除（保留本機）** | 同 #1 |
| 35 | `.openhands/skills/web-design-guidelines/SKILL.md` | `M` | AI Agent 開發設定 | **排除（保留本機）** | 同 #1 |
| 36 | `.pochi/skills/web-design-guidelines/SKILL.md` | `M` | AI Agent 開發設定 | **排除（保留本機）** | 同 #1 |
| 37 | `.posit/assistant/skills/web-design-guidelines/SKILL.md` | `M` | AI Agent 開發設定 | **排除（保留本機）** | 同 #1 |
| 38 | `.qoder/skills/web-design-guidelines/SKILL.md` | `M` | AI Agent 開發設定 | **排除（保留本機）** | 同 #1 |
| 39 | `.qwen/skills/web-design-guidelines/SKILL.md` | `M` | AI Agent 開發設定 | **排除（保留本機）** | 同 #1 |
| 40 | `.reasonix/skills/web-design-guidelines/SKILL.md` | `M` | AI Agent 開發設定 | **排除（保留本機）** | 同 #1 |
| 41 | `.roo/skills/web-design-guidelines/SKILL.md` | `M` | AI Agent 開發設定 | **排除（保留本機）** | 同 #1 |
| 42 | `.rovodev/skills/web-design-guidelines/SKILL.md` | `M` | AI Agent 開發設定 | **排除（保留本機）** | 同 #1 |
| 43 | `.tabnine/agent/skills/web-design-guidelines/SKILL.md` | `M` | AI Agent 開發設定 | **排除（保留本機）** | 同 #1 |
| 44 | `.terramind/skills/web-design-guidelines/SKILL.md` | `M` | AI Agent 開發設定 | **排除（保留本機）** | 同 #1 |
| 45 | `.tinycloud/skills/web-design-guidelines/SKILL.md` | `M` | AI Agent 開發設定 | **排除（保留本機）** | 同 #1 |
| 46 | `.trae/skills/web-design-guidelines/SKILL.md` | `M` | AI Agent 開發設定 | **排除（保留本機）** | 同 #1 |
| 47 | `.vibe/skills/web-design-guidelines/SKILL.md` | `M` | AI Agent 開發設定 | **排除（保留本機）** | 同 #1 |
| 48 | `.windsurf/skills/web-design-guidelines/SKILL.md` | `M` | AI Agent 開發設定 | **排除（保留本機）** | 同 #1 |
| 49 | `.zcode/skills/web-design-guidelines/SKILL.md` | `M` | AI Agent 開發設定 | **排除（保留本機）** | 同 #1 |
| 50 | `.zencoder/skills/web-design-guidelines/SKILL.md` | `M` | AI Agent 開發設定 | **排除（保留本機）** | 同 #1 |
| 51 | `data/skills/web-design-guidelines/SKILL.md` | `M` | AI Agent 開發設定 | **排除（保留本機）** | 同 #1 |
| 52 | `skills/web-design-guidelines/SKILL.md` | `M` | AI Agent 開發設定 | **排除（保留本機）** | 同 #1 |
| 53 | `skills-lock.json` | `M` | AI Agent 開發設定 | **排除（保留本機）** | 鎖定 `frontend-code-review`、`hallmark` 與 `web-design-guidelines` 版本；待日後另以獨立 `chore(skills)` Commit 處理或維持本機。 |
| 54 | `.codex/`（`.codex/hooks.json`） | `??` | AI Agent 開發設定 | **排除（保留本機）** | 本機 Codex CLI hook，無網站引用。 |
| 55 | `geo-seo-claude/`（1,808 檔） | `??` | 本機快取 / 外部工具倉 | **永久排除（保留本機）** | 外部第三方 `zubair-trabzada/geo-seo-claude` clone（含 `.git`），非本專案程式碼。 |

---

## 三、GitHub 納入清單（12 個核准 Commit 全數確認無遺漏）

全部 **12 個 Commit**（從先前基線 `c4de5883adafa01c76e83cb7694c6c91daee3475` 到 `a111a34486332c6b179c05a9067305d1361ef23a`）皆已核對並同步至 GitHub `origin/develop`：

| 順序 | 短 Hash | Commit 標題 | 狀態 |
| :-: | --- | --- | --- |
| 1 | `f1b0416` | `docs(ctk-v2): add Phase 0 master architecture, IA, design, motion & DB blueprints` | 已於 `origin/develop` |
| 2 | `daa4da0` | `feat(ai,backend): add local 17300 RAG brain, Ollama/Qwen/Langflow clients, auth/RBAC & DB hardening` | 已於 `origin/develop` |
| 3 | `71b0648` | `feat(ui): implement CODE TO KNOW 2.0 shell, AI drawer, PDF Reader 2.0, Admin 2.0 & RWD/AA polish` | 已於 `origin/develop` |
| 4 | `7b97601` | `feat(ai): deploy isolated Ollama/Qwen3/Langflow stack and full Express AI gateway with Admin governance` | 已於 `origin/develop` |
| 5 | `1f698ec` | `feat(ui): add AI stop/retry/copy controls, RAG citations, and Admin AI governance toggles` | 已於 `origin/develop` |
| 6 | `ec40d24` | `feat(motion,layout): expand spatial widths, remove old marquees, and integrate SpatialMotionKit across pages and Admin 2.0` | 已於 `origin/develop` |
| 7 | `05cdfc8` | `feat(ui): integrate 3D translucent glassmorphism and arc geometry design system across CODE TO KNOW 2.0` | 已於 `origin/develop` |
| 8 | `10f00f6` | `feat(ui,preview): bidirectional HTML preview scrolling, UserGuide gap fix, sitewide BackToTop, Legal typography, and Liquid Glass 3D upgrade` | 已於 `origin/develop` |
| 9 | `99ba790` | `fix(ui,mobile): resolve CookieBanner clearance, z-index layering, and GlassCard spotlight` | 已於 `origin/develop` |
| 10 | `bd51416` | `feat(frontend): optimize practical learning path, teacher hub liquid glass layout, and mock exam pre-setup flow` | 已於 `origin/develop` |
| 11 | `9fe7980` | `feat(auth,ui): sync UserProfile across AuthContext/dashboards, unify ProfileSettingsModal, harden avatar fallback, and raise modal z-index` | 已於 `origin/develop` |
| 12 | `a111a34` | `feat(membership): complete avatar storage adapter, legal identity isolation, email D6-D8 hardening, and multi-device session controls` | 已於 `origin/develop` |

---

## 四、GitHub 推送與遠端同步驗證結果

- **執行指令**：`git fetch origin`、`git push origin develop`（正常快轉推送，未使用 `--force`）、`git ls-remote origin refs/heads/develop refs/heads/main`
- **本機 `develop` HEAD**：`a111a34486332c6b179c05a9067305d1361ef23a`
- **遠端 `origin/develop`**：`a111a34486332c6b179c05a9067305d1361ef23a`
- **遠端 `origin/main`**：`857ebc8770b1dcce06ba9b6c550531642ce02918`（未變動）
- **同步狀態**：**PASS — 完全一致（`Everything up-to-date`，0 behind / 0 ahead）**
- **工作目錄狀態（`git status --short`）**：僅餘上述 55 項妥善保留的本機 Skill／外部工具異動，以及兩份盤點與同步報告檔（`docs/reports/CTK_2.0_PRE_DEPLOYMENT_FULL_INVENTORY.md`、`docs/reports/CTK_2.0_GITHUB_SYNC_REPORT.md`），無任何未預期的程式變更。

---

## 五、下一階段待辦邊界確認

依本階段規定，目前**尚未主動執行**：
- Staging Supabase 備份與 Migration（`#15` / `#16` / `#17` 與 `supabase_staging_avatar_storage.sql`、`supabase_staging_least_privilege_rls.sql`）
- Render Staging 手動設定／重啟與雲端 DB 相依功能真機 E2E 驗收
- Production `main`／Production Supabase／Production Render 任何異動

待您審閱本報告並授權後，即可進入第二階段（Staging 資料庫備份、Migration 與雲端實機驗收）。
