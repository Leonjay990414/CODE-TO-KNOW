import { describe, expect, it } from 'vitest';
import { parseMaterialBuffer } from '../src/modules/materials/material-parser.js';

describe('ZHIQ Material HTML Sanitization & Sandbox Safety', () => {
  it('strips inline script/style blocks from HTML materials cleanly', () => {
    const html = Buffer.from('<html><script>alert(1)</script><style>body{}</style><body><h1>ZHIQ</h1></body></html>', 'utf8');
    const res = parseMaterialBuffer(html, 'lesson.html');
    expect(res.detectedFormat).toBe('HTML');
    expect(res.parseStatus).toBe('PARSED');
    expect(res.extractedText).toContain('ZHIQ');
    expect(res.extractedText).not.toContain('alert(1)');
  });
});
