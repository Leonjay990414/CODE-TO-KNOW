/**
 * CODE TO KNOW (碼上學) - 術科靜態 DOMParser 自動評測核心引擎
 * 
 * 任務代號：CTK-CORE-01-INT-009-B-01
 * 依據規範：INT-009-A (R2.1 FINAL DECISION)
 * 
 * 核心職責：
 * 1. 接收不可變 HTML 原始碼字串快照。
 * 2. 使用 DOMParser 進行純靜態 DOM 樹與語意標籤解析（第一階段主要評測方式）。
 * 3. 嚴格不執行學生提交的 JavaScript（不使用 eval / new Function，不執行 script 標籤）。
 * 4. 支援 DOM_QUERY, CODE_REGEX, TEXT_CONTENT, COMPUTED_STYLE 四大靜態檢核策略。
 * 5. 標準化三維狀態輸出 (ExecutionStatus, EvaluationVerdict, ManualReviewStatus)。
 * 6. 落實 10 大強制安全限制（2MB 上限、500ms 節流、併發鎖、ReDoS 防護、資料最小化）。
 */

// ============================================================================
// 一、型別定義 (Types & Interfaces)
// ============================================================================

export type CheckStrategy = 'DOM_QUERY' | 'CODE_REGEX' | 'TEXT_CONTENT' | 'COMPUTED_STYLE';
export type RuleSeverity = 'FATAL' | 'CRITICAL' | 'NORMAL' | 'HINT';

export type EvaluationExecutionStatus = 
  | 'DRAFT'
  | 'SUBMITTED'
  | 'QUEUED'
  | 'EVALUATING'
  | 'COMPLETED'
  | 'ABORTED';

export type EvaluationVerdict = 
  | 'ALL_PASSED'
  | 'PARTIALLY_PASSED'
  | 'FAILED'
  | 'EVALUATION_ERROR'
  | 'INSUFFICIENT_DATA'
  | 'USER_CANCELLED';

export type ManualReviewStatus = 
  | 'NOT_REQUIRED'
  | 'PENDING_REVIEW'
  | 'APPROVED'
  | 'REJECTED';

export interface TestCaseRule {
  ruleId: string;
  name: string;
  strategy: CheckStrategy;
  severity: RuleSeverity;
  weight: number; // 0 ~ 100
  testCaseId?: string;
  targetFile?: string;
  selector?: string;
  attribute?: string;
  expectedValue?: string | number | boolean;
  regexPattern?: string;
  regexFlags?: string;
  computedProperty?: string;
  passMessage: string;
  failFeedback: {
    title: string;
    description: string;
    suggestedFixZh: string;
    referenceStepNumber?: number;
  };
}

export interface RuleExecutionResult {
  ruleId: string;
  name: string;
  strategy: CheckStrategy;
  passed: boolean;
  actualValue?: string | number | boolean | null;
  expectedValue?: string | number | boolean;
  feedbackMessage: string;
  evidence: string;
  referenceStepNumber?: number;
  severity: RuleSeverity;
  weight: number;
}

export interface TestCaseExecutionResult {
  testCaseId: string;
  title: string;
  isPassed: boolean;
  scoreEarned: number;
  maxScore: number;
  ruleResults: RuleExecutionResult[];
}

export interface EvaluationSummaryDto {
  taskId?: number;
  taskCode?: string;
  version?: 'VERSION_A' | 'VERSION_B';
  evaluationRunId: string;
  executionStatus: EvaluationExecutionStatus;
  verdict?: EvaluationVerdict;
  manualReviewStatus: ManualReviewStatus;
  totalScore: number;
  passRate: number;
  passedCount: number;
  failedCount: number;
  evaluatedAt: string;
  durationMs: number;
  results: TestCaseExecutionResult[];
  diagnosticReport: {
    criticalGaps: string[];
    improvementHints: string[];
  };
  errorMessage?: string;
}

export interface EvaluationInput {
  html: string;
  rules: TestCaseRule[];
  taskId?: number;
  taskCode?: string;
  version?: 'VERSION_A' | 'VERSION_B';
  evaluationRunId?: string;
  manualReviewStatus?: ManualReviewStatus;
}

export interface EvaluationEngineOptions {
  bypassThrottle?: boolean;
  maxHtmlSizeBytes?: number;
  maxRulesPerRun?: number;
  throttleWindowMs?: number;
}

// ============================================================================
// 二、安全常數與全域約束 (Security Constraints)
// ============================================================================

