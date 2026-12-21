import {
  AIProviderInterface,
  GatewayChatMessageInput,
  GatewayStreamDelta,
  ProviderStatusEntry,
  UnifiedModelDescriptor,
} from './ai-gateway.types.js';

export class OllamaGatewayProvider implements AIProviderInterface {
  readonly kind = 'OLLAMA' as const;

  private getBaseUrl(): string {
    return (process.env.OLLAMA_BASE_URL || 'http://127.0.0.1:11434').trim().replace(/\/+$/, '');
  }

  async getStatus(): Promise<ProviderStatusEntry> {
    const models = await this.listModels();
    return {
      provider: 'OLLAMA',
      configured: true,
      reachable: models.length > 0,
      status: models.length > 0 ? 'READY' : 'UNREACHABLE',
      modelsCount: models.length,
      note:
        models.length > 0
          ? `已連線本機 Ollama（可用模型：${models.map((m) => m.modelName).join(', ')}）。`
          : '無法連線至本機 Ollama（http://127.0.0.1:11434）或尚未下載模型。',
    };
  }

  async listModels(): Promise<UnifiedModelDescriptor[]> {
    const baseUrl = this.getBaseUrl();
    try {
      const res = await fetch(`${baseUrl}/api/tags`, {
        signal: AbortSignal.timeout(2000),
      });
      if (!res.ok) return [];
      const json = (await res.json()) as {
        models?: Array<{ name?: string; details?: { family?: string; parameter_size?: string } }>;
      };
      return (json.models || [])
        .filter((m) => Boolean(m.name))
        .map((m) => {
          const name = m.name!;
          return {
            id: `ollama:${name}`,
            provider: 'OLLAMA' as const,
            modelName: name,
            displayName: `${name}（本地 Ollama${m.details?.parameter_size ? ` · ${m.details.parameter_size}` : ''}）`,
            available: true,
            license: name.toLowerCase().includes('qwen') ? 'Apache-2.0' : 'Open-Weights',
            supportsStreaming: true,
            contextLength: 32768,
          };
        });
    } catch {
      return [];
    }
  }

  async streamChat(params: {
    modelName: string;
    messages: GatewayChatMessageInput[];
    temperature?: number;
    signal?: AbortSignal;
    onChunk: (delta: GatewayStreamDelta) => void;
  }): Promise<{ fullText: string; tokensUsed: number; modelName: string }> {
    const baseUrl = this.getBaseUrl();
    const res = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: params.signal,
      body: JSON.stringify({
        model: params.modelName,
        messages: params.messages,
        stream: true,
        options: {
          temperature: params.temperature ?? 0.6,
        },
      }),
    });

    if (!res.ok || !res.body) {
      const errText = await res.text().catch(() => '');
      throw new Error(`Ollama 模型請求失敗（HTTP ${res.status}）${errText ? `: ${errText.slice(0, 160)}` : ''}`);
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let fullText = '';
    let tokensUsed = 0;

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed) continue;
        try {
          const parsed = JSON.parse(trimmed) as {
            message?: { content?: string };
            done?: boolean;
            eval_count?: number;
            prompt_eval_count?: number;
          };
          const deltaText = parsed.message?.content || '';
          if (deltaText) {
            fullText += deltaText;
            params.onChunk({ deltaText, done: false });
          }
          if (parsed.done) {
            tokensUsed = Number(parsed.eval_count || 0) + Number(parsed.prompt_eval_count || 0);
            params.onChunk({ deltaText: '', done: true, tokensUsed });
          }
        } catch {
          // ignore malformed partial line
        }
      }
    }

    return { fullText, tokensUsed, modelName: params.modelName };
  }
}

export class GeminiGatewayProvider implements AIProviderInterface {
  readonly kind = 'GEMINI' as const;

  private getApiKey(): string | undefined {
    const k = process.env.GEMINI_API_KEY?.trim();
    return k && k.length > 0 ? k : undefined;
  }

