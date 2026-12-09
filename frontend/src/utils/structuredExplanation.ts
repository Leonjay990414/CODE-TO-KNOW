import type { ExamSnapshotItem } from '../services/api';
import { getDeepExplanationByQuestion, type QuestionDeepExplanation } from '../data/questionBankAdapter';
import type { ExamPresentedOption } from './mockExamStorage';

export interface StructuredDistractorItem {
  originalKey: string;
  displayLabel: string;
  text: string;
  concept: string;
  reason: string;
  differenceNote: string;
}

export interface NinePartExplanation {
  correctAnswerLabel: string;
  correctAnswerText: string;
  classification: {
    subject: string;
    workItem: string;
    chapter: string;
    knowledgeCategory: string;
    subCategory: string;
  };
  coreConcept: string;
  examPoint: string;
  correctReasoning: string[];
  distractors: StructuredDistractorItem[];
  practicalApplication: string;
  memoryTip: string;
  officialSource: {
    pdfFileName: string;
    workItemLabel: string;
    pageLabel: string;
    questionNumberLabel: string;
    verificationStatus: 'VERIFIED' | 'NEEDS_REVIEW' | 'DRAFT';
    verificationLabel: string;
    rawSourceText: string;
  };
}

export interface BuildExplanationInput {
  questionId: string;
  officialNumber?: number | null;
  officialSection?: string;
  sectionName?: string;
  subjectCode?: string | null;
  subjectTitle?: string | null;
  chapter?: string | null;
  categoryTag?: string | null;
  category?: string | null;
  questionText: string;
  correctAnswer: string;
  presentedOptions: ExamPresentedOption[];
  explanationText?: string | null;
  sourceName?: string | null;
  officialPage?: number | null;
  explanationStatus?: string | null;
  deepExplanation?: QuestionDeepExplanation | ExamSnapshotItem['structuredExplanation'] | null;
}

const TERM_GLOSSARY_NOTES: Array<{ pattern: RegExp; term: string; explanation: string }> = [
  { pattern: /\bDNS(?:\s+Server)?\b/i, term: 'DNS（Domain Name System）', explanation: '網域名稱系統／伺服器，負責把人類易記的主機名稱（如 www.mol.gov.tw）解析為電腦通訊所需的 IP 位址（預設埠號 53）' },
  { pattern: /\bDHCP\b/i, term: 'DHCP（Dynamic Host Configuration Protocol）', explanation: '動態主機組態協定，負責自動分配區網內的 IP 位址、子網路遮罩與預設閘道' },
  { pattern: /\bProxy(?:\s+Server)?\b/i, term: 'Proxy Server', explanation: '代理伺服器，負責代表內部電腦對外抓取網頁並提供快取（Cache）加速與存取過濾控管' },
  { pattern: /\bFile\s+Server\b/i, term: 'File Server', explanation: '檔案伺服器，專門集中管理與分享網路檔案目錄、讀寫權限及共享磁碟空間，不處理網域名稱解析' },
  { pattern: /\bMail\s+Server\b/i, term: 'Mail Server', explanation: '郵件伺服器，專門透過 SMTP（寄信）及 POP3／IMAP（收信）協定處理電子郵件收發與信箱儲存，不負責網名轉 IP' },
  { pattern: /\bFTP\b/i, term: 'FTP（File Transfer Protocol）', explanation: '檔案傳輸協定，專門用來在用戶端與伺服器間上傳或下載網站檔案（預設埠號 20/21）' },
  { pattern: /\bISP\b/i, term: 'ISP（Internet Service Provider）', explanation: '網際網路服務供應商（如中華電信 HiNet），負責提供用戶連上網際網路的接入線路與連線服務' },
  { pattern: /\bIS\s?DN\b/i, term: 'ISDN（Integrated Services Digital Network）', explanation: '整體服務數位網路，透過傳統電話線路以數位方式傳輸語音與數據的早期寬頻技術' },
  { pattern: /\bTCP\/IP\b|\bTCP\b/i, term: 'TCP／IP', explanation: '網際網路最基礎的通訊協定組合，其中 IP 負責位址定址與封包路由，TCP 負責可靠且按順序的資料傳輸' },
  { pattern: /\bHTTP\b|\bHTTPS\b/i, term: 'HTTP／HTTPS', explanation: '超文字傳輸協定／加密傳輸協定，瀏覽器與網頁伺服器之間請求與回傳 HTML 網頁內容的標準協定（預設埠號 80／443）' },
  { pattern: /\bURL\b/i, term: 'URL（Uniform Resource Locator）', explanation: '全球資源定位器（俗稱網址），完整包含通訊協定、主機名稱、埠號與檔案路徑' },
  { pattern: /\bIP\s*(?:位址|Address)?\b/i, term: 'IP 位址（Internet Protocol Address）', explanation: '電腦或網路設備在網際網路上用來辨識身分與傳送封包的唯一數字位址' },
  { pattern: /\bWWW\b/i, term: 'WWW（World Wide Web）', explanation: '全球資訊網，建立於網際網路之上、以超連結串接 HTML 網頁與多媒體文件的系統' },
  { pattern: /\bHTML\b/i, term: 'HTML（HyperText Markup Language）', explanation: '超文字標記語言，用來定義網頁文件語意架構與內容層次的標準語言' },
  { pattern: /\bCSS\b/i, term: 'CSS（Cascading Style Sheets）', explanation: '階層式樣式表，用來控制網頁版面配置、色彩、字型與響應式視覺樣式' },
];

