export interface LangflowStatus {
  langflowConfigured: boolean;
  apiUrl: string | null;
  flowId: string | null;
}

export interface LangflowRunInput {
  inputValue: string;
  sessionId?: string;
  tweaks?: Record<string, unknown>;
}

export type LangflowRunResult =
  | {
      ok: true;
      configured: true;
      content: string;
    }
  | {
      ok: false;
      configured: boolean;
      reason: string;
    };

const LANGFLOW_TIMEOUT_MS = 15_000;

export function getLangflowStatus(): LangflowStatus {
  const rawUrl = (process.env.LANGFLOW_API_URL || '').trim().replace(/\/+$/, '');
  const flowId = (process.env.LANGFLOW_FLOW_ID || '').trim();
  const configured = Boolean(rawUrl && flowId);

  return {
    langflowConfigured: configured,
    apiUrl: rawUrl || null,
    flowId: flowId || null,
  };
}

function extractLangflowText(payload: any): string {
  const outputs = payload?.outputs;
  if (!Array.isArray(outputs) || outputs.length === 0) return '';

  const innerOutputs = outputs[0]?.outputs;
  if (!Array.isArray(innerOutputs) || innerOutputs.length === 0) return '';

  const first = innerOutputs[0];
  const candidates = [
    first?.results?.message?.text,
    first?.results?.message?.data?.text,
    first?.artifacts?.message,
    first?.messages?.[0]?.message,
    first?.outputs?.message?.message?.text,
  ];

  for (const candidate of candidates) {
    if (typeof candidate === 'string' && candidate.trim()) {
      return candidate.trim();
    }
  }
  return '';
}

export async function runLangflowSocraticFlow(input: LangflowRunInput): Promise<LangflowRunResult> {
  const status = getLangflowStatus();
  if (!status.langflowConfigured || !status.apiUrl || !status.flowId) {
    return {
      ok: false,
      configured: false,
      reason: 'LANGFLOW_NOT_CONFIGURED',
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), LANGFLOW_TIMEOUT_MS);

  try {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    };
    const apiKey = (process.env.LANGFLOW_API_KEY || '').trim();
    if (apiKey) {
      headers['x-api-key'] = apiKey;
    }

    const endpoint = `${status.apiUrl}/api/v1/run/${encodeURIComponent(status.flowId)}`;
    const response = await fetch(endpoint, {
      method: 'POST',
      headers,
      signal: controller.signal,
      body: JSON.stringify({
        input_value: input.inputValue,
        input_type: 'chat',
        output_type: 'chat',
        ...(input.sessionId ? { session_id: input.sessionId } : {}),
        ...(input.tweaks ? { tweaks: input.tweaks } : {}),
      }),
    });

    if (!response.ok) {
      return {
        ok: false,
        configured: true,
        reason: `LANGFLOW_HTTP_${response.status}`,
      };
    }

    const payload = await response.json();
    const content = extractLangflowText(payload);
    if (!content) {
      return {
        ok: false,
        configured: true,
        reason: 'LANGFLOW_EMPTY_RESPONSE',
      };
    }

    return {
      ok: true,
      configured: true,
      content,
    };
  } catch (err) {
    return {
      ok: false,
      configured: true,
      reason: err instanceof Error ? err.message : 'LANGFLOW_REQUEST_FAILED',
    };
  } finally {
    clearTimeout(timer);
  }
}
