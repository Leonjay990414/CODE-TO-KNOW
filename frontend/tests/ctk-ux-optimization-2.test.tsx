import React from 'react';
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { AuthProvider } from '../src/context/AuthContext';
import { NavigationProvider } from '../src/context/NavigationContext';
import { ToastProvider } from '../src/components/common/ToastProvider';
import { TeacherDashboardPage } from '../src/pages/public/TeacherDashboardPage';
import { GenericQuestionBankWorkspace } from '../src/components/generic/GenericQuestionBankWorkspace';

describe('ZHIQ UX Optimization: Generic Workspace & Teacher Console', () => {
  it('renders GenericQuestionBankWorkspace and TeacherDashboardPage safely', () => {
    const html = renderToStaticMarkup(
      <AuthProvider>
        <NavigationProvider>
          <ToastProvider>
            <GenericQuestionBankWorkspace />
            <TeacherDashboardPage />
          </ToastProvider>
        </NavigationProvider>
      </AuthProvider>
    );
    expect(html).toContain('多格式教材匯入與 AI 智慧題庫工作區');
    expect(html).not.toContain('17300');
  });
});
