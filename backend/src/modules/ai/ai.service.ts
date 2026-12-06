import { prisma } from '../../config/database.js';
import { NotFoundError } from '../../utils/errors.js';
import { assertResourceOwnership, OwnershipActor } from '../../utils/ownership.js';
import { findQuestionByIdOrKey } from '../../utils/question-id.js';
import { CreateAiSessionInput, SendAiMessageInput } from './ai.schema.js';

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

function inspectSnippetSignals(snippet?: string): string[] {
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
    findings.push('連結 <a> 尚未設定 target 屬性，請確認題組規定須於指定框架（如 name="main"）或視窗開啟。');
  }
  if (/text-align\s*:\s*center/i.test(code) && !/margin\s*:\s*0\s+auto/i.test(code)) {
    findings.push('若欲將固定寬度區塊水平置中，需使用 margin: 0 auto; 而非僅 text-align: center;。');
  }
  if (/float\s*:\s*(left|right)/i.test(code) && !/(overflow\s*:\s*hidden|clear\s*:\s*both)/i.test(code)) {
    findings.push('使用 float 後建議於父層加上 overflow: hidden; 或改用 display: flex; 避免高度塌陷。');
  }
  return findings;
}

export class AiService {
  getServiceStatus() {
    return {
      mode: 'OFFLINE_RULES',
      provider: 'NONE',
      llmConnected: false,
      supportsPersistence: true,
      disclaimerZh:
        '本平台目前採「OFFLINE_RULES 離線規則與資料庫題庫脈絡引導引擎」，已停用任何偽裝雲端大模型推論，所有對話皆遵循四階段蘇格拉底鷹架原則並同步儲存於 PostgreSQL。',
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

    const { sanitizedPrompt, hasCheatingIntent } = sanitizeAiPrompt(input.prompt);
    const effectiveStage = hasCheatingIntent ? Math.min(input.stage, 2) : input.stage;

    // Fetch real DB context (Theory Question / Practical Task / Student Recent Unresolved Wrong Count)
    let dbContextNote = '';
    if (session.contextType === 'THEORY_QUESTION' && session.contextId) {
      const q = await findQuestionByIdOrKey(session.contextId);
      if (q) {
        dbContextNote = `【連結資料庫題目脈絡】：${q.subject?.title || '學科'} 第 ${q.officialNumber ?? '-'} 題（關鍵原理摘要：${q.explanation.slice(0, 120)}...）。`;
      }
    } else if (session.contextType === 'PRACTICAL_STEP' && session.contextId) {
      const taskNum = parseInt(session.contextId.replace(/\D/g, ''), 10);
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

    const unresolvedWrongCount = await prisma.wrongQuestionRecord.count({
      where: { userId: actor.id, isResolved: false },
    });

    const snippetSignals = inspectSnippetSignals(input.codeSnippet);
    const stageLabels: Record<number, string> = {
      1: '第 1 階（觀念聚焦）',
      2: '第 2 階（思考破題）',
      3: '第 3 階（邊界提點）',
      4: '第 4 階（架構解構）',
    };

    const parts: string[] = [
      `[${stageLabels[effectiveStage]}｜OFFLINE_RULES 蘇格拉底引導]`,
    ];

    if (hasCheatingIntent) {
      parts.push(
        '提醒：AI 輔助學習以理解與獨立除錯為核心，系統已自動阻止直接產出完整作業解答，改為拆解思考步驟。'
      );
    }

    if (dbContextNote) {
      parts.push(dbContextNote);
    }

    if (snippetSignals.length > 0) {
      parts.push(`程式碼靜態規則檢視：\n• ${snippetSignals.join('\n• ')}`);
    } else if (/置中|center|width|margin/i.test(sanitizedPrompt)) {
      parts.push(
        '思路引導：區塊元素（如 div、section）要水平置中，須先具備明確寬度（如 width: 1024px;），再設定 margin: 0 auto;；若單用 text-align: center 僅會影響文字與行內元素。'
      );
    } else if (/iframe|target|框架|連結/i.test(sanitizedPrompt)) {
      parts.push(
        '思路引導：檢查 <a href="..." target="目標名稱"> 中的 target 是否與 <iframe name="目標名稱"> 的 name 屬性大小寫完全一致。'
      );
    } else if (/float|flex|跑版|塌陷/i.test(sanitizedPrompt)) {
      parts.push(
        '思路引導：使用 float: left 會讓元素脫離文件流導致父層高度塌陷，可在父層加上 overflow: hidden; 或改採 display: flex; 處理雙欄版面。'
      );
    } else {
      parts.push(
        '思路引導：請先確認題目要求的頁面結構（外層寬度、頁首、選單、內容框與頁尾尺寸）、色彩代碼與檔案相對路徑（images/、park/ 等），逐步縮小問題發生區段。'
      );
    }

    if (unresolvedWrongCount > 0) {
      parts.push(
        `學習脈絡提示：您目前資料庫尚有 ${unresolvedWrongCount} 題未熟練錯題，完成此除錯後建議前往錯題本複習對應觀念。`
      );
    }

    const assistantReply = parts.join('\n\n');

    const [userMessage, assistantMessage] = await prisma.$transaction(async (tx) => {
      const uMsg = await tx.aIChatMessage.create({
        data: {
          sessionId: session.id,
          role: 'USER',
          content: sanitizedPrompt,
          scaffoldingStage: effectiveStage,
        },
      });
      const aMsg = await tx.aIChatMessage.create({
        data: {
          sessionId: session.id,
          role: 'ASSISTANT',
          content: assistantReply,
          scaffoldingStage: effectiveStage,
        },
      });
      await tx.aIChatSession.update({
        where: { id: session.id },
        data: { updatedAt: new Date() },
      });
      return [uMsg, aMsg];
    });

    return {
      mode: 'OFFLINE_RULES' as const,
      hasCheatingIntent,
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
