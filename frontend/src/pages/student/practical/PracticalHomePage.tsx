import React, { useState, useEffect } from 'react';
import {
  Layers,
  BookOpen,
  Code2,
  Clock,
  ArrowRight,
  ShieldCheck,
  RotateCcw,
  Play,
  FolderKanban,
} from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { GlassSurface, GlassCard } from '../../../components/common';
import { ALL_PRACTICAL_TEACHING_MODULES, TeachingModuleData } from '../../../data/practicalTeachingModules';
import { getPracticalProgress, resetPracticalProgress, PracticalTaskProgress } from '../../../utils/learningStorage';

interface PracticalHomePageProps {
  onSelectTaskDetail: (taskId: number) => void;
  onOpenSandbox: (taskId: number) => void;
  onOpenLesson: (taskId: number, stepNumber?: number) => void;
  onOpenResources?: (taskId: number) => void;
}

export const PracticalHomePage: React.FC<PracticalHomePageProps> = ({
  onSelectTaskDetail,
  onOpenSandbox,
  onOpenLesson,
  onOpenResources,
}) => {
  const { user } = useAuth();
  const userId = user?.id || 'guest-anonymous';

  // Task IDs: 1 to 5
  const taskIds = [1, 2, 3, 4, 5];
  const [taskProgresses, setTaskProgresses] = useState<Record<number, PracticalTaskProgress>>({});

  useEffect(() => {
    const loaded: Record<number, PracticalTaskProgress> = {};
    taskIds.forEach((id) => {
      loaded[id] = getPracticalProgress(userId, id, 'A');
    });
    setTaskProgresses(loaded);
  }, [userId]);

  // Total completed steps across all 5 tasks
  const totalCompletedSteps = Object.values(taskProgresses).reduce(
    (acc, p) => acc + (p?.completedSteps?.length || 0),
    0
  );

  const totalStepsAvailable = taskIds.reduce((acc, id) => {
    const mod = ALL_PRACTICAL_TEACHING_MODULES[id];
    return acc + (mod?.module5_StepByStepGuide?.length || 4);
  }, 0);

  const overallPercent = totalStepsAvailable > 0
    ? Math.round((totalCompletedSteps / totalStepsAvailable) * 100)
    : 0;

  const handleResetSingleProgress = (taskId: number, title: string) => {
    if (window.confirm(`確定要重設【${title}】的進度嗎？`)) {
      const reset = resetPracticalProgress(userId, taskId, 'A');
      setTaskProgresses((prev) => ({ ...prev, [taskId]: reset }));
    }
  };

  return (
    <div className="practical-home-container" style={{ padding: '16px 0 28px' }}>
      {/* 頂部歡迎與進度總覽面板 (Liquid Glass 3D) */}
      <GlassSurface
        variant="surface"
        padding="24px"
        className="hero-summary-card"
        style={{
          marginBottom: '28px',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '20px' }}>
          <div style={{ flex: '1 1 320px', minWidth: 0 }}>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '5px 12px', borderRadius: '999px', backgroundColor: 'rgba(90, 125, 108, 0.14)', border: '1px solid rgba(90, 125, 108, 0.25)', color: '#2E4C3E', fontSize: '12px', fontWeight: 700, marginBottom: '12px' }}>
              <ShieldCheck size={14} />
              <span>勞動部 17300 網頁設計丙級術科 · 五大官方正式題組</span>
            </div>
            <h2 style={{ fontSize: 'clamp(20px, 2.4vw, 26px)', fontWeight: 800, color: '#26343D', margin: '0 0 8px 0', letterSpacing: '-0.01em' }}>
              術科實作互動教學工作區
            </h2>
            <p style={{ fontSize: '14px', color: '#526B7B', margin: 0, maxWidth: '64ch', lineHeight: 1.7 }}>
              嚴格依照 173003B12 試題規範，將官方講義轉化為 13 大標準模組與分步實作導引。搭配多頁 HTML 沙盒與標準答案鏡像對照，穩固版面配置與考場評分細節。
            </p>
          </div>

          <GlassCard
            interactive={false}
            style={{
              padding: '18px 22px',
              minWidth: '220px',
              flex: '0 1 250px',
              textAlign: 'center',
            }}
          >
            <div style={{ fontSize: '12px', color: 'var(--color-brand-deep-slate)', fontWeight: 700, marginBottom: '4px' }}>
              全站術科實作進度
            </div>
            <div style={{ fontSize: '30px', fontWeight: 800, color: '#5A7D6C', marginBottom: '8px', lineHeight: 1.1 }}>
              {overallPercent}%
            </div>
            <div style={{ width: '100%', height: '7px', backgroundColor: 'rgba(217, 226, 234, 0.8)', borderRadius: '999px', overflow: 'hidden' }}>
              <div
                style={{
                  width: `${overallPercent}%`,
                  height: '100%',
                  background: 'linear-gradient(90deg, #5A7D6C 0%, #8FA9B8 100%)',
                  transition: 'width 0.3s ease',
                }}
              />
            </div>
            <div style={{ fontSize: '11.5px', color: '#526B7B', marginTop: '8px', fontWeight: 600 }}>
              已完成 {totalCompletedSteps} / {totalStepsAvailable} 個核心步驟
            </div>
          </GlassCard>
        </div>
      </GlassSurface>

      {/* 五大題組卡片網格 */}
      <div style={{ marginBottom: '20px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '16px' }}>
          <h2 style={{ fontSize: '19px', fontWeight: 800, color: '#26343D', margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Layers size={20} color="var(--color-brand-gold-text)" />
            <span>五大正式題組學習路徑</span>
          </h2>
          <span style={{ fontSize: '12.5px', color: '#526B7B' }}>
            依序完成分步學習、模組解構、沙盒實作與官方教材對照
          </span>
        </div>

        <div className="task-cards-grid ctk-practical-path-grid">
          {taskIds.map((taskId) => {
            const moduleData: TeachingModuleData = ALL_PRACTICAL_TEACHING_MODULES[taskId];
            const prog = taskProgresses[taskId];
            const stepsCount = moduleData.module5_StepByStepGuide.length;
            const completedCount = prog?.completedSteps?.length || 0;
            const percent = stepsCount > 0 ? Math.round((completedCount / stepsCount) * 100) : 0;

            return (
              <GlassCard
                key={taskId}
                interactive
                spotlight
                className="task-card ctk-card-stretch"
                style={{
                  padding: '22px',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                }}
              >
                <div className="ctk-card-body">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
                    <span
                      style={{
                        fontSize: '11.5px',
                        fontWeight: 800,
                        backgroundColor: 'rgba(90, 125, 108, 0.14)',
                        border: '1px solid rgba(90, 125, 108, 0.25)',
                        color: '#2E4C3E',
                        padding: '4px 10px',
                        borderRadius: '999px',
                      }}
                    >
                      題組 0{taskId} · {moduleData.taskCode}
                    </span>
                    <span
                      style={{
                        fontSize: '12px',
                        color: '#7C663D',
                        fontWeight: 700,
                        padding: '3px 9px',
                        borderRadius: '999px',
                        backgroundColor: 'rgba(245, 242, 234, 0.9)',
                        border: '1px solid rgba(189, 167, 126, 0.45)',
                      }}
                    >
                      難度：{moduleData.difficulty}
                    </span>
                  </div>

                  <h3 style={{ fontSize: '18.5px', fontWeight: 800, color: '#26343D', margin: '0 0 8px 0', letterSpacing: '-0.01em' }}>
                    {moduleData.title}
                  </h3>

                  <p style={{ fontSize: '13.5px', color: '#526B7B', lineHeight: 1.6, margin: '0 0 16px 0', minHeight: '42px' }}>
                    {moduleData.theme}
                  </p>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '16px', fontSize: '12.5px', color: 'var(--color-brand-deep-slate)', marginBottom: '16px', flexWrap: 'wrap' }}>
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontWeight: 600 }}>
                      <Clock size={14} color="#7C663D" />
                      <span>建議 {moduleData.estimatedMinutes} 分鐘</span>
                    </div>
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontWeight: 600 }}>
                      <BookOpen size={14} color="#526B7B" />
                      <span>{stepsCount} 個精解步驟</span>
                    </div>
                  </div>

                  {/* 進度條與單卡重設按鈕 */}
                  <div style={{ marginBottom: '16px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '12px', color: '#526B7B', marginBottom: '6px' }}>
                      <span style={{ fontWeight: 600 }}>學習完成度</span>
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                        <span style={{ fontWeight: 700, color: percent === 100 ? '#2E7D32' : '#26343D' }}>
                          {percent}% ({completedCount}/{stepsCount})
                        </span>
                        {completedCount > 0 && (
                          <button
                            type="button"
                            onClick={() => handleResetSingleProgress(taskId, moduleData.title)}
                            style={{
                              padding: '3px 6px',
                              backgroundColor: 'transparent',
                              border: '1px solid rgba(203, 213, 224, 0.9)',
                              borderRadius: '6px',
                              color: '#64748B',
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '3px',
                              fontSize: '11px',
                            }}
                            title="重設本科進度"
                            aria-label={`重設${moduleData.title}進度`}
                          >
                            <RotateCcw size={11} />
                            <span>重設</span>
                          </button>
                        )}
                      </div>
                    </div>
                    <div style={{ width: '100%', height: '6px', backgroundColor: 'rgba(217, 226, 234, 0.75)', borderRadius: '999px', overflow: 'hidden' }}>
                      <div
                        style={{
                          width: `${percent}%`,
                          height: '100%',
                          backgroundColor: percent === 100 ? '#2E7D32' : '#5A7D6C',
                          transition: 'width 0.3s ease',
                        }}
                      />
                    </div>
                  </div>
                </div>

                {/* 四個主要功能入口：嚴格單行水平排列（桌機/平板水平並排、手機橫向捲動） */}
                <div
                  className="ctk-card-actions ctk-practical-action-strip"
                  data-testid={`practical-card-actions-${taskId}`}
                  role="group"
                  aria-label={`${moduleData.title} 功能入口`}
                >
                  <button
                    type="button"
                    className="ctk-practical-action-btn is-primary"
                    onClick={() => onOpenLesson(taskId, 1)}
                  >
                    <Play size={13} />
                    <span>分步學習</span>
                  </button>

                  <button
                    type="button"
                    className="ctk-practical-action-btn is-glass"
                    onClick={() => onSelectTaskDetail(taskId)}
                  >
                    <span>模組</span>
                    <ArrowRight size={13} />
                  </button>

                  <button
                    type="button"
                    className="ctk-practical-action-btn is-gold"
                    onClick={() => onOpenSandbox(taskId)}
                    title="進入雙欄 HTML Sandbox 編輯並預覽"
                  >
                    <Code2 size={13} color="#7C663D" />
                    <span>沙盒</span>
                  </button>

                  <button
                    type="button"
                    className="ctk-practical-action-btn is-sage"
                    onClick={() => (onOpenResources ? onOpenResources(taskId) : onSelectTaskDetail(taskId))}
                    data-testid={`open-resources-task-${taskId}`}
                    title="開啟老師原始講義 PDF、173003B13 素材包與成品程式碼"
                  >
                    <FolderKanban size={13} color="#2E4C3E" />
                    <span>教材資源</span>
                  </button>
                </div>
              </GlassCard>
            );
          })}
        </div>
      </div>
    </div>
  );
};
