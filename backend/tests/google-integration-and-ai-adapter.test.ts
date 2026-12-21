import crypto from 'node:crypto';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { app } from '../src/app.js';
import { prisma } from '../src/config/database.js';
import { SESSION_COOKIE_NAME } from '../src/middleware/authenticate.js';
import {
  generateWithAiAdapter,
  getAiProviderStatus,
  SecretProviderAdapter,
} from '../src/modules/ai/providers/ai-provider.adapter.js';
import {
  getGoogleIntegrationsStatus,
  validateSheetImportRows,
} from '../src/modules/google/google-integration.service.js';

function createMockSecrets(entries: Record<string, string>): SecretProviderAdapter {
  return {
    providerName: 'MOCK',
    hasSecret: (key) => Boolean(entries[key]?.trim()),
    getSecret: (key) => (entries[key]?.trim() ? entries[key].trim() : undefined),
  };
}

function hashToken(raw: string): string {
  return crypto.createHash('sha256').update(raw).digest('hex');
}

describe('AI Provider Adapter & Unified Google Integration Layer', () => {
  const rawToken = 'test-google-integration-session-token';
  const hashedToken = hashToken(rawToken);

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  function mockSession(roles: string[]) {
    vi.spyOn(prisma.session, 'findUnique').mockImplementation(async (args: any) => {
      if (args?.where?.tokenHash !== hashedToken) return null;
      return {
        id: 'sess-google-int',
        userId: 'user-google-int',
        tokenHash: hashedToken,
        expiresAt: new Date(Date.now() + 3600_000),
        revokedAt: null,
        lastActiveAt: new Date(),
        user: {
          id: 'user-google-int',
          email: 'google.rbac@example.test',
          status: 'ACTIVE',
          mustChangePassword: false,
          deletedAt: null,
          profile: { displayName: 'Google RBAC Tester' },
          roles: roles.map((name) => ({ role: { name } })),
        },
      } as any;
    });
    vi.spyOn(prisma.session, 'update').mockResolvedValue({} as any);
  }

  it('reports NEEDS_USER_ACTION honestly when Gemini and Google secrets are missing', () => {
    const empty = createMockSecrets({});
    const aiStatus = getAiProviderStatus(empty);
    expect(aiStatus.activeDefault).toBe('LOCAL_RAG_FALLBACK');
    expect(aiStatus.gemini.status).toBe('NEEDS_USER_ACTION');
    expect(aiStatus.localRagFallback.status).toBe('READY');

    const googleStatus = getGoogleIntegrationsStatus(empty);
    expect(googleStatus.anySecretExposed).toBe(false);
    expect(googleStatus.services.every((s) => s.status === 'NEEDS_USER_ACTION')).toBe(true);
  });

  it('falls back safely in generateWithAiAdapter when GEMINI_API_KEY is absent', async () => {
    const result = await generateWithAiAdapter(
      {
        systemPrompt: '你是通用 AI 學習助教',
        userPrompt: '請解釋資料備份的重要性',
        contextSources: [{ id: 'doc-1', title: '資訊素養講義', snippet: '備份原則' }],
      },
      { secrets: createMockSecrets({}), allowExternalNetwork: false }
    );

    expect(result.provider).toBe('LOCAL_RAG_FALLBACK');
    expect(result.usedFallback).toBe(true);
    expect(result.groundedSources[0]?.title).toBe('資訊素養講義');
  });

  it('validates Google Sheets import rows and catches errors and duplicates', () => {
    const validation = validateSheetImportRows([
      {
        rowNumber: 2,
        questionType: 'SINGLE_CHOICE',
        question: '什麼是 MFA 多因素驗證？',
        optionA: '多層身分驗證機制',
        optionB: '單一密碼機制',
        correctAnswer: 'A',
      },
      {
        rowNumber: 3,
        questionType: 'SINGLE_CHOICE',
        question: '什麼是 MFA 多因素驗證？',
        optionA: '重複題目',
        optionB: '選項 B',
        correctAnswer: 'A',
      },
      {
        rowNumber: 4,
        questionType: 'SINGLE_CHOICE',
        question: '缺少選項的題目測試？',
        optionA: '只有 A',
        correctAnswer: 'A',
      },
      {
        rowNumber: 5,
        questionType: 'SHORT_ANSWER',
        question: '請簡述資料庫索引的目的。',
        correctAnswer: '加速查詢效能',
      },
    ]);

    expect(validation.totalRows).toBe(4);
    expect(validation.validCount).toBe(2);
    expect(validation.duplicateCount).toBe(1);
    expect(validation.invalidCount).toBe(1);
  });

  it('enforces RBAC on GET /api/integrations/google/status', async () => {
    const unauth = await request(app).get('/api/integrations/google/status');
    expect(unauth.status).toBe(401);

    mockSession(['STUDENT']);
    const forbidden = await request(app)
      .get('/api/integrations/google/status')
      .set('Cookie', [`${SESSION_COOKIE_NAME}=${rawToken}`]);
    expect(forbidden.status).toBe(403);

    mockSession(['ADMIN']);
    const allowed = await request(app)
      .get('/api/integrations/google/status')
      .set('Cookie', [`${SESSION_COOKIE_NAME}=${rawToken}`]);
    expect(allowed.status).toBe(200);
    expect(allowed.body?.data?.anySecretExposed).toBe(false);
    expect(Array.isArray(allowed.body?.data?.services)).toBe(true);
  });
});
