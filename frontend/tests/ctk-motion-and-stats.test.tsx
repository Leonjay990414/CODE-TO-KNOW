import React from 'react';
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { AuthProvider } from '../src/context/AuthContext';
import { NavigationProvider } from '../src/context/NavigationContext';
import { Navbar } from '../src/components/Navbar';
import { Footer } from '../src/components/Footer';
import { StatCard } from '../src/components/common';

describe('ZHIQ Motion, Stats & Layout Shell', () => {
  it('renders Navbar, Footer, and StatCard with ZHIQ brand tokens', () => {
    const html = renderToStaticMarkup(
      <AuthProvider>
        <NavigationProvider>
          <Navbar />
          <StatCard label="題庫數" value={12} />
          <Footer />
        </NavigationProvider>
      </AuthProvider>
    );
    expect(html).toContain('知趣');
    expect(html).toContain('ZHIQ');
    expect(html).toContain('問題有去處，學習更知趣。');
    expect(html).toContain('12');
  });
});
