import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate.js';
import { requireRoles } from '../../middleware/authorize.js';
import { syncController } from './sync.controller.js';

const router = Router();

router.use(authenticate, requireRoles(['PLATFORM_ADMIN', 'ADMIN']));

router.get('/status', (req, res, next) => syncController.status(req, res, next));
router.get('/outbox', (req, res, next) => syncController.outbox(req, res, next));
router.post('/inbound', (req, res, next) => syncController.processInbound(req, res, next));
router.post('/conflicts/:id/resolve', (req, res, next) => syncController.resolveConflict(req, res, next));

export const syncRoutes = router;
