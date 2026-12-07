import { Router } from 'express';
import { resourceController } from './resource.controller.js';
import { authenticate, optionalAuthenticate } from '../../middleware/authenticate.js';
import { requireRoles } from '../../middleware/authorize.js';
import { validateBody, validateParams, validateQuery } from '../../middleware/validate.js';
import { rejectForgedOwnerFields } from '../../utils/ownership.js';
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
} from './resource.schema.js';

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

// Authenticated resource content streaming / range audio / PDF / ZIP / 173003B13 download
resourceRoutes.get(
  '/assets/:assetKey/content',
  authenticate,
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
    const edition = encodeURIComponent(req.params.edition);
    const taskNumber = encodeURIComponent(req.params.taskNumber);
    return res.redirect(302, `/api/resources/preview/${edition}/${taskNumber}/index.html`);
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
