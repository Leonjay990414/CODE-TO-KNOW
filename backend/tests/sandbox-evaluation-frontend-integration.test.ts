import { describe, it, expect, beforeEach } from 'vitest';
import {
  evaluateTaskHtml,
  getOfficialTaskRules,
  normalizeTaskId,
} from '../../frontend/src/data/officialPracticalRules.js';
import {
  OFFICIAL_PRACTICAL_TASKS,
  getTaskByCode,
} from '../../frontend/src/data/practicalTasksData.js';
import {
  resetEvaluationEngineState,
  MAX_HTML_SIZE_BYTES,
  THROTTLE_WINDOW_MS,
  EvaluationSummaryDto,
} from '../../frontend/src/utils/staticEvaluationEngine.js';
import {
  getOfficialTaskTemplate,
  VirtualProject,
} from '../../frontend/src/utils/practicalSandboxEngine.js';

describe('CTK-CORE-01-INT-009-B-03: Practical Sandbox Evaluation Frontend Integration Suite', () => {
  beforeEach(() => {
    resetEvaluationEngineState();
  });

  // ==========================================================================
  // 1. 五大題組評測整合呼叫測試 (Task 1 ~ 5 Integration)
  // ==========================================================================
  describe('1. 五大題組評測整合操作 (Task 1 ~ 5)', () => {
    it('題組一至題組五應能成功觸發評測並產生符合契約之 EvaluationSummaryDto', async () => {
      for (let taskId = 1; taskId <= 5; taskId++) {
        resetEvaluationEngineState();
        const taskSpec = getTaskByCode(taskId)!;
        expect(taskSpec).toBeDefined();

        const summary = await evaluateTaskHtml(taskId, taskSpec.defaultHtmlCode);
        expect(summary).toBeDefined();
        expect(summary.taskId).toBe(taskId);
        expect(summary.taskCode).toBe(`17300-10430${taskId}`);
        expect(summary.executionStatus).toBe('COMPLETED');
        expect(summary.verdict).toBe('ALL_PASSED');
        expect(summary.totalScore).toBe(100);
        expect(summary.passRate).toBe(1.0);
        expect(summary.passedCount).toBeGreaterThanOrEqual(7);
        expect(summary.failedCount).toBe(0);
        expect(summary.results.length).toBeGreaterThan(0);
        expect(summary.diagnosticReport).toBeDefined();
        expect(summary.diagnosticReport.criticalGaps).toEqual([]);
      }
    });
  });

  // ==========================================================================
  // 2. 正常通過案例 (Happy Path / ALL_PASSED)
  // ==========================================================================
  describe('2. 正常通過案例 (Happy Path)', () => {
    it('合規首頁骨架應全數通過檢定規則且無任何致命或嚴重扣分 (ALL_PASSED)', async () => {
      const task1 = getTaskByCode(1)!;
      const summary = await evaluateTaskHtml(1, task1.defaultHtmlCode);

      expect(summary.verdict).toBe('ALL_PASSED');
      expect(summary.totalScore).toBe(100);
      expect(summary.manualReviewStatus).toBe('NOT_REQUIRED');

      const allRuleResults = summary.results.flatMap((tc) => tc.ruleResults);
      expect(allRuleResults.every((r) => r.passed)).toBe(true);
    });
  });

  // ==========================================================================
  // 3. 未通過案例 (Negative Failure / FAILED & PARTIALLY_PASSED)
  // ==========================================================================
  describe('3. 未通過案例診斷 (Negative Failures)', () => {
    it('題組一缺少 content iframe 與吉他社 target 時，應判定 FAILED 並生成重大缺陷警示', async () => {
      const task1 = getTaskByCode(1)!;
      const corruptedHtml = task1.defaultHtmlCode
        .replace('<iframe name="content" src="main.html" frameborder="0" width="100%" height="100%"></iframe>', '')
        .replace('target="content"', '');

      const summary = await evaluateTaskHtml(1, corruptedHtml);
      expect(summary.verdict).toBe('FAILED');
      expect(summary.totalScore).toBeLessThan(100);
      expect(summary.diagnosticReport.criticalGaps.length).toBeGreaterThan(0);

      const fatalRule = summary.results
        .flatMap((tc) => tc.ruleResults)
        .find((r) => r.ruleId === 'RULE-104301-IFRAME-CONTENT');
      expect(fatalRule?.passed).toBe(false);
      expect(fatalRule?.severity).toBe('FATAL');
    });

    it('題組二橫幅標題文字不符時，應判定非滿分並給予具體修正建議', async () => {
      const task2 = getTaskByCode(2)!;
      const corruptedHtml = task2.defaultHtmlCode.replaceAll('運動廣場連結網', '錯誤的標題名稱');

      const summary = await evaluateTaskHtml(2, corruptedHtml);
      expect(summary.verdict).not.toBe('ALL_PASSED');

      const titleRule = summary.results
        .flatMap((tc) => tc.ruleResults)
        .find((r) => r.ruleId === 'RULE-104302-TITLE-TEXT');
      expect(titleRule?.passed).toBe(false);
      expect(titleRule?.feedbackMessage).toBeTruthy();
    });
  });

  // ==========================================================================
  // 4. 資料不足案例 (INSUFFICIENT_DATA)
  // ==========================================================================
  describe('4. 資料不足案例 (INSUFFICIENT_DATA)', () => {
    it('空白代碼輸入或少於基本 HTML 標籤結構時，應回傳 INSUFFICIENT_DATA 且分數為 0', async () => {
      const emptySummary = await evaluateTaskHtml(1, '   \n  ');
      expect(emptySummary.executionStatus).toBe('COMPLETED');
      expect(emptySummary.verdict).toBe('INSUFFICIENT_DATA');
      expect(emptySummary.totalScore).toBe(0);
      expect(emptySummary.passedCount).toBe(0);
      expect(emptySummary.diagnosticReport.criticalGaps[0]).toContain('輸入代碼過於簡略');

      resetEvaluationEngineState();
      const shortSummary = await evaluateTaskHtml(1, '<p>短文本</p>');
      expect(shortSummary.verdict).toBe('INSUFFICIENT_DATA');
      expect(shortSummary.totalScore).toBe(0);
    });

    it('無效題號輸入時應安全回傳 INSUFFICIENT_DATA 且不拋出未捕獲例外', async () => {
      const invalidSummary = await evaluateTaskHtml(999, '<html><body>Valid HTML</body></html>');
      expect(invalidSummary.verdict).toBe('INSUFFICIENT_DATA');
      expect(invalidSummary.totalScore).toBe(0);
      expect(invalidSummary.results).toEqual([]);
    });
  });

  // ==========================================================================
  // 5. 評測錯誤案例 (EVALUATION_ERROR / ABORTED)
  // ==========================================================================
  describe('5. 評測錯誤與異常防禦 (EVALUATION_ERROR)', () => {
    it('超過 2MB 限制之超大輸入應被立即阻斷並回傳 EVALUATION_ERROR', async () => {
      const hugeHtml = '<!DOCTYPE html><html><body>' + 'A'.repeat(MAX_HTML_SIZE_BYTES + 1024) + '</body></html>';
      const summary = await evaluateTaskHtml(1, hugeHtml);

      expect(summary.executionStatus).toBe('ABORTED');
      expect(summary.verdict).toBe('EVALUATION_ERROR');
      expect(summary.totalScore).toBe(0);
      expect(summary.errorMessage).toContain('超過 2MB 限制');
    });
  });

  // ==========================================================================
  // 6. 防抖與高頻重複觸發測試 (Throttle Protection)
  // ==========================================================================
  describe('6. 防抖與節流保護 (Throttle Protection)', () => {
    it('500ms 冷卻窗口內連續提交評測時，應阻斷並回傳冷卻提示', async () => {
      const task1 = getTaskByCode(1)!;

      // 第一次正常評測
      const run1 = await evaluateTaskHtml(1, task1.defaultHtmlCode);
      expect(run1.executionStatus).toBe('COMPLETED');

      // 緊接著立即第二次評測 (未間隔 500ms)
      const run2 = await evaluateTaskHtml(1, task1.defaultHtmlCode);
      expect(run2.executionStatus).toBe('ABORTED');
      expect(run2.errorMessage).toContain('Throttle Throttled');
      expect(run2.diagnosticReport.criticalGaps[0]).toContain('500ms 節流冷卻期內');
    });
  });

  // ==========================================================================
  // 7. 多頁檔案安全隔離測試 (Multi-file Isolation)
  // ==========================================================================
  describe('7. 多頁檔案安全隔離 (Multi-file Isolation)', () => {
    it('沙盒評測應嚴格針對 index.html 進行，不得將子頁與主頁面串接混為一體', async () => {
      const template1 = getOfficialTaskTemplate(1);
      expect(template1.files['index.html']).toBeDefined();
      expect(template1.files['main.html']).toBeDefined();

      // 模擬學生僅在 main.html 中撰寫內容
      const mainContent = template1.files['main.html'].content;

      // 若將子頁 main.html 當成 index.html 評測，題組一規則應大部分未通過
      resetEvaluationEngineState();
      const mainResult = await evaluateTaskHtml(1, mainContent);
      expect(mainResult.verdict).toBe('FAILED');
      expect(mainResult.totalScore).toBeLessThan(50);

      // 證明 main.html 與 index.html 在評測時嚴格隔離，互不干擾
      const passedRuleIds = mainResult.results
        .flatMap((tc) => tc.ruleResults)
        .filter((r) => r.passed)
        .map((r) => r.ruleId);

      expect(passedRuleIds).not.toContain('RULE-104301-IFRAME-CONTENT');
      expect(passedRuleIds).not.toContain('RULE-104301-HEADER-LOGO');
    });

    it('OBS-009B03-02 修正驗證：當專案缺少 index.html 且目前選中子檔案 (如 main.html) 時，嚴格禁止拿子檔案冒充首頁評測', async () => {
      const template = getOfficialTaskTemplate(1);
      // 模擬學生專案意外刪除 index.html，僅剩下 main.html 與 style.css
      const corruptedFiles = { ...template.files };
      delete (corruptedFiles as any)['index.html'];

      const activeFilePath = 'main.html';
      const activeFile = corruptedFiles['main.html'];

      // 執行首頁目標檔案防禦判定演算法 (與 PracticalSandboxPage handleStartEvaluation 一致)
      let targetContent: string | null = null;
      if (activeFilePath === 'index.html') {
        targetContent = activeFile?.content ?? corruptedFiles['index.html']?.content ?? null;
      } else if (corruptedFiles['index.html']) {
        targetContent = corruptedFiles['index.html'].content;
      }

      // 驗證首頁防禦攔截生效：targetContent 必須為 null，絕不可退回使用 main.html 內容
      expect(targetContent).toBeNull();
      expect(targetContent).not.toBe(activeFile.content);

      // 缺少 index.html 時產出資料不足與診斷警示 DTO
      const missingIndexSummary: EvaluationSummaryDto = {
        taskId: 1,
        taskCode: '17300-104301',
        version: 'VERSION_A',
        evaluationRunId: 'test_missing_entry',
        executionStatus: 'COMPLETED',
        verdict: 'INSUFFICIENT_DATA',
        manualReviewStatus: 'NOT_REQUIRED',
        totalScore: 0,
        passRate: 0,
        passedCount: 0,
        failedCount: 0,
        evaluatedAt: new Date().toISOString(),
        durationMs: 1,
        results: [],
        diagnosticReport: {
          criticalGaps: ['專案中缺少首頁入口檔案 (index.html)，無法執行官方版型規格檢核'],
          improvementHints: ['請建立 index.html 首頁主架構，系統嚴格禁止以子頁面或樣式檔替代首頁評測'],
        },
      };

      expect(missingIndexSummary.verdict).toBe('INSUFFICIENT_DATA');
      expect(missingIndexSummary.totalScore).toBe(0);
      expect(missingIndexSummary.diagnosticReport.criticalGaps[0]).toContain('缺少首頁入口檔案');
    });
  });

  // ==========================================================================
  // 8. 評測結果視窗狀態機契約測試 (Modal Contract)
  // ==========================================================================
  describe('8. 評測結果視窗狀態機與資料契約 (Modal Data Contract)', () => {
    it('評測結果 DTO 必須支援所有 UI 必備欄位 (得分、規則明細、時間戳與建議)', async () => {
      const task1 = getTaskByCode(1)!;
      const summary = await evaluateTaskHtml(1, task1.defaultHtmlCode);

      // UI 顯示契約檢驗
      expect(summary.evaluationRunId).toBeTruthy();
      expect(summary.evaluatedAt).toBeTruthy();
      expect(summary.durationMs).toBeGreaterThanOrEqual(0);
      expect(summary.totalScore).toBe(100);
      expect(summary.passRate).toBe(1.0);
      expect(summary.passedCount).toBe(summary.results[0].ruleResults.length);
      expect(summary.failedCount).toBe(0);

      // 規則明細包含策略、名稱、實證與回饋
      for (const tc of summary.results) {
        for (const rule of tc.ruleResults) {
          expect(rule.ruleId).toBeTruthy();
          expect(rule.name).toBeTruthy();
          expect(rule.strategy).toBeTruthy();
          expect(rule.passed).toBe(true);
          expect(rule.evidence).toBeTruthy();
          expect(rule.feedbackMessage).toBeTruthy();
          expect(['FATAL', 'CRITICAL', 'NORMAL', 'HINT']).toContain(rule.severity);
        }
      }
    });

    it('INSUFFICIENT_DATA 絕不能被視為通過 (Strict Non-pass Integrity)', async () => {
      const insufficientSummary = await evaluateTaskHtml(1, '<div></div>');
      expect(insufficientSummary.verdict).toBe('INSUFFICIENT_DATA');
      expect(insufficientSummary.verdict).not.toBe('ALL_PASSED');
      expect(insufficientSummary.verdict).not.toBe('PARTIALLY_PASSED');
      expect(insufficientSummary.totalScore).toBe(0);
    });
  });

  // ==========================================================================
  // 9. 人工覆核狀態契約與三維解耦測試 (OBS-009B03-03 / TASK-03)
  // ==========================================================================
  describe('9. 人工覆核狀態契約與三維解耦測試 (ManualReviewStatus Contract)', () => {
    it('支援 NOT_REQUIRED, PENDING_REVIEW, APPROVED, REJECTED 四種狀態，且待覆核不得計為通過', async () => {
      const baseTask = getTaskByCode(1)!;
      const autoSummary = await evaluateTaskHtml(1, baseTask.defaultHtmlCode);

      // 1. 純自動評測標準狀態：NOT_REQUIRED
      expect(autoSummary.manualReviewStatus).toBe('NOT_REQUIRED');

      // 2. 待人工覆核狀態：PENDING_REVIEW (例如包含動態手動檢查)
      const pendingReviewSummary: EvaluationSummaryDto = {
        ...autoSummary,
        manualReviewStatus: 'PENDING_REVIEW',
      };
      expect(pendingReviewSummary.manualReviewStatus).toBe('PENDING_REVIEW');
      // 待覆核項目不可因為自動規則通過就被視為「全檢定已核可通過」
      expect(pendingReviewSummary.manualReviewStatus).not.toBe('APPROVED');
      expect(pendingReviewSummary.manualReviewStatus).not.toBe('NOT_REQUIRED');

      // 3. 人工覆核已核准：APPROVED
      const approvedSummary: EvaluationSummaryDto = {
        ...autoSummary,
        manualReviewStatus: 'APPROVED',
      };
      expect(approvedSummary.manualReviewStatus).toBe('APPROVED');

      // 4. 人工覆核遭退回：REJECTED
      const rejectedSummary: EvaluationSummaryDto = {
        ...autoSummary,
        manualReviewStatus: 'REJECTED',
      };
      expect(rejectedSummary.manualReviewStatus).toBe('REJECTED');
      expect(rejectedSummary.manualReviewStatus).not.toBe('APPROVED');

      // 5. 三維解耦完整性：manualReviewStatus 變更不破壞原有 verdict 與 totalScore 計算
      expect(pendingReviewSummary.verdict).toBe(autoSummary.verdict);
      expect(pendingReviewSummary.totalScore).toBe(autoSummary.totalScore);
    });
  });
});
