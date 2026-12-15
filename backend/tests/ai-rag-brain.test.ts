import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/config/database.js';
import { CSRF_HEADER_NAME } from '../src/middleware/csrf.js';
import { ForbiddenError, NotFoundError } from '../src/utils/errors.js';
import { ragService, RagService, tokenizeForRag } from '../src/modules/ai/rag.service.js';
import {
  clearOllamaProbeCache,
  generateWithOllamaQwen,
  probeOllamaStatus,
} from '../src/modules/ai/providers/ollama-qwen.provider.js';
import {
  getLangflowStatus,
  runLangflowSocraticFlow,
} from '../src/modules/ai/providers/langflow.client.js';
import { aiService, sanitizeAiPrompt, inspectSnippetSignals } from '../src/modules/ai/ai.service.js';

describe('CODE TO KNOW 2.0 — Local AI Core, RAG Engine, Ollama/Qwen & Langflow', () => {
  const originalEnv = { ...process.env };
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    clearOllamaProbeCache();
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
      expect(sources).toContain('curated-17300-practical-specs-and-pitfalls');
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
      expect(count).toBeGreaterThanOrEqual(5); // Curated 17300 specs & pitfall guides still available
      const hits = isolatedRag.search('margin auto 置中', 3);
      expect(hits.length).toBeGreaterThan(0);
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
});
