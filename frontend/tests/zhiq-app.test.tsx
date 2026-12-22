import fs from 'node:fs';
import path from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import App from '../src/app/App';

describe('知趣 ZHIQ Soft Light Liquid Glass Frontend Suite', () => {
  it('renders ZHIQ brand, tagline, and primary navigation', () => {
    const html = renderToStaticMarkup(<App />);
    expect(html).toContain('知趣');
    expect(html).toContain('ZHIQ');
    expect(html).toContain('問題有去處');
    expect(html).toContain('題庫中心');
    expect(html).toContain('AI 學習助理');
    expect(html).toContain('知識地圖');
  });

  it('uses Soft Light Liquid Glass tokens and respects prefers-reduced-motion', () => {
    const tokens = fs.readFileSync(path.resolve(__dirname, '../src/styles/tokens.css'), 'utf8');
    const globalCss = fs.readFileSync(path.resolve(__dirname, '../src/styles/global.css'), 'utf8');
    expect(tokens).toContain('color-scheme: light;');
    expect(tokens).toContain('--bg-primary: #F7F9FB;');
    expect(tokens).toContain('--brand-sky: #B9D8E8;');
    expect(tokens).toContain('--brand-lavender: #EAE6F7;');
    expect(tokens).toContain('--brand-mint: #DFF1E8;');
    expect(globalCss).toContain('prefers-reduced-motion: reduce');
    expect(globalCss).toContain('@supports not (backdrop-filter: blur(14px))');
  });
});
