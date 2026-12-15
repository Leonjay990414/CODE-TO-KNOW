import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export type RagSourceType =
  | 'COMMON_THEORY'
  | 'OFFICIAL_THEORY'
  | 'PRACTICAL_SPEC'
  | 'RESOURCE_MANIFEST'
  | 'PITFALL_GUIDE';

export interface AiRagCitation {
  id: string;
  sourceType: RagSourceType;
  title: string;
  snippet: string;
  score: number;
  subjectCode?: string;
  taskNumber?: number;
}

interface RagDocument {
  id: string;
  sourceType: RagSourceType;
  title: string;
  body: string;
  snippet: string;
  subjectCode?: string;
  taskNumber?: number;
  titleTokens: Map<string, number>;
  bodyTokens: Map<string, number>;
  docLength: number;
  searchLower: string;
}

export interface RagSearchFilters {
  subjectCode?: string;
  taskNumber?: number;
  sourceTypes?: RagSourceType[];
}

interface CommonQuestionRecord {
  id: string;
  subjectCode?: string;
  subjectName?: string;
  officialSection?: string;
  sectionName?: string;
  questionNumber?: number;
  question?: string;
  options?: Record<string, string>;
  correctAnswer?: string;
}

interface ExplanationRecord {
  questionId: string;
  officialNumber?: number;
  officialSection?: string;
  officialSource?: string;
  chapter?: string;
  correctAnswer?: string;
  correctAnswerText?: string;
  conceptTag?: string;
  examPoint?: string;
  correctAnalysis?: string;
  practicalApplication?: string;
  memoryTip?: string;
  relatedConcepts?: string[];
}

