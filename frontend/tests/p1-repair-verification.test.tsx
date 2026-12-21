import React from 'react';
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { AuthProvider } from '../src/context/AuthContext';
import { NavigationProvider } from '../src/context/NavigationContext';
import { AICoachPage } from '../src/pages/public/AICoachPage';
import { SystemOpsDashboardPage } from '../src/pages/system-ops/SystemOpsDashboardPage';
import { Footer } from '../src/components/Footer';

describe('ZHIQ Core Routes & SystemOps Verification', () => {
  it('renders AICoachPage, SystemOpsDashboardPage, and Footer cleanly', () => {
    const html = renderToStaticMarkup(
      <AuthProvider>
        <NavigationProvider>
          <AICoachPage />
          <SystemOpsDashboardPage />
          <Footer />
        </NavigationProvider>
      </AuthProvider>
    );
    expect(html).toContain('知趣');
    expect(html).toContain('ZHIQ');
  });
});
