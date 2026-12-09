import { PRACTICAL_ANSWER_GROUP_SPECS } from '../data/practicalAnswerCatalog';
import { isDemoMode, resourceApi, resolveResourceUrl } from '../services/api';
import { isHtmlFilePath, isImageFilePath, isTextCodeFilePath, findEntryHtmlPath } from './htmlPreviewUtils';
import type { VirtualFile, VirtualProject } from './practicalSandboxEngine';
import { guessVirtualFileType } from './practicalSandboxEngine';

export interface OriginalImageAsset {
  path: string;
  name: string;
  url: string;
  sizeBytes?: number;
}

export interface AuthenticOriginalBundle {
  project: VirtualProject;
  previewOriginMode: 'api' | 'static-mirror';
  imageAssets: OriginalImageAsset[];
  filePreviewUrls: Record<string, string>;
  buildPreviewUrl: (relPath: string) => string;
}

const STATIC_ORIGINAL_FILE_MANIFEST: Record<number, string[]> = {
  1: [
    'index.html',
    'main.html',
    'css/style.css',
    'guitar_event.html',
    'guitar_history.html',
    'guitar_learning.html',
    'images/0101.jpg',
    'images/0104.png',
    'images/logo.png',
    'images/menu1.png',
    'images/menu2.png',
  ],
  2: [
    'index.html',
    'results/main.html',
    'results/health.html',
    'results/health_css.html',
    'results/baseball.html',
    'results/basketball.html',
    'results/swimming.html',
    'results/msgboard.html',
    'results/reference.html',
    'others/jquery-2.1.4.min.js',
    'others/0201.txt',
    'others/0202.txt',
    'others/0203.txt',
    'others/0204.txt',
    'others/0205.txt',
    'others/0206.txt',
    'others/0207.txt',
    'others/0208.txt',
    'images/0201.png',
    'images/0202A.png',
    'images/0202B.png',
    'images/0203A.png',
    'images/0203B.png',
    'images/0204A.png',
    'images/0204B.png',
    'images/0205A.png',
    'images/0205B.png',
    'images/0206.png',
    'images/0207.png',
    'images/logo.png',
  ],
  3: [
    'index.html',
    'others/main.html',
    'park/yangmingshan.html',
    'park/sheipa.html',
    'others/0301.txt',
    'others/park.mp3',
    'images/national_park.jpg',
    'images/park0301.jpg',
    'images/park0302.jpg',
    'images/park0303.jpg',
    'images/park0304.jpg',
    'images/park0305.jpg',
    'images/park0306.jpg',
    'images/park0307.gif',
    'images/park0307.jpg',
    'images/park0308.jpg',
    'images/park0309.jpg',
    'images/park0310.jpg',
    'images/park0311.jpg',
    'images/park0312.jpg',
    'images/park0313.jpg',
    'images/park0314.jpg',
  ],
  4: [
    'index.html',
    'main.html',
    'results/purchase.html',
    'results/message.html',
    'results/leather1.html',
    'results/leather2.html',
    'music/0401.mp3',
    'images/0401.jpg',
    'images/0402.jpg',
    'images/0403.jpg',
    'images/0404.jpg',
    'images/0405.jpg',
    'images/0406.jpg',
    'images/0407.jpg',
    'images/0408.jpg',
    'images/0409.jpg',
  ],
  5: [
    'index.html',
    'main.html',
    'album5/album5.html',
    'jquery-2.1.4.min.js',
    'music/0501.mp3',
    'album5/0510a.gif',
    'album5/0511a.jpg',
    'album5/0521a.jpg',
    'album5/0531a.jpg',
    'album5/0541a.jpg',
    'album5/0551a.jpg',
    'images/0501b.gif',
    'images/0501r.gif',
    'images/0502b.gif',
    'images/0502r.gif',
    'images/0503b.gif',
    'images/0503r.gif',
    'images/0504b.gif',
    'images/0504r.gif',
    'images/0505b.gif',
    'images/0505r.gif',
    'images/0506b.gif',
    'images/0506r.gif',
    'images/0507.jpg',
    'images/0508.gif',
    'images/0509.jpg',
    'images/0511.jpg',
    'images/0521.jpg',
    'images/0531.jpg',
    'images/0541.jpg',
    'images/0551.jpg',
    'images/0552.jpg',
    'images/0553.jpg',
    'images/0554.jpg',
    'images/0555.jpg',
  ],
};

