/**
 * 知趣 ZHIQ — AI Image Generation Provider Abstraction & Nano Banana 3 Adapter
 *
 * 設計原則：
 * 1. API Key 僅存於後端環境變數（GEMINI_API_KEY），絕不外洩至前端或回應內容。
 * 2. Gemini Nano Banana 3 (gemini-nano-banana-3) 必須透過 Global Endpoint (locations/global) 呼叫。
 * 3. 若未設定 GEMINI_API_KEY 或 GEMINI_IMAGE_ENABLED=false，誠實回報 NOT_CONFIGURED / DISABLED，絕不回傳假圖片。
 * 4. 支援並發限制、單日配額追蹤、使用者作品權限隔離與管理員用量監控。
 */

import crypto from 'node:crypto';
import { env } from '../../config/env.js';
import { ForbiddenError, NotFoundError, TooManyRequestsError } from '../../utils/errors.js';

export type ImageAspectRatio = '1:1' | '16:9' | '4:3' | '3:4' | '9:16';
export type ImageResolution = '1K' | '2K' | '4K';
export type ImageOutputFormat = 'png' | 'webp' | 'jpeg';
export type ImageTaskType = 'TEXT_TO_IMAGE' | 'IMAGE_TO_IMAGE' | 'EDIT_MASK' | 'REMOVE_BG' | 'UPSCALE';
export type ImageServiceStatus = 'READY' | 'NOT_CONFIGURED' | 'DISABLED' | 'UNAVAILABLE';

export interface AiImageGenerationRequest {
  userId: string;
  taskType: ImageTaskType;
  prompt: string;
  title?: string;
  referenceImages?: Array<{ mimeType: string; dataBase64: string }>;
  aspectRatio?: ImageAspectRatio;
  resolution?: ImageResolution;
  outputFormat?: ImageOutputFormat;
  transparency?: boolean;
  brandStyleId?: string;
}

export interface AiImageUsageMetadata {
  inputTokens: number;
  outputTokens: number;
  latencyMs: number;
}

export interface AiImageGenerationResult {
  success: boolean;
  provider: string;
  modelId: string;
  generationStatus: 'COMPLETED' | 'NOT_CONFIGURED' | 'DISABLED' | 'FAILED';
  imageDataUrl?: string;
  mimeType?: string;
  width?: number;
  height?: number;
  transparencyApplied: boolean;
  usageMetadata: AiImageUsageMetadata;
  errorCode?: string;
  errorMessage?: string;
}

export interface AiImageProviderAdapter {
  readonly providerName: string;
  readonly modelId: string;
  isConfigured(): boolean;
  getStatus(): ImageServiceStatus;
  generate(req: AiImageGenerationRequest): Promise<AiImageGenerationResult>;
}

export interface ZHIQBrandStylePreset {
  id: string;
  name: string;
  paletteHex: string[];
  illustrationStyle: string;
  lightingStyle: string;
  backgroundStyle: string;
  mascotReference: string;
  requiresAdminForEdit: boolean;
}

export const ZHIQ_BRAND_STYLE_PRESETS: ZHIQBrandStylePreset[] = [
  {
    id: 'zhiq-editorial-warmth',
    name: '知趣暖象牙品牌插畫（預設）',
    paletteHex: ['#F5F2EA', '#526B7B', '#7C663D', '#26343D', '#D9E2EA'],
    illustrationStyle: 'Clean modern editorial EdTech illustration, refined flat-vector warmth, crisp shapes',
    lightingStyle: 'Soft natural daylight, subtle warm champagne rim highlights',
    backgroundStyle: 'Warm ivory (#F5F2EA) or transparent RGBA cutout',
    mascotReference: '知趣科技學習吉祥物標誌.png',
    requiresAdminForEdit: true,
  },
  {
    id: 'zhiq-mascot-study',
    name: '知趣吉祥物學習情境',
    paletteHex: ['#526B7B', '#BDA77E', '#F5F2EA', '#E8DCD8'],
    illustrationStyle: 'Consistent ZHIQ mascot proportions & rounded visor aesthetic, friendly academic tone',
    lightingStyle: 'Balanced studio softbox lighting without neon glow',
    backgroundStyle: 'Transparent PNG or calm misty blue-gray backdrop',
    mascotReference: '知趣科技學習吉祥物標誌.png',
    requiresAdminForEdit: true,
  },
];

export interface ArtworkRecord {
  id: string;
  ownerId: string;
  title: string;
  prompt: string;
  taskType: ImageTaskType;
  provider: string;
  modelId: string;
  aspectRatio: ImageAspectRatio;
  resolution: ImageResolution;
  outputFormat: ImageOutputFormat;
  transparency: boolean;
  status: 'COMPLETED';
  storageLocation: string;
  previewDataUrl: string;
  version: number;
  createdAt: string;
}

