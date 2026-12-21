import { prisma } from '../../config/database.js';
import { AppError, ForbiddenError, NotFoundError } from '../../utils/errors.js';
import { ragService } from '../ai/rag.service.js';
import {
  ChatMode,
  GatewayChatMessageInput,
  GatewayStreamDelta,
} from './ai-gateway.types.js';
import { UnifiedModelRegistry } from './providers.js';

const ARCHIVED_SUFFIX = '_ARCHIVED';
const MAX_CONTEXT_MESSAGES = 14;

function modeToContextType(mode: ChatMode, archived = false): string {
  return archived ? `${mode}${ARCHIVED_SUFFIX}` : mode;
}

function parseContextType(contextType: string): { mode: ChatMode; archived: boolean } {
  const archived = contextType.endsWith(ARCHIVED_SUFFIX);
  const base = archived ? contextType.slice(0, -ARCHIVED_SUFFIX.length) : contextType;
  const mode: ChatMode = base === 'ZHIQ_KB_QA' ? 'ZHIQ_KB_QA' : 'GENERAL_CHAT';
  return { mode, archived };
}

export class AiGatewayService {
  readonly registry: UnifiedModelRegistry;

  constructor(registry?: UnifiedModelRegistry) {
    this.registry = registry || new UnifiedModelRegistry();
  }

  async getModelsAndStatuses() {
    return this.registry.getSnapshot();
  }

  async listSessions(userId: string, opts?: { search?: string; includeArchived?: boolean }) {
    const rows = await prisma.aIChatSession.findMany({
      where: {
        userId,
        contextType: {
          in: opts?.includeArchived
            ? ['GENERAL_CHAT', 'ZHIQ_KB_QA', 'GENERAL_CHAT_ARCHIVED', 'ZHIQ_KB_QA_ARCHIVED']
            : ['GENERAL_CHAT', 'ZHIQ_KB_QA'],
        },
        ...(opts?.search
          ? { title: { contains: opts.search, mode: 'insensitive' } }
          : {}),
      },
      orderBy: { updatedAt: 'desc' },
      take: 50,
    });

    return rows.map((r) => {
      const parsed = parseContextType(r.contextType);
      return {
        id: r.id,
        title: r.title,
        mode: parsed.mode,
        archived: parsed.archived,
        preferredModelId: r.contextId || null,
        totalTokensUsed: r.totalTokensUsed,
        createdAt: r.createdAt.toISOString(),
        updatedAt: r.updatedAt.toISOString(),
      };
    });
  }

