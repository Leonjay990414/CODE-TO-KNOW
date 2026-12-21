/**
 * 智慧題庫平台 — 統一 AI Provider Adapter 與 Secret Provider 抽象層
 * 原則：
 * 1. 所有外部 API Key 僅能於後端讀取，嚴禁暴露至前端或日誌。
 * 2. 未設定外部金鑰或未獲授權時，明確回報 NEEDS_USER_ACTION，絕不偽裝已連線。
 * 3. 保留模型可替換性（Gemini API / Ollama Qwen / Local RAG Fallback）。
 */

export type AiProviderKind = 'GEMINI_API' | 'OLLAMA_QWEN' | 'LOCAL_RAG_FALLBACK';

export interface SecretProviderAdapter {
  readonly providerName: string;
  hasSecret(key: string): boolean;
  getSecret(key: string): string | undefined;
}

/**
 * 本機開發用環境變數 Secret Provider（不寫入雲端 Secret Manager、不輸出秘密值）
 */
export class LocalEnvSecretProvider implements SecretProviderAdapter {
  readonly providerName = 'LOCAL_ENV';

  hasSecret(key: string): boolean {
    const val = process.env[key];
    return typeof val === 'string' && val.trim().length > 0;
  }

  getSecret(key: string): string | undefined {
    const val = process.env[key];
    return typeof val === 'string' && val.trim().length > 0 ? val.trim() : undefined;
  }
}

export interface AiGenerateRequest {
  systemPrompt: string;
  userPrompt: string;
  temperature?: number;
  maxOutputTokens?: number;
  contextSources?: Array<{ id: string; title: string; snippet: string }>;
}

export interface AiGenerateResult {
  provider: AiProviderKind;
  model: string;
  text: string;
  usedFallback: boolean;
  groundedSources: Array<{ id: string; title: string }>;
  tokenUsage?: { promptTokens?: number; completionTokens?: number; totalTokens?: number };
}

export interface AiProviderStatusSnapshot {
  activeDefault: AiProviderKind;
  gemini: {
    configured: boolean;
    model: string;
    status: 'READY_TO_CALL' | 'NEEDS_USER_ACTION';
    note: string;
  };
  ollamaQwen: {
    configured: boolean;
    endpointConfigured: boolean;
    status: 'CONFIGURED' | 'NEEDS_USER_ACTION';
    note: string;
  };
  localRagFallback: {
    configured: true;
    status: 'READY';
    note: string;
  };
}

export function getAiProviderStatus(
  secrets: SecretProviderAdapter = new LocalEnvSecretProvider()
): AiProviderStatusSnapshot {
  const geminiConfigured = secrets.hasSecret('GEMINI_API_KEY');
  const geminiModel = secrets.getSecret('GEMINI_MODEL') || 'gemini-2.5-flash';
  const ollamaConfigured = secrets.hasSecret('OLLAMA_BASE_URL') || secrets.hasSecret('OLLAMA_HOST');

  const activeDefault: AiProviderKind = geminiConfigured
    ? 'GEMINI_API'
    : ollamaConfigured
      ? 'OLLAMA_QWEN'
      : 'LOCAL_RAG_FALLBACK';

  return {
    activeDefault,
    gemini: {
      configured: geminiConfigured,
      model: geminiModel,
      status: geminiConfigured ? 'READY_TO_CALL' : 'NEEDS_USER_ACTION',
      note: geminiConfigured
        ? '後端已偵測到 GEMINI_API_KEY 環境變數（未輸出金鑰值）；實際配額與連線需以受授權請求驗證。'
        : '尚未設定 GEMINI_API_KEY；請於後端環境變數或未來 Secret Manager 中設定，嚴禁放進前端。',
    },
    ollamaQwen: {
      configured: ollamaConfigured,
      endpointConfigured: ollamaConfigured,
      status: ollamaConfigured ? 'CONFIGURED' : 'NEEDS_USER_ACTION',
      note: ollamaConfigured
        ? '已設定本機 Ollama 端點，可離線呼叫本機模型。'
        : '未設定 OLLAMA_BASE_URL，本機模型服務目前停用。',
    },
    localRagFallback: {
      configured: true,
      status: 'READY',
      note: '內建通用知識檢索與蘇格拉底引導模式，作為離線與未授權外部 API 時的安全回退。',
    },
  };
}

/**
 * 統一 AI 呼叫閘道：未設定外部金鑰或未啟用外部連線時，自動回退至安全的本地引導回覆。
 */
export async function generateWithAiAdapter(
  req: AiGenerateRequest,
  options?: {
    secrets?: SecretProviderAdapter;
    allowExternalNetwork?: boolean;
  }
): Promise<AiGenerateResult> {
  const secrets = options?.secrets ?? new LocalEnvSecretProvider();
  const allowExternal = options?.allowExternalNetwork === true;
  const geminiKey = secrets.getSecret('GEMINI_API_KEY');
  const model = secrets.getSecret('GEMINI_MODEL') || 'gemini-2.5-flash';

  const groundedSources = (req.contextSources ?? []).map((s) => ({
    id: s.id,
    title: s.title,
  }));

  if (allowExternal && geminiKey) {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': geminiKey,
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: req.systemPrompt }] },
        contents: [{ role: 'user', parts: [{ text: req.userPrompt }] }],
        generationConfig: {
          temperature: req.temperature ?? 0.3,
          maxOutputTokens: req.maxOutputTokens ?? 1024,
        },
      }),
    });

    if (!response.ok) {
      throw new Error(`Gemini API request failed with HTTP ${response.status}`);
    }

    const data = (await response.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      usageMetadata?: {
        promptTokenCount?: number;
        candidatesTokenCount?: number;
        totalTokenCount?: number;
      };
    };

    const text =
      data.candidates?.[0]?.content?.parts
        ?.map((p) => p.text || '')
        .join('')
        .trim() || '';

    return {
      provider: 'GEMINI_API',
      model,
      text,
      usedFallback: false,
      groundedSources,
      tokenUsage: data.usageMetadata
        ? {
            promptTokens: data.usageMetadata.promptTokenCount,
            completionTokens: data.usageMetadata.candidatesTokenCount,
            totalTokens: data.usageMetadata.totalTokenCount,
          }
        : undefined,
    };
  }

  // Safe local fallback when GEMINI_API_KEY is absent or external network is disabled
  const sourceNote =
    groundedSources.length > 0
      ? `可參考來源：${groundedSources.map((s) => s.title).join('、')}。`
      : '目前未提供教材來源，因此不虛構教材引用。';

  return {
    provider: 'LOCAL_RAG_FALLBACK',
    model: 'local-socratic-fallback',
    text: `【離線／未授權回退模式】目前尚未啟用外部 AI API（如 GEMINI_API_KEY），以下改提供基礎引導：請先拆解問題核心條件，再對照自身筆記或上傳教材確認關鍵概念。${sourceNote}`,
    usedFallback: true,
    groundedSources,
  };
}
