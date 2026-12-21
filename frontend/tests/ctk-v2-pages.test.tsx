import React from 'react';
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { AuthProvider } from '../src/context/AuthContext';
import { NavigationProvider } from '../src/context/NavigationContext';
import { MockExamPage } from '../src/pages/public/MockExamPage';
import { AICoachPage } from '../src/pages/public/AICoachPage';
import { UserGuidePage } from '../src/pages/public/UserGuidePage';

describe('ZHIQ Core Public Pages (MockExam, AICoach, UserGuide)', () => {
  it('renders MockExamPage, AICoachPage, and UserGuidePage without legacy 17300 crashes', () => {
    const html = renderToStaticMarkup(
      <AuthProvider>
        <NavigationProvider>
          <MockExamPage />
          <AICoachPage />
          <UserGuidePage />
        </NavigationProvider>
      </AuthProvider>
    );
    expect(html).toContain('知趣');
    expect(html).not.toContain('17300 網頁設計丙級');
  });
});
