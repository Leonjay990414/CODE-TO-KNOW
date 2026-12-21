import React from 'react';
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { AuthProvider } from '../src/context/AuthContext';
import { NavigationProvider } from '../src/context/NavigationContext';
import { AiImageStudioPage } from '../src/pages/public/AiImageStudioPage';

describe('ZHIQ AI Image Studio Page (Frontend)', () => {
  it('renders AiImageStudioPage cleanly without exposing any backend API keys', () => {
    const html = renderToStaticMarkup(
      <AuthProvider>
        <NavigationProvider>
          <AiImageStudioPage />
        </NavigationProvider>
      </AuthProvider>
    );

    expect(html).toContain('ZHIQ AI 圖像創作中心');
    expect(html).toContain('正在檢查 AI 圖像服務狀態');
    expect(html).not.toContain('AIza');
  });
});