export const MAX_HTML_SIZE_BYTES = 2 * 1024 * 1024; // 2MB
export const MAX_RULES_PER_RUN = 100;
export const MAX_CONCURRENT_EVALUATIONS = 1;
export const THROTTLE_WINDOW_MS = 500; // 500ms 節流冷卻 (非解析時間上限)
export const MAX_REGEX_PATTERN_LENGTH = 250;

let lastEvaluationCompletedTimestamp = 0;
let activeEvaluationCount = 0;

/**
 * 測試專用：重置引擎內部節流與併發狀態
 */
export function resetEvaluationEngineState(): void {
  lastEvaluationCompletedTimestamp = 0;
  activeEvaluationCount = 0;
}

/**
 * 檢查正則表達式是否屬於安全子集，防範災難性回溯 (ReDoS Prevention)
 */
export function validateSafeRegexPattern(pattern: string): { isSafe: boolean; reason?: string } {
  if (!pattern || typeof pattern !== 'string') {
    return { isSafe: false, reason: '正規式規則為空或型別不正確' };
  }
  if (pattern.length > MAX_REGEX_PATTERN_LENGTH) {
    return { isSafe: false, reason: `正規式長度超出安全上限 (${pattern.length} > ${MAX_REGEX_PATTERN_LENGTH})` };
  }

  // 檢測危險的巢狀量詞模式，例如 (a+)+, (.*)*, ([a-z]+)+
  const dangerousNestedQuantifiers = [
    /\([^)]*[+*]\)[+*]/,
    /\([^)]*\{[0-9]+,?[0-9]*\}\)[+*]/,
    /\([^)]*[+*]\)\{[0-9]+,?[0-9]*\}/,
    /([+*]|\{[0-9]+,?[0-9]*\})\s*([+*]|\{[0-9]+,?[0-9]*\})/,
  ];

  for (const dangerous of dangerousNestedQuantifiers) {
    if (dangerous.test(pattern)) {
      return { isSafe: false, reason: '偵測到潛在 ReDoS 巢狀量詞模式，已阻斷執行' };
    }
  }

  try {
    new RegExp(pattern);
    return { isSafe: true };
  } catch (err: any) {
    return { isSafe: false, reason: `無效的正規式語法: ${err.message}` };
  }
}

// ============================================================================
// 三、輕量原生 DOMParser 抽象與 Node.js 備援相容實作 (LightweightDOMParser)
// ============================================================================

export interface DOMElementLike {
  tagName: string;
  attributes: Record<string, string>;
  children: DOMElementLike[];
  parentElement: DOMElementLike | null;
  textContent: string;
  getAttribute(name: string): string | null;
  hasAttribute(name: string): boolean;
  querySelector(selector: string): DOMElementLike | null;
  querySelectorAll(selector: string): DOMElementLike[];
  getElementsByTagName(tagName: string): DOMElementLike[];
}

export interface DOMDocumentLike {
  title: string;
  head: DOMElementLike | null;
  body: DOMElementLike | null;
  documentElement: DOMElementLike;
  querySelector(selector: string): DOMElementLike | null;
  querySelectorAll(selector: string): DOMElementLike[];
  getElementsByTagName(tagName: string): DOMElementLike[];
}

/**
 * 簡易屬性比對引擎
 */