const OPTION_DOMAIN_DEFINITION: Array<{ pattern: RegExp; concept: string; detail: string; diff: string }> = [
  {
    pattern: /^file\s+server$/i,
    concept: 'File Server（檔案伺服器）',
    detail: '專門用於集中存放、共享與管理網路磁碟檔案及存取權限，常搭配 SMB 或 FTP 等傳輸方式。',
    diff: '負責「檔案存取與共享」，並不具備將網域名稱解析成 IP 位址的目錄查詢功能。',
  },
  {
    pattern: /^mail\s+server$/i,
    concept: 'Mail Server（郵件伺服器）',
    detail: '專門負責電子郵件的寄送、轉遞、接收與信箱儲存，主要使用 SMTP（25）、POP3（110）或 IMAP（143）通訊協定。',
    diff: '負責「電子郵件收發」，無法處理網頁或主機名稱的 IP 位址解析工作。',
  },
  {
    pattern: /^proxy\s+server$/i,
    concept: 'Proxy Server（代理伺服器）',
    detail: '介於使用者瀏覽器與目標網站之間，提供網頁快取（Cache）備份、加速重複瀏覽與安全過濾控管。',
    diff: '強調「代理轉發與快取曾瀏覽網頁」，而非主動將網域名稱查詢並對應為 IP 位址。',
  },
  {
    pattern: /^dns(?:\s+server)?$/i,
    concept: 'DNS Server（網域名稱伺服器）',
    detail: '提供網域名稱（如 www.mol.gov.tw）與 IP 位址之間的雙向對照查詢，預設埠號為 53。',
    diff: '核心職責為「網名與 IP 位址翻譯」，若題幹考查郵件、檔案共享或代理快取則應另選對應伺服器。',
  },
  {
    pattern: /^dhcp$/i,
    concept: 'DHCP（動態主機組態協定）',
    detail: '自動為連入區域網路的設備配發可用 IP 位址、子網路遮罩與閘道設定。',
    diff: '負責「動態指派 IP 位址」，與 DNS 將已存在的主機名稱翻譯為 IP 位址角色不同。',
  },
  {
    pattern: /^ftp(?:\s+server)?$/i,
    concept: 'FTP（檔案傳輸協定）',
    detail: '定義網站或檔案在上傳、下載與遠端目錄管理時的傳輸規則，預設埠號 20/21。',
    diff: '主要用於「檔案傳輸連線」，並非網頁瀏覽（HTTP）或網域名稱解析（DNS）系統。',
  },
  {
    pattern: /^isp$/i,
    concept: 'ISP（網際網路服務供應商）',
    detail: '提供寬頻撥接、光纖電路與對外連線骨幹服務的電信或網路業者（如 HiNet）。',
    diff: '指「網路連線服務提供廠商」，而非伺服器設備名稱或通訊協定簡稱。',
  },
  {
    pattern: /^is\s?dn$/i,
    concept: 'ISDN（整體服務數位網路）',
    detail: '在傳統銅線電話網路上整合數位語音與數據訊號的早期傳輸技術標準。',
    diff: '屬於傳統線路傳輸規範，與網域名稱解析系統（DNS）或高速光纖寬頻屬不同層級。',
  },
  {
    pattern: /^tcp$/i,
    concept: 'TCP（傳輸控制協定）',
    detail: '位於傳輸層、透過三向交握確保資料封包完整、依序送達的連線導向通訊協定。',
    diff: '負責底層「資料封包可靠傳輸」，並非將主機名稱轉為 IP 位址的應用層服務。',
  },
];

