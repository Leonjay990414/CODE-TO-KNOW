/**
 * Shared HTML Preview & Multi-Folder Relative Path Resolution Utilities
 * Supports both .html and .htm extensions and strict null-origin iframe isolation.
 */

export const HTML_PREVIEW_SANDBOX_ATTR = 'allow-scripts allow-forms allow-modals allow-popups allow-downloads';

export function isHtmlFilePath(filePath: string | null | undefined): boolean {
  if (!filePath) return false;
  const clean = filePath.split('?')[0].split('#')[0].trim().toLowerCase();
  return clean.endsWith('.html') || clean.endsWith('.htm');
}

export function isCssFilePath(filePath: string | null | undefined): boolean {
  if (!filePath) return false;
  return filePath.split('?')[0].split('#')[0].trim().toLowerCase().endsWith('.css');
}

export function isJsFilePath(filePath: string | null | undefined): boolean {
  if (!filePath) return false;
  return filePath.split('?')[0].split('#')[0].trim().toLowerCase().endsWith('.js');
}

export function isImageFilePath(filePath: string | null | undefined): boolean {
  if (!filePath) return false;
  const lower = filePath.split('?')[0].split('#')[0].trim().toLowerCase();
  return (
    lower.endsWith('.png') ||
    lower.endsWith('.jpg') ||
    lower.endsWith('.jpeg') ||
    lower.endsWith('.gif') ||
    lower.endsWith('.webp') ||
    lower.endsWith('.svg') ||
    lower.endsWith('.bmp') ||
    lower.endsWith('.ico')
  );
}

export function isTextCodeFilePath(filePath: string | null | undefined): boolean {
  if (!filePath) return false;
  const lower = filePath.split('?')[0].split('#')[0].trim().toLowerCase();
  return (
    lower.endsWith('.html') ||
    lower.endsWith('.htm') ||
    lower.endsWith('.css') ||
    lower.endsWith('.js') ||
    lower.endsWith('.txt') ||
    lower.endsWith('.json') ||
    lower.endsWith('.svg') ||
    lower.endsWith('.md')
  );
}

/**
 * Finds the best HTML entry file across project paths.
 * Priority: explicit preferred HTML/HTM -> root index.html -> root index.htm
 * -> shortest nested *\/index.html or *\/index.htm -> first HTML/HTM file.
 */
export function findEntryHtmlPath(paths: string[], preferred?: string): string {
  const cleanPaths = paths.filter((p) => typeof p === 'string' && p.trim().length > 0);
  if (preferred && isHtmlFilePath(preferred)) {
    const exactPref = cleanPaths.find((p) => p.toLowerCase() === preferred.toLowerCase());
    if (exactPref) return exactPref;
  }

  const lowerMap = new Map<string, string>();
  for (const p of cleanPaths) {
    lowerMap.set(p.toLowerCase(), p);
  }

  if (lowerMap.has('index.html')) return lowerMap.get('index.html')!;
  if (lowerMap.has('index.htm')) return lowerMap.get('index.htm')!;

  const htmlFiles = cleanPaths.filter((p) => isHtmlFilePath(p));
  const nestedIndex = htmlFiles
    .filter((p) => /(?:^|\/)index\.html?$/i.test(p))
    .sort((a, b) => a.length - b.length)[0];
  if (nestedIndex) return nestedIndex;

  return htmlFiles[0] || cleanPaths[0] || 'index.html';
}

export interface ResolvedRelativeRef {
  path: string;
  query: string;
  hash: string;
  isExternal: boolean;
}

/**
 * Resolves a relative href/src URL against the directory of baseFilePath using POSIX semantics.
 * Preserves nested folders such as "pages/sub/info.htm" + "../css/main.css" -> "pages/css/main.css".
 */
export function resolveRelativePosixRef(baseFilePath: string, rawRef: string): ResolvedRelativeRef {
  const trimmed = (rawRef || '').trim();
  if (
    !trimmed ||
    trimmed.startsWith('#') ||
    /^(?:https?:|mailto:|tel:|data:|blob:|javascript:)/i.test(trimmed)
  ) {
    return {
      path: '',
      query: '',
      hash: trimmed.startsWith('#') ? trimmed : '',
      isExternal: !trimmed.startsWith('#'),
    };
  }

  const hashIdx = trimmed.indexOf('#');
  const hash = hashIdx >= 0 ? trimmed.slice(hashIdx) : '';
  const withoutHash = hashIdx >= 0 ? trimmed.slice(0, hashIdx) : trimmed;

  const queryIdx = withoutHash.indexOf('?');
  const query = queryIdx >= 0 ? withoutHash.slice(queryIdx) : '';
  const rawPath = (queryIdx >= 0 ? withoutHash.slice(0, queryIdx) : withoutHash).replace(/\\/g, '/');

  if (!rawPath) {
    return { path: baseFilePath, query, hash, isExternal: false };
  }

  const isRootRelative = rawPath.startsWith('/');
  const baseNormalized = (baseFilePath || '').replace(/\\/g, '/').replace(/^\/+/, '');
  const baseParts = baseNormalized.includes('/') ? baseNormalized.split('/').slice(0, -1) : [];
  const stack = isRootRelative ? [] : [...baseParts];

  for (const seg of rawPath.split('/')) {
    if (!seg || seg === '.') continue;
    if (seg === '..') {
      if (stack.length > 0) stack.pop();
    } else {
      stack.push(seg);
    }
  }

  return {
    path: stack.join('/'),
    query,
    hash,
    isExternal: false,
  };
}

const PREVIEW_SCROLL_SAFETY_STYLE = `<style data-ctk-preview-scroll="1">
html, body {
  overflow: auto !important;
  max-width: none !important;
  max-height: none !important;
  -webkit-overflow-scrolling: touch;
  touch-action: pan-x pan-y;
}
</style>`;

/**
 * Ensures sandboxed preview HTML documents always allow vertical and horizontal
 * scrolling on the document root (preventing rules like `* { overflow: hidden }`
 * in 17300 answer stylesheets from locking iframe scroll), while preserving all
 * internal layout element overflow rules untouched.
 */
export function injectScrollablePreviewSafetyStyle(html: string): string {
  if (!html || html.includes('data-ctk-preview-scroll="1"')) {
    return html;
  }
  if (/<\/head>/i.test(html)) {
    return html.replace(/<\/head>/i, `${PREVIEW_SCROLL_SAFETY_STYLE}</head>`);
  }
  if (/<body\b[^>]*>/i.test(html)) {
    return html.replace(/<body\b[^>]*>/i, (match) => `${match}${PREVIEW_SCROLL_SAFETY_STYLE}`);
  }
  return `${PREVIEW_SCROLL_SAFETY_STYLE}${html}`;
}
