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
      id: 'generic-guide-uploaded-materials',
      sourceType: 'RESOURCE_MANIFEST',
      title: '教材上傳與 AI 解析指南：支援 PDF、文件與自訂教材',
      subjectCode: 'GENERAL',
      snippet:
        '使用者可自行上傳 PDF 或學習教材，透過 AI 擷取章節重點、自動產生練習題與詳解，並存入個人題庫。',
      body: [
        '智慧題庫平台支援使用者自行上傳教材（PDF、學習講義或整理筆記）。',
        'AI 會協助擷取文字重點、整理章節架構，並依內容自動產生單選題、觀念題與詳解，協助學習者快速建立專屬題庫。',
        '所有上傳教材與解析結果均以帳號權限隔離管理，可隨時檢視、編輯與加入模擬測驗。',
      ].join('\n'),
    },
    {
      id: 'generic-guide-question-bank',
      sourceType: 'OFFICIAL_THEORY',
      title: '個人題庫、班級題庫與公開題庫管理',
      subjectCode: 'GENERAL',
      snippet:
        '平台區分個人題庫、教師分享之班級題庫與公開題庫，支援科目分類、關鍵字篩選、隨機練習與錯題追蹤。',
      body: [
        '個人題庫：由學習者自行建立、匯入或透過 AI 教材解析生成，方便針對弱點重複演練。',
        '教師班級題庫：教師可建立題目與試卷並派發給指定班級，追蹤學生完成狀態與成績分布。',
        '公開題庫：支援各學科、證照、檢定與競賽分類探索，自由組卷練習。',
      ].join('\n'),
    },
    {
      id: 'generic-guide-mock-exam',
      sourceType: 'PITFALL_GUIDE',
      title: '模擬考試、錯題本與學習成績分析流程',
      subjectCode: 'GENERAL',
      snippet:
        '可依科目或題庫來源進行限時隨機模擬測驗；作答完畢自動批改、紀錄錯題並提供蘇格拉底式 AI 解析。',
      body: [
        '模擬考試支援依科目、題數與時間設定自動抽題，亦可選擇教師派發的班級試卷。',
        '每次作答結果都會記錄於學習歷程，答錯題目自動收入錯題本，方便日後複習。',
        '搭配 AI 個人學習助教，可針對錯題進行逐步提示與觀念釐清，而不是直接背答案。',
      ].join('\n'),
    },
    {
      id: 'generic-guide-ai-socratic',
      sourceType: 'PITFALL_GUIDE',
      title: 'AI 個人學習助教使用原則：蘇格拉底式引導思考',
      subjectCode: 'GENERAL',
      snippet:
        'AI 助教會先引導拆解題幹條件、比較選項差異並提示關鍵概念，協助學習者建立獨立解題能力。',
      body: [
        '使用 AI 助教時，建議先提供題目內容、自己的作答想法或卡關的步驟。',
        '助教會優先提供觀念提示、解題方向與易混淆點分析，並結合使用者教材與題庫內容產生回覆。',
        '若系統離線或未啟用本機模型，仍可透過內建通用知識檢索提供基礎學習引導。',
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

    // Curated generic AI question bank & self-learning platform guidance
    const curatedDocs = buildCuratedPracticalDocs();
    sources.push('generic-ai-question-bank-guides');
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