function encodeRelPath(relPath: string): string {
  return relPath
    .replace(/^\/+/, '')
    .split('/')
    .map((seg) => encodeURIComponent(seg))
    .join('/');
}

function sortFilePathsForDisplay(paths: string[]): string[] {
  const rank = (p: string): number => {
    const low = p.toLowerCase();
    if (low === 'index.html' || low === 'index.htm') return 0;
    if (low === 'main.html' || low.endsWith('/main.html')) return 1;
    if (isHtmlFilePath(low)) return 2;
    if (low.endsWith('.css')) return 3;
    if (low.endsWith('.js')) return 4;
    if (low.endsWith('.txt')) return 5;
    if (isImageFilePath(low)) return 6;
    return 7;
  };
  return [...paths].sort((a, b) => {
    const rDiff = rank(a) - rank(b);
    if (rDiff !== 0) return rDiff;
    return a.localeCompare(b);
  });
}

function isRenderOrSpaFallback(contentType: string | null, body: string): boolean {
  const ct = (contentType || '').toLowerCase();
  if (!ct.includes('text/html')) return true;
  if (body.includes('<div id="root">')) return true;
  if (/INCOMING HTTP REQUEST DETECTED|SERVICE WAKING UP|RENDER\.COM/i.test(body)) return true;
  return false;
}

async function probeApiOriginalPreview(taskNumber: number, entryFile: string): Promise<boolean> {
  if (isDemoMode || typeof fetch !== 'function') return false;
  const probeUrl = resolveResourceUrl(`/api/resources/preview/original/${taskNumber}/${encodeRelPath(entryFile)}`);
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? window.setTimeout(() => controller.abort(), 3500) : null;
  try {
    const resp = await fetch(probeUrl, { method: 'GET', cache: 'no-store', signal: controller?.signal });
    if (!resp.ok) return false;
    const html = await resp.text();
    return !isRenderOrSpaFallback(resp.headers.get('content-type'), html);
  } catch {
    return false;
  } finally {
    if (timer) window.clearTimeout(timer);
  }
}

