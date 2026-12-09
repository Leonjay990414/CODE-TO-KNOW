# CTK-LEARNING-UX-01 Final Report

## 1. Git Branch, Working Tree & Safety Verification — PASS

- **Active Branch**: `develop`
- **Base Commit Prior to Changes**: `f4e43dc`
- **Production Boundary**: Zero Production DB operations, zero Production Prisma migrations/seeds, zero `main` merges, and zero Production deployments were executed.
- **Preserved Uncommitted / Untracked User Files (7 files kept untouched)**:
  1. `frontend/src/components/AIScaffoldingDemo.tsx`
  2. `frontend/src/components/Hero.tsx`
  3. `frontend/src/components/Navbar.tsx`
  4. `scripts/database/backup-supabase-staging.ps1`
  5. `scripts/database/rollout-supabase-staging.ps1`
  6. `新增 文字文件.txt`
  7. `docs/reports/CTK_AI_01_AUDIT_2026-12-05.md`

---

## 2. Modified & Created Files Summary

### Backend
- `backend/src/modules/exams/exam.schema.ts` — Added optional `excludeFirstQuestionId` input parameter to `GenerateExamInputSchema`.
- `backend/src/modules/exams/exam.service.ts` —
  - Avoids consecutive identical first questions (`selectedQuestions[0].id`) on `generateExam` via `input.excludeFirstQuestionId` or the user's latest attempt's first assigned question ID (without duplicates, preserving all 80 unique Fisher-Yates drawn questions).
  - Enriched `submitExam` and `getScoreReport` snapshot responses with authentic DB metadata (`officialNumber`, `subjectCode`, `subjectTitle`, `chapter`, `categoryTag`, `sourceName`, `explanationStatus`) and `structuredExplanation` from `QuestionExplanationRecord` when allowed by paper visibility / RBAC rules.

### Frontend
- `frontend/src/services/api.ts` — Added `excludeFirstQuestionId` to `examApi.generateExam` and typed `ExamSnapshotItem` structured explanation/classification fields.
- `frontend/src/utils/mockExamStorage.ts` — Added `getLastFirstQuestionId` / `saveLastFirstQuestionId`, updated `drawMockExamQuestions` & `createMockExamSession` to guarantee adjacent draws do not start with the same first question ID, and extended question snapshot metadata types.
- `frontend/src/utils/structuredExplanation.ts` — Built the normalized 9-part structured explanation builder with honest `"尚未建立"` reporting for missing DB fields, first-mention technical Chinese glossary definitions, duplicate/echo stripping, and non-boilerplate distractor analysis.
- `frontend/src/components/exam/StructuredExplanationCard.tsx` — Built the responsive 9-part UI explanation card (clear hierarchy, distinct distractor sub-cards, smooth reveal, expand/collapse toggle).
- `frontend/src/pages/public/MockExamPage.tsx` —
  - Waits for `authLoading` before initializing/restoring sessions.
  - Refreshing an unstarted (0-answer) exam session on `#mock-exam` automatically draws a fresh randomized 80-question exam avoiding the previous first question ID.
  - Refreshing an in-progress exam with recorded answers preserves progress explicitly and presents a clear resume vs start-fresh choice banner (`[data-testid="mock-resume-banner"]`).
  - Integrates `StructuredExplanationCard` across all 80 review questions and subtle one-shot `ctkFadeReveal` card transitions (`usePrefersReducedMotion()` compliant).
- `frontend/src/utils/originalTaskLoader.ts` — Loads authentic unmodified files and real image URLs for Tasks 1–5 (`104301`–`104305`) from `/api/resources/practicals/:taskNumber/public-code?edition=original` + verified `/api/resources/preview/original/:taskNumber/*` (or verified static mirror `./practical/10430{n}/answer/*` when offline/demo).
- `frontend/src/pages/student/practical/PracticalSandboxPage.tsx` —
  - Defaults strictly to authentic read-only original file mode (`原始程式碼｜唯讀`) without flashing synthetic SVG placeholders on initial render.
  - Labels UI explicitly as **`原始程式碼｜唯讀`**, **`網站預覽｜原始作品`**, and **`圖片檢視`** across desktop & mobile views.
  - Keeps `<IsolatedHtmlPreviewPane>` running real original URLs inside strict `sandbox="allow-scripts allow-forms allow-modals allow-popups allow-downloads"` (no `allow-same-origin`).
  - Adds clickable **`圖片檢視`** asset gallery + modal Lightbox viewer (`Prev`/`Next`, measured natural pixel dimensions, Escape/close button) plus optional isolated student practice-copy mode (`開啟個人練習副本`).
