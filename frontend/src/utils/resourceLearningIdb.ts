/**
 * IndexedDB 訪客學習紀錄暫存引擎（支援畫筆/螢光筆/文字標註、個人筆記、書籤、閱讀頁數與術科檢核清單）
 * - 未登入訪客：資料僅寫入本機瀏覽器 IndexedDB（並降級備援 localStorage）。
 * - 登入後：可由前端提示一鍵合併至 PostgreSQL 雲端帳號（只補齊空白，不覆蓋既有雲端紀錄）。
 */

export interface PdfAnnotationStroke {
  id: string;
  tool: 'pen' | 'highlighter' | 'text' | 'arrow';
  color: string;
  size: number;
  points?: Array<{ x: number; y: number }>;
  text?: string;
  x?: number;
  y?: number;
  createdAt?: string;
}

export interface LocalRecentPdfEntry {
  assetKey: string;
  title: string;
  fileName: string;
  lastPage: number;
  totalPages: number;
  zoomScale: number;
  fitMode: 'FIT_WIDTH' | 'FIT_PAGE' | 'CUSTOM';
  updatedAt: string;
}

export interface LocalUploadedPdfDraft {
  assetKey: string;
  title: string;
  fileName: string;
  fileSizeBytes: number;
  bytes: ArrayBuffer;
  updatedAt: string;
}

export interface LocalResourceAnnotation {
  key: string; // `${assetKey}::${pageNumber}`
  assetKey: string;
  pageNumber: number;
  annotationsJson: PdfAnnotationStroke[];
  personalNote: string | null;
  readingPage: number;
  bookmarked: boolean;
  updatedAt: string;
}

export interface LocalPracticalChecklistItem {
  key: string; // `${taskNumber}::${itemKey}`
  taskNumber: number;
  itemKey: string;
  isChecked: boolean;
  note: string | null;
  updatedAt: string;
}

const DB_NAME = 'code_to_know_resources_v1';
const DB_VERSION = 2;
const STORE_ANNOTATIONS = 'annotations';
const STORE_CHECKLISTS = 'checklists';
const STORE_RECENT_PDFS = 'recent_pdfs';
const STORE_LOCAL_PDF_BLOBS = 'local_pdf_blobs';
const FALLBACK_STORAGE_KEY = 'ctk_guest_resources_fallback_v1';

interface FallbackStorePayload {
  annotations: Record<string, LocalResourceAnnotation>;
  checklists: Record<string, LocalPracticalChecklistItem>;
}

function readFallbackStore(): FallbackStorePayload {
  try {
    const raw = window.localStorage.getItem(FALLBACK_STORAGE_KEY);
    if (!raw) return { annotations: {}, checklists: {} };
    const parsed = JSON.parse(raw) as Partial<FallbackStorePayload>;
    return {
      annotations: parsed.annotations || {},
      checklists: parsed.checklists || {},
    };
  } catch {
    return { annotations: {}, checklists: {} };
  }
}

function writeFallbackStore(data: FallbackStorePayload): void {
  try {
    window.localStorage.setItem(FALLBACK_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors
  }
}

function openDatabase(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window) || !window.indexedDB) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_ANNOTATIONS)) {
          db.createObjectStore(STORE_ANNOTATIONS, { keyPath: 'key' });
        }
        if (!db.objectStoreNames.contains(STORE_CHECKLISTS)) {
          db.createObjectStore(STORE_CHECKLISTS, { keyPath: 'key' });
        }
        if (!db.objectStoreNames.contains(STORE_RECENT_PDFS)) {
          db.createObjectStore(STORE_RECENT_PDFS, { keyPath: 'assetKey' });
        }
        if (!db.objectStoreNames.contains(STORE_LOCAL_PDF_BLOBS)) {
          db.createObjectStore(STORE_LOCAL_PDF_BLOBS, { keyPath: 'assetKey' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function getAllFromStore<T>(storeName: string): Promise<T[] | null> {
  const db = await openDatabase();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(storeName, 'readonly');
      const store = tx.objectStore(storeName);
      const req = store.getAll();
      req.onsuccess = () => {
        db.close();
        resolve((req.result as T[]) || []);
      };
      req.onerror = () => {
        db.close();
        resolve(null);
      };
    } catch {
      db.close();
      resolve(null);
    }
  });
}

async function putInStore<T>(storeName: string, value: T): Promise<boolean> {
  const db = await openDatabase();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      store.put(value);
      tx.oncomplete = () => {
        db.close();
        resolve(true);
      };
      tx.onerror = () => {
        db.close();
        resolve(false);
      };
    } catch {
      db.close();
      resolve(false);
    }
  });
}

async function deleteKeysFromStore(storeName: string, keys: string[]): Promise<boolean> {
  if (keys.length === 0) return true;
  const db = await openDatabase();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      for (const k of keys) {
        store.delete(k);
      }
      tx.oncomplete = () => {
        db.close();
        resolve(true);
      };
      tx.onerror = () => {
        db.close();
        resolve(false);
      };
    } catch {
      db.close();
      resolve(false);
    }
  });
}