interface ManifestData {
  taskGroups?: Array<{
    taskNumber?: number;
    taskCode?: string;
    groupLabel?: string;
    title?: string;
    displayTitle?: string;
    starterZipKey?: string;
    starterFileCount?: number;
  }>;
  audioPairings?: Array<{
    pairingKey?: string;
    domain?: string;
    subjectCode?: string;
    subjectTitle?: string;
    taskNumber?: number | null;
    pdfFile?: string;
    audioFile?: string;
    publishedAudioRel?: string;
    evidence?: string;
  }>;
  editionChanges?: Array<{
    taskNumber?: number;
    filePath?: string;
    changeCategory?: string;
    beforeSummary?: string;
    afterSummary?: string;
    reason?: string;
    specRef?: string;
  }>;
  starterArchives?: Array<{
    taskNumber?: number;
    taskCode?: string;
    zipRelPath?: string;
    fileCount?: number;
    note?: string;
  }>;
  files?: Array<{
    sourceScope?: string;
    originalRelPath?: string;
    originalFileName?: string;
    taskGroup?: string;
    taskNumber?: number | null;
    purpose?: string;
    websiteTargetPage?: string;
  }>;
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function resolveDataDir(): string {
  const candidates = [
    path.resolve(__dirname, '../../../data'),
    path.resolve(__dirname, '../../../../data'),
    path.resolve(process.cwd(), 'data'),
    path.resolve(process.cwd(), 'backend/data'),
  ];
  for (const dir of candidates) {
    if (fs.existsSync(dir)) {
      return dir;
    }
  }
  return candidates[0];
}

function readJsonSafely<T>(filePath: string): T | null {
  try {
    if (!fs.existsSync(filePath)) return null;
    const raw = fs.readFileSync(filePath, 'utf8');
    if (!raw.trim()) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function truncateText(text: string, maxLen = 220): string {
  const normalized = text.replace(/\s+/g, ' ').trim();
  if (normalized.length <= maxLen) return normalized;
  return `${normalized.slice(0, maxLen - 1)}…`;
}

/**
 * Tokenize mixed Traditional Chinese (CJK bigrams) + English/numeric identifiers for local TF-IDF retrieval.
 */
export function tokenizeForRag(text: string): string[] {
  const normalized = (text || '').toLowerCase();
  if (!normalized.trim()) return [];

  const tokens: string[] = [];

  // 1. ASCII / code / subject / tag tokens (e.g. iframe, margin, 17300, q17300-01-001, <!doctype)
  const asciiMatches = normalized.match(/[a-z0-9_#./:-]+/g) || [];
  for (const raw of asciiMatches) {
    const cleaned = raw.replace(/^[./:-]+|[./:-]+$/g, '');
    if (!cleaned) continue;
    if (cleaned.length >= 2) {
      tokens.push(cleaned);
    }
    const subParts = cleaned.split(/[./:_-]+/).filter((part) => part.length >= 2);
    if (subParts.length > 1) {
      for (const part of subParts) {
        tokens.push(part);
      }
    }
  }

  // 2. CJK contiguous runs -> bigrams (plus unigram fallback for 1-char runs)
  const cjkRuns = normalized.match(/[\u4e00-\u9fff]+/g) || [];
  for (const run of cjkRuns) {
    if (run.length === 1) {
      tokens.push(run);
      continue;
    }
    for (let i = 0; i < run.length - 1; i++) {
      tokens.push(run.slice(i, i + 2));
    }
  }

  return tokens;
}

function countTokenFrequencies(tokens: string[]): Map<string, number> {
  const map = new Map<string, number>();
  for (const tok of tokens) {
    map.set(tok, (map.get(tok) || 0) + 1);
  }
  return map;
}

function buildCuratedPracticalDocs(): Array<{
  id: string;
  sourceType: RagSourceType;
  title: string;
  body: string;
  snippet: string;
  subjectCode: string;
  taskNumber?: number;
}> {
  return [
    {
      id: 'practical-spec-17300-task-1',
      sourceType: 'PRACTICAL_SPEC',
      title: '17300 術科題組一（104301）：校園社團介紹網規格與防呆檢查',
      subjectCode: '17300',
      taskNumber: 1,
      snippet:
        '題組一版面 1024×768px 水平置中（margin: 0 auto），header 1000×65px、選單 215px、右側 iframe name="content" 770px、footer 1000×20px；吉他社連結須設 target="content"，回首頁設 target="_top"。',
      body: [
        '17300-104301 題組一：校園社團介紹網（國立科技高中）。',
        '版面尺寸：全站 1024×768px 水平置中（margin: 0 auto;），網站標題區 1000×65px（logo.png）、跑馬燈廣告區、左側選單區寬度 215px（menu1/menu2 懸停）、右側內容區寬度 770px（iframe name="content"，預設載入 main.html）、頁尾區 1000×20px（網頁設計及維護）。',
        '必備素材與資料夾：images/ 資料夾存放合成後 logo.png（由 logo1/logo2/logo3 合成）與 0104.jpg（校長照片合成）；本題組無音樂檔。',
        '高頻扣分地雷：首頁未命名 index.html；吉他社子頁面超連結未設定 target="content" 導致整頁跳轉；子頁「回社團介紹首頁」未設定 target="_top" 導致巢狀框架；跑馬燈文字錯字漏字每字扣 1 分。',
      ].join('\n'),
    },
    {
      id: 'practical-spec-17300-task-2',
      sourceType: 'PRACTICAL_SPEC',
      title: '17300 術科題組二（104302）：運動廣場連結網規格與防呆檢查',
      subjectCode: '17300',
      taskNumber: 2,
      snippet:
        '題組二背景 #FFFFFF、外圍背景 #42413C，七大選單連結至 results/ 下子頁；健康天地含標籤頁切換與捲軸，訪客留言為 6×2 表單，性別單選鈕須共用相同 name。',
      body: [
        '17300-104302 題組二：運動廣場連結網（勞動部勞動力發展署─運動廣場連結網）。',
        '配色與結構：主內容背景 #FFFFFF，外圍背景 #42413C。七大選單（首頁、健康天地、籃球介紹、棒球介紹、游泳介紹、訪客留言、資料來源）。',
        '核心互動：最新消息與縮圖切換原圖展示；健康天地 (results/health.html) jQuery/JS 標籤頁 Tab 切換，內容超出時須出現垂直捲軸；訪客留言 (results/msgboard.html) 6×2 表單，性別 radio 須設定相同 name 防止複選，送出／重寫按鈕須觸發指定回覆確認對話框。',
        '高頻扣分地雷：未建立 results/ 資料夾存放 health、basketball、baseball、swimming、msgboard、reference 等子檔；縮圖點擊未切換上方原圖；性別 radio 沒有同組 name。',
      ].join('\n'),
    },
    {
      id: 'practical-spec-17300-task-3',
      sourceType: 'PRACTICAL_SPEC',
      title: '17300 術科題組三（104303）：國家公園介紹網規格與防呆檢查',
      subjectCode: '17300',
      taskNumber: 3,
      snippet:
        '題組三需選 park0307~0313 四張圖以 1 秒間隔輪播；national_park.jpg 須設定矩形與多邊形 Image Map 連結 park/yangmingshan.html 與 park/sheipa.html，並提供 park.mp3 下載。',
      body: [
        '17300-104303 題組三：國家公園介紹網。',
        '核心功能：標題區從 park0307~0313 選 4 張圖每 1 秒輪播；跑馬燈廣告區；左側選單；內容區在 national_park.jpg 上設定矩形（陽明山）與黃色多邊形（雪霸）影像地圖 Image Map（<map> / <area shape="rect|poly" coords="...">），並提供 park.mp3 檔案下載（download 屬性）。',
        '資料夾規範：park/ 資料夾存放 yangmingshan.html 與 sheipa.html，且子網頁須有「回首頁」超連結。',
        '高頻扣分地雷：輪播間隔非 1 秒或圖片尺寸不一致；影像地圖 coords 座標偏移無法點擊；未建立 park/ 子資料夾；缺乏回首頁連結。',
      ].join('\n'),
    },
    {
      id: 'practical-spec-17300-task-4',
      sourceType: 'PRACTICAL_SPEC',
      title: '17300 術科題組四（104304）：網路行銷購物網規格與防呆檢查',
      subjectCode: '17300',
      taskNumber: 4,
      snippet:
        '題組四需自動循環播放 0401.mp3；內容區 3×3 表格展示皮件/鞋區/飾品，皮包與短夾點選須用 target="_blank" 開啟 results/leather1、leather2，purchase.html 須設 radio 預設值。',
      body: [
        '17300-104304 題組四：網路行銷購物網。',
        '核心規格：背景音樂 0401.mp3 自動循環播放（autoplay loop）；版面含標題區、跑馬燈廣告區、3×3 商品表格（皮件、鞋區、飾品）與頁尾。',
        '子頁面與資料夾：results/ 資料夾存放 leather1.html、leather2.html、purchase.html、message.html。點選皮包與短夾圖片須以新視窗（target="_blank"）開啟詳細介紹；purchase.html 購物確認表單單選鈕須依規定設定「購買／不購買／考慮中」預設 checked 值；message.html 留言意見送出須出現指定提示對話框。',
      ].join('\n'),
    },
    {
      id: 'practical-spec-17300-task-5',
      sourceType: 'PRACTICAL_SPEC',
      title: '17300 術科題組五（104305）：書曼的旅遊相簿規格與防呆檢查',
      subjectCode: '17300',
      taskNumber: 5,
      snippet:
        '題組五版面 1024×768px 置中、主背景 #FFFFCC、外圍 #333333，自動播放 0501.mp3；左側 150px 選單含 0508.gif 與五景點 b.gif/r.gif 懸停互換；蘭嶼賞魚去進入 album5/ 互動電子相簿。',
      body: [
        '17300-104305 題組五：書曼的旅遊相簿。',
        '版面尺寸與色彩：全站 1024×768px 水平置中，主背景 #FFFFCC，外圍背景 #333333，跑馬燈 1024×50px，左側選單 150px 寬（12×1 結構含動態外框字 0508.gif 與 0507.jpg），右側內容區 874px 寬（padding 至少 36px，含 0510a.gif 相框合成與 album5 電子相簿）。',
        '互動規範：背景音樂 0501.mp3 自動播放；金門、馬祖、澎湖、綠島、蘭嶼按鈕滑鼠移入由 *b.gif 切換為 *r.gif；點選蘭嶼賞魚去進入 album5/ 電子相簿，縮圖切換 400×300 大圖，且縮圖滑鼠懸停呈現 pointer 手指游標與 #00FFFF 框線。',
      ].join('\n'),
    },
    {
      id: 'pitfall-doctype-quirks',
      sourceType: 'PITFALL_GUIDE',
      title: 'HTML/CSS 常見陷阱：<!DOCTYPE html> 宣告與怪異模式 (Quirks Mode)',
      subjectCode: '17300',
      snippet:
        '缺少 <!DOCTYPE html> 會使瀏覽器進入 Quirks Mode，導致盒模型 (box-sizing)、table 高度與 margin: 0 auto 置中計算異常，務必置於 HTML 第一行。',
      body: [
        'HTML5 文件最頂端第一行必須撰寫 <!DOCTYPE html>，不得有任何多餘字元或註解在其之前。',
        '若遺漏 <!DOCTYPE html>，瀏覽器會切換至怪異模式 (Quirks Mode)，進而造成 width / padding 盒模型計算失準、1024px 版面錯位或 margin: 0 auto 水平置中失效。',
        '同時建議加上 <html lang="zh-Hant-TW"> 與 <meta charset="UTF-8"> 防止中文亂碼。',
      ].join('\n'),
    },
    {
      id: 'pitfall-centering-margin-auto',
      sourceType: 'PITFALL_GUIDE',
      title: 'CSS 版面置中陷阱：margin: 0 auto 與 text-align: center 的差別',
      subjectCode: '17300',
      snippet:
        'text-align: center 僅置中文字與行內元素；要讓 1024px 固定寬度外層容器水平置中，必須在區塊本身設定明確 width 與 margin: 0 auto;（或外層 flex justify-content: center）。',
      body: [
        '在 17300 術科五大題組中，幾乎所有題組皆要求整體版面（如 width: 1024px;）於視窗水平置中。',
        '常見錯誤是只在 body 或外層寫 text-align: center;，這僅對文字與 inline/inline-block 元素有效，對 div/main/table 等區塊容器無法置中。',
        '正確做法：為外層容器設定固定寬度（例如 width: 1024px;）並加上 margin: 0 auto;，或於父層使用 display: flex; justify-content: center;。',
      ].join('\n'),
    },
    {
      id: 'pitfall-iframe-target-navigation',
      sourceType: 'PITFALL_GUIDE',
      title: 'iframe 與超連結目標框架陷阱：name 與 target 必須大小寫完全一致',
      subjectCode: '17300',
      snippet:
        '點選左側選單卻整頁跳轉，通常是 <a target="..."> 與 <iframe name="..."> 名稱不一致或漏寫 target；「回首頁」則應使用 target="_top" 跳出框架。',
      body: [
        '題組一至五常需利用 <iframe name="content" src="main.html"> 或類似名稱框架切換右側內容。',
        '若 <a href="guitar_history.html"> 未設定 target="content"，點擊後會直接覆蓋整個母頁面或無反應；若 iframe 使用 id="content" 而未寫 name="content"，target 也無法對準該框架。',
        '子頁面內的「回社團介紹首頁」或「回整站首頁」若需重置外框，應使用 target="_top"；若試題規定開新分頁（如題組四 leather1/leather2），則使用 target="_blank"。',
      ].join('\n'),
    },
    {
      id: 'pitfall-float-vs-flex-collapse',
      sourceType: 'PITFALL_GUIDE',
      title: '雙欄排版跑版與高度塌陷陷阱：float 清除與 display: flex 替代方案',
      subjectCode: '17300',
      snippet:
        '左側選單與右側內容使用 float: left 時若寬度總和超過父層或未清除浮動，會造成掉欄或父層高度塌陷；可加 overflow: hidden / clear: both 或改用 flex 搭配 box-sizing: border-box。',
      body: [
        '實作左側選單欄（如 215px 或 150px）與右側內容欄（如 770px 或 874px）並排時，若使用 float: left 卻未在父容器加上 overflow: hidden; 或 clear: both;，父層背景與邊框會發生高度塌陷。',
        '此外若有 border 或 padding 未設定 box-sizing: border-box;，兩欄總寬度會超過 1024px 導致右欄被擠到下一行。',
        '建議全面設定 * { box-sizing: border-box; }，並優先採用 display: flex; 處理雙欄並排。',
      ].join('\n'),
    },
    {
      id: 'pitfall-paths-images-accessibility',
      sourceType: 'PITFALL_GUIDE',
      title: '考場素材相對路徑、大小寫與 <img> alt 無障礙規範',
      subjectCode: '17300',
      snippet:
        '禁止使用本機絕對路徑（C:\\... 或 file:///），須依題組建立 images/、results/、park/、album5/ 相對路徑；所有 <img> 皆應具備 alt 屬性且與實際檔名大小寫一致。',
      body: [
        '常見扣分與破圖原因包括：使用了本機絕對路徑（C:\\Users\\...）、資料夾名稱拼錯（如 image 少了 s）、或在子資料夾頁面（如 results/msgboard.html）引用上層 images/ 時忘記加上 ../images/。',
        '此外，HTML 無障礙與檢定規範要求 <img> 標籤必須提供有意義的 alt 替代文字，且檔名副檔名（.jpg / .png / .gif / .mp3）須與素材庫完全一致。',
      ].join('\n'),
    },
    {
      id: 'pitfall-forms-radio-script-paths',
      sourceType: 'PITFALL_GUIDE',
      title: '表單單選鈕分組與互動腳本常見錯誤（radio name、圖片切換、音樂播放）',
      subjectCode: '17300',
      snippet:
        '同組單選鈕 <input type="radio"> 必須共用相同 name 屬性才可互斥單選；按鈕 hover 切換與電子相簿縮圖切換應注意事件綁定與圖片路徑。',
      body: [
        '在題組二訪客留言與題組四購物確認表單中，若多個 <input type="radio"> 設定了不同的 name，瀏覽器會允許使用者同時複選多個選項，違反題意。',
        '題組四 0401.mp3 與題組五 0501.mp3 背景音樂應留意 <audio autoplay loop>（或題組規範之音訊標籤）與瀏覽器自動播放測試機制。',
        '題組五電子相簿縮圖 hover 效果需搭配 cursor: pointer; 與 border 樣式切換為 #00FFFF。',
      ].join('\n'),
    },
  ];
}

export class RagService {
  private docs: RagDocument[] | null = null;
  private docFreq = new Map<string, number>();
  private avgDocLength = 1;
  private loadedSources: string[] = [];

  private ensureIndexLoaded(): void {
    if (this.docs !== null) return;

    const dataDir = resolveDataDir();
    const rawDocs: Array<{
      id: string;
      sourceType: RagSourceType;
      title: string;
      body: string;
      snippet: string;
      subjectCode?: string;
      taskNumber?: number;
    }> = [];
    const sources: string[] = [];

    // 1. Load common-theory-explanations.json & common-theory-question-bank.json
    const commonBank = readJsonSafely<{ questions?: CommonQuestionRecord[] }>(
      path.join(dataDir, 'common-theory-question-bank.json')
    );
    const commonExpl = readJsonSafely<{ items?: ExplanationRecord[] }>(
      path.join(dataDir, 'common-theory-explanations.json')
    );

    const commonExplMap = new Map<string, ExplanationRecord>();
    if (commonExpl?.items && Array.isArray(commonExpl.items)) {
      sources.push('common-theory-explanations.json');
      for (const item of commonExpl.items) {
        if (item?.questionId) commonExplMap.set(item.questionId, item);
      }
    }

    const indexedCommonIds = new Set<string>();
    if (commonBank?.questions && Array.isArray(commonBank.questions)) {
      sources.push('common-theory-question-bank.json');
      for (const q of commonBank.questions) {
        if (!q?.id || !q?.question) continue;
        indexedCommonIds.add(q.id);
        const exp = commonExplMap.get(q.id);
        const optionText = q.options
          ? Object.entries(q.options)
              .map(([k, v]) => `(${k}) ${v}`)
              .join(' ')
          : '';
        const title = `${q.subjectCode || '共同科目'} ${q.subjectName || ''} #${q.questionNumber ?? ''}：${truncateText(q.question, 64)}`;
        const bodyParts = [
          `科目：${q.subjectCode || ''} ${q.subjectName || ''} ${q.sectionName || ''}`,
          `題幹：${q.question}`,
          optionText ? `選項：${optionText}` : '',
          q.correctAnswer ? `正解：${q.correctAnswer}` : '',
          exp?.conceptTag ? `核心概念：${exp.conceptTag}` : '',
          exp?.examPoint ? `考點：${exp.examPoint}` : '',
          exp?.correctAnalysis ? `解析：${exp.correctAnalysis}` : '',
          exp?.memoryTip ? `記憶口訣：${exp.memoryTip}` : '',
        ].filter(Boolean);

        const snippetSource =
          exp?.examPoint || exp?.correctAnalysis || `${q.question}（正解：${q.correctAnswer || '-'}）`;
        rawDocs.push({
          id: q.id,
          sourceType: 'COMMON_THEORY',
          title,
          body: bodyParts.join('\n'),
          snippet: truncateText(snippetSource, 220),
          subjectCode: q.subjectCode,
        });
      }
    }

    // Fallback: if explanations exist without question bank file, still index them
    for (const [qId, exp] of commonExplMap.entries()) {
      if (indexedCommonIds.has(qId)) continue;
      const inferredSubject = qId.match(/^q(\d{5})/)?.[1];
      rawDocs.push({
        id: qId,
        sourceType: 'COMMON_THEORY',
        title: `${inferredSubject || '共同科目'} #${exp.officialNumber ?? ''}：${exp.conceptTag || '觀念解析'}`,
        body: [exp.conceptTag, exp.examPoint, exp.correctAnalysis, exp.memoryTip]
          .filter(Boolean)
          .join('\n'),
        snippet: truncateText(exp.examPoint || exp.correctAnalysis || '', 220),
        subjectCode: inferredSubject,
      });
    }

    // 2. Load official-theory-explanations.json (17300)
    const officialExpl = readJsonSafely<{ items?: ExplanationRecord[] }>(
      path.join(dataDir, 'official-theory-explanations.json')
    );
    if (officialExpl?.items && Array.isArray(officialExpl.items)) {
      sources.push('official-theory-explanations.json');
      for (const item of officialExpl.items) {
        if (!item?.questionId) continue;
        const title = `17300 學科 #${item.officialNumber ?? ''}（${item.chapter || `工作項目 ${item.officialSection || ''}`}）：${item.conceptTag || '重點解析'}`;
        const body = [
          item.officialSource,
          item.chapter,
          item.conceptTag ? `核心概念：${item.conceptTag}` : '',
          item.examPoint,
          item.correctAnswerText ? `正確答案重點：(${item.correctAnswer || ''}) ${item.correctAnswerText}` : '',
          item.correctAnalysis,
          item.practicalApplication,
          item.memoryTip,
          Array.isArray(item.relatedConcepts) ? item.relatedConcepts.join(' ') : '',
        ]
          .filter(Boolean)
          .join('\n');

        rawDocs.push({
          id: item.questionId,
          sourceType: 'OFFICIAL_THEORY',
          title,
          body,
          snippet: truncateText(item.examPoint || item.correctAnalysis || '', 220),
          subjectCode: '17300',
        });
      }
    }

    // 3. Load ctk-resource-manifest.json
    const manifest = readJsonSafely<ManifestData>(path.join(dataDir, 'ctk-resource-manifest.json'));
    if (manifest) {
      sources.push('ctk-resource-manifest.json');

      for (const tg of manifest.taskGroups || []) {
        if (!tg?.taskCode) continue;
        const taskNum = typeof tg.taskNumber === 'number' ? tg.taskNumber : undefined;
        rawDocs.push({
          id: `manifest-task-${tg.taskCode}`,
          sourceType: 'RESOURCE_MANIFEST',
          title: `檢定資源清單｜${tg.displayTitle || tg.title || tg.taskCode}`,
          body: [
            tg.displayTitle,
            `題組代碼：${tg.taskCode}`,
            `試作包路徑：${tg.starterZipKey || ''}`,
            `包含檔案數：${tg.starterFileCount ?? ''}`,
          ]
            .filter(Boolean)
            .join('\n'),
          snippet: truncateText(
            `${tg.displayTitle || tg.taskCode}（代碼 ${tg.taskCode}），試作包 ${tg.starterZipKey || ''} 共 ${tg.starterFileCount ?? '-'} 個檔案。`,
            220
          ),
          subjectCode: '17300',
          taskNumber: taskNum,
        });
      }

      for (const ec of manifest.editionChanges || []) {
        if (!ec?.filePath) continue;
        const taskNum = typeof ec.taskNumber === 'number' ? ec.taskNumber : undefined;
        rawDocs.push({
          id: `manifest-edition-t${taskNum ?? 'x'}-${ec.filePath}`,
          sourceType: 'RESOURCE_MANIFEST',
          title: `教材修正紀錄｜題組${taskNum ?? ''} ${ec.filePath}（${ec.changeCategory || '版次說明'}）`,
          body: [ec.specRef, ec.beforeSummary, ec.afterSummary, ec.reason].filter(Boolean).join('\n'),
          snippet: truncateText(`${ec.afterSummary || ''} — ${ec.reason || ''}`, 220),
          subjectCode: '17300',
          taskNumber: taskNum,
        });
      }

      for (const ap of manifest.audioPairings || []) {
        if (!ap?.pairingKey) continue;
        const taskNum = typeof ap.taskNumber === 'number' ? ap.taskNumber : undefined;
        rawDocs.push({
          id: `manifest-audio-${ap.pairingKey}`,
          sourceType: 'RESOURCE_MANIFEST',
          title: `有聲學習音檔對照｜${ap.subjectCode || ''} ${ap.subjectTitle || ap.pdfFile || ap.audioFile}`,
          body: [
            ap.domain,
            ap.subjectCode,
            ap.subjectTitle,
            ap.pdfFile,
            ap.audioFile,
            ap.publishedAudioRel,
            ap.evidence,
          ]
            .filter(Boolean)
            .join('\n'),
          snippet: truncateText(
            `${ap.subjectTitle || ''}：PDF ${ap.pdfFile || '-'} 對應音檔 ${ap.publishedAudioRel || ap.audioFile || '-'}。`,
            220
          ),
          subjectCode: ap.subjectCode || '17300',
          taskNumber: taskNum,
        });
      }

      // Summarize manifest files by taskGroup to keep index compact & high-signal
      const filesByGroup = new Map<string, { taskNumber?: number; items: string[] }>();
      for (const f of manifest.files || []) {
        const groupKey = f.taskGroup || (f.taskNumber ? `題組${f.taskNumber}` : '檢定素材資源');
        const entry = filesByGroup.get(groupKey) || {
          taskNumber: typeof f.taskNumber === 'number' ? f.taskNumber : undefined,
          items: [],
        };
        entry.items.push(
          `${f.originalFileName || f.originalRelPath || ''}（${f.purpose || '素材'}${f.websiteTargetPage ? ` -> ${f.websiteTargetPage}` : ''}）`
        );
        filesByGroup.set(groupKey, entry);
      }

      let groupIdx = 0;
      for (const [groupKey, info] of filesByGroup.entries()) {
        groupIdx += 1;
        rawDocs.push({
          id: `manifest-files-group-${groupIdx}`,
          sourceType: 'RESOURCE_MANIFEST',
          title: `素材檔案總覽｜${groupKey}`,
          body: `${groupKey}\n${info.items.join('\n')}`,
          snippet: truncateText(`${groupKey} 包含：${info.items.slice(0, 6).join('、')}`, 220),
          subjectCode: '17300',
          taskNumber: info.taskNumber,
        });
      }
    }

    // 4. Curated 17300 practical task 1-5 specs & HTML/CSS/iframe pitfall guides
    const curatedDocs = buildCuratedPracticalDocs();
    sources.push('curated-17300-practical-specs-and-pitfalls');
    rawDocs.push(...curatedDocs);

    // Build tokenized index & document frequency table
    const docFreq = new Map<string, number>();
    let totalDocLen = 0;
    const indexedDocs: RagDocument[] = [];

    for (const raw of rawDocs) {
      const titleTokensArr = tokenizeForRag(raw.title);
      const bodyTokensArr = tokenizeForRag(raw.body);
      const titleTokens = countTokenFrequencies(titleTokensArr);
      const bodyTokens = countTokenFrequencies(bodyTokensArr);
      const docLength = Math.max(1, titleTokensArr.length * 2 + bodyTokensArr.length);
      totalDocLen += docLength;

      const uniqueTerms = new Set<string>([...titleTokens.keys(), ...bodyTokens.keys()]);
      for (const term of uniqueTerms) {
        docFreq.set(term, (docFreq.get(term) || 0) + 1);
      }

      indexedDocs.push({
        id: raw.id,
        sourceType: raw.sourceType,
        title: raw.title,
        body: raw.body,
        snippet: raw.snippet,
        subjectCode: raw.subjectCode,
        taskNumber: raw.taskNumber,
        titleTokens,
        bodyTokens,
        docLength,
        searchLower: `${raw.id}\n${raw.title}\n${raw.body}`.toLowerCase(),
      });
    }

    this.docs = indexedDocs;
    this.docFreq = docFreq;
    this.avgDocLength = indexedDocs.length > 0 ? totalDocLen / indexedDocs.length : 1;
    this.loadedSources = sources;
  }

  getCorpusCount(): number {
    this.ensureIndexLoaded();
    return this.docs?.length ?? 0;
  }

  getLoadedSources(): string[] {
    this.ensureIndexLoaded();
    return [...this.loadedSources];
  }

  resetCacheForTest(): void {
    this.docs = null;
    this.docFreq.clear();
    this.avgDocLength = 1;
    this.loadedSources = [];
  }

  search(query: string, limit = 5, filters?: RagSearchFilters): AiRagCitation[] {
    this.ensureIndexLoaded();
    const docs = this.docs || [];
    if (docs.length === 0) return [];

    const trimmedQuery = (query || '').trim();
    if (!trimmedQuery) return [];

    const clampedLimit = Math.max(1, Math.min(20, Math.floor(limit || 5)));
    const queryTokens = tokenizeForRag(trimmedQuery);
    if (queryTokens.length === 0) return [];

    const queryTokenCounts = countTokenFrequencies(queryTokens);
    const totalDocs = docs.length;
    const lowerQuery = trimmedQuery.toLowerCase();

    // Extract exact ASCII phrases or IDs (length >= 3) for precision bonus
    const keyTerms = (lowerQuery.match(/[a-z0-9_#:-]{3,}/g) || []).slice(0, 8);
    const sourceFilterSet = filters?.sourceTypes?.length ? new Set(filters.sourceTypes) : null;

    const scored: AiRagCitation[] = [];

    for (const doc of docs) {
      if (sourceFilterSet && !sourceFilterSet.has(doc.sourceType)) {
        continue;
      }

      let score = 0;
      const lenNorm = 0.25 + 0.75 * (doc.docLength / this.avgDocLength);

      for (const [token, qFreq] of queryTokenCounts.entries()) {
        const tfTitle = doc.titleTokens.get(token) || 0;
        const tfBody = doc.bodyTokens.get(token) || 0;
        if (tfTitle === 0 && tfBody === 0) continue;

        const df = this.docFreq.get(token) || 1;
        const idf = Math.log(1 + (totalDocs - df + 0.5) / (df + 0.5));
        const weightedTf = tfTitle * 2.6 + tfBody;
        const bm25Tf = (weightedTf * 2.2) / (weightedTf + 1.2 * lenNorm);
        const queryWeight = 1 + Math.min(qFreq - 1, 2) * 0.25;
        score += idf * bm25Tf * queryWeight;
      }

      if (score <= 0) continue;

      // Exact phrase / identifier boost
      if (lowerQuery.length >= 2 && lowerQuery.length <= 40 && doc.searchLower.includes(lowerQuery)) {
        score *= 1.45;
      } else {
        let exactMatches = 0;
        for (const kt of keyTerms) {
          if (doc.searchLower.includes(kt)) exactMatches += 1;
        }
        if (exactMatches > 0) {
          score *= 1 + Math.min(exactMatches, 4) * 0.15;
        }
      }

      // Prioritize curated practical specs & pitfall guides slightly for implementation queries
      if (doc.sourceType === 'PRACTICAL_SPEC' || doc.sourceType === 'PITFALL_GUIDE') {
        score *= 1.12;
      }

      // Contextual filter boosts
      if (filters?.taskNumber && doc.taskNumber === filters.taskNumber) {
        score *= 1.35;
      }
      if (filters?.subjectCode && doc.subjectCode === filters.subjectCode) {
        score *= 1.25;
      }

      scored.push({
        id: doc.id,
        sourceType: doc.sourceType,
        title: doc.title,
        snippet: doc.snippet,
        score: Number(score.toFixed(3)),
        ...(doc.subjectCode ? { subjectCode: doc.subjectCode } : {}),
        ...(typeof doc.taskNumber === 'number' ? { taskNumber: doc.taskNumber } : {}),
      });
    }

    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, clampedLimit);
  }
}

export const ragService = new RagService();
