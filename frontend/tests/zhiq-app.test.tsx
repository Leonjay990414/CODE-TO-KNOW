import fs from 'node:fs';
import path from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import App from '../src/app/App';

describe('知趣 ZHIQ Widescreen Soft Light Liquid Glass & Logo Suite', () => {
  it('renders real /brand/zhiq-logo.png image, tagline, and Bento navigation', () => {
    const html = renderToStaticMarkup(<App />);
    expect(html).toContain('src="/brand/zhiq-logo.png"');
    expect(html).toContain('知趣');
    expect(html).toContain('ZHIQ');
    expect(html).toContain('問題有去處');
    expect(html).toContain('bento-grid');
    expect(html).toContain('AI 工作室');
  });

  it('has real public/brand/zhiq-logo.png asset and favicon metadata', () => {
    const logoPath = path.resolve(__dirname, '../public/brand/zhiq-logo.png');
    expect(fs.existsSync(logoPath)).toBe(true);
    expect(fs.statSync(logoPath).size).toBeGreaterThan(1000);

    const html = fs.readFileSync(path.resolve(__dirname, '../index.html'), 'utf8');
    expect(html).toContain('href="/brand/zhiq-logo.png"');
  });

  it('uses widescreen tokens (--page-max-width: 2400px), Soft Light Liquid Glass, and reduced-motion', () => {
    const tokens = fs.readFileSync(path.resolve(__dirname, '../src/styles/tokens.css'), 'utf8');
    const globalCss = fs.readFileSync(path.resolve(__dirname, '../src/styles/global.css'), 'utf8');
    expect(tokens).toContain('--page-max-width: 2400px;');
    expect(tokens).toContain('color-scheme: light;');
    expect(tokens).toContain('--bg-primary: #F7F9FB;');
    expect(globalCss).toContain('.bento-grid');
    expect(globalCss).toContain('prefers-reduced-motion: reduce');
    expect(globalCss).toContain('@supports not (backdrop-filter: blur(16px))');
  });
});
