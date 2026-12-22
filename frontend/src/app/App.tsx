import React from 'react';
import { AppProviders, useAuth, useRouter } from './providers';
import { Shell } from '../components/layout/Shell';
import { HomePage } from '../features/public/HomePage';
import { AboutPage, FeaturesPage, PolicyPage } from '../features/public/PublicPages';
import { AuthPage } from '../features/auth/AuthPage';
import { ForceChangePasswordCard } from '../features/auth/ForceChangePasswordCard';
import { QuestionBanksPage } from '../features/question-banks/QuestionBanksPage';
import { PracticePage } from '../features/practice/PracticePage';
import { AiAssistantPage } from '../features/ai-assistant/AiAssistantPage';
import { KnowledgeMapPage } from '../features/knowledge-map/KnowledgeMapPage';
import { LearningCenterPage } from '../features/learning/LearningCenterPage';
import { TeacherCenterPage } from '../features/teacher/TeacherCenterPage';
import { AdminCenterPage } from '../features/admin/AdminCenterPage';

const RouteView: React.FC = () => {
  const { path } = useRouter();
  const { user } = useAuth();
  const normalized = path.replace(/\/+$/, '') || '/';

  if (user?.mustChangePassword) {
    return <ForceChangePasswordCard />;
  }

  if (normalized === '/') return <HomePage />;
  if (normalized === '/about') return <AboutPage />;
  if (normalized === '/features') return <FeaturesPage />;
  if (normalized === '/login') return <AuthPage initialMode="login" />;
  if (normalized === '/register' || normalized === '/verify-email' || normalized === '/forgot-password') {
    return <AuthPage initialMode="register" />;
  }
  if (normalized === '/question-banks' || normalized === '/materials') return <QuestionBanksPage />;
  if (normalized === '/practice' || normalized === '/exams') return <PracticePage />;
  if (normalized === '/ai-assistant') return <AiAssistantPage />;
  if (normalized === '/knowledge-map') return <KnowledgeMapPage />;
  if (normalized === '/learning' || normalized.startsWith('/learning/')) return <LearningCenterPage />;
  if (normalized === '/teacher' || normalized.startsWith('/teacher/')) return <TeacherCenterPage />;
  if (normalized === '/admin' || normalized.startsWith('/admin/')) return <AdminCenterPage />;
  if (normalized === '/privacy') return <PolicyPage kind="privacy" />;
  if (normalized === '/security') return <PolicyPage kind="security" />;
  if (normalized === '/cookies') return <PolicyPage kind="cookies" />;
  if (normalized === '/terms') return <PolicyPage kind="terms" />;
  return <HomePage />;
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