  async getStatus(): Promise<ProviderStatusEntry> {
    const key = this.getApiKey();
    return {
      provider: 'GEMINI',
      configured: Boolean(key),
      reachable: Boolean(key),
      status: key ? 'READY' : 'NEEDS_USER_ACTION',
      modelsCount: key ? 2 : 0,
      note: key
        ? '已設定 GEMINI_API_KEY（可呼叫官方 Gemini API）。'
        : '尚未設定 GEMINI_API_KEY，Gemini 模型不會出現在可用清單。',
    };
  }

  async listModels(): Promise<UnifiedModelDescriptor[]> {
    if (!this.getApiKey()) return [];
    return [
      {
        id: 'gemini:gemini-2.5-flash',
        provider: 'GEMINI',
        modelName: 'gemini-2.5-flash',
        displayName: 'Gemini 2.5 Flash（Google API）',
        available: true,
        license: 'Commercial API',
        supportsStreaming: false,
      },
      {
        id: 'gemini:gemini-2.5-pro',
        provider: 'GEMINI',
        modelName: 'gemini-2.5-pro',
        displayName: 'Gemini 2.5 Pro（Google API）',
        available: true,
        license: 'Commercial API',
        supportsStreaming: false,
      },
    ];
  }

  async streamChat(params: {
    modelName: string;
    messages: GatewayChatMessageInput[];
    temperature?: number;
    signal?: AbortSignal;
    onChunk: (delta: GatewayStreamDelta) => void;
  }): Promise<{ fullText: string; tokensUsed: number; modelName: string }> {
    const key = this.getApiKey();
    if (!key) {
      throw new Error('GEMINI_API_KEY 尚未設定，無法呼叫 Gemini API。');
    }
    const systemMsg = params.messages.find((m) => m.role === 'system')?.content;
    const contents = params.messages
      .filter((m) => m.role !== 'system')
      .map((m) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.content }],
      }));

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(params.modelName)}:generateContent`;
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': key,
      },
      signal: params.signal,
      body: JSON.stringify({
        ...(systemMsg ? { systemInstruction: { parts: [{ text: systemMsg }] } } : {}),
        contents,
        generationConfig: { temperature: params.temperature ?? 0.6 },
      }),
    });

    const json = (await res.json().catch(() => null)) as any;
    if (!res.ok) {
      throw new Error(json?.error?.message || `Gemini API 錯誤（HTTP ${res.status}）`);
    }
    const text =
      json?.candidates?.[0]?.content?.parts?.map((p: any) => p?.text || '').join('') || '';
    const tokensUsed = Number(json?.usageMetadata?.totalTokenCount || 0);
    params.onChunk({ deltaText: text, done: true, tokensUsed });
    return { fullText: text, tokensUsed, modelName: params.modelName };
  }
}

export class OpenAIGatewayProvider implements AIProviderInterface {
  readonly kind: 'OPENAI' | 'OPENAI_COMPATIBLE';
  private readonly envKeyName: string;
  private readonly envUrlName?: string;

  constructor(opts?: { kind?: 'OPENAI' | 'OPENAI_COMPATIBLE'; envKeyName?: string; envUrlName?: string }) {
    this.kind = opts?.kind || 'OPENAI';
    this.envKeyName = opts?.envKeyName || 'OPENAI_API_KEY';
    this.envUrlName = opts?.envUrlName;
  }

  private getConfig(): { apiKey?: string; baseUrl: string } {
    const apiKey = process.env[this.envKeyName]?.trim();
    const baseUrl = (
      (this.envUrlName ? process.env[this.envUrlName]?.trim() : undefined) ||
      'https://api.openai.com/v1'
    ).replace(/\/+$/, '');
    return { apiKey: apiKey || undefined, baseUrl };
  }

  async getStatus(): Promise<ProviderStatusEntry> {
    const { apiKey } = this.getConfig();
    return {
      provider: this.kind,
      configured: Boolean(apiKey),
      reachable: Boolean(apiKey),
      status: apiKey ? 'READY' : 'NEEDS_USER_ACTION',
      modelsCount: apiKey ? 2 : 0,
      note: apiKey
        ? `已設定 ${this.envKeyName}。`
        : `尚未設定 ${this.envKeyName}，${this.kind} 模型目前停用。`,
    };
  }

  async listModels(): Promise<UnifiedModelDescriptor[]> {
    if (!this.getConfig().apiKey) return [];
    const prefix = this.kind === 'OPENAI' ? 'openai' : 'compat';
    return [
      {
        id: `${prefix}:gpt-4o-mini`,
        provider: this.kind,
        modelName: 'gpt-4o-mini',
        displayName: `GPT-4o mini (${this.kind})`,
        available: true,
        license: 'Commercial API',
        supportsStreaming: false,
      },
      {
        id: `${prefix}:gpt-4o`,
        provider: this.kind,
        modelName: 'gpt-4o',
        displayName: `GPT-4o (${this.kind})`,
        available: true,
        license: 'Commercial API',
        supportsStreaming: false,
      },
    ];
  }

  async streamChat(params: {
    modelName: string;
    messages: GatewayChatMessageInput[];
    temperature?: number;
    signal?: AbortSignal;
    onChunk: (delta: GatewayStreamDelta) => void;
  }): Promise<{ fullText: string; tokensUsed: number; modelName: string }> {
    const { apiKey, baseUrl } = this.getConfig();
    if (!apiKey) {
      throw new Error(`${this.envKeyName} 尚未設定。`);
    }
    const res = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      signal: params.signal,
      body: JSON.stringify({
        model: params.modelName,
        messages: params.messages,
        temperature: params.temperature ?? 0.6,
      }),
    });
    const json = (await res.json().catch(() => null)) as any;
    if (!res.ok) {
      throw new Error(json?.error?.message || `${this.kind} API 錯誤（HTTP ${res.status}）`);
    }
    const text = json?.choices?.[0]?.message?.content || '';
    const tokensUsed = Number(json?.usage?.total_tokens || 0);
    params.onChunk({ deltaText: text, done: true, tokensUsed });
    return { fullText: text, tokensUsed, modelName: params.modelName };
  }
}

export class UnifiedModelRegistry {
  private readonly providers: AIProviderInterface[];

  constructor(providers?: AIProviderInterface[]) {
    this.providers = providers || [
      new OllamaGatewayProvider(),
      new GeminiGatewayProvider(),
      new OpenAIGatewayProvider({ kind: 'OPENAI', envKeyName: 'OPENAI_API_KEY' }),
      new OpenAIGatewayProvider({
        kind: 'OPENAI_COMPATIBLE',
        envKeyName: 'OPENAI_COMPATIBLE_API_KEY',
        envUrlName: 'OPENAI_COMPATIBLE_BASE_URL',
      }),
    ];
  }

  async getSnapshot(): Promise<{
    models: UnifiedModelDescriptor[];
    providers: ProviderStatusEntry[];
  }> {
    const [modelLists, statuses] = await Promise.all([
      Promise.all(this.providers.map((p) => p.listModels())),
      Promise.all(this.providers.map((p) => p.getStatus())),
    ]);
    return {
      models: modelLists.flat(),
      providers: statuses,
    };
  }

  async resolveProviderAndModel(modelId?: string): Promise<{
    provider: AIProviderInterface;
    model: UnifiedModelDescriptor;
  } | null> {
    const { models } = await this.getSnapshot();
    const target = modelId ? models.find((m) => m.id === modelId || m.modelName === modelId) : models[0];
    if (!target) return null;
    const provider = this.providers.find((p) => p.kind === target.provider);
    if (!provider) return null;
    return { provider, model: target };
  }
}
