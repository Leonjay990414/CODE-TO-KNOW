import fs from 'node:fs';
import { Readable } from 'node:stream';
import { Request, Response, NextFunction } from 'express';
import { AppError, NotFoundError } from '../../utils/errors.js';
import { detectActualMimeType, resourceService } from './resource.service.js';

/**
 * Parse an RFC 9110 single-range byte header (supports `bytes=start-end`, `bytes=start-`,
 * and suffix ranges `bytes=-suffixLength`). Returns `null` when invalid/unsatisfiable.
 */
export function parseByteRangeHeader(
  rangeHeader: string,
  totalBytes: number
): { start: number; end: number } | null {
  if (!Number.isFinite(totalBytes) || totalBytes <= 0) return null;
  const match = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader.trim());
  if (!match) return null;
  const [, startRaw, endRaw] = match;
  if (!startRaw && !endRaw) return null;

  if (!startRaw && endRaw) {
    const suffixLength = Number(endRaw);
    if (!Number.isInteger(suffixLength) || suffixLength <= 0) return null;
    const start = Math.max(0, totalBytes - suffixLength);
    return { start, end: totalBytes - 1 };
  }

  const start = Number(startRaw);
  const end = endRaw ? Math.min(totalBytes - 1, Number(endRaw)) : totalBytes - 1;
  if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || start > end || start >= totalBytes) {
    return null;
  }
  return { start, end };
}
import {
  CreateAdminResourceInput,
  resourceSyncService,
  UpdateAdminResourceInput,
  UpsertAnnotationInput,
  UpsertChecklistInput,
} from './resource-sync.service.js';
import { adminExtendedService } from '../admin/admin-extended.service.js';

const PREVIEW_SCROLL_STYLE =
  '<style data-ctk-preview-scroll="1">html,body{overflow:auto!important;max-width:none!important;max-height:none!important;-webkit-overflow-scrolling:touch;touch-action:pan-x pan-y;}</style>';

/**
 * Injects a root-only overflow safety rule into HTML preview responses so stylesheets
 * such as `* { overflow: hidden; }` never prevent iframe bidirectional scrolling,
 * without mutating original textbook or student files.
 */
function injectHtmlScrollSafetyBuffer(input: Buffer | string): Buffer {
  let htmlText = typeof input === 'string' ? input : input.toString('utf-8');
  if (!htmlText.includes('data-ctk-preview-scroll="1"')) {
    if (/<\/head>/i.test(htmlText)) {
      htmlText = htmlText.replace(/<\/head>/i, `${PREVIEW_SCROLL_STYLE}</head>`);
    } else if (/<body\b[^>]*>/i.test(htmlText)) {
      htmlText = htmlText.replace(/<body\b[^>]*>/i, (m) => `${m}${PREVIEW_SCROLL_STYLE}`);
    } else {
      htmlText = `${PREVIEW_SCROLL_STYLE}${htmlText}`;
    }
  }
  return Buffer.from(htmlText, 'utf-8');
}

export class ResourceController {
  async getCatalog(req: Request, res: Response, next: NextFunction) {
    try {
      const includeFiles = (req.query as { includeFiles?: boolean }).includeFiles === true;
      const data = await resourceService.getCatalog(includeFiles);
      return res.status(200).json({ success: true, data });
    } catch (err) {
      return next(err);
    }
  }

  async getPracticalCode(req: Request, res: Response, next: NextFunction) {
    try {
      const taskNumber = Number(req.params.taskNumber);
      const rawEdition = String(req.query.edition || 'teaching');
      const edition = (
        rawEdition === 'original' || rawEdition === 'answer' ? rawEdition : 'teaching'
      ) as 'answer' | 'original' | 'teaching';
      const data = resourceService.getPracticalCodeBundle(taskNumber, edition);
      return res.status(200).json({ success: true, data });
    } catch (err) {
      return next(err);
    }
  }

