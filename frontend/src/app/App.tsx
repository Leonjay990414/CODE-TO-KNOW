import React from 'react';
import { AppProviders, useRouter } from './providers';
import { Shell } from '../components/layout/Shell';
import { HomePage } from '../features/public/HomePage';
import { AboutPage, FeaturesPage, PolicyPage } from '../features/public/PublicPages';
import { AuthPage } from '../features/auth/AuthPage';
import { QuestionBanksPage } from '../features/question-banks/QuestionBanksPage';
import { PracticePage } from '../features/practice/PracticePage';
import { AiAssistantPage } from '../features/ai-assistant/AiAssistantPage';
import { KnowledgeMapPage } from '../features/knowledge-map/KnowledgeMapPage';
import { LearningCenterPage } from '../features/learning/LearningCenterPage';
import { TeacherCenterPage } from '../features/teacher/TeacherCenterPage';
import { AdminCenterPage } from '../features/admin/AdminCenterPage';

const RouteView: React.FC = () => {
  const { path } = useRouter();
  const normalized = path.replace(/\/+$/, '') || '/';

  switch (normalized) {
    case '/':
      return <HomePage />;
    case '/about':
      return <AboutPage />;
    case '/features':
      return <FeaturesPage />;
    case '/login':
      return <AuthPage initialMode="login" />;
    case '/register':
      return <AuthPage initialMode="register" />;
    case '/question-banks':
      return <QuestionBanksPage />;
    case '/practice':
      return <PracticePage />;
    case '/ai-assistant':
      return <AiAssistantPage />;
    case '/knowledge-map':
      return <KnowledgeMapPage />;
    case '/learning':
      return <LearningCenterPage />;
    case '/teacher':
      return <TeacherCenterPage />;
    case '/admin':
      return <AdminCenterPage />;
    case '/privacy':
      return <PolicyPage kind="privacy" />;
    case '/security':
      return <PolicyPage kind="security" />;
    case '/cookies':
      return <PolicyPage kind="cookies" />;
    case '/terms':
      return <PolicyPage kind="terms" />;
    default:
      return <HomePage />;
  }
};

export function App() {
  return (
    <AppProviders>
      <Shell>
        <RouteView />
      </Shell>
    </AppProviders>
  );
}

export default App;
