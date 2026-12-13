import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
export const DEFAULT_RESOURCE_STORAGE_ROOT = path.join(REPO_ROOT, 'tmp', 'ctk-storage-bundle');

export interface ResourceStorageFixtureHandle {
  storageRoot: string;
  createdFiles: string[];
  createdDirs: string[];
  cleanup: () => void;
}

export function getResourceStorageFixtureDefinitions(): Array<[string, Buffer]> {
  const audioFiles = [
    'audio/theory/900060A19-web.mp3',
    'audio/theory/900070A18-web.mp3',
    'audio/theory/900080A15-web.mp3',
    'audio/theory/900090A12-web.mp3',
    'audio/practical/park-web.mp3',
    'audio/practical/0401-web.mp3',
    'audio/practical/0501-web.mp3',
  ];

  const audioFixture = Buffer.concat([
    Buffer.from([0x49, 0x44, 0x33, 0x04, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00]),
    Buffer.alloc(4096),
  ]);
  const pdfFixture = Buffer.from(
    '%PDF-1.4\n% CODE TO KNOW offline integration fixture\n1 0 obj << /Type /Catalog >> endobj\n%%EOF\n',
    'ascii'
  );

  return [
    ...audioFiles.map((rel): [string, Buffer] => [rel, audioFixture]),
    ['pdfs/theory/173003A17.pdf', pdfFixture],
    ['pdfs/handouts/task-1-part-1.pdf', pdfFixture],
  ];
}

function resolveSafeFixtureTarget(resolvedRoot: string, relativePath: string): string {
  if (!relativePath || relativePath.includes('\0')) {
    throw new Error(`Unsafe resource fixture path: ${relativePath}`);
  }
  const normalizedSlashes = relativePath.replace(/\\/g, '/');
  if (path.posix.isAbsolute(normalizedSlashes) || path.win32.isAbsolute(relativePath)) {
    throw new Error(`Unsafe resource fixture path (absolute path forbidden): ${relativePath}`);
  }
  const target = path.resolve(resolvedRoot, relativePath);
  if (!target.startsWith(resolvedRoot + path.sep)) {
    throw new Error(`Unsafe resource fixture path (escapes storage root): ${relativePath}`);
  }
  return target;
}

function ensureDirTrackingCreated(
  dirPath: string,
  stopBoundary: string,
  createdDirs: string[]
): void {
  if (fs.existsSync(dirPath)) {
    if (!fs.statSync(dirPath).isDirectory()) {
      throw new Error(`Resource fixture directory conflicts with existing file: ${dirPath}`);
    }
    return;
  }
  const parent = path.dirname(dirPath);
  if (parent !== dirPath && dirPath !== stopBoundary) {
    ensureDirTrackingCreated(parent, stopBoundary, createdDirs);
  }
  try {
    fs.mkdirSync(dirPath);
    createdDirs.push(dirPath);
  } catch (err) {
    const code = (err as NodeJS.ErrnoException)?.code;
    if (code === 'EEXIST' && fs.existsSync(dirPath) && fs.statSync(dirPath).isDirectory()) {
      return;
    }
    throw err;
  }
}

/**
 * Creates small deterministic storage files for offline integration tests.
 *
 * The real exam PDFs/audio and generated storage bundle are intentionally excluded
 * from Git. Tests must not depend on a developer's private source-material folders
 * or on the Windows-only WinRT transcoding pipeline.
 *
 * Existing local files are never overwritten and never removed during cleanup().
 */
export function ensureResourceStorageFixtures(
  storageRoot: string = DEFAULT_RESOURCE_STORAGE_ROOT,
  fixtures: Array<[string, Buffer]> = getResourceStorageFixtureDefinitions()
): ResourceStorageFixtureHandle {
  const resolvedRoot = path.resolve(storageRoot);
  // Stop recursive creation boundary one level above resolvedRoot (e.g. REPO_ROOT for REPO_ROOT/tmp/ctk-storage-bundle)
  const stopBoundary = path.dirname(path.dirname(resolvedRoot));
  const createdFiles: string[] = [];
  const createdDirs: string[] = [];

  for (const [relativePath, contents] of fixtures) {
    const target = resolveSafeFixtureTarget(resolvedRoot, relativePath);
    ensureDirTrackingCreated(path.dirname(target), stopBoundary, createdDirs);

    if (!fs.existsSync(target)) {
      try {
        fs.writeFileSync(target, contents, { flag: 'wx' });
        createdFiles.push(target);
      } catch (err) {
        const code = (err as NodeJS.ErrnoException)?.code;
        if (code === 'EEXIST' && fs.existsSync(target) && fs.statSync(target).isFile()) {
          continue;
        }
        throw err;
      }
    } else if (!fs.statSync(target).isFile()) {
      throw new Error(`Resource fixture path is not a regular file: ${relativePath}`);
    }
  }

  return {
    storageRoot: resolvedRoot,
    createdFiles,
    createdDirs,
    cleanup: () => {
      for (const filePath of [...createdFiles].reverse()) {
        if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
          fs.unlinkSync(filePath);
        }
      }
      for (const dirPath of [...createdDirs].reverse()) {
        if (fs.existsSync(dirPath) && fs.readdirSync(dirPath).length === 0) {
          fs.rmdirSync(dirPath);
        }
      }
    },
  };
}
