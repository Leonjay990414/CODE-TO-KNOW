import { prisma } from '../../config/database.js';
import { NotFoundError } from '../../utils/errors.js';
import { assertResourceOwnership, OwnershipActor } from '../../utils/ownership.js';
import { findQuestionByIdOrKey } from '../../utils/question-id.js';
import {
  AiAskInput,
  AiAssistantRole,
  CreateAiSessionInput,
  SendAiMessageInput,
} from './ai.schema.js';
import { ragService, AiRagCitation, RagSearchFilters } from './rag.service.js';
import {
  generateWithOllamaQwen,
  probeOllamaStatus,
} from './providers/ollama-qwen.provider.js';
import { getLangflowStatus } from './providers/langflow.client.js';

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
  disclaimerZh: string;
}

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
}): { systemPrompt: string; userPrompt: string } {
  const profile = ROLE_PROFILES[params.role] || ROLE_PROFILES.GENERAL_ASSISTANT;
  const stageLabel = STAGE_LABELS[params.stage] || STAGE_LABELS[1];

  const systemPrompt = [
    `你是「CODE TO KNOW 碼上學」平台的【${profile.labelZh}】。`,
    `專長範疇：${profile.systemFocus}`,
    `目前鷹架引導階段：${stageLabel}。`,
    '嚴格規則：',
    '1. 全程使用繁體中文（台灣用語）。',
    '2. 嚴格遵守蘇格拉底教學原則，引導學生思考與自行除錯，不可直接代寫整份題組作業或提供完整解答代碼。',
    '3. 僅依據下方提供的本地知識庫 RAG 檢索資料與程式碼靜態檢查結果作答；若檢索資料未提及細節，請誠實說明需依官方試題紙本/素材確認，不得編造規範。',
    '4. 結尾附上 1 個具體的檢核問題，協助學生確認下一步。',
  ].join('\n');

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
    systemPrompt,
    userPrompt: contextSections.join('\n\n'),
  };
}

export class AiService {
  async getServiceStatus(): Promise<AiServiceStatus> {
    const [ollama, langflow] = await Promise.all([
      probeOllamaStatus(),
      Promise.resolve(getLangflowStatus()),
    ]);
    const ragCorpusCount = ragService.getCorpusCount();
    const llmConnected = ollama.ollamaReachable && ollama.qwenModelReady;
    const mode: AiEngineMode = llmConnected ? 'OLLAMA_QWEN_RAG' : 'LOCAL_RAG_SOCRATIC';
    const provider: AiEngineProvider = llmConnected ? 'OLLAMA_QWEN' : 'LOCAL_RAG';

    const disclaimerZh = llmConnected
      ? `本平台目前採「OLLAMA_QWEN_RAG 本地大模型 (${ollama.ollamaModel}) ＋ 知識庫檢索 (${ragCorpusCount} 筆)」雙軌引導引擎，所有對話皆遵循四階段蘇格拉底鷹架原則並誠實標註資料出處。`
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
      disclaimerZh,
    };
  }

  ragSearch(query: string, limit = 5): { corpusCount: number; results: AiRagCitation[] } {
    return {
      corpusCount: ragService.getCorpusCount(),
      results: ragService.search(query, limit),
    };
  }

  private async resolveContextNotes(params: {
    actorId?: string | null;
    contextType?: string;
    contextId?: string | null;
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
    if (params.actorId) {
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
  }) {
    const { sanitizedPrompt, hasCheatingIntent } = sanitizeAiPrompt(params.prompt);
    const effectiveStage = hasCheatingIntent ? Math.min(params.stage, 2) : params.stage;
    const snippetSignals = inspectSnippetSignals(params.codeSnippet);

    const { dbContextNote, unresolvedWrongCount } = await this.resolveContextNotes({
      actorId: params.actorId,
      contextType: params.contextType,
      contextId: params.contextId,
    });

    const ragQuery = [
      sanitizedPrompt,
      params.contextId || '',
      snippetSignals.join(' '),
    ]
      .filter(Boolean)
      .join(' ');
    const ragFilters = inferRagFilters(params.contextId, sanitizedPrompt);
    const citations = ragService.search(ragQuery, 4, ragFilters);

    const ollamaStatus = await probeOllamaStatus();
    if (ollamaStatus.ollamaReachable && ollamaStatus.qwenModelReady) {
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
      });

      const generated = await generateWithOllamaQwen({
        systemPrompt: prompts.systemPrompt,
        userPrompt: prompts.userPrompt,
      });

      if (generated.ok) {
        const cheatingGuardPrefix =
          hasCheatingIntent && !generated.content.includes('蘇格拉底') && !generated.content.includes('獨立')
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
    const reply = await this.generateGroundedSocraticReply({
      actorId: actor?.id ?? null,
      prompt: input.prompt,
      assistantRole: input.assistantRole,
      stage: input.stage,
      codeSnippet: input.codeSnippet,
      contextId: input.contextId ?? null,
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
        unresolvedWrongCount: reply.unresolvedWrongCount,
      },
    };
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
  }
}

export const aiService = new AiService();