export async function listGuestAnnotations(): Promise<LocalResourceAnnotation[]> {
  const idbRows = await getAllFromStore<LocalResourceAnnotation>(STORE_ANNOTATIONS);
  if (idbRows !== null) return idbRows;
  const fb = readFallbackStore();
  return Object.values(fb.annotations);
}

export async function saveGuestAnnotation(
  input: Omit<LocalResourceAnnotation, 'key' | 'updatedAt'>
): Promise<LocalResourceAnnotation> {
  const record: LocalResourceAnnotation = {
    ...input,
    key: `${input.assetKey}::${input.pageNumber}`,
    updatedAt: new Date().toISOString(),
  };

  // Mirror to fallback store synchronously so fast reloads never drop guest changes
  const fb = readFallbackStore();
  fb.annotations[record.key] = record;
  writeFallbackStore(fb);

  await putInStore(STORE_ANNOTATIONS, record);
  return record;
}

export async function deleteGuestAnnotationPage(assetKey: string, pageNumber: number): Promise<void> {
  const key = `${assetKey}::${pageNumber}`;
  const fb = readFallbackStore();
  if (fb.annotations[key]) {
    delete fb.annotations[key];
    writeFallbackStore(fb);
  }
  await deleteKeysFromStore(STORE_ANNOTATIONS, [key]);
}

export async function clearGuestAnnotationsForAsset(assetKey: string): Promise<void> {
  const all = await listGuestAnnotations();
  const keysToDelete = all.filter((a) => a.assetKey === assetKey).map((a) => a.key);
  const fb = readFallbackStore();
  for (const k of Object.keys(fb.annotations)) {
    if (fb.annotations[k].assetKey === assetKey) {
      delete fb.annotations[k];
    }
  }
  writeFallbackStore(fb);
  await deleteKeysFromStore(STORE_ANNOTATIONS, keysToDelete);
}

export async function listGuestChecklistItems(
  taskNumber?: number
): Promise<LocalPracticalChecklistItem[]> {
  const idbRows = await getAllFromStore<LocalPracticalChecklistItem>(STORE_CHECKLISTS);
  const rows = idbRows !== null ? idbRows : Object.values(readFallbackStore().checklists);
  if (typeof taskNumber === 'number') {
    return rows.filter((r) => r.taskNumber === taskNumber);
  }
  return rows;
}

export async function saveGuestChecklistItem(
  input: Omit<LocalPracticalChecklistItem, 'key' | 'updatedAt'>
): Promise<LocalPracticalChecklistItem> {
  const record: LocalPracticalChecklistItem = {
    ...input,
    key: `${input.taskNumber}::${input.itemKey}`,
    updatedAt: new Date().toISOString(),
  };

  const fb = readFallbackStore();
  fb.checklists[record.key] = record;
  writeFallbackStore(fb);

  await putInStore(STORE_CHECKLISTS, record);
  return record;
}

export async function exportAllGuestState(): Promise<{
  annotations: LocalResourceAnnotation[];
  checklists: LocalPracticalChecklistItem[];
}> {
  const [annotations, checklists] = await Promise.all([
    listGuestAnnotations(),
    listGuestChecklistItems(),
  ]);
  return { annotations, checklists };
}

export async function clearAllGuestState(): Promise<void> {
  const { annotations, checklists } = await exportAllGuestState();
  writeFallbackStore({ annotations: {}, checklists: {} });
  await Promise.all([
    deleteKeysFromStore(
      STORE_ANNOTATIONS,
      annotations.map((a) => a.key)
    ),
    deleteKeysFromStore(
      STORE_CHECKLISTS,
      checklists.map((c) => c.key)
    ),
  ]);
}

export async function listRecentPdfs(): Promise<LocalRecentPdfEntry[]> {
  const rows = await getAllFromStore<LocalRecentPdfEntry>(STORE_RECENT_PDFS);
  if (!rows) return [];
  return rows.sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
}

export async function saveRecentPdfProgress(entry: Omit<LocalRecentPdfEntry, 'updatedAt'>): Promise<void> {
  await putInStore<LocalRecentPdfEntry>(STORE_RECENT_PDFS, {
    ...entry,
    updatedAt: new Date().toISOString(),
  });
}

export async function saveGuestUploadedPdfBlob(draft: Omit<LocalUploadedPdfDraft, 'updatedAt'>): Promise<boolean> {
  return putInStore<LocalUploadedPdfDraft>(STORE_LOCAL_PDF_BLOBS, {
    ...draft,
    updatedAt: new Date().toISOString(),
  });
}

export async function listGuestUploadedPdfBlobs(): Promise<LocalUploadedPdfDraft[]> {
  const rows = await getAllFromStore<LocalUploadedPdfDraft>(STORE_LOCAL_PDF_BLOBS);
  return (rows || []).sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
}

export async function getGuestUploadedPdfBlob(assetKey: string): Promise<LocalUploadedPdfDraft | null> {
  const all = await listGuestUploadedPdfBlobs();
  return all.find((x) => x.assetKey === assetKey) || null;
}

export async function deleteGuestUploadedPdfBlob(assetKey: string): Promise<void> {
  await deleteKeysFromStore(STORE_LOCAL_PDF_BLOBS, [assetKey]);
}
