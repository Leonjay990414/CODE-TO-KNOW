import { z } from 'zod';

export const TaskNumberParamSchema = z.object({
  taskNumber: z.coerce.number().int().min(1).max(5),
});

export const EditionQuerySchema = z.object({
  edition: z.enum(['original', 'teaching']).default('teaching'),
});

export const PreviewParamsSchema = z.object({
  edition: z.enum(['original', 'teaching']),
  taskNumber: z.coerce.number().int().min(1).max(5),
});

export const AssetKeyParamSchema = z.object({
  assetKey: z.string().min(1).max(200),
});

export const PairingKeyParamSchema = z.object({
  pairingKey: z.string().regex(/^P-\d{2}$/, '無效的配對代碼格式'),
});

export const ReviewPairingBodySchema = z.object({
  status: z.enum(['CONFIRMED', 'PROBABLE', 'UNMATCHED', 'MANUAL_REVIEW']),
  reviewNote: z.string().trim().max(500).optional(),
});

export const CatalogQuerySchema = z.object({
  includeFiles: z
    .string()
    .optional()
    .transform((v) => v === 'true' || v === '1'),
});
