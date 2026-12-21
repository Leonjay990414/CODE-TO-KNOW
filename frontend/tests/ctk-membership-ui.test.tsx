import React from 'react';
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MembershipComparison } from '../src/components/MembershipComparison';
import { AuthProvider } from '../src/context/AuthContext';
import { NavigationProvider } from '../src/context/NavigationContext';
import {
  ALL_OFFICIAL_THEORY_QUESTIONS,
  getCachedDeepExplanationById,
} from '../src/data/questionBankAdapter';

describe('ZHIQ Membership Comparison & Generic Question Adapter', () => {
  it('renders MembershipComparison cleanly without legacy 17300 claims', () => {
    const html = renderToStaticMarkup(
      <AuthProvider>
        <NavigationProvider>
          <MembershipComparison />
        </NavigationProvider>
      </AuthProvider>
    );
    expect(html).not.toContain('17300');
    expect(html).not.toContain('網頁設計丙級');
  });

  it('provides deep explanation lookup safely for generic demo questions', () => {
    const first = ALL_OFFICIAL_THEORY_QUESTIONS[0];
    expect(first).toBeDefined();
    expect(getCachedDeepExplanationById(first.id)?.questionId).toBe(first.id);
    expect(first.explanation.length).toBeGreaterThan(0);
  });
});
