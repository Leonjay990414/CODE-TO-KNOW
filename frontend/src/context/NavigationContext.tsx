import React, { createContext, useContext, useState, useEffect, useCallback, useMemo, ReactNode } from 'react';
import { trackPageView } from '../utils/firstPartyAnalytics';

export type AppPage =
  | 'home'
  | 'certifications'
  | 'certification-detail'
  | 'web-design-demo'
  | 'theory-practice'
  | 'mock-exam'
  | 'practical-learning'
  | 'student-practical'
  | 'resource-hub'
  | 'theory-resources'
  | 'practical-resources'
  | 'practical-checklist'
  | 'pdf-reader'
  | 'code-editor'
  | 'ai-coach'
  | 'ai-chat'
  | 'ai-studio'
  | 'learning-progress'
  | 'student-dashboard'
  | 'teacher-dashboard'
  | 'admin-dashboard'
  | 'system-ops'
  | 'import-system'
  | 'question-bank'
  | 'legal'
  | 'game-center'
  | 'code-puzzle'
  | 'css-designer'
  | 'bug-hunter'
  | 'quiz-rush'
  | 'web-builder'
  | 'html-viewer'
  | 'user-guide';

export type AdminSectionKey =
  | 'overview'
  | 'users'
  | 'teachers'
  | 'students'
  | 'classes'
  | 'questions'
  | 'learning'
  | 'ai'
  | 'email'
  | 'system'
  | 'database'
  | 'security'
  | 'audit-logs'
  | 'settings'
  | 'roles'
  | 'announcements'
  | 'game-configs'
  | 'standards'
  | 'html-materials'
  | 'pdf-links'
  | 'analytics';

export interface RouteState {
  page: AppPage;
  certId?: string;
  taskId?: number;
  taskStep?: number;
  htmlSlug?: string;
  pdfResourceId?: string;
  pdfPage?: number;
  pdfQuestionId?: string;
  pdfReturnTo?: string;
  pdfReturnLabel?: string;
  practicalView?: 'home' | 'detail' | 'lesson' | 'sandbox' | 'resources';
  adminSection?: AdminSectionKey;
  legalTab?: 'privacy' | 'terms' | 'ethics' | 'faq' | 'security' | 'cookies';
  hash: string;
}

interface NavigationContextType {
  route: RouteState;
  navigate: (targetHash: string) => void;
  goToHome: (sectionId?: string) => void;
  goToCertifications: () => void;
  goToCertificationDetail: (certId: string) => void;
  goToWebDesignDemo: () => void;
  goToTheoryPractice: (certId?: string) => void;
  goToMockExam: (certId?: string) => void;
  goToPracticalLearning: (certId?: string) => void;
  goToStudentPractical: (taskId?: number, view?: 'home' | 'detail' | 'lesson' | 'sandbox' | 'resources', step?: number) => void;
  goToCodeEditor: (taskId?: number) => void;
  goToAICoach: () => void;
  goToLearningProgress: () => void;
  goToStudentDashboard: () => void;
  goToTeacherDashboard: () => void;
  goToAdminDashboard: (section?: AdminSectionKey) => void;
  goToSystemOps: () => void;
  goToImportSystem: () => void;
  goToQuestionBank: () => void;
  goToLegalNotice: (tab?: 'privacy' | 'terms' | 'ethics' | 'faq' | 'security' | 'cookies') => void;
  goToGameCenter: () => void;
  goToCodePuzzle: () => void;
  goToCSSDesigner: () => void;
  goToBugHunter: () => void;
  goToQuizRush: () => void;
  goToWebBuilder: () => void;
  goToUserGuide: () => void;
}

const NavigationContext = createContext<NavigationContextType | undefined>(undefined);

