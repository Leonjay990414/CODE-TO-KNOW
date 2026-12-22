import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../config/prisma.js';
import { env } from '../../config/env.js';
import { ok, fail } from '../../middleware/error.js';
import { authenticate, verifyCsrf } from '../../middleware/auth.js';

export const aiRoutes = Router();

async function checkOllamaStatus(): Promise<{ reachable: boolean; models: string[] }> {
  if (!env.OLLAMA_BASE_URL) return { reachable: false, models: [] };
  try {
    const resp = await fetch(`${env.OLLAMA_BASE_URL}/api/tags`, {
      signal: AbortSignal.timeout(2000),
    });
    if (!resp.ok) return { reachable: false, models: [] };
    const data = (await resp.json()) as { models?: Array<{ name: string }> };
    return { reachable: true, models: (data.models || []).map((m) => m.name) };
  } catch {
    return { reachable: false, models: [] };
  }
}

aiRoutes.get('/providers', authenticate, async (req, res) => {
  const ollama = await checkOllamaStatus();
  return ok(req, res, {
    providers: [
      {
        key: 'ollama',
        displayName: 'Ollama 本機模型服務',
        configured: Boolean(env.OLLAMA_BASE_URL),
        reachable: ollama.reachable,
        status: ollama.reachable ? 'READY' : 'UNREACHABLE',
        models: ollama.models.length > 0 ? ollama.models : [env.OLLAMA_MODEL],
      },
      {
        key: 'openai',
        displayName: 'OpenAI API',
        configured: Boolean(env.OPENAI_API_KEY),
        reachable: false,
        status: env.OPENAI_API_KEY ? 'CONFIGURED' : 'NEEDS_USER_ACTION',
        models: env.OPENAI_API_KEY ? ['gpt-4o-mini'] : [],
      },
      {
        key: 'gemini',
        displayName: 'Google Gemini API',
        configured: Boolean(env.GEMINI_API_KEY),
        reachable: false,
        status: env.GEMINI_API_KEY ? 'CONFIGURED' : 'NEEDS_USER_ACTION',
        models: env.GEMINI_API_KEY ? ['gemini-2.5-flash'] : [],
      },
    ],
  });
});

aiRoutes.get('/conversations', authenticate, async (req, res, next) => {
  try {
    const q = (req.query.q as string | undefined)?.trim();
    const archived = req.query.archived === 'true';
    const conversations = await prisma.aiConversation.findMany({
      where: {
        profileId: req.auth!.profileId,
        isArchived: archived,
        ...(q ? { title: { contains: q, mode: 'insensitive' } } : {}),
      },
      orderBy: { updatedAt: 'desc' },
    });
    return ok(req, res, { conversations });
  } catch (err) {
    return next(err);
  }
});

