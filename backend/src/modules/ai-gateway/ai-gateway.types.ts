export type GatewayProviderKind = 'OLLAMA' | 'GEMINI' | 'OPENAI' | 'OPENAI_COMPATIBLE';

export type ChatMode = 'GENERAL_CHAT' | 'ZHIQ_KB_QA';

export interface UnifiedModelDescriptor {
  id: string; // e.g. "ollama:qwen3:1.7b", "gemini:gemini-2.5-flash"
  provider: GatewayProviderKind;
  modelName: string;
  displayName: string;
  available: boolean;
  license: string;
  supportsStreaming: boolean;
  contextLength?: number;
  note?: string;
}

export interface ProviderStatusEntry {
  provider: GatewayProviderKind;
  configured: boolean;
  reachable: boolean;
  status: 'READY' | 'NEEDS_USER_ACTION' | 'UNREACHABLE';
  modelsCount: number;
  note: string;
}

export interface GatewayChatMessageInput {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface GatewayStreamDelta {
  deltaText: string;
  done: boolean;
  tokensUsed?: number;
}

export interface AIProviderInterface {
  readonly kind: GatewayProviderKind;
  getStatus(): Promise<ProviderStatusEntry>;
  listModels(): Promise<UnifiedModelDescriptor[]>;
  streamChat(params: {
    modelName: string;
    messages: GatewayChatMessageInput[];
    temperature?: number;
    signal?: AbortSignal;
    onChunk: (delta: GatewayStreamDelta) => void;
  }): Promise<{ fullText: string; tokensUsed: number; modelName: string }>;
}
