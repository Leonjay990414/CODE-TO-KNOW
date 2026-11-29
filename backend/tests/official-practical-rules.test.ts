import { describe, it, expect, beforeEach } from 'vitest';
import {
  getOfficialTaskRules,
  getAllOfficialTaskRules,
  getOfficialRuleById,
  evaluateTaskHtml,
  normalizeTaskId,
  TASK_104301_RULES,
  TASK_104302_RULES,
  TASK_104303_RULES,
  TASK_104304_RULES,
  TASK_104305_RULES,
  OfficialTaskRule,
} from '../../frontend/src/data/officialPracticalRules.js';
import {
  OFFICIAL_PRACTICAL_TASKS,
  getTaskByCode,
} from '../../frontend/src/data/practicalTasksData.js';
import {
  resetEvaluationEngineState,
} from '../../frontend/src/utils/staticEvaluationEngine.js';

describe('CTK-CORE-01-INT-009-B-02: Official Practical Evaluation Rules Suite', () => {
  beforeEach(() => {
    resetEvaluationEngineState();
  });

  // ==========================================================================
  // 1. 規則庫載入與結構完整性檢驗
  // ==========================================================================
  describe('1. 官方規則庫載入與資料結構完整性', () => {
    it('應成功載入 5 大正式題組之規則庫，每題至少 6 條官方規則', () => {
      const allRules = getAllOfficialTaskRules();
      expect(Object.keys(allRules)).toHaveLength(5);

      for (let taskId = 1; taskId <= 5; taskId++) {
        const rules = allRules[taskId];
        expect(rules).toBeDefined();
        expect(rules.length).toBeGreaterThanOrEqual(6);
        expect(rules.every((r) => r.taskId === taskId)).toBe(true);
        expect(rules.every((r) => r.enabled)).toBe(true);
      }
    });

    it('所有規則均具備完整之官方出處與必要屬性欄位', () => {
      const allRules = getAllOfficialTaskRules();
      for (const rules of Object.values(allRules)) {
        for (const rule of rules) {
          expect(rule.ruleId).toMatch(/^RULE-10430\d-[A-Z0-9-]+$/);
          expect(rule.name).toBeTruthy();
          expect(rule.ruleName).toBe(rule.name);
          expect(rule.description).toBeTruthy();
          expect(rule.strategy).toBeTruthy();
          expect(rule.evaluationStrategy).toBe(rule.strategy);
          expect(['FATAL', 'CRITICAL', 'NORMAL', 'HINT']).toContain(rule.severity);
          expect(rule.sourceReference).toBeTruthy();
          expect(rule.sourceReference).toContain('173003B12');
          expect(rule.weight).toBeGreaterThan(0);
          expect(rule.passMessage).toBeTruthy();
          expect(rule.failFeedback).toBeDefined();
          expect(rule.failFeedback.title).toBeTruthy();
          expect(rule.failFeedback.description).toBeTruthy();
          expect(rule.failFeedback.suggestedFixZh).toBeTruthy();
        }
      }
    });

    it('normalizeTaskId 與 getOfficialTaskRules 應支援各種數字與字串格式', () => {
      expect(normalizeTaskId(1)).toBe(1);
      expect(normalizeTaskId('1')).toBe(1);
      expect(normalizeTaskId('17300-104301')).toBe(1);
      expect(normalizeTaskId('104303')).toBe(3);
      expect(normalizeTaskId(99)).toBeUndefined();
      expect(normalizeTaskId('invalid-code')).toBeUndefined();

      expect(getOfficialTaskRules(1).length).toBe(TASK_104301_RULES.length);
      expect(getOfficialTaskRules('17300-104302').length).toBe(TASK_104302_RULES.length);
      expect(getOfficialTaskRules('999')).toEqual([]);
    });

    it('getOfficialRuleById 能精確檢索特定規則', () => {
      const rule = getOfficialRuleById('RULE-104301-LAYOUT');
      expect(rule).toBeDefined();
      expect(rule?.taskId).toBe(1);
      expect(rule?.severity).toBe('FATAL');

      expect(getOfficialRuleById('NON-EXISTING-RULE')).toBeUndefined();
    });
  });

  // ==========================================================================
  // 2. 正向測試：五大題組官方示範骨架全數通過 (ALL_PASSED)
  // ==========================================================================
  describe('2. 正向評測：五大題組官方骨架符合規範', () => {
    it('題組一 (104301 校園社團介紹網) 示範代碼應獲得 ALL_PASSED (100 分)', async () => {
      const task1 = getTaskByCode(1)!;
      expect(task1).toBeDefined();

      const result = await evaluateTaskHtml(1, task1.defaultHtmlCode);
      expect(result.executionStatus).toBe('COMPLETED');
      expect(result.verdict).toBe('ALL_PASSED');
      expect(result.totalScore).toBe(100);
      expect(result.passRate).toBe(1.0);
      expect(result.manualReviewStatus).toBe('NOT_REQUIRED');
    });

    it('題組二 (104302 運動廣場連結網) 示範代碼應獲得 ALL_PASSED (100 分)', async () => {
      resetEvaluationEngineState();
      const task2 = getTaskByCode(2)!;
      expect(task2).toBeDefined();

      const result = await evaluateTaskHtml(2, task2.defaultHtmlCode);
      expect(result.executionStatus).toBe('COMPLETED');
      expect(result.verdict).toBe('ALL_PASSED');
      expect(result.totalScore).toBe(100);
      expect(result.passRate).toBe(1.0);
    });

    it('題組三 (104303 國家公園介紹網) 示範代碼應獲得 ALL_PASSED (100 分)', async () => {
      resetEvaluationEngineState();
      const task3 = getTaskByCode(3)!;
      expect(task3).toBeDefined();

      const result = await evaluateTaskHtml(3, task3.defaultHtmlCode);
      expect(result.executionStatus).toBe('COMPLETED');
      expect(result.verdict).toBe('ALL_PASSED');
      expect(result.totalScore).toBe(100);
      expect(result.passRate).toBe(1.0);
    });

    it('題組四 (104304 網路行銷購物網) 示範代碼應獲得 ALL_PASSED (100 分)', async () => {
      resetEvaluationEngineState();
      const task4 = getTaskByCode(4)!;
      expect(task4).toBeDefined();

      const result = await evaluateTaskHtml(4, task4.defaultHtmlCode);
      expect(result.executionStatus).toBe('COMPLETED');
      expect(result.verdict).toBe('ALL_PASSED');
      expect(result.totalScore).toBe(100);
      expect(result.passRate).toBe(1.0);
    });

    it('題組五 (104305 書曼的旅遊相簿) 示範代碼應獲得 ALL_PASSED (100 分)', async () => {
      resetEvaluationEngineState();
      const task5 = getTaskByCode(5)!;
      expect(task5).toBeDefined();

      const result = await evaluateTaskHtml(5, task5.defaultHtmlCode);
      expect(result.executionStatus).toBe('COMPLETED');
      expect(result.verdict).toBe('ALL_PASSED');
      expect(result.totalScore).toBe(100);
      expect(result.passRate).toBe(1.0);
    });
  });

  // ==========================================================================
  // 3. 負向測試：故意注入試題違規與扣分缺陷
  // ==========================================================================
  describe('3. 負向評測：考場扣分地雷與語意缺陷診斷', () => {
    it('題組一缺少 content iframe 與吉他社 target 錯誤時應判定 FAILED 並精確回報診斷', async () => {
      resetEvaluationEngineState();
      const task1 = getTaskByCode(1)!;
      // 竄改：移除 iframe 並將 guitar_history.html 的 target 移除
      const corruptedHtml = task1.defaultHtmlCode
        .replace('<iframe name="content" src="main.html" frameborder="0" width="100%" height="100%"></iframe>', '')
        .replace('target="content"', '');

      const result = await evaluateTaskHtml(1, corruptedHtml);
      expect(result.executionStatus).toBe('COMPLETED');
      expect(result.verdict).toBe('FAILED');
      expect(result.totalScore).toBeLessThan(100);

      const failedRules = result.results.flatMap((tc) =>
        tc.ruleResults.filter((r) => !r.passed)
      );
      const failedRuleIds = failedRules.map((r) => r.ruleId);
      expect(failedRuleIds).toContain('RULE-104301-IFRAME-CONTENT');
      expect(failedRuleIds).toContain('RULE-104301-NAV-TARGET');
    });

    it('題組三 park.mp3 缺少 download 屬性時應判定規則未通過', async () => {
      resetEvaluationEngineState();
      const task3 = getTaskByCode(3)!;
      const corruptedHtml = task3.defaultHtmlCode.replace(
        '<a href="park.mp3" download>檔案下載</a>',
        '<a href="park.mp3">檔案下載</a>'
      );

      const result = await evaluateTaskHtml(3, corruptedHtml);
      expect(result.verdict).toBe('PARTIALLY_PASSED');
      const dlRule = result.results[0].ruleResults.find(
        (r) => r.ruleId === 'RULE-104303-DOWNLOAD-LINK'
      );
      expect(dlRule?.passed).toBe(false);
      expect(dlRule?.feedbackMessage).toContain('未包含 download 屬性');
    });

    it('題組四跑馬燈文字錯字或漏字時應判定跑馬燈規則失敗', async () => {
      resetEvaluationEngineState();
      const task4 = getTaskByCode(4)!;
      const corruptedHtml = task4.defaultHtmlCode.replace(
        '大家來購物網！精品商品特價大拍賣！要買要快！',
        '大家來購物網！精品商品特價大拍賣！要買要慢！' // 一字之差
      );

      const result = await evaluateTaskHtml(4, corruptedHtml);
      const marqueeRule = result.results[0].ruleResults.find(
        (r) => r.ruleId === 'RULE-104304-MARQUEE'
      );
      expect(marqueeRule?.passed).toBe(false);
    });

    it('題組五缺少 autoplay 屬性時應判定音訊自動播放規則失敗', async () => {
      resetEvaluationEngineState();
      const task5 = getTaskByCode(5)!;
      const corruptedHtml = task5.defaultHtmlCode.replace('autoplay', '');

      const result = await evaluateTaskHtml(5, corruptedHtml);
      const audioRule = result.results[0].ruleResults.find(
        (r) => r.ruleId === 'RULE-104305-AUDIO-AUTOPLAY'
      );
      expect(audioRule?.passed).toBe(false);
    });
  });

  // ==========================================================================
  // 4. 題組隔離性與跨題防呆測試
  // ==========================================================================
  describe('4. 題組隔離性與跨題防呆 (Task Isolation)', () => {
    it('題組一規則執行於題組二 HTML 代碼時，應大量未通過，絕不發生跨題誤判', async () => {
      resetEvaluationEngineState();
      const task2 = getTaskByCode(2)!;

      // 拿題組二代碼評測題組一規則
      const result = await evaluateTaskHtml(1, task2.defaultHtmlCode);
      expect(result.verdict).toBe('FAILED');
      expect(result.passRate).toBeLessThan(50);

      const passedRuleIds = result.results[0].ruleResults
        .filter((r) => r.passed)
        .map((r) => r.ruleId);

      // 題組一特有的跑馬燈、吉他社 target 等絕不可能在題組二通過
      expect(passedRuleIds).not.toContain('RULE-104301-MARQUEE');
      expect(passedRuleIds).not.toContain('RULE-104301-NAV-TARGET');
      expect(passedRuleIds).not.toContain('RULE-104301-HEADER-LOGO');
    });

    it('無效題組代號時應安全返回 INSUFFICIENT_DATA 或 0 分無規則評測', async () => {
      resetEvaluationEngineState();
      const result = await evaluateTaskHtml('non-existent-task', '<html><body>Hello</body></html>');
      expect(result.executionStatus).toBe('COMPLETED');
      expect(result.verdict).toBe('INSUFFICIENT_DATA');
      expect(result.totalScore).toBe(0);
      expect(result.results).toEqual([]);
    });
  });
});
