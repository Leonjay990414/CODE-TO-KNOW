import React from 'react';
import fs from 'node:fs';
import path from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { AuthProvider } from '../src/context/AuthContext';
import { NavigationProvider } from '../src/context/NavigationContext';
import { ToastProvider } from '../src/components/common/ToastProvider';
import { PracticalHomePage } from '../src/pages/student/practical/PracticalHomePage';
import { PracticalLearningPage } from '../src/pages/public/PracticalLearningPage';
import { TeacherDashboardPage } from '../src/pages/public/TeacherDashboardPage';
import { MockExamPage } from '../src/pages/public/MockExamPage';
import {
  DEFAULT_TEACHER_LAYOUT_PREFS,
  getTeacherLayoutPrefs,
  saveTeacherLayoutPrefs,
  resetTeacherLayoutPrefs,
  areTeacherLayoutPrefsEqual,
} from '../src/utils/teacherLayoutStorage';
import {
  drawMockExamQuestions,
  createMockExamSession,
  evaluateMockExam,
} from '../src/utils/mockExamStorage';

const storageBacking: Record<string, string> = {};
const sessionBacking: Record<string, string> = {};

function installMockBrowserGlobals() {
  const mockLocalStorage = {
    getItem: (k: string) => (k in storageBacking ? storageBacking[k] : null),
    setItem: (k: string, v: string) => {
      storageBacking[k] = String(v);
    },
    removeItem: (k: string) => {
      delete storageBacking[k];
    },
    clear: () => {
      Object.keys(storageBacking).forEach((k) => delete storageBacking[k]);
    },
  };
  const mockSessionStorage = {
    getItem: (k: string) => (k in sessionBacking ? sessionBacking[k] : null),
    setItem: (k: string, v: string) => {
      sessionBacking[k] = String(v);
    },
    removeItem: (k: string) => {
      delete sessionBacking[k];
    },
    clear: () => {
      Object.keys(sessionBacking).forEach((k) => delete sessionBacking[k]);
    },
  };

  (globalThis as any).window = {
    location: { hash: '' },
    localStorage: mockLocalStorage,
    sessionStorage: mockSessionStorage,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
    scrollTo: vi.fn(),
    matchMedia: () => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }),
    document: { body: { style: {} } },
  };
  (globalThis as any).localStorage = mockLocalStorage;
  (globalThis as any).sessionStorage = mockSessionStorage;
}

installMockBrowserGlobals();