  async createSession(userId: string, input: { title?: string; mode?: ChatMode; modelId?: string }) {
    const mode: ChatMode = input.mode || 'GENERAL_CHAT';
    const row = await prisma.aIChatSession.create({
      data: {
        userId,
        contextType: modeToContextType(mode, false),
        contextId: input.modelId || null,
        title: input.title?.trim() || (mode === 'ZHIQ_KB_QA' ? '知識庫問答對話' : '一般 AI 對話'),
      },
    });
    return {
      id: row.id,
      title: row.title,
      mode,
      archived: false,
      preferredModelId: row.contextId,
      totalTokensUsed: row.totalTokensUsed,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  }

  private async getOwnedSessionOrThrow(userId: string, sessionId: string) {
    const session = await prisma.aIChatSession.findUnique({ where: { id: sessionId } });
    if (!session) throw new NotFoundError('找不到指定的 AI 對話。');
    if (session.userId !== userId) throw new ForbiddenError('無權存取其他使用者的 AI 對話。');
    return session;
  }

  async getSessionDetail(userId: string, sessionId: string) {
    const session = await this.getOwnedSessionOrThrow(userId, sessionId);
    const messages = await prisma.aIChatMessage.findMany({
      where: { sessionId },
      orderBy: { createdAt: 'asc' },
    });
    const parsed = parseContextType(session.contextType);
    return {
      session: {
        id: session.id,
        title: session.title,
        mode: parsed.mode,
        archived: parsed.archived,
        preferredModelId: session.contextId,
        totalTokensUsed: session.totalTokensUsed,
        createdAt: session.createdAt.toISOString(),
        updatedAt: session.updatedAt.toISOString(),
      },
      messages: messages.map((m) => ({
        id: m.id,
        role: m.role,
        content: m.content,
        tokensUsed: m.tokensUsed,
        createdAt: m.createdAt.toISOString(),
      })),
    };
  }

  async updateSession(
    userId: string,
    sessionId: string,
    patch: { title?: string; archived?: boolean; mode?: ChatMode; modelId?: string }
  ) {
    const session = await this.getOwnedSessionOrThrow(userId, sessionId);
    const current = parseContextType(session.contextType);
    const nextMode = patch.mode ?? current.mode;
    const nextArchived = patch.archived ?? current.archived;

    const updated = await prisma.aIChatSession.update({
      where: { id: sessionId },
      data: {
        ...(patch.title !== undefined ? { title: patch.title.trim() || session.title } : {}),
        ...(patch.modelId !== undefined ? { contextId: patch.modelId } : {}),
        contextType: modeToContextType(nextMode, nextArchived),
      },
    });
    return {
      id: updated.id,
      title: updated.title,
      mode: nextMode,
      archived: nextArchived,
      preferredModelId: updated.contextId,
    };
  }

  async deleteSession(userId: string, sessionId: string) {
    await this.getOwnedSessionOrThrow(userId, sessionId);
    await prisma.aIChatSession.delete({ where: { id: sessionId } });
  }

  async sendMessage(params: {
    userId: string;
    sessionId: string;
    content?: string;
    modelId?: string;
    mode?: ChatMode;
    regenerate?: boolean;
    attachmentName?: string;
    attachmentText?: string;
    signal?: AbortSignal;
    onChunk: (delta: GatewayStreamDelta) => void;
  }) {
    const session = await this.getOwnedSessionOrThrow(params.userId, params.sessionId);
    const parsedCtx = parseContextType(session.contextType);
    const activeMode = params.mode || parsedCtx.mode;

    const resolved = await this.registry.resolveProviderAndModel(
      params.modelId || session.contextId || undefined
    );
    if (!resolved) {
      throw new AppError(
        503,
        'NO_AVAILABLE_AI_MODEL',
        '目前沒有可用的 AI 模型（本地 Ollama 未連線且尚未設定 Gemini/OpenAI API Key）。'
      );
    }

    // Load prior history
    let history = await prisma.aIChatMessage.findMany({
      where: { sessionId: params.sessionId },
      orderBy: { createdAt: 'asc' },
    });

    if (params.regenerate) {
      const last = history[history.length - 1];
      if (last && last.role === 'ASSISTANT') {
        await prisma.aIChatMessage.delete({ where: { id: last.id } });
        history = history.slice(0, -1);
      }
    } else {
      const userPromptRaw = (params.content || '').trim();
      const userContent = params.attachmentText
        ? `${userPromptRaw}\n\n[附件：${params.attachmentName || '教材檔案'}]\n${params.attachmentText.slice(0, 6000)}`
        : userPromptRaw;

      const createdUserMsg = await prisma.aIChatMessage.create({
        data: {
          sessionId: params.sessionId,
          role: 'USER',
          content: userContent,
        },
      });
      history.push(createdUserMsg);

      if (history.length === 1 && userPromptRaw.length > 0 && session.title.includes('對話')) {
        await prisma.aIChatSession.update({
          where: { id: params.sessionId },
          data: { title: userPromptRaw.slice(0, 32) },
        });
      }
    }

    // Build context window + optional long-conversation summary + KB grounding
    const sources: Array<{ title: string; snippet: string }> = [];
    let systemPrompt =
      '你是「知趣 ZHIQ」平台的 AI 智慧助手。請使用清晰、友善且專業的繁體中文回答，支援一般知識、學習解惑、程式與概念比較、摘要與翻譯。';

    if (activeMode === 'ZHIQ_KB_QA') {
      const lastUser = [...history].reverse().find((m) => m.role === 'USER')?.content || '';
      const ragHits = ragService.search(lastUser, 3);
      for (const hit of ragHits) {
        sources.push({
          title: hit.title || '知趣知識庫',
          snippet: (hit.snippet || '').slice(0, 200),
        });
      }
      if (params.attachmentText && params.attachmentName) {
        sources.unshift({
          title: params.attachmentName,
          snippet: params.attachmentText.slice(0, 200),
        });
      }
      const sourceContext =
        sources.length > 0
          ? sources.map((s, i) => `[來源 ${i + 1}: ${s.title}]\n${s.snippet}`).join('\n\n')
          : '目前未檢索到特定教材片段，請誠實說明並就一般原則協助。';

      systemPrompt = `你是「知趣 ZHIQ」知識庫問答助教。請優先依據以下教材與來源內容以繁體中文回答，並明確標示參考來源名稱：\n\n${sourceContext}`;
    }

    const trimmedHistory = history.slice(-MAX_CONTEXT_MESSAGES);
    const olderCount = history.length - trimmedHistory.length;
    const messages: GatewayChatMessageInput[] = [
      {
        role: 'system',
        content:
          olderCount > 0
            ? `${systemPrompt}\n（註：此對話較長，已省略較早的 ${olderCount} 則訊息以保持上下文視窗精簡。）`
            : systemPrompt,
      },
      ...trimmedHistory.map((m) => ({
        role: (m.role === 'ASSISTANT' ? 'assistant' : 'user') as 'user' | 'assistant',
        content: m.content,
      })),
    ];

    const completion = await resolved.provider.streamChat({
      modelName: resolved.model.modelName,
      messages,
      signal: params.signal,
      onChunk: params.onChunk,
    });

    const savedAssistant = await prisma.aIChatMessage.create({
      data: {
        sessionId: params.sessionId,
        role: 'ASSISTANT',
        content: completion.fullText || '（模型未回傳文字內容）',
        tokensUsed: completion.tokensUsed,
      },
    });

    await prisma.aIChatSession.update({
      where: { id: params.sessionId },
      data: {
        contextId: resolved.model.id,
        totalTokensUsed: { increment: completion.tokensUsed },
      },
    });

    return {
      message: {
        id: savedAssistant.id,
        role: savedAssistant.role,
        content: savedAssistant.content,
        tokensUsed: savedAssistant.tokensUsed,
        createdAt: savedAssistant.createdAt.toISOString(),
      },
      modelId: resolved.model.id,
      provider: resolved.model.provider,
      mode: activeMode,
      sources,
    };
  }
}

export const aiGatewayService = new AiGatewayService();
