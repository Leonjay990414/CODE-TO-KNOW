import { z } from 'zod';

export const PdfLinkParamsSchema = z.object({
  id: z.string().min(1).max(200),
});

export const PdfQuestionQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(2000).optional(),
  version: z.coerce.number().int().min(1).max(1000).optional(),
  status: z.enum(['ALL', 'VERIFIED', 'NEEDS_REVIEW', 'UNMATCHED', 'REJECTED']).optional(),
});

export const CreatePdfQuestionLinkSchema = z.object({
  pdfResourceId: z.string().min(1).max(200),
  questionId: z.string().max(120).nullable().optional(),
  questionKey: z.string().min(1).max(120),
  officialNumber: z.coerce.number().int().min(1).max(9999).nullable().optional(),
  pageNumber: z.coerce.number().int().min(1).max(2000),
  x: z.coerce.number().min(0).max(1),
  y: z.coerce.number().min(0).max(1),
  width: z.coerce.number().min(0.01).max(1),
  height: z.coerce.number().min(0.01).max(1),
  coordinateSystem: z.string().max(64).default('NORMALIZED_TOP_LEFT_V1'),
  pdfVersion: z.coerce.number().int().min(1).max(1000).optional(),
  textExcerpt: z.string().max(1000).nullable().optional(),
  linkType: z.enum(['QUESTION_REGION', 'EXPLANATION_REF', 'PRACTICAL_SPEC']).default('QUESTION_REGION'),
  matchMethod: z.enum(['MANUAL', 'TEXT_LAYER_AUTO', 'OCR_AUTO']).default('MANUAL'),
  confidence: z.coerce.number().min(0).max(1).default(1),
  verificationStatus: z.enum(['VERIFIED', 'NEEDS_REVIEW', 'UNMATCHED', 'REJECTED']).default('VERIFIED'),
  sourceLabel: z.string().max(240).nullable().optional(),
});

export const UpdatePdfQuestionLinkSchema = z.object({
  questionId: z.string().max(120).nullable().optional(),
  questionKey: z.string().min(1).max(120).optional(),
  officialNumber: z.coerce.number().int().min(1).max(9999).nullable().optional(),
  pageNumber: z.coerce.number().int().min(1).max(2000).optional(),
  x: z.coerce.number().min(0).max(1).optional(),
  y: z.coerce.number().min(0).max(1).optional(),
  width: z.coerce.number().min(0.01).max(1).optional(),
  height: z.coerce.number().min(0.01).max(1).optional(),
  textExcerpt: z.string().max(1000).nullable().optional(),
  linkType: z.enum(['QUESTION_REGION', 'EXPLANATION_REF', 'PRACTICAL_SPEC']).optional(),
  verificationStatus: z.enum(['VERIFIED', 'NEEDS_REVIEW', 'UNMATCHED', 'REJECTED']).optional(),
  sourceLabel: z.string().max(240).nullable().optional(),
});

export const BatchConfirmLinksSchema = z.object({
  linkIds: z.array(z.string().uuid()).min(1).max(500),
  action: z.enum(['VERIFY', 'REJECT', 'NEEDS_REVIEW']),
});

export const BumpPdfVersionSchema = z.object({
  versionTag: z.string().min(1).max(80).optional(),
  notes: z.string().max(500).optional(),
});

export const SearchQuestionsForLinkSchema = z.object({
  q: z.string().max(200).optional(),
  subjectCode: z.string().max(40).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(30),
});

export const UpsertPdfBookmarkSchema = z.object({
  assetKey: z.string().min(1).max(200),
  pageNumber: z.coerce.number().int().min(1).max(2000),
  label: z.string().max(160).nullable().optional(),
});

export const DeletePdfBookmarkParamsSchema = z.object({
  assetKey: z.string().min(1).max(200),
  pageNumber: z.coerce.number().int().min(1).max(2000),
});

export const UpsertPdfProgressSchema = z.object({
  assetKey: z.string().min(1).max(200),
  lastPage: z.coerce.number().int().min(1).max(2000),
  totalPages: z.coerce.number().int().min(0).max(2000).default(0),
  zoomScale: z.coerce.number().min(0.25).max(4.0).default(1.0),
  fitMode: z.enum(['FIT_WIDTH', 'FIT_PAGE', 'CUSTOM']).default('FIT_WIDTH'),
});

export const UploadPdfQuerySchema = z.object({
  title: z.string().max(180).optional(),
  domain: z.enum(['USER_UPLOAD', 'TEACHER', 'PRACTICAL', 'THEORY']).default('USER_UPLOAD'),
  visibility: z.enum(['PRIVATE', 'AUTHENTICATED', 'PUBLIC']).default('PRIVATE'),
  subjectCode: z.string().max(40).optional(),
  taskNumber: z.coerce.number().int().min(1).max(5).optional(),
});
