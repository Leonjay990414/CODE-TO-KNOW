# CTK-LEARNING-UX-01 Baseline Report

## 1. Environment & Git Baseline

- **Project Path**: `C:\Users\user\Documents\CODE-TO-KNOW`
- **Active Branch**: `develop` (HEAD: `f4e43dc`, synced with `origin/develop`)
- **Production Safety**: No Production DB operations, migrations, seeds, or Production deployments are performed in this task. All work stays on `develop`.
- **Untouched Pre-existing Dirty / Untracked Files (7 preserved verbatim)**:
  1. `frontend/src/components/AIScaffoldingDemo.tsx`
  2. `frontend/src/components/Hero.tsx`
  3. `frontend/src/components/Navbar.tsx`
  4. `scripts/database/backup-supabase-staging.ps1`
  5. `scripts/database/rollout-supabase-staging.ps1`
  6. `新增 文字文件.txt`
  7. `docs/reports/CTK_AI_01_AUDIT_2026-12-05.md`
- **Database & Question Bank Inventory**:
  - Local PostgreSQL 16 (`127.0.0.1:5432`, `code_to_know`) contains 605 official 17300 questions (`Question` + `QuestionOption` + `QuestionExplanationRecord`), 5 `PracticalTask` records (`104301`–`104305`), 21 `PdfResource` records, and 1,121 `PdfQuestionLink` records.
  - Official reference HTML/CSS/JS/image bundles exist in both `backend/data/practical-ref/original/set{1..5}` and `frontend/public/practical/10430{1..5}/answer` (114 files total across 5 groups).

---

## 2. Area 1 Baseline — Full Mock Exam (`#mock-exam`)

### Files Inspected
- `frontend/src/pages/public/MockExamPage.tsx`
- `frontend/src/utils/mockExamStorage.ts`
- `frontend/src/data/questionBankAdapter.ts`
- `backend/src/modules/exams/exam.service.ts`
- `backend/src/modules/exams/exam.routes.ts`
- `backend/data/official-theory-explanations.json`

### Findings
1. **Monolithic & Flat Explanation Rendering**:
   - `MockExamPage.tsx` (lines 1228–1230) renders `q.explanation` inside a single `<div style={{ whiteSpace: 'pre-line' }}>` container without visual section hierarchy, spacing, or dedicated error-option cards.
   - `exam.service.ts` (`submitExam` & `getScoreReport`) returns `explanationSnapshot` as a raw flat string without attaching DB classification fields (`subject.code`, `subject.title`, `chapter`, `categoryTag`, `officialNumber`, `sourceName`, `explanationStatus`) or structured `QuestionExplanationRecord` fields (`conceptTag`, `examPoint`, `correctAnalysis`, `distractorAnalysisJson`, `practicalApplication`, `memoryTip`, `officialSource`).
   - `official-theory-explanations.json` (version `2.1.0`, inspected on DNS questions `q17300-01-001`, `q17300-01-016`, `q17300-01-058`, `q17300-02-105`) already contains valuable domain knowledge, but several distractors (e.g., `(B) File Server`, `(C) Mail Server` in `q17300-01-058` and `(A) Mail Server`, `(B) File Server` in `q17300-02-105`) use generic boilerplate (`選項 (X)「...」偏向同領域相鄰之概念或工具，並無法精確滿足題幹...`) instead of concise, distinct functional comparisons, and some quotes terminate with awkward ellipses (`翻譯成 IP 位址 …`).
   - Furthermore, the requested **9-part structure** (`正確答案`, `題目分類`, `核心觀念`, `考點說明`, `正解原理`, `錯誤選項分析`, `實務應用`, `考試記憶重點`, `官方資料來源`) is not yet rendered consistently with explicit `"尚未建立"` markers for absent classification sub-fields.

2. **Page Refresh & Fixed First-Question Root Cause**:
   - `MockExamPage.tsx` `initOrRestore()` (lines 174–209):
     - For logged-in users, refreshes (`F5`) unconditionally call `examApi.getActiveAttempt()` and restore the old `IN_PROGRESS` session even when `0` answers have been recorded (`draftAnswers === {}`), locking the user onto the same `questions[0]` across refreshes.
     - For guests, `getActiveMockExam(userId)` restores the cached `localStorage` session even when `isSubmitted === true` OR when `0` questions have been answered, also repeating the exact same first question on reload.
     - Even when clicking `再抽取一次新試卷測驗`, neither `generateExam` nor `createMockExamSession` explicitly records/avoids the previous draw's first question ID or distinguishes **"繼續上次作答（已作答 N 題）"** vs **"重新整理自動抽出全新隨機試卷"**.

3. **Motion**:
   - Question cards, review explanation panels, and feedback indicators lack subtle one-shot entrance/expand animations honoring `prefers-reduced-motion`.

