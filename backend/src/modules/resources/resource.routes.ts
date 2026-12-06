import { Router } from 'express';
import { resourceController } from './resource.controller.js';
import { authenticate, optionalAuthenticate } from '../../middleware/authenticate.js';
import { requireRoles } from '../../middleware/authorize.js';
import { validateBody, validateParams, validateQuery } from '../../middleware/validate.js';
import {
  AssetKeyParamSchema,
  CatalogQuerySchema,
  EditionQuerySchema,
  PairingKeyParamSchema,
  PreviewParamsSchema,
  ReviewPairingBodySchema,
  TaskNumberParamSchema,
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
