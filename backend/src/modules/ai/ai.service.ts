import { prisma } from '../../config/database.js';
import { AppError, BadRequestError, NotFoundError } from '../../utils/errors.js';
import { assertResourceOwnership, OwnershipActor } from '../../utils/ownership.js';
import { findQuestionByIdOrKey } from '../../utils/question-id.js';
import {
  AiAskInput,
  AiAssistantRole,
  AiChatInput,
  AiCodeReviewInput,
  AiExplainInput,
  AiStudyAssistantInput,
  CreateAiSessionInput,
  SendAiMessageInput,
} from './ai.schema.js';
import { ragService, AiRagCitation, RagSearchFilters } from './rag.service.js';
import {
  generateWithOllamaQwen,
  getOllamaConfig,
  listSanitizedModels,
  probeOllamaStatus,
  resolveActiveQwenModel,
  SanitizedOllamaModel,
} from './providers/ollama-qwen.provider.js';
import { getLangflowStatus } from './providers/langflow.client.js';
import {
  AiRuntimeTelemetrySnapshot,
  AiUsageLimits,
  getAiGovernanceConfig,
  getAiTelemetrySnapshot,
  recordAiTelemetry,
} from './ai.telemetry.js';

const TAIWAN_ID_REGEX = /[A-Z][1289]\d{8}/g;
const TAIWAN_PHONE_REGEX = /09\d{2}-?\d{3}-?\d{3}/g;
const EMAIL_REGEX = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;

const CHEATING_PATTERNS = [
  /直接給我.*(代碼|程式碼|答案|解答)/i,
  /幫我寫(完)?.*(整份|題組|全部|作業)/i,
  /(把|將).*(題組|題目).*(全部|完整).*代碼/i,
  /不要廢話.*(直接|給我).*(code|代碼)/i,
  /copy\s*paste|複製貼上/i,
];

const STAGE_LABELS: Record<number, string> = {
  1: '第 1 階（觀念聚焦）',
  2: '第 2 階（思考破題）',
  3: '第 3 階（邊界提點）',
  4: '第 4 階（架構解構）',
};

const ROLE_PROFILES: Record<
  AiAssistantRole,
  { labelZh: string; systemFocus: string; socraticPrompt: string }
> = {
  RESOURCE_TUTOR: {
    labelZh: '資源中心與檢定素材導覽助教',
    systemFocus:
      '聚焦 17300 題組一至五與共同科目 PDF／有聲教材／素材資料夾規範（images/、results/、park/、album5/）及版本差異。',
    socraticPrompt:
      '請先確認你目前開啟的題組編號與素材目錄結構，對照上方參考清單核對檔名與相對路徑是否一致。',
  },
  QUESTION_EXPLAINER: {
    labelZh: '學科題庫觀念解析助教',
    systemFocus:
      '聚焦 17300 專業學科與 90006–90011 共同科目的題幹關鍵字、肯定／否定判斷與易混淆選項辨析，引導學生自己推論正解。',
    socraticPrompt:
      '請先圈出題幹中的關鍵限定詞（如「錯誤／不可／除外」或特定協定／法規名詞），試著比較各選項與核心原理的差異。',
  },
  CODE_HELPER: {
    labelZh: 'HTML / CSS / iframe 除錯教練',
    systemFocus:
      '聚焦 HTML5 文件宣告、盒模型寬度、margin: 0 auto 水平置中、iframe name/target 連動與 float/flex 排版除錯。',
    socraticPrompt:
      '先鎖定畫面異常發生的區塊（頁首、選單、內容框或子頁面），逐一檢查元素寬度、target 名稱與相對路徑。',
  },
  WRONG_COACH: {
    labelZh: '錯題診斷與觀念修復教練',
    systemFocus:
      '結合學生未熟練錯題脈絡與考點記憶口訣，幫助學生定位盲點並建立跨題類比能力。',
    socraticPrompt:
      '這類錯誤常源自關鍵條件混淆；請試著用自己的話重述「為何正確選項成立、其他干擾項錯在哪裡」。',
  },
  LEARNING_ANALYST: {
    labelZh: '學習進度與弱點分析顧問',
    systemFocus:
      '協助學生拆解學科各工作項目與術科五大題組的複習優先順序，建立具體可執行的練習節奏。',
    socraticPrompt:
      '建議先處理錯題數最高或佔比最大的核心單元，完成一輪精準複習後再進行限時模擬檢核。',
  },
  GENERAL_ASSISTANT: {
    labelZh: 'CODE TO KNOW 碼上學學習助教',
    systemFocus:
      '整合 17300 學科／術科五大題組與共同科目知識庫，提供循序漸進的蘇格拉底式學習引導。',
    socraticPrompt:
      '請說明你目前的作答思路或卡關處（例如版面尺寸、目標框架或題幹選項），我們一步步拆解確認。',
  },
};

export type AiEngineMode = 'OLLAMA_QWEN_RAG' | 'LOCAL_RAG_SOCRATIC';
export type AiEngineProvider = 'OLLAMA_QWEN' | 'LOCAL_RAG';

export interface AiServiceStatus {
  mode: AiEngineMode;
  provider: AiEngineProvider;
  llmConnected: boolean;
  ollamaReachable: boolean;
  qwenModelReady: boolean;
  ollamaModel: string;
  langflowConfigured: boolean;
  ragCorpusCount: number;
  supportsPersistence: boolean;
  aiEnabled: boolean;
  disclaimerZh: string;
}

export interface AiHealthStatus {
  status: 'healthy' | 'disabled';
  aiEnabled: boolean;
  mode: AiEngineMode;
  provider: AiEngineProvider;
  llmConnected: boolean;
  ollamaReachable: boolean;
  qwenModelReady: boolean;
  ollamaModel: string;
  langflowConfigured: boolean;
  ragCorpusCount: number;
  usageLimits: AiUsageLimits;
  telemetry: AiRuntimeTelemetrySnapshot;
  checkedAt: string;
}

export interface AiModelsStatus {
  configuredModel: string;
  activeModel: string | null;
  ollamaReachable: boolean;
  qwenModelReady: boolean;
  models: SanitizedOllamaModel[];
  licenseNotice: string;
}

export const STATIC_CODE_RULES_COUNT = 35;

export interface StaticCodeRuleFinding {
  ruleId: string;
  category: 'HTML' | 'CSS' | 'JS' | 'ACCESSIBILITY' | 'EXAM_SPEC';
  severity: 'ERROR' | 'WARNING' | 'INFO';
  message: string;
}

interface StaticCodeRuleDefinition {
  ruleId: string;
  category: StaticCodeRuleFinding['category'];
  severity: StaticCodeRuleFinding['severity'];
  check: (code: string, language: string) => string | null;
}

function countUnbalancedBraces(code: string): boolean {
  let depth = 0;
  for (let i = 0; i < code.length; i += 1) {
    const ch = code[i];
    if (ch === '{') depth += 1;
    else if (ch === '}') {
      depth -= 1;
      if (depth < 0) return true;
    }
  }
  return depth !== 0;
}