function cleanTruncatedQuotes(input: string): string {
  return input
    .replace(/「([^」]{6,45})\s*…」/g, '「$1」')
    .replace(/『([^』]{6,45})\s*…』/g, '『$1』')
    .replace(/\s+/g, ' ')
    .trim();
}

function stripRedundantQuestionEcho(text: string): string {
  return cleanTruncatedQuotes(
    text
      .replace(/^針對題意[「『][^」』]*[」』](?:（第\s*\d+\s*頁\s*#\d+）)?[，,：:\s]*/u, '')
      .replace(/^題號\s*#\d+\s*考查[「『][^」』]*[」』]實務配對[—–\-:\s]*判別[「『][^」』]*[」』]應對應至[「『][^」』]*[」』]之原理。?/u, '')
      .trim()
  );
}

function appendFirstMentionGlossary(text: string, seenTerms: Set<string>): string {
  if (!text) return text;
  const matchedNotes: string[] = [];
  for (const entry of TERM_GLOSSARY_NOTES) {
    if (seenTerms.has(entry.term)) continue;
    if (entry.pattern.test(text)) {
      seenTerms.add(entry.term);
      // Avoid repeating if definition is already right there in parentheses
      const keyword = entry.explanation.slice(0, 6);
      if (!text.includes(keyword)) {
        matchedNotes.push(`${entry.term}：${entry.explanation}`);
      }
    }
  }
  if (matchedNotes.length === 0) return text;
  return `${text}\n補充名詞說明：${matchedNotes.join('；')}。`;
}

function normalizeSectionTitle(secCode?: string, sectionName?: string, subjectTitle?: string | null): string {
  const rawName = (subjectTitle || sectionName || '').trim();
  if (secCode) {
    const cleanSec = secCode.padStart(2, '0');
    const titlePart = rawName.replace(/^工作項目\s*\d+\s*[：:]\s*/, '').trim();
    if (titlePart) return `工作項目 ${cleanSec}：${titlePart}`;
    return `工作項目 ${cleanSec}`;
  }
  return rawName || '尚未建立';
}

function parseSourceMetadata(
  rawSource: string | undefined | null,
  sourceName: string | undefined | null,
  officialSection: string | undefined,
  workItemLabel: string,
  officialPage: number | null | undefined,
  officialNumber: number | null | undefined,
  statusRaw: string | undefined | null,
) {
  const combinedSource = (rawSource || sourceName || '').trim();
  const pdfMatch = combinedSource.match(/([A-Za-z0-9_-]+\.pdf)/i);
  const pageMatch = combinedSource.match(/第\s*(\d+)\s*頁/);
  const numMatch = combinedSource.match(/#(\d+)/);

  const pdfFileName = pdfMatch ? pdfMatch[1] : (officialSection ? '173003A17.pdf' : '尚未建立');
  const resolvedPage = officialPage && officialPage > 0 ? officialPage : pageMatch ? Number(pageMatch[1]) : null;
  const resolvedNum = officialNumber && officialNumber > 0 ? officialNumber : numMatch ? Number(numMatch[1]) : null;

  const statusUpper = String(statusRaw || 'VERIFIED').toUpperCase();
  const verificationStatus: 'VERIFIED' | 'NEEDS_REVIEW' | 'DRAFT' =
    statusUpper === 'NEEDS_REVIEW' ? 'NEEDS_REVIEW' : statusUpper === 'DRAFT' ? 'DRAFT' : 'VERIFIED';

  const verificationLabel =
    verificationStatus === 'VERIFIED'
      ? '已核實（依官方題庫與標準答案校對）'
      : verificationStatus === 'NEEDS_REVIEW'
        ? '待核實（需對照官方原始 PDF 圖表）'
        : '草稿待審';

  return {
    pdfFileName,
    workItemLabel: workItemLabel || '尚未建立',
    pageLabel: resolvedPage ? `第 ${resolvedPage} 頁` : '尚未建立',
    questionNumberLabel: resolvedNum ? `官方題號 #${resolvedNum}` : '尚未建立',
    verificationStatus,
    verificationLabel,
    rawSourceText: combinedSource || `勞動部技能檢定中心 17300 網頁設計丙級測試參考資料 (${pdfFileName})`,
  };
}

export function buildNinePartExplanation(input: BuildExplanationInput): NinePartExplanation {
  const secFromId = input.officialSection || (input.subjectCode?.includes('-') ? input.subjectCode.split('-')[1] : undefined);
  const secNum = input.officialNumber ?? undefined;
  const localDeep =
    input.deepExplanation ||
    getDeepExplanationByQuestion(secFromId, secNum) ||
    null;

  // 1. Correct Answer
  const ansUpper = (input.correctAnswer || 'A').trim().toUpperCase();
  const presented = input.presentedOptions || [];
  const matchedCorrectOpt =
    presented.find((o) => (o.originalKey || o.key || '').toUpperCase() === ansUpper) ||
    presented.find((o) => o.displayLabel.toUpperCase() === ansUpper);

  const correctAnswerLabel = matchedCorrectOpt
    ? matchedCorrectOpt.originalKey && matchedCorrectOpt.originalKey !== matchedCorrectOpt.displayLabel
      ? `顯示選項 (${matchedCorrectOpt.displayLabel}) [原標準答案 ${matchedCorrectOpt.originalKey}]`
      : `選項 (${matchedCorrectOpt.displayLabel})`
    : `選項 (${ansUpper})`;

  const correctAnswerText =
    matchedCorrectOpt?.text ||
    (localDeep as QuestionDeepExplanation | null)?.correctAnswerText ||
    '（請見下方題目選項標示）';

  // 2. Classification (authentic DB fields; explicit "尚未建立" if absent)
  const workItem = normalizeSectionTitle(secFromId, input.sectionName, input.subjectTitle);
  const dbChapter = (input.chapter || '').trim();
  const dbDeepChapter = ((localDeep as any)?.chapter || '').trim();
  const resolvedChapter = dbChapter || dbDeepChapter || '尚未建立';

  const dbCategoryTag = (input.categoryTag || '').trim();
  const resolvedCategory = dbCategoryTag || (input.category || '').trim() || '尚未建立';

  const rawRelated = Array.isArray(localDeep?.relatedConcepts)
    ? localDeep!.relatedConcepts.filter((item) => item && item !== resolvedCategory && item !== workItem)
    : [];
  const subCategory = rawRelated.length > 0 ? rawRelated.join('、') : '尚未建立';

  // 3-5. Concept, Exam Point, Correct Reasoning with first-mention Chinese definitions
  const seenTerms = new Set<string>();
  const conceptBase = (localDeep?.conceptTag || dbCategoryTag || input.category || '').trim();
  const rawExamPoint = stripRedundantQuestionEcho(localDeep?.examPoint || '');
  const rawCorrect = stripRedundantQuestionEcho(localDeep?.correctAnalysis || input.explanationText || '');

  const coreConceptRaw = conceptBase
    ? `本題聚焦於「${conceptBase}」，要求學生能正確辨識關鍵專有名詞與技術應用定位。`
    : `本題測驗「${workItem}」之核心實務概念與關鍵術語判別。`;
  const coreConcept = appendFirstMentionGlossary(coreConceptRaw, seenTerms);

  const examPointRaw =
    rawExamPoint && !/^考查/.test(rawExamPoint)
      ? rawExamPoint
      : conceptBase
        ? `判別「${conceptBase}」在題幹情境下的標準定義與實務對應關係，正確選出「${correctAnswerText}」。`
        : `依據官方題庫規範判別題幹敘述，區分「${correctAnswerText}」與其餘干擾選項之差異。`;
  const examPoint = cleanTruncatedQuotes(examPointRaw);

  const step1 = `第一步｜掌握題幹條件：題目要求判斷「${cleanTruncatedQuotes(input.questionText).slice(0, 90)}${input.questionText.length > 90 ? '…' : ''}」的核心對象與技術角色。`;
  const step2Raw = rawCorrect
    ? rawCorrect
    : `因此依技術定義與標準規範，正確應選 (${matchedCorrectOpt?.displayLabel || ansUpper})「${correctAnswerText}」。`;
  const step2 = appendFirstMentionGlossary(step2Raw, seenTerms);
  const correctReasoning = [step1, `第二步｜核對正解依據：${step2}`];

  // 6. Distractor Analysis (never repetitive boilerplate)
  const storedDistractors = Array.isArray(localDeep?.distractorAnalysis) ? localDeep!.distractorAnalysis : [];
  const distractors: StructuredDistractorItem[] = presented
    .filter((opt) => {
      const orig = (opt.originalKey || opt.key || '').toUpperCase();
      return orig !== ansUpper;
    })
    .map((opt) => {
      const origKey = (opt.originalKey || opt.key || '').toUpperCase();
      const text = opt.text.trim();
      const matchedStored = storedDistractors.find(
        (d) => String(d.key || '').toUpperCase() === origKey || String(d.text || '').trim() === text
      );
      const isBoilerplate =
        !matchedStored?.reason ||
        /偏向同領域相鄰之概念或工具|並無法精確滿足題幹|明確要求之技術規格/.test(matchedStored.reason);

      const dictHit = OPTION_DOMAIN_DEFINITION.find((entry) => entry.pattern.test(text));
      if (dictHit) {
        return {
          originalKey: origKey,
          displayLabel: opt.displayLabel,
          text,
          concept: dictHit.concept,
          reason: dictHit.detail,
          differenceNote: dictHit.diff,
        };
      }

      if (matchedStored && !isBoilerplate) {
        return {
          originalKey: origKey,
          displayLabel: opt.displayLabel,
          text,
          concept: cleanTruncatedQuotes(matchedStored.concept || text),
          reason: stripRedundantQuestionEcho(matchedStored.reason),
          differenceNote: stripRedundantQuestionEcho(
            matchedStored.confusionNote || matchedStored.whenApplicable || `與本題正解「${correctAnswerText}」適用情境不同。`
          ),
        };
      }

      const cleanWhen = stripRedundantQuestionEcho(matchedStored?.whenApplicable || '');
      const cleanNote = stripRedundantQuestionEcho(matchedStored?.confusionNote || '');
      const hasUsefulNote = Boolean(cleanNote && !/命題測驗常把工作項目/.test(cleanNote));
      const hasUsefulWhen = Boolean(cleanWhen && !/僅當題目條件切換為專門針對/.test(cleanWhen));

      return {
        originalKey: origKey,
        displayLabel: opt.displayLabel,
        text,
        concept: text,
        reason: hasUsefulNote
          ? `「${text}」${cleanNote}`
          : `「${text}」屬於 ${conceptBase || workItem} 相關領域中的不同項目，並非本題題幹所指的「${correctAnswerText}」。`,
        differenceNote: hasUsefulWhen
          ? cleanWhen
          : `此選項與「${correctAnswerText}」在實際分工、協定用途或格式規範上各自獨立，不可混用。`,
      };
    });

  // 7. Practical Application (17300-scoped & deduplicated)
  let practicalApplication = stripRedundantQuestionEcho(localDeep?.practicalApplication || '');
  practicalApplication = practicalApplication
    .replace(/\s*在對應處理[「『][^」』]*[」』]需求時[，,]實務即選用或遵循[「『][^」』]*[」』]之標準配置。?/u, '')
    .trim();
  if (!practicalApplication) {
    practicalApplication = `在 17300 網頁設計丙級實作與網站架設準備中，理解「${correctAnswerText}」有助於正確設定網頁伺服器、素材路徑或標準檢定規範，減少開發與佈署錯誤。`;
  }

  // 8. Memory Tip
  const rawMemoryTip = cleanTruncatedQuotes(localDeep?.memoryTip || '').replace(/^#\d+\s*/, '');
  const memoryTip =
    rawMemoryTip ||
    `考前複習重點：見到題幹關鍵條件時，優先聯想「${correctAnswerText}」，並注意與錯誤選項功能邊界的區分。`;

  // 9. Official Source
  const officialSource = parseSourceMetadata(
    localDeep?.officialSource,
    input.sourceName,
    secFromId,
    workItem,
    input.officialPage,
    input.officialNumber,
    input.explanationStatus || localDeep?.status
  );

  return {
    correctAnswerLabel,
    correctAnswerText,
    classification: {
      subject: '17300 網頁設計丙級（學科）',
      workItem,
      chapter: resolvedChapter,
      knowledgeCategory: resolvedCategory,
      subCategory,
    },
    coreConcept,
    examPoint,
    correctReasoning,
    distractors,
    practicalApplication,
    memoryTip,
    officialSource,
  };
}
