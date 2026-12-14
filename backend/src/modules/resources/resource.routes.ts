import { Router } from 'express';
import { resourceController } from './resource.controller.js';
import { authenticate, optionalAuthenticate } from '../../middleware/authenticate.js';
import { requireRoles } from '../../middleware/authorize.js';
import { validateBody, validateParams, validateQuery } from '../../middleware/validate.js';
import { rejectForgedOwnerFields } from '../../utils/ownership.js';
import { sandboxPreviewRateLimiter } from '../../middleware/rate-limiter.js';
import {
  AdminResourceIdParamSchema,
  AssetKeyParamSchema,
  CatalogQuerySchema,
  CreateAdminResourceBodySchema,
  EditionQuerySchema,
  MergeGuestBodySchema,
  PairingKeyParamSchema,
  PreviewParamsSchema,
  ReviewPairingBodySchema,
  TaskNumberParamSchema,
  UpdateAdminResourceBodySchema,
  UpsertAnnotationBodySchema,
  UpsertChecklistBodySchema,
  SandboxPreviewBodySchema,
  SandboxPreviewIdParamSchema,
} from './resource.schema.js';
import { adminExtendedService } from '../admin/admin-extended.service.js';
import { resourceService } from './resource.service.js';

export const resourceRoutes = Router();

// Public metadata catalog (sanitized, zero secrets or OS paths)
resourceRoutes.get(
  '/catalog',
  optionalAuthenticate,
  validateQuery(CatalogQuerySchema),
  (req, res, next) => resourceController.getCatalog(req, res, next)
);

// Authenticated student/teacher/admin access to original vs teaching source bundles
resourceRoutes.get(
  '/practicals/:taskNumber/code',
  authenticate,
  validateParams(TaskNumberParamSchema),
  validateQuery(EditionQuerySchema),
  (req, res, next) => resourceController.getPracticalCode(req, res, next)
);

// Public read-only educational answer/teaching reference code bundle (no student/user/admin data)
resourceRoutes.get(
  '/practicals/:taskNumber/public-code',
  optionalAuthenticate,
  validateParams(TaskNumberParamSchema),
  validateQuery(EditionQuerySchema),
  (req, res, next) => resourceController.getPracticalCode(req, res, next)
);

// Resource content streaming / range audio / PDF / ZIP / 173003B13 download
// Service enforces authentication for STARTER_ZIP / OFFICIAL_7Z while enabling guest reading/audio on curated PDFs & paired audio
resourceRoutes.get(
  '/assets/:assetKey/content',
  (_req, res, next) => {
    // Web frontend (cross-origin in Staging/Prod) loads <audio>, PDFs, and downloads from API
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    res.setHeader(
      'Access-Control-Expose-Headers',
      'Content-Range, Content-Length, Accept-Ranges, Content-Type, Content-Disposition'
    );
    next();
  },
  optionalAuthenticate,
  validateParams(AssetKeyParamSchema),
  (req, res, next) => resourceController.streamAsset(req, res, next)
);

// Teacher / Admin audio pairing review confirmation (strict RBAC + CSRF)
resourceRoutes.patch(
  '/pairings/:pairingKey',
  authenticate,
  requireRoles(['TEACHER', 'PLATFORM_ADMIN', 'ADMIN']),
  validateParams(PairingKeyParamSchema),
  validateBody(ReviewPairingBodySchema),
  (req, res, next) => resourceController.reviewPairing(req, res, next)
);

// Strictly isolated HTML/CSS/JS preview endpoints for Original vs Corrected Teaching editions
// Uses Content-Security-Policy sandbox (without allow-same-origin) so preview runs in `null` origin.
resourceRoutes.get(
  '/preview/:edition/:taskNumber',
  validateParams(PreviewParamsSchema),
  (req, res) => {
    const rawEdition = req.params.edition;
    const resolvedEdition = (
      rawEdition === 'original' || rawEdition === 'answer' ? rawEdition : 'teaching'
    ) as 'answer' | 'original' | 'teaching';
    const taskNumberNum = Number(req.params.taskNumber);
    const entry = resourceService.resolvePreviewEntryFile(resolvedEdition, taskNumberNum);
    const edition = encodeURIComponent(req.params.edition);
    const taskNumber = encodeURIComponent(req.params.taskNumber);
    return res.redirect(302, `/api/resources/preview/${edition}/${taskNumber}/${entry}`);
  }
);

