import express, { Router } from 'express';
import { authenticate, optionalAuthenticate } from '../../middleware/authenticate.js';
import { requireRoles } from '../../middleware/authorize.js';
import { validateBody, validateParams, validateQuery } from '../../middleware/validate.js';
import { rejectForgedOwnerFields } from '../../utils/ownership.js';
import { pdfIntelligenceController } from './pdf-intelligence.controller.js';
import {
  BatchConfirmLinksSchema,
  BumpPdfVersionSchema,
  CreatePdfQuestionLinkSchema,
  DeletePdfBookmarkParamsSchema,
  PdfLinkParamsSchema,
  PdfQuestionQuerySchema,
  SearchQuestionsForLinkSchema,
  UpdatePdfQuestionLinkSchema,
  UploadPdfQuerySchema,
  UpsertPdfBookmarkSchema,
  UpsertPdfProgressSchema,
} from './pdf-intelligence.schema.js';

export const pdfIntelligenceRoutes = Router();

// PDF Resources & TextLayer Question Detection
pdfIntelligenceRoutes.get('/pdf-resources', optionalAuthenticate, (req, res, next) =>
  pdfIntelligenceController.listResources(req, res, next)
);

pdfIntelligenceRoutes.get(
  '/pdf-resources/:id/questions',
  optionalAuthenticate,
  validateParams(PdfLinkParamsSchema),
  validateQuery(PdfQuestionQuerySchema),
  (req, res, next) => pdfIntelligenceController.getPdfQuestions(req, res, next)
);

pdfIntelligenceRoutes.post(
  '/pdf-resources/:id/auto-detect',
  authenticate,
  requireRoles(['TEACHER', 'PLATFORM_ADMIN', 'ADMIN']),
  validateParams(PdfLinkParamsSchema),
  (req, res, next) => pdfIntelligenceController.autoDetectQuestions(req, res, next)
);

pdfIntelligenceRoutes.post(
  '/pdf-resources/:id/batch-confirm',
  authenticate,
  requireRoles(['TEACHER', 'PLATFORM_ADMIN', 'ADMIN']),
  validateParams(PdfLinkParamsSchema),
  validateBody(BatchConfirmLinksSchema),
  (req, res, next) => pdfIntelligenceController.batchConfirmLinks(req, res, next)
);

pdfIntelligenceRoutes.post(
  '/pdf-resources/:id/bump-version',
  authenticate,
  requireRoles(['TEACHER', 'PLATFORM_ADMIN', 'ADMIN']),
  validateParams(PdfLinkParamsSchema),
  validateBody(BumpPdfVersionSchema),
  (req, res, next) => pdfIntelligenceController.bumpVersion(req, res, next)
);

// Reverse Question -> PDF Links (mounted cleanly ahead of /api/questions/:id in app.ts)
pdfIntelligenceRoutes.get(
  '/questions/:id/pdf-links',
  optionalAuthenticate,
  validateParams(PdfLinkParamsSchema),
  (req, res, next) => pdfIntelligenceController.getQuestionPdfLinks(req, res, next)
);

// Individual Bidirectional Link CRUD
pdfIntelligenceRoutes.get(
  '/pdf-question-links/:id',
  optionalAuthenticate,
  validateParams(PdfLinkParamsSchema),
  (req, res, next) => pdfIntelligenceController.getLinkById(req, res, next)
);

pdfIntelligenceRoutes.post(
  '/pdf-question-links',
  authenticate,
  requireRoles(['TEACHER', 'PLATFORM_ADMIN', 'ADMIN']),
  validateBody(CreatePdfQuestionLinkSchema),
  (req, res, next) => pdfIntelligenceController.createLink(req, res, next)
);

pdfIntelligenceRoutes.patch(
  '/pdf-question-links/:id',
  authenticate,
  requireRoles(['TEACHER', 'PLATFORM_ADMIN', 'ADMIN']),
  validateParams(PdfLinkParamsSchema),
  validateBody(UpdatePdfQuestionLinkSchema),
  (req, res, next) => pdfIntelligenceController.updateLink(req, res, next)
);

pdfIntelligenceRoutes.delete(
  '/pdf-question-links/:id',
  authenticate,
  requireRoles(['TEACHER', 'PLATFORM_ADMIN', 'ADMIN']),
  validateParams(PdfLinkParamsSchema),
  (req, res, next) => pdfIntelligenceController.deleteLink(req, res, next)
);

// Teacher Question Search Helper for Linking Modal
pdfIntelligenceRoutes.get(
  '/pdfs/search-questions',
  authenticate,
  requireRoles(['TEACHER', 'PLATFORM_ADMIN', 'ADMIN']),
  validateQuery(SearchQuestionsForLinkSchema),
  (req, res, next) => pdfIntelligenceController.searchQuestions(req, res, next)
);

// Authenticated Personal Bookmarks & Reading Progress
pdfIntelligenceRoutes.get('/pdfs/bookmarks', authenticate, (req, res, next) =>
  pdfIntelligenceController.listBookmarks(req, res, next)
);

pdfIntelligenceRoutes.put(
  '/pdfs/bookmarks',
  authenticate,
  rejectForgedOwnerFields(['userId']),
  validateBody(UpsertPdfBookmarkSchema),
  (req, res, next) => pdfIntelligenceController.upsertBookmark(req, res, next)
);

pdfIntelligenceRoutes.delete(
  '/pdfs/bookmarks/:assetKey/:pageNumber',
  authenticate,
  validateParams(DeletePdfBookmarkParamsSchema),
  (req, res, next) => pdfIntelligenceController.deleteBookmark(req, res, next)
);

pdfIntelligenceRoutes.get('/pdfs/progress', authenticate, (req, res, next) =>
  pdfIntelligenceController.listProgress(req, res, next)
);

pdfIntelligenceRoutes.put(
  '/pdfs/progress',
  authenticate,
  rejectForgedOwnerFields(['userId']),
  validateBody(UpsertPdfProgressSchema),
  (req, res, next) => pdfIntelligenceController.upsertProgress(req, res, next)
);

// Private User / Teacher / Admin PDF Uploads
pdfIntelligenceRoutes.get('/pdfs/uploads', authenticate, (req, res, next) =>
  pdfIntelligenceController.listUploads(req, res, next)
);

pdfIntelligenceRoutes.post(
  '/pdfs/upload',
  authenticate,
  validateQuery(UploadPdfQuerySchema),
  express.raw({ type: '*/*', limit: '26mb' }),
  (req, res, next) => pdfIntelligenceController.uploadUserPdf(req, res, next)
);

pdfIntelligenceRoutes.get(
  '/pdfs/uploads/:id/content',
  optionalAuthenticate,
  validateParams(PdfLinkParamsSchema),
  (req, res, next) => pdfIntelligenceController.streamUploadContent(req, res, next)
);

pdfIntelligenceRoutes.delete(
  '/pdfs/uploads/:id',
  authenticate,
  validateParams(PdfLinkParamsSchema),
  (req, res, next) => pdfIntelligenceController.deleteUpload(req, res, next)
);