- `frontend/src/pages/public/CodeEditorPage.tsx` — Synchronizes top task selector (`onTaskChange`) with `PracticalSandboxPage`.
- `frontend/src/components/weakness/WeaknessSubjectCard.tsx` — Enforced single-line badge styling (`whiteSpace: 'nowrap'`, `flexShrink: 0`, `lineHeight: 1.25`, `flex: '1 1 120px'` + `minWidth: 0` on header title) and staggered one-shot fade-in honoring `usePrefersReducedMotion()`.
- `frontend/src/components/weakness/WeaknessSummaryBanner.tsx` — Enforced `flexWrap: 'wrap'`, `whiteSpace: 'nowrap'`, and `flexShrink: 0` on `重大弱點`, `中度弱點`, `精通` badges plus reduced-motion-safe entrance.
- `frontend/src/components/weakness/AdaptiveActionCard.tsx` — Enforced single-line action badge (`whiteSpace: 'nowrap'`, `flexShrink: 0`) and smooth focus transition.
- `frontend/src/pages/public/LearningProgressPage.tsx` — Passed staggered `revealDelayMs` to subject cards and `usePrefersReducedMotion()`-aware progress bar transition.
- `frontend/src/styles/base.css` — Added one-shot `@keyframes ctkFadeReveal` clamped cleanly under `@media (prefers-reduced-motion: reduce)`.
- `frontend/tests/ctk-learning-ux-01.test.ts` — Unit tests verifying 80-question non-repeat randomization and 9-part DNS Server structured explanation quality.

### Reports
- `docs/reports/CTK-LEARNING-UX-01-BASELINE.md`
- `docs/reports/CTK-LEARNING-UX-01-FINAL-REPORT.md`

---

## 3. Feature & UX Verification Results

### 3.1 Full Mock Exam 9-Part Structured Explanations — PASS
- Tested both via unit tests (`ctk-learning-ux-01.test.ts` covering `q17300-01-058` DNS Server) and live Chrome E2E after submitting an 80-question server-graded exam (`reviewCheck.cardCount = 80`, `hasAll9Headings = true`, `hasOldBoilerplate = false`).
- All 9 sections render cleanly (`1. 正確答案`, `2. 題目分類`, `3. 核心觀念`, `4. 考點說明`, `5. 正解原理`, `6. 錯誤選項分析`, `7. 實務應用`, `8. 考試記憶重點`, `9. 官方資料來源`), displaying authentic DB fields (`工作項目`, `chapter`, `categoryTag`, `officialSource`) and explicitly showing `尚未建立` where DB sub-fields are unset.
- Distinct non-boilerplate explanations render per error option card (e.g., `File Server` vs `Mail Server` vs `Proxy Server`), and first-mention Chinese glossaries (`DNS`, `URL`, `CSS`) appear clearly.

### 3.2 Full Mock Exam Consecutive Refresh Randomization — PASS
Observed live PostgreSQL + Chrome E2E consecutive refresh trace (each `80 / 80` unique questions, `0` duplicates):

| Step | Attempt ID | Random Seed | Total / Unique | First Question ID | First Question Text |
|---|---|---|---|---|---|
| `initial_start` | `6b2efba0-0cdd-4439-9d82-940647dae7ad` | `42957d723cbc7f03f6ab6d1d52712f25` | `80 / 80` | `4ac07bd6-20bb-4d62-ab60-8df386861fbd` | 在 10 BASE T 架構中從 HUB 到工作站最大傳送距離是多少公尺？ |
| `reload_1` | `d5693af2-b1c9-4ad0-acf0-4b4b09448679` | `07abc06c889c887edaabf9fae4b9eb63` | `80 / 80` | `1d9e817e-1755-4a05-aacc-9867e6813d33` | Microsoft 發行之軟體 Edge 是屬於哪一用途之軟體？ |
| `reload_2` | `1831f441-cd67-496e-bb9a-f582de33bc47` | `25d8ba736cb82cd33308dfdc019c0335` | `80 / 80` | `776c4310-94e1-40f8-addc-853032d2e3d1` | "Maya" 是屬於哪類軟體？ |
| `reload_3` | `17cd84fc-4a17-4a16-ab04-de3c1874d0ed` | `5ad7cd37d548dd80f8905eb01b456915` | `80 / 80` | `39e7b543-768e-479b-a4e3-9b9f51f6b415` | 「Internet 」最初設計的目的為何？ |
| `reload_4` | `91a93f23-f8b2-40e2-9389-763daf852749` | `d2838b1ce81878869b833aacde8faa1b` | `80 / 80` | `82f53b35-de86-475c-aa8d-9beb0d97a1ed` | 關於編碼之敘述何者錯誤？ |
| `reload_5` | `3765f7a0-9792-400f-b9ff-3324d8fd20f5` | `f9e605541666601facb9eda1ab6d1d0c` | `80 / 80` | `03c3df11-8988-4ef9-a640-13736cb204bb` | 何者不是網頁 Client 端執行的程式？ |

