import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { authenticate } from '../../middleware/authenticate.js';
import { requireRoles } from '../../middleware/authorize.js';
import { aiImageStudioService } from './ai-image.provider.js';

const generateSchema = z.object({
  taskType: z
    .enum(['TEXT_TO_IMAGE', 'IMAGE_TO_IMAGE', 'EDIT_MASK', 'REMOVE_BG', 'UPSCALE'])
    .default('TEXT_TO_IMAGE'),
  prompt: z.string().trim().min(2).max(2000),
  title: z.string().trim().max(120).optional(),
  aspectRatio: z.enum(['1:1', '16:9', '4:3', '3:4', '9:16']).optional(),
  resolution: z.enum(['1K', '2K', '4K']).optional(),
  outputFormat: z.enum(['png', 'webp', 'jpeg']).optional(),
  transparency: z.boolean().optional(),
  brandStyleId: z.string().max(80).optional(),
  referenceImages: z
    .array(
      z.object({
        mimeType: z.enum(['image/png', 'image/jpeg', 'image/webp']),
        dataBase64: z.string().min(4).max(10_000_000),
      })
    )
    .max(14)
    .optional(),
});

export const aiImageRoutes = Router();

/**
 * GET /api/ai-image/status
 * Public honest status (never exposes API keys or secrets)
 */
aiImageRoutes.get('/status', (_req: Request, res: Response) => {
  res.json({ success: true, data: aiImageStudioService.getPublicStatus() });
});

/**
 * GET /api/ai-image/brand-style
 */
aiImageRoutes.get('/brand-style', (_req: Request, res: Response) => {
  res.json({ success: true, data: { presets: aiImageStudioService.listBrandStyles() } });
});

/**
 * POST /api/ai-image/generate
 */
aiImageRoutes.post('/generate', authenticate, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const parsed = generateSchema.parse(req.body);
    const { result, artwork } = await aiImageStudioService.executeGeneration({
      userId: req.user!.id,
      ...parsed,
    });

    if (!result.success) {
      const statusCode =
        result.generationStatus === 'NOT_CONFIGURED' || result.generationStatus === 'DISABLED'
          ? 503
          : 502;
      res.status(statusCode).json({
        success: false,
        error: {
          code: result.errorCode || 'AI_IMAGE_GENERATION_FAILED',
          message: result.errorMessage || '圖像生成失敗。',
          status: result.generationStatus,
        },
        data: {
          provider: result.provider,
          modelId: result.modelId,
          usageMetadata: result.usageMetadata,
        },
      });
      return;
    }

    res.status(201).json({
      success: true,
      data: {
        result,
        artwork,
      },
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/ai-image/artworks
 */
aiImageRoutes.get('/artworks', authenticate, (req: Request, res: Response) => {
  const artworks = aiImageStudioService.listUserArtworks(req.user!.id);
  res.json({ success: true, data: { artworks } });
});

/**
 * DELETE /api/ai-image/artworks/:artworkId
 */
aiImageRoutes.delete('/artworks/:artworkId', authenticate, (req: Request, res: Response, next: NextFunction) => {
  try {
    aiImageStudioService.deleteUserArtwork(req.user!.id, req.params.artworkId);
    res.json({ success: true, data: { deleted: true } });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/ai-image/admin/status
 * Admin-only telemetry & quota usage (zero secrets)
 */
aiImageRoutes.get(
  '/admin/status',
  authenticate,
  requireRoles(['ADMIN', 'PLATFORM_ADMIN', 'SYSTEM_OPERATOR']),
  (_req: Request, res: Response) => {
    res.json({ success: true, data: aiImageStudioService.getAdminStatus() });
  }
);
