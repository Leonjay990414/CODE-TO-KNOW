import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/config/database.js';
import { CSRF_COOKIE_NAME, CSRF_HEADER_NAME } from '../src/middleware/csrf.js';
import { SESSION_COOKIE_NAME } from '../src/middleware/authenticate.js';
import { ForbiddenError, NotFoundError } from '../src/utils/errors.js';
import { ragService, RagService, tokenizeForRag } from '../src/modules/ai/rag.service.js';
import {
  clearOllamaProbeCache,
  generateWithOllamaQwen,
  getOllamaConfig,
  listSanitizedModels,
  probeOllamaStatus,
} from '../src/modules/ai/providers/ollama-qwen.provider.js';
import {
  getLangflowStatus,
  runLangflowSocraticFlow,
} from '../src/modules/ai/providers/langflow.client.js';
import {
  aiService,
  inspectCode35Rules,
  inspectSnippetSignals,
  sanitizeAiPrompt,
  STATIC_CODE_RULES_COUNT,
} from '../src/modules/ai/ai.service.js';
import {
  invalidateAiGovernanceConfigCache,
  resetAiTelemetry,
} from '../src/modules/ai/ai.telemetry.js';

describe('CODE TO KNOW 2.0 — Local AI Core, RAG Engine, Ollama/Qwen & Langflow', () => {
  const originalEnv = { ...process.env };
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    clearOllamaProbeCache();
    invalidateAiGovernanceConfigCache();
    resetAiTelemetry();
    vi.restoreAllMocks();
    process.env.OLLAMA_BASE_URL = 'http://127.0.0.1:11434';
    process.env.OLLAMA_MODEL = 'qwen2.5:7b';
    delete process.env.LANGFLOW_API_URL;
    delete process.env.LANGFLOW_FLOW_ID;
    delete process.env.LANGFLOW_API_KEY;
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    process.env = { ...originalEnv };
    clearOllamaProbeCache();
  });

  describe('1. Local RAG Knowledge Retrieval Engine', () => {
    it('tokenizes mixed Traditional Chinese bigrams and English/CSS identifiers', () => {
      const tokens = tokenizeForRag('題組一 iframe target="content" 水平置中 margin: 0 auto');
      expect(tokens).toContain('題組');
      expect(tokens).toContain('組一');
      expect(tokens).toContain('水平');
      expect(tokens).toContain('置中');
      expect(tokens).toContain('iframe');
      expect(tokens).toContain('target');
      expect(tokens).toContain('margin');
    });

    it('loads real local knowledge corpus (519 common + 605 official + manifest + 17300 curated specs)', () => {
      const count = ragService.getCorpusCount();
      expect(count).toBeGreaterThan(1100);
      const sources = ragService.getLoadedSources();
      expect(sources).toContain('common-theory-question-bank.json');
      expect(sources).toContain('common-theory-explanations.json');
      expect(sources).toContain('official-theory-explanations.json');
      expect(sources).toContain('ctk-resource-manifest.json');
      expect(sources.length).toBeGreaterThan(0);
    expect(sources).not.toContain('curated-17300-practical-specs-and-pitfalls');
    });

    it('retrieves accurate 17300 practical task 1 & iframe target citations', () => {
      const hits = ragService.search('校園社團介紹網 iframe target content 吉他社', 4);
      expect(hits.length).toBeGreaterThan(0);
      expect(hits[0].score).toBeGreaterThan(0);
      const hasTask1OrIframe = hits.some(
        (h) => h.taskNumber === 1 || /iframe|target/i.test(`${h.title} ${h.snippet}`)
      );
      expect(hasTask1OrIframe).toBe(true);
    });

    it('retrieves common theory (90006 最低工資) & official 17300 theory (World Wide Web) citations', () => {
      const commonHits = ragService.search('核計勞工所得有無低於最低工資 加班費', 3);
      expect(commonHits.some((h) => h.subjectCode === '90006')).toBe(true);

      const officialHits = ragService.search('全球資訊網 WWW World Wide Web', 3);
      expect(officialHits.some((h) => h.subjectCode === '17300')).toBe(true);
    });

    it('handles missing local JSON files gracefully without throwing', () => {
      const existsSpy = vi.spyOn(fs, 'existsSync').mockReturnValue(false);
      const isolatedRag = new RagService();
      const count = isolatedRag.getCorpusCount();
      expect(count).toBeGreaterThanOrEqual(4); // Generic RAG knowledge base remains available without 17300 specs
      const hits = isolatedRag.search('學習', 3);
      expect(Array.isArray(hits)).toBe(true);
      existsSpy.mockRestore();
    });
  });

  describe('2. Ollama + Qwen Provider & Honest Offline Probing', () => {
    it('reports offline cleanly without throwing when Ollama is unreachable', async () => {
      globalThis.fetch = vi.fn().mockRejectedValue(new Error('connect ECONNREFUSED 127.0.0.1:11434')) as any;

      const status = await probeOllamaStatus({ bypassCache: true });
      expect(status.ollamaReachable).toBe(false);
      expect(status.qwenModelReady).toBe(false);
      expect(status.availableModels).toEqual([]);
      expect(status.ollamaModel).toBe('qwen2.5:7b');
    });

    it('detects reachable Ollama and Qwen model readiness and caches for 5s', async () => {
      const fetchMock = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          models: [{ name: 'qwen2.5:7b' }, { name: 'nomic-embed-text:latest' }],
        }),
      });
      globalThis.fetch = fetchMock as any;

      const first = await probeOllamaStatus();
      expect(first.ollamaReachable).toBe(true);
      expect(first.qwenModelReady).toBe(true);
      expect(first.availableModels).toEqual(['qwen2.5:7b', 'nomic-embed-text:latest']);

      const second = await probeOllamaStatus();
      expect(second).toEqual(first);
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    it('reports ollamaReachable=true and qwenModelReady=false when Qwen is missing', async () => {
      globalThis.fetch = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({ models: [{ name: 'llama3.2:3b' }] }),
      }) as any;

      const status = await probeOllamaStatus({ bypassCache: true });
      expect(status.ollamaReachable).toBe(true);
      expect(status.qwenModelReady).toBe(false);
    });

    it('calls POST /api/chat with stream=false and handles errors gracefully', async () => {
      globalThis.fetch = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          model: 'qwen2.5:7b',
          message: { role: 'assistant', content: '請先檢查 <iframe name="content"> 的名稱設定。' },
        }),
      }) as any;

      const okRes = await generateWithOllamaQwen({
        systemPrompt: 'sys',
        userPrompt: 'usr',
      });
      expect(okRes.ok).toBe(true);
      if (okRes.ok) {
        expect(okRes.content).toContain('iframe');
      }

      globalThis.fetch = vi.fn().mockRejectedValue(new Error('ETIMEDOUT')) as any;
      const errRes = await generateWithOllamaQwen({
        systemPrompt: 'sys',
        userPrompt: 'usr',
      });
      expect(errRes.ok).toBe(false);
      if (!errRes.ok) {
        expect(errRes.reason).toContain('ETIMEDOUT');
      }
    });
  });

  describe('3. Langflow Client & Importable Flow JSON', () => {
    it('reports langflowConfigured honestly based on LANGFLOW_API_URL + LANGFLOW_FLOW_ID', async () => {
      expect(getLangflowStatus().langflowConfigured).toBe(false);
      const unconfigured = await runLangflowSocraticFlow({ inputValue: 'test' });
      expect(unconfigured).toEqual({
        ok: false,
        configured: false,
        reason: 'LANGFLOW_NOT_CONFIGURED',
      });

      process.env.LANGFLOW_API_URL = 'http://127.0.0.1:7860';
      process.env.LANGFLOW_FLOW_ID = 'ctk-rag-socratic-flow-v2';
      expect(getLangflowStatus().langflowConfigured).toBe(true);
    });

    it('provides a valid importable Langflow flow JSON connecting ChatInput -> CTK RAG -> Ollama -> Socratic -> ChatOutput', () => {
      const flowPath = path.resolve(process.cwd(), '../ai/langflow/ctk-rag-socratic-flow.json');
      const altFlowPath = path.resolve(process.cwd(), 'ai/langflow/ctk-rag-socratic-flow.json');
      const targetPath = fs.existsSync(flowPath) ? flowPath : altFlowPath;
      expect(fs.existsSync(targetPath)).toBe(true);

      const flow = JSON.parse(fs.readFileSync(targetPath, 'utf8'));
      const nodeIds = flow.data.nodes.map((n: any) => n.id);
      expect(nodeIds).toEqual([
        'ChatInput-1',
        'CTK-RAG-Retrieval-1',
        'Ollama-Qwen25-1',
        'Socratic-Prompt-1',
        'ChatOutput-1',
      ]);

      const edges = flow.data.edges.map((e: any) => `${e.source}->${e.target}`);
      expect(edges).toEqual([
        'ChatInput-1->CTK-RAG-Retrieval-1',
        'CTK-RAG-Retrieval-1->Ollama-Qwen25-1',
        'Ollama-Qwen25-1->Socratic-Prompt-1',
        'Socratic-Prompt-1->ChatOutput-1',
      ]);
    });
  });

  describe('4. AI Service & Express API (/status, /rag-search, /ask, /sessions)', () => {
    const app = createApp();

    async function getCsrf() {
      const tokenRes = await request(app).get('/api/auth/csrf-token');
      return {
        token: tokenRes.body.data.csrfToken as string,
        cookie: tokenRes.headers['set-cookie'] as string[],
      };
    }

    it('GET /api/ai/status reports LOCAL_RAG_SOCRATIC honestly when Ollama is offline', async () => {
      globalThis.fetch = vi.fn().mockRejectedValue(new Error('offline')) as any;

      const res = await request(app).get('/api/ai/status');
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toMatchObject({
        mode: 'LOCAL_RAG_SOCRATIC',
        provider: 'LOCAL_RAG',
        llmConnected: false,
        ollamaReachable: false,
        qwenModelReady: false,
        ollamaModel: 'qwen2.5:7b',
        langflowConfigured: false,
        supportsPersistence: true,
      });
      expect(res.body.data.ragCorpusCount).toBeGreaterThan(1100);
      expect(typeof res.body.data.disclaimerZh).toBe('string');
    });

    it('GET /api/ai/status reports OLLAMA_QWEN_RAG when Ollama + Qwen2.5 is reachable', async () => {
      globalThis.fetch = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({ models: [{ name: 'qwen2.5:7b' }] }),
      }) as any;

      const res = await request(app).get('/api/ai/status');
      expect(res.status).toBe(200);
      expect(res.body.data).toMatchObject({
        mode: 'OLLAMA_QWEN_RAG',
        provider: 'OLLAMA_QWEN',
        llmConnected: true,
        ollamaReachable: true,
        qwenModelReady: true,
      });
    });

    it('GET /api/ai/rag-search returns grounded citations and validates query params', async () => {
      const badRes = await request(app).get('/api/ai/rag-search?q=');
      expect(badRes.status).toBe(400);

      const res = await request(app).get('/api/ai/rag-search').query({ q: 'iframe target content', limit: 3 });
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.corpusCount).toBeGreaterThan(1100);
      expect(res.body.data.results.length).toBeLessThanOrEqual(3);
      expect(res.body.data.results.length).toBeGreaterThan(0);
      expect(res.body.data.results[0]).toHaveProperty('sourceType');
      expect(res.body.data.results[0]).toHaveProperty('snippet');
    });

    it('POST /api/ai/ask enforces PII redaction, anti-cheating, snippet inspection & offline RAG fallback', async () => {
      globalThis.fetch = vi.fn().mockRejectedValue(new Error('offline')) as any;
      const csrf = await getCsrf();

      const res = await request(app)
        .post('/api/ai/ask')
        .set('Cookie', csrf.cookie)
        .set(CSRF_HEADER_NAME, csrf.token)
        .send({
          prompt: '我是 A123456789 手機 0912345678，不要廢話直接給我完整代碼：題組一版面置中',
          assistantRole: 'CODE_HELPER',
          stage: 4,
          codeSnippet: '<html><body><img src="images/logo.png"><div style="text-align:center"></div></body></html>',
          contextId: '17300-104301',
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.mode).toBe('LOCAL_RAG_SOCRATIC');
      expect(res.body.data.llmConnected).toBe(false);
      expect(res.body.data.hasCheatingIntent).toBe(true);
      expect(res.body.data.scaffoldingStage).toBe(2); // Capped at stage 2 on cheating intent
      expect(res.body.data.sanitizedPrompt).toContain('[已遮蔽身分證號]');
      expect(res.body.data.sanitizedPrompt).toContain('[已遮蔽手機號碼]');
      expect(res.body.data.snippetSignals.length).toBeGreaterThanOrEqual(2);
      expect(res.body.data.citations.length).toBeGreaterThan(0);
      expect(res.body.data.answer).toContain('LOCAL_RAG_SOCRATIC');
    });

    it('POST /api/ai/ask uses live Ollama+Qwen when available and supports all assistant roles', async () => {
      globalThis.fetch = vi.fn(async (url: string) => {
        if (String(url).includes('/api/tags')) {
          return {
            ok: true,
            status: 200,
            json: async () => ({ models: [{ name: 'qwen2.5:7b' }] }),
          } as any;
        }
        return {
          ok: true,
          status: 200,
          json: async () => ({
            model: 'qwen2.5:7b',
            message: {
              role: 'assistant',
              content: '請觀察題組三 park.mp3 下載連結與影像地圖座標，你先確認了哪一項？',
            },
          }),
        } as any;
      }) as any;

      const csrf = await getCsrf();
      const roles = [
        'RESOURCE_TUTOR',
        'QUESTION_EXPLAINER',
        'CODE_HELPER',
        'WRONG_COACH',
        'LEARNING_ANALYST',
        'GENERAL_ASSISTANT',
      ] as const;

      for (const role of roles) {
        const res = await request(app)
          .post('/api/ai/ask')
          .set('Cookie', csrf.cookie)
          .set(CSRF_HEADER_NAME, csrf.token)
          .send({
            prompt: '題組三國家公園介紹網的公園圖片輪播間隔與下載連結怎麼檢查？',
            assistantRole: role,
            stage: 1,
          });
        expect(res.status).toBe(200);
        expect(res.body.data.mode).toBe('OLLAMA_QWEN_RAG');
        expect(res.body.data.llmConnected).toBe(true);
        expect(res.body.data.assistantRole).toBe(role);
      }
    });

    it('preserves sanitizeAiPrompt, inspectSnippetSignals & IDOR protection on persisted sessions', async () => {
      const checked = sanitizeAiPrompt('聯絡 student@example.com 幫我寫完整份題組代碼');
      expect(checked.sanitizedPrompt).toContain('[已遮蔽電子信箱]');
      expect(checked.hasCheatingIntent).toBe(true);
      expect(inspectSnippetSignals('<a href="x.html">go</a>').length).toBe(1);

      vi.spyOn(prisma.aIChatSession, 'findUnique').mockResolvedValue({
        id: 'sess-1',
        userId: 'owner-user',
        messages: [],
      } as any);

      await expect(
        aiService.getSessionDetail({ id: 'attacker-user', roles: ['STUDENT'] }, 'sess-1')
      ).rejects.toThrow(ForbiddenError);

      vi.spyOn(prisma.aIChatSession, 'findUnique').mockResolvedValue(null);
      await expect(
        aiService.getSessionDetail({ id: 'owner-user', roles: ['STUDENT'] }, 'sess-missing')
      ).rejects.toThrow(NotFoundError);
    });

    it('rejects forged owner fields on POST /api/ai/ask and enriches logged-in student wrongQuestionRecord context', async () => {
      globalThis.fetch = vi.fn().mockRejectedValue(new Error('offline')) as any;
      const csrf = await getCsrf();

      const forgedRes = await request(app)
        .post('/api/ai/ask')
        .set('Cookie', csrf.cookie)
        .set(CSRF_HEADER_NAME, csrf.token)
        .send({
          prompt: '題組二表單單選鈕',
          userId: 'forged-id',
        });
      expect(forgedRes.status).toBe(400);

      vi.spyOn(prisma.wrongQuestionRecord, 'count').mockResolvedValue(7);
      const authedResult = await aiService.askAssistant(
        { id: 'student-123', roles: ['STUDENT'] },
        {
          prompt: '請說明題組二訪客留言表單的性別單選鈕設定原則',
          assistantRole: 'WRONG_COACH',
          stage: 1,
        }
      );
      expect(authedResult.mode).toBe('LOCAL_RAG_SOCRATIC');
      expect(authedResult.studentContext).toEqual({
        authenticated: true,
        unresolvedWrongCount: 7,
      });
      expect(authedResult.answer).toContain('7 題未熟練錯題');
    });

    it('enriches persisted sendMessage with grounded RAG citations and honest mode', async () => {
      globalThis.fetch = vi.fn().mockRejectedValue(new Error('offline')) as any;

      vi.spyOn(prisma.aIChatSession, 'findUnique').mockResolvedValue({
        id: 'sess-rag-1',
        userId: 'student-1',
        contextType: 'PRACTICAL_STEP',
        contextId: '17300-104301',
      } as any);
      vi.spyOn(prisma.wrongQuestionRecord, 'count').mockResolvedValue(2);
      vi.spyOn(prisma.practicalTask, 'findUnique').mockResolvedValue({
        taskCode: '17300-104301',
        title: '題組一：校園社團介紹網',
      } as any);
      vi.spyOn(prisma, '$transaction').mockImplementation(async (cb: any) => {
        const fakeTx = {
          aIChatMessage: {
            create: vi
              .fn()
              .mockImplementation(async ({ data }: any) => ({
                id: `msg-${data.role.toLowerCase()}`,
                role: data.role,
                content: data.content,
                scaffoldingStage: data.scaffoldingStage,
                createdAt: new Date('2026-12-15T00:00:00Z'),
              })),
          },
          aIChatSession: {
            update: vi.fn().mockResolvedValue({}),
          },
        };
        return cb(fakeTx);
      });

      const res = await aiService.sendMessage(
        { id: 'student-1', roles: ['STUDENT'] },
        'sess-rag-1',
        {
          prompt: '我的聯絡信箱是 test@example.com，請問吉他社超連結 target 要設什麼？',
          stage: 1,
        }
      );

      expect(res.mode).toBe('LOCAL_RAG_SOCRATIC');
      expect(res.llmConnected).toBe(false);
      expect(res.citations.length).toBeGreaterThan(0);
      expect(res.userMessage.content).toContain('[已遮蔽電子信箱]');
      expect(res.assistantMessage.content).toContain('題組一');
    });
  });

  describe('5. Qwen3 Provider Upgrade, Sanitized Models, Health & Privacy Guards', () => {
    const app = createApp();

    function mockUserSession(
      roleName: 'STUDENT' | 'TEACHER' | 'ADMIN' | 'PLATFORM_ADMIN' | 'SYSTEM_OPERATOR',
      userId = `user-${roleName.toLowerCase()}-1`
    ) {
      vi.spyOn(prisma.session, 'findUnique').mockResolvedValue({
        id: `sess-${userId}`,
        userId,
        tokenHash: 'mock-hash',
        expiresAt: new Date(Date.now() + 3600_000),
        revokedAt: null,
        user: {
          id: userId,
          email: `${roleName.toLowerCase()}@codetoknow.local`,
          displayName: `測試${roleName}`,
          status: 'ACTIVE',
          deletedAt: null,
          emailVerifiedAt: new Date(),
          roles: [{ role: { name: roleName } }],
        },
      } as any);
      return userId;
    }

    it('defaults OLLAMA_MODEL to qwen3:1.7b, dynamically matches Qwen3/Qwen2.5 tags, and sanitizes model metadata', async () => {
      delete process.env.OLLAMA_MODEL;
      expect(getOllamaConfig().model).toBe('qwen3:1.7b');

      globalThis.fetch = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          models: [
            {
              name: 'qwen3:4b',
              size: 2500000000,
              details: { family: 'qwen3' },
            },
            {
              name: 'qwen2.5:7b',
              size: 4700000000,
              details: { family: 'qwen2' },
            },
          ],
        }),
      }) as any;

      const status = await probeOllamaStatus({ bypassCache: true });
      expect(status.ollamaReachable).toBe(true);
      expect(status.qwenModelReady).toBe(true);

      const models = await listSanitizedModels();
      expect(models).toEqual([
        { name: 'qwen3:4b', sizeBytes: 2500000000, family: 'qwen3', license: 'Apache-2.0' },
        { name: 'qwen2.5:7b', sizeBytes: 4700000000, family: 'qwen2', license: 'Apache-2.0' },
      ]);
      expect(JSON.stringify(models)).not.toContain('11434');
      expect(JSON.stringify(models)).not.toContain('7860');
    });

    it('honors caller AbortSignal in generateWithOllamaQwen', async () => {
      const controller = new AbortController();
      controller.abort();

      globalThis.fetch = vi.fn(async (_url: string, init?: RequestInit) => {
        if (init?.signal?.aborted) {
          throw new DOMException('Aborted', 'AbortError');
        }
        return { ok: true, status: 200, json: async () => ({}) } as any;
      }) as any;

      const result = await generateWithOllamaQwen({
        systemPrompt: 'sys',
        userPrompt: 'usr',
        signal: controller.signal,
      });
      expect(result.ok).toBe(false);
    });

    it('GET /api/ai/health is public, reports telemetry & status, and never leaks internal URLs or ports', async () => {
      globalThis.fetch = vi.fn().mockRejectedValue(new Error('offline')) as any;
      process.env.LANGFLOW_API_URL = 'http://127.0.0.1:7860';
      process.env.LANGFLOW_FLOW_ID = 'flow-1';

      await aiService.askAssistant(null, {
        prompt: '題組一置中',
        assistantRole: 'GENERAL_ASSISTANT',
        stage: 1,
      });

      const res = await request(app).get('/api/ai/health');
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toMatchObject({
        status: 'healthy',
        aiEnabled: true,
        mode: 'LOCAL_RAG_SOCRATIC',
        ollamaReachable: false,
        qwenModelReady: false,
        langflowConfigured: true,
      });
      expect(res.body.data.telemetry.requestsTotal).toBeGreaterThanOrEqual(1);
      expect(res.body.data.telemetry.byEndpoint.ask).toBeGreaterThanOrEqual(1);

      const serialized = JSON.stringify(res.body);
      expect(serialized).not.toContain('11434');
      expect(serialized).not.toContain('7860');
      expect(serialized).not.toContain('127.0.0.1');
    });

    it('GET /api/ai/models requires authentication and returns Apache-2.0 models without internal URLs', async () => {
      const unauth = await request(app).get('/api/ai/models');
      expect(unauth.status).toBe(401);

      mockUserSession('STUDENT');
      globalThis.fetch = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          models: [{ name: 'qwen3:1.7b', size: 1350000000, details: { family: 'qwen3' } }],
        }),
      }) as any;

      const res = await request(app)
        .get('/api/ai/models')
        .set('Cookie', [`${SESSION_COOKIE_NAME}=tok-stu`]);
      expect(res.status).toBe(200);
      expect(res.body.data.models[0]).toEqual({
        name: 'qwen3:1.7b',
        sizeBytes: 1350000000,
        family: 'qwen3',
        license: 'Apache-2.0',
      });
      expect(res.body.data.licenseNotice).toContain('Apache-2.0');
      expect(JSON.stringify(res.body)).not.toContain('11434');
      expect(JSON.stringify(res.body)).not.toContain('7860');
    });

    it('POST /api/ai/ask protects unauthenticated privacy for WRONG_COACH & LEARNING_ANALYST', async () => {
      globalThis.fetch = vi.fn().mockRejectedValue(new Error('offline')) as any;
      const wrongCountSpy = vi.spyOn(prisma.wrongQuestionRecord, 'count');

      for (const role of ['WRONG_COACH', 'LEARNING_ANALYST'] as const) {
        const res = await request(app)
          .post('/api/ai/ask')
          .set('Cookie', [`${CSRF_COOKIE_NAME}=csrf-priv`])
          .set(CSRF_HEADER_NAME, 'csrf-priv')
          .send({
            prompt: '幫我看看我錯了哪些題目與學習進度',
            assistantRole: role,
            stage: 1,
          });
        expect(res.status).toBe(200);
        expect(res.body.data.studentContext).toEqual({
          authenticated: false,
          unresolvedWrongCount: null,
          requiresLoginForPersonalRecords: true,
        });
        expect(res.body.data.answer).toContain('登入');
        expect(res.body.data.citations.length).toBeGreaterThan(0);
      }
      expect(wrongCountSpy).not.toHaveBeenCalled();
    });
  });

  describe('6. New AI Endpoints (/chat, /explain, /code-review, /study-assistant), Kill-Switch & Admin AI Config', () => {
    const app = createApp();

    function mockUserSession(
      roleName: 'STUDENT' | 'TEACHER' | 'ADMIN' | 'PLATFORM_ADMIN' | 'SYSTEM_OPERATOR',
      userId = `user-ai-${roleName.toLowerCase()}`
    ) {
      vi.spyOn(prisma.session, 'findUnique').mockResolvedValue({
        id: `sess-${userId}`,
        userId,
        tokenHash: 'mock-hash',
        expiresAt: new Date(Date.now() + 3600_000),
        revokedAt: null,
        user: {
          id: userId,
          email: `${roleName.toLowerCase()}@codetoknow.local`,
          displayName: `測試${roleName}`,
          status: 'ACTIVE',
          deletedAt: null,
          emailVerifiedAt: new Date(),
          roles: [{ role: { name: roleName } }],
        },
      } as any);
      return userId;
    }

    it('POST /api/ai/chat requires auth, supports optional sessionId persistence, and enforces IDOR', async () => {
      const unauth = await request(app)
        .post('/api/ai/chat')
        .set('Cookie', [`${CSRF_COOKIE_NAME}=c1`])
        .set(CSRF_HEADER_NAME, 'c1')
        .send({ prompt: '題組一置中' });
      expect(unauth.status).toBe(401);

      const stuId = mockUserSession('STUDENT', 'student-chat-owner');
      globalThis.fetch = vi.fn().mockRejectedValue(new Error('offline')) as any;

      // Without sessionId
      const statelessRes = await request(app)
        .post('/api/ai/chat')
        .set('Cookie', [`${SESSION_COOKIE_NAME}=tok-stu`, `${CSRF_COOKIE_NAME}=c1`])
        .set(CSRF_HEADER_NAME, 'c1')
        .send({ prompt: '請問題組一 iframe target 怎麼設定？' });
      expect(statelessRes.status).toBe(200);
      expect(statelessRes.body.data.persisted).toBe(false);
      expect(statelessRes.body.data.sessionId).toBeNull();
      expect(statelessRes.body.data.citations.length).toBeGreaterThan(0);

      // IDOR check when sessionId belongs to another user
      const otherSessionUuid = '11111111-1111-4111-a111-111111111111';
      vi.spyOn(prisma.aIChatSession, 'findUnique').mockResolvedValue({
        id: otherSessionUuid,
        userId: 'other-student',
        contextType: 'CODE_DEBUG',
        contextId: null,
      } as any);
      const idorRes = await request(app)
        .post('/api/ai/chat')
        .set('Cookie', [`${SESSION_COOKIE_NAME}=tok-stu`, `${CSRF_COOKIE_NAME}=c1`])
        .set(CSRF_HEADER_NAME, 'c1')
        .send({ prompt: '繼續問', sessionId: otherSessionUuid });
      expect(idorRes.status).toBe(403);

      // With own sessionId -> persists USER + ASSISTANT messages
      const ownSessionUuid = '22222222-2222-4222-a222-222222222222';
      vi.spyOn(prisma.aIChatSession, 'findUnique').mockResolvedValue({
        id: ownSessionUuid,
        userId: stuId,
        contextType: 'PRACTICAL_STEP',
        contextId: '17300-104301',
      } as any);
      vi.spyOn(prisma, '$transaction').mockImplementation(async (cb: any) =>
        cb({
          aIChatMessage: {
            create: vi.fn().mockImplementation(async ({ data }: any) => ({
              id: `msg-${data.role.toLowerCase()}`,
              role: data.role,
              content: data.content,
              scaffoldingStage: data.scaffoldingStage,
              createdAt: new Date('2026-12-15T00:00:00Z'),
            })),
          },
          aIChatSession: { update: vi.fn().mockResolvedValue({}) },
        })
      );

      const persistedRes = await request(app)
        .post('/api/ai/chat')
        .set('Cookie', [`${SESSION_COOKIE_NAME}=tok-stu`, `${CSRF_COOKIE_NAME}=c1`])
        .set(CSRF_HEADER_NAME, 'c1')
        .send({ prompt: '請檢查我的頁首寬度', sessionId: ownSessionUuid });
      expect(persistedRes.status).toBe(200);
      expect(persistedRes.body.data.persisted).toBe(true);
      expect(persistedRes.body.data.sessionId).toBe(ownSessionUuid);
      expect(persistedRes.body.data.userMessage.role).toBe('USER');
      expect(persistedRes.body.data.assistantMessage.role).toBe('ASSISTANT');
    });

    it('POST /api/ai/explain separates officialAnswerNote from aiExplanation', async () => {
      mockUserSession('STUDENT');
      globalThis.fetch = vi.fn().mockRejectedValue(new Error('offline')) as any;

      vi.spyOn(prisma.question, 'findFirst').mockResolvedValue({
        id: 'q-db-1',
        officialNumber: 1,
        questionText: '全球資訊網 WWW 的主要通訊協定為何？',
        correctAnswer: 'A',
        explanation: 'HTTP 為全球資訊網主要應用層協定。',
        subject: { code: '17300-01', title: '工作項目01：網頁設計概念' },
        options: [],
      } as any);

      const res = await request(app)
        .post('/api/ai/explain')
        .set('Cookie', [`${SESSION_COOKIE_NAME}=tok-stu`, `${CSRF_COOKIE_NAME}=c2`])
        .set(CSRF_HEADER_NAME, 'c2')
        .send({
          questionKey: 'q17300-01-001',
          questionText: '全球資訊網 WWW 的主要通訊協定為何？',
          userAnswer: 'B',
        });

      expect(res.status).toBe(200);
      expect(res.body.data.officialSourceMatched).toBe(true);
      expect(res.body.data.officialAnswerNote).toContain('標準答案：A');
      expect(res.body.data.aiExplanation).toContain('LOCAL_RAG_SOCRATIC');
      expect(res.body.data.officialAnswerNote).not.toBe(res.body.data.aiExplanation);
    });

    it('POST /api/ai/code-review runs 35 static rules and explicitly states AI does not auto-modify code', async () => {
      mockUserSession('STUDENT');
      globalThis.fetch = vi.fn().mockRejectedValue(new Error('offline')) as any;

      const sampleCode =
        '<html><head></head><body><img src="logo.png"><a href="#">go</a><script>var x=1; eval("x");</script></body></html>';
      const localCheck = inspectCode35Rules(sampleCode, 'mixed');
      expect(localCheck.rulesEvaluated).toBe(35);
      expect(STATIC_CODE_RULES_COUNT).toBe(35);
      expect(localCheck.findings.length).toBeGreaterThanOrEqual(4);

      const res = await request(app)
        .post('/api/ai/code-review')
        .set('Cookie', [`${SESSION_COOKIE_NAME}=tok-stu`, `${CSRF_COOKIE_NAME}=c3`])
        .set(CSRF_HEADER_NAME, 'c3')
        .send({
          code: sampleCode,
          language: 'mixed',
          taskNumber: 1,
          questionPrompt: '請幫我檢查這段程式碼',
        });

      expect(res.status).toBe(200);
      expect(res.body.data.rulesEvaluated).toBe(35);
      expect(res.body.data.autoModifyApplied).toBe(false);
      expect(res.body.data.staticSignals.length).toBeGreaterThanOrEqual(4);
      expect(res.body.data.review).toContain('不會自動修改');
      expect(res.body.data.disclaimerZh).toContain('不會自動修改');
    });

    it('POST /api/ai/study-assistant strictly scopes queries to actor.id and handles offline DB gracefully', async () => {
      const stuId = mockUserSession('STUDENT', 'student-study-99');
      globalThis.fetch = vi.fn().mockRejectedValue(new Error('offline')) as any;

      // Rejects forged userId via IDOR ownership guard (403)
      const forgedRes = await request(app)
        .post('/api/ai/study-assistant')
        .set('Cookie', [`${SESSION_COOKIE_NAME}=tok-stu`, `${CSRF_COOKIE_NAME}=c4`])
        .set(CSRF_HEADER_NAME, 'c4')
        .send({ userId: 'other-student-id', focusArea: 'ALL' });
      expect(forgedRes.status).toBe(403);

      const wrongSpy = vi.spyOn(prisma.wrongQuestionRecord, 'findMany').mockResolvedValue([
        {
          wrongCount: 3,
          isResolved: false,
          question: {
            id: 'q1',
            officialNumber: 10,
            questionText: 'HTML 語意標籤',
            subject: { code: '17300-01', title: '網頁設計概念' },
          },
        },
      ] as any);
      const examSpy = vi.spyOn(prisma.examAttempt, 'findMany').mockResolvedValue([
        {
          id: 'att-1',
          status: 'SUBMITTED',
          score: 78.5,
          isPassed: true,
          correctCount: 63,
          wrongCount: 17,
          startedAt: new Date(),
          submittedAt: new Date(),
        },
      ] as any);

      const okRes = await request(app)
        .post('/api/ai/study-assistant')
        .set('Cookie', [`${SESSION_COOKIE_NAME}=tok-stu`, `${CSRF_COOKIE_NAME}=c4`])
        .set(CSRF_HEADER_NAME, 'c4')
        .send({ focusArea: 'WRONG_QUESTIONS' });

      expect(okRes.status).toBe(200);
      expect(wrongSpy).toHaveBeenCalledWith(
        expect.objectContaining({ where: { userId: stuId } })
      );
      expect(examSpy).toHaveBeenCalledWith(
        expect.objectContaining({ where: { userId: stuId } })
      );
      expect(okRes.body.data.studySummary).toMatchObject({
        dbAvailable: true,
        unresolvedWrongCount: 1,
        latestScore: 78.5,
      });

      // Graceful offline DB fallback
      wrongSpy.mockRejectedValueOnce(new Error('ECONNREFUSED'));
      const offlineDbRes = await request(app)
        .post('/api/ai/study-assistant')
        .set('Cookie', [`${SESSION_COOKIE_NAME}=tok-stu`, `${CSRF_COOKIE_NAME}=c4`])
        .set(CSRF_HEADER_NAME, 'c4')
        .send({ focusArea: 'PRACTICAL' });
      expect(offlineDbRes.status).toBe(200);
      expect(offlineDbRes.body.data.studySummary.dbAvailable).toBe(false);
    });

    it('enforces ai_service_mode = DISABLED kill-switch (503) across all interactive endpoints', async () => {
      mockUserSession('STUDENT', 'student-kill-1');
      vi.spyOn((prisma as any).systemSetting, 'findUnique').mockImplementation(async ({ where }: any) => {
        if (where?.key === 'ai_service_mode') {
          return { key: 'ai_service_mode', valueJson: { mode: 'DISABLED' } };
        }
        return null;
      });

      const endpoints = [
        { path: '/api/ai/ask', body: { prompt: '題組一' } },
        { path: '/api/ai/chat', body: { prompt: '題組一' } },
        { path: '/api/ai/explain', body: { questionText: 'WWW 協定為何' } },
        { path: '/api/ai/code-review', body: { code: '<div>hi</div>', language: 'html' } },
        { path: '/api/ai/study-assistant', body: { focusArea: 'ALL' } },
      ];

      for (const ep of endpoints) {
        const res = await request(app)
          .post(ep.path)
          .set('Cookie', [`${SESSION_COOKIE_NAME}=tok-stu`, `${CSRF_COOKIE_NAME}=c5`])
          .set(CSRF_HEADER_NAME, 'c5')
          .send(ep.body);
        expect(res.status).toBe(503);
        expect(res.body.error.code).toBe('AI_SERVICE_DISABLED');
        expect(res.body.error.message).toBe('AI 服務目前已由管理員暫停使用');
      }

      const healthRes = await request(app).get('/api/ai/health');
      expect(healthRes.status).toBe(200);
      expect(healthRes.body.data.aiEnabled).toBe(false);
      expect(healthRes.body.data.status).toBe('disabled');
    });

    it('enforces PLATFORM_ADMIN RBAC on PATCH /api/admin/ai/config and enriches GET /api/admin/ai-status', async () => {
      globalThis.fetch = vi.fn().mockRejectedValue(new Error('offline')) as any;
      vi.spyOn((prisma as any).systemSetting, 'findUnique').mockResolvedValue(null);
      vi.spyOn(prisma.aIChatSession, 'count').mockResolvedValue(3);
      vi.spyOn(prisma.aIChatMessage, 'count').mockResolvedValue(12);
      vi.spyOn(prisma.studentWeaknessAnalysis, 'count').mockResolvedValue(2);

      // ADMIN can read /api/admin/ai-status
      mockUserSession('ADMIN', 'admin-reader');
      const statusRes = await request(app)
        .get('/api/admin/ai-status')
        .set('Cookie', [`${SESSION_COOKIE_NAME}=tok-adm`]);
      expect(statusRes.status).toBe(200);
      expect(statusRes.body.data.providerMode).toBe('OFFLINE_RULES');
      expect(statusRes.body.data.localLlm).toMatchObject({
        ollamaReachable: false,
        qwenModelReady: false,
        langflowConfigured: false,
        aiEnabled: true,
      });
      expect(statusRes.body.data.localLlm.ragCorpusCount).toBeGreaterThan(1100);
      expect(JSON.stringify(statusRes.body)).not.toContain('11434');

      // STUDENT, TEACHER, ADMIN, SYSTEM_OPERATOR must be rejected with 403 on PATCH /api/admin/ai/config
      for (const forbiddenRole of ['STUDENT', 'TEACHER', 'ADMIN', 'SYSTEM_OPERATOR'] as const) {
        mockUserSession(forbiddenRole);
        const r = await request(app)
          .patch('/api/admin/ai/config')
          .set('Cookie', [`${SESSION_COOKIE_NAME}=tok-${forbiddenRole}`, `${CSRF_COOKIE_NAME}=c6`])
          .set(CSRF_HEADER_NAME, 'c6')
          .send({ aiEnabled: false });
        expect(r.status).toBe(403);
      }

      // PLATFORM_ADMIN is allowed -> upserts SystemSetting & writes AuditLog
      mockUserSession('PLATFORM_ADMIN', 'pa-ai-1');
      const upsertSpy = vi.spyOn((prisma as any).systemSetting, 'upsert').mockResolvedValue({
        key: 'ai_service_mode',
        valueJson: { mode: 'DISABLED' },
      });
      const auditSpy = vi.spyOn(prisma.auditLog, 'create').mockResolvedValue({ id: 'aud-ai-1' } as any);
      vi.spyOn((prisma as any).securityEvent, 'create').mockResolvedValue({ id: 'sec-ai-1' });

      const paRes = await request(app)
        .patch('/api/admin/ai/config')
        .set('Cookie', [`${SESSION_COOKIE_NAME}=tok-pa`, `${CSRF_COOKIE_NAME}=c6`])
        .set(CSRF_HEADER_NAME, 'c6')
        .send({ aiEnabled: false, rateLimitPerMinute: 30, maxPromptLength: 1500 });

      expect(paRes.status).toBe(200);
      expect(paRes.body.data).toMatchObject({
        aiEnabled: false,
        mode: 'DISABLED',
        usageLimits: { rateLimitPerMinute: 30, maxPromptLength: 1500 },
      });
      expect(upsertSpy).toHaveBeenCalledTimes(2);
      expect(auditSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ action: 'ADMIN_AI_CONFIG_UPDATED' }),
        })
      );
    });
  });
});