- Selecting Option A and reloading cleanly triggered `[data-testid="mock-resume-banner"]` (`resumeBannerVerified: true`) and `[data-testid="mock-resume-previous-btn"]` restored the answered paper without overwriting progress.

### 3.3 Program Sandbox Read-Only Original HTML, Labels & Image Lightbox — PASS
- Verified `#code-editor` (`實戰與進度 -> 程式沙盒`) loads authentic original task files (`國立科技高中` HTML, `sourceNotSyntheticSvg: true`, `textareaReadOnly: true`).
- Confirmed explicit visible labels: `原始程式碼｜唯讀`, `網站預覽｜原始作品`, `圖片檢視`.
- Verified live preview iframe uses `http://localhost:4001/api/resources/preview/original/1/index.html?v=1` (`HTTP 200`, `text/html; charset=utf-8`, `isRealHtml: true`) under `sandbox="allow-scripts allow-forms allow-modals allow-popups allow-downloads"` (`sandboxSafeNoSameOrigin: true`).
- Verified clickable image gallery (`5` thumbs in Task 1, `30` thumbs in Task 5) and accessible Lightbox modal (`104301/images/0101.jpg`, `100 × 100 px`, `naturalWidth: 100`).
- Mobile (`390px`) verified zero horizontal overflow (`sandboxMobileOverflowOk: true`).

### 3.4 Logged-In Weakness Analysis Single-Line Badges & Reduced Motion — PASS
- Triggered real DB recalculation (`/api/student/weakness-analysis/recalculate`) producing authentic `CRITICAL_WEAKNESS` (`重大弱點`) badges across all 4 work items.
- Measured badge layout across `1440px`, `768px`, `390px`, `320px`:
  - Every `weakness-status-badge-*` rendered `"重大弱點"` with `height: 22px`, `width: 80px`, `lineRects: 1`, `clipped: false`.
  - Summary banner badge `"4 重大弱點"` rendered at `height: 24px`, `width: 88px`, `clipped: false`.
  - Document horizontal overflow: `docOverflow: false` on all 4 viewports.
- Emulated `prefers-reduced-motion: reduce`: verified `mediaQueryMatches: true`, `animationName: "none"`, `animationDuration: "1e-06s"`.

---

## 4. Check & Test Suite Ledger

| Check | Command / Scope | Status | Result / Details |
|---|---|---|---|
| Backend TypeScript Build | `npm --prefix backend run build` | **PASS** | `tsc` exited `0` (verified after final edit) |
| Backend Offline Tests | `npm --prefix backend run test:offline -- --no-file-parallelism` | **PASS** | `61` test files passed, `646` tests passed (verified after final edit; `ctk-exam-analysis-02.test.ts` & `ctk-pdf-audio-question-link-01.test.ts` verified with zero failures) |
| Frontend Build | `npm --prefix frontend run build` | **PASS** | `tsc && vite build` exited `0` (1,749 modules transformed, built cleanly after final edit) |
| Frontend Targeted Vitest | `.\backend\node_modules\.bin\vitest.cmd run --root frontend tests/ctk-learning-ux-01.test.ts tests/practical-interactive-system.test.ts tests/account-storage-isolation.test.ts` | **PASS** | `3` files, `16` tests passed; `ctk-learning-ux-01.test.ts` (`3/3` tests) re-verified after final edit |
| Live Local PG16 + Chrome E2E | `node scratch/e2e-ctk-ux01.mjs` against `localhost:4001` & `localhost:3000` | **PASS** | Ephemeral student created & deleted cleanly; `0` console errors, `0` failed API requests |
| ESLint | Not configured in `frontend/package.json` or `backend/package.json` | **NOT TESTED** | No lint script defined in workspace packages |
| PG17 DB Integration Suite | `npm --prefix backend run test:db` | **BLOCKED** | Requires PG17 container on port `5434`; local runtime uses PG16 on `5432` |

---

## 5. Remaining Limitations & Clean-Up Confirmation

- Temporary Express (`4001`) and Vite (`3000`) processes started for live E2E verification were terminated cleanly after verification completed.
- Ephemeral E2E user rows (`ux01_e2e_*`) were deleted in `finally`, leaving local PG16 user/attempt tables clean.
- No changes were merged to `main` or deployed to Staging/Production.
