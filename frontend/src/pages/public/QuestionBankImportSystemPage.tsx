import React from 'react';
import { BookOpen, FolderOpen, Upload } from 'lucide-react';
import { Navbar } from '../../components/Navbar';
import { Footer } from '../../components/Footer';
import { Button, PageHeader } from '../../components/common';
import { GenericQuestionBankWorkspace } from '../../components/generic/GenericQuestionBankWorkspace';
import { useAuth } from '../../context/AuthContext';
import { useNavigation } from '../../context/NavigationContext';

interface QuestionBankImportSystemPageProps {
  onOpenTeacherApply?: () => void;
}

export const QuestionBankImportSystemPage: React.FC<QuestionBankImportSystemPageProps> = ({
  onOpenTeacherApply,
}) => {
  const { openAuth } = useAuth();
  const { goToQuestionBank, goToTheoryPractice } = useNavigation();

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', backgroundColor: 'var(--bg)' }}>
      <Navbar onOpenAuth={openAuth} onOpenTeacherApply={onOpenTeacherApply} />

      <main className="container-workspace" style={{ flex: 1, paddingTop: 'var(--space-6)', paddingBottom: 'var(--space-16)' }}>
        <PageHeader
          title="教材匯入與 AI 建題中心"
          description="拖曳或選擇 PDF、Word、Excel、PowerPoint、CSV 或 TXT 檔案，系統會自動辨識格式與解析內容，完成後即可前往題庫中心瀏覽題目。"
          rightAction={
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <Button variant="primary" size="sm" onClick={() => goToQuestionBank()}>
                <FolderOpen size={14} /> 前往題庫中心
              </Button>
              <Button variant="secondary" size="sm" onClick={() => goToTheoryPractice()}>
                <BookOpen size={14} /> 前往練習中心
              </Button>
            </div>
          }
        />

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: 'var(--space-4)', fontSize: '13px', color: 'var(--text-muted)' }}>
          <Upload size={14} />
          <span>步驟：1. 上傳檔案 → 2. 查看解析狀態 → 3. 產生與審核題目 → 4. 前往題庫中心</span>
        </div>

        <GenericQuestionBankWorkspace />
      </main>

      <Footer />
    </div>
  );
};
