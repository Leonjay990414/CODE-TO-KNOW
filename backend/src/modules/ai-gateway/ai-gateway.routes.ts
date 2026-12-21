import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { authenticate } from '../../middleware/authenticate.js';
import { aiRateLimiter } from '../../middleware/rate-limiter.js';
import { parseMaterialBuffer } from '../materials/material-parser.js';
import { aiGatewayService } from './ai-gateway.service.js';

const createSessionSchema = z.object({
  title: z.string().trim().max(120).optional(),
  mode: z.enum(['GENERAL_CHAT', 'ZHIQ_KB_QA']).optional(),
  modelId: z.string().max(120).optional(),
});

const updateSessionSchema = z.object({
  title: z.string().trim().min(1).max(120).optional(),
  archived: z.boolean().optional(),
  mode: z.enum(['GENERAL_CHAT', 'ZHIQ_KB_QA']).optional(),
  modelId: z.string().max(120).optional(),
});

const sendMessageSchema = z.object({
  content: z.string().trim().max(12000).optional(),
  modelId: z.string().max(120).optional(),
  mode: z.enum(['GENERAL_CHAT', 'ZHIQ_KB_QA']).optional(),
  regenerate: z.boolean().optional(),
  stream: z.boolean().optional(),
  attachmentName: z.string().max(200).optional(),
  attachmentText: z.string().max(20000).optional(),
});

export const aiGatewayRoutes = Router();

aiGatewayRoutes.get('/models', authenticate, async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const snapshot = await aiGatewayService.getModelsAndStatuses();
    res.json({ success: true, data: snapshot });
  } catch (err) {
    next(err);
  }
});

aiGatewayRoutes.get('/sessions', authenticate, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : undefined;
    const includeArchived = req.query.archived === 'true';
    const sessions = await aiGatewayService.listSessions(req.user!.id, {
      search,
      includeArchived,
    });
    res.json({ success: true, data: { sessions } });
  } catch (err) {
    next(err);
  }
});

aiGatewayRoutes.post('/sessions', authenticate, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const parsed = createSessionSchema.parse(req.body || {});
    const session = await aiGatewayService.createSession(req.user!.id, parsed);
    res.status(201).json({ success: true, data: { session } });
  } catch (err) {
    next(err);
  }
});

aiGatewayRoutes.get('/sessions/:sessionId', authenticate, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const detail = await aiGatewayService.getSessionDetail(req.user!.id, req.params.sessionId);
    res.json({ success: true, data: detail });
  } catch (err) {
    next(err);
  }
});

aiGatewayRoutes.patch('/sessions/:sessionId', authenticate, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const parsed = updateSessionSchema.parse(req.body || {});
    const session = await aiGatewayService.updateSession(req.user!.id, req.params.sessionId, parsed);
    res.json({ success: true, data: { session } });
  } catch (err) {
    next(err);
  }
});

aiGatewayRoutes.delete('/sessions/:sessionId', authenticate, async (req: Request, res: Response, next: NextFunction) => {
  try {
    await aiGatewayService.deleteSession(req.user!.id, req.params.sessionId);
    res.json({ success: true, data: { deleted: true } });
  } catch (err) {
    next(err);
  }
});

aiGatewayRoutes.get('/sessions/:sessionId/export', authenticate, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const detail = await aiGatewayService.getSessionDetail(req.user!.id, req.params.sessionId);
    res.json({ success: true, data: detail });
  } catch (err) {
    next(err);
  }
});

const MAX_ATTACHMENT_BYTES = 700 * 1024; // Fits safely inside express.json({ limit: '1mb' })

aiGatewayRoutes.post('/attachments/parse', authenticate, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const body = z
      .object({
        fileName: z.string().trim().min(1).max(200),
        contentBase64: z.string().max(1_050_000).optional(),
        textContent: z.string().max(MAX_ATTACHMENT_BYTES).optional(),
        pdfMeta: z
          .object({
            pageCount: z.number().int().nonnegative().optional(),
            hasTextLayer: z.boolean().optional(),
            textContent: z.string().optional(),
            extractError: z.string().max(500).optional(),
          })
          .optional(),
      })
      .parse(req.body);

    const buf = body.contentBase64
      ? Buffer.from(body.contentBase64, 'base64')
      : Buffer.from(body.textContent || '', 'utf8');

    if (buf.byteLength > MAX_ATTACHMENT_BYTES) {
      res.status(413).json({
        success: false,
        error: {
          code: 'ATTACHMENT_TOO_LARGE',
          message: `附件大小超過上限（${Math.round(MAX_ATTACHMENT_BYTES / 1024)} KB），請上傳較小的檔案。`,
        },
      });
      return;
    }

    const parsed = parseMaterialBuffer(buf, body.fileName, { pdfMeta: body.pdfMeta });
    res.json({ success: true, data: parsed });
  } catch (err) {
    next(err);
  }
});

aiGatewayRoutes.post(
  '/sessions/:sessionId/messages',
  authenticate,
  aiRateLimiter,
  async (req: Request, res: Response, next: NextFunction) => {
    const abortCtrl = new AbortController();
    res.on('close', () => {
      if (!res.writableEnded) {
        abortCtrl.abort();
      }
    });

    try {
      const parsed = sendMessageSchema.parse(req.body || {});
      if (!parsed.regenerate && (!parsed.content || parsed.content.trim().length === 0)) {
        res.status(400).json({
          success: false,
          error: { code: 'EMPTY_MESSAGE', message: '請輸入訊息內容。' },
        });
        return;
      }

      if (parsed.stream) {
        res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
        res.setHeader('Cache-Control', 'no-cache');
        res.setHeader('Connection', 'keep-alive');

        const result = await aiGatewayService.sendMessage({
          userId: req.user!.id,
          sessionId: req.params.sessionId,
          ...parsed,
          signal: abortCtrl.signal,
          onChunk: (delta) => {
            if (!res.writableEnded) {
              res.write(`data: ${JSON.stringify({ type: 'delta', ...delta })}\n\n`);
            }
          },
        });
        if (!res.writableEnded) {
          res.write(`data: ${JSON.stringify({ type: 'done', ...result })}\n\n`);
          res.end();
        }
        return;
      }

      const result = await aiGatewayService.sendMessage({
        userId: req.user!.id,
        sessionId: req.params.sessionId,
        ...parsed,
        signal: abortCtrl.signal,
        onChunk: () => {},
      });
      res.status(201).json({ success: true, data: result });
    } catch (err) {
      if (res.headersSent && !res.writableEnded) {
        res.write(
          `data: ${JSON.stringify({
            type: 'error',
            message: err instanceof Error ? err.message : '生成失敗',
          })}\n\n`
        );
        res.end();
        return;
      }
      next(err);
    }
  }
);