  async streamPreview(req: Request, res: Response, next: NextFunction) {
    try {
      const rawEdition = req.params.edition;
      const edition = (
        rawEdition === 'original' || rawEdition === 'answer' ? rawEdition : 'teaching'
      ) as 'answer' | 'original' | 'teaching';
      const taskNumber = Number(req.params.taskNumber);
      const rawWild = (req.params as Record<string, string | undefined>)[0];
      const prefixPattern = /^\/preview\/(?:answer|original|teaching)\/\d+(?:\/(.*))?$/;
      const pathMatch = prefixPattern.exec(req.path);
      const subPath = rawWild || (pathMatch && pathMatch[1] ? decodeURIComponent(pathMatch[1]) : '') || 'index.html';
      const resolved = resourceService.resolvePreviewFile(edition, taskNumber, subPath);

      // Strict sandbox isolation: preview HTML executes in opaque `null` origin
      // with zero access to platform cookies, storage, DOM, or authenticated APIs.
      // Meanwhile, allow cross-origin resource loading & framing ONLY for these public read-only
      // preview assets so opaque `null`-origin preview documents can load their own CSS/images/sub-iframes.
      res.setHeader(
        'Content-Security-Policy',
        'sandbox allow-scripts allow-forms allow-modals allow-popups allow-downloads'
      );
      res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
      res.removeHeader('X-Frame-Options');
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Referrer-Policy', 'no-referrer');
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('Content-Type', resolved.mimeType);
      res.setHeader('Accept-Ranges', 'bytes');

      const rangeHeader = req.headers.range;
      if (rangeHeader) {
        const parsedRange = parseByteRangeHeader(rangeHeader, resolved.fileSizeBytes);
        if (!parsedRange) {
          res.setHeader('Content-Range', `bytes */${resolved.fileSizeBytes}`);
          return res.status(416).end();
        }
        const { start, end } = parsedRange;
        res.status(206);
        res.setHeader('Content-Range', `bytes ${start}-${end}/${resolved.fileSizeBytes}`);
        res.setHeader('Content-Length', String(end - start + 1));
        if (req.method === 'HEAD') return res.end();
        const stream = fs.createReadStream(resolved.absPath, { start, end });
        res.on('close', () => stream.destroy());
        return stream.pipe(res);
      }

      if (resolved.mimeType.startsWith('text/html') && !rangeHeader) {
        const buf = injectHtmlScrollSafetyBuffer(fs.readFileSync(resolved.absPath, 'utf-8'));
        res.setHeader('Content-Length', String(buf.byteLength));
        if (req.method === 'HEAD') return res.end();
        return res.send(buf);
      }

      res.setHeader('Content-Length', String(resolved.fileSizeBytes));
      if (req.method === 'HEAD') return res.end();
      const stream = fs.createReadStream(resolved.absPath);
      res.on('close', () => stream.destroy());
      return stream.pipe(res);
    } catch (err) {
      return next(err);
    }
  }