describe('CTK 2.0 Practical Path, Teacher Hub & Mock Exam Setup Suite', () => {
  beforeEach(() => {
    installMockBrowserGlobals();
    window.localStorage.clear();
    window.sessionStorage.clear();
  });

  it('1. PracticalHomePage renders Liquid Glass 3D cards with 4 single-row entry buttons (分步學習/模組/沙盒/教材資源)', () => {
    const html = renderToStaticMarkup(
      <AuthProvider>
        <NavigationProvider>
          <PracticalHomePage
            onSelectTaskDetail={vi.fn()}
            onOpenSandbox={vi.fn()}
            onOpenLesson={vi.fn()}
            onOpenResources={vi.fn()}
          />
        </NavigationProvider>
      </AuthProvider>
    );

    expect(html).toContain('ctk-practical-path-grid');
    expect(html).toContain('ctk-glass-surface');
    expect(html).toContain('ctk-glass-card');
    expect(html).toContain('ctk-practical-action-strip');
    expect(html).toContain('分步學習');
    expect(html).toContain('>模組<');
    expect(html).toContain('>沙盒<');
    expect(html).toContain('教材資源');
    expect(html).toContain('data-testid="practical-card-actions-1"');
    expect(html).toContain('data-testid="practical-card-actions-5"');
  });

  it('2. PracticalLearningPage completely removes 「階梯總覽」 and ZigzagCascade', () => {
    const html = renderToStaticMarkup(
      <AuthProvider>
        <NavigationProvider>
          <PracticalLearningPage />
        </NavigationProvider>
      </AuthProvider>
    );
    expect(html).not.toContain('階梯總覽');
    expect(html).not.toContain('ctk-zigzag-cascade');

    const src = fs.readFileSync(
      path.resolve(__dirname, '../src/pages/public/PracticalLearningPage.tsx'),
      'utf8'
    );
    expect(src).not.toContain('階梯總覽');
    expect(src).not.toContain('ZigzagCascade');
  });

  it('3. teacherLayoutStorage persists, compares, isolates per user, and resets cleanly', () => {
    expect(getTeacherLayoutPrefs('teacher-a')).toEqual(DEFAULT_TEACHER_LAYOUT_PREFS);

    const saved = saveTeacherLayoutPrefs('teacher-a', {
      navLayout: 'left-rail',
      workspaceWidth: 'wide',
      density: 'compact',
      showStatsOverview: false,
      updatedAt: null,
    });
    expect(saved.navLayout).toBe('left-rail');
    expect(saved.workspaceWidth).toBe('wide');
    expect(saved.density).toBe('compact');
    expect(saved.showStatsOverview).toBe(false);
    expect(saved.updatedAt).not.toBeNull();

    expect(getTeacherLayoutPrefs('teacher-a').navLayout).toBe('left-rail');
    expect(getTeacherLayoutPrefs('teacher-b')).toEqual(DEFAULT_TEACHER_LAYOUT_PREFS);
    expect(areTeacherLayoutPrefsEqual(saved, DEFAULT_TEACHER_LAYOUT_PREFS)).toBe(false);

    window.localStorage.setItem('ctk_teacher_layout_prefs:corrupt', '{INVALID_JSON');
    expect(getTeacherLayoutPrefs('corrupt')).toEqual(DEFAULT_TEACHER_LAYOUT_PREFS);

    const reset = resetTeacherLayoutPrefs('teacher-a');
    expect(reset).toEqual(DEFAULT_TEACHER_LAYOUT_PREFS);
    expect(getTeacherLayoutPrefs('teacher-a')).toEqual(DEFAULT_TEACHER_LAYOUT_PREFS);
  });

  it('4. TeacherDashboardPage renders Liquid Glass 3D shell and layout settings controls', () => {
    const html = renderToStaticMarkup(
      <AuthProvider>
        <NavigationProvider>
          <ToastProvider>
            <TeacherDashboardPage />
          </ToastProvider>
        </NavigationProvider>
      </AuthProvider>
    );

    expect(html).toContain('ctk-teacher-shell');
    expect(html).toContain('ctk-teacher-container');
    expect(html).toContain('ctk-glass-surface');
    expect(html).toContain('ctk-glass-panel');
    expect(html).toContain('data-testid="teacher-layout-settings-btn"');
    expect(html).toContain('版面配置設定');
    expect(html).toContain('data-nav-layout="top-tabs"');
    expect(html).toContain('data-workspace-width="standard"');
    expect(html).toContain('data-density="comfortable"');
  });

  it('5. MockExamPage always starts at Pre-Exam Setup (never auto-starts timer or paper) even with stale sessionStorage', () => {
    window.sessionStorage.setItem('ctk_mock_in_exam_view', '1');
    const html = renderToStaticMarkup(
      <AuthProvider>
        <NavigationProvider>
          <MockExamPage />
        </NavigationProvider>
      </AuthProvider>
    );

    expect(html).toContain('data-testid="mock-pre-exam-setup"');
    expect(html).toContain('data-testid="mock-setup-scope-select"');
    expect(html).toContain('data-testid="mock-start-exam-btn"');
    expect(html).toContain('考前設定');
    expect(html).not.toContain('倒數計時：');
    expect(html).not.toContain('data-testid="mock-active-question-card"');

    const mockSrc = fs.readFileSync(
      path.resolve(__dirname, '../src/pages/public/MockExamPage.tsx'),
      'utf8'
    );
    expect(mockSrc).not.toContain('wasInExamRoomBeforeRefresh');
  });

  it('6. mockExamStorage supports scoped topic, custom count (40/20), sprint_30 duration, and non-shuffled options', () => {
    const scoped01 = drawMockExamQuestions('random', undefined, {
      topicScope: '01',
      questionCount: 20,
    });
    expect(scoped01).toHaveLength(20);
    expect(scoped01.every((q) => q.officialSection === '01')).toBe(true);

    const session = createMockExamSession('u-test', 'sprint_30', 'stratified', undefined, {
      questionCount: 40,
      topicScope: 'all',
      shuffleOptions: false,
    });
    expect(session.questions).toHaveLength(40);
    expect(session.durationMinutes).toBe(30);
    expect(session.pointsPerQuestion).toBe(2.5);
    expect(session.questions[0].presentedOptions?.map((o) => o.displayLabel)).toEqual(['A', 'B', 'C', 'D']);

    session.questions.forEach((q) => {
      session.answers[q.id] = `${q.id}::opt::${q.correctAnswer}`;
    });
    const evaluated = evaluateMockExam(session);
    expect(evaluated.score).toBe(100);
    expect(evaluated.isPassed).toBe(true);
  });
});
