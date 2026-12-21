import crypto from 'node:crypto';
import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { app } from '../src/app.js';
import { prisma } from '../src/config/database.js';
import { SESSION_COOKIE_NAME } from '../src/middleware/authenticate.js';
import { CSRF_COOKIE_NAME, CSRF_HEADER_NAME } from '../src/middleware/csrf.js';
import { OllamaGatewayProvider, UnifiedModelRegistry } from '../src/modules/ai-gateway/providers.js';
import { hashToken } from '../src/utils/tokens.js';

const mockedSessions = new Map<string, any>();

function mockAuthUser(opts: { userId: string; email: string; roles: string[] }) {
  const rawToken = `tok-${opts.userId}-${crypto.randomUUID()}`;
  const tokenHash = hashToken(rawToken);
  mockedSessions.set(tokenHash, {
    id: `sess-${opts.userId}`,
    userId: opts.userId,
    tokenHash,
    expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    revokedAt: null,
    user: {
      id: opts.userId,
      email: opts.email,
      displayName: opts.email,
      status: 'ACTIVE',
      deletedAt: null,
      emailVerified: true,
      mustChangePassword: false,
      roles: opts.roles.map((r) => ({ role: { name: r } })),
    },
  });

  vi.spyOn(prisma.session, 'findUnique').mockImplementation(async (args: any) => {
    return mockedSessions.get(args?.where?.tokenHash) ?? null;
  });
  return rawToken;
}

describe('ZHIQ Multi-Model AI Gateway (Real Local Ollama + Honest Provider Status + IDOR Isolation)', () => {
  const csrf = 'gateway-csrf';

  afterEach(() => {
    mockedSessions.clear();
    vi.restoreAllMocks();
  });

  it('connects to real local Ollama qwen3:1.7b, streams Traditional Chinese multi-turn chat, and honestly reports unconfigured Gemini/OpenAI', async () => {
    const registry = new UnifiedModelRegistry();
    const snapshot = await registry.getSnapshot();

    const gemini = snapshot.providers.find((p) => p.provider === 'GEMINI');
    const openai = snapshot.providers.find((p) => p.provider === 'OPENAI');
    expect(gemini?.status).toBe('NEEDS_USER_ACTION');
    expect(openai?.status).toBe('NEEDS_USER_ACTION');

    const ollama = new OllamaGatewayProvider();
    const models = await ollama.listModels();
    if (models.length === 0) {
      throw new Error('Local Ollama is not reachable or has no models.');
    }

    const modelName = models[0].modelName;
    const chunks: string[] = [];

    // Turn 1: General question in Traditional Chinese
    const turn1 = await ollama.streamChat({
      modelName,
      messages: [
        { role: 'system', content: '請用簡短繁體中文回答，不超過兩句。' },
        { role: 'user', content: '什麼是雜湊表（Hash Table）？' },
      ],
      onChunk: (d) => {
        if (d.deltaText) chunks.push(d.deltaText);
      },
    });
    expect(turn1.fullText.length).toBeGreaterThan(5);
    expect(chunks.length).toBeGreaterThan(0);

    // Turn 2: Multi-turn follow-up
    const turn2 = await ollama.streamChat({
      modelName,
      messages: [
        { role: 'system', content: '請用簡短繁體中文回答，不超過兩句。' },
        { role: 'user', content: '什麼是雜湊表（Hash Table）？' },
        { role: 'assistant', content: turn1.fullText },
        { role: 'user', content: '它的平均查詢時間複雜度是多少？請只回答關鍵重點。' },
      ],
      onChunk: () => {},
    });
    expect(turn2.fullText.length).toBeGreaterThan(2);

    // Turn 3: Summary / concept check + AbortSignal stop test
    const abortCtrl = new AbortController();
    abortCtrl.abort();
    await expect(
      ollama.streamChat({
        modelName,
        messages: [{ role: 'user', content: '請寫一篇長文章。' }],
        signal: abortCtrl.signal,
        onChunk: () => {},
      })
    ).rejects.toThrow();
  }, 60_000);

  it('enforces authenticated access and strict per-user IDOR isolation on sessions', async () => {
    const unauth = await request(app).get('/api/ai-gateway/models');
    expect(unauth.status).toBe(401);

    const tokenA = mockAuthUser({ userId: 'u-gw-a', email: 'a@test.local', roles: ['STUDENT'] });
    const tokenB = mockAuthUser({ userId: 'u-gw-b', email: 'b@test.local', roles: ['STUDENT'] });

    const sessionRow = {
      id: 'sess-owned-by-a',
      userId: 'u-gw-a',
      contextType: 'GENERAL_CHAT',
      contextId: 'ollama:qwen3:1.7b',
      title: 'A 的私人對話',
      totalTokensUsed: 10,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    vi.spyOn(prisma.aIChatSession, 'findUnique').mockResolvedValue(sessionRow as any);

    const bRead = await request(app)
      .get('/api/ai-gateway/sessions/sess-owned-by-a')
      .set('Cookie', [`${SESSION_COOKIE_NAME}=${tokenB}`]);
    expect(bRead.status).toBe(403);

    const bDelete = await request(app)
      .delete('/api/ai-gateway/sessions/sess-owned-by-a')
      .set('Cookie', [`${SESSION_COOKIE_NAME}=${tokenB}`, `${CSRF_COOKIE_NAME}=${csrf}`])
      .set(CSRF_HEADER_NAME, csrf);
    expect(bDelete.status).toBe(403);

    vi.spyOn(prisma.aIChatMessage, 'findMany').mockResolvedValue([]);
    const aRead = await request(app)
      .get('/api/ai-gateway/sessions/sess-owned-by-a')
      .set('Cookie', [`${SESSION_COOKIE_NAME}=${tokenA}`]);
    expect(aRead.status).toBe(200);
    expect(aRead.body.data.session.title).toBe('A 的私人對話');
  });
});
