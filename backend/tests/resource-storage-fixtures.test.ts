import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it, expect, afterEach } from 'vitest';
import {
  ensureResourceStorageFixtures,
  getResourceStorageFixtureDefinitions,
} from './helpers/resource-storage-fixtures.js';

describe('Resource Storage Fixtures Helper Safety & Isolation', () => {
  const tempRoots: string[] = [];

  function makeTempRoot(): string {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ctk-fixture-test-'));
    tempRoots.push(dir);
    return dir;
  }

  afterEach(() => {
    for (const dir of tempRoots.splice(0, tempRoots.length)) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('provisions deterministic audio and PDF fixtures in an empty directory without polluting pre-existing roots', () => {
    const tempRoot = makeTempRoot();
    const handle = ensureResourceStorageFixtures(tempRoot);
    const definitions = getResourceStorageFixtureDefinitions();

    expect(handle.createdFiles).toHaveLength(definitions.length);
    for (const [relPath] of definitions) {
      const fullPath = path.join(tempRoot, relPath);
      expect(fs.existsSync(fullPath)).toBe(true);
      const header = fs.readFileSync(fullPath).subarray(0, 4).toString('ascii');
      if (relPath.endsWith('.mp3')) {
        expect(header.startsWith('ID3')).toBe(true);
      } else if (relPath.endsWith('.pdf')) {
        expect(header).toBe('%PDF');
      }
    }

    handle.cleanup();
    for (const [relPath] of definitions) {
      expect(fs.existsSync(path.join(tempRoot, relPath))).toBe(false);
    }
  });

  it('is idempotent and never overwrites or deletes pre-existing local media files', () => {
    const tempRoot = makeTempRoot();
    const existingAudio = path.join(tempRoot, 'audio', 'theory', '900060A19-web.mp3');
    fs.mkdirSync(path.dirname(existingAudio), { recursive: true });
    const sentinel = Buffer.from('REAL-DEVELOPER-AUDIO-SENTINEL-DO-NOT-TOUCH');
    fs.writeFileSync(existingAudio, sentinel);

    const first = ensureResourceStorageFixtures(tempRoot);
    expect(first.createdFiles).not.toContain(existingAudio);
    expect(fs.readFileSync(existingAudio).equals(sentinel)).toBe(true);

    // Calling again on already provisioned directory succeeds with 0 new files created
    const second = ensureResourceStorageFixtures(tempRoot);
    expect(second.createdFiles).toHaveLength(0);

    second.cleanup();
    first.cleanup();

    // Real developer file stays 100% intact after fixture cleanup
    expect(fs.existsSync(existingAudio)).toBe(true);
    expect(fs.readFileSync(existingAudio).equals(sentinel)).toBe(true);
  });

  it('rejects path traversal and non-file conflicts with explicit error messages', () => {
    const tempRoot = makeTempRoot();

    expect(() =>
      ensureResourceStorageFixtures(tempRoot, [['../outside-root.mp3', Buffer.from('ID3')]])
    ).toThrow(/Unsafe resource fixture path/);

    expect(() =>
      ensureResourceStorageFixtures(tempRoot, [['/abs/evil.pdf', Buffer.from('%PDF')]])
    ).toThrow(/Unsafe resource fixture path/);

    const dirConflict = path.join(tempRoot, 'pdfs', 'theory', '173003A17.pdf');
    fs.mkdirSync(dirConflict, { recursive: true });
    expect(() => ensureResourceStorageFixtures(tempRoot)).toThrow(
      /Resource fixture path is not a regular file/
    );
  });
});
