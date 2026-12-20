import fs from 'node:fs';
import { NextFunction, Request, Response } from 'express';
import { pdfIntelligenceService } from './pdf-intelligence.service.js';
import { parseByteRangeHeader } from './resource.controller.js';
import { OwnershipActor } from '../../utils/ownership.js';

function getActor(req: Request): OwnershipActor | null {
  if (!req.user) return null;
  return { id: req.user.id, roles: req.user.roles };
}

export class PdfIntelligenceController {
  async listResources(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await pdfIntelligenceService.listPdfResources(getActor(req));
      return res.status(200).json({ success: true, data });
    } catch (err) {
      return next(err);
    }
  }

  async getPdfQuestions(req: Request, res: Response, next: NextFunction) {
    try {
      const id = decodeURIComponent(req.params.id);
      const q = req.query as { page?: number; version?: number; status?: string };
      const data = await pdfIntelligenceService.getQuestionsForPdfResource(id, getActor(req), {
        page: q.page ? Number(q.page) : undefined,
        version: q.version ? Number(q.version) : undefined,
        status: typeof q.status === 'string' ? q.status : undefined,
      });
      return res.status(200).json({ success: true, data });
    } catch (err) {
      return next(err);
    }
  }

  async autoDetectQuestions(req: Request, res: Response, next: NextFunction) {
    try {
      const id = decodeURIComponent(req.params.id);
      const persistAsNeedsReview = req.query.stage !== 'false';
      const data = await pdfIntelligenceService.autoDetectLinksForPdfResource(id, getActor(req)!, {
        persistAsNeedsReview,
        verifyDeterministicHighConfidence: false,
      });
      return res.status(200).json({ success: true, data });
    } catch (err) {
      return next(err);
    }
  }

  async batchConfirmLinks(req: Request, res: Response, next: NextFunction) {
    try {
      const id = decodeURIComponent(req.params.id);
      const { linkIds, action } = req.body as {
        linkIds: string[];
        action: 'VERIFY' | 'REJECT' | 'NEEDS_REVIEW';
      };
      const data = await pdfIntelligenceService.batchConfirmLinks(id, linkIds, action, getActor(req)!);
      return res.status(200).json({ success: true, data });
    } catch (err) {
      return next(err);
    }
  }

  async bumpVersion(req: Request, res: Response, next: NextFunction) {
    try {
      const id = decodeURIComponent(req.params.id);
      const { versionTag, notes } = req.body as { versionTag?: string; notes?: string };
      const data = await pdfIntelligenceService.bumpPdfVersion(id, { versionTag, notes }, getActor(req)!);
      return res.status(200).json({ success: true, data });
    } catch (err) {
      return next(err);
    }
  }

  async getQuestionPdfLinks(req: Request, res: Response, next: NextFunction) {
    try {
      const questionId = decodeURIComponent(req.params.id);
      const data = await pdfIntelligenceService.getPdfLinksForQuestion(questionId, getActor(req));
      return res.status(200).json({ success: true, data });
    } catch (err) {
      return next(err);
    }
  }

  async getLinkById(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await pdfIntelligenceService.getPdfQuestionLinkById(req.params.id, getActor(req));
      return res.status(200).json({ success: true, data });
    } catch (err) {
      return next(err);
    }
  }

  async createLink(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await pdfIntelligenceService.createPdfQuestionLink(
        req.body,
        getActor(req)!,
        req.ip,
        req.get('user-agent')
      );
      return res.status(201).json({ success: true, data });
    } catch (err) {
      return next(err);
    }
  }

  async updateLink(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await pdfIntelligenceService.updatePdfQuestionLink(
        req.params.id,
        req.body,
        getActor(req)!,
        req.ip,
        req.get('user-agent')
      );
      return res.status(200).json({ success: true, data });
    } catch (err) {
      return next(err);
    }
  }

  async deleteLink(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await pdfIntelligenceService.deletePdfQuestionLink(
        req.params.id,
        getActor(req)!,
        req.ip,
        req.get('user-agent')
      );
      return res.status(200).json({ success: true, data });
    } catch (err) {
      return next(err);
    }
  }

  async searchQuestions(req: Request, res: Response, next: NextFunction) {
    try {
      const q = typeof req.query.q === 'string' ? req.query.q : undefined;
      const subjectCode = typeof req.query.subjectCode === 'string' ? req.query.subjectCode : undefined;
      const limit = req.query.limit ? Number(req.query.limit) : 30;
      const data = pdfIntelligenceService.searchQuestionsForLinking({ q, subjectCode, limit });
      return res.status(200).json({ success: true, data });
    } catch (err) {
      return next(err);
    }
  }

  async listBookmarks(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await pdfIntelligenceService.listBookmarks(req.user!.id);
      return res.status(200).json({ success: true, data });
    } catch (err) {
      return next(err);
    }
  }

  async upsertBookmark(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await pdfIntelligenceService.upsertBookmark(req.user!.id, req.body);
      return res.status(200).json({ success: true, data });
    } catch (err) {
      return next(err);
    }
  }

  async deleteBookmark(req: Request, res: Response, next: NextFunction) {
    try {
      const assetKey = decodeURIComponent(req.params.assetKey);
      const pageNumber = Number(req.params.pageNumber);
      const data = await pdfIntelligenceService.deleteBookmark(req.user!.id, assetKey, pageNumber);
      return res.status(200).json({ success: true, data });
    } catch (err) {
      return next(err);
    }
  }

  async listProgress(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await pdfIntelligenceService.listReadingProgress(req.user!.id);
      return res.status(200).json({ success: true, data });
    } catch (err) {
      return next(err);
    }
  }

  async upsertProgress(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await pdfIntelligenceService.upsertReadingProgress(req.user!.id, req.body);
      return res.status(200).json({ success: true, data });
    } catch (err) {
      return next(err);
    }
  }

  async uploadUserPdf(req: Request, res: Response, next: NextFunction) {
    try {
      const rawFileName =
        (typeof req.query.fileName === 'string' && req.query.fileName) ||
        String(req.headers['x-file-name'] || 'uploaded-document.pdf');
      let decodedName = rawFileName;
      try {
        decodedName = decodeURIComponent(rawFileName);
      } catch {
        decodedName = rawFileName;
      }

      const buf = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
      const q = req.query as Record<string, any>;
      const data = await pdfIntelligenceService.uploadUserPdf(
        buf,
        decodedName,
        {
          title: typeof q.title === 'string' ? q.title : undefined,
          domain: typeof q.domain === 'string' ? q.domain : 'USER_UPLOAD',
          visibility: typeof q.visibility === 'string' ? q.visibility : 'PRIVATE',
          subjectCode: typeof q.subjectCode === 'string' ? q.subjectCode : undefined,
          taskNumber: q.taskNumber ? Number(q.taskNumber) : undefined,
        },
        getActor(req)!,
        req.ip,
        req.get('user-agent')
      );
      return res.status(201).json({ success: true, data });
    } catch (err) {
      return next(err);
    }
  }

  async listUploads(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await pdfIntelligenceService.listUserUploads(getActor(req)!);
      return res.status(200).json({ success: true, data });
    } catch (err) {
      return next(err);
    }
  }

  async streamUploadContent(req: Request, res: Response, next: NextFunction) {
    try {
      const id = decodeURIComponent(req.params.id);
      const forceDownload = req.query.download === '1' || req.query.download === 'true';
      const resolved = await pdfIntelligenceService.resolveUserPdfDownload(id, getActor(req));

      const total = resolved.sizeBytes;
      res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Accept-Ranges', 'bytes');
      res.setHeader(
        'Access-Control-Expose-Headers',
        'Content-Range, Content-Length, Accept-Ranges, Content-Type, Content-Disposition'
      );
      const encodedName = encodeURIComponent(resolved.fileName);
      res.setHeader(
        'Content-Disposition',
        `${forceDownload ? 'attachment' : 'inline'}; filename*=UTF-8''${encodedName}`
      );

      const rangeHeader = req.headers.range;
      if (rangeHeader) {
        const parsedRange = parseByteRangeHeader(rangeHeader, total);
        if (!parsedRange) {
          res.setHeader('Content-Range', `bytes */${total}`);
          return res.status(416).end();
        }
        const { start, end } = parsedRange;
        res.status(206);
        res.setHeader('Content-Range', `bytes ${start}-${end}/${total}`);
        res.setHeader('Content-Length', String(end - start + 1));
        if (req.method === 'HEAD') return res.end();
        const stream = fs.createReadStream(resolved.absPath, { start, end });
        res.on('close', () => stream.destroy());
        return stream.pipe(res);
      }
      res.setHeader('Content-Length', String(total));
      if (req.method === 'HEAD') return res.end();
      const stream = fs.createReadStream(resolved.absPath);
      res.on('close', () => stream.destroy());
      return stream.pipe(res);
    } catch (err) {
      return next(err);
    }
  }

  async deleteUpload(req: Request, res: Response, next: NextFunction) {
    try {
      const id = decodeURIComponent(req.params.id);
      const data = await pdfIntelligenceService.deleteUserPdf(
        id,
        getActor(req)!,
        req.ip,
        req.get('user-agent')
      );
      return res.status(200).json({ success: true, data });
    } catch (err) {
      return next(err);
    }
  }
}

export const pdfIntelligenceController = new PdfIntelligenceController();