resourceRoutes.get(
  '/preview/:edition/:taskNumber/*',
  validateParams(PreviewParamsSchema),
  (req, res, next) => resourceController.streamPreview(req, res, next)
);

// Authenticated personal study sync (annotations, bookmarks, reading progress, practical checklists)
resourceRoutes.get('/state', authenticate, (req, res, next) =>
  resourceController.getState(req, res, next)
);

resourceRoutes.put(
  '/annotations',
  authenticate,
  rejectForgedOwnerFields(['userId']),
  validateBody(UpsertAnnotationBodySchema),
  (req, res, next) => resourceController.upsertAnnotation(req, res, next)
);

resourceRoutes.delete(
  '/annotations/:assetKey',
  authenticate,
  validateParams(AssetKeyParamSchema),
  (req, res, next) => resourceController.clearAssetAnnotations(req, res, next)
);

resourceRoutes.put(
  '/checklists',
  authenticate,
  rejectForgedOwnerFields(['userId']),
  validateBody(UpsertChecklistBodySchema),
  (req, res, next) => resourceController.upsertChecklistItem(req, res, next)
);

resourceRoutes.post(
  '/merge-guest',
  authenticate,
  rejectForgedOwnerFields(['userId']),
  validateBody(MergeGuestBodySchema),
  (req, res, next) => resourceController.mergeGuestState(req, res, next)
);

// Strictly ADMIN-only digital resource governance endpoints
resourceRoutes.get(
  '/admin-items',
  authenticate,
  requireRoles(['ADMIN']),
  (req, res, next) => resourceController.listAdminResources(req, res, next)
);

resourceRoutes.post(
  '/admin-items',
  authenticate,
  requireRoles(['ADMIN']),
  validateBody(CreateAdminResourceBodySchema),
  (req, res, next) => resourceController.createAdminResource(req, res, next)
);

resourceRoutes.patch(
  '/admin-items/:id',
  authenticate,
  requireRoles(['ADMIN']),
  validateParams(AdminResourceIdParamSchema),
  validateBody(UpdateAdminResourceBodySchema),
  (req, res, next) => resourceController.updateAdminResource(req, res, next)
);

// Public / Permission-Checked Isolated HTML Learning Materials (#html/:slug -> /api/resources/html/:slug/*)
// Served with strict `sandbox` CSP (without `allow-same-origin`) so HTML executes in opaque `null` origin.
resourceRoutes.get(
  '/html/:slug/meta',
  optionalAuthenticate,
  (req, res, next) => resourceController.getPublicHtmlMaterialMeta(req, res, next)
);

resourceRoutes.get(
  '/html/:slug',
  optionalAuthenticate,
  async (req, res, next) => {
    try {
      const slug = encodeURIComponent(req.params.slug);
      const previewMode = req.query.preview === '1' || req.query.preview === 'true';
      const meta = await adminExtendedService.getPublicHtmlMaterialMeta(
        req.params.slug,
        req.user ? { id: req.user.id, roles: req.user.roles } : null,
        previewMode
      );
      const entry = meta.entryFile
        .split('/')
        .map((s) => encodeURIComponent(s))
        .join('/');
      const previewQs = req.query.preview ? `?preview=${encodeURIComponent(String(req.query.preview))}` : '';
      return res.redirect(302, `/api/resources/html/${slug}/${entry}${previewQs}`);
    } catch (err) {
      return next(err);
    }
  }
);

resourceRoutes.get(
  '/html/:slug/*',
  optionalAuthenticate,
  (req, res, next) => resourceController.streamPublicHtmlFile(req, res, next)
);

// Ephemeral null-origin CSP-isolated sandbox preview (supports index.html, index.htm, CSS, JS, images, nested folders)
resourceRoutes.post(
  '/sandbox-preview',
  sandboxPreviewRateLimiter,
  validateBody(SandboxPreviewBodySchema),
  (req, res, next) => resourceController.createSandboxPreview(req, res, next)
);

resourceRoutes.get(
  '/sandbox-preview/:previewId',
  validateParams(SandboxPreviewIdParamSchema),
  (req, res, next) => resourceController.redirectSandboxPreviewEntry(req, res, next)
);

resourceRoutes.get(
  '/sandbox-preview/:previewId/*',
  validateParams(SandboxPreviewIdParamSchema),
  (req, res, next) => resourceController.streamSandboxPreviewFile(req, res, next)
);