export function parseHash(rawHash: string): RouteState {
  const hash = rawHash.replace(/^#\/?/, '').trim();

  if (!hash || ['hero', 'story', 'experience', 'ai-learning', 'dual-audience'].includes(hash)) {
    return { page: 'home', hash: rawHash };
  }

  // Route: Legal notices & FAQ (#privacy, #terms, #legal, #ethics, #faq)
  if (hash === 'faq' || hash === 'legal/faq' || hash === 'help') {
    return { page: 'legal', legalTab: 'faq', hash: rawHash };
  }
  if (hash === 'privacy' || hash === 'legal/privacy') {
    return { page: 'legal', legalTab: 'privacy', hash: rawHash };
  }
  if (hash === 'terms' || hash === 'legal/terms' || hash === 'tos') {
    return { page: 'legal', legalTab: 'terms', hash: rawHash };
  }
  if (hash === 'security' || hash === 'privacy-security' || hash === 'legal/security') {
    return { page: 'legal', legalTab: 'security', hash: rawHash };
  }
  if (hash === 'cookies' || hash === 'cookie-policy' || hash === 'legal/cookies') {
    return { page: 'legal', legalTab: 'cookies', hash: rawHash };
  }
  if (hash === 'legal' || hash === 'ethics' || hash === 'legal/ethics' || hash === 'ai-ethics') {
    return { page: 'legal', legalTab: 'ethics', hash: rawHash };
  }

  // Route: certifications/web-design-c/demo
  if (hash === 'certifications/web-design-c/demo' || hash === 'web-design-demo') {
    return { page: 'web-design-demo', certId: 'web-design-c', hash: rawHash };
  }

  // Route: User Guide (#user-guide, #guide, #how-to-start)
  if (hash === 'user-guide' || hash === 'guide' || hash === 'how-to-start') {
    return { page: 'user-guide', hash: rawHash };
  }

  // Route: Unified Smart PDF Reader Hub (#resources/pdf or #resources/pdf/:resourceId?page=X&questionId=Y)
  const [hashBasePath, hashQueryString = ''] = hash.split('?');
  if (hashBasePath === 'resources/pdf' || hashBasePath.startsWith('resources/pdf/')) {
    const encodedId = hashBasePath.slice('resources/pdf'.length).replace(/^\//, '');
    const qp = new URLSearchParams(hashQueryString);
    const parsedPage = Number(qp.get('page') || '1');
    return {
      page: 'pdf-reader',
      certId: 'web-design-c',
      pdfResourceId: encodedId ? decodeURIComponent(encodedId) : undefined,
      pdfPage: Number.isFinite(parsedPage) && parsedPage >= 1 ? parsedPage : 1,
      pdfQuestionId: qp.get('questionId') || undefined,
      pdfReturnTo: qp.get('returnTo') || undefined,
      pdfReturnLabel: qp.get('returnLabel') || undefined,
      hash: rawHash,
    };
  }

  // Route: Integrated Digital Resource Center (#resources, #resources/theory, #resources/practical, #resources/practical/:n, #resources/practical/:n/checklist)
  if (hashBasePath === 'resources' || hashBasePath === 'resource-center') {
    return { page: 'resource-hub', certId: 'web-design-c', hash: rawHash };
  }
  if (hashBasePath === 'resources/theory' || hashBasePath === 'theory-resources') {
    return { page: 'theory-resources', certId: 'web-design-c', hash: rawHash };
  }
  if (hash === 'resources/practical' || hash === 'practical-resources' || hash === 'resources-practical') {
    return { page: 'practical-resources', certId: 'web-design-c', hash: rawHash };
  }
  if (hash === 'resources-checklist' || hash === 'practical-checklist') {
    return { page: 'practical-checklist', certId: 'web-design-c', taskId: 1, hash: rawHash };
  }
  const checklistMatch = hash.match(/^resources\/practical\/([1-5])\/checklist$/);
  if (checklistMatch) {
    return {
      page: 'practical-checklist',
      certId: 'web-design-c',
      taskId: parseInt(checklistMatch[1], 10),
      hash: rawHash,
    };
  }
  const practicalResMatch = hash.match(/^resources\/practical\/([1-5])$/);
  if (practicalResMatch) {
    return {
      page: 'practical-resources',
      certId: 'web-design-c',
      taskId: parseInt(practicalResMatch[1], 10),
      hash: rawHash,
    };
  }

  // Route: theory practice
  if (hash === 'theory' || hash === 'theory-learning' || hash.includes('/theory')) {
    return { page: 'theory-practice', certId: 'web-design-c', hash: rawHash };
  }

  // Route: mock exam (supports #mock-exam?assignmentId=...&paperVersionId=...)
  if (hash === 'mock-exam' || hash.includes('/mock-exam') || hash.startsWith('mock-exam?')) {
    return { page: 'mock-exam', certId: 'web-design-c', hash: rawHash };
  }

  // Route: student practical interactive hub (Protected Level 2)
  if (hash.startsWith('student/practical') || hash.startsWith('student-practical')) {
    let practicalView: 'home' | 'detail' | 'lesson' | 'sandbox' | 'resources' = 'home';
    let taskId = 1;
    let taskStep: number | undefined = undefined;

    if (hash.includes('/detail')) {
      practicalView = 'detail';
    } else if (hash.includes('/lesson')) {
      practicalView = 'lesson';
    } else if (hash.includes('/sandbox')) {
      practicalView = 'sandbox';
    } else if (hash.includes('/resources')) {
      practicalView = 'resources';
    }

    const matchTask = hash.match(/[?&]task=(\d+)/);
    if (matchTask) {
      taskId = parseInt(matchTask[1], 10);
      if (practicalView === 'home') practicalView = 'detail';
    }

    const matchStep = hash.match(/[?&]step=(\d+)/);
    if (matchStep) {
      taskStep = parseInt(matchStep[1], 10);
      practicalView = 'lesson';
    }

    return {
      page: 'student-practical',
      certId: 'web-design-c',
      taskId,
      practicalView,
      taskStep,
      hash: rawHash,
    };
  }

  // Route: practical learning (Public Level 1 & Spec Overview)
  if (hash === 'practical' || hash === 'practical-learning' || hash.includes('/practical')) {
    return { page: 'practical-learning', certId: 'web-design-c', hash: rawHash };
  }

  // Route: code editor
  if (hash.startsWith('code-editor') || hash.startsWith('editor')) {
    const parts = hash.split('?task=');
    const taskId = parts[1] ? parseInt(parts[1], 10) : 1;
    return { page: 'code-editor', certId: 'web-design-c', taskId, hash: rawHash };
  }

  // Route: AI coach
  if (hash === 'ai-coach' || hash === 'coach') {
    return { page: 'ai-coach', hash: rawHash };
  }
  if (hash === 'ai-chat' || hash === 'chat') {
    return { page: 'ai-chat', hash: rawHash };
  }
  if (hash === 'ai-studio' || hash === 'image-studio') {
    return { page: 'ai-studio', hash: rawHash };
  }

  // Route: learning progress
  if (hash === 'progress' || hash === 'learning-progress') {
    return { page: 'learning-progress', hash: rawHash };
  }

  // Route: student center
  if (hash === 'student' || hash === 'student-dashboard') {
    return { page: 'student-dashboard', hash: rawHash };
  }

  // Route: teacher center
  if (hash === 'teacher' || hash === 'teacher-dashboard') {
    return { page: 'teacher-dashboard', hash: rawHash };
  }

  // Route: admin center & independent admin subroutes (#admin, #admin/users, #admin/teachers, ...)
  if (hash === 'admin' || hash === 'admin-dashboard' || hash.startsWith('admin/')) {
    const slug = hash.startsWith('admin/') ? hash.slice(6).split('?')[0] : 'overview';
    const validSections: AdminSectionKey[] = [
      'overview',
      'users',
      'teachers',
      'students',
      'classes',
      'questions',
      'learning',
      'ai',
      'email',
      'system',
      'database',
      'security',
      'audit-logs',
      'settings',
      'roles',
      'announcements',
      'game-configs',
      'standards',
      'html-materials',
      'pdf-links',
      'analytics',
    ];
    const adminSection: AdminSectionKey = validSections.includes(slug as AdminSectionKey)
      ? (slug as AdminSectionKey)
      : 'overview';
    return { page: 'admin-dashboard', adminSection, hash: rawHash };
  }

  // Route: isolated HTML interactive material viewer (#html/:slug)
  const htmlMatch = hash.match(/^html\/([a-z0-9][a-z0-9-]{0,80})/);
  if (htmlMatch) {
    return { page: 'html-viewer', htmlSlug: htmlMatch[1], hash: rawHash };
  }

  // Route: system operations & telemetry (unified into Admin Console -> system section)
  if (hash === 'ops' || hash === 'system-ops' || hash === 'system-operations') {
    return { page: 'admin-dashboard', adminSection: 'system', hash: rawHash };
  }

  // Route: certifications/:id
  if (hash.startsWith('certifications/')) {
    const certId = hash.replace('certifications/', '').split('?')[0];
    if (certId === 'web-design-c/demo') {
      return { page: 'web-design-demo', certId: 'web-design-c', hash: rawHash };
    }
    return { page: 'certification-detail', certId, hash: rawHash };
  }

  // Route: interactive game center & code puzzle
  if (hash === 'games' || hash === 'game-center' || hash === 'games-center') {
    return { page: 'game-center', hash: rawHash };
  }
  if (hash === 'games/code-puzzle' || hash === 'code-puzzle') {
    return { page: 'code-puzzle', hash: rawHash };
  }
  if (hash === 'games/css-designer' || hash === 'css-designer') {
    return { page: 'css-designer', hash: rawHash };
  }
  if (hash === 'games/bug-hunter' || hash === 'bug-hunter') {
    return { page: 'bug-hunter', hash: rawHash };
  }
  if (hash === 'games/quiz-rush' || hash === 'quiz-rush') {
    return { page: 'quiz-rush', hash: rawHash };
  }
  if (hash === 'games/web-builder' || hash === 'web-builder') {
    return { page: 'web-builder', hash: rawHash };
  }

  // Route: certifications overview
  if (hash === 'certifications') {
    return { page: 'certifications', hash: rawHash };
  }

  // Route: question bank import & sources system
  if (hash === 'question-bank') {
    return { page: 'question-bank', hash: rawHash };
  }
  if (hash === 'sources' || hash === 'import-system') {
    return { page: 'import-system', hash: rawHash };
  }

  return { page: 'home', hash: rawHash };
}

export const NavigationProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [route, setRoute] = useState<RouteState>(() => {
    if (typeof window !== 'undefined' && window.location?.hash) {
      return parseHash(window.location.hash);
    }
    if (typeof window !== 'undefined' && window.location?.pathname?.startsWith('/admin')) {
      return parseHash(`#${window.location.pathname.replace(/^\/+/, '')}`);
    }
    return parseHash('');
  });

  useEffect(() => {
    const handleHashChange = () => {
      setRoute(parseHash(window.location.hash));
      // Scroll to top when changing full pages
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  useEffect(() => {
    trackPageView(route.hash || `#${route.page}`);
  }, [route.page, route.hash]);

  const navigate = useCallback((targetHash: string) => {
    const normalized = targetHash.startsWith('#') ? targetHash : `#${targetHash}`;
    window.location.hash = normalized;
  }, []);

  const goToHome = useCallback((sectionId?: string) => {
    navigate(sectionId ? `#${sectionId}` : '#hero');
  }, [navigate]);

  const goToCertifications = useCallback(() => navigate('#certifications'), [navigate]);
  const goToCertificationDetail = useCallback((certId: string) => navigate(`#certifications/${certId}`), [navigate]);
  const goToWebDesignDemo = useCallback(() => navigate('#certifications/web-design-c/demo'), [navigate]);
  const goToTheoryPractice = useCallback((certId: string = 'web-design-c') => navigate(`#certifications/${certId}/theory`), [navigate]);
  const goToMockExam = useCallback((certId: string = 'web-design-c') => navigate(`#certifications/${certId}/mock-exam`), [navigate]);
  const goToPracticalLearning = useCallback((certId: string = 'web-design-c') => navigate(`#certifications/${certId}/practical`), [navigate]);

  const goToStudentPractical = useCallback((
    taskId: number = 1,
    view: 'home' | 'detail' | 'lesson' | 'sandbox' | 'resources' = 'home',
    step?: number
  ) => {
    if (view === 'lesson' && step) {
      navigate(`#student/practical/lesson?task=${taskId}&step=${step}`);
    } else if (view === 'sandbox') {
      navigate(`#student/practical/sandbox?task=${taskId}`);
    } else if (view === 'resources') {
      navigate(`#student/practical/resources?task=${taskId}`);
    } else if (view === 'detail') {
      navigate(`#student/practical/detail?task=${taskId}`);
    } else {
      navigate('#student/practical');
    }
  }, [navigate]);

  const goToCodeEditor = useCallback((taskId: number = 1) => navigate(`#code-editor?task=${taskId}`), [navigate]);
  const goToAICoach = useCallback(() => navigate('#ai-coach'), [navigate]);
  const goToLearningProgress = useCallback(() => navigate('#progress'), [navigate]);
  const goToStudentDashboard = useCallback(() => navigate('#student'), [navigate]);
  const goToTeacherDashboard = useCallback(() => navigate('#teacher'), [navigate]);

  const goToAdminDashboard = useCallback((section?: AdminSectionKey) => {
    if (!section || section === 'overview') {
      navigate('#admin');
    } else {
      navigate(`#admin/${section}`);
    }
  }, [navigate]);

  const goToSystemOps = useCallback(() => navigate('#ops'), [navigate]);
  const goToImportSystem = useCallback(() => navigate('#sources'), [navigate]);
  const goToQuestionBank = useCallback(() => navigate('#question-bank'), [navigate]);

  const goToLegalNotice = useCallback((tab: 'privacy' | 'terms' | 'ethics' | 'faq' | 'security' | 'cookies' = 'privacy') => {
    if (tab === 'terms') {
      navigate('#terms');
    } else if (tab === 'security') {
      navigate('#security');
    } else if (tab === 'cookies') {
      navigate('#cookies');
    } else if (tab === 'ethics') {
      navigate('#legal');
    } else if (tab === 'faq') {
      navigate('#faq');
    } else {
      navigate('#privacy');
    }
  }, [navigate]);

  const goToGameCenter = useCallback(() => navigate('#games'), [navigate]);
  const goToCodePuzzle = useCallback(() => navigate('#games/code-puzzle'), [navigate]);
  const goToCSSDesigner = useCallback(() => navigate('#games/css-designer'), [navigate]);
  const goToBugHunter = useCallback(() => navigate('#games/bug-hunter'), [navigate]);
  const goToQuizRush = useCallback(() => navigate('#games/quiz-rush'), [navigate]);
  const goToWebBuilder = useCallback(() => navigate('#games/web-builder'), [navigate]);
  const goToUserGuide = useCallback(() => navigate('#user-guide'), [navigate]);

  const contextValue = useMemo(
    () => ({
      route,
      navigate,
      goToHome,
      goToCertifications,
      goToCertificationDetail,
      goToWebDesignDemo,
      goToTheoryPractice,
      goToMockExam,
      goToPracticalLearning,
      goToStudentPractical,
      goToCodeEditor,
      goToAICoach,
      goToLearningProgress,
      goToStudentDashboard,
      goToTeacherDashboard,
      goToAdminDashboard,
      goToSystemOps,
      goToImportSystem,
      goToQuestionBank,
      goToLegalNotice,
      goToGameCenter,
      goToCodePuzzle,
      goToCSSDesigner,
      goToBugHunter,
      goToQuizRush,
      goToWebBuilder,
      goToUserGuide,
    }),
    [
      route,
      navigate,
      goToHome,
      goToCertifications,
      goToCertificationDetail,
      goToWebDesignDemo,
      goToTheoryPractice,
      goToMockExam,
      goToPracticalLearning,
      goToStudentPractical,
      goToCodeEditor,
      goToAICoach,
      goToLearningProgress,
      goToStudentDashboard,
      goToTeacherDashboard,
      goToAdminDashboard,
      goToSystemOps,
      goToImportSystem,
      goToQuestionBank,
      goToLegalNotice,
      goToGameCenter,
      goToCodePuzzle,
      goToCSSDesigner,
      goToBugHunter,
      goToQuizRush,
      goToWebBuilder,
      goToUserGuide,
    ]
  );

  return (
    <NavigationContext.Provider value={contextValue}>
      {children}
    </NavigationContext.Provider>
  );
};

export const useNavigation = (): NavigationContextType => {
  const context = useContext(NavigationContext);
  if (!context) {
    throw new Error('useNavigation must be used within a NavigationProvider');
  }
  return context;
};
