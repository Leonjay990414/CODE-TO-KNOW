import React from 'react';
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { AuthProvider } from '../src/context/AuthContext';
import { NavigationProvider } from '../src/context/NavigationContext';
import { AiChatCenterPage } from '../src/pages/public/AiChatCenterPage';

describe('ZHIQ AI Chat Center Page (Frontend)', () => {
  it('renders AiChatCenterPage cleanly and requires login before accessing private chat history', () => {
    const html = renderToStaticMarkup(
      <AuthProvider>
        <NavigationProvider>
          <AiChatCenterPage />
        </NavigationProvider>
      </AuthProvider>
    );

    expect(html).toContain('ZHIQ 多模型 AI 聊天中心');
    expect(html).toContain('請先登入 ZHIQ 帳號');
    expect(html).not.toContain('AIza');
  });
});
