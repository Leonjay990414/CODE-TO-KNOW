import { describe, it, expect, beforeEach } from 'vitest';
import {
  evaluateStaticHtml,
  resetEvaluationEngineState,
  validateSafeRegexPattern,
  TestCaseRule,
  EvaluationInput,
  MAX_HTML_SIZE_BYTES,
  MAX_RULES_PER_RUN,
  THROTTLE_WINDOW_MS,
} from '../../frontend/src/utils/staticEvaluationEngine.js';

describe('CTK-CORE-01-INT-009-B-01: Static DOMParser Evaluation Engine & Security Suite', () => {
  beforeEach(() => {
    resetEvaluationEngineState();
  });

  // ==========================================================================
  // 1. 正常 HTML (Happy Path) 測試
  // ==========================================================================
  describe('1. 正常 HTML 評測 (Happy Path)', () => {
    it('應正確解析標準 HTML 並全數通過符合規範之規則 (ALL_PASSED)', async () => {
      const html = `<!DOCTYPE html>
<html lang="zh-Hant">
<head>
  <meta charset="UTF-8">
  <title>國立科技高中─校園社團介紹網</title>
  <style>.layout-container { margin: 0 auto; width: 1024px; }</style>
</head>
<body>
  <div class="layout-container">
    <header class="site-header">
      <img src="images/logo.png" alt="國立科技高中校園社團介紹網" width="994" height="60">
    </header>
    <div class="marquee-bar">
      <span>歡迎光臨校園社團介紹網，參觀後請支持社團活動並熱烈參與</span>
    </div>
    <aside class="sidebar">
      <nav class="side-menu">
        <a href="guitar_history.html" target="content" class="menu-item">吉他社</a>
        <a href="index.html" target="_top" class="menu-item">回社團介紹首頁</a>
      </nav>
    </aside>
    <main class="content-frame">
      <iframe name="content" src="main.html"></iframe>
    </main>
  </div>
</body>
</html>`;

      const rules: TestCaseRule[] = [
        {
          ruleId: 'TC-104301-LAYOUT',
          name: '全站置中與容器寬度',
          strategy: 'DOM_QUERY',
          severity: 'FATAL',
          weight: 25,
          selector: '.layout-container',
          passMessage: '版面容器正確建立',
          failFeedback: {
            title: '缺少版面容器',
            description: '未找到 .layout-container 容器',
            suggestedFixZh: '請建立 class="layout-container" 之容器',
          },
        },
        {
          ruleId: 'TC-104301-IFRAME-TARGET',
          name: 'Iframe 內容區容器',
          strategy: 'DOM_QUERY',
          severity: 'FATAL',
          weight: 25,
          selector: 'iframe',
          attribute: 'name',
          expectedValue: 'content',
          passMessage: 'Iframe 容器正確包含 name="content"',
          failFeedback: {
            title: 'Iframe 屬性錯誤',
            description: 'iframe 未包含 name="content"',
            suggestedFixZh: '請為 iframe 加入 name="content" 屬性',
          },
        },
        {
          ruleId: 'TC-104301-MARQUEE-TEXT',
          name: '跑馬燈公告文字完全匹配',
          strategy: 'TEXT_CONTENT',
          severity: 'NORMAL',
          weight: 25,
          selector: '.marquee-bar',
          expectedValue: '歡迎光臨校園社團介紹網，參觀後請支持社團活動並熱烈參與',
          passMessage: '跑馬燈文字全字相符無錯字',
          failFeedback: {
            title: '跑馬燈文字錯漏字',
            description: '跑馬燈文字未完全匹配試題',
            suggestedFixZh: '請檢查是否有錯字或漏字',
          },
        },
        {
          ruleId: 'TC-104301-LINK-TOP',
          name: '回首頁 target="_top" 屬性',
          strategy: 'DOM_QUERY',
          severity: 'CRITICAL',
          weight: 25,
          selector: 'a[href="index.html"]',
          attribute: 'target',
          expectedValue: '_top',
          passMessage: '回首頁連結正確設定 target="_top"',
          failFeedback: {
            title: '回首頁目標屬性錯誤',
            description: '回首頁連結未設 target="_top"',
            suggestedFixZh: '請在回首頁 <a> 標籤加入 target="_top"',
          },
        },
      ];

      const input: EvaluationInput = {
        html,
        rules,
        taskId: 1,
        taskCode: '17300-104301',
        version: 'VERSION_A',
      };

      const result = await evaluateStaticHtml(input, { bypassThrottle: true });

      expect(result.executionStatus).toBe('COMPLETED');
      expect(result.verdict).toBe('ALL_PASSED');
      expect(result.totalScore).toBe(100);
      expect(result.passedCount).toBe(4);
      expect(result.failedCount).toBe(0);
      expect(result.diagnosticReport.criticalGaps).toHaveLength(0);
    });
  });

  // ==========================================================================
  // 2. 缺少必要元素與屬性不符合測試
  // ==========================================================================
  describe('2. 缺陷檢測 (Missing Elements & Attribute Mismatch)', () => {
    it('缺少必要之 iframe 元素時應觸發 FATAL 規則失敗並判定為 FAILED', async () => {
      const html = `<div class="layout-container"><p>無 iframe 內容區</p></div>`;
      const rules: TestCaseRule[] = [
        {
          ruleId: 'TC-IFRAME-REQ',
          name: 'Iframe 容器檢核',
          strategy: 'DOM_QUERY',
          severity: 'FATAL',
          weight: 50,
          selector: 'iframe[name="content"]',
          passMessage: 'Iframe 存在',
          failFeedback: {
            title: '缺少 iframe 容器',
            description: '找不到 iframe[name="content"]',
            suggestedFixZh: '請加入 <iframe name="content">',
          },
        },
      ];

      const result = await evaluateStaticHtml({ html, rules }, { bypassThrottle: true });

      expect(result.executionStatus).toBe('COMPLETED');
      expect(result.verdict).toBe('FAILED');
      expect(result.totalScore).toBe(0);
      expect(result.failedCount).toBe(1);
      expect(result.diagnosticReport.criticalGaps).toHaveLength(1);
      expect(result.diagnosticReport.criticalGaps[0]).toContain('缺少 iframe 容器');
    });

    it('元素屬性值不符合預期時應給予清晰的差異證據與扣分', async () => {
      const html = `<a href="results/leather1.html" target="_self">真皮皮包</a>`;
      const rules: TestCaseRule[] = [
        {
          ruleId: 'TC-TARGET-BLANK',
          name: '新視窗超連結檢驗',
          strategy: 'DOM_QUERY',
          severity: 'CRITICAL',
          weight: 40,
          selector: 'a[href*="leather1"]',
          attribute: 'target',
          expectedValue: '_blank',
          passMessage: '屬性正確設為 _blank',
          failFeedback: {
            title: '超連結未在新視窗開啟',
            description: '超連結 target 未設為 _blank',
            suggestedFixZh: '請將 target 屬性改為 "_blank"',
          },
        },
      ];

      const result = await evaluateStaticHtml({ html, rules }, { bypassThrottle: true });

      expect(result.executionStatus).toBe('COMPLETED');
      expect(result.verdict).toBe('FAILED');
      const ruleRes = result.results[0].ruleResults[0];
      expect(ruleRes.passed).toBe(false);
      expect(ruleRes.actualValue).toBe('_self');
      expect(ruleRes.evidence).toContain('實際為 "_self"');
      expect(ruleRes.evidence).toContain('預期為 "_blank"');
    });

    it('多項規則部分通過且無致命缺陷時應正確計算分數並判定為 PARTIALLY_PASSED', async () => {
      const html = `<div class="container">
        <h1>標題通過</h1>
        <p class="desc">文字錯誤</p>
      </div>`;

      const rules: TestCaseRule[] = [
        {
          ruleId: 'R1',
          name: 'H1 標題存在',
          strategy: 'DOM_QUERY',
          severity: 'NORMAL',
          weight: 70,
          selector: 'h1',
          passMessage: 'H1 存在',
          failFeedback: { title: '缺少 H1', description: '無 H1', suggestedFixZh: '加 H1' },
        },
        {
          ruleId: 'R2',
          name: '文字全字匹配',
          strategy: 'TEXT_CONTENT',
          severity: 'NORMAL',
          weight: 30,
          selector: '.desc',
          expectedValue: '正確文字',
          passMessage: '文字正確',
          failFeedback: { title: '文字不符', description: '文字不對', suggestedFixZh: '改文字' },
        },
      ];

      const result = await evaluateStaticHtml({ html, rules }, { bypassThrottle: true });

      expect(result.executionStatus).toBe('COMPLETED');
      expect(result.verdict).toBe('PARTIALLY_PASSED');
      expect(result.totalScore).toBe(70);
      expect(result.passedCount).toBe(1);
      expect(result.failedCount).toBe(1);
    });
  });

  // ==========================================================================
  // 3. 重複元素、空白輸入與非完整 HTML
  // ==========================================================================
  describe('3. 邊界與異常輸入 (Empty, Malformed & Duplicates)', () => {
    it('空白輸入或少於有效標籤字元時應判定為 INSUFFICIENT_DATA 且不扣分', async () => {
      const emptyInputs = ['', '   ', '   \n\t  ', '<html></html>'];

      for (const inputHtml of emptyInputs) {
        resetEvaluationEngineState();
        const result = await evaluateStaticHtml({ html: inputHtml, rules: [] }, { bypassThrottle: true });
        expect(result.executionStatus).toBe('COMPLETED');
        expect(result.verdict).toBe('INSUFFICIENT_DATA');
        expect(result.totalScore).toBe(0);
      }
    });

    it('不完整或未閉合之 HTML 標籤應安全解析不崩潰', async () => {
      const malformedHtml = `<div><p>未閉合段落<span>文字</div>`;
      const rules: TestCaseRule[] = [
        {
          ruleId: 'R-SPAN',
          name: '檢核 span 標籤',
          strategy: 'DOM_QUERY',
          severity: 'NORMAL',
          weight: 50,
          selector: 'span',
          passMessage: '找到 span',
          failFeedback: { title: '缺少 span', description: '未找到 span', suggestedFixZh: '加入 span' },
        },
      ];

      const result = await evaluateStaticHtml({ html: malformedHtml, rules }, { bypassThrottle: true });
      expect(result.executionStatus).toBe('COMPLETED');
      expect(result.passedCount).toBe(1);
    });

    it('重複元素應由 querySelectorAll 完整捕獲', async () => {
      const html = `<nav><a class="item">1</a><a class="item">2</a><a class="item">3</a></nav>`;
      const rules: TestCaseRule[] = [
        {
          ruleId: 'R-COUNT',
          name: '選單項目數量',
          strategy: 'DOM_QUERY',
          severity: 'NORMAL',
          weight: 50,
          selector: 'nav a.item',
          passMessage: '項目存在',
          failFeedback: { title: '無項目', description: '無項目', suggestedFixZh: '加入項目' },
        },
      ];

      const result = await evaluateStaticHtml({ html, rules }, { bypassThrottle: true });
      expect(result.executionStatus).toBe('COMPLETED');
      expect(result.results[0].ruleResults[0].passed).toBe(true);
      expect(result.results[0].ruleResults[0].actualValue).toBe(3);
    });
  });

  // ==========================================================================
  // 4. 強制安全限制測試 (2MB 上限, 規則超限, 節流, 併發鎖)
  // ==========================================================================
  describe('4. 強制安全限制 (Security Constraints)', () => {
    it('單次輸入超過 2MB 時應立即拒絕並回傳 EVALUATION_ERROR', async () => {
      // 建立約 2.1 MB 的超大 HTML
      const largeContent = 'a'.repeat(2.1 * 1024 * 1024);
      const largeHtml = `<div>${largeContent}</div>`;

      const result = await evaluateStaticHtml({ html: largeHtml, rules: [] }, { bypassThrottle: true });

      expect(result.executionStatus).toBe('ABORTED');
      expect(result.verdict).toBe('EVALUATION_ERROR');
      expect(result.errorMessage).toContain('2MB');
      expect(result.diagnosticReport.criticalGaps[0]).toContain('2MB 上限');
    });

    it('規則數量超過 100 條上限時應拒絕評測並回傳錯誤', async () => {
      const html = `<div><p>測試代碼</p></div>`;
      const rules: TestCaseRule[] = Array.from({ length: 101 }, (_, i) => ({
        ruleId: `R-${i}`,
        name: `規則 ${i}`,
        strategy: 'DOM_QUERY',
        severity: 'NORMAL',
        weight: 1,
        selector: 'div',
        passMessage: '通過',
        failFeedback: { title: '失敗', description: '失敗', suggestedFixZh: '修正' },
      }));

      const result = await evaluateStaticHtml({ html, rules }, { bypassThrottle: true });

      expect(result.executionStatus).toBe('ABORTED');
      expect(result.verdict).toBe('EVALUATION_ERROR');
      expect(result.errorMessage).toContain('規則數量超出上限');
    });

    it('500ms 節流冷卻：短時間內重複提交應被節流阻斷 (Throttle Protection)', async () => {
      const html = `<div><p>測試代碼</p></div>`;
      const rules: TestCaseRule[] = [
        {
          ruleId: 'R-DIV',
          name: 'DIV 檢驗',
          strategy: 'DOM_QUERY',
          severity: 'NORMAL',
          weight: 10,
          selector: 'div',
          passMessage: '通過',
          failFeedback: { title: '失敗', description: '失敗', suggestedFixZh: '修' },
        },
      ];

      // 第一次正常執行
      const first = await evaluateStaticHtml({ html, rules });
      expect(first.executionStatus).toBe('COMPLETED');

      // 立即（< 500ms）進行第二次提交
      const second = await evaluateStaticHtml({ html, rules });
      expect(second.executionStatus).toBe('ABORTED');
      expect(second.verdict).toBe('EVALUATION_ERROR');
      expect(second.errorMessage).toContain('Throttle');
      expect(second.diagnosticReport.criticalGaps[0]).toContain('節流冷卻期內');
    });

    it('規則格式錯誤（缺少 ruleId 或 strategy）應返回明確錯誤', async () => {
      const html = `<div><p>測試代碼</p></div>`;
      const malformedRules = [
        {
          ruleId: '',
          name: '無 ID 規則',
          strategy: 'DOM_QUERY',
          severity: 'NORMAL',
          weight: 10,
          passMessage: 'ok',
          failFeedback: { title: 'x', description: 'x', suggestedFixZh: 'x' },
        } as TestCaseRule,
      ];

      const result = await evaluateStaticHtml({ html, rules: malformedRules }, { bypassThrottle: true });
      expect(result.executionStatus).toBe('ABORTED');
      expect(result.verdict).toBe('EVALUATION_ERROR');
      expect(result.errorMessage).toContain('規則格式');
    });

    it('潛在 ReDoS 巢狀量詞正規式規則應被安全攔截拒絕', () => {
      const dangerousPatterns = [
        '(a+)+',
        '(.*)*',
        '([a-zA-Z]+)+',
        'a{1,5}{1,5}',
      ];

      for (const pat of dangerousPatterns) {
        const check = validateSafeRegexPattern(pat);
        expect(check.isSafe).toBe(false);
        expect(check.reason).toContain('ReDoS');
      }

      // 安全正規式應允許
      const safeCheck = validateSafeRegexPattern('margin\\s*:\\s*(?:0\\s+auto|auto\\s+auto)');
      expect(safeCheck.isSafe).toBe(true);
    });
  });

  // ==========================================================================
  // 5. 不執行學生 JavaScript 的強制驗證
  // ==========================================================================
  describe('5. 不執行學生腳本防護 (Zero Script Execution)', () => {
    it('HTML 內包含惡意或死迴圈 JavaScript 時，絕對不被執行，全域環境零污染', async () => {
      // 模擬可能注入全域狀態或發動 XSS 的學生腳本
      (globalThis as any).__pwned_marker__ = undefined;
      (globalThis as any).__xss_marker__ = undefined;

      const dangerousHtml = `<!DOCTYPE html>
<html>
<head>
  <script>
    globalThis.__pwned_marker__ = 'ATTACK_SUCCESSFUL';
  </script>
</head>
<body onload="globalThis.__xss_marker__ = 'ONLOAD_TRIGGERED'">
  <img src="invalid_image.jpg" onerror="globalThis.__xss_marker__ = 'ONERROR_TRIGGERED'">
  <div class="test-target">安全內容</div>
</body>
</html>`;

      const rules: TestCaseRule[] = [
        {
          ruleId: 'R-SAFE',
          name: '安全標籤檢驗',
          strategy: 'DOM_QUERY',
          severity: 'NORMAL',
          weight: 100,
          selector: '.test-target',
          passMessage: '標籤存在',
          failFeedback: { title: '失敗', description: '失敗', suggestedFixZh: '修' },
        },
      ];

      const result = await evaluateStaticHtml({ html: dangerousHtml, rules }, { bypassThrottle: true });

      expect(result.executionStatus).toBe('COMPLETED');
      expect(result.verdict).toBe('ALL_PASSED');

      // 關鍵斷言：全域變數絕不可被惡意腳本改寫！
      expect((globalThis as any).__pwned_marker__).toBeUndefined();
      expect((globalThis as any).__xss_marker__).toBeUndefined();
    });
  });
});
