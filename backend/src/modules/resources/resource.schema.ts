import { z } from 'zod';

export const TaskNumberParamSchema = z.object({
  taskNumber: z.coerce.number().int().min(1).max(5),
});

export const EditionQuerySchema = z.object({
  edition: z.enum(['answer', 'original', 'teaching']).default('teaching'),
});

export const PreviewParamsSchema = z.object({
  edition: z.enum(['answer', 'original', 'teaching']),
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

const AnnotationStrokeSchema = z.object({
  id: z.string().min(1).max(80),
  tool: z.enum(['pen', 'highlighter', 'text', 'arrow']),
  color: z.string().min(1).max(32),
  size: z.number().min(1).max(48).default(3),
  points: z
    .array(
      z.object({
        x: z.number().min(0).max(1),
        y: z.number().min(0).max(1),
      })
    )
    .max(2000)
    .optional(),
  text: z.string().max(1000).optional(),
  x: z.number().min(0).max(1).optional(),
  y: z.number().min(0).max(1).optional(),
  createdAt: z.string().max(64).optional(),
});

export const UpsertAnnotationBodySchema = z.object({
  assetKey: z.string().trim().min(1).max(200),
  pageNumber: z.coerce.number().int().min(1).max(1000).default(1),
  annotationsJson: z.array(AnnotationStrokeSchema).max(400).default([]),
  personalNote: z.string().max(8000).nullable().optional(),
  readingPage: z.coerce.number().int().min(1).max(1000).default(1),
  bookmarked: z.boolean().default(false),
});

export const UpsertChecklistBodySchema = z.object({
  taskNumber: z.coerce.number().int().min(1).max(5),
  itemKey: z.string().trim().min(1).max(160),
  isChecked: z.boolean(),
  note: z.string().max(2000).nullable().optional(),
});

export const MergeGuestBodySchema = z.object({
  annotations: z.array(UpsertAnnotationBodySchema).max(300).default([]),
  checklists: z.array(UpsertChecklistBodySchema).max(300).default([]),
});

export const AdminResourceIdParamSchema = z.object({
  id: z.string().uuid('無效的教材資源識別碼格式'),
});

export const CreateAdminResourceBodySchema = z.object({
  resourceKey: z
    .string()
    .trim()
    .min(2)
    .max(120)
    .regex(/^[a-zA-Z0-9._-]+$/, '資源代碼僅限英數字、點、底線與連字號'),
  domain: z.enum(['THEORY', 'PRACTICAL']),
  subjectCode: z.string().trim().max(40).nullable().optional(),
  taskNumber: z.coerce.number().int().min(1).max(5).nullable().optional(),
  title: z.string().trim().min(2).max(200),
  category: z.enum([
    'OFFICIAL_PDF',
    'HANDOUT_PDF',
    'THEORY_AUDIO',
    'PRACTICAL_AUDIO',
    'STARTER_ZIP',
    'GUIDE_IMAGE',
    'CHECKLIST_ITEM',
  ]),
  fileName: z.string().trim().min(1).max(240),
  mimeType: z.string().trim().min(3).max(120).default('application/pdf'),
  fileSizeBytes: z.coerce.number().int().min(0).max(2_000_000_000).default(0),
  versionTag: z.string().trim().max(40).nullable().optional(),
  isActive: z.boolean().default(true),
  storageKey: z.string().trim().max(300).nullable().optional(),
  notes: z.string().trim().max(2000).nullable().optional(),
});

export const UpdateAdminResourceBodySchema = z.object({
  title: z.string().trim().min(2).max(200).optional(),
  subjectCode: z.string().trim().max(40).nullable().optional(),
  taskNumber: z.coerce.number().int().min(1).max(5).nullable().optional(),
  versionTag: z.string().trim().max(40).nullable().optional(),
  isActive: z.boolean().optional(),
  storageKey: z.string().trim().max(300).nullable().optional(),
  notes: z.string().trim().max(2000).nullable().optional(),
});

export const SandboxPreviewFileItemSchema = z.object({
  path: z.string().trim().min(1).max(240),
  content: z.string().max(2_500_000),
  encoding: z.enum(['utf8', 'base64']).default('utf8'),
});

export const SandboxPreviewBodySchema = z.object({
  entryFile: z.string().trim().min(1).max(240).optional(),
  files: z.array(SandboxPreviewFileItemSchema).min(1).max(150),
});

export const SandboxPreviewIdParamSchema = z.object({
  previewId: z.string().regex(/^[a-f0-9]{24,64}$/, '無效的沙盒預覽識別碼'),
});