export async function loadAuthenticOriginalBundle(taskNumber: number): Promise<AuthenticOriginalBundle> {
  const spec = PRACTICAL_ANSWER_GROUP_SPECS[taskNumber] || PRACTICAL_ANSWER_GROUP_SPECS[1];
  const staticBase = `./practical/10430${taskNumber}/answer`;
  const makeStaticUrl = (rel: string) => `${staticBase}/${encodeRelPath(rel)}`;
  const makeApiUrl = (rel: string) =>
    resolveResourceUrl(`/api/resources/preview/original/${taskNumber}/${encodeRelPath(rel)}`);

  let previewOriginMode: 'api' | 'static-mirror' = 'static-mirror';
  const files: Record<string, VirtualFile> = {};
  const filePreviewUrls: Record<string, string> = {};
  const imageAssets: OriginalImageAsset[] = [];

  if (!isDemoMode) {
    try {
      const [bundleRes, apiPreviewAlive] = await Promise.all([
        resourceApi.getPublicPracticalCode(taskNumber, 'original'),
        probeApiOriginalPreview(taskNumber, spec.entryFile),
      ]);

      if (bundleRes.success && bundleRes.data?.files?.length) {
        previewOriginMode = apiPreviewAlive ? 'api' : 'static-mirror';
        const sortedItems = sortFilePathsForDisplay(bundleRes.data.files.map((f) => f.path));
        const byPath = new Map(bundleRes.data.files.map((f) => [f.path, f]));

        for (const relPath of sortedItems) {
          const item = byPath.get(relPath);
          if (!item) continue;
          const url = previewOriginMode === 'api' ? resolveResourceUrl(item.previewUrl) : makeStaticUrl(relPath);
          filePreviewUrls[relPath] = url;

          const vType = guessVirtualFileType(relPath);
          files[relPath] = {
            name: relPath.split('/').pop() || relPath,
            path: relPath,
            type: vType,
            content: item.isCode
              ? item.content || ''
              : isImageFilePath(relPath)
                ? url
                : `/* 二進位媒體資源：${relPath} (${item.sizeBytes} bytes) */`,
            encoding: 'utf8',
            isEntry: /^index\.html?$/i.test(relPath),
            readOnly: true,
          };

          if (isImageFilePath(relPath)) {
            imageAssets.push({
              path: relPath,
              name: relPath.split('/').pop() || relPath,
              url,
              sizeBytes: item.sizeBytes,
            });
          }
        }

        const entryPath = findEntryHtmlPath(Object.keys(files), spec.entryFile);
        return {
          project: {
            taskId: taskNumber,
            taskTitle: `${spec.groupLabel}：${spec.title} (10430${taskNumber})`,
            defaultEntryPath: entryPath,
            files,
          },
          previewOriginMode,
          imageAssets,
          filePreviewUrls,
          buildPreviewUrl: (rel: string) => filePreviewUrls[rel] || (previewOriginMode === 'api' ? makeApiUrl(rel) : makeStaticUrl(rel)),
        };
      }
    } catch {
      // Gracefully fall back to static mirror below
    }
  }

  // Static-mirror fallback: loads exact unmodified files from ./practical/10430{n}/answer/
  const fallbackPaths = sortFilePathsForDisplay(STATIC_ORIGINAL_FILE_MANIFEST[taskNumber] || []);
  const textPaths = fallbackPaths.filter((p) => isTextCodeFilePath(p) && !isImageFilePath(p));

  const fetchedTexts = await Promise.all(
    textPaths.map(async (relPath) => {
      try {
        const resp = await fetch(makeStaticUrl(relPath), { cache: 'no-store' });
        if (!resp.ok) return { relPath, content: null as string | null };
        const txt = await resp.text();
        if (isHtmlFilePath(relPath) && txt.includes('<div id="root">')) {
          return { relPath, content: null as string | null };
        }
        return { relPath, content: txt };
      } catch {
        return { relPath, content: null as string | null };
      }
    })
  );

  const textMap = new Map<string, string>();
  for (const item of fetchedTexts) {
    if (item.content !== null) {
      textMap.set(item.relPath, item.content);
    }
  }

  for (const relPath of fallbackPaths) {
    const url = makeStaticUrl(relPath);
    filePreviewUrls[relPath] = url;
    const vType = guessVirtualFileType(relPath);
    const loadedText = textMap.get(relPath);

    if (isTextCodeFilePath(relPath) && !isImageFilePath(relPath) && loadedText === undefined) {
      // Skip unfetchable file cleanly; entry check below will raise clear error if critical file is missing
      continue;
    }

    files[relPath] = {
      name: relPath.split('/').pop() || relPath,
      path: relPath,
      type: vType,
      content:
        loadedText !== undefined
          ? loadedText
          : isImageFilePath(relPath)
            ? url
            : `/* 媒體資源：${relPath} */`,
      encoding: 'utf8',
      isEntry: /^index\.html?$/i.test(relPath),
      readOnly: true,
    };

    if (isImageFilePath(relPath)) {
      imageAssets.push({
        path: relPath,
        name: relPath.split('/').pop() || relPath,
        url,
      });
    }
  }

  if (Object.keys(files).length === 0) {
    throw new Error(`無法載入題組 ${taskNumber}（10430${taskNumber}）的原始 HTML 檔案與素材，請確認後端或靜態資源路徑。`);
  }

  const entryPath = findEntryHtmlPath(Object.keys(files), spec.entryFile);
  return {
    project: {
      taskId: taskNumber,
      taskTitle: `${spec.groupLabel}：${spec.title} (10430${taskNumber})`,
      defaultEntryPath: entryPath,
      files,
    },
    previewOriginMode: 'static-mirror',
    imageAssets,
    filePreviewUrls,
    buildPreviewUrl: (rel: string) => filePreviewUrls[rel] || makeStaticUrl(rel),
  };
}