aiRoutes.post('/conversations', authenticate, verifyCsrf, async (req, res, next) => {
  try {
    const schema = z.object({
      title: z.string().min(1).max(120).default('新對話'),
      modelId: z.string().min(1).max(100).default(env.OLLAMA_MODEL),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return fail(req, res, 400, 'VALIDATION_ERROR', '建立對話參數錯誤');

    const conversation = await prisma.aiConversation.create({
      data: {
        profileId: req.auth!.profileId,
        title: parsed.data.title.trim(),
        modelId: parsed.data.modelId.trim(),
      },
    });
    return ok(req, res, { conversation }, 201);
  } catch (err) {
    return next(err);
  }
});

aiRoutes.get('/conversations/:id', authenticate, async (req, res, next) => {
  try {
    const conversation = await prisma.aiConversation.findUnique({
      where: { id: req.params.id },
      include: { messages: { orderBy: { createdAt: 'asc' } } },
    });
    if (!conversation) return fail(req, res, 404, 'NOT_FOUND', '找不到對話');
    if (conversation.profileId !== req.auth!.profileId) {
      return fail(req, res, 403, 'FORBIDDEN', '無權限讀取他人對話');
    }
    return ok(req, res, { conversation });
  } catch (err) {
    return next(err);
  }
});

aiRoutes.patch('/conversations/:id', authenticate, verifyCsrf, async (req, res, next) => {
  try {
    const conversation = await prisma.aiConversation.findUnique({ where: { id: req.params.id } });
    if (!conversation) return fail(req, res, 404, 'NOT_FOUND', '找不到對話');
    if (conversation.profileId !== req.auth!.profileId) return fail(req, res, 403, 'FORBIDDEN', '無權限');

    const updated = await prisma.aiConversation.update({
      where: { id: conversation.id },
      data: {
        ...(typeof req.body?.title === 'string' ? { title: req.body.title.trim().slice(0, 120) } : {}),
        ...(typeof req.body?.isArchived === 'boolean' ? { isArchived: req.body.isArchived } : {}),
        ...(typeof req.body?.modelId === 'string' ? { modelId: req.body.modelId.trim() } : {}),
      },
    });
    return ok(req, res, { conversation: updated });
  } catch (err) {
    return next(err);
  }
});

aiRoutes.delete('/conversations/:id', authenticate, verifyCsrf, async (req, res, next) => {
  try {
    const conversation = await prisma.aiConversation.findUnique({ where: { id: req.params.id } });
    if (!conversation) return fail(req, res, 404, 'NOT_FOUND', '找不到對話');
    if (conversation.profileId !== req.auth!.profileId) return fail(req, res, 403, 'FORBIDDEN', '無權限');
    await prisma.aiConversation.delete({ where: { id: conversation.id } });
    return ok(req, res, { deleted: true });
  } catch (err) {
    return next(err);
  }
});

aiRoutes.post('/conversations/:id/messages', authenticate, verifyCsrf, async (req, res, next) => {
  try {
    const conversation = await prisma.aiConversation.findUnique({
      where: { id: req.params.id },
      include: { messages: { orderBy: { createdAt: 'asc' }, take: 12 } },
    });
    if (!conversation) return fail(req, res, 404, 'NOT_FOUND', '找不到對話');
    if (conversation.profileId !== req.auth!.profileId) {
      return fail(req, res, 403, 'FORBIDDEN', '無權限使用此對話');
    }

    const schema = z.object({
      content: z.string().min(1).max(4000),
      useRag: z.boolean().default(true),
      modelId: z.string().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return fail(req, res, 400, 'VALIDATION_ERROR', '訊息內容不可空白');

    const userMsg = await prisma.aiMessage.create({
      data: {
        conversationId: conversation.id,
        role: 'user',
        content: parsed.data.content.trim(),
      },
    });

    // Strictly user-scoped RAG retrieval
    const citations: Array<{ title: string; pageNumber: number | null; excerpt: string }> = [];
    if (parsed.data.useRag) {
      const chunks = await prisma.ragSource.findMany({
        where: {
          OR: [
            { material: { ownerId: req.auth!.profileId } },
            { bank: { ownerId: req.auth!.profileId } },
          ],
        },
        include: { material: { select: { title: true } }, bank: { select: { title: true } } },
        take: 25,
      });

      const queryTokens = parsed.data.content
        .toLowerCase()
        .split(/\s+/)
        .filter((t) => t.length >= 2);
      const matched = chunks.filter((c) =>
        queryTokens.some((tok) => c.content.toLowerCase().includes(tok))
      );
      for (const m of (matched.length > 0 ? matched : chunks).slice(0, 3)) {
        citations.push({
          title: m.material?.title || m.bank?.title || '個人教材',
          pageNumber: m.pageNumber,
          excerpt: m.content.slice(0, 180),
        });
      }
    }

    const modelToUse = parsed.data.modelId || conversation.modelId || env.OLLAMA_MODEL;
    const systemPrompt = [
      '你是「知趣 ZHIQ」AI 個人化學習助理，請一律使用繁體中文回答，鼓勵獨立思考並清楚說明概念。',
      citations.length > 0
        ? `以下為使用者授權檢索的教材段落（請於回答中標註來源）：\n${citations
            .map((c, i) => `[${i + 1}] ${c.title} (p.${c.pageNumber ?? 1}): ${c.excerpt}`)
            .join('\n')}`
        : '目前未檢索到特定個人教材段落，請依一般學術知識回答，並誠實說明未找到對應教材來源。',
    ].join('\n\n');

    const start = Date.now();
    let assistantText = '';
    let success = true;
    let errorMessage: string | undefined;

    try {
      const ollamaResp = await fetch(`${env.OLLAMA_BASE_URL}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: modelToUse,
          stream: false,
          messages: [
            { role: 'system', content: systemPrompt },
            ...conversation.messages.map((m) => ({ role: m.role, content: m.content })),
            { role: 'user', content: parsed.data.content.trim() },
          ],
        }),
        signal: AbortSignal.timeout(30_000),
      });

      if (!ollamaResp.ok) {
        throw new Error(`AI provider returned HTTP ${ollamaResp.status}`);
      }
      const data = (await ollamaResp.json()) as { message?: { content?: string } };
      assistantText = data.message?.content?.trim() || '';
      if (!assistantText) {
        throw new Error('AI provider returned empty response');
      }
    } catch (err) {
      success = false;
      errorMessage = err instanceof Error ? err.message : 'AI 服務目前無法連線';
    }

    await prisma.aiUsageLog.create({
      data: {
        profileId: req.auth!.profileId,
        providerKey: 'ollama',
        modelId: modelToUse,
        latencyMs: Date.now() - start,
        success,
        errorMessage: errorMessage || null,
      },
    });

    if (!success) {
      return fail(
        req,
        res,
        503,
        'AI_PROVIDER_UNAVAILABLE',
        `AI 模型服務目前無法連線（${errorMessage}），系統絕不使用假回答替代。`
      );
    }

    const assistantMsg = await prisma.aiMessage.create({
      data: {
        conversationId: conversation.id,
        role: 'assistant',
        content: assistantText,
        citationsJson: citations as any,
      },
    });

    await prisma.aiConversation.update({
      where: { id: conversation.id },
      data: { updatedAt: new Date() },
    });

    return ok(req, res, { userMessage: userMsg, assistantMessage: assistantMsg, citations }, 201);
  } catch (err) {
    return next(err);
  }
});