  async streamAsset(req: Request, res: Response, next: NextFunction) {
    try {
      const assetKey = req.params.assetKey;
      const forceDownload = req.query.download === '1' || req.query.download === 'true';
      const isAudioKey = assetKey.includes('audio');
      const action = forceDownload
        ? assetKey.includes('b13')
          ? 'DOWNLOAD_B13'
          : isAudioKey
            ? 'DOWNLOAD_AUDIO'
            : 'DOWNLOAD_STARTER'
        : isAudioKey
          ? 'STREAM_AUDIO'
          : 'VIEW_PDF';

      const result = await resourceService.resolveAssetForStream(
        assetKey,
        req.user?.id,
        action,
        req.ip,
        req.get('user-agent')
      );

      res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
      res.setHeader(
        'Access-Control-Expose-Headers',
        'Content-Range, Content-Length, Accept-Ranges, Content-Type, Content-Disposition'
      );

      const contentType = result.asset.mimeType;
      const isAttachment =
        forceDownload ||
        contentType === 'application/zip' ||
        contentType === 'application/x-7z-compressed';
      const encodedName = encodeURIComponent(result.asset.fileName);
      const disposition = `${isAttachment ? 'attachment' : 'inline'}; filename*=UTF-8''${encodedName}`;
      const rangeHeader = req.headers.range;

      if (result.signedUrl) {
        if (req.headers.accept?.includes('application/json') && req.query.mode === 'url') {
          return res.status(200).json({ success: true, data: { signedUrl: result.signedUrl, asset: result.asset } });
        }

        if (rangeHeader && !/^bytes=(?:\d+-\d*|\d*-\d+)$/.test(rangeHeader.trim())) {
          return res.status(416).end();
        }

        const abortController = new AbortController();
        res.on('close', () => {
          if (!res.writableEnded) {
            abortController.abort();
          }
        });

        const upstream = await fetch(result.signedUrl, {
          method: req.method === 'HEAD' ? 'HEAD' : 'GET',
          headers: rangeHeader ? { Range: rangeHeader.trim() } : undefined,
          signal: abortController.signal,
        });

        if (upstream.status === 416) {
          const upstreamRange = upstream.headers.get('content-range');
          if (upstreamRange) res.setHeader('Content-Range', upstreamRange);
          return res.status(416).end();
        }

        if (!upstream.ok && upstream.status !== 206) {
          if (upstream.status === 404 || upstream.status === 400) {
            throw new NotFoundError(
              '雲端儲存桶找不到此資源檔案，請確認教材音訊資產已上傳同步',
              'RESOURCE_STORAGE_OBJECT_MISSING'
            );
          }
          if (upstream.status === 401 || upstream.status === 403) {
            throw new NotFoundError(
              '遠端儲存桶存取簽章已過期或權限不足，請重新整理後再試',
              'RESOURCE_SIGNED_URL_INVALID'
            );
          }
          throw new AppError(
            502,
            '遠端儲存桶暫時無法回應串流請求，請稍後再試',
            'RESOURCE_UPSTREAM_UNAVAILABLE'
          );
        }

        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('Cache-Control', 'no-store');
        res.setHeader('Content-Type', contentType || upstream.headers.get('content-type') || 'application/octet-stream');
        res.setHeader('Accept-Ranges', upstream.headers.get('accept-ranges') || 'bytes');
        res.setHeader('Content-Disposition', disposition);

        const upstreamContentRange = upstream.headers.get('content-range');
        if (upstreamContentRange) res.setHeader('Content-Range', upstreamContentRange);
        const upstreamContentLength = upstream.headers.get('content-length');
        if (upstreamContentLength) res.setHeader('Content-Length', upstreamContentLength);

        res.status(upstream.status === 206 ? 206 : 200);
        if (req.method === 'HEAD' || !upstream.body) {
          return res.end();
        }

        const nodeStream = Readable.fromWeb(upstream.body as any);
        res.on('close', () => {
          nodeStream.destroy();
        });
        nodeStream.on('error', () => {
          if (!res.headersSent) {
            res.status(502).end();
          } else {
            res.end();
          }
        });
        return nodeStream.pipe(res);
      }

      const absPath = result.localAbsPath!;
      const total = fs.statSync(absPath).size;
      const detectedMime = detectActualMimeType(absPath);
      const effectiveLocalContentType =
        detectedMime === 'application/pdf' || detectedMime.startsWith('audio/')
          ? detectedMime
          : contentType;

      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'private, max-age=300');
      res.setHeader('Content-Type', effectiveLocalContentType);
      res.setHeader('Accept-Ranges', 'bytes');
      res.setHeader('Content-Disposition', disposition);

      if (rangeHeader) {
        const parsedRange = parseByteRangeHeader(rangeHeader, total);
        if (!parsedRange) {
          return res.status(416).setHeader('Content-Range', `bytes */${total}`).end();
        }
        const { start, end } = parsedRange;
        res.status(206);
        res.setHeader('Content-Range', `bytes ${start}-${end}/${total}`);
        res.setHeader('Content-Length', String(end - start + 1));
        if (req.method === 'HEAD') return res.end();
        const stream = fs.createReadStream(absPath, { start, end });
        res.on('close', () => stream.destroy());
        return stream.pipe(res);
      }

      res.setHeader('Content-Length', String(total));
      if (req.method === 'HEAD') return res.end();
      const stream = fs.createReadStream(absPath);
      res.on('close', () => stream.destroy());
      return stream.pipe(res);
    } catch (err) {
      return next(err);
    }
  }

  async reviewPairing(req: Request, res: Response, next: NextFunction) {
    try {
      const pairingKey = req.params.pairingKey;
      const { status, reviewNote } = req.body as {
        status: 'CONFIRMED' | 'PROBABLE' | 'UNMATCHED' | 'MANUAL_REVIEW';
        reviewNote?: string;
      };
      const updated = await resourceService.reviewPairing(
        pairingKey,
        req.user!.id,
        status,
        reviewNote,
        req.ip,
        req.get('user-agent')
      );
      return res.status(200).json({ success: true, data: updated });
    } catch (err) {
      return next(err);
    }
  }

  async getState(req: Request, res: Response, next: NextFunction) {
    try {
      const state = await resourceSyncService.getUserResourceState(req.user!.id);
      return res.status(200).json({ success: true, data: state });
    } catch (err) {
      return next(err);
    }
  }

  async upsertAnnotation(req: Request, res: Response, next: NextFunction) {
    try {
      const body = req.body as UpsertAnnotationInput;
      const saved = await resourceSyncService.upsertAnnotation(req.user!.id, body);
      return res.status(200).json({ success: true, data: saved });
    } catch (err) {
      return next(err);
    }
  }

  async clearAssetAnnotations(req: Request, res: Response, next: NextFunction) {
    try {
      const assetKey = decodeURIComponent(req.params.assetKey);
      const rawPage = req.query.pageNumber;
      const pageNumber =
        typeof rawPage === 'string' && /^\d+$/.test(rawPage) ? Number(rawPage) : undefined;
      const result = await resourceSyncService.clearAssetAnnotations(req.user!.id, assetKey, pageNumber);
      return res.status(200).json({ success: true, data: result });
    } catch (err) {
      return next(err);
    }
  }

  async upsertChecklistItem(req: Request, res: Response, next: NextFunction) {
    try {
      const body = req.body as UpsertChecklistInput;
      const saved = await resourceSyncService.upsertChecklistItem(req.user!.id, body);
      return res.status(200).json({ success: true, data: saved });
    } catch (err) {
      return next(err);
    }
  }

  async mergeGuestState(req: Request, res: Response, next: NextFunction) {
    try {
      const body = req.body as {
        annotations: UpsertAnnotationInput[];
        checklists: UpsertChecklistInput[];
      };
      const summary = await resourceSyncService.mergeGuestState(req.user!.id, body);
      return res.status(200).json({ success: true, data: summary });
    } catch (err) {
      return next(err);
    }
  }

  async listAdminResources(_req: Request, res: Response, next: NextFunction) {
    try {
      const rows = await resourceSyncService.listAdminResources();
      return res.status(200).json({ success: true, data: rows });
    } catch (err) {
      return next(err);
    }
  }

  async createAdminResource(req: Request, res: Response, next: NextFunction) {
    try {
      const body = req.body as CreateAdminResourceInput;
      const created = await resourceSyncService.createAdminResource(
        req.user!.id,
        body,
        req.ip,
        req.get('user-agent')
      );
      return res.status(201).json({ success: true, data: created });
    } catch (err) {
      return next(err);
    }
  }

  async updateAdminResource(req: Request, res: Response, next: NextFunction) {
    try {
      const body = req.body as UpdateAdminResourceInput;
      const updated = await resourceSyncService.updateAdminResource(
        req.user!.id,
        req.params.id,
        body,
        req.ip,
        req.get('user-agent')
      );
      return res.status(200).json({ success: true, data: updated });
    } catch (err) {
      return next(err);
    }
  }

  async getPublicHtmlMaterialMeta(req: Request, res: Response, next: NextFunction) {
    try {
      const slug = req.params.slug;
      const previewMode = req.query.preview === '1' || req.query.preview === 'true';
      const data = await adminExtendedService.getPublicHtmlMaterialMeta(
        slug,
        req.user ? { id: req.user.id, roles: req.user.roles } : null,
        previewMode
      );
      return res.status(200).json({ success: true, data });
    } catch (err) {
      return next(err);
    }
  }

  async streamPublicHtmlFile(req: Request, res: Response, next: NextFunction) {
    try {
      const slug = req.params.slug;
      const previewMode = req.query.preview === '1' || req.query.preview === 'true';
      const rawWild = (req.params as Record<string, string | undefined>)[0];
      const prefixPattern = /^\/html\/[^/]+(?:\/(.*))?$/;
      const pathMatch = prefixPattern.exec(req.path);
      const subPath =
        rawWild || (pathMatch && pathMatch[1] ? decodeURIComponent(pathMatch[1]) : '') || 'index.html';

      const resolved = await adminExtendedService.resolvePublicHtmlFile(
        slug,
        subPath,
        req.user ? { id: req.user.id, roles: req.user.roles } : null,
        previewMode
      );

      // Strict sandbox isolation: runs in opaque `null` origin (NO allow-same-origin),
      // so arbitrary uploaded HTML/JS cannot access admin/student cookies, localStorage, or APIs.
      res.setHeader(
        'Content-Security-Policy',
        'sandbox allow-scripts allow-forms allow-modals allow-popups'
      );
      res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
      res.removeHeader('X-Frame-Options');
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Referrer-Policy', 'no-referrer');
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('Content-Type', resolved.mimeType);
      const outBuf = resolved.mimeType.startsWith('text/html')
        ? injectHtmlScrollSafetyBuffer(resolved.buffer)
        : resolved.buffer;
      res.setHeader('Content-Length', String(outBuf.byteLength));
      return res.status(200).send(outBuf);
    } catch (err) {
      return next(err);
    }
  }

  async createSandboxPreview(req: Request, res: Response, next: NextFunction) {
    try {
      const { files, entryFile } = req.body as {
        entryFile?: string;
        files: Array<{ path: string; content: string; encoding?: 'utf8' | 'base64' }>;
      };
      const data = resourceService.registerSandboxPreview(files, entryFile);
      return res.status(201).json({ success: true, data });
    } catch (err) {
      return next(err);
    }
  }

  async redirectSandboxPreviewEntry(req: Request, res: Response, next: NextFunction) {
    try {
      const { previewId } = req.params;
      const entryPath = resourceService.resolveSandboxPreviewEntry(previewId);
      const encoded = entryPath
        .split('/')
        .map((s) => encodeURIComponent(s))
        .join('/');
      return res.redirect(302, `/api/resources/sandbox-preview/${encodeURIComponent(previewId)}/${encoded}`);
    } catch (err) {
      return next(err);
    }
  }

  async streamSandboxPreviewFile(req: Request, res: Response, next: NextFunction) {
    try {
      const { previewId } = req.params;
      const rawWild = (req.params as Record<string, string | undefined>)[0];
      const prefixPattern = /^\/sandbox-preview\/[^/]+(?:\/(.*))?$/;
      const pathMatch = prefixPattern.exec(req.path);
      const subPath = rawWild || (pathMatch && pathMatch[1] ? decodeURIComponent(pathMatch[1]) : '');
      const resolved = resourceService.resolveSandboxPreviewFile(previewId, subPath);

      // Strict null-origin CSP isolation: executing arbitrary HTML/CSS/JS has ZERO access to
      // site cookies, localStorage tokens, window.opener, or authenticated APIs.
      res.setHeader(
        'Content-Security-Policy',
        'sandbox allow-scripts allow-forms allow-modals allow-popups'
      );
      res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
      res.removeHeader('X-Frame-Options');
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Referrer-Policy', 'no-referrer');
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('Content-Type', resolved.mimeType);
      const outBuf = resolved.mimeType.startsWith('text/html')
        ? injectHtmlScrollSafetyBuffer(resolved.buffer)
        : resolved.buffer;
      res.setHeader('Content-Length', String(outBuf.byteLength));
      return res.status(200).send(outBuf);
    } catch (err) {
      return next(err);
    }
  }
}

export const resourceController = new ResourceController();