export type NanoBananaTransport = (params: {
  endpoint: string;
  apiKey: string;
  modelId: string;
  timeoutMs: number;
  body: Record<string, unknown>;
}) => Promise<{
  ok: boolean;
  status: number;
  data?: any;
  errorText?: string;
}>;

const RESOLUTION_ORDER: Record<ImageResolution, number> = {
  '1K': 1,
  '2K': 2,
  '4K': 3,
};

export class NanoBanana3ProviderAdapter implements AiImageProviderAdapter {
  readonly providerName: string;
  readonly modelId: string;
  private readonly transport: NanoBananaTransport;
  private readonly getConfig: () => {
    enabled: boolean;
    apiKey?: string;
    maxOutputSize: ImageResolution;
    timeoutMs: number;
  };

  constructor(options?: {
    providerName?: string;
    modelId?: string;
    transport?: NanoBananaTransport;
    getConfig?: () => {
      enabled: boolean;
      apiKey?: string;
      maxOutputSize: ImageResolution;
      timeoutMs: number;
    };
  }) {
    this.providerName = options?.providerName || env.GEMINI_IMAGE_PROVIDER;
    this.modelId = options?.modelId || env.GEMINI_IMAGE_MODEL;
    this.getConfig =
      options?.getConfig ||
      (() => ({
        enabled: env.GEMINI_IMAGE_ENABLED,
        apiKey: env.GEMINI_API_KEY,
        maxOutputSize: env.GEMINI_IMAGE_MAX_OUTPUT_SIZE,
        timeoutMs: env.GEMINI_IMAGE_TIMEOUT,
      }));
    this.transport =
      options?.transport ||
      (async ({ endpoint, apiKey, timeoutMs, body }) => {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), timeoutMs);
        try {
          const res = await fetch(endpoint, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-goog-api-key': apiKey,
            },
            body: JSON.stringify(body),
            signal: ctrl.signal,
          });
          const data = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
          return {
            ok: res.ok,
            status: res.status,
            data,
            errorText: res.ok ? undefined : data?.error?.message || `HTTP ${res.status}`,
          };
        } finally {
          clearTimeout(timer);
        }
      });
  }

  isConfigured(): boolean {
    const cfg = this.getConfig();
    return Boolean(cfg.enabled && cfg.apiKey && cfg.apiKey.trim().length > 0);
  }

  getStatus(): ImageServiceStatus {
    const cfg = this.getConfig();
    if (!cfg.enabled) return 'DISABLED';
    if (!cfg.apiKey || !cfg.apiKey.trim()) return 'NOT_CONFIGURED';
    return 'READY';
  }

  async generate(req: AiImageGenerationRequest): Promise<AiImageGenerationResult> {
    const start = Date.now();
    const cfg = this.getConfig();

    if (!cfg.enabled) {
      return {
        success: false,
        provider: this.providerName,
        modelId: this.modelId,
        generationStatus: 'DISABLED',
        transparencyApplied: false,
        usageMetadata: { inputTokens: 0, outputTokens: 0, latencyMs: Date.now() - start },
        errorCode: 'AI_IMAGE_DISABLED',
        errorMessage: 'AI 圖像生成服務目前未啟用（GEMINI_IMAGE_ENABLED=false）。',
      };
    }

    if (!cfg.apiKey || !cfg.apiKey.trim()) {
      return {
        success: false,
        provider: this.providerName,
        modelId: this.modelId,
        generationStatus: 'NOT_CONFIGURED',
        transparencyApplied: false,
        usageMetadata: { inputTokens: 0, outputTokens: 0, latencyMs: Date.now() - start },
        errorCode: 'AI_IMAGE_NOT_CONFIGURED',
        errorMessage: '後端尚未設定 GEMINI_API_KEY，無法呼叫 Nano Banana 3 API。',
      };
    }

    const requestedRes = req.resolution || '1K';
    if (RESOLUTION_ORDER[requestedRes] > RESOLUTION_ORDER[cfg.maxOutputSize]) {
      return {
        success: false,
        provider: this.providerName,
        modelId: this.modelId,
        generationStatus: 'FAILED',
        transparencyApplied: false,
        usageMetadata: { inputTokens: 0, outputTokens: 0, latencyMs: Date.now() - start },
        errorCode: 'RESOLUTION_LIMIT_EXCEEDED',
        errorMessage: `請求解析度（${requestedRes}）超過系統上限（${cfg.maxOutputSize}）。`,
      };
    }

    const stylePreset = ZHIQ_BRAND_STYLE_PRESETS.find((s) => s.id === req.brandStyleId);
    const styleDirective = stylePreset
      ? `\nBrand Style: ${stylePreset.illustrationStyle}. Palette: ${stylePreset.paletteHex.join(', ')}. Lighting: ${stylePreset.lightingStyle}.`
      : '';
    const transparencyDirective = req.transparency
      ? '\nOutput transparent RGBA PNG background cleanly isolating the subject.'
      : '';

    const parts: Array<Record<string, unknown>> = [
      { text: `${req.prompt.trim()}${styleDirective}${transparencyDirective}` },
    ];
    for (const refImg of (req.referenceImages || []).slice(0, 14)) {
      parts.push({
        inlineData: {
          mimeType: refImg.mimeType,
          data: refImg.dataBase64,
        },
      });
    }

    // Nano Banana 3 requires global endpoint (locations/global)
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/locations/global/models/${encodeURIComponent(this.modelId)}:generateContent`;

    try {
      const response = await this.transport({
        endpoint,
        apiKey: cfg.apiKey,
        modelId: this.modelId,
        timeoutMs: cfg.timeoutMs,
        body: {
          contents: [{ role: 'user', parts }],
          generationConfig: {
            responseModalities: ['IMAGE'],
            imageConfig: {
              aspectRatio: req.aspectRatio || '1:1',
              outputMimeType: req.transparency ? 'image/png' : `image/${req.outputFormat || 'png'}`,
            },
          },
        },
      });

      const latencyMs = Date.now() - start;
      if (!response.ok) {
        return {
          success: false,
          provider: this.providerName,
          modelId: this.modelId,
          generationStatus: 'FAILED',
          transparencyApplied: false,
          usageMetadata: { inputTokens: 0, outputTokens: 0, latencyMs },
          errorCode: response.status === 429 ? 'QUOTA_EXCEEDED' : 'UPSTREAM_API_ERROR',
          errorMessage: response.errorText || `Nano Banana 3 API 回傳錯誤（HTTP ${response.status}）`,
        };
      }

      const candidatePart = response.data?.candidates?.[0]?.content?.parts?.find(
        (p: any) => p?.inlineData?.data
      );
      if (!candidatePart?.inlineData?.data) {
        return {
          success: false,
          provider: this.providerName,
          modelId: this.modelId,
          generationStatus: 'FAILED',
          transparencyApplied: false,
          usageMetadata: { inputTokens: 0, outputTokens: 0, latencyMs },
          errorCode: 'EMPTY_IMAGE_OUTPUT',
          errorMessage: '模型未回傳有效的圖片資料。',
        };
      }

      const mimeType = candidatePart.inlineData.mimeType || 'image/png';
      const usage = response.data?.usageMetadata || {};
      return {
        success: true,
        provider: this.providerName,
        modelId: this.modelId,
        generationStatus: 'COMPLETED',
        imageDataUrl: `data:${mimeType};base64,${candidatePart.inlineData.data}`,
        mimeType,
        transparencyApplied: Boolean(req.transparency && mimeType === 'image/png'),
        usageMetadata: {
          inputTokens: Number(usage.promptTokenCount || 0),
          outputTokens: Number(usage.candidatesTokenCount || 0),
          latencyMs,
        },
      };
    } catch (err) {
      const isAbort = err instanceof Error && err.name === 'AbortError';
      return {
        success: false,
        provider: this.providerName,
        modelId: this.modelId,
        generationStatus: 'FAILED',
        transparencyApplied: false,
        usageMetadata: { inputTokens: 0, outputTokens: 0, latencyMs: Date.now() - start },
        errorCode: isAbort ? 'REQUEST_TIMEOUT' : 'NETWORK_ERROR',
        errorMessage: isAbort ? '圖片生成請求逾時，請稍後再試。' : '無法連線至 Gemini Nano Banana 3 API。',
      };
    }
  }
}

export class AiImageStudioService {
  private provider: AiImageProviderAdapter;
  private activeConcurrency = 0;
  private readonly maxDailyPerUser = 30;
  private dailyUsageByUser = new Map<string, { date: string; count: number }>();
  private artworks = new Map<string, ArtworkRecord>();
  private recentGenerations: Array<{
    id: string;
    userId: string;
    taskType: ImageTaskType;
    modelId: string;
    status: string;
    latencyMs: number;
    createdAt: string;
  }> = [];
  private recentErrors: Array<{
    code: string;
    message: string;
    createdAt: string;
  }> = [];

  constructor(provider?: AiImageProviderAdapter) {
    this.provider = provider || new NanoBanana3ProviderAdapter();
  }

  setProviderForTests(provider: AiImageProviderAdapter): void {
    this.provider = provider;
  }

  getPublicStatus() {
    const status = this.provider.getStatus();
    return {
      provider: this.provider.providerName,
      modelId: this.provider.modelId,
      status,
      configured: this.provider.isConfigured(),
      maxOutputSize: env.GEMINI_IMAGE_MAX_OUTPUT_SIZE,
      maxConcurrency: env.GEMINI_IMAGE_MAX_CONCURRENCY,
      supportedCapabilities: {
        textToImage: status === 'READY',
        imageToImage: status === 'READY',
        transparentPng: status === 'READY',
        upscale: status === 'READY',
        editMask: status === 'READY',
      },
      notice:
        status === 'READY'
          ? 'Gemini Nano Banana 3 圖像生成服務已就緒。'
          : '後端尚未設定 GEMINI_API_KEY 或未啟用 GEMINI_IMAGE_ENABLED，圖片生成目前保持停用（不會回傳假圖片）。',
    };
  }

  getAdminStatus() {
    const pub = this.getPublicStatus();
    return {
      ...pub,
      activeConcurrency: this.activeConcurrency,
      totalArtworks: this.artworks.size,
      recentGenerations: this.recentGenerations.slice(0, 20),
      recentErrors: this.recentErrors.slice(0, 20),
    };
  }

  listBrandStyles() {
    return ZHIQ_BRAND_STYLE_PRESETS;
  }

  listUserArtworks(userId: string): ArtworkRecord[] {
    return Array.from(this.artworks.values())
      .filter((a) => a.ownerId === userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  deleteUserArtwork(userId: string, artworkId: string): void {
    const record = this.artworks.get(artworkId);
    if (!record) {
      throw new NotFoundError('找不到指定的作品。');
    }
    if (record.ownerId !== userId) {
      throw new ForbiddenError('無權刪除其他使用者的圖像作品。');
    }
    this.artworks.delete(artworkId);
  }

  private assertAndConsumeQuota(userId: string): void {
    const today = new Date().toISOString().slice(0, 10);
    const entry = this.dailyUsageByUser.get(userId);
    const count = entry && entry.date === today ? entry.count : 0;
    if (count >= this.maxDailyPerUser) {
      throw new TooManyRequestsError(`已達每日圖像生成上限（${this.maxDailyPerUser} 次）。`);
    }
    this.dailyUsageByUser.set(userId, { date: today, count: count + 1 });
  }

  async executeGeneration(req: AiImageGenerationRequest): Promise<{
    result: AiImageGenerationResult;
    artwork?: ArtworkRecord;
  }> {
    if (this.activeConcurrency >= env.GEMINI_IMAGE_MAX_CONCURRENCY) {
      throw new TooManyRequestsError('目前圖像生成併發數量已達上限，請稍候重試。');
    }
    this.assertAndConsumeQuota(req.userId);
    this.activeConcurrency += 1;
    try {
      const result = await this.provider.generate(req);
      const now = new Date().toISOString();
      this.recentGenerations.unshift({
        id: crypto.randomUUID(),
        userId: req.userId,
        taskType: req.taskType,
        modelId: result.modelId,
        status: result.generationStatus,
        latencyMs: result.usageMetadata.latencyMs,
        createdAt: now,
      });
      if (!result.success) {
        this.recentErrors.unshift({
          code: result.errorCode || 'GENERATION_FAILED',
          message: result.errorMessage || '圖像生成失敗',
          createdAt: now,
        });
        return { result };
      }

      const artwork: ArtworkRecord = {
        id: crypto.randomUUID(),
        ownerId: req.userId,
        title: req.title?.trim() || req.prompt.trim().slice(0, 40),
        prompt: req.prompt.trim(),
        taskType: req.taskType,
        provider: result.provider,
        modelId: result.modelId,
        aspectRatio: req.aspectRatio || '1:1',
        resolution: req.resolution || '1K',
        outputFormat: req.transparency ? 'png' : req.outputFormat || 'png',
        transparency: Boolean(result.transparencyApplied),
        status: 'COMPLETED',
        storageLocation: 'EPHEMERAL_USER_GALLERY',
        previewDataUrl: result.imageDataUrl!,
        version: 1,
        createdAt: now,
      };
      this.artworks.set(artwork.id, artwork);
      return { result, artwork };
    } finally {
      this.activeConcurrency = Math.max(0, this.activeConcurrency - 1);
    }
  }
}

export const aiImageStudioService = new AiImageStudioService();
