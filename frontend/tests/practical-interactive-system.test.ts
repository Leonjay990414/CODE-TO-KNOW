import { describe, expect, it } from 'vitest';
import {
  findEntryHtmlPath,
  isHtmlFilePath,
  resolveRelativePosixRef,
} from '../src/utils/htmlPreviewUtils';

describe('ZHIQ Interactive Code Sandbox Utilities', () => {
  it('resolves safe relative references cleanly', () => {
    expect(isHtmlFilePath('index.html')).toBe(true);
    expect(findEntryHtmlPath(['styles.css', 'index.html'])).toBe('index.html');
    const safeRef = resolveRelativePosixRef('pages/intro.html', '../assets/app.css');
    expect(safeRef.path).toBe('assets/app.css');
  });
});
