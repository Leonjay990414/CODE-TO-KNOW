import { Router, Request, Response } from 'express';
import { authenticate } from '../../middleware/authenticate.js';
import { requireRoles } from '../../middleware/authorize.js';
import {
  getGoogleIntegrationsStatus,
  SheetImportRowInput,
  validateSheetImportRows,
} from './google-integration.service.js';

export const googleIntegrationRoutes = Router();

/**
 * GET /api/integrations/google/status
 * 僅限 ADMIN / SYSTEM_OPERATOR 檢視，不回傳任何秘密值，未授權服務一律標示 NEEDS_USER_ACTION。
 */
googleIntegrationRoutes.get(
  '/status',
  authenticate,
  requireRoles(['ADMIN', 'SYSTEM_OPERATOR']),
  (_req: Request, res: Response) => {
    const status = getGoogleIntegrationsStatus();
    res.json({
      success: true,
      data: status,
    });
  }
);

/**
 * POST /api/integrations/google/sheets/validate-preview
 * 需登入；僅執行格式驗證、錯誤列回報與重複檢查，不會直接寫入正式題庫。
 */
googleIntegrationRoutes.post(
  '/sheets/validate-preview',
  authenticate,
  (req: Request, res: Response) => {
    const rawRows = Array.isArray(req.body?.rows) ? (req.body.rows as SheetImportRowInput[]) : null;
    if (!rawRows) {
      res.status(400).json({
        success: false,
        error: {
          code: 'INVALID_PAYLOAD',
          message: '請提供 rows 陣列以進行題庫匯入驗證預覽。',
        },
      });
      return;
    }

    const result = validateSheetImportRows(rawRows);
    res.json({
      success: true,
      data: result,
    });
  }
);