function matchesSelector(el: DOMElementLike, selector: string): boolean {
  const s = selector.trim();
  if (!s) return false;

  // 支援選擇器群組 (逗號分隔，如 header img, .site-header img)
  if (s.includes(',')) {
    const subSelectors = s.split(',').map((p) => p.trim()).filter(Boolean);
    return subSelectors.some((sub) => matchesSelector(el, sub));
  }

  // 處理複合選擇器，例如 a.menu-item[target="myFrame"] 或 header > img
  if (s.includes(' > ')) {
    const parts = s.split(' > ').map(p => p.trim());
    if (parts.length === 2) {
      if (!matchesSelector(el, parts[1])) return false;
      return el.parentElement ? matchesSelector(el.parentElement, parts[0]) : false;
    }
  }

  if (s.includes(' ')) {
    const parts = s.split(/\s+/);
    if (parts.length === 2) {
      if (!matchesSelector(el, parts[1])) return false;
      let cur = el.parentElement;
      while (cur) {
        if (matchesSelector(cur, parts[0])) return true;
        cur = cur.parentElement;
      }
      return false;
    }
  }

  // 單一節點條件拆解 (Tag, Class, ID, Attributes)
  let remaining = s;
  let tagMatch: string | null = null;
  const tagRegex = /^([a-zA-Z0-9_-]+)/;
  const m = remaining.match(tagRegex);
  if (m) {
    tagMatch = m[1].toUpperCase();
    remaining = remaining.substring(m[1].length);
  }

  if (tagMatch && el.tagName !== tagMatch) {
    return false;
  }

  // 先解析並剔除屬性選擇器 [attr="value"], [attr*="value"], [attr]，避免屬性值中含有點 (如 index.html) 干擾 class 比對
  const attrRegex = /\[([a-zA-Z0-9_-]+)(?:([*~|^$]?=)(?:"([^"]*)"|'([^']*)'|([^\]]+)))?\]/g;
  let attrM: RegExpExecArray | null;
  while ((attrM = attrRegex.exec(remaining)) !== null) {
    const attrName = attrM[1].toLowerCase();
    const op = attrM[2];
    const expected = attrM[3] ?? attrM[4] ?? attrM[5];

    if (!el.hasAttribute(attrName)) {
      return false;
    }
    if (op && expected !== undefined) {
      const actual = el.getAttribute(attrName) || '';
      if (op === '=' && actual !== expected) {
        return false;
      }
      if (op === '*=' && !actual.includes(expected)) return false;
      if (op === '^=' && !actual.startsWith(expected)) return false;
      if (op === '$=' && !actual.endsWith(expected)) return false;
    }
  }
  // 將已處理之屬性選擇器自 remaining 中清除
  remaining = remaining.replace(attrRegex, '');

  // ID 選擇器 #id
  const idRegex = /#([a-zA-Z0-9_-]+)/g;
  let idM: RegExpExecArray | null;
  while ((idM = idRegex.exec(remaining)) !== null) {
    if (el.getAttribute('id') !== idM[1]) return false;
  }

  // Class 選擇器 .class
  const classRegex = /\.([a-zA-Z0-9_-]+)/g;
  let classM: RegExpExecArray | null;
  while ((classM = classRegex.exec(remaining)) !== null) {
    const classAttr = el.getAttribute('class') || '';
    const classes = classAttr.split(/\s+/);
    if (!classes.includes(classM[1])) return false;
  }

  return true;
}

function traverseFindAll(root: DOMElementLike, selector: string, results: DOMElementLike[]): void {
  for (const child of root.children) {
    if (matchesSelector(child, selector)) {
      results.push(child);
    }
    traverseFindAll(child, selector, results);
  }
}

/**
 * 輕量 HTML 樹節點實作 (適用於 Node.js 測試環境及瀏覽器備援)
 */
export class SimpleElement implements DOMElementLike {
  public tagName: string;
  public attributes: Record<string, string> = {};
  public children: DOMElementLike[] = [];
  public parentElement: DOMElementLike | null = null;
  public _ownText: string = '';

  get textContent(): string {
    const childText = this.children.map(c => c.textContent).join('');
    return this._ownText + childText;
  }

  set textContent(val: string) {
    this._ownText = val;
  }

  constructor(tagName: string) {
    this.tagName = tagName.toUpperCase();
  }

  getAttribute(name: string): string | null {
    const key = name.toLowerCase();
    return this.attributes[key] !== undefined ? this.attributes[key] : null;
  }

  hasAttribute(name: string): boolean {
    return this.attributes[name.toLowerCase()] !== undefined;
  }

  querySelector(selector: string): DOMElementLike | null {
    const list: DOMElementLike[] = [];
    traverseFindAll(this, selector, list);
    return list.length > 0 ? list[0] : null;
  }

  querySelectorAll(selector: string): DOMElementLike[] {
    const list: DOMElementLike[] = [];
    traverseFindAll(this, selector, list);
    return list;
  }

  getElementsByTagName(tagName: string): DOMElementLike[] {
    const target = tagName.toUpperCase();
    const list: DOMElementLike[] = [];
    const traverse = (el: DOMElementLike) => {
      for (const child of el.children) {
        if (target === '*' || child.tagName === target) {
          list.push(child);
        }
        traverse(child);
      }
    };
    traverse(this);
    return list;
  }
}

export class SimpleDocument implements DOMDocumentLike {
  public title: string = '';
  public head: DOMElementLike | null = null;
  public body: DOMElementLike | null = null;
  public documentElement: DOMElementLike;

  constructor() {
    this.documentElement = new SimpleElement('HTML');
  }

  querySelector(selector: string): DOMElementLike | null {
    if (matchesSelector(this.documentElement, selector)) return this.documentElement;
    return this.documentElement.querySelector(selector);
  }

  querySelectorAll(selector: string): DOMElementLike[] {
    const list: DOMElementLike[] = [];
    if (matchesSelector(this.documentElement, selector)) list.push(this.documentElement);
    traverseFindAll(this.documentElement, selector, list);
    return list;
  }

  getElementsByTagName(tagName: string): DOMElementLike[] {
    const list: DOMElementLike[] = [];
    if (tagName.toUpperCase() === 'HTML' || tagName === '*') {
      list.push(this.documentElement);
    }
    const sub = this.documentElement.getElementsByTagName(tagName);
    return list.concat(sub);
  }
}

/**
 * 簡易安全 HTML 字串解析器 (無外部依賴、不執行任何腳本)
 */
export function parseHtmlToSimpleDoc(html: string): DOMDocumentLike {
  const doc = new SimpleDocument();
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  if (titleMatch) {
    doc.title = titleMatch[1].trim();
  }

  // 移除非必要之 DOCTYPE 與 HTML 註解
  const sanitized = html
    .replace(/<!DOCTYPE[^>]*>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '');

  const tagTokenRegex = /<\/?([a-zA-Z0-9_-]+)((?:\s+[a-zA-Z0-9_-]+(?:=(?:"[^"]*"|'[^']*'|[^>\s]+))?)*)\s*(\/?)>|([^<]+)/g;

  const stack: SimpleElement[] = [doc.documentElement as SimpleElement];
  const voidTags = new Set(['AREA', 'BASE', 'BR', 'COL', 'EMBED', 'HR', 'IMG', 'INPUT', 'LINK', 'META', 'PARAM', 'SOURCE', 'TRACK', 'WBR']);

  let match: RegExpExecArray | null;
  while ((match = tagTokenRegex.exec(sanitized)) !== null) {
    const isClosing = match[0].startsWith('</');
    const tagName = match[1] ? match[1].toUpperCase() : null;
    const rawAttrs = match[2];
    const isSelfClosing = match[3] === '/' || (tagName ? voidTags.has(tagName) : false);
    const textData = match[4];

    if (textData) {
      const top = stack[stack.length - 1];
      if (top) {
        top.textContent += textData;
      }
      continue;
    }

    if (!tagName) continue;

    if (isClosing) {
      // 閉合標籤：尋找堆疊中最近之同名節點並閉合
      for (let i = stack.length - 1; i > 0; i--) {
        if (stack[i].tagName === tagName) {
          stack.length = i;
          break;
        }
      }
    } else {
      // 開啟標籤：解析屬性並建立子節點
      const el = new SimpleElement(tagName);
      if (rawAttrs) {
        const attrRegex = /([a-zA-Z0-9_-]+)(?:=(?:"([^"]*)"|'([^']*)'|([^>\s]+)))?/g;
        let aMatch: RegExpExecArray | null;
        while ((aMatch = attrRegex.exec(rawAttrs)) !== null) {
          const aName = aMatch[1].toLowerCase();
          const aVal = aMatch[2] ?? aMatch[3] ?? aMatch[4] ?? '';
          el.attributes[aName] = aVal;
        }
      }

      const parent = stack[stack.length - 1];
      if (parent) {
        el.parentElement = parent;
        parent.children.push(el);
      }

      if (tagName === 'HEAD' && !doc.head) doc.head = el;
      if (tagName === 'BODY' && !doc.body) doc.body = el;

      if (!isSelfClosing) {
        stack.push(el);
      }
    }
  }

  return doc;
}

/**
 * 跨環境 DOM 樹解析抽象：在瀏覽器環境使用原生 DOMParser；在 Node 環境使用 SimpleDocument
 */
export function parseDocument(html: string): DOMDocumentLike {
  if (typeof DOMParser !== 'undefined') {
    try {
      const parser = new DOMParser();
      const nativeDoc = parser.parseFromString(html, 'text/html');
      return nativeDoc as unknown as DOMDocumentLike;
    } catch {
      // 若原生 DOMParser 異常則回退至內建輕量解析器
      return parseHtmlToSimpleDoc(html);
    }
  }
  return parseHtmlToSimpleDoc(html);
}

// ============================================================================
// 四、單項規則評測執行器 (Rule Evaluator)
// ============================================================================

export function evaluateSingleRule(
  rule: TestCaseRule,
  doc: DOMDocumentLike,
  rawHtml: string
): RuleExecutionResult {
  const result: RuleExecutionResult = {
    ruleId: rule.ruleId,
    name: rule.name,
    strategy: rule.strategy,
    passed: false,
    feedbackMessage: '',
    evidence: '',
    referenceStepNumber: rule.failFeedback.referenceStepNumber,
    severity: rule.severity,
    weight: rule.weight,
  };

  try {
    switch (rule.strategy) {
      case 'DOM_QUERY': {
        if (!rule.selector) {
          result.passed = false;
          result.evidence = '規則設定錯誤：缺少必要之 selector 參數';
          result.feedbackMessage = rule.failFeedback.description;
          return result;
        }

        const elements = doc.querySelectorAll(rule.selector);
        if (!elements || elements.length === 0) {
          result.passed = false;
          result.evidence = `未找到符合選取器「${rule.selector}」的 DOM 元素`;
          result.actualValue = null;
          result.expectedValue = rule.expectedValue ?? '存在元素';
          result.feedbackMessage = rule.failFeedback.description;
          return result;
        }

        const targetEl = elements[0];

        // 屬性檢查
        if (rule.attribute) {
          const actualAttr = targetEl.getAttribute(rule.attribute);
          result.actualValue = actualAttr;
          result.expectedValue = rule.expectedValue;

          if (rule.expectedValue !== undefined) {
            const expectedStr = String(rule.expectedValue).trim();
            const actualStr = String(actualAttr ?? '').trim();
            if (actualStr === expectedStr) {
              result.passed = true;
              result.evidence = `元素 <${targetEl.tagName.toLowerCase()}> 屬性 ${rule.attribute}="${actualAttr}" 符合預期`;
              result.feedbackMessage = rule.passMessage;
            } else {
              result.passed = false;
              result.evidence = `元素 <${targetEl.tagName.toLowerCase()}> 屬性 ${rule.attribute} 實際為 "${actualAttr}"，預期為 "${rule.expectedValue}"`;
              result.feedbackMessage = rule.failFeedback.description;
            }
          } else {
            // 只檢查屬性是否存在
            if (targetEl.hasAttribute(rule.attribute)) {
              result.passed = true;
              result.evidence = `元素 <${targetEl.tagName.toLowerCase()}> 包含指定屬性 ${rule.attribute}`;
              result.feedbackMessage = rule.passMessage;
            } else {
              result.passed = false;
              result.evidence = `元素 <${targetEl.tagName.toLowerCase()}> 缺少指定屬性 ${rule.attribute}`;
              result.feedbackMessage = rule.failFeedback.description;
            }
          }
          return result;
        }

        // 若無指定屬性，僅要求元素存在即視為通過
        result.passed = true;
        result.evidence = `成功找到 ${elements.length} 個符合「${rule.selector}」之元素 (首個為 <${targetEl.tagName.toLowerCase()}>)`;
        result.actualValue = elements.length;
        result.feedbackMessage = rule.passMessage;
        return result;
      }

      case 'TEXT_CONTENT': {
        const targetEl = rule.selector ? doc.querySelector(rule.selector) : doc.body;
        if (!targetEl) {
          result.passed = false;
          result.evidence = `找不到選取器「${rule.selector}」之文本宿主元素`;
          result.actualValue = null;
          result.feedbackMessage = rule.failFeedback.description;
          return result;
        }

        const text = (targetEl.textContent || '').replace(/\s+/g, ' ').trim();
        result.actualValue = text;
        result.expectedValue = rule.expectedValue;

        if (rule.expectedValue !== undefined) {
          const expected = String(rule.expectedValue).trim();
          if (text.includes(expected)) {
            result.passed = true;
            result.evidence = `文字內容完整包含預期字串 "${expected}"`;
            result.feedbackMessage = rule.passMessage;
          } else {
            result.passed = false;
            result.evidence = `實際文字內容 "${text.substring(0, 40)}..." 未包含預期字串 "${expected}"`;
            result.feedbackMessage = rule.failFeedback.description;
          }
        } else {
          result.passed = text.length > 0;
          result.evidence = `元素文字長度為 ${text.length} 字元`;
          result.feedbackMessage = result.passed ? rule.passMessage : rule.failFeedback.description;
        }
        return result;
      }

      case 'CODE_REGEX': {
        if (!rule.regexPattern) {
          result.passed = false;
          result.evidence = '規則設定錯誤：缺少 regexPattern 參數';
          result.feedbackMessage = rule.failFeedback.description;
          return result;
        }

        const check = validateSafeRegexPattern(rule.regexPattern);
        if (!check.isSafe) {
          result.passed = false;
          result.evidence = `正規式安全校驗失敗：${check.reason}`;
          result.feedbackMessage = '正規式規則未通過安全白名單檢驗';
          return result;
        }

        const re = new RegExp(rule.regexPattern, rule.regexFlags || 'i');
        const match = re.exec(rawHtml);
        if (match) {
          result.passed = true;
          result.actualValue = match[0];
          result.evidence = `原始碼命中特徵規則「${rule.regexPattern}」: "${match[0]}"`;
          result.feedbackMessage = rule.passMessage;
        } else {
          result.passed = false;
          result.actualValue = null;
          result.evidence = `原始碼未命中特徵規則「${rule.regexPattern}」`;
          result.feedbackMessage = rule.failFeedback.description;
        }
        return result;
      }

      case 'COMPUTED_STYLE': {
        // 靜態 CSS / Style 樣式宣告檢驗
        if (!rule.computedProperty) {
          result.passed = false;
          result.evidence = '規則設定錯誤：缺少 computedProperty 參數';
          result.feedbackMessage = rule.failFeedback.description;
          return result;
        }

        const targetEl = rule.selector ? doc.querySelector(rule.selector) : doc.body;
        const inlineStyle = targetEl ? (targetEl.getAttribute('style') || '') : '';

        // 收集 style 標籤或 inline style 的宣告
        const styleRegex = new RegExp(`${rule.computedProperty}\\s*:\\s*([^;]+)`, 'i');
        const m = inlineStyle.match(styleRegex) || rawHtml.match(styleRegex);

        if (m) {
          const actualVal = m[1].trim();
          result.actualValue = actualVal;
          result.expectedValue = rule.expectedValue;

          if (rule.expectedValue !== undefined) {
            const expectedStr = String(rule.expectedValue).trim();
            if (actualVal.toLowerCase().includes(expectedStr.toLowerCase())) {
              result.passed = true;
              result.evidence = `樣式屬性 ${rule.computedProperty} 宣告值 "${actualVal}" 包含預期值 "${expectedStr}"`;
              result.feedbackMessage = rule.passMessage;
            } else {
              result.passed = false;
              result.evidence = `樣式屬性 ${rule.computedProperty} 實際為 "${actualVal}"，預期包含 "${expectedStr}"`;
              result.feedbackMessage = rule.failFeedback.description;
            }
          } else {
            result.passed = true;
            result.evidence = `檢出樣式屬性 ${rule.computedProperty}="${actualVal}"`;
            result.feedbackMessage = rule.passMessage;
          }
        } else {
          result.passed = false;
          result.actualValue = null;
          result.evidence = `未在原始碼或元素樣式中檢出 ${rule.computedProperty} 屬性宣告`;
          result.feedbackMessage = rule.failFeedback.description;
        }
        return result;
      }

      default:
        result.passed = false;
        result.evidence = `不支援的檢核策略：${rule.strategy}`;
        result.feedbackMessage = '未知檢核策略';
        return result;
    }
  } catch (err: any) {
    result.passed = false;
    result.evidence = `檢核執行發生例外：${err.message}`;
    result.feedbackMessage = '檢核執行異常';
    return result;
  }
}

// ============================================================================
// 五、靜態自動評測主引擎 (Main Static Evaluation Engine)
// ============================================================================

export async function evaluateStaticHtml(
  input: EvaluationInput,
  options: EvaluationEngineOptions = {}
): Promise<EvaluationSummaryDto> {
  const startTime = Date.now();
  const runId = input.evaluationRunId || (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `run-${Date.now()}`);

  const maxHtmlSize = options.maxHtmlSizeBytes ?? MAX_HTML_SIZE_BYTES;
  const maxRules = options.maxRulesPerRun ?? MAX_RULES_PER_RUN;
  const throttleWindow = options.throttleWindowMs ?? THROTTLE_WINDOW_MS;

  // 1. 併發防護檢查
  if (activeEvaluationCount >= MAX_CONCURRENT_EVALUATIONS) {
    return {
      taskId: input.taskId,
      taskCode: input.taskCode,
      version: input.version,
      evaluationRunId: runId,
      executionStatus: 'ABORTED',
      verdict: 'EVALUATION_ERROR',
      manualReviewStatus: input.manualReviewStatus || 'NOT_REQUIRED',
      totalScore: 0,
      passRate: 0,
      passedCount: 0,
      failedCount: 0,
      evaluatedAt: new Date().toISOString(),
      durationMs: Date.now() - startTime,
      results: [],
      diagnosticReport: {
        criticalGaps: ['評測引擎忙碌中：同時僅允許 1 個評測任務運行，請稍候重試'],
        improvementHints: ['請避免併發或過度頻繁點擊評測按鈕'],
      },
      errorMessage: '併發請求超限 (Concurrent Evaluation Lock)',
    };
  }

  // 2. 500ms 節流檢查 (Throttle Cooling)
  const now = Date.now();
  if (!options.bypassThrottle && (now - lastEvaluationCompletedTimestamp < throttleWindow)) {
    const remaining = throttleWindow - (now - lastEvaluationCompletedTimestamp);
    return {
      taskId: input.taskId,
      taskCode: input.taskCode,
      version: input.version,
      evaluationRunId: runId,
      executionStatus: 'ABORTED',
      verdict: 'EVALUATION_ERROR',
      manualReviewStatus: input.manualReviewStatus || 'NOT_REQUIRED',
      totalScore: 0,
      passRate: 0,
      passedCount: 0,
      failedCount: 0,
      evaluatedAt: new Date().toISOString(),
      durationMs: Date.now() - startTime,
      results: [],
      diagnosticReport: {
        criticalGaps: [`評測請求過於頻繁：尚在 500ms 節流冷卻期內 (剩餘 ${remaining}ms)`],
        improvementHints: ['請等待至少 500ms 後再次提交評測'],
      },
      errorMessage: '請求過於頻繁 (Throttle Throttled)',
    };
  }

  // 鎖定併發計數器
  activeEvaluationCount++;

  try {
    const rawHtml = input.html || '';

    // 3. 輸入大小檢核 (2MB 上限)
    const byteLength = typeof TextEncoder !== 'undefined'
      ? new TextEncoder().encode(rawHtml).length
      : encodeURI(rawHtml).split(/%..|./).length - 1;
    if (byteLength > maxHtmlSize) {
      return {
        taskId: input.taskId,
        taskCode: input.taskCode,
        version: input.version,
        evaluationRunId: runId,
        executionStatus: 'ABORTED',
        verdict: 'EVALUATION_ERROR',
        manualReviewStatus: input.manualReviewStatus || 'NOT_REQUIRED',
        totalScore: 0,
        passRate: 0,
        passedCount: 0,
        failedCount: 0,
        evaluatedAt: new Date().toISOString(),
        durationMs: Date.now() - startTime,
        results: [],
        diagnosticReport: {
          criticalGaps: [`代碼大小超出 2MB 上限 (當前大小: ${(byteLength / (1024 * 1024)).toFixed(2)} MB)`],
          improvementHints: ['請檢查是否夾帶超大 Base64 圖檔或非必要二進位字串'],
        },
        errorMessage: '輸入代碼超過 2MB 限制',
      };
    }

    // 4. 空白與資料不足檢核 (INSUFFICIENT_DATA)
    const trimmed = rawHtml.trim();
    if (trimmed.length < 15 || !/<[a-z][\s\S]*>/i.test(trimmed)) {
      return {
        taskId: input.taskId,
        taskCode: input.taskCode,
        version: input.version,
        evaluationRunId: runId,
        executionStatus: 'COMPLETED',
        verdict: 'INSUFFICIENT_DATA',
        manualReviewStatus: input.manualReviewStatus || 'NOT_REQUIRED',
        totalScore: 0,
        passRate: 0,
        passedCount: 0,
        failedCount: 0,
        evaluatedAt: new Date().toISOString(),
        durationMs: Date.now() - startTime,
        results: [],
        diagnosticReport: {
          criticalGaps: ['輸入代碼過於簡略或未包含基本 HTML 標籤結構'],
          improvementHints: ['請依據步驟指引編寫基本的 HTML 骨架與容器標籤'],
        },
      };
    }

    // 5. 規則集數量檢核 (上限 100 條)
    const rules = input.rules || [];
    if (rules.length > maxRules) {
      return {
        taskId: input.taskId,
        taskCode: input.taskCode,
        version: input.version,
        evaluationRunId: runId,
        executionStatus: 'ABORTED',
        verdict: 'EVALUATION_ERROR',
        manualReviewStatus: input.manualReviewStatus || 'NOT_REQUIRED',
        totalScore: 0,
        passRate: 0,
        passedCount: 0,
        failedCount: 0,
        evaluatedAt: new Date().toISOString(),
        durationMs: Date.now() - startTime,
        results: [],
        diagnosticReport: {
          criticalGaps: [`測試規則數量 (${rules.length}) 超出單次上限 (${maxRules})`],
          improvementHints: ['請縮減單次評測規則數量'],
        },
        errorMessage: '規則數量超出上限',
      };
    }

    // 6. 規則格式基本校驗
    for (const r of rules) {
      if (!r.ruleId || !r.strategy) {
        return {
          taskId: input.taskId,
          taskCode: input.taskCode,
          version: input.version,
          evaluationRunId: runId,
          executionStatus: 'ABORTED',
          verdict: 'EVALUATION_ERROR',
          manualReviewStatus: input.manualReviewStatus || 'NOT_REQUIRED',
          totalScore: 0,
          passRate: 0,
          passedCount: 0,
          failedCount: 0,
          evaluatedAt: new Date().toISOString(),
          durationMs: Date.now() - startTime,
          results: [],
          diagnosticReport: {
            criticalGaps: [`規則格式錯誤：存在缺少 ruleId 或 strategy 的無效規則`],
            improvementHints: ['請修正 TestCase 規格定義'],
          },
          errorMessage: '規則格式格式錯誤',
        };
      }
    }

    // 7. 執行 DOMParser 靜態解析 (完全不執行 JavaScript)
    let doc: DOMDocumentLike;
    try {
      doc = parseDocument(rawHtml);
    } catch (parseErr: any) {
      return {
        taskId: input.taskId,
        taskCode: input.taskCode,
        version: input.version,
        evaluationRunId: runId,
        executionStatus: 'ABORTED',
        verdict: 'EVALUATION_ERROR',
        manualReviewStatus: input.manualReviewStatus || 'NOT_REQUIRED',
        totalScore: 0,
        passRate: 0,
        passedCount: 0,
        failedCount: 0,
        evaluatedAt: new Date().toISOString(),
        durationMs: Date.now() - startTime,
        results: [],
        diagnosticReport: {
          criticalGaps: [`HTML 靜態解析失敗：${parseErr.message}`],
          improvementHints: ['請檢查 HTML 標籤結構完整性'],
        },
        errorMessage: 'DOM 解析失敗',
      };
    }

    // 8. 逐項規則求值與評分彙整
    const ruleExecutionResults: RuleExecutionResult[] = [];
    let totalWeight = 0;
    let earnedWeight = 0;
    let passedCount = 0;
    let failedCount = 0;
    let hasFatalFailure = false;

    const criticalGaps: string[] = [];
    const improvementHints: string[] = [];

    // 按 TestCase 分組彙整
    const testCaseMap = new Map<string, { title: string; rules: RuleExecutionResult[]; maxScore: number; earnedScore: number }>();

    for (const rule of rules) {
      const weight = rule.weight > 0 ? rule.weight : 10;
      totalWeight += weight;

      const rResult = evaluateSingleRule(rule, doc, rawHtml);
      ruleExecutionResults.push(rResult);

      const tcId = rule.testCaseId || 'DEFAULT_TC';
      if (!testCaseMap.has(tcId)) {
        testCaseMap.set(tcId, {
          title: rule.name,
          rules: [],
          maxScore: 0,
          earnedScore: 0,
        });
      }
      const tcGroup = testCaseMap.get(tcId)!;
      tcGroup.rules.push(rResult);
      tcGroup.maxScore += weight;

      if (rResult.passed) {
        passedCount++;
        earnedWeight += weight;
        tcGroup.earnedScore += weight;
      } else {
        failedCount++;
        if (rule.severity === 'FATAL') {
          hasFatalFailure = true;
          criticalGaps.push(`【重大缺陷】${rule.failFeedback.title}: ${rResult.evidence}`);
        } else if (rule.severity === 'CRITICAL') {
          criticalGaps.push(`【嚴重扣分】${rule.failFeedback.title}: ${rResult.evidence}`);
        } else {
          improvementHints.push(`${rule.failFeedback.title}: ${rResult.evidence}`);
        }
      }
    }

    // 計算百分制總分
    const totalScore = totalWeight > 0 ? Math.round((earnedWeight / totalWeight) * 100) : 100;
    const passRate = rules.length > 0 ? Number((passedCount / rules.length).toFixed(2)) : 1.0;

    // 判定最終 Verdict
    let verdict: EvaluationVerdict = 'FAILED';
    if (failedCount === 0 && rules.length > 0) {
      verdict = 'ALL_PASSED';
    } else if (totalScore >= 60 && !hasFatalFailure) {
      verdict = 'PARTIALLY_PASSED';
    } else {
      verdict = 'FAILED';
    }

    const tcResults: TestCaseExecutionResult[] = [];
    testCaseMap.forEach((val, key) => {
      tcResults.push({
        testCaseId: key,
        title: val.title,
        isPassed: val.earnedScore === val.maxScore && val.maxScore > 0,
        scoreEarned: val.earnedScore,
        maxScore: val.maxScore,
        ruleResults: val.rules,
      });
    });

    return {
      taskId: input.taskId,
      taskCode: input.taskCode,
      version: input.version,
      evaluationRunId: runId,
      executionStatus: 'COMPLETED',
      verdict,
      manualReviewStatus: input.manualReviewStatus || 'NOT_REQUIRED',
      totalScore,
      passRate,
      passedCount,
      failedCount,
      evaluatedAt: new Date().toISOString(),
      durationMs: Date.now() - startTime,
      results: tcResults,
      diagnosticReport: {
        criticalGaps,
        improvementHints,
      },
    };
  } finally {
    // 釋放併發鎖並記錄完成時間戳
    activeEvaluationCount = Math.max(0, activeEvaluationCount - 1);
    lastEvaluationCompletedTimestamp = Date.now();
  }
}