const STATIC_35_CODE_RULES: readonly StaticCodeRuleDefinition[] = [
  // HTML & 17300 Exam Spec (R01 - R14)
  {
    ruleId: 'R01',
    category: 'HTML',
    severity: 'ERROR',
    check: (code) =>
      /<html\b/i.test(code) && !/<!DOCTYPE\s+html>/i.test(code)
        ? '缺少 HTML5 <!DOCTYPE html> 文件宣告，容易導致排版切換至怪異模式。'
        : null,
  },
  {
    ruleId: 'R02',
    category: 'ACCESSIBILITY',
    severity: 'WARNING',
    check: (code) =>
      /<html\b(?![^>]*\blang=)[^>]*>/i.test(code)
        ? '建議在 <html> 標籤補上 lang="zh-Hant"（或對應語系屬性）以符合無障礙與標準規範。'
        : null,
  },
  {
    ruleId: 'R03',
    category: 'HTML',
    severity: 'ERROR',
    check: (code) =>
      /<head\b/i.test(code) && !/<meta\b[^>]*charset=/i.test(code)
        ? '在 <head> 區塊缺少 <meta charset="UTF-8"> 編碼宣告，中文內容可能出現亂碼。'
        : null,
  },
  {
    ruleId: 'R04',
    category: 'HTML',
    severity: 'WARNING',
    check: (code) =>
      /<head\b/i.test(code) && !/<title\b/i.test(code)
        ? '在 <head> 區塊缺少 <title> 頁面標題標籤，請確認考題要求之網頁標題。'
        : null,
  },
  {
    ruleId: 'R05',
    category: 'HTML',
    severity: 'INFO',
    check: (code) =>
      /<head\b/i.test(code) && !/<meta\b[^>]*name=["']viewport["']/i.test(code)
        ? '未偵測到 viewport 設定（若題組要求固定版寬可保留，響應式頁面則建議補上）。'
        : null,
  },
  {
    ruleId: 'R06',
    category: 'ACCESSIBILITY',
    severity: 'ERROR',
    check: (code) =>
      /<img\b(?![^>]*\balt=)[^>]*>/i.test(code)
        ? '偵測到 <img> 標籤缺少 alt 替代文字屬性（考場無障礙與扣分重點）。'
        : null,
  },
  {
    ruleId: 'R07',
    category: 'EXAM_SPEC',
    severity: 'WARNING',
    check: (code) =>
      /<a\b/i.test(code) && !/target=/i.test(code)
        ? '連結 <a> 尚未設定 target 屬性，請確認題組規定須於指定框架（如 name="main" 或 "content"）或視窗開啟。'
        : null,
  },
  {
    ruleId: 'R08',
    category: 'HTML',
    severity: 'WARNING',
    check: (code) =>
      /<a\b[^>]*\bhref\s*=\s*(?:""|''|"#")/i.test(code)
        ? '偵測到空連結或佔位連結（href="" 或 href="#"），交卷前請確認是否已指向正確頁面。'
        : null,
  },
  {
    ruleId: 'R09',
    category: 'EXAM_SPEC',
    severity: 'ERROR',
    check: (code) =>
      /<iframe\b(?![^>]*\bname=)[^>]*>/i.test(code)
        ? '偵測到 <iframe> 缺少 name 屬性，將無法讓選單連結的 target 屬性正確切換子頁面。'
        : null,
  },
  {
    ruleId: 'R10',
    category: 'HTML',
    severity: 'WARNING',
    check: (code) =>
      /<(?:font|center|marquee|blink)\b/i.test(code)
        ? '偵測到已淘汰的表現標籤（如 <font>、<center>、<marquee>），建議改以 CSS 樣式控制。'
        : null,
  },
  {
    ruleId: 'R11',
    category: 'EXAM_SPEC',
    severity: 'ERROR',
    check: (code) =>
      /<input\b[^>]*type\s*=\s*["']?radio["']?(?![^>]*\bname=)/i.test(code)
        ? '單選鈕 <input type="radio"> 缺少 name 屬性，同一組單選鈕須使用相同 name 才能互斥單選。'
        : null,
  },
  {
    ruleId: 'R12',
    category: 'ACCESSIBILITY',
    severity: 'INFO',
    check: (code) =>
      /<(input|select|textarea)\b/i.test(code) && !/(<label\b|aria-label=)/i.test(code)
        ? '表單控制項建議搭配 <label> 或 aria-label，提升表單點擊體驗與無障礙語意。'
        : null,
  },
  {
    ruleId: 'R13',
    category: 'ACCESSIBILITY',
    severity: 'INFO',
    check: (code) =>
      /<table\b/i.test(code) && !/<th\b/i.test(code)
        ? '表格 <table> 中未使用 <th> 表頭儲存格，若有欄位標題建議改用 <th> 區分語意。'
        : null,
  },
  {
    ruleId: 'R14',
    category: 'HTML',
    severity: 'WARNING',
    check: (code) =>
      /\bon(?:click|load|error|mouseover)\s*=/i.test(code)
        ? '偵測到行內事件屬性（如 onclick/onload），建議改用 addEventListener 分離結構與行為。'
        : null,
  },

  // CSS & Layout (R15 - R25)
  {
    ruleId: 'R15',
    category: 'CSS',
    severity: 'WARNING',
    check: (code) =>
      /text-align\s*:\s*center/i.test(code) && !/margin\s*:\s*0\s+auto/i.test(code)
        ? '若欲將固定寬度區塊水平置中，需使用 margin: 0 auto; 而非僅 text-align: center;。'
        : null,
  },
  {
    ruleId: 'R16',
    category: 'CSS',
    severity: 'WARNING',
    check: (code) =>
      /margin\s*:\s*0\s+auto/i.test(code) && !/(?:width|max-width)\s*:/i.test(code)
        ? '使用 margin: 0 auto; 時，目標區塊通常須設定明確 width 或 max-width 才會產生水平置中效果。'
        : null,
  },
  {
    ruleId: 'R17',
    category: 'CSS',
    severity: 'WARNING',
    check: (code) =>
      /float\s*:\s*(left|right)/i.test(code) && !/(overflow\s*:\s*hidden|clear\s*:\s*both)/i.test(code)
        ? '使用 float 後建議於父層加上 overflow: hidden; 或改用 display: flex; 避免高度塌陷。'
        : null,
  },
  {
    ruleId: 'R18',
    category: 'CSS',
    severity: 'INFO',
    check: (code) =>
      /!important/i.test(code)
        ? '樣式中出現 !important，過度依賴會增加選擇器覆寫除錯難度，建議調整權重順序。'
        : null,
  },
  {
    ruleId: 'R19',
    category: 'CSS',
    severity: 'INFO',
    check: (code) =>
      /\bwidth\s*:/i.test(code) && /\bpadding\s*:/i.test(code) && !/box-sizing\s*:\s*border-box/i.test(code)
        ? '同時設定 width 與 padding 時，若未設定 box-sizing: border-box;，總寬度會加上內距而撐破版面。'
        : null,
  },
  {
    ruleId: 'R20',
    category: 'EXAM_SPEC',
    severity: 'WARNING',
    check: (code) =>
      /(?:src|href|url)\s*[:=]\s*["']?http:\/\//i.test(code)
        ? '偵測到明文 http:// 外部連結；術科考場採離線相對路徑（如 images/、results/），請改用相對路徑。'
        : null,
  },
  {
    ruleId: 'R21',
    category: 'CSS',
    severity: 'INFO',
    check: (code) =>
      /[a-zA-Z0-9.#_:-]+\s*\{\s*\}/.test(code)
        ? '偵測到空的 CSS 規則區塊 {}，請檢查是否有遺漏填寫樣式屬性。'
        : null,
  },
  {
    ruleId: 'R22',
    category: 'CSS',
    severity: 'INFO',
    check: (code) =>
      /position\s*:\s*(?:absolute|fixed)/i.test(code) &&
      !/(?:top|right|bottom|left)\s*:/i.test(code)
        ? '使用 position: absolute / fixed 時未指定 top/left/right/bottom 偏移座標，位置可能與預期不符。'
        : null,
  },
  {
    ruleId: 'R23',
    category: 'CSS',
    severity: 'ERROR',
    check: (code) =>
      /\b(?:width|height|font-size)\s*:\s*[1-9]\d*\s*[;}]/i.test(code)
        ? '偵測到 width / height / font-size 非零數值缺少單位（如 px、% 或 rem），瀏覽器可能會忽略該屬性。'
        : null,
  },
  {
    ruleId: 'R24',
    category: 'CSS',
    severity: 'INFO',
    check: (code) => {
      const matches = code.match(/\bstyle\s*=\s*["'][^"']+["']/gi);
      return matches && matches.length >= 3
        ? '偵測到多處行內 style="..."，建議集中至外部 CSS 或 <style> 區塊以利版面規格維護。'
        : null;
    },
  },
  {
    ruleId: 'R25',
    category: 'EXAM_SPEC',
    severity: 'INFO',
    check: (code) =>
      /<(?:audio|video)\b(?![^>]*\bcontrols)[^>]*>/i.test(code)
        ? '偵測到 <audio> 或 <video> 未加上 controls 屬性，請確認題組是否要求顯示播放控制列或自動播放。'
        : null,
  },

  // JavaScript & Security/Quality (R26 - R35)
  {
    ruleId: 'R26',
    category: 'JS',
    severity: 'ERROR',
    check: (code) =>
      /\b(?:eval\s*\(|new\s+Function\s*\()/i.test(code)
        ? '偵測到 eval() 或 new Function() 動態執行字串，具高度資安風險，請改以標準函式或條件邏輯處理。'
        : null,
  },
  {
    ruleId: 'R27',
    category: 'JS',
    severity: 'WARNING',
    check: (code) =>
      /\bdocument\.write\s*\(/i.test(code)
        ? '偵測到 document.write()，在文件載入完成後呼叫會覆寫整份頁面，建議改用 DOM 操作或 textContent。'
        : null,
  },
  {
    ruleId: 'R28',
    category: 'JS',
    severity: 'WARNING',
    check: (code) =>
      /\.(?:innerHTML|outerHTML)\s*=/i.test(code)
        ? '偵測到 innerHTML / outerHTML 指派，若含未過濾輸入恐有 XSS 風險；純文字建議改用 textContent。'
        : null,
  },
  {
    ruleId: 'R29',
    category: 'JS',
    severity: 'INFO',
    check: (code) =>
      /\bvar\s+[a-zA-Z_$]/i.test(code)
        ? 'JavaScript 建議優先使用 const / let 取代 var，避免變數提升與區塊作用域誤判。'
        : null,
  },
  {
    ruleId: 'R30',
    category: 'JS',
    severity: 'INFO',
    check: (code, language) =>
      (language === 'javascript' || /<script\b/i.test(code)) &&
      /[^!=<>]==[^=]|!=[^=]/.test(code)
        ? '建議使用嚴格相等 === / !== 取代寬鬆比對 == / !=，避免型別自動轉換造成非預期判斷。'
        : null,
  },
  {
    ruleId: 'R31',
    category: 'JS',
    severity: 'INFO',
    check: (code) =>
      /\b(?:alert|confirm|prompt)\s*\(/i.test(code)
        ? '偵測到阻塞式對話框（alert/confirm/prompt），請確認題組是否有明確要求（如題組二訪客留言送出提示）。'
        : null,
  },
  {
    ruleId: 'R32',
    category: 'JS',
    severity: 'INFO',
    check: (code) =>
      /\bconsole\.log\s*\(/i.test(code)
        ? '程式碼仍留有 console.log() 除錯輸出，完成測試後可視需要清理。'
        : null,
  },
  {
    ruleId: 'R33',
    category: 'JS',
    severity: 'WARNING',
    check: (code) =>
      /\bcatch\s*(?:\([^)]*\))?\s*\{\s*\}/.test(code)
        ? '偵測到空的 catch {} 區塊，建議至少記錄或提示錯誤原因以免靜默失敗。'
        : null,
  },
  {
    ruleId: 'R34',
    category: 'JS',
    severity: 'WARNING',
    check: (code) =>
      /\b(?:setTimeout|setInterval)\s*\(\s*["'`]/i.test(code)
        ? 'setTimeout / setInterval 第一個參數建議傳入函式而非字串，避免隱性 eval 風險。'
        : null,
  },
  {
    ruleId: 'R35',
    category: 'CSS',
    severity: 'ERROR',
    check: (code, language) => {
      const hasStyleOrScript =
        language === 'css' ||
        language === 'javascript' ||
        /<(?:style|script)\b/i.test(code) ||
        /[{}]/.test(code);
      if (!hasStyleOrScript) return null;
      return countUnbalancedBraces(code)
        ? '偵測到大括號 { 與 } 數量未成對，請檢查 CSS 規則或 JavaScript 函式區塊是否遺漏閉合括號。'
        : null;
    },
  },
];

export function sanitizeAiPrompt(raw: string): {
  sanitizedPrompt: string;
  hasCheatingIntent: boolean;
} {
  const sanitizedPrompt = raw
    .trim()
    .replace(TAIWAN_ID_REGEX, '[已遮蔽身分證號]')
    .replace(TAIWAN_PHONE_REGEX, '[已遮蔽手機號碼]')
    .replace(EMAIL_REGEX, '[已遮蔽電子信箱]');

  const hasCheatingIntent = CHEATING_PATTERNS.some((pattern) => pattern.test(raw));
  return { sanitizedPrompt, hasCheatingIntent };
}

export function inspectSnippetSignals(snippet?: string): string[] {
  const code = (snippet || '').trim();
  if (!code) return [];
  const findings: string[] = [];
  if (/<html/i.test(code) && !/<!DOCTYPE\s+html>/i.test(code)) {
    findings.push('缺少 HTML5 <!DOCTYPE html> 文件宣告，容易導致排版切換至怪異模式。');
  }
  if (/<img\b(?![^>]*\balt=)[^>]*>/i.test(code)) {
    findings.push('偵測到 <img> 標籤缺少 alt 替代文字屬性（考場無障礙與扣分重點）。');
  }
  if (/<a\b/i.test(code) && !/target=/i.test(code)) {
    findings.push('連結 <a> 尚未設定 target 屬性，請確認題組規定須於指定框架（如 name="main" 或 "content"）或視窗開啟。');
  }
  if (/text-align\s*:\s*center/i.test(code) && !/margin\s*:\s*0\s+auto/i.test(code)) {
    findings.push('若欲將固定寬度區塊水平置中，需使用 margin: 0 auto; 而非僅 text-align: center;。');
  }
  if (/float\s*:\s*(left|right)/i.test(code) && !/(overflow\s*:\s*hidden|clear\s*:\s*both)/i.test(code)) {
    findings.push('使用 float 後建議於父層加上 overflow: hidden; 或改用 display: flex; 避免高度塌陷。');
  }
  return findings;
}

export function inspectCode35Rules(
  code: string,
  language: 'html' | 'css' | 'javascript' | 'mixed' = 'mixed'
): {
  rulesEvaluated: number;
  findings: StaticCodeRuleFinding[];
  summaryMessages: string[];
} {
  const trimmed = (code || '').trim();
  if (!trimmed) {
    return {
      rulesEvaluated: STATIC_35_CODE_RULES.length,
      findings: [],
      summaryMessages: [],
    };
  }

  const findings: StaticCodeRuleFinding[] = [];
  for (const rule of STATIC_35_CODE_RULES) {
    const message = rule.check(trimmed, language);
    if (message) {
      findings.push({
        ruleId: rule.ruleId,
        category: rule.category,
        severity: rule.severity,
        message,
      });
    }
  }

  return {
    rulesEvaluated: STATIC_35_CODE_RULES.length,
    findings,
    summaryMessages: findings.map((f) => `[${f.ruleId}/${f.category}] ${f.message}`),
  };
}

function inferRagFilters(contextId?: string | null, prompt?: string): RagSearchFilters {
  const combined = `${contextId || ''} ${prompt || ''}`;
  const filters: RagSearchFilters = {};

  const taskCodeMatch = combined.match(/10430([1-5])/);
  const taskWordMatch = combined.match(/題組\s*([1-5一二三四五])|task[-\s_]*([1-5])/i);
  if (taskCodeMatch) {
    filters.taskNumber = Number(taskCodeMatch[1]);
  } else if (taskWordMatch) {
    const raw = taskWordMatch[1] || taskWordMatch[2];
    const zhMap: Record<string, number> = { 一: 1, 二: 2, 三: 3, 四: 4, 五: 5 };
    const parsed = zhMap[raw] || Number(raw);
    if (parsed >= 1 && parsed <= 5) filters.taskNumber = parsed;
  }

  const subjectMatch = combined.match(/\b(17300|90006|90007|90008|90009|90011)\b/);
  if (subjectMatch) {
    filters.subjectCode = subjectMatch[1];
  }

  return filters;
}

function inferDefaultRoleFromContext(contextType?: string): AiAssistantRole {
  if (contextType === 'THEORY_QUESTION') return 'QUESTION_EXPLAINER';
  if (contextType === 'PRACTICAL_STEP') return 'CODE_HELPER';
  if (contextType === 'CODE_DEBUG') return 'CODE_HELPER';
  return 'GENERAL_ASSISTANT';
}

function buildDomainHintFromPrompt(sanitizedPrompt: string): string | null {
  if (/置中|center|width|margin/i.test(sanitizedPrompt)) {
    return '思路引導：區塊元素（如 div、section）要水平置中，須先具備明確寬度（如 width: 1024px;），再設定 margin: 0 auto;；若單用 text-align: center 僅會影響文字與行內元素。';
  }
  if (/iframe|target|框架|連結/i.test(sanitizedPrompt)) {
    return '思路引導：檢查 <a href="..." target="目標名稱"> 中的 target 是否與 <iframe name="目標名稱"> 的 name 屬性大小寫完全一致；回首頁跳出框架通常使用 target="_top"。';
  }
  if (/float|flex|跑版|塌陷/i.test(sanitizedPrompt)) {
    return '思路引導：使用 float: left 會讓元素脫離文件流導致父層高度塌陷，可在父層加上 overflow: hidden; 或改採 display: flex; 處理雙欄版面。';
  }
  if (/radio|單選|表單|form/i.test(sanitizedPrompt)) {
    return '思路引導：同一組單選鈕 <input type="radio"> 必須擁有相同的 name 屬性，才能達成互斥單選。';
  }
  return null;
}

function buildLocalRagSocraticAnswer(params: {
  role: AiAssistantRole;
  stage: number;
  hasCheatingIntent: boolean;
  sanitizedPrompt: string;
  dbContextNote: string;
  snippetSignals: string[];
  citations: AiRagCitation[];
  unresolvedWrongCount: number | null;
}): string {
  const profile = ROLE_PROFILES[params.role] || ROLE_PROFILES.GENERAL_ASSISTANT;
  const stageLabel = STAGE_LABELS[params.stage] || STAGE_LABELS[1];

  const parts: string[] = [
    `[${stageLabel}｜${profile.labelZh}｜LOCAL_RAG_SOCRATIC 離線知識庫引導]`,
  ];

  if (params.hasCheatingIntent) {
    parts.push(
      '提醒：AI 輔助學習以理解與獨立除錯為核心，系統已自動阻止直接產出完整作業解答，改為拆解思考步驟。'
    );
  }

  if (params.dbContextNote) {
    parts.push(params.dbContextNote);
  }

  if (params.snippetSignals.length > 0) {
    parts.push(`程式碼靜態規則檢視：\n• ${params.snippetSignals.join('\n• ')}`);
  }

  const domainHint = buildDomainHintFromPrompt(params.sanitizedPrompt);
  if (domainHint) {
    parts.push(domainHint);
  }

  if (params.citations.length > 0) {
    const formattedRefs = params.citations
      .map((c, idx) => `${idx + 1}. 【${c.title}】\n   ${c.snippet}`)
      .join('\n');
    parts.push(`知識庫檢索依據（共命中 ${params.citations.length} 筆）：\n${formattedRefs}`);
  } else {
    parts.push(
      '思路引導：請先確認題目要求的頁面結構（外層寬度、頁首、選單、內容框與頁尾尺寸）、色彩代碼與檔案相對路徑（images/、results/、park/、album5/ 等），逐步縮小問題發生區段。'
    );
  }

  parts.push(`思考檢核提問：${profile.socraticPrompt}`);

  if (params.unresolvedWrongCount !== null && params.unresolvedWrongCount > 0) {
    parts.push(
      `學習脈絡提示：您目前資料庫尚有 ${params.unresolvedWrongCount} 題未熟練錯題，完成此釐清後建議前往錯題本複習對應觀念。`
    );
  }

  return parts.join('\n\n');
}

function buildOllamaPrompts(params: {
  role: AiAssistantRole;
  stage: number;
  hasCheatingIntent: boolean;
  sanitizedPrompt: string;
  codeSnippet?: string;
  dbContextNote: string;
  snippetSignals: string[];
  citations: AiRagCitation[];
  unresolvedWrongCount: number | null;
  extraRule?: string;
}): { systemPrompt: string; userPrompt: string } {
  const profile = ROLE_PROFILES[params.role] || ROLE_PROFILES.GENERAL_ASSISTANT;
  const stageLabel = STAGE_LABELS[params.stage] || STAGE_LABELS[1];

  const systemLines = [
    `你是「CODE TO KNOW 碼上學」平台的【${profile.labelZh}】。`,
    `專長範疇：${profile.systemFocus}`,
    `目前鷹架引導階段：${stageLabel}。`,
    '嚴格規則：',
    '1. 全程使用繁體中文（台灣用語）。',
    '2. 嚴格遵守蘇格拉底教學原則，引導學生思考與自行除錯，不可直接代寫整份題組作業或提供完整解答代碼。',
    '3. 僅依據下方提供的本地知識庫 RAG 檢索資料與程式碼靜態檢查結果作答；若檢索資料未提及細節，請誠實說明需依官方試題紙本/素材確認，不得編造規範。',
    '4. 結尾附上 1 個具體的檢核問題，協助學生確認下一步。',
  ];

  if (params.extraRule) {
    systemLines.push(`5. ${params.extraRule}`);
  }

  const contextSections: string[] = [
    `【學生提問】\n${params.sanitizedPrompt}`,
  ];

  if (params.hasCheatingIntent) {
    contextSections.push(
      '【防作弊警示】系統偵測到學生可能要求直接產出完整解答或程式碼，請僅拆解思考步驟與關鍵檢查點，禁止輸出完整解題程式碼。'
    );
  }

  if (params.dbContextNote) {
    contextSections.push(params.dbContextNote);
  }

  if (params.codeSnippet?.trim()) {
    contextSections.push(`【學生局部程式碼】\n${params.codeSnippet.trim().slice(0, 2000)}`);
  }

  if (params.snippetSignals.length > 0) {
    contextSections.push(`【靜態規則檢查提示】\n- ${params.snippetSignals.join('\n- ')}`);
  }

  if (params.citations.length > 0) {
    const ragBlock = params.citations
      .map((c, idx) => `[${idx + 1}] (${c.sourceType}) ${c.title}\n${c.snippet}`)
      .join('\n\n');
    contextSections.push(`【本地知識庫 RAG 參考依據】\n${ragBlock}`);
  }

  if (params.unresolvedWrongCount !== null && params.unresolvedWrongCount > 0) {
    contextSections.push(`【學生學習脈絡】目前資料庫尚有 ${params.unresolvedWrongCount} 題未熟練錯題。`);
  }

  return {
    systemPrompt: systemLines.join('\n'),
    userPrompt: contextSections.join('\n\n'),
  };
}

export class AiService {
  private async withTelemetry<T>(endpoint: string, fn: () => Promise<T>): Promise<T> {
    const startedAt = Date.now();
    try {
      const result = await fn();
      recordAiTelemetry(endpoint, Date.now() - startedAt, false);
      return result;
    } catch (err) {
      recordAiTelemetry(endpoint, Date.now() - startedAt, true);
      throw err;
    }
  }

  private async assertAiEnabledAndPromptLimit(promptText?: string) {
    const config = await getAiGovernanceConfig();
    if (!config.aiEnabled) {
      throw new AppError(503, 'AI 服務目前已由管理員暫停使用', 'AI_SERVICE_DISABLED');
    }
    if (promptText && promptText.trim().length > config.usageLimits.maxPromptLength) {
      throw new BadRequestError(
        `提問內容超過管理員設定上限（${config.usageLimits.maxPromptLength} 字元）`,
        'PROMPT_TOO_LONG'
      );
    }
    return config;
  }

  async getServiceStatus(): Promise<AiServiceStatus> {
    const [ollama, langflow, config] = await Promise.all([
      probeOllamaStatus(),
      Promise.resolve(getLangflowStatus()),
      getAiGovernanceConfig(),
    ]);
    const ragCorpusCount = ragService.getCorpusCount();
    const forceOfflineRules = config.modeSetting === 'OFFLINE_RULES';
    const llmConnected =
      config.aiEnabled && !forceOfflineRules && ollama.ollamaReachable && ollama.qwenModelReady;
    const mode: AiEngineMode = llmConnected ? 'OLLAMA_QWEN_RAG' : 'LOCAL_RAG_SOCRATIC';
    const provider: AiEngineProvider = llmConnected ? 'OLLAMA_QWEN' : 'LOCAL_RAG';
    const activeModel =
      ollama.ollamaReachable && ollama.qwenModelReady
        ? resolveActiveQwenModel(ollama.availableModels, ollama.ollamaModel)
        : ollama.ollamaModel;

    const disclaimerZh = !config.aiEnabled
      ? 'AI 互動服務目前已由管理員暫停使用（ai_service_mode = DISABLED），僅保留狀態檢視與系統治理資訊。'
      : llmConnected
        ? `本平台目前採「OLLAMA_QWEN_RAG 本地大模型 (${activeModel}) ＋ 知識庫檢索 (${ragCorpusCount} 筆)」雙軌引導引擎，所有對話皆遵循四階段蘇格拉底鷹架原則並誠實標註資料出處。`
        : `本平台目前採「LOCAL_RAG_SOCRATIC 本地知識庫 (${ragCorpusCount} 筆) ＋ 四階段蘇格拉底規則引導引擎」（Ollama ${ollama.ollamaReachable ? '已連線但未偵測到 Qwen 模型' : '離線或未啟動'}），絕不偽裝雲端大模型推論，所有學習建議皆根據真實檢索脈絡產生。`;

    return {
      mode,
      provider,
      llmConnected,
      ollamaReachable: ollama.ollamaReachable,
      qwenModelReady: ollama.qwenModelReady,
      ollamaModel: ollama.ollamaModel,
      langflowConfigured: langflow.langflowConfigured,
      ragCorpusCount,
      supportsPersistence: true,
      aiEnabled: config.aiEnabled,
      disclaimerZh,
    };
  }

  async getHealthStatus(): Promise<AiHealthStatus> {
    const [ollama, langflow, config] = await Promise.all([
      probeOllamaStatus(),
      Promise.resolve(getLangflowStatus()),
      getAiGovernanceConfig(),
    ]);
    const ragCorpusCount = ragService.getCorpusCount();
    const forceOfflineRules = config.modeSetting === 'OFFLINE_RULES';
    const llmConnected =
      config.aiEnabled && !forceOfflineRules && ollama.ollamaReachable && ollama.qwenModelReady;

    return {
      status: config.aiEnabled ? 'healthy' : 'disabled',
      aiEnabled: config.aiEnabled,
      mode: llmConnected ? 'OLLAMA_QWEN_RAG' : 'LOCAL_RAG_SOCRATIC',
      provider: llmConnected ? 'OLLAMA_QWEN' : 'LOCAL_RAG',
      llmConnected,
      ollamaReachable: ollama.ollamaReachable,
      qwenModelReady: ollama.qwenModelReady,
      ollamaModel: ollama.ollamaModel,
      langflowConfigured: langflow.langflowConfigured,
      ragCorpusCount,
      usageLimits: config.usageLimits,
      telemetry: getAiTelemetrySnapshot(),
      checkedAt: new Date().toISOString(),
    };
  }

  async getAvailableModels(): Promise<AiModelsStatus> {
    const [ollama, models] = await Promise.all([probeOllamaStatus(), listSanitizedModels()]);
    const { model: configuredModel } = getOllamaConfig();
    const activeModel =
      ollama.ollamaReachable && ollama.qwenModelReady
        ? resolveActiveQwenModel(ollama.availableModels, configuredModel)
        : null;

    return {
      configuredModel,
      activeModel,
      ollamaReachable: ollama.ollamaReachable,
      qwenModelReady: ollama.qwenModelReady,
      models,
      licenseNotice:
        '本地推論採用 Qwen 系列開源模型（Apache-2.0 License），全程於本地環境執行，不透過外部商業雲端 API 傳輸學生個資與程式碼。',
    };
  }

  ragSearch(query: string, limit = 5): { corpusCount: number; results: AiRagCitation[] } {
    const startedAt = Date.now();
    try {
      const result = {
        corpusCount: ragService.getCorpusCount(),
        results: ragService.search(query, limit),
      };
      recordAiTelemetry('rag-search', Date.now() - startedAt, false);
      return result;
    } catch (err) {
      recordAiTelemetry('rag-search', Date.now() - startedAt, true);
      throw err;
    }
  }

  private async resolveContextNotes(params: {
    actorId?: string | null;
    contextType?: string;
    contextId?: string | null;
    skipUserPersonalLookup?: boolean;
  }): Promise<{ dbContextNote: string; unresolvedWrongCount: number | null }> {
    let dbContextNote = '';
    if (params.contextId) {
      try {
        if (params.contextType === 'THEORY_QUESTION' || /^q?\d{5}/i.test(params.contextId)) {
          const q = await findQuestionByIdOrKey(params.contextId);
          if (q) {
            dbContextNote = `【連結資料庫題目脈絡】：${q.subject?.title || '學科'} 第 ${q.officialNumber ?? '-'} 題（關鍵原理摘要：${q.explanation.slice(0, 120)}...）。`;
          }
        } else if (params.contextType === 'PRACTICAL_STEP' || /10430[1-5]|task/i.test(params.contextId)) {
          const taskNum = parseInt(params.contextId.replace(/\D/g, '').slice(-1), 10);
          if (Number.isFinite(taskNum) && taskNum >= 1 && taskNum <= 5) {
            const task = await prisma.practicalTask.findUnique({
              where: { taskNumber: taskNum },
              select: { taskCode: true, title: true },
            });
            if (task) {
              dbContextNote = `【連結資料庫術科題組】：${task.taskCode} ${task.title}。`;
            }
          }
        }
      } catch {
        // Gracefully tolerate offline / unseeded DB
      }
    }

    let unresolvedWrongCount: number | null = null;
    if (params.actorId && !params.skipUserPersonalLookup) {
      try {
        unresolvedWrongCount = await prisma.wrongQuestionRecord.count({
          where: { userId: params.actorId, isResolved: false },
        });
      } catch {
        unresolvedWrongCount = null;
      }
    }

    return { dbContextNote, unresolvedWrongCount };
  }

  private async generateGroundedSocraticReply(params: {
    actorId?: string | null;
    prompt: string;
    assistantRole: AiAssistantRole;
    stage: number;
    codeSnippet?: string;
    contextType?: string;
    contextId?: string | null;
    extraDbContextNote?: string;
    customSnippetSignals?: string[];
    customCitations?: AiRagCitation[];
    ragFiltersOverride?: RagSearchFilters;
    forceOfflineRules?: boolean;
    extraSystemRule?: string;
    skipUserPersonalLookup?: boolean;
  }) {
    const { sanitizedPrompt, hasCheatingIntent } = sanitizeAiPrompt(params.prompt);
    const effectiveStage = hasCheatingIntent ? Math.min(params.stage, 2) : params.stage;
    const snippetSignals = params.customSnippetSignals ?? inspectSnippetSignals(params.codeSnippet);

    const { dbContextNote: resolvedDbNote, unresolvedWrongCount } = await this.resolveContextNotes({
      actorId: params.actorId,
      contextType: params.contextType,
      contextId: params.contextId,
      skipUserPersonalLookup: params.skipUserPersonalLookup,
    });

    const dbContextNote = [resolvedDbNote, params.extraDbContextNote || '']
      .filter(Boolean)
      .join('\n');

    let citations = params.customCitations;
    if (!citations) {
      const ragQuery = [
        sanitizedPrompt,
        params.contextId || '',
        snippetSignals.join(' '),
      ]
        .filter(Boolean)
        .join(' ');
      const ragFilters = params.ragFiltersOverride ?? inferRagFilters(params.contextId, sanitizedPrompt);
      citations = ragService.search(ragQuery, 4, ragFilters);
    }

    if (!params.forceOfflineRules) {
      const ollamaStatus = await probeOllamaStatus();
      if (ollamaStatus.ollamaReachable && ollamaStatus.qwenModelReady) {
        const activeModel = resolveActiveQwenModel(
          ollamaStatus.availableModels,
          ollamaStatus.ollamaModel
        );
        const prompts = buildOllamaPrompts({
          role: params.assistantRole,
          stage: effectiveStage,
          hasCheatingIntent,
          sanitizedPrompt,
          codeSnippet: params.codeSnippet,
          dbContextNote,
          snippetSignals,
          citations,
          unresolvedWrongCount,
          extraRule: params.extraSystemRule,
        });

        const generated = await generateWithOllamaQwen({
          systemPrompt: prompts.systemPrompt,
          userPrompt: prompts.userPrompt,
          model: activeModel,
        });

        if (generated.ok) {
          const cheatingGuardPrefix =
            hasCheatingIntent &&
            !generated.content.includes('蘇格拉底') &&
            !generated.content.includes('獨立')
              ? '提醒：系統不直接提供整份作業解答，以下依蘇格拉底引導步驟協助你釐清。\n\n'
              : '';

          return {
            mode: 'OLLAMA_QWEN_RAG' as const,
            provider: 'OLLAMA_QWEN' as const,
            llmConnected: true,
            model: generated.model,
            effectiveStage,
            hasCheatingIntent,
            sanitizedPrompt,
            snippetSignals,
            citations,
            unresolvedWrongCount,
            answer: `${cheatingGuardPrefix}${generated.content}`,
          };
        }
      }
    }

    const answer = buildLocalRagSocraticAnswer({
      role: params.assistantRole,
      stage: effectiveStage,
      hasCheatingIntent,
      sanitizedPrompt,
      dbContextNote,
      snippetSignals,
      citations,
      unresolvedWrongCount,
    });

    return {
      mode: 'LOCAL_RAG_SOCRATIC' as const,
      provider: 'LOCAL_RAG' as const,
      llmConnected: false,
      model: null,
      effectiveStage,
      hasCheatingIntent,
      sanitizedPrompt,
      snippetSignals,
      citations,
      unresolvedWrongCount,
      answer,
    };
  }

  async askAssistant(actor: OwnershipActor | null, input: AiAskInput) {
    return this.withTelemetry('ask', async () => {
      const config = await this.assertAiEnabledAndPromptLimit(input.prompt);

      const isPersonalRole =
        input.assistantRole === 'WRONG_COACH' || input.assistantRole === 'LEARNING_ANALYST';
      const unauthenticatedPersonalRequest = isPersonalRole && !actor?.id;
      const privacyNotice = unauthenticatedPersonalRequest
        ? '隱私保護提醒：個人錯題本與學習進度分析需登入後才能存取，系統未讀取任何個人資料；以下僅根據公開知識庫提供一般複習建議。'
        : '';

      const reply = await this.generateGroundedSocraticReply({
        actorId: unauthenticatedPersonalRequest ? null : actor?.id ?? null,
        prompt: input.prompt,
        assistantRole: input.assistantRole,
        stage: input.stage,
        codeSnippet: input.codeSnippet,
        contextId: input.contextId ?? null,
        extraDbContextNote: privacyNotice,
        forceOfflineRules: config.modeSetting === 'OFFLINE_RULES',
        skipUserPersonalLookup: unauthenticatedPersonalRequest,
      });

      return {
        mode: reply.mode,
        provider: reply.provider,
        llmConnected: reply.llmConnected,
        model: reply.model,
        assistantRole: input.assistantRole,
        scaffoldingStage: reply.effectiveStage,
        hasCheatingIntent: reply.hasCheatingIntent,
        sanitizedPrompt: reply.sanitizedPrompt,
        answer: reply.answer,
        snippetSignals: reply.snippetSignals,
        citations: reply.citations,
        studentContext: {
          authenticated: Boolean(actor?.id),
          unresolvedWrongCount: unauthenticatedPersonalRequest ? null : reply.unresolvedWrongCount,
          ...(unauthenticatedPersonalRequest ? { requiresLoginForPersonalRecords: true } : {}),
        },
      };
    });
  }

  async chat(actor: OwnershipActor, input: AiChatInput) {
    return this.withTelemetry('chat', async () => {
      const config = await this.assertAiEnabledAndPromptLimit(input.prompt);

      let existingSession: {
        id: string;
        userId: string;
        contextType: string;
        contextId: string | null;
      } | null = null;

      if (input.sessionId) {
        const session = await prisma.aIChatSession.findUnique({
          where: { id: input.sessionId },
          select: { id: true, userId: true, contextType: true, contextId: true },
        });
        if (!session) {
          throw new NotFoundError('找不到指定的 AI 學習對話');
        }
        assertResourceOwnership(actor, session.userId, { resourceName: 'AI 學習對話紀錄' });
        existingSession = session;
      }

      const effectiveContextType = input.contextType ?? existingSession?.contextType;
      const effectiveContextId = input.contextId ?? existingSession?.contextId ?? null;
      const effectiveRole =
        input.assistantRole || inferDefaultRoleFromContext(effectiveContextType);

      const reply = await this.generateGroundedSocraticReply({
        actorId: actor.id,
        prompt: input.prompt,
        assistantRole: effectiveRole,
        stage: input.stage,
        codeSnippet: input.codeSnippet,
        contextType: effectiveContextType,
        contextId: effectiveContextId,
        forceOfflineRules: config.modeSetting === 'OFFLINE_RULES',
      });

      if (existingSession) {
        const [userMessage, assistantMessage] = await prisma.$transaction(async (tx) => {
          const uMsg = await tx.aIChatMessage.create({
            data: {
              sessionId: existingSession!.id,
              role: 'USER',
              content: reply.sanitizedPrompt,
              scaffoldingStage: reply.effectiveStage,
            },
          });
          const aMsg = await tx.aIChatMessage.create({
            data: {
              sessionId: existingSession!.id,
              role: 'ASSISTANT',
              content: reply.answer,
              scaffoldingStage: reply.effectiveStage,
            },
          });
          await tx.aIChatSession.update({
            where: { id: existingSession!.id },
            data: { updatedAt: new Date() },
          });
          return [uMsg, aMsg];
        });

        return {
          sessionId: existingSession.id,
          persisted: true,
          mode: reply.mode,
          provider: reply.provider,
          llmConnected: reply.llmConnected,
          model: reply.model,
          assistantRole: effectiveRole,
          scaffoldingStage: reply.effectiveStage,
          hasCheatingIntent: reply.hasCheatingIntent,
          sanitizedPrompt: reply.sanitizedPrompt,
          answer: reply.answer,
          snippetSignals: reply.snippetSignals,
          citations: reply.citations,
          userMessage: {
            id: userMessage.id,
            role: userMessage.role,
            content: userMessage.content,
            scaffoldingStage: userMessage.scaffoldingStage,
            createdAt: userMessage.createdAt.toISOString(),
          },
          assistantMessage: {
            id: assistantMessage.id,
            role: assistantMessage.role,
            content: assistantMessage.content,
            scaffoldingStage: assistantMessage.scaffoldingStage,
            createdAt: assistantMessage.createdAt.toISOString(),
          },
        };
      }

      return {
        sessionId: null,
        persisted: false,
        mode: reply.mode,
        provider: reply.provider,
        llmConnected: reply.llmConnected,
        model: reply.model,
        assistantRole: effectiveRole,
        scaffoldingStage: reply.effectiveStage,
        hasCheatingIntent: reply.hasCheatingIntent,
        sanitizedPrompt: reply.sanitizedPrompt,
        answer: reply.answer,
        snippetSignals: reply.snippetSignals,
        citations: reply.citations,
      };
    });
  }

  async explainQuestion(actor: OwnershipActor, input: AiExplainInput) {
    return this.withTelemetry('explain', async () => {
      if (!input.questionKey && !input.questionText) {
        throw new BadRequestError('請至少提供 questionKey 或 questionText', 'MISSING_QUESTION_INPUT');
      }

      const config = await this.assertAiEnabledAndPromptLimit(input.questionText);
      const { sanitizedPrompt: sanitizedQuestionText, hasCheatingIntent: qCheating } =
        sanitizeAiPrompt(input.questionText || '');
      const { sanitizedPrompt: sanitizedUserAnswer } = sanitizeAiPrompt(input.userAnswer || '');

      let dbQuestion: Awaited<ReturnType<typeof findQuestionByIdOrKey>> = null;
      let dbCuratedExp: {
        questionKey: string;
        conceptTag: string;
        examPoint: string;
        correctAnalysis: string;
        memoryTip: string;
        officialSource: string | null;
      } | null = null;

      if (input.questionKey) {
        try {
          dbQuestion = await findQuestionByIdOrKey(input.questionKey);
        } catch {
          dbQuestion = null;
        }
        try {
          const expRepo = (prisma as any)?.questionExplanationRecord;
          if (expRepo && typeof expRepo.findUnique === 'function') {
            dbCuratedExp = await expRepo.findUnique({
              where: { questionKey: input.questionKey },
              select: {
                questionKey: true,
                conceptTag: true,
                examPoint: true,
                correctAnalysis: true,
                memoryTip: true,
                officialSource: true,
              },
            });
          }
        } catch {
          dbCuratedExp = null;
        }
      }

      const ragQuery = [
        input.questionKey || '',
        dbQuestion?.questionText || '',
        sanitizedQuestionText,
      ]
        .filter(Boolean)
        .join(' ');

      const theoryHits = ragService.search(ragQuery, 4, {
        sourceTypes: ['OFFICIAL_THEORY', 'COMMON_THEORY'],
      });
      const citations = theoryHits.length > 0 ? theoryHits : ragService.search(ragQuery, 4);

      const officialNoteParts: string[] = [];
      if (dbQuestion) {
        officialNoteParts.push(
          `官方題庫紀錄（${dbQuestion.subject?.title || '學科'} 第 ${dbQuestion.officialNumber ?? '-'} 題，標準答案：${dbQuestion.correctAnswer}）：${dbQuestion.explanation}`
        );
      }
      if (dbCuratedExp) {
        officialNoteParts.push(
          `核心考點【${dbCuratedExp.conceptTag}】：${dbCuratedExp.examPoint}。解析重點：${dbCuratedExp.correctAnalysis}` +
            (dbCuratedExp.memoryTip ? `（記憶提示：${dbCuratedExp.memoryTip}）` : '')
        );
      }
      if (officialNoteParts.length === 0 && theoryHits.length > 0) {
        const top = theoryHits[0];
        officialNoteParts.push(`官方題庫／知識庫檢索紀錄【${top.title}】：${top.snippet}`);
      }

      const officialAnswerNote =
        officialNoteParts.length > 0 ? officialNoteParts.join('\n') : null;

      const userPromptForExplain = [
        input.questionKey ? `題目代碼：${input.questionKey}` : '',
        sanitizedQuestionText ? `題目內容：${sanitizedQuestionText}` : '',
        dbQuestion?.questionText && !sanitizedQuestionText
          ? `題目內容：${dbQuestion.questionText}`
          : '',
        sanitizedUserAnswer ? `學生目前選擇：${sanitizedUserAnswer}` : '',
        '請以蘇格拉底式觀念解析引導學生釐清本題考點與干擾選項差異。',
      ]
        .filter(Boolean)
        .join('\n');

      const reply = await this.generateGroundedSocraticReply({
        actorId: actor.id,
        prompt: userPromptForExplain,
        assistantRole: 'QUESTION_EXPLAINER',
        stage: input.stage,
        contextType: 'THEORY_QUESTION',
        contextId: input.questionKey ?? null,
        extraDbContextNote: officialAnswerNote
          ? `【已查獲官方題庫依據（請區分官方依據與引導說明）】\n${officialAnswerNote}`
          : '【官方題庫比對結果】查無完全對應的官方題庫紀錄，切勿編造題號或答案。',
        customCitations: citations,
        forceOfflineRules: config.modeSetting === 'OFFLINE_RULES',
        extraSystemRule:
          '回答時不可捏造官方題號或標準答案，請針對觀念與干擾選項提出思考引導。',
      });

      return {
        mode: reply.mode,
        provider: reply.provider,
        llmConnected: reply.llmConnected,
        model: reply.model,
        questionKey: input.questionKey ?? null,
        officialSourceMatched: Boolean(officialAnswerNote),
        officialAnswerNote,
        aiExplanation: reply.answer,
        scaffoldingStage: reply.effectiveStage,
        hasCheatingIntent: qCheating || reply.hasCheatingIntent,
        citations: reply.citations,
        disclaimerZh:
          'officialAnswerNote 為官方題庫／知識庫查核依據；aiExplanation 為 AI 蘇格拉底學習引導，兩者已嚴格區分。',
      };
    });
  }

  async reviewCode(actor: OwnershipActor, input: AiCodeReviewInput) {
    return this.withTelemetry('code-review', async () => {
      const config = await this.assertAiEnabledAndPromptLimit(input.questionPrompt);
      const { sanitizedPrompt: sanitizedCode } = sanitizeAiPrompt(input.code);
      const { sanitizedPrompt: sanitizedNote, hasCheatingIntent: noteCheating } = sanitizeAiPrompt(
        input.questionPrompt || ''
      );

      const inspection = inspectCode35Rules(sanitizedCode, input.language);
      const ragQuery = [
        input.taskNumber ? `題組${input.taskNumber}` : '',
        sanitizedNote,
        inspection.summaryMessages.slice(0, 3).join(' '),
        input.language,
      ]
        .filter(Boolean)
        .join(' ');

      const citations = ragService.search(
        ragQuery || 'HTML CSS margin iframe 排版',
        4,
        input.taskNumber ? { taskNumber: input.taskNumber } : undefined
      );

      const reviewPrompt = [
        `程式碼語言：${input.language}`,
        input.taskNumber ? `對應術科題組：題組 ${input.taskNumber}` : '',
        sanitizedNote ? `學生補充問題：${sanitizedNote}` : '請協助進行程式碼檢視與除錯方向引導。',
      ]
        .filter(Boolean)
        .join('\n');

      const reply = await this.generateGroundedSocraticReply({
        actorId: actor.id,
        prompt: reviewPrompt,
        assistantRole: 'CODE_HELPER',
        stage: input.stage,
        codeSnippet: sanitizedCode,
        contextType: 'CODE_DEBUG',
        contextId: input.taskNumber ? `17300-10430${input.taskNumber}` : null,
        customSnippetSignals: inspection.summaryMessages,
        customCitations: citations,
        forceOfflineRules: config.modeSetting === 'OFFLINE_RULES',
        extraSystemRule:
          '你只能指出問題點與修改方向，絕不代寫整份檔案，並明確告知「AI 僅提供檢查建議，不會自動修改您的程式碼」。',
      });

      const noAutoModifyNotice =
        '（聲明：AI 程式碼檢視不會自動修改或覆寫您的原始程式碼，請依據上述檢查提示自行於沙盒微調與驗證。）';
      const reviewText = reply.answer.includes('不會自動修改')
        ? reply.answer
        : `${reply.answer}\n\n${noAutoModifyNotice}`;

      return {
        mode: reply.mode,
        provider: reply.provider,
        llmConnected: reply.llmConnected,
        model: reply.model,
        language: input.language,
        taskNumber: input.taskNumber ?? null,
        rulesEvaluated: inspection.rulesEvaluated,
        autoModifyApplied: false,
        staticSignals: inspection.findings,
        snippetSignals: inspection.summaryMessages,
        hasCheatingIntent: noteCheating || reply.hasCheatingIntent,
        scaffoldingStage: reply.effectiveStage,
        review: reviewText,
        answer: reviewText,
        citations: reply.citations,
        disclaimerZh:
          'AI 程式碼檢視結合 35 項靜態規則初檢與蘇格拉底除錯引導，絕不會自動修改您的原始程式碼。',
      };
    });
  }

  async studyAssistant(actor: OwnershipActor, input: AiStudyAssistantInput) {
    return this.withTelemetry('study-assistant', async () => {
      const effectivePrompt =
        input.prompt?.trim() || '請根據我個人的錯題與模擬考紀錄，分析弱點並建議接下來的複習順序。';
      const config = await this.assertAiEnabledAndPromptLimit(effectivePrompt);

      let dbAvailable = true;
      let wrongRecords: Array<{
        wrongCount: number;
        isResolved: boolean;
        question?: {
          id: string;
          officialNumber: number | null;
          questionText: string;
          subject?: { code: string; title: string } | null;
        } | null;
      }> = [];
      let examAttempts: Array<{
        id: string;
        status: string;
        score: number | null;
        isPassed: boolean | null;
        correctCount: number | null;
        wrongCount: number | null;
        startedAt: Date;
        submittedAt: Date | null;
      }> = [];

      try {
        // Strict IDOR scope: ONLY query actor.id's own records
        const [wRows, eRows] = await Promise.all([
          prisma.wrongQuestionRecord.findMany({
            where: { userId: actor.id },
            orderBy: [{ isResolved: 'asc' }, { wrongCount: 'desc' }],
            take: 25,
            include: {
              question: {
                select: {
                  id: true,
                  officialNumber: true,
                  questionText: true,
                  subject: { select: { code: true, title: true } },
                },
              },
            },
          }),
          prisma.examAttempt.findMany({
            where: { userId: actor.id },
            orderBy: { startedAt: 'desc' },
            take: 10,
            select: {
              id: true,
              status: true,
              score: true,
              isPassed: true,
              correctCount: true,
              wrongCount: true,
              startedAt: true,
              submittedAt: true,
            },
          }),
        ]);
        wrongRecords = wRows;
        examAttempts = eRows;
      } catch {
        dbAvailable = false;
      }

      const unresolvedRecords = wrongRecords.filter((r) => !r.isResolved);
      const masteredCount = wrongRecords.filter((r) => r.isResolved).length;

      const subjectAgg = new Map<string, { subjectCode: string; subjectTitle: string; wrongCount: number }>();
      for (const rec of unresolvedRecords) {
        const code = rec.question?.subject?.code || 'GENERAL';
        const title = rec.question?.subject?.title || '一般單元';
        const cur = subjectAgg.get(code) || { subjectCode: code, subjectTitle: title, wrongCount: 0 };
        cur.wrongCount += rec.wrongCount || 1;
        subjectAgg.set(code, cur);
      }
      const weakSubjects = Array.from(subjectAgg.values())
        .sort((a, b) => b.wrongCount - a.wrongCount)
        .slice(0, 5);

      const scoredAttempts = examAttempts.filter((a) => typeof a.score === 'number');
      const latestScore =
        scoredAttempts.length > 0 ? Math.round((scoredAttempts[0].score as number) * 10) / 10 : null;
      const averageScore =
        scoredAttempts.length > 0
          ? Math.round(
              (scoredAttempts.reduce((sum, a) => sum + (a.score as number), 0) /
                scoredAttempts.length) *
                10
            ) / 10
          : null;

      const studySummary = {
        dbAvailable,
        focusArea: input.focusArea,
        totalWrongRecords: wrongRecords.length,
        unresolvedWrongCount: unresolvedRecords.length,
        masteredWrongCount: masteredCount,
        recentAttemptsCount: examAttempts.length,
        completedAttemptsCount: scoredAttempts.length,
        latestScore,
        averageScore,
        weakSubjects,
      };

      const personalContextLines = [
        dbAvailable
          ? `【僅限登入本人學習摘要】未熟練錯題 ${unresolvedRecords.length} 題（累計紀錄 ${wrongRecords.length} 題），近期模擬考 ${examAttempts.length} 次${averageScore !== null ? `（平均分數 ${averageScore} 分，最近一次 ${latestScore} 分）` : ''}。`
          : '【學習紀錄連線提醒】目前無法連線學習紀錄資料庫（離線或未初始化環境），以下改以公開知識庫提供系統化複習策略。',
        weakSubjects.length > 0
          ? `優先弱點單元：${weakSubjects.map((s) => `${s.subjectTitle}(${s.wrongCount}次)`).join('、')}`
          : '',
      ]
        .filter(Boolean)
        .join('\n');

      const focusHint =
        input.focusArea === 'PRACTICAL'
          ? '17300 術科五大題組 檢核重點'
          : input.focusArea === 'THEORY'
            ? '17300 共同科目 學科重點'
            : '';

      const ragQuery = [
        effectivePrompt,
        focusHint,
        weakSubjects.map((s) => `${s.subjectCode} ${s.subjectTitle}`).join(' '),
      ]
        .filter(Boolean)
        .join(' ');

      const citations = ragService.search(ragQuery, 4);

      const reply = await this.generateGroundedSocraticReply({
        actorId: actor.id,
        prompt: effectivePrompt,
        assistantRole:
          input.focusArea === 'WRONG_QUESTIONS' ? 'WRONG_COACH' : 'LEARNING_ANALYST',
        stage: input.stage,
        extraDbContextNote: personalContextLines,
        customCitations: citations,
        forceOfflineRules: config.modeSetting === 'OFFLINE_RULES',
        skipUserPersonalLookup: true, // already queried strictly scoped to actor.id above
      });

      return {
        mode: reply.mode,
        provider: reply.provider,
        llmConnected: reply.llmConnected,
        model: reply.model,
        focusArea: input.focusArea,
        scaffoldingStage: reply.effectiveStage,
        hasCheatingIntent: reply.hasCheatingIntent,
        sanitizedPrompt: reply.sanitizedPrompt,
        answer: reply.answer,
        citations: reply.citations,
        studySummary,
        studentContext: {
          authenticated: true,
          unresolvedWrongCount: dbAvailable ? unresolvedRecords.length : null,
        },
      };
    });
  }

  async listSessions(actor: OwnershipActor) {
    const sessions = await prisma.aIChatSession.findMany({
      where: { userId: actor.id },
      orderBy: { updatedAt: 'desc' },
      take: 25,
      include: {
        _count: { select: { messages: true } },
      },
    });

    return sessions.map((s) => ({
      id: s.id,
      contextType: s.contextType,
      contextId: s.contextId,
      title: s.title,
      messageCount: s._count.messages,
      createdAt: s.createdAt.toISOString(),
      updatedAt: s.updatedAt.toISOString(),
    }));
  }

  async createSession(actor: OwnershipActor, input: CreateAiSessionInput) {
    const defaultTitle =
      input.title ||
      (input.contextType === 'THEORY_QUESTION'
        ? '學科題庫觀念引導'
        : input.contextType === 'PRACTICAL_STEP'
          ? '術科題組實作排錯'
          : 'HTML / CSS 語法與排版諮詢');

    const session = await prisma.aIChatSession.create({
      data: {
        userId: actor.id,
        contextType: input.contextType,
        contextId: input.contextId || null,
        title: defaultTitle,
      },
    });

    return {
      id: session.id,
      contextType: session.contextType,
      contextId: session.contextId,
      title: session.title,
      createdAt: session.createdAt.toISOString(),
      updatedAt: session.updatedAt.toISOString(),
    };
  }

  async getSessionDetail(actor: OwnershipActor, sessionId: string) {
    const session = await prisma.aIChatSession.findUnique({
      where: { id: sessionId },
      include: {
        messages: { orderBy: { createdAt: 'asc' } },
      },
    });

    if (!session) {
      throw new NotFoundError('找不到指定的 AI 學習對話');
    }

    assertResourceOwnership(actor, session.userId, { resourceName: 'AI 學習對話紀錄' });

    return {
      id: session.id,
      contextType: session.contextType,
      contextId: session.contextId,
      title: session.title,
      createdAt: session.createdAt.toISOString(),
      updatedAt: session.updatedAt.toISOString(),
      messages: session.messages.map((m) => ({
        id: m.id,
        role: m.role,
        content: m.content,
        scaffoldingStage: m.scaffoldingStage,
        createdAt: m.createdAt.toISOString(),
      })),
    };
  }

  async sendMessage(actor: OwnershipActor, sessionId: string, input: SendAiMessageInput) {
    return this.withTelemetry('sessions.sendMessage', async () => {
      const config = await this.assertAiEnabledAndPromptLimit(input.prompt);

      const session = await prisma.aIChatSession.findUnique({
        where: { id: sessionId },
      });

      if (!session) {
        throw new NotFoundError('找不到指定的 AI 學習對話');
      }

      assertResourceOwnership(actor, session.userId, { resourceName: 'AI 學習對話紀錄' });

      const assistantRole = input.assistantRole ?? inferDefaultRoleFromContext(session.contextType);
      const reply = await this.generateGroundedSocraticReply({
        actorId: actor.id,
        prompt: input.prompt,
        assistantRole,
        stage: input.stage,
        codeSnippet: input.codeSnippet,
        contextType: session.contextType,
        contextId: session.contextId,
        forceOfflineRules: config.modeSetting === 'OFFLINE_RULES',
      });

      const [userMessage, assistantMessage] = await prisma.$transaction(async (tx) => {
        const uMsg = await tx.aIChatMessage.create({
          data: {
            sessionId: session.id,
            role: 'USER',
            content: reply.sanitizedPrompt,
            scaffoldingStage: reply.effectiveStage,
          },
        });
        const aMsg = await tx.aIChatMessage.create({
          data: {
            sessionId: session.id,
            role: 'ASSISTANT',
            content: reply.answer,
            scaffoldingStage: reply.effectiveStage,
          },
        });
        await tx.aIChatSession.update({
          where: { id: session.id },
          data: { updatedAt: new Date() },
        });
        return [uMsg, aMsg];
      });

      return {
        mode: reply.mode,
        llmConnected: reply.llmConnected,
        hasCheatingIntent: reply.hasCheatingIntent,
        citations: reply.citations,
        snippetSignals: reply.snippetSignals,
        userMessage: {
          id: userMessage.id,
          role: userMessage.role,
          content: userMessage.content,
          scaffoldingStage: userMessage.scaffoldingStage,
          createdAt: userMessage.createdAt.toISOString(),
        },
        assistantMessage: {
          id: assistantMessage.id,
          role: assistantMessage.role,
          content: assistantMessage.content,
          scaffoldingStage: assistantMessage.scaffoldingStage,
          createdAt: assistantMessage.createdAt.toISOString(),
        },
      };
    });
  }
}

export const aiService = new AiService();
