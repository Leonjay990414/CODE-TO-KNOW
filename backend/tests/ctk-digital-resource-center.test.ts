import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

describe('ZHIQ Digital Resource Center UI & Naming Integrity', () => {
  it('verifies ResourceCenterHubPage and PdfViewerPanel exist without legacy 17300 T-group labels', () => {
    const hubPath = path.resolve(process.cwd(), '../frontend/src/pages/public/ResourceCenterHubPage.tsx');
    const viewerPath = path.resolve(process.cwd(), '../frontend/src/components/resources/PdfViewerPanel.tsx');
    expect(fs.existsSync(hubPath)).toBe(true);
    expect(fs.existsSync(viewerPath)).toBe(true);

    const hubSrc = fs.readFileSync(hubPath, 'utf8');
    expect(hubSrc).not.toContain('網頁設計丙級 17300 完整數位教材與簽核中心');
  });
});