---

## 3. Area 2 Baseline — Program Sandbox (`#code-editor`)

### Files Inspected
- `frontend/src/components/Navbar.tsx` (`toolsNavLinks`: `實戰與進度` → `#code-editor` `"程式沙盒"`)
- `frontend/src/pages/public/CodeEditorPage.tsx` (default `editorMode = 'multipage'` → `PracticalSandboxPage`)
- `frontend/src/pages/student/practical/PracticalSandboxPage.tsx`
- `frontend/src/utils/practicalSandboxEngine.ts`
- `frontend/src/components/common/IsolatedHtmlPreviewPane.tsx`
- `backend/src/modules/resources/resource.routes.ts` & `resource.service.ts`

### Findings
1. **Default Sandbox Loads Mocked SVG Templates Instead of Authentic Original Files**:
   - `PracticalSandboxPage.tsx` initializes from `getStudentProject(selectedTaskId)` -> `getOfficialTaskTemplate(taskId)` in `practicalSandboxEngine.ts`, which uses `generateMockSvgDataUri(...)` synthetic placeholders and simplified templates rather than the authentic 114 official files (`index.html`, `main.html`, `css/style.css`, `guitar_*.html`, `results/*.html`, `park/*.html`, `images/*`, `album5/*`) located in `backend/data/practical-ref/original/set{1..5}` and mirrored at `frontend/public/practical/10430{1..5}/answer`.
   - Meanwhile, `GET /api/resources/practicals/:taskNumber/public-code?edition=original` and `/api/resources/preview/original/:taskNumber/*` already exist on the backend!
2. **Source Editor Is Editable by Default Without Required Read-Only Labels**:
   - `PracticalSandboxPage.tsx` left panel shows `"編輯中：..."` with an editable `<textarea>` and hydrated `savedCode` overwrite behavior, instead of defaulting to a strict **read-only original code viewer (`readOnly`)** labeled **`原始程式碼｜唯讀`**, with clear file name + relative path.
3. **Missing Explicit Section Labels & Real Interactive Image Inspector (`圖片檢視`)**:
   - The layout lacks the explicit labels **`原始程式碼｜唯讀`**, **`網站預覽｜原始作品`**, and **`圖片檢視`**.
   - Images only appear as a small preview when manually selecting an SVG/PNG tab on the left; there is no interactive image gallery + zoomable **圖片檢視** lightbox on the preview side for inspecting actual task assets (`images/*.jpg|png|gif`, `album5/*.jpg|gif`).
4. **Isolation Status**:
   - `IsolatedHtmlPreviewPane.tsx` correctly uses `HTML_PREVIEW_SANDBOX_ATTR = 'allow-scripts allow-forms allow-modals allow-popups allow-downloads'` (without `allow-same-origin`) and backend `/api/resources/preview/:edition/:taskNumber/*` enforces `Content-Security-Policy` sandbox isolation. This isolation MUST be preserved.

---

## 4. Area 3 Baseline — Logged-In Weakness Analysis (`#progress`)

### Files Inspected
- `frontend/src/components/weakness/WeaknessSubjectCard.tsx`
- `frontend/src/components/weakness/WeaknessSummaryBanner.tsx`
- `frontend/src/components/weakness/AdaptiveActionCard.tsx`
- `frontend/src/components/weakness/WeaknessRadarChart.tsx`
- `frontend/src/pages/public/LearningProgressPage.tsx`

### Findings
1. **Badge Line-Wrapping (`"重大弱點"` Wrapping Into Two Lines)**:
   - `WeaknessSubjectCard.tsx` (lines 96–137): header flex row lacks `gap` and left title block lacks `minWidth: 0; flex: 1`, while the status badge `<span>` (`重大弱點`, `中度弱點`, `尚待加強`, `穩定成長`, `精通掌握`) lacks `whiteSpace: 'nowrap'` and `flexShrink: 0`. Narrow card widths force `"重大\n弱點"` vertical two-line wrapping.
   - `WeaknessSummaryBanner.tsx` (lines 131–182): summary count badges (`重大弱點`, `中度弱點`, `精通`) lack `whiteSpace: 'nowrap'`, `flexShrink: 0`, and container `flexWrap: 'wrap'`.
   - `AdaptiveActionCard.tsx` (lines 109–134): card header badge lacks `whiteSpace: 'nowrap'`, `flexShrink: 0`, and parent `gap`.
2. **Motion**:
   - Cards, badges, progress bars, and recommendation panels currently render statically (or via basic width transition only), without sequential one-shot fade-in / fill animations respecting `prefers-reduced-motion`.
3. **Telemetry**:
   - Data comes from authenticated `studentWeaknessApi` (`/api/student/weakness-analysis*`), which will be kept strictly real and server-authenticated.
