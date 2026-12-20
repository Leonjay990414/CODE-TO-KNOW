import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it, beforeEach } from 'vitest';
import {
  getOfficialTaskTemplate,
  getStudentProject,
  hasSavedStudentWorkspace,
  saveStudentProject,
} from '../src/utils/practicalSandboxEngine';

const REPO_ROOT = path.resolve(process.cwd(), '..');

function extractTitle(html: string): string {
  const m = /<title>([^<]*)<\/title>/i.exec(html);
  return m ? m[1].trim() : '';
}

describe('Practical Sandbox HTML Consistency against Official References (set1..set5)', () => {
  beforeEach(() => {
    const store = new Map<string, string>();
    (globalThis as any).window = {
      localStorage: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => { store.set(k, String(v)); },
        removeItem: (k: string) => { store.delete(k); },
        clear: () => { store.clear(); },
      },
    };
  });

  for (const taskId of [1, 2, 3, 4, 5]) {
    it(`task ${taskId} (10430${taskId}) official reference index.html exists and sandbox template title matches`, () => {
      const refPath = path.join(REPO_ROOT, 'backend', 'data', 'practical-ref', 'original', `set${taskId}`, 'index.html');
      expect(fs.existsSync(refPath)).toBe(true);
      const refHtml = fs.readFileSync(refPath, 'utf8');
      expect(/^\s*<!doctype html>/i.test(refHtml)).toBe(true);
      const refTitle = extractTitle(refHtml);
      expect(refTitle.length).toBeGreaterThan(0);

      const template = getOfficialTaskTemplate(taskId);
      const tplHtml = template.files['index.html']?.content || '';
      expect(/^\s*<!doctype html>/i.test(tplHtml)).toBe(true);
      expect(extractTitle(tplHtml)).toBe(refTitle);
      expect(/<iframe[\s>]/i.test(tplHtml)).toBe(true);
    });
  }

  it('isolates student edits per task and never overwrites saved student code', () => {
    expect(hasSavedStudentWorkspace(1)).toBe(false);
    const p1 = getOfficialTaskTemplate(1);
    const customHtml = '<!DOCTYPE html><html><body>STUDENT_CUSTOM_TASK_1</body></html>';
    p1.files['index.html'] = { ...p1.files['index.html'], content: customHtml };
    expect(saveStudentProject(p1)).toBe(true);
    expect(hasSavedStudentWorkspace(1)).toBe(true);
    expect(hasSavedStudentWorkspace(2)).toBe(false);

    const reloaded1 = getStudentProject(1);
    const reloaded2 = getStudentProject(2);
    expect(reloaded1.files['index.html'].content).toContain('STUDENT_CUSTOM_TASK_1');
    expect(reloaded2.files['index.html'].content).not.toContain('STUDENT_CUSTOM_TASK_1');
  });
});
