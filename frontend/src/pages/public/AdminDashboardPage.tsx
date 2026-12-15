import React, { useState, useEffect } from 'react';
import { formatPracticalTaskGroupLabel } from '../../data/practicalTasksData';
import {
  ShieldAlert,
  Users,
  FileText,
  Activity,
  CheckCircle2,
  XCircle,
  Clock,
  RefreshCw,
  ExternalLink,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
  Check,
  X,
  Database,
  Server,
  Lock,
  Search,
  School,
  Eye,
  RotateCcw,
  Trash2,
  ShieldCheck,
} from 'lucide-react';
import { AdminEmailManagementPanel } from '../../components/admin/AdminEmailManagementPanel';
import { AdminExplanationGovernanceCard } from '../../components/admin/AdminExplanationGovernanceCard';
import { AdminLayout, ADMIN_NAV_ITEMS } from '../../components/admin/AdminLayout';
import { AdminOverviewPanel } from '../../components/admin/AdminOverviewPanel';
import { AdminUsersAndStudentsPanel } from '../../components/admin/AdminUsersAndStudentsPanel';
import { AdminClassesAndLearningPanel } from '../../components/admin/AdminClassesAndLearningPanel';
import { AdminHtmlMaterialsPanel } from '../../components/admin/AdminHtmlMaterialsPanel';
import { AdminAnalyticsPanel } from '../../components/admin/AdminAnalyticsPanel';
import {
  AdminAiGovernancePanel,
  AdminSystemAndDatabasePanel,
  AdminSecurityMonitorPanel,
  AdminRolesAndSettingsPanel,
} from '../../components/admin/AdminTelemetrySecurityGovernancePanels';
import { TeacherPdfQuestionLinkPanel } from '../../components/teacher/TeacherPdfQuestionLinkPanel';
import { GameTypeKey } from '../../utils/teacherGameTaskManager';
import { StatCard, EmptyState } from '../../components/common';
import { useAuth } from '../../context/AuthContext';
import { useNavigation, AdminSectionKey } from '../../context/NavigationContext';
import {
  adminApi,
  aiApi,
  AiServiceStatusResponse,
  announcementsApi,
  AnnouncementItem,
  AdminTeacherApplicationWithUser,
  AdminTeacherItem,
  AdminGameConfigDbItem,
  AdminGameSessionLog,
  AuditLogEntry,
  PaginationMeta,
  SystemHealthData,
  AdminUserItem,
  AdminQuestionItem,
  AdminQuestionSubjectOption,
  AdminPracticalTaskItem,
} from '../../services/api';

interface AdminDashboardPageProps {
  initialSection?: AdminSectionKey;
  onOpenTeacherApply?: () => void;
}

export const AdminDashboardPage: React.FC<AdminDashboardPageProps> = ({
  initialSection = 'overview',
}) => {
  const { user, logout } = useAuth();
  const { goToHome, goToAdminDashboard } = useNavigation();
  const userRoles = user?.roles || [];
  const isOpsOnly =
    userRoles.includes('SYSTEM_OPERATOR') &&
    !userRoles.includes('ADMIN') &&
    !userRoles.includes('PLATFORM_ADMIN');

  const [section, setSection] = useState<AdminSectionKey>(
    isOpsOnly && initialSection === 'overview' ? 'system' : initialSection
  );
  const [lastUpdatedAt, setLastUpdatedAt] = useState<string | null>(null);
  const [liveAiStatus, setLiveAiStatus] = useState<AiServiceStatusResponse | null>(null);

  useEffect(() => {
    setSection(isOpsOnly && initialSection === 'overview' ? 'system' : initialSection);
  }, [initialSection, isOpsOnly]);

  useEffect(() => {
    if (section !== 'ai' && section !== 'system' && section !== 'database') return;
    if (typeof aiApi?.getStatus !== 'function') return;
    let mounted = true;
    aiApi
      .getStatus()
      .then((res) => {
        if (mounted && res?.success && res.data) {
          setLiveAiStatus(res.data);
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [section]);

  const mapSectionToLegacyTab = (
    sec: AdminSectionKey
  ): 'applications' | 'governance' | 'announcements' | 'email' | 'classrooms' | 'audit' | 'health' | 'standards' | 'policies' | 'game-configs' => {
    if (sec === 'teachers') return 'applications';
    if (sec === 'questions' || sec === 'standards') return 'standards';
    if (sec === 'audit-logs') return 'audit';
    if (sec === 'email') return 'email';
    if (sec === 'announcements') return 'announcements';
    if (sec === 'game-configs') return 'game-configs';
    return 'applications';
  };

  // Active Admin Subsystem Tab (kept compatible with existing subpanel states)
  const [activeTab, setActiveTab] = useState<
    'applications' | 'governance' | 'announcements' | 'email' | 'classrooms' | 'audit' | 'health' | 'standards' | 'policies' | 'game-configs'
  >(() => mapSectionToLegacyTab(section));

  const handleSelectSection = (nextSec: AdminSectionKey) => {
    setSection(nextSec);
    setActiveTab(mapSectionToLegacyTab(nextSec));
    goToAdminDashboard(nextSec);
    if (nextSec === 'announcements') {
      void fetchAnnouncements();
    }
  };

  // Platform Announcements State (Real PostgreSQL API)
  const [announcements, setAnnouncements] = useState<AnnouncementItem[]>([]);
  const [loadingAnnouncements, setLoadingAnnouncements] = useState<boolean>(false);
  const [announcementTitle, setAnnouncementTitle] = useState<string>('');
  const [announcementContent, setAnnouncementContent] = useState<string>('');
  const [announcementCategory, setAnnouncementCategory] = useState<'GENERAL' | 'EXAM_NEWS' | 'MAINTENANCE'>('GENERAL');
  const [announcementTargetRole, setAnnouncementTargetRole] = useState<'ALL' | 'STUDENT' | 'TEACHER'>('ALL');
  const [announcementStatus, setAnnouncementStatus] = useState<'DRAFT' | 'PUBLISHED'>('PUBLISHED');
  const [announcementPinned, setAnnouncementPinned] = useState<boolean>(false);
  const [announcementScheduledAt, setAnnouncementScheduledAt] = useState<string>('');
  const [editingAnnouncement, setEditingAnnouncement] = useState<AnnouncementItem | null>(null);
  const [editAnnTitle, setEditAnnTitle] = useState<string>('');
  const [editAnnContent, setEditAnnContent] = useState<string>('');
  const [editAnnPinned, setEditAnnPinned] = useState<boolean>(false);
  const [editAnnScheduledAt, setEditAnnScheduledAt] = useState<string>('');
  const [submittingAnnouncement, setSubmittingAnnouncement] = useState<boolean>(false);

  const fetchAnnouncements = async () => {
    setLoadingAnnouncements(true);
    try {
      const res = await announcementsApi.list({ includeAll: true, page: 1, limit: 30 });
      if (res.success && res.data) {
        setAnnouncements(res.data.announcements);
      }
    } finally {
      setLoadingAnnouncements(false);
    }
  };

  const handleCreateAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (announcementTitle.trim().length < 2 || announcementContent.trim().length < 5) {
      alert('請輸入完整的公告標題（至少 2 字）與內容（至少 5 字）');
      return;
    }
    setSubmittingAnnouncement(true);
    try {
      const scheduledIso = announcementScheduledAt ? new Date(announcementScheduledAt).toISOString() : null;
      const res = await announcementsApi.create({
        title: announcementTitle.trim(),
        content: announcementContent.trim(),
        category: announcementCategory,
        targetRole: announcementTargetRole,
        status: announcementStatus,
        isPinned: announcementPinned,
        scheduledAt: scheduledIso,
      });
      if (res.success) {
        setAnnouncementTitle('');
        setAnnouncementContent('');
        setAnnouncementPinned(false);
        setAnnouncementScheduledAt('');
        setFeedbackMessage('✓ 平台公告已寫入 PostgreSQL 資料庫並記錄至稽核日誌');
        setTimeout(() => setFeedbackMessage(null), 4000);
        fetchAnnouncements();
      } else {
        alert(res.error?.message || '建立公告失敗');
      }
    } finally {
      setSubmittingAnnouncement(false);
    }
  };

  const handleStartEditAnnouncement = (item: AnnouncementItem) => {
    setEditingAnnouncement(item);
    setEditAnnTitle(item.title);
    setEditAnnContent(item.content);
    setEditAnnPinned(item.isPinned);
    setEditAnnScheduledAt((item as any).scheduledAt ? String((item as any).scheduledAt).slice(0, 16) : '');
  };

  const handleSaveEditAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingAnnouncement) return;
    setSubmittingAnnouncement(true);
    try {
      const res = await announcementsApi.update(editingAnnouncement.id, {
        title: editAnnTitle.trim(),
        content: editAnnContent.trim(),
        isPinned: editAnnPinned,
        scheduledAt: editAnnScheduledAt ? new Date(editAnnScheduledAt).toISOString() : null,
      });
      if (res.success) {
        setEditingAnnouncement(null);
        setFeedbackMessage('✓ 公告內容與排程設定已更新至 PostgreSQL');
        setTimeout(() => setFeedbackMessage(null), 3500);
        fetchAnnouncements();
      } else {
        alert(res.error?.message || '更新公告失敗');
      }
    } finally {
      setSubmittingAnnouncement(false);
    }
  };

  const handleToggleAnnouncementStatus = async (item: AnnouncementItem) => {
    const nextStatus = item.status === 'PUBLISHED' ? 'ARCHIVED' : 'PUBLISHED';
    const res = await announcementsApi.update(item.id, { status: nextStatus });
    if (res.success) {
      fetchAnnouncements();
    } else {
      alert(res.error?.message || '更新公告狀態失敗');
    }
  };

  const handleDeleteAnnouncement = async (item: AnnouncementItem) => {
    if (!confirm(`確定要刪除公告「${item.title}」嗎？`)) return;
    const res = await announcementsApi.remove(item.id);
    if (res.success) {
      fetchAnnouncements();
    } else {
      alert(res.error?.message || '刪除公告失敗');
    }
  };

  // Game Configurations State (PostgreSQL GameConfigSetting + GamePlaySession)
  const [gameDbConfigs, setGameDbConfigs] = useState<AdminGameConfigDbItem[]>([]);
  const [gameRecentSessions, setGameRecentSessions] = useState<AdminGameSessionLog[]>([]);
  const [loadingGameConfigs, setLoadingGameConfigs] = useState<boolean>(false);
  const [gameSettingFeedback, setGameSettingFeedback] = useState<string | null>(null);

  // Certified Teachers Registry State
  const [teachersList, setTeachersList] = useState<AdminTeacherItem[]>([]);
  const [editingTeacher, setEditingTeacher] = useState<AdminTeacherItem | null>(null);
  const [editTeacherSchool, setEditTeacherSchool] = useState('');
  const [editTeacherDept, setEditTeacherDept] = useState('');
  const [editTeacherTitle, setEditTeacherTitle] = useState('');

  // Teacher Applications State
  const [appStatusFilter, setAppStatusFilter] = useState<
    'PENDING' | 'RESUBMITTED' | 'NEEDS_REVISION' | 'APPROVED' | 'REJECTED' | 'ALL'
  >('PENDING');
  const [appSearchQuery, setAppSearchQuery] = useState<string>('');
  const [applications, setApplications] = useState<AdminTeacherApplicationWithUser[]>([]);
  const [appPagination, setAppPagination] = useState<PaginationMeta>({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [pendingCount, setPendingCount] = useState<number>(0);
  const [loadingApps, setLoadingApps] = useState<boolean>(false);
  const [appsError, setAppsError] = useState<string | null>(null);
  const [purgingDocs, setPurgingDocs] = useState<boolean>(false);

  // Case Detail Drawer State (BATCH 02)
  const [detailDrawerApp, setDetailDrawerApp] = useState<AdminTeacherApplicationWithUser | null>(null);
  const [loadingDetailDrawer, setLoadingDetailDrawer] = useState<boolean>(false);
  const [viewingAdminDocId, setViewingAdminDocId] = useState<string | null>(null);

  // Review Action State
  const [reviewModalApp, setReviewModalApp] = useState<AdminTeacherApplicationWithUser | null>(null);
  const [reviewAction, setReviewAction] = useState<'approve' | 'request_revision' | 'reject'>('approve');
  const [reviewNote, setReviewNote] = useState<string>('');
  const [revisionDueDays, setRevisionDueDays] = useState<number>(14);
  const [submittingReview, setSubmittingReview] = useState<boolean>(false);
  const [reviewFeedback, setReviewFeedback] = useState<string | null>(null);

  // Audit Logs State
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [auditActionFilter, setAuditActionFilter] = useState<string>('ALL');
  const [auditPagination, setAuditPagination] = useState<PaginationMeta>({ page: 1, limit: 20, total: 0, totalPages: 1 });
  const [loadingAudit, setLoadingAudit] = useState<boolean>(false);
  const [auditError, setAuditError] = useState<string | null>(null);

  // System Health State
  const [healthData, setHealthData] = useState<SystemHealthData | null>(null);
  const [loadingHealth, setLoadingHealth] = useState<boolean>(false);
  const [healthError, setHealthError] = useState<string | null>(null);

  // Feedback Notification
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);

  // Platform Overview State (INT-004)
  const [, setOverviewData] = useState<unknown>(null);
  const [, setLoadingOverview] = useState<boolean>(false);

  // Platform User Governance State (INT-004)
  const [usersList, setUsersList] = useState<AdminUserItem[]>([]);
  const [userPagination, setUserPagination] = useState<PaginationMeta>({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [userRoleFilter, setUserRoleFilter] = useState<'ALL' | 'STUDENT' | 'TEACHER' | 'ADMIN' | 'PLATFORM_ADMIN'>('ALL');
  const [userStatusFilter, setUserStatusFilter] = useState<'ALL' | 'ACTIVE' | 'SUSPENDED'>('ALL');
  const [userSearchQuery, setUserSearchQuery] = useState<string>('');
  const [loadingUsers, setLoadingUsers] = useState<boolean>(false);
  const [updatingUserId, setUpdatingUserId] = useState<string | null>(null);

  // Admin Question Bank Management State (Real PostgreSQL API)
  const [adminQuestions, setAdminQuestions] = useState<AdminQuestionItem[]>([]);
  const [adminQuestionSubjects, setAdminQuestionSubjects] = useState<AdminQuestionSubjectOption[]>([]);
  const [questionPagination, setQuestionPagination] = useState<PaginationMeta>({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [questionSearch, setQuestionSearch] = useState<string>('');
  const [questionSubjectFilter, setQuestionSubjectFilter] = useState<string>('ALL');
  const [questionStatusFilter, setQuestionStatusFilter] = useState<'ACTIVE' | 'DEPRECATED' | 'ALL'>('ACTIVE');
  const [loadingQuestions, setLoadingQuestions] = useState<boolean>(false);
  const [questionsError, setQuestionsError] = useState<string | null>(null);
  const [showCreateQuestionForm, setShowCreateQuestionForm] = useState<boolean>(false);
  const [creatingQuestion, setCreatingQuestion] = useState<boolean>(false);
  const [newQSubjectCode, setNewQSubjectCode] = useState<string>('17300-01');
  const [newQText, setNewQText] = useState<string>('');
  const [newQType, setNewQType] = useState<'SINGLE_CHOICE' | 'MULTIPLE_CHOICE'>('SINGLE_CHOICE');
  const [newQDifficulty, setNewQDifficulty] = useState<'EASY' | 'MEDIUM' | 'HARD'>('MEDIUM');
  const [newQCorrectAnswer, setNewQCorrectAnswer] = useState<string>('A');
  const [newQExplanation, setNewQExplanation] = useState<string>('');
  const [newQOptA, setNewQOptA] = useState<string>('');
  const [newQOptB, setNewQOptB] = useState<string>('');
  const [newQOptC, setNewQOptC] = useState<string>('');
  const [newQOptD, setNewQOptD] = useState<string>('');
  const [editingQuestion, setEditingQuestion] = useState<AdminQuestionItem | null>(null);
  const [editQuestionText, setEditQuestionText] = useState<string>('');
  const [editQuestionExplanation, setEditQuestionExplanation] = useState<string>('');
  const [editQuestionAnswer, setEditQuestionAnswer] = useState<string>('');
  const [savingQuestionEdit, setSavingQuestionEdit] = useState<boolean>(false);
  const [showBatchImportModal, setShowBatchImportModal] = useState<boolean>(false);
  const [batchImportJson, setBatchImportJson] = useState<string>('[\n  {\n    "subjectCode": "17300-01",\n    "questionText": "範例補編試題敘述（至少5字）",\n    "questionType": "SINGLE_CHOICE",\n    "difficulty": "MEDIUM",\n    "correctAnswer": "A",\n    "explanation": "教學解析說明",\n    "options": [\n      { "key": "A", "text": "選項 A" },\n      { "key": "B", "text": "選項 B" },\n      { "key": "C", "text": "選項 C" },\n      { "key": "D", "text": "選項 D" }\n    ]\n  }\n]');
  const [questionRevisionsModal, setQuestionRevisionsModal] = useState<{
    question: { id: string; sourceName: string; isOfficialProtected: boolean; version?: number };
    revisions: Array<{ id: string; version: number; note?: string | null; editedBy?: { displayName: string } | null; createdAt: string }>;
  } | null>(null);

  const fetchTeachersRegistry = async () => {
    const res = await adminApi.listTeachers();
    if (res.success && res.data) {
      setTeachersList(res.data.teachers);
    }
  };

  const handleSaveTeacherProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTeacher) return;
    const res = await adminApi.updateTeacherProfile(editingTeacher.id, {
      schoolName: editTeacherSchool.trim(),
      department: editTeacherDept.trim(),
      title: editTeacherTitle.trim() || null,
    });
    if (res.success) {
      setEditingTeacher(null);
      setFeedbackMessage('✓ 認證教師資料已更新並記錄稽核日誌');
      setTimeout(() => setFeedbackMessage(null), 3500);
      await fetchTeachersRegistry();
    } else {
      alert(res.error?.message || '更新教師檔案失敗');
    }
  };

  const handleOpenQuestionRevisions = async (qId: string) => {
    const res = await adminApi.getQuestionRevisions(qId);
    if (res.success && res.data) {
      setQuestionRevisionsModal(res.data);
    } else {
      alert(res.error?.message || '讀取版本歷史失敗');
    }
  };

  const handleBatchImportQuestions = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const parsed = JSON.parse(batchImportJson);
      if (!Array.isArray(parsed) || parsed.length === 0) {
        alert('請提供有效的 JSON 題目陣列');
        return;
      }
      const res = await adminApi.importQuestionsBatch(parsed);
      if (res.success && res.data) {
        setShowBatchImportModal(false);
        setFeedbackMessage(`✓ 已批次匯入 ${res.data.importedCount} 道題目至 PostgreSQL 題庫`);
        setTimeout(() => setFeedbackMessage(null), 4000);
        fetchAdminQuestions(1);
        fetchOverview();
      } else {
        alert(res.error?.message || '批次匯入失敗');
      }
    } catch {
      alert('JSON 格式解析失敗，請確認括號與引號格式');
    }
  };

  const handleExportQuestionsJson = async () => {
    const res = await adminApi.exportQuestions({
      subjectCode: questionSubjectFilter === 'ALL' ? undefined : questionSubjectFilter,
      status: questionStatusFilter,
    });
    if (res.success && res.data) {
      const blob = new Blob([JSON.stringify(res.data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `ctk-questions-export-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setFeedbackMessage(`✓ 已匯出 ${res.data.total} 道題目並記錄至稽核日誌`);
      setTimeout(() => setFeedbackMessage(null), 3500);
    }
  };

  const fetchAdminQuestions = async (
    page = questionPagination.page,
    subjectCode = questionSubjectFilter,
    status = questionStatusFilter,
    search = questionSearch
  ) => {
    setLoadingQuestions(true);
    setQuestionsError(null);
    try {
      const res = await adminApi.listQuestions({
        page,
        limit: 10,
        subjectCode: subjectCode === 'ALL' ? undefined : subjectCode,
        status,
        search: search.trim() || undefined,
      });
      if (res.success && res.data) {
        setAdminQuestions(res.data.questions);
        setAdminQuestionSubjects(res.data.subjects);
        setQuestionPagination(res.data.pagination);
        if (res.data.subjects.length > 0 && !res.data.subjects.some((s) => s.code === newQSubjectCode)) {
          setNewQSubjectCode(res.data.subjects[0].code);
        }
      } else {
        setQuestionsError(res.error?.message || '無法讀取題庫管理清單');
      }
    } catch {
      setQuestionsError('無法連線至題庫管理 API，請確認管理員連線狀態');
    } finally {
      setLoadingQuestions(false);
    }
  };

  const handleCreateAdminQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    const opts: Array<{ key: 'A' | 'B' | 'C' | 'D'; text: string }> = [
      { key: 'A', text: newQOptA.trim() },
      { key: 'B', text: newQOptB.trim() },
      { key: 'C', text: newQOptC.trim() },
      { key: 'D', text: newQOptD.trim() },
    ].filter((o) => o.text.length > 0) as Array<{ key: 'A' | 'B' | 'C' | 'D'; text: string }>;

    if (newQText.trim().length < 5 || opts.length < 2 || newQExplanation.trim().length < 2) {
      alert('請填寫至少 5 字題幹、至少 2 個選項及完整解析。');
      return;
    }

    setCreatingQuestion(true);
    try {
      const res = await adminApi.createQuestion({
        subjectCode: newQSubjectCode,
        questionText: newQText.trim(),
        questionType: newQType,
        difficulty: newQDifficulty,
        correctAnswer: newQCorrectAnswer.trim().toUpperCase(),
        explanation: newQExplanation.trim(),
        options: opts,
      });
      if (res.success) {
        setNewQText('');
        setNewQExplanation('');
        setNewQOptA('');
        setNewQOptB('');
        setNewQOptC('');
        setNewQOptD('');
        setShowCreateQuestionForm(false);
        setFeedbackMessage('✓ 新題目已寫入 PostgreSQL 題庫並記錄至稽核日誌');
        setTimeout(() => setFeedbackMessage(null), 4000);
        fetchAdminQuestions(1);
        fetchOverview();
      } else {
        alert(res.error?.message || '新增題目失敗');
      }
    } finally {
      setCreatingQuestion(false);
    }
  };

  const handleStartEditQuestion = (q: AdminQuestionItem) => {
    setEditingQuestion(q);
    setEditQuestionText(q.questionText);
    setEditQuestionExplanation(q.explanation);
    setEditQuestionAnswer(q.correctAnswer);
  };

  const handleSaveEditQuestion = async () => {
    if (!editingQuestion) return;
    setSavingQuestionEdit(true);
    try {
      const res = await adminApi.updateQuestion(editingQuestion.id, {
        questionText: editQuestionText.trim(),
        explanation: editQuestionExplanation.trim(),
        correctAnswer: editQuestionAnswer.trim().toUpperCase(),
      });
      if (res.success) {
        setEditingQuestion(null);
        setFeedbackMessage('✓ 題目內容已更新並留存防竄改稽核紀錄');
        setTimeout(() => setFeedbackMessage(null), 4000);
        fetchAdminQuestions(questionPagination.page);
      } else {
        alert(res.error?.message || '更新題目失敗');
      }
    } finally {
      setSavingQuestionEdit(false);
    }
  };

  const handleToggleQuestionStatus = async (q: AdminQuestionItem) => {
    const nextStatus = q.status === 'ACTIVE' ? 'DEPRECATED' : 'ACTIVE';
    const verb = nextStatus === 'DEPRECATED' ? '下架封存' : '重新啟用';
    if (!confirm(`確定要${verb}此題目嗎？`)) return;
    const res =
      nextStatus === 'DEPRECATED'
        ? await adminApi.archiveQuestion(q.id)
        : await adminApi.updateQuestion(q.id, { status: 'ACTIVE' });
    if (res.success) {
      setFeedbackMessage(`✓ 題目狀態已變更為 ${nextStatus}`);
      setTimeout(() => setFeedbackMessage(null), 3000);
      fetchAdminQuestions(questionPagination.page);
      fetchOverview();
    } else {
      alert(res.error?.message || '變更題目狀態失敗');
    }
  };

  // Admin Practical Tasks State (Real PostgreSQL API)
  const [adminPracticals, setAdminPracticals] = useState<AdminPracticalTaskItem[]>([]);
  const [loadingPracticals, setLoadingPracticals] = useState<boolean>(false);
  const [practicalsError, setPracticalsError] = useState<string | null>(null);
  const [editingPracticalId, setEditingPracticalId] = useState<string | null>(null);
  const [editPracticalTitle, setEditPracticalTitle] = useState<string>('');
  const [editPracticalTheme, setEditPracticalTheme] = useState<string>('');
  const [savingPractical, setSavingPractical] = useState<boolean>(false);

  const fetchAdminPracticals = async () => {
    setLoadingPracticals(true);
    setPracticalsError(null);
    try {
      const res = await adminApi.listPracticals();
      if (res.success && res.data) {
        setAdminPracticals(res.data.tasks);
      } else {
        setPracticalsError(res.error?.message || '無法讀取術科題組清單');
      }
    } catch {
      setPracticalsError('無法連線至術科管理 API');
    } finally {
      setLoadingPracticals(false);
    }
  };

  const handleTogglePracticalStatus = async (task: AdminPracticalTaskItem) => {
    const nextStatus = task.status === 'AVAILABLE' ? 'MAINTENANCE' : 'AVAILABLE';
    const res = await adminApi.updatePracticalTask(task.id, { status: nextStatus });
    if (res.success) {
      setFeedbackMessage(`✓ 術科題組 ${task.taskCode} 狀態已切換為 ${nextStatus}`);
      setTimeout(() => setFeedbackMessage(null), 3500);
      fetchAdminPracticals();
    } else {
      alert(res.error?.message || '更新術科題組狀態失敗');
    }
  };

  const handleSavePracticalEdit = async (taskId: string) => {
    setSavingPractical(true);
    try {
      const res = await adminApi.updatePracticalTask(taskId, {
        title: editPracticalTitle.trim(),
        theme: editPracticalTheme.trim(),
      });
      if (res.success) {
        setEditingPracticalId(null);
        setFeedbackMessage('✓ 術科題組設定已儲存並寫入稽核日誌');
        setTimeout(() => setFeedbackMessage(null), 3500);
        fetchAdminPracticals();
      } else {
        alert(res.error?.message || '更新術科題組失敗');
      }
    } finally {
      setSavingPractical(false);
    }
  };

  // 1. Fetch Applications (supports all 5 statuses & cross-page backend search)
  const fetchApplications = async (
    statusFilter = appStatusFilter,
    page = appPagination.page,
    search = appSearchQuery
  ) => {
    setLoadingApps(true);
    setAppsError(null);
    try {
      const statusParam = statusFilter === 'ALL' ? undefined : statusFilter;
      const res = await adminApi.listTeacherApplications(statusParam, page, 10, search);
      if (res.success && res.data) {
        setApplications(res.data.applications);
        setAppPagination(res.data.pagination);
        if (statusFilter === 'PENDING' && !search.trim()) {
          setPendingCount(res.data.pagination.total);
        }
      } else {
        setAppsError(res.error?.message || '載入教師申請列表失敗');
      }
    } catch {
      setAppsError('無法連線至管理端 API，請確認管理員登入憑證有效性');
    } finally {
      setLoadingApps(false);
    }
  };

  const handleOpenDetailDrawer = async (app: AdminTeacherApplicationWithUser) => {
    setDetailDrawerApp(app);
    setLoadingDetailDrawer(true);
    try {
      const res = await adminApi.getTeacherApplicationDetail(app.id);
      if (res.success && res.data?.application) {
        setDetailDrawerApp(res.data.application);
      }
    } catch {
      // Keep summary data visible even if detail fetch fails
    } finally {
      setLoadingDetailDrawer(false);
    }
  };

  const handleAdminViewDocument = async (applicationId: string, docId: string) => {
    setViewingAdminDocId(docId);
    try {
      const res = await adminApi.getTeacherDocumentViewUrl(applicationId, docId);
      if (res.success && res.data?.signedUrl) {
        window.open(res.data.signedUrl, '_blank', 'noopener,noreferrer');
        // Refresh drawer timeline so DOCUMENT_VIEWED audit appears
        if (detailDrawerApp?.id === applicationId) {
          const refreshed = await adminApi.getTeacherApplicationDetail(applicationId);
          if (refreshed.success && refreshed.data?.application) {
            setDetailDrawerApp(refreshed.data.application);
          }
        }
      } else {
        alert(res.error?.message || '無法取得限時檢視連結');
      }
    } catch {
      alert('無法連線至伺服器取得證明文件檢視連結');
    } finally {
      setViewingAdminDocId(null);
    }
  };

  const handlePurgeExpiredDocs = async () => {
    if (
      !confirm(
        '確定要執行結案 30 日過期證明文件清理嗎？（系統僅會清理已核准／已退回且屆滿 30 日的文件，絕不刪除審核中或補件中案件文件）'
      )
    ) {
      return;
    }
    setPurgingDocs(true);
    try {
      const res = await adminApi.purgeExpiredTeacherDocuments();
      if (res.success && res.data) {
        setFeedbackMessage(
          `✓ 已完成結案證明文件保留政策清理：檢查 ${res.data.checkedCount} 份，清理 ${res.data.purgedCount} 份`
        );
        setTimeout(() => setFeedbackMessage(null), 4500);
        fetchAuditLogs(1);
      } else {
        alert(res.error?.message || '執行清理失敗');
      }
    } catch {
      alert('網路連線失敗，無法執行清理');
    } finally {
      setPurgingDocs(false);
    }
  };

  // 2. Fetch Audit Logs
  const fetchAuditLogs = async (page = auditPagination.page) => {
    setLoadingAudit(true);
    setAuditError(null);
    try {
      const res = await adminApi.listAuditLogs(page, 20);
      if (res.success && res.data) {
        setAuditLogs(res.data.logs);
        setAuditPagination(res.data.pagination);
      } else {
        setAuditError(res.error?.message || '載入系統日誌失敗');
      }
    } catch {
      setAuditError('無法連線至審核日誌 API，請確認網路連線');
    } finally {
      setLoadingAudit(false);
    }
  };

  // 3. Fetch Health
  const fetchHealth = async () => {
    setLoadingHealth(true);
    setHealthError(null);
    try {
      const res = await adminApi.getHealth();
      if (res.success && res.data) {
        setHealthData(res.data);
      } else {
        setHealthError(res.error?.message || '無法取得系統營運指標');
      }
    } catch {
      setHealthError('健康檢查端點連線異常');
    } finally {
      setLoadingHealth(false);
    }
  };

  // Initial tab loading (applications list is loaded by the activeTab effect below on initial mount)
  useEffect(() => {
    fetchHealth();
    fetchAuditLogs(1);
    fetchOverview();
  }, []);

  useEffect(() => {
    if (activeTab === 'applications') {
      fetchApplications(appStatusFilter, 1);
      void fetchTeachersRegistry();
    } else if (activeTab === 'governance') {
      fetchUsers(1);
    } else if (activeTab === 'audit') {
      fetchAuditLogs(1);
    } else if (activeTab === 'health') {
      fetchHealth();
    } else if (activeTab === 'standards') {
      fetchAdminQuestions(1);
      fetchAdminPracticals();
    } else if (activeTab === 'game-configs') {
      void fetchGameDbConfigs();
    }
  }, [activeTab]);

  // 4. Fetch Platform Overview (INT-004)
  const fetchOverview = async () => {
    setLoadingOverview(true);
    try {
      const res = await adminApi.getOverview();
      if (res.success && res.data) {
        setOverviewData(res.data);
      }
    } catch {
      console.warn('Failed to fetch platform overview');
    } finally {
      setLoadingOverview(false);
    }
  };

  // 5. Fetch Platform Users (INT-004)
  const fetchUsers = async (
    page = userPagination.page,
    role = userRoleFilter,
    status = userStatusFilter,
    search = userSearchQuery
  ) => {
    setLoadingUsers(true);
    try {
      const res = await adminApi.listUsers({
        page,
        limit: 10,
        role: role === 'ALL' ? undefined : role,
        status: status === 'ALL' ? undefined : status,
        search: search.trim() || undefined,
      });
      if (res.success && res.data) {
        setUsersList(res.data.users);
        setUserPagination(res.data.pagination);
      }
    } catch {
      console.warn('Failed to fetch users list');
    } finally {
      setLoadingUsers(false);
    }
  };

  // 6. Toggle User Status (INT-004)
  const handleToggleUserStatus = async (targetUser: AdminUserItem) => {
    if (targetUser.id === user?.id) {
      alert('安全防護：無法停用或凍結管理員自身的帳號！');
      return;
    }
    const nextStatus = targetUser.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
    const actionLabel = nextStatus === 'SUSPENDED' ? '停用' : '啟用';
    if (!confirm(`確定要${actionLabel}使用者「${targetUser.displayName} (${targetUser.email})」的帳號嗎？`)) {
      return;
    }
    setUpdatingUserId(targetUser.id);
    try {
      const res = await adminApi.updateUserStatus(targetUser.id, nextStatus);
      if (res.success) {
        setFeedbackMessage(`✓ 已成功${actionLabel}帳號「${targetUser.displayName}」`);
        setTimeout(() => setFeedbackMessage(null), 3000);
        fetchUsers();
        fetchOverview();
        fetchAuditLogs(1);
      } else {
        alert(res.error?.message || '狀態更新失敗');
      }
    } catch {
      alert('網路連線失敗，無法更新帳號狀態');
    } finally {
      setUpdatingUserId(null);
    }
  };

  // 7. Update User Role (INT-004 + BATCH 02 PLATFORM_ADMIN & Revocation Reason)
  const handleUpdateUserRole = async (
    targetUser: AdminUserItem,
    targetRole: 'STUDENT' | 'TEACHER' | 'ADMIN' | 'PLATFORM_ADMIN',
    explicitAction?: 'grant' | 'revoke'
  ) => {
    const action: 'grant' | 'revoke' =
      explicitAction ?? (targetUser.roles.includes(targetRole) ? 'revoke' : 'grant');

    if (
      targetUser.id === user?.id &&
      (targetRole === 'ADMIN' || targetRole === 'PLATFORM_ADMIN') &&
      action === 'revoke'
    ) {
      alert('安全防護：管理員無法撤銷自身的管理員權限！');
      return;
    }

    let reason: string | undefined;
    if (action === 'revoke' && (targetRole === 'TEACHER' || targetRole === 'ADMIN' || targetRole === 'PLATFORM_ADMIN')) {
      const entered = prompt(
        `確定要撤銷「${targetUser.displayName}」的 ${targetRole} 權限嗎？請輸入撤銷原因（將記錄於防竄改稽核日誌並通知當事人）：`
      );
      if (entered === null) {
        return;
      }
      reason = entered.trim() || undefined;
    } else {
      const verb = action === 'grant' ? '授予' : '撤銷';
      if (!confirm(`確定要為「${targetUser.displayName}」${verb} ${targetRole} 角色嗎？`)) {
        return;
      }
    }

    setUpdatingUserId(targetUser.id);
    try {
      const res = await adminApi.updateUserRole(targetUser.id, targetRole, action, reason);
      if (res.success) {
        setFeedbackMessage(
          `✓ 已成功為「${targetUser.displayName}」${action === 'grant' ? '授予' : '撤銷'} ${targetRole} 權限`
        );
        setTimeout(() => setFeedbackMessage(null), 3500);
        fetchUsers();
        fetchOverview();
        fetchAuditLogs(1);
      } else {
        alert(res.error?.message || '角色更新失敗');
      }
    } catch {
      alert('網路連線失敗，無法更新帳號角色');
    } finally {
      setUpdatingUserId(null);
    }
  };

  const fetchGameDbConfigs = async () => {
    setLoadingGameConfigs(true);
    try {
      const res = await adminApi.listGameConfigs();
      if (res.success && res.data) {
        setGameDbConfigs(res.data.configs);
        setGameRecentSessions(res.data.recentSessions);
      }
    } finally {
      setLoadingGameConfigs(false);
    }
  };

  const handleUpdateGameConfig = async (
    key: GameTypeKey,
    updates: Partial<{
      isEnabled: boolean;
      timeLimitSeconds: number;
      tolerancePercentage: number;
      scoreMultiplier: number;
      levelCount: number;
      questionCount: number;
    }>
  ) => {
    setGameDbConfigs((prev) =>
      prev.map((c) => (c.gameType === key ? { ...c, ...updates } : c))
    );
    const res = await adminApi.updateGameConfig(key, updates);
    if (res.success && res.data) {
      setGameDbConfigs((prev) =>
        prev.map((c) => (c.gameType === key ? { ...c, ...res.data!.config } : c))
      );
      setGameSettingFeedback(`✓ 已即時寫入 PostgreSQL：【${res.data.config.gameName}】`);
      setTimeout(() => setGameSettingFeedback(null), 3500);
    } else {
      alert(res.error?.message || '儲存遊戲參數失敗');
      await fetchGameDbConfigs();
    }
  };

  const handleResetAllGameConfigs = async () => {
    if (!confirm('確定要將全站 5 款遊戲之管理參數重設為官方預設值嗎？')) return;
    const res = await adminApi.resetGameConfigs();
    if (res.success && res.data) {
      setGameDbConfigs(res.data.configs);
      setGameRecentSessions(res.data.recentSessions);
      setGameSettingFeedback('✓ 已重設為官方預設值並寫入 PostgreSQL 資料庫！');
      setTimeout(() => setGameSettingFeedback(null), 3500);
    } else {
      alert(res.error?.message || '重設失敗');
    }
  };

  const handleApprove = (app: AdminTeacherApplicationWithUser) => {
    setReviewModalApp(app);
    setReviewAction('approve');
    setReviewNote('審核通過，已開通教師教學主控台權限');
    setReviewFeedback(null);
  };

  const handleRequestRevision = (app: AdminTeacherApplicationWithUser) => {
    setReviewModalApp(app);
    setReviewAction('request_revision');
    setReviewNote('');
    setRevisionDueDays(14);
    setReviewFeedback(null);
  };

  const handleReject = (app: AdminTeacherApplicationWithUser) => {
    setReviewModalApp(app);
    setReviewAction('reject');
    setReviewNote('');
    setReviewFeedback(null);
  };

  const submitReviewDecision = async () => {
    if (!reviewModalApp) return;
    const trimmedNote = reviewNote.trim();

    if ((reviewAction === 'reject' || reviewAction === 'request_revision') && trimmedNote.length < 10) {
      setReviewFeedback(
        reviewAction === 'reject'
          ? '退回申請時必須填寫至少 10 字元的具體審核原因'
          : '要求補件時必須填寫至少 10 字元的具體補件說明'
      );
      return;
    }

    setSubmittingReview(true);
    setReviewFeedback(null);
    try {
      let res;
      if (reviewAction === 'approve') {
        res = await adminApi.approveTeacherApplication(reviewModalApp.id, trimmedNote || undefined);
      } else if (reviewAction === 'request_revision') {
        res = await adminApi.requestTeacherRevision(reviewModalApp.id, trimmedNote, revisionDueDays);
      } else {
        res = await adminApi.rejectTeacherApplication(reviewModalApp.id, trimmedNote);
      }

      if (res.success) {
        setFeedbackMessage(
          reviewAction === 'approve'
            ? `✓ 已成功核准 ${reviewModalApp.user?.displayName || '教師'} 的教學資格`
            : reviewAction === 'request_revision'
              ? `✓ 已通知 ${reviewModalApp.user?.displayName || '申請人'} 補充資料 (NEEDS_REVISION)`
              : `✓ 已退回 ${reviewModalApp.user?.displayName || '教師'} 的申請`
        );
        setTimeout(() => setFeedbackMessage(null), 3500);
        const closedId = reviewModalApp.id;
        setReviewModalApp(null);
        fetchApplications(appStatusFilter, appPagination.page, appSearchQuery);
        fetchAuditLogs(1);
        fetchOverview();
        if (detailDrawerApp?.id === closedId) {
          handleOpenDetailDrawer(reviewModalApp);
        }
      } else {
        setReviewFeedback(res.error?.message || '審核操作失敗');
      }
    } catch {
      setReviewFeedback('網路連線逾時，無法提交審核');
    } finally {
      setSubmittingReview(false);
    }
  };

  // Filtered applications by search query
  const filteredApplications = applications.filter((app) => {
    if (!appSearchQuery.trim()) return true;
    const q = appSearchQuery.trim().toLowerCase();
    return (
      (app.user?.displayName && app.user.displayName.toLowerCase().includes(q)) ||
      (app.user?.email && app.user.email.toLowerCase().includes(q)) ||
      app.schoolName.toLowerCase().includes(q) ||
      app.subject.toLowerCase().includes(q)
    );
  });

  // Filtered audit logs by action
  const filteredAuditLogs = auditLogs.filter((log) => {
    if (auditActionFilter === 'ALL') return true;
    return log.action.includes(auditActionFilter);
  });

  const activeNavMeta = ADMIN_NAV_ITEMS.find((it) => it.key === section);
  const hasSectionPermission = !activeNavMeta
    ? false
    : activeNavMeta.allowedRoles.some((r) => userRoles.includes(r));

  useEffect(() => {
    setActiveTab(mapSectionToLegacyTab(section));
    if (section === 'announcements') {
      void fetchAnnouncements();
    }
  }, [section]);

  return (
    <AdminLayout
      activeSection={section}
      userRoles={userRoles}
      userDisplayName={user?.displayName || '管理員'}
      lastUpdatedAt={lastUpdatedAt || new Date().toISOString()}
      onSelectSection={handleSelectSection}
      onExitToFront={() => goToHome()}
      onLogout={logout}
    >
      {/* Global Feedback Banner */}
      {feedbackMessage && (
        <div
          style={{
            backgroundColor: 'rgba(21, 128, 61, 0.1)',
            border: '1px solid #86EFAC',
            color: '#166534',
            padding: '12px 16px',
            borderRadius: '8px',
            fontSize: '13px',
            fontWeight: 600,
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            marginBottom: '16px',
          }}
          role="alert"
        >
          <CheckCircle2 size={16} />
          <span>{feedbackMessage}</span>
        </div>
      )}

      {!hasSectionPermission ? (
        <div
          className="card"
          data-testid="admin-section-forbidden"
          style={{
            padding: '32px',
            backgroundColor: '#FFFFFF',
            border: '1px solid #FECACA',
            textAlign: 'center',
          }}
        >
          <ShieldAlert size={36} color="#DC2626" style={{ margin: '0 auto 10px' }} />
          <h2 style={{ fontSize: '18px', fontWeight: 700, marginBottom: '6px' }}>
            權限不足：目前角色無法存取此管理區段
          </h2>
          <p style={{ fontSize: '13px', color: '#64748B', marginBottom: '16px' }}>
            依最小權限與職責分離 (SoD) 原則，系統維運員 (SYSTEM_OPERATOR) 僅可存取系統健康、資料庫與資安監控模組。
          </p>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => handleSelectSection('system')}
          >
            前往授權監控中心
          </button>
        </div>
      ) : (
        <>
          {section === 'overview' && (
            <AdminOverviewPanel
              onNavigateSection={handleSelectSection}
              onTimestampChange={setLastUpdatedAt}
            />
          )}

          {(section === 'users' || section === 'students') && (
            <AdminUsersAndStudentsPanel
              mode={section}
              currentUserId={user?.id || ''}
              currentUserRoles={userRoles}
            />
          )}

          {(section === 'classes' || section === 'learning') && (
            <AdminClassesAndLearningPanel mode={section} />
          )}

          {section === 'ai' && (
            <div>
              <div
                className="card ctk-grid-2-responsive"
                style={{
                  padding: '16px 20px',
                  marginBottom: '16px',
                  gap: '12px',
                  backgroundColor: '#FAF8F2',
                  border: '1px solid #D9D2C4',
                }}
              >
                <div>
                  <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--color-brand-gold-text)' }}>
                    2.0 AI 引擎即時健康探針 (aiApi.getStatus)
                  </div>
                  <div style={{ fontSize: '14px', fontWeight: 700, color: '#26343D', marginTop: '4px' }}>
                    模式：{liveAiStatus?.mode || '偵測中 / 離線備援'} · Ollama：{liveAiStatus?.ollamaReachable ? '已連線' : '未連線'}
                  </div>
                  <div style={{ fontSize: '12px', color: 'var(--color-brand-deep-slate)', marginTop: '2px' }}>
                    模型：{liveAiStatus?.ollamaModel || 'Qwen'}（{liveAiStatus?.qwenModelReady ? '模型就緒' : '使用規則備援'}）｜ RAG 語料：{liveAiStatus?.ragCorpusCount ?? 0} 筆
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--color-brand-deep-slate)' }}>
                    儲存同步架構提示
                  </div>
                  <div style={{ fontSize: '12px', color: '#475569', marginTop: '4px', lineHeight: 1.5 }}>
                    AI 對話與學習剖析記錄同步至 PostgreSQL 17；訪客端預覽採本機規則與 IndexedDB 暫存。
                  </div>
                </div>
              </div>
              <AdminAiGovernancePanel />
            </div>
          )}

          {(section === 'system' || section === 'database') && (
            <div>
              <div
                className="card ctk-grid-2-responsive"
                style={{
                  padding: '16px 20px',
                  marginBottom: '16px',
                  gap: '12px',
                  backgroundColor: '#F8FAFC',
                  border: '1px solid #D9E2EA',
                }}
              >
                <div>
                  <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--color-brand-deep-slate)' }}>
                    儲存與資源雙軌同步狀態
                  </div>
                  <div style={{ fontSize: '13px', color: '#26343D', marginTop: '4px', lineHeight: 1.5 }}>
                    PostgreSQL 17 主庫負責題庫、考卷、批註與審核稽核；PDF/音訊二進位資源採 Object Storage / 本機 IndexedDB 快取雙軌同步。
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--color-brand-gold-text)' }}>
                    AI 服務引擎同步概況
                  </div>
                  <div style={{ fontSize: '13px', color: '#26343D', marginTop: '4px' }}>
                    {liveAiStatus
                      ? `${liveAiStatus.provider} (${liveAiStatus.mode}) · 語料庫 ${liveAiStatus.ragCorpusCount ?? 0} 筆`
                      : '正在讀取 AI 服務端點狀態...'}
                  </div>
                </div>
              </div>
              <AdminSystemAndDatabasePanel focusDb={section === 'database'} />
            </div>
          )}

          {section === 'security' && <AdminSecurityMonitorPanel />}

          {(section === 'roles' || section === 'settings') && (
            <AdminRolesAndSettingsPanel mode={section} userRoles={userRoles} />
          )}

          {section === 'html-materials' && <AdminHtmlMaterialsPanel />}

          {section === 'pdf-links' && <TeacherPdfQuestionLinkPanel />}

          {section === 'analytics' && <AdminAnalyticsPanel />}

          {(section === 'teachers' ||
            section === 'questions' ||
            section === 'standards' ||
            section === 'email' ||
            section === 'audit-logs' ||
            section === 'announcements' ||
            section === 'game-configs') && (
              <div>

                {/* Tab 1: Teacher Applications Review */}
                {activeTab === 'applications' && (
                  <div className="container" style={{ marginTop: '24px' }}>
                    {/* Filter and Search controls */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '12px' }}>
                      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                        {(['PENDING', 'RESUBMITTED', 'NEEDS_REVISION', 'APPROVED', 'REJECTED', 'ALL'] as const).map((st) => (
                          <button
                            key={st}
                            type="button"
                            className={`btn btn-sm ${appStatusFilter === st ? 'btn-primary' : 'btn-outline'}`}
                            onClick={() => {
                              setAppStatusFilter(st);
                              fetchApplications(st, 1, appSearchQuery);
                            }}
                            style={{ fontSize: '12px' }}
                          >
                            {st === 'PENDING' && `待審核 (${pendingCount})`}
                            {st === 'RESUBMITTED' && '已補件待複審'}
                            {st === 'NEEDS_REVISION' && '待補件'}
                            {st === 'APPROVED' && '已核准'}
                            {st === 'REJECTED' && '已退回'}
                            {st === 'ALL' && '全部申請'}
                          </button>
                        ))}
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                        <div style={{ position: 'relative', width: '220px' }}>
                          <Search size={14} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                          <input
                            type="text"
                            placeholder="搜尋申請人、學校或科目..."
                            value={appSearchQuery}
                            onChange={(e) => setAppSearchQuery(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                fetchApplications(appStatusFilter, 1, appSearchQuery);
                              }
                            }}
                            style={{
                              width: '100%',
                              padding: '6px 10px 6px 30px',
                              fontSize: '12px',
                              borderRadius: '4px',
                              border: '1px solid var(--border-default)',
                            }}
                          />
                        </div>
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          onClick={() => fetchApplications(appStatusFilter, 1, appSearchQuery)}
                          disabled={loadingApps}
                          style={{ fontSize: '12px' }}
                        >
                          跨頁搜尋
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          onClick={handlePurgeExpiredDocs}
                          disabled={purgingDocs}
                          title="清理已核准或已退回且超過 30 日保留期限的私有證明文件"
                          style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '12px' }}
                        >
                          <Trash2 size={13} />
                          <span>{purgingDocs ? '清理中...' : '清理 30 日過期文件'}</span>
                        </button>
                        <span style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
                          共 {appPagination.total} 筆申請記錄 (第 {appPagination.page} / {appPagination.totalPages} 頁)
                        </span>
                      </div>
                    </div>

                    {loadingApps && (
                      <div className="card" style={{ padding: '32px', textAlign: 'center', color: '#64748B' }}>
                        <div style={{ width: '24px', height: '24px', border: '3px solid #CBD5E1', borderTopColor: '#2563EB', borderRadius: '50%', margin: '0 auto 12px auto', animation: 'ctk-spin 0.8s linear infinite' }} />
                        <span>正在載入教師申請列表...</span>
                      </div>
                    )}

                    {!loadingApps && appsError && (
                      <div className="card" style={{ padding: '20px', backgroundColor: '#FEF2F2', border: '1px solid #FCA5A5', color: '#991B1B' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                          <AlertCircle size={20} />
                          <span>{appsError}</span>
                        </div>
                      </div>
                    )}

                    {!loadingApps && !appsError && filteredApplications.length === 0 && (
                      <EmptyState
                        icon={Users}
                        title="查無符合條件的教師申請"
                        description={`目前沒有符合「${appStatusFilter === 'PENDING' ? '待審核' : appStatusFilter}」或搜尋條件的教師身分申請案件。`}
                        actionLabel={appStatusFilter !== 'ALL' ? '檢視全部狀態申請 (ALL)' : undefined}
                        onAction={
                          appStatusFilter !== 'ALL'
                            ? () => {
                              setAppStatusFilter('ALL');
                              fetchApplications('ALL', 1, appSearchQuery);
                            }
                            : undefined
                        }
                      />
                    )}

                    {!loadingApps && !appsError && filteredApplications.length > 0 && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                        {filteredApplications.map((app) => (
                          <div key={app.id} className="card" style={{ padding: '24px' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '16px' }}>
                              <div style={{ flex: 1, minWidth: '280px' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px', flexWrap: 'wrap' }}>
                                  <h3 style={{ fontSize: '17px', fontWeight: 700, margin: 0 }}>
                                    {app.user?.displayName || '申請人姓名'}
                                  </h3>
                                  <span style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
                                    ({app.user?.email || '無電子郵件'})
                                  </span>
                                  {app.status === 'PENDING' && (
                                    <span className="badge badge-gold" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                                      <Clock size={11} />
                                      <span>待審核</span>
                                    </span>
                                  )}
                                  {app.status === 'RESUBMITTED' && (
                                    <span className="badge badge-gold" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                                      <RotateCcw size={11} />
                                      <span>已補件待複審{app.revisionCount ? ` (#${app.revisionCount})` : ''}</span>
                                    </span>
                                  )}
                                  {app.status === 'NEEDS_REVISION' && (
                                    <span className="badge" style={{ backgroundColor: '#FEF3C7', color: '#92400E', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                                      <AlertCircle size={11} />
                                      <span>待申請人補件</span>
                                    </span>
                                  )}
                                  {app.status === 'APPROVED' && (
                                    <span className="badge badge-neutral" style={{ color: '#15803D', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                                      <CheckCircle2 size={11} />
                                      <span>已核准</span>
                                    </span>
                                  )}
                                  {app.status === 'REJECTED' && (
                                    <span className="badge" style={{ backgroundColor: '#FEE2E2', color: '#B91C1C', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                                      <XCircle size={11} />
                                      <span>已退回</span>
                                    </span>
                                  )}
                                  {typeof app._count?.documents === 'number' && app._count.documents > 0 && (
                                    <span className="badge badge-neutral" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '11px' }}>
                                      <ShieldCheck size={11} />
                                      <span>證明文件 {app._count.documents} 份</span>
                                    </span>
                                  )}
                                </div>

                                <div style={{ fontSize: '13px', color: 'var(--text-secondary)', marginBottom: '10px', lineHeight: 1.6 }}>
                                  <div><strong>任教學校機構：</strong>{app.schoolName}</div>
                                  <div><strong>專長授課科目：</strong>{app.subject}</div>
                                  <div><strong>申請用途理由：</strong>{app.reason}</div>
                                  {app.proofUrl && (
                                    <div style={{ marginTop: '4px' }}>
                                      <strong>公開證明連結：</strong>
                                      <a
                                        href={app.proofUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        style={{ color: '#2563EB', display: 'inline-flex', alignItems: 'center', gap: '4px', marginLeft: '6px' }}
                                      >
                                        <span>檢視外部公開連結</span>
                                        <ExternalLink size={12} />
                                      </a>
                                    </div>
                                  )}
                                  {app.reviewNote && (
                                    <div style={{ marginTop: '6px', color: '#B45309' }}>
                                      <strong>管理員審核備註：</strong>{app.reviewNote}
                                    </div>
                                  )}
                                  {app.revisionDueAt && app.status === 'NEEDS_REVISION' && (
                                    <div style={{ marginTop: '4px', fontSize: '12px', color: '#92400E' }}>
                                      <strong>補件截止期限：</strong>{new Date(app.revisionDueAt).toLocaleDateString('zh-TW')}
                                    </div>
                                  )}
                                </div>

                                <div style={{ fontSize: '12px', color: 'var(--text-muted)', display: 'flex', gap: '16px', flexWrap: 'wrap' }}>
                                  <span>申請提交時間：{new Date(app.createdAt).toLocaleString()}</span>
                                  {app.reviewer && (
                                    <span>
                                      審核人員：{app.reviewer.displayName}
                                      {app.reviewedAt ? `（${new Date(app.reviewedAt).toLocaleString()}）` : ''}
                                    </span>
                                  )}
                                </div>
                              </div>

                              {/* Action buttons */}
                              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                                <button
                                  type="button"
                                  className="btn btn-outline btn-sm"
                                  onClick={() => handleOpenDetailDrawer(app)}
                                  style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}
                                >
                                  <Eye size={14} />
                                  <span>檢視詳情抽屜</span>
                                </button>

                                {(app.status === 'PENDING' || app.status === 'RESUBMITTED') && (
                                  <>
                                    <button
                                      type="button"
                                      className="btn btn-primary btn-sm"
                                      onClick={() => handleApprove(app)}
                                      style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}
                                    >
                                      <Check size={14} />
                                      <span>核准資格</span>
                                    </button>
                                    <button
                                      type="button"
                                      className="btn btn-outline btn-sm"
                                      onClick={() => handleRequestRevision(app)}
                                      style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', color: '#B45309', borderColor: '#F59E0B' }}
                                    >
                                      <RotateCcw size={14} />
                                      <span>要求補件</span>
                                    </button>
                                    <button
                                      type="button"
                                      className="btn btn-outline btn-sm"
                                      onClick={() => handleReject(app)}
                                      style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', color: '#DC2626' }}
                                    >
                                      <X size={14} />
                                      <span>退回申請</span>
                                    </button>
                                  </>
                                )}
                              </div>
                            </div>
                          </div>
                        ))}

                        {/* Pagination */}
                        {appPagination.totalPages > 1 && (
                          <div style={{ display: 'flex', justifyContent: 'center', gap: '12px', marginTop: '16px' }}>
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              onClick={() => fetchApplications(appStatusFilter, appPagination.page - 1)}
                              disabled={appPagination.page <= 1}
                            >
                              <ChevronLeft size={14} />
                              <span>上一頁</span>
                            </button>
                            <span style={{ display: 'flex', alignItems: 'center', fontSize: '13px' }}>
                              第 {appPagination.page} / {appPagination.totalPages} 頁
                            </span>
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              onClick={() => fetchApplications(appStatusFilter, appPagination.page + 1)}
                              disabled={appPagination.page >= appPagination.totalPages}
                            >
                              <span>下一頁</span>
                              <ChevronRight size={14} />
                            </button>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Certified Teachers Roster & Profile Governance */}
                    <div className="card" style={{ padding: '20px', marginTop: '24px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', flexWrap: 'wrap', gap: '8px' }}>
                        <div>
                          <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 700 }}>已認證教師名冊與檔案管理 ({teachersList.length} 位)</h3>
                          <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>檢視授課教師資料、關聯班級與即時編修任教單位。</div>
                        </div>
                        <button type="button" className="btn btn-outline btn-sm" onClick={fetchTeachersRegistry}>
                          <RefreshCw size={14} /> 重新整理教師名冊
                        </button>
                      </div>
                      {teachersList.length === 0 ? (
                        <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>目前尚無已授權 TEACHER 角色的使用者。</div>
                      ) : (
                        <div style={{ display: 'grid', gap: '10px' }}>
                          {teachersList.map((t) => (
                            <div key={t.id} style={{ padding: '12px 14px', borderRadius: '8px', border: '1px solid var(--border-subtle)', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px', alignItems: 'center' }}>
                              <div>
                                <div style={{ fontWeight: 700, fontSize: '14px' }}>{t.displayName} <span style={{ fontSize: '12px', color: '#64748B', fontWeight: 400 }}>({t.email})</span></div>
                                <div style={{ fontSize: '12px', color: '#475569' }}>
                                  {t.teacherProfile ? `${t.teacherProfile.schoolName} · ${t.teacherProfile.department} ${t.teacherProfile.title || ''}` : '尚未建立教師檔案'} · 開課 {t.classCount} 班 · 狀態 {t.status}
                                </div>
                              </div>
                              <button
                                type="button"
                                className="btn btn-outline btn-sm"
                                onClick={() => {
                                  setEditingTeacher(t);
                                  setEditTeacherSchool(t.teacherProfile?.schoolName || '');
                                  setEditTeacherDept(t.teacherProfile?.department || '');
                                  setEditTeacherTitle(t.teacherProfile?.title || '');
                                }}
                              >
                                編輯教師檔案
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                      {editingTeacher && (
                        <form onSubmit={handleSaveTeacherProfile} style={{ marginTop: '14px', padding: '14px', borderRadius: '8px', backgroundColor: '#FAF8F2', border: '1px solid #D9D2C4', display: 'grid', gap: '8px' }}>
                          <div style={{ fontWeight: 700, fontSize: '13px' }}>編輯教師檔案：{editingTeacher.displayName}</div>
                          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                            <input type="text" placeholder="學校/機構名稱" value={editTeacherSchool} onChange={(e) => setEditTeacherSchool(e.target.value)} required style={{ flex: '1 1 180px', padding: '6px 10px', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '13px' }} />
                            <input type="text" placeholder="科別/系所" value={editTeacherDept} onChange={(e) => setEditTeacherDept(e.target.value)} required style={{ flex: '1 1 150px', padding: '6px 10px', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '13px' }} />
                            <input type="text" placeholder="職稱（選填）" value={editTeacherTitle} onChange={(e) => setEditTeacherTitle(e.target.value)} style={{ flex: '1 1 120px', padding: '6px 10px', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '13px' }} />
                          </div>
                          <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
                            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditingTeacher(null)}>取消</button>
                            <button type="submit" className="btn btn-primary btn-sm">儲存教師資料</button>
                          </div>
                        </form>
                      )}
                    </div>
                  </div>
                )}

                {/* Tab 2: Platform Account Governance (P16-ADM-007 & INT-004) */}
                {activeTab === 'governance' && (
                  <div className="container" style={{ marginTop: '24px' }}>
                    <div className="card" style={{ padding: '24px', marginBottom: '24px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '12px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                          <ShieldAlert size={20} color="var(--color-brand-deep-slate)" />
                          <h3 style={{ fontSize: '18px', fontWeight: 700, margin: 0 }}>
                            全平台帳號安全治理與權限覆蓋 (P16-ADM-007)
                          </h3>
                        </div>
                        <span className="badge badge-gold" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                          <Database size={12} />
                          <span>PostgreSQL 17 審計日誌受保護端點</span>
                        </span>
                      </div>

                      {/* Filters & Search Row */}
                      <div style={{ display: 'flex', gap: '12px', marginBottom: '16px', flexWrap: 'wrap', alignItems: 'center' }}>
                        <div style={{ position: 'relative', minWidth: '220px', flex: 1 }}>
                          <Search size={14} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                          <input
                            type="text"
                            placeholder="搜尋使用者姓名、Email..."
                            value={userSearchQuery}
                            onChange={(e) => setUserSearchQuery(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') fetchUsers(1, userRoleFilter, userStatusFilter, userSearchQuery);
                            }}
                            style={{
                              width: '100%',
                              padding: '7px 10px 7px 30px',
                              fontSize: '13px',
                              borderRadius: '4px',
                              border: '1px solid var(--border-default)',
                            }}
                          />
                        </div>

                        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                          <select
                            value={userRoleFilter}
                            onChange={(e) => {
                              const val = e.target.value as any;
                              setUserRoleFilter(val);
                              fetchUsers(1, val, userStatusFilter, userSearchQuery);
                            }}
                            style={{ padding: '7px 10px', fontSize: '13px', borderRadius: '4px', border: '1px solid var(--border-default)' }}
                          >
                            <option value="ALL">全部角色</option>
                            <option value="STUDENT">一般學員 (STUDENT)</option>
                            <option value="TEACHER">認證教師 (TEACHER)</option>
                            <option value="ADMIN">平台管理員 (ADMIN)</option>
                            <option value="PLATFORM_ADMIN">平台總管理員 (PLATFORM_ADMIN)</option>
                          </select>

                          <select
                            value={userStatusFilter}
                            onChange={(e) => {
                              const val = e.target.value as any;
                              setUserStatusFilter(val);
                              fetchUsers(1, userRoleFilter, val, userSearchQuery);
                            }}
                            style={{ padding: '7px 10px', fontSize: '13px', borderRadius: '4px', border: '1px solid var(--border-default)' }}
                          >
                            <option value="ALL">全部狀態</option>
                            <option value="ACTIVE">正常使用中 (ACTIVE)</option>
                            <option value="SUSPENDED">停用中 (SUSPENDED)</option>
                          </select>

                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() => fetchUsers(1, userRoleFilter, userStatusFilter, userSearchQuery)}
                            disabled={loadingUsers}
                          >
                            查詢
                          </button>
                        </div>
                      </div>

                      {/* Users Table */}
                      {loadingUsers ? (
                        <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text-muted)' }}>
                          <RefreshCw size={24} className="animate-spin" style={{ margin: '0 auto 12px' }} />
                          <div>正在讀取全平台使用者名冊...</div>
                        </div>
                      ) : usersList.length === 0 ? (
                        <div style={{ padding: '36px 16px', textAlign: 'center', backgroundColor: 'var(--surface-sunken)', borderRadius: '6px' }}>
                          <Users size={32} color="var(--color-brand-gold)" style={{ margin: '0 auto 10px', opacity: 0.7 }} />
                          <div style={{ fontSize: '14px', fontWeight: 700, color: 'var(--color-brand-charcoal)', marginBottom: '4px' }}>
                            查無符合條件的使用者
                          </div>
                          <p style={{ fontSize: '12px', color: 'var(--text-muted)', margin: 0 }}>
                            請清除搜尋條件或重新查詢。
                          </p>
                        </div>
                      ) : (
                        <div style={{ overflowX: 'auto' }}>
                          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                            <thead>
                              <tr style={{ borderBottom: '1px solid var(--border-default)', textAlign: 'left', color: 'var(--text-muted)' }}>
                                <th style={{ padding: '10px 8px' }}>姓名</th>
                                <th style={{ padding: '10px 8px' }}>Email</th>
                                <th style={{ padding: '10px 8px' }}>身分角色</th>
                                <th style={{ padding: '10px 8px' }}>狀態</th>
                                <th style={{ padding: '10px 8px' }}>註冊時間</th>
                                <th style={{ padding: '10px 8px', textAlign: 'right' }}>帳號治理操作</th>
                              </tr>
                            </thead>
                            <tbody>
                              {usersList.map((u) => {
                                const isSelf = u.id === user?.id;
                                const isPending = updatingUserId === u.id;

                                return (
                                  <tr key={u.id} style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                                    <td style={{ padding: '12px 8px', fontWeight: 600 }}>
                                      {u.displayName}
                                      {isSelf && (
                                        <span className="badge badge-neutral" style={{ marginLeft: '6px', fontSize: '10px' }}>
                                          您目前登入
                                        </span>
                                      )}
                                    </td>
                                    <td style={{ padding: '12px 8px', color: 'var(--text-secondary)' }}>
                                      {u.email}
                                    </td>
                                    <td style={{ padding: '12px 8px' }}>
                                      <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
                                        {u.roles.map((r) => (
                                          <span
                                            key={r}
                                            className={`badge ${r === 'PLATFORM_ADMIN' || r === 'ADMIN'
                                              ? 'badge-gold'
                                              : r === 'TEACHER'
                                                ? 'badge-slate'
                                                : 'badge-neutral'
                                              }`}
                                            style={{ fontSize: '11px' }}
                                          >
                                            {r}
                                          </span>
                                        ))}
                                      </div>
                                    </td>
                                    <td style={{ padding: '12px 8px' }}>
                                      <span
                                        style={{
                                          color: u.status === 'ACTIVE' ? '#15803D' : '#DC2626',
                                          fontWeight: 600,
                                          fontSize: '12px',
                                        }}
                                      >
                                        {u.status === 'ACTIVE' ? '正常' : '已停用'}
                                      </span>
                                    </td>
                                    <td style={{ padding: '12px 8px', color: 'var(--text-muted)', fontSize: '12px' }}>
                                      {new Date(u.createdAt).toLocaleDateString('zh-TW')}
                                    </td>
                                    <td style={{ padding: '12px 8px', textAlign: 'right' }}>
                                      <div style={{ display: 'inline-flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                                        {/* Role Grant / Switcher (includes PLATFORM_ADMIN) */}
                                        <select
                                          value={
                                            u.roles.includes('PLATFORM_ADMIN')
                                              ? 'PLATFORM_ADMIN'
                                              : u.roles.includes('ADMIN')
                                                ? 'ADMIN'
                                                : u.roles.includes('TEACHER')
                                                  ? 'TEACHER'
                                                  : 'STUDENT'
                                          }
                                          onChange={(e) => handleUpdateUserRole(u, e.target.value as any)}
                                          disabled={
                                            isPending ||
                                            (isSelf && (u.roles.includes('ADMIN') || u.roles.includes('PLATFORM_ADMIN')))
                                          }
                                          title={isSelf ? '無法變更自身管理員角色' : '授予或切換使用者角色'}
                                          style={{ padding: '4px 6px', fontSize: '11px', borderRadius: '4px', border: '1px solid var(--border-default)' }}
                                        >
                                          <option value="STUDENT">學生 (STUDENT)</option>
                                          <option value="TEACHER">教師 (TEACHER)</option>
                                          <option value="ADMIN">管理員 (ADMIN)</option>
                                          <option value="PLATFORM_ADMIN">總管理員 (PLATFORM_ADMIN)</option>
                                        </select>

                                        {/* Explicit Teacher Role Revocation Button */}
                                        {u.roles.includes('TEACHER') && (
                                          <button
                                            type="button"
                                            className="btn btn-outline btn-xs"
                                            onClick={() => handleUpdateUserRole(u, 'TEACHER', 'revoke')}
                                            disabled={isPending}
                                            title="撤銷教師權限（強制留存稽核與通知）"
                                            style={{ color: '#B45309', borderColor: 'rgba(245, 158, 11, 0.5)' }}
                                          >
                                            撤銷教師
                                          </button>
                                        )}

                                        {/* Status Toggle */}
                                        <button
                                          type="button"
                                          className="btn btn-outline btn-xs"
                                          onClick={() => handleToggleUserStatus(u)}
                                          disabled={isPending || isSelf}
                                          title={isSelf ? '無法停用自身帳號' : u.status === 'ACTIVE' ? '停用帳號' : '恢復啟用'}
                                          style={{
                                            color: u.status === 'ACTIVE' ? '#DC2626' : '#15803D',
                                            borderColor: u.status === 'ACTIVE' ? 'rgba(220, 38, 38, 0.3)' : 'rgba(21, 128, 61, 0.3)',
                                          }}
                                        >
                                          {u.status === 'ACTIVE' ? '停用' : '啟用'}
                                        </button>
                                      </div>
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      )}

                      {/* User Pagination */}
                      {userPagination.totalPages > 1 && (
                        <div style={{ display: 'flex', justifyContent: 'center', gap: '12px', marginTop: '16px' }}>
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            onClick={() => fetchUsers(userPagination.page - 1, userRoleFilter, userStatusFilter, userSearchQuery)}
                            disabled={userPagination.page <= 1}
                          >
                            <ChevronLeft size={14} />
                            <span>上一頁</span>
                          </button>
                          <span style={{ display: 'flex', alignItems: 'center', fontSize: '13px' }}>
                            第 {userPagination.page} / {userPagination.totalPages} 頁 (共 {userPagination.total} 筆)
                          </span>
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            onClick={() => fetchUsers(userPagination.page + 1, userRoleFilter, userStatusFilter, userSearchQuery)}
                            disabled={userPagination.page >= userPagination.totalPages}
                          >
                            <span>下一頁</span>
                            <ChevronRight size={14} />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Tab 3: Platform Classroom Governance (P16-ADM-008) */}
                {activeTab === 'classrooms' && (
                  <div className="container" style={{ marginTop: '24px' }}>
                    <div className="card" style={{ padding: '24px', marginBottom: '24px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '12px' }}>
                        <School size={20} color="var(--color-brand-deep-slate)" />
                        <h3 style={{ fontSize: '18px', fontWeight: 700, margin: 0 }}>
                          全平台班級治理與架構邊界 (P16-ADM-008)
                        </h3>
                      </div>

                      <div
                        style={{
                          backgroundColor: 'rgba(234, 179, 8, 0.1)',
                          border: '1px solid #FACC15',
                          borderRadius: '6px',
                          padding: '16px',
                          marginBottom: '20px',
                          fontSize: '13px',
                          color: '#854D0E',
                          lineHeight: 1.6,
                        }}
                      >
                        <strong>【班級數據治理與 Anti-IDOR 隔離原則】</strong>
                        目前班級管理模組遵循嚴格的租戶數據隔離（Tenant Isolation）。為防止未授權越權，後端 <code>/api/classrooms</code> 僅允許各班建立者（導師）存取其所屬班級名冊。管理員全域跨班級審查端點（<code>GET /api/admin/classrooms</code>）為後續架構規劃項目；本主控台嚴格遵循後端授權規範，絕不以不安全的前端越權繞過伺服端防護。
                      </div>

                      <h4 style={{ fontSize: '15px', fontWeight: 700, marginBottom: '12px' }}>
                        全平台班級治理模型規範（Classroom Governance Schema Spec）
                      </h4>
                      <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginBottom: '16px' }}>
                        後續版本開通全平台班級管理 API 時，管理員將可統一檢視並治理以下欄位結構：
                      </p>

                      <div style={{ overflowX: 'auto' }}>
                        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                          <thead>
                            <tr style={{ borderBottom: '1px solid var(--border-default)', textAlign: 'left', color: 'var(--text-muted)' }}>
                              <th style={{ padding: '10px 8px' }}>欄位名稱</th>
                              <th style={{ padding: '10px 8px' }}>型別定義</th>
                              <th style={{ padding: '10px 8px' }}>管理員治理權限與用途說明</th>
                            </tr>
                          </thead>
                          <tbody>
                            <tr style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                              <td style={{ padding: '10px 8px', fontWeight: 600 }}>班級唯一 ID (id)</td>
                              <td style={{ padding: '10px 8px' }}><code>UUID / String</code></td>
                              <td style={{ padding: '10px 8px' }}>班級主鍵，供後台精確檢索與違規封存</td>
                            </tr>
                            <tr style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                              <td style={{ padding: '10px 8px', fontWeight: 600 }}>班級名稱 (name)</td>
                              <td style={{ padding: '10px 8px' }}><code>String(1..100)</code></td>
                              <td style={{ padding: '10px 8px' }}>如「資訊科 113-1 丙級檢定輔導班」</td>
                            </tr>
                            <tr style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                              <td style={{ padding: '10px 8px', fontWeight: 600 }}>輔導職類 (certificationId)</td>
                              <td style={{ padding: '10px 8px' }}><code>String</code></td>
                              <td style={{ padding: '10px 8px' }}>對應 17300 網頁設計技術士職類</td>
                            </tr>
                            <tr style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                              <td style={{ padding: '10px 8px', fontWeight: 600 }}>8 碼加入代碼 (joinCode)</td>
                              <td style={{ padding: '10px 8px' }}><code>String(8, Upper)</code></td>
                              <td style={{ padding: '10px 8px' }}>防混淆代碼，管理員具備重置代碼以防外洩之權限</td>
                            </tr>
                            <tr style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                              <td style={{ padding: '10px 8px', fontWeight: 600 }}>班級導師 (creatorId)</td>
                              <td style={{ padding: '10px 8px' }}><code>User Relation</code></td>
                              <td style={{ padding: '10px 8px' }}>關聯至教師身分，確保責任明確</td>
                            </tr>
                            <tr style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                              <td style={{ padding: '10px 8px', fontWeight: 600 }}>修課學員數 (memberCount)</td>
                              <td style={{ padding: '10px 8px' }}><code>Integer</code></td>
                              <td style={{ padding: '10px 8px' }}>即時修課人次統計，防止班級人數超出上限</td>
                            </tr>
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                )}

                {/* Tab 4: System Audit Logs (P16-ADM-005) */}
                {activeTab === 'audit' && (
                  <div className="container" style={{ marginTop: '24px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '12px' }}>
                      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                        {(['ALL', 'APPROVED', 'REJECTED', 'SECURITY'] as const).map((act) => (
                          <button
                            key={act}
                            type="button"
                            className={`btn btn-sm ${auditActionFilter === act ? 'btn-primary' : 'btn-outline'}`}
                            onClick={() => setAuditActionFilter(act)}
                            style={{ fontSize: '12px' }}
                          >
                            {act === 'ALL' && '全部日誌'}
                            {act === 'APPROVED' && '核准事件'}
                            {act === 'REJECTED' && '退回事件'}
                            {act === 'SECURITY' && '安全警報'}
                          </button>
                        ))}
                      </div>

                      <span style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
                        共 {auditPagination.total} 筆防篡改稽核紀錄 (第 {auditPagination.page} / {auditPagination.totalPages} 頁)
                      </span>
                    </div>

                    {loadingAudit && (
                      <div className="card" style={{ padding: '32px', textAlign: 'center', color: '#64748B' }}>
                        <div style={{ width: '24px', height: '24px', border: '3px solid #CBD5E1', borderTopColor: '#2563EB', borderRadius: '50%', margin: '0 auto 12px auto', animation: 'ctk-spin 0.8s linear infinite' }} />
                        <span>正在讀取系統防篡改安全日誌...</span>
                      </div>
                    )}

                    {!loadingAudit && auditError && (
                      <div className="card" style={{ padding: '20px', backgroundColor: '#FEF2F2', border: '1px solid #FCA5A5', color: '#991B1B' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                          <AlertCircle size={20} />
                          <span>{auditError}</span>
                        </div>
                      </div>
                    )}

                    {!loadingAudit && !auditError && filteredAuditLogs.length === 0 && (
                      <EmptyState
                        icon={FileText}
                        title="目前尚無稽核日誌紀錄"
                        description="系統中目前尚未產生符合篩選條件的操作稽核事件。"
                      />
                    )}

                    {!loadingAudit && !auditError && filteredAuditLogs.length > 0 && (
                      <div className="card" style={{ padding: '24px', overflowX: 'auto' }}>
                        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                          <thead>
                            <tr style={{ borderBottom: '1px solid var(--border-default)', textAlign: 'left', color: 'var(--text-muted)' }}>
                              <th style={{ padding: '10px 8px' }}>操作時間</th>
                              <th style={{ padding: '10px 8px' }}>操作人員</th>
                              <th style={{ padding: '10px 8px' }}>安全動作 (Action)</th>
                              <th style={{ padding: '10px 8px' }}>客戶端 IP / 裝置</th>
                              <th style={{ padding: '10px 8px' }}>脫敏細節 (Details)</th>
                            </tr>
                          </thead>
                          <tbody>
                            {filteredAuditLogs.map((log) => (
                              <tr key={log.id} style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                                <td style={{ padding: '12px 8px', whiteSpace: 'nowrap', color: 'var(--text-secondary)' }}>
                                  {new Date(log.createdAt).toLocaleString()}
                                </td>
                                <td style={{ padding: '12px 8px', whiteSpace: 'nowrap' }}>
                                  <div style={{ fontWeight: 600 }}>{log.user?.displayName || '系統程序 / 訪客'}</div>
                                  <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{log.user?.email || log.userId || 'N/A'}</div>
                                </td>
                                <td style={{ padding: '12px 8px', whiteSpace: 'nowrap' }}>
                                  <span
                                    className="badge badge-neutral"
                                    style={{
                                      fontFamily: 'monospace',
                                      fontSize: '11px',
                                      backgroundColor: log.action.includes('APPROVED')
                                        ? '#DCFCE7'
                                        : log.action.includes('REJECTED')
                                          ? '#FEE2E2'
                                          : '#F1F5F9',
                                      color: log.action.includes('APPROVED')
                                        ? '#166534'
                                        : log.action.includes('REJECTED')
                                          ? '#991B1B'
                                          : '#334155',
                                    }}
                                  >
                                    {log.action}
                                  </span>
                                </td>
                                <td style={{ padding: '12px 8px', fontSize: '12px', color: 'var(--text-muted)' }}>
                                  <div>{log.ipAddress || '127.0.0.1'}</div>
                                  <div style={{ maxWidth: '180px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: '11px' }} title={log.userAgent || ''}>
                                    {log.userAgent || 'Unknown UA'}
                                  </div>
                                </td>
                                <td style={{ padding: '12px 8px' }}>
                                  <pre
                                    style={{
                                      margin: 0,
                                      padding: '6px 10px',
                                      backgroundColor: 'var(--surface-sunken)',
                                      borderRadius: '4px',
                                      fontSize: '11px',
                                      maxHeight: '80px',
                                      overflowY: 'auto',
                                      maxWidth: '320px',
                                    }}
                                  >
                                    {log.details ? JSON.stringify(log.details, null, 2) : '無額外參數'}
                                  </pre>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>

                        {/* Audit Pagination */}
                        {auditPagination.totalPages > 1 && (
                          <div style={{ display: 'flex', justifyContent: 'center', gap: '12px', marginTop: '20px' }}>
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              onClick={() => fetchAuditLogs(auditPagination.page - 1)}
                              disabled={auditPagination.page <= 1}
                            >
                              <ChevronLeft size={14} />
                              <span>上一頁</span>
                            </button>
                            <span style={{ display: 'flex', alignItems: 'center', fontSize: '13px' }}>
                              第 {auditPagination.page} / {auditPagination.totalPages} 頁
                            </span>
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              onClick={() => fetchAuditLogs(auditPagination.page + 1)}
                              disabled={auditPagination.page >= auditPagination.totalPages}
                            >
                              <span>下一頁</span>
                              <ChevronRight size={14} />
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* Tab 5: System Health & Availability (P16-ADM-006) */}
                {activeTab === 'health' && (
                  <div className="container" style={{ marginTop: '24px' }}>
                    <div
                      style={{
                        backgroundColor: 'rgba(59, 130, 246, 0.08)',
                        border: '1px solid #BFDBFE',
                        borderRadius: '6px',
                        padding: '16px',
                        marginBottom: '20px',
                        fontSize: '13px',
                        color: '#1E40AF',
                        lineHeight: 1.6,
                      }}
                    >
                      <strong>【健康檢查探針範疇說明】</strong>
                      本健康檢查為伺服端公開匿名探針（<code>/api/health</code>，包含資料庫 <code>SELECT 1</code> 即時存活檢測與延遲回報）。本端點採最小資訊洩露原則，不暴露伺服器內部機密、連線字串或環境變數；本探針非分布式 APM 營運監控系統，未提供之獨立服務狀態不予虛報。
                    </div>

                    {loadingHealth && (
                      <div className="card" style={{ padding: '32px', textAlign: 'center', color: '#64748B' }}>
                        <div style={{ width: '24px', height: '24px', border: '3px solid #CBD5E1', borderTopColor: '#2563EB', borderRadius: '50%', margin: '0 auto 12px auto', animation: 'ctk-spin 0.8s linear infinite' }} />
                        <span>正在檢測後端系統與資料庫連線健康度...</span>
                      </div>
                    )}

                    {!loadingHealth && healthError && (
                      <div className="card" style={{ padding: '20px', backgroundColor: '#FEF2F2', border: '1px solid #FCA5A5', color: '#991B1B' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                          <AlertCircle size={20} />
                          <span>{healthError}</span>
                        </div>
                      </div>
                    )}

                    {!loadingHealth && !healthError && healthData && (
                      <div>
                        <div className="stats-row" style={{ marginBottom: '24px' }}>
                          <StatCard
                            label="系統整體健康狀態"
                            value={healthData.status === 'healthy' ? '正常運作 (Healthy)' : '降級運作 (Degraded)'}
                            icon={Activity}
                            iconColor={healthData.status === 'healthy' ? '#2E7D32' : '#C62828'}
                            subText={healthData.service}
                          />

                          <StatCard
                            label="資料庫連線狀態"
                            value={healthData.database.status}
                            icon={Database}
                            iconColor="var(--color-brand-deep-slate)"
                            subText="PostgreSQL 17 / SSL verify-full"
                          />

                          <StatCard
                            label="資料庫查詢往返延遲"
                            value={healthData.database.latencyMs !== null ? `${healthData.database.latencyMs}` : 'N/A'}
                            unit={healthData.database.latencyMs !== null ? 'ms' : ''}
                            icon={Server}
                            iconColor="var(--color-brand-gold)"
                            subText="即時 SELECT 1 探針"
                          />
                        </div>

                        <div className="card" style={{ padding: '24px' }}>
                          <h3 style={{ fontSize: '16px', fontWeight: 700, marginBottom: '12px' }}>
                            伺服器節點環境資訊
                          </h3>
                          <div style={{ fontSize: '13px', color: 'var(--text-secondary)', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                            <div><strong>服務識別：</strong>{healthData.service}</div>
                            <div><strong>伺服器回報時間戳：</strong>{new Date(healthData.timestamp).toLocaleString()}</div>
                            <div><strong>健康檢查探針端點：</strong><code>/api/health</code> (公開匿名狀態檢查，最小資訊洩露防護)</div>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Tab 6: Question Bank Live Management & Curriculum Standards Audit (Real PostgreSQL API) */}
                {activeTab === 'standards' && (
                  <div className="container" style={{ marginTop: '24px' }}>
                    {/* Real PostgreSQL Question Bank CRUD Panel */}
                    <div className="card" style={{ padding: '24px', marginBottom: '24px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '12px' }}>
                        <div>
                          <h3 style={{ fontSize: '18px', fontWeight: 700, margin: '0 0 4px 0', display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <Database size={20} color="#526B7B" />
                            <span>學科題庫即時管理（真實 PostgreSQL API）</span>
                          </h3>
                          <p style={{ fontSize: '13px', color: 'var(--text-secondary)', margin: 0 }}>
                            支援關鍵字查詢、工作項目篩選、新增補編題目、線上勘誤與軟封存下架（所有變更自動寫入不可竄改 AuditLog）。
                          </p>
                        </div>
                        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() => setShowCreateQuestionForm((prev) => !prev)}
                          >
                            {showCreateQuestionForm ? '收合新增表單' : '＋ 新增題目'}
                          </button>
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            onClick={() => setShowBatchImportModal((p) => !p)}
                          >
                            批次匯入 JSON
                          </button>
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            onClick={handleExportQuestionsJson}
                          >
                            匯出題庫 JSON
                          </button>
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            onClick={() => fetchAdminQuestions(questionPagination.page)}
                            disabled={loadingQuestions}
                          >
                            <RefreshCw size={14} />
                            <span>重新整理</span>
                          </button>
                        </div>
                      </div>

                      {showBatchImportModal && (
                        <form
                          onSubmit={handleBatchImportQuestions}
                          style={{
                            padding: '14px',
                            marginBottom: '16px',
                            borderRadius: '8px',
                            backgroundColor: '#FAF8F2',
                            border: '1px solid #D9D2C4',
                            display: 'grid',
                            gap: '8px',
                          }}
                        >
                          <div style={{ fontWeight: 700, fontSize: '13px' }}>
                            批次匯入補編題庫 JSON（單次最多 100 題，自動標記為 PLATFORM_SUPPLEMENT 以保護官方原題）
                          </div>
                          <textarea
                            rows={8}
                            value={batchImportJson}
                            onChange={(e) => setBatchImportJson(e.target.value)}
                            style={{ width: '100%', padding: '10px', fontFamily: 'monospace', fontSize: '12px', borderRadius: '6px', border: '1px solid #CBD5E1' }}
                          />
                          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShowBatchImportModal(false)}>取消</button>
                            <button type="submit" className="btn btn-primary btn-sm">執行批次匯入</button>
                          </div>
                        </form>
                      )}

                      {/* Create Question Form */}
                      {showCreateQuestionForm && (
                        <form
                          onSubmit={handleCreateAdminQuestion}
                          style={{
                            padding: '16px',
                            marginBottom: '20px',
                            borderRadius: '8px',
                            backgroundColor: 'var(--surface-sunken)',
                            border: '1px solid var(--border-default)',
                            display: 'grid',
                            gap: '12px',
                          }}
                        >
                          <div style={{ fontWeight: 700, fontSize: '14px' }}>新增題目至題庫（預設標示 admin_curated）</div>
                          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                            <select
                              value={newQSubjectCode}
                              onChange={(e) => setNewQSubjectCode(e.target.value)}
                              style={{ padding: '8px 10px', borderRadius: '6px', border: '1px solid var(--border-default)', fontSize: '13px' }}
                            >
                              {adminQuestionSubjects.length > 0 ? (
                                adminQuestionSubjects.map((s) => (
                                  <option key={s.id} value={s.code}>
                                    {s.code} {s.title}（{s.questionCount} 題）
                                  </option>
                                ))
                              ) : (
                                <>
                                  <option value="17300-01">17300-01 作業準備</option>
                                  <option value="17300-02">17300-02 應用軟體安裝及使用</option>
                                  <option value="17300-03">17300-03 系統軟體安裝及使用</option>
                                  <option value="17300-04">17300-04 資訊及網路安全</option>
                                </>
                              )}
                            </select>
                            <select
                              value={newQType}
                              onChange={(e) => setNewQType(e.target.value as 'SINGLE_CHOICE' | 'MULTIPLE_CHOICE')}
                              style={{ padding: '8px 10px', borderRadius: '6px', border: '1px solid var(--border-default)', fontSize: '13px' }}
                            >
                              <option value="SINGLE_CHOICE">單選題</option>
                              <option value="MULTIPLE_CHOICE">複選題</option>
                            </select>
                            <select
                              value={newQDifficulty}
                              onChange={(e) => setNewQDifficulty(e.target.value as 'EASY' | 'MEDIUM' | 'HARD')}
                              style={{ padding: '8px 10px', borderRadius: '6px', border: '1px solid var(--border-default)', fontSize: '13px' }}
                            >
                              <option value="EASY">基礎 (EASY)</option>
                              <option value="MEDIUM">中等 (MEDIUM)</option>
                              <option value="HARD">進階 (HARD)</option>
                            </select>
                            <input
                              type="text"
                              placeholder="正確答案 (如 A 或 A,C)"
                              value={newQCorrectAnswer}
                              onChange={(e) => setNewQCorrectAnswer(e.target.value)}
                              style={{ width: '160px', padding: '8px 10px', borderRadius: '6px', border: '1px solid var(--border-default)', fontSize: '13px' }}
                              required
                            />
                          </div>
                          <textarea
                            placeholder="題目敘述（至少 5 個字元）..."
                            value={newQText}
                            onChange={(e) => setNewQText(e.target.value)}
                            rows={2}
                            style={{ width: '100%', padding: '8px 12px', borderRadius: '6px', border: '1px solid var(--border-default)', fontSize: '13px' }}
                            required
                          />
                          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '8px' }}>
                            <input type="text" placeholder="選項 A（必填）" value={newQOptA} onChange={(e) => setNewQOptA(e.target.value)} style={{ padding: '8px 10px', borderRadius: '6px', border: '1px solid var(--border-default)', fontSize: '13px' }} required />
                            <input type="text" placeholder="選項 B（必填）" value={newQOptB} onChange={(e) => setNewQOptB(e.target.value)} style={{ padding: '8px 10px', borderRadius: '6px', border: '1px solid var(--border-default)', fontSize: '13px' }} required />
                            <input type="text" placeholder="選項 C" value={newQOptC} onChange={(e) => setNewQOptC(e.target.value)} style={{ padding: '8px 10px', borderRadius: '6px', border: '1px solid var(--border-default)', fontSize: '13px' }} />
                            <input type="text" placeholder="選項 D" value={newQOptD} onChange={(e) => setNewQOptD(e.target.value)} style={{ padding: '8px 10px', borderRadius: '6px', border: '1px solid var(--border-default)', fontSize: '13px' }} />
                          </div>
                          <textarea
                            placeholder="題目詳細解析（必填）..."
                            value={newQExplanation}
                            onChange={(e) => setNewQExplanation(e.target.value)}
                            rows={2}
                            style={{ width: '100%', padding: '8px 12px', borderRadius: '6px', border: '1px solid var(--border-default)', fontSize: '13px' }}
                            required
                          />
                          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                            <button type="button" className="btn btn-outline btn-sm" onClick={() => setShowCreateQuestionForm(false)}>
                              取消
                            </button>
                            <button type="submit" className="btn btn-primary btn-sm" disabled={creatingQuestion}>
                              {creatingQuestion ? '寫入資料庫中...' : '確認新增題目'}
                            </button>
                          </div>
                        </form>
                      )}

                      {/* Search & Filters */}
                      <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center', marginBottom: '16px' }}>
                        <input
                          type="text"
                          placeholder="搜尋題幹、解析或來源關鍵字..."
                          value={questionSearch}
                          onChange={(e) => setQuestionSearch(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') fetchAdminQuestions(1, questionSubjectFilter, questionStatusFilter, questionSearch);
                          }}
                          style={{ flex: '1 1 220px', padding: '8px 12px', borderRadius: '6px', border: '1px solid var(--border-default)', fontSize: '13px' }}
                        />
                        <select
                          value={questionSubjectFilter}
                          onChange={(e) => {
                            const next = e.target.value;
                            setQuestionSubjectFilter(next);
                            fetchAdminQuestions(1, next, questionStatusFilter, questionSearch);
                          }}
                          style={{ padding: '8px 10px', borderRadius: '6px', border: '1px solid var(--border-default)', fontSize: '13px' }}
                        >
                          <option value="ALL">全部工作項目</option>
                          {adminQuestionSubjects.map((s) => (
                            <option key={s.id} value={s.code}>
                              {s.code} {s.title}（{s.questionCount}）
                            </option>
                          ))}
                        </select>
                        <select
                          value={questionStatusFilter}
                          onChange={(e) => {
                            const next = e.target.value as 'ACTIVE' | 'DEPRECATED' | 'ALL';
                            setQuestionStatusFilter(next);
                            fetchAdminQuestions(1, questionSubjectFilter, next, questionSearch);
                          }}
                          style={{ padding: '8px 10px', borderRadius: '6px', border: '1px solid var(--border-default)', fontSize: '13px' }}
                        >
                          <option value="ACTIVE">上架中 (ACTIVE)</option>
                          <option value="DEPRECATED">已封存 (DEPRECATED)</option>
                          <option value="ALL">全部狀態</option>
                        </select>
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          onClick={() => fetchAdminQuestions(1, questionSubjectFilter, questionStatusFilter, questionSearch)}
                        >
                          查詢
                        </button>
                        <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                          共 {questionPagination.total} 題（第 {questionPagination.page} / {questionPagination.totalPages} 頁）
                        </span>
                      </div>

                      {questionsError && (
                        <div style={{ padding: '12px', borderRadius: '6px', backgroundColor: '#FEF2F2', color: '#991B1B', fontSize: '13px', marginBottom: '12px' }}>
                          {questionsError}
                        </div>
                      )}

                      {loadingQuestions ? (
                        <div style={{ padding: '24px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '13px' }}>
                          正在從 PostgreSQL 讀取題庫清單...
                        </div>
                      ) : adminQuestions.length === 0 ? (
                        <EmptyState title="查無符合條件之題目" description="請調整搜尋關鍵字或篩選條件，或點擊上方「新增題目」建立補編考題。" />
                      ) : (
                        <div style={{ display: 'grid', gap: '12px' }}>
                          {adminQuestions.map((q) => {
                            const isEditing = editingQuestion?.id === q.id;
                            return (
                              <div
                                key={q.id}
                                style={{
                                  border: '1px solid var(--border-subtle)',
                                  borderRadius: '8px',
                                  padding: '14px 16px',
                                  backgroundColor: q.status === 'DEPRECATED' ? '#F8FAFC' : '#FFFFFF',
                                }}
                              >
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px', flexWrap: 'wrap', marginBottom: '8px' }}>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                                    <span className={`badge ${q.status === 'ACTIVE' ? 'badge-gold' : 'badge-neutral'}`}>{q.status}</span>
                                    <span className="badge badge-neutral">{q.subject.code}</span>
                                    {q.officialNumber && <span style={{ fontSize: '12px', fontWeight: 700, color: '#526B7B' }}>官方 #{q.officialNumber}</span>}
                                    <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{q.questionType} · 正解：{q.correctAnswer}</span>
                                  </div>
                                  <div style={{ display: 'flex', gap: '6px' }}>
                                    <button type="button" className="btn btn-outline btn-sm" onClick={() => handleOpenQuestionRevisions(q.id)}>
                                      版本紀錄
                                    </button>
                                    <button type="button" className="btn btn-outline btn-sm" onClick={() => handleStartEditQuestion(q)}>
                                      編輯
                                    </button>
                                    <button
                                      type="button"
                                      className="btn btn-outline btn-sm"
                                      style={q.status === 'ACTIVE' ? { color: '#DC2626', borderColor: '#FCA5A5' } : { color: '#15803D', borderColor: '#86EFAC' }}
                                      onClick={() => handleToggleQuestionStatus(q)}
                                    >
                                      {q.status === 'ACTIVE' ? '下架封存' : '重新啟用'}
                                    </button>
                                  </div>
                                </div>

                                {isEditing ? (
                                  <div style={{ display: 'grid', gap: '8px', marginTop: '8px', padding: '12px', backgroundColor: 'var(--surface-sunken)', borderRadius: '6px' }}>
                                    <textarea
                                      value={editQuestionText}
                                      onChange={(e) => setEditQuestionText(e.target.value)}
                                      rows={2}
                                      style={{ width: '100%', padding: '8px', borderRadius: '4px', border: '1px solid var(--border-default)', fontSize: '13px' }}
                                    />
                                    <input
                                      type="text"
                                      value={editQuestionAnswer}
                                      onChange={(e) => setEditQuestionAnswer(e.target.value)}
                                      placeholder="正確答案 (如 A 或 A,C)"
                                      style={{ width: '160px', padding: '6px 8px', borderRadius: '4px', border: '1px solid var(--border-default)', fontSize: '13px' }}
                                    />
                                    <textarea
                                      value={editQuestionExplanation}
                                      onChange={(e) => setEditQuestionExplanation(e.target.value)}
                                      rows={2}
                                      style={{ width: '100%', padding: '8px', borderRadius: '4px', border: '1px solid var(--border-default)', fontSize: '13px' }}
                                    />
                                    <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
                                      <button type="button" className="btn btn-outline btn-sm" onClick={() => setEditingQuestion(null)} disabled={savingQuestionEdit}>
                                        取消
                                      </button>
                                      <button type="button" className="btn btn-primary btn-sm" onClick={handleSaveEditQuestion} disabled={savingQuestionEdit}>
                                        {savingQuestionEdit ? '儲存中...' : '儲存修改'}
                                      </button>
                                    </div>
                                  </div>
                                ) : (
                                  <>
                                    <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '6px', lineHeight: 1.5 }}>
                                      {q.questionText}
                                    </div>
                                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '4px 12px', fontSize: '12px', color: 'var(--text-secondary)', marginBottom: '6px' }}>
                                      {q.options.map((opt) => (
                                        <div key={opt.id}>
                                          <strong>({opt.key})</strong> {opt.text}
                                        </div>
                                      ))}
                                    </div>
                                    <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                                      解析：{q.explanation} ｜ 來源：{q.sourceName} ({q.sourceVersion})
                                    </div>
                                  </>
                                )}
                              </div>
                            );
                          })}

                          {questionPagination.totalPages > 1 && (
                            <div style={{ display: 'flex', justifyContent: 'center', gap: '12px', marginTop: '12px' }}>
                              <button
                                type="button"
                                className="btn btn-outline btn-sm"
                                onClick={() => fetchAdminQuestions(questionPagination.page - 1)}
                                disabled={questionPagination.page <= 1}
                              >
                                <ChevronLeft size={14} />
                                <span>上一頁</span>
                              </button>
                              <span style={{ display: 'flex', alignItems: 'center', fontSize: '13px' }}>
                                第 {questionPagination.page} / {questionPagination.totalPages} 頁
                              </span>
                              <button
                                type="button"
                                className="btn btn-outline btn-sm"
                                onClick={() => fetchAdminQuestions(questionPagination.page + 1)}
                                disabled={questionPagination.page >= questionPagination.totalPages}
                              >
                                <span>下一頁</span>
                                <ChevronRight size={14} />
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    {/* 605-Question Deep Explanation Governance & AI Quality Audit */}
                    <AdminExplanationGovernanceCard />

                    {/* Real PostgreSQL Practical Tasks Management Panel */}
                    <div className="card" style={{ padding: '24px', marginBottom: '24px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '12px' }}>
                        <div>
                          <h3 style={{ fontSize: '18px', fontWeight: 700, margin: '0 0 4px 0', display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <Server size={20} color="#526B7B" />
                            <span>官方五大術科題組即時管理（真實 PostgreSQL API）</span>
                          </h3>
                          <p style={{ fontSize: '13px', color: 'var(--text-secondary)', margin: 0 }}>
                            管理 104301～104305 術科題組開放狀態（AVAILABLE / MAINTENANCE）、名稱與主題說明，所有修改均記錄至 AuditLog。
                          </p>
                        </div>
                        <button type="button" className="btn btn-outline btn-sm" onClick={fetchAdminPracticals} disabled={loadingPracticals}>
                          <RefreshCw size={14} />
                          <span>重新整理術科</span>
                        </button>
                      </div>

                      {practicalsError && (
                        <div style={{ padding: '10px 12px', borderRadius: '6px', backgroundColor: '#FEF2F2', color: '#991B1B', fontSize: '13px', marginBottom: '12px' }}>
                          {practicalsError}
                        </div>
                      )}

                      {loadingPracticals ? (
                        <div style={{ padding: '20px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '13px' }}>
                          正在從 PostgreSQL 讀取術科題組資料...
                        </div>
                      ) : adminPracticals.length === 0 ? (
                        <EmptyState title="尚未偵測到術科題組資料" description="請確認已執行術科 Seed 管線（npm run seed:practical:staging）。" />
                      ) : (
                        <div style={{ display: 'grid', gap: '12px' }}>
                          {adminPracticals.map((task) => {
                            const isEditing = editingPracticalId === task.id;
                            return (
                              <div
                                key={task.id}
                                style={{
                                  border: '1px solid var(--border-subtle)',
                                  borderRadius: '8px',
                                  padding: '14px 16px',
                                  backgroundColor: task.status === 'MAINTENANCE' ? '#FFFBEB' : '#FFFFFF',
                                }}
                              >
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap', marginBottom: '6px' }}>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                                    <span className={`badge ${task.status === 'AVAILABLE' ? 'badge-gold' : 'badge-neutral'}`}>{task.status}</span>
                                    <span className="badge badge-neutral">{task.taskCode}</span>
                                    <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                                      {task.stepCount} 個操作步驟 · {task.practiceCount} 筆學員實作紀錄 · {task.estimatedMinutes} 分鐘
                                    </span>
                                  </div>
                                  <div style={{ display: 'flex', gap: '6px' }}>
                                    <button
                                      type="button"
                                      className="btn btn-outline btn-sm"
                                      onClick={() => {
                                        setEditingPracticalId(task.id);
                                        setEditPracticalTitle(task.title);
                                        setEditPracticalTheme(task.theme);
                                      }}
                                    >
                                      編輯名稱
                                    </button>
                                    <button
                                      type="button"
                                      className="btn btn-outline btn-sm"
                                      onClick={() => handleTogglePracticalStatus(task)}
                                    >
                                      {task.status === 'AVAILABLE' ? '切換維護中' : '重新開放'}
                                    </button>
                                  </div>
                                </div>

                                {isEditing ? (
                                  <div style={{ display: 'grid', gap: '8px', marginTop: '8px', padding: '12px', backgroundColor: 'var(--surface-sunken)', borderRadius: '6px' }}>
                                    <input
                                      type="text"
                                      value={editPracticalTitle}
                                      onChange={(e) => setEditPracticalTitle(e.target.value)}
                                      placeholder="術科題組名稱"
                                      style={{ width: '100%', padding: '8px', borderRadius: '4px', border: '1px solid var(--border-default)', fontSize: '13px' }}
                                    />
                                    <input
                                      type="text"
                                      value={editPracticalTheme}
                                      onChange={(e) => setEditPracticalTheme(e.target.value)}
                                      placeholder="術科主題說明"
                                      style={{ width: '100%', padding: '8px', borderRadius: '4px', border: '1px solid var(--border-default)', fontSize: '13px' }}
                                    />
                                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                                      <button type="button" className="btn btn-outline btn-sm" onClick={() => setEditingPracticalId(null)} disabled={savingPractical}>
                                        取消
                                      </button>
                                      <button type="button" className="btn btn-primary btn-sm" onClick={() => handleSavePracticalEdit(task.id)} disabled={savingPractical}>
                                        {savingPractical ? '儲存中...' : '儲存變更'}
                                      </button>
                                    </div>
                                  </div>
                                ) : (
                                  <div>
                                    <div style={{ fontWeight: 700, fontSize: '14px', color: 'var(--text-primary)' }}>
                                      {task.title.startsWith('題組')
                                        ? task.title
                                        : `${formatPracticalTaskGroupLabel(task.taskNumber)}：${task.title}`}
                                    </div>
                                    <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '2px' }}>
                                      主題：{task.theme} ｜ 版面寬度：{task.canvasWidth} ｜ 素材目錄：{task.materialPath}
                                    </div>
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    <div className="card" style={{ padding: '24px', marginBottom: '24px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '12px' }}>
                        <div>
                          <h3 style={{ fontSize: '18px', fontWeight: 700, margin: '0 0 6px 0', display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <CheckCircle2 size={20} color="#15803D" />
                            <span>官方證照題庫與教材上架品質審核 (P16-ADM-002 / P16-ADM-003)</span>
                          </h3>
                          <p style={{ fontSize: '13px', color: 'var(--text-secondary)', margin: 0 }}>
                            依據平台收錄原則：嚴格核對勞動部技能檢定中心官方測試參考資料，禁止未經授權第三方非官方版權資料或未核實 AI 題目直接上架。
                          </p>
                        </div>
                        <span className="badge badge-gold">合規審核基準：勞動部 113/114 現行版本</span>
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '16px' }}>
                        <div style={{ padding: '16px', borderRadius: '6px', backgroundColor: 'var(--surface-sunken)', borderLeft: '4px solid #15803D' }}>
                          <div style={{ fontSize: '14px', fontWeight: 700, color: 'var(--color-brand-deep-slate)', marginBottom: '6px' }}>
                            17300 網頁設計丙級·學科題庫
                          </div>
                          <div style={{ fontSize: '12px', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                            <div>• 官方試題代號：173003A17（全量 605 題）</div>
                            <div>• 單選 605 題官方學科題庫（工作項目 01~04 完整收錄）＋ 共同科目 519 題</div>
                            <div>• 審核狀態：<span style={{ color: '#15803D', fontWeight: 700 }}>✓ 官方核實完成 (100%)</span></div>
                          </div>
                        </div>

                        <div style={{ padding: '16px', borderRadius: '6px', backgroundColor: 'var(--surface-sunken)', borderLeft: '4px solid #15803D' }}>
                          <div style={{ fontSize: '14px', fontWeight: 700, color: 'var(--color-brand-deep-slate)', marginBottom: '6px' }}>
                            17300 網頁設計丙級·術科五大題組
                          </div>
                          <div style={{ fontSize: '12px', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                            <div>• 官方試題代號：173003B12（題組 104301~104305）</div>
                            <div>• 包含官方 173003B13 素材索引（合計 114 個檔案完整校對）</div>
                            <div>• 審核狀態：<span style={{ color: '#15803D', fontWeight: 700 }}>✓ 官方素材與考點檢核表就緒（唯讀保護中）</span></div>
                          </div>
                        </div>

                        <div style={{ padding: '16px', borderRadius: '6px', backgroundColor: 'var(--surface-sunken)', borderLeft: '4px solid var(--color-brand-gold)' }}>
                          <div style={{ fontSize: '14px', fontWeight: 700, color: 'var(--color-brand-deep-slate)', marginBottom: '6px' }}>
                            90011 共通科目（職業安全衛生/資訊道德等）
                          </div>
                          <div style={{ fontSize: '12px', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                            <div>• 官方代號：90006~90009 共同科目（4 科）</div>
                            <div>• 平台模考抽題演算法包含 16 題共同科目比率配置</div>
                            <div>• 審核狀態：<span style={{ color: 'var(--color-brand-gold)', fontWeight: 700 }}>● 依主管機關公佈題庫每年同步審核</span></div>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="card" style={{ padding: '24px' }}>
                      <h4 style={{ fontSize: '15px', fontWeight: 700, marginBottom: '12px' }}>
                        題庫上架發布防呆準則 (Publishing Guardrails)
                      </h4>
                      <ul style={{ margin: 0, paddingLeft: '20px', fontSize: '13px', color: 'var(--text-secondary)', lineHeight: 1.8 }}>
                        <li><strong>禁止偽冒官方標籤：</strong> AI 生成練習題一律標示 <code>ai_practice</code>，嚴格禁止標註為 <code>official_verified</code>。</li>
                        <li><strong>防竄改版本鎖定：</strong> 任何官方題目勘誤或題號調整，必須留存審查日誌（Audit Log）並註明出處 PDF 頁碼。</li>
                        <li><strong>無障礙支援標準：</strong> 術科版型範例程式碼必須符合 W3C HTML5 語意化架構與 WCAG 2.1 AA 無障礙對比度規範。</li>
                      </ul>
                    </div>
                  </div>
                )}

                {/* Tab 7: Platform Policies & Escalation Matrix (P16-ADM-004, P16-ADM-010) */}
                {activeTab === 'policies' && (
                  <div className="container" style={{ marginTop: '24px' }}>
                    <div className="card" style={{ padding: '24px', marginBottom: '24px' }}>
                      <h3 style={{ fontSize: '18px', fontWeight: 700, margin: '0 0 12px 0', display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <Lock size={20} color="var(--color-brand-deep-slate)" />
                        <span>維運事件分級通報矩陣 (Operational Incident Escalation Matrix · P16-ADM-004)</span>
                      </h3>
                      <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginBottom: '20px', lineHeight: 1.6 }}>
                        針對教育科技平台之資安事件、服務異常與會員隱私洩露風險，制定嚴格之 4 級事件分級處理機制：
                      </p>

                      <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                        <div style={{ padding: '16px', borderRadius: '6px', borderLeft: '4px solid #DC2626', backgroundColor: 'var(--surface-sunken)' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                            <span style={{ fontSize: '14px', fontWeight: 700, color: '#DC2626' }}>P0 - 災難級 (Critical Data Breach / Full Outage)</span>
                            <span className="badge" style={{ backgroundColor: '#FEE2E2', color: '#DC2626' }}>通報時限：15 分鐘</span>
                          </div>
                          <div style={{ fontSize: '12px', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                            <strong>定義：</strong> 資料庫未授權外洩、認證憑證洩露、全站無法存取。<br />
                            <strong>行動：</strong> 立即啟動唯讀隔離，輪換 JWT Secret 與資料庫憑證，主動通報主管機關與受影響會員。
                          </div>
                        </div>

                        <div style={{ padding: '16px', borderRadius: '6px', borderLeft: '4px solid #EA580C', backgroundColor: 'var(--surface-sunken)' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                            <span style={{ fontSize: '14px', fontWeight: 700, color: '#EA580C' }}>P1 - 重大級 (Core Workflow Impaired)</span>
                            <span className="badge" style={{ backgroundColor: '#FFEDD5', color: '#EA580C' }}>通報時限：1 小時</span>
                          </div>
                          <div style={{ fontSize: '12px', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                            <strong>定義：</strong> 學生無法提交測驗成績、教師審核流程中斷、第三方郵件發信連續失敗。<br />
                            <strong>行動：</strong> 指派工程輪值調查 API 錯誤率，啟用離線降級緩存，每 30 分鐘更新進度。
                          </div>
                        </div>

                        <div style={{ padding: '16px', borderRadius: '6px', borderLeft: '4px solid #CA8A04', backgroundColor: 'var(--surface-sunken)' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                            <span style={{ fontSize: '14px', fontWeight: 700, color: '#CA8A04' }}>P2 - 次要級 (Non-Critical Function Anomaly)</span>
                            <span className="badge" style={{ backgroundColor: '#FEF9C3', color: '#854D0E' }}>通報時限：4 小時</span>
                          </div>
                          <div style={{ fontSize: '12px', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                            <strong>定義：</strong> AI 助教延遲超過 10 秒、題庫常模圖表渲染延遲、非關鍵 CSS 跑版。<br />
                            <strong>行動：</strong> 降級至靜態規則提示庫，納入次期 Patch 修正。
                          </div>
                        </div>

                        <div style={{ padding: '16px', borderRadius: '6px', borderLeft: '4px solid #2563EB', backgroundColor: 'var(--surface-sunken)' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                            <span style={{ fontSize: '14px', fontWeight: 700, color: '#2563EB' }}>P3 - 建議級 (Cosmetic / Improvement)</span>
                            <span className="badge" style={{ backgroundColor: '#DBEAFE', color: '#1D4ED8' }}>通報時限：24 小時</span>
                          </div>
                          <div style={{ fontSize: '12px', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                            <strong>定義：</strong> 文字錯別字、介面按鈕微互動未平滑、文檔標籤更新。<br />
                            <strong>行動：</strong> 進入一般 Sprint 迭代排程。
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="card" style={{ padding: '24px' }}>
                      <h4 style={{ fontSize: '15px', fontWeight: 700, marginBottom: '12px' }}>
                        維運降級與主動保護機制 (Degradation & Safeguards · P16-ADM-010)
                      </h4>
                      <p style={{ fontSize: '13px', color: 'var(--text-secondary)', margin: 0, lineHeight: 1.6 }}>
                        當外部相依服務（如 Gemini API、外部 SMTP 或 CDN）發生網路中斷或配額耗盡時，平台將自動啟動 <strong>Graceful Degradation（平緩降級）</strong>：
                        AI 助教切換為本地預置 4 階段認知鷹架提示，信件驗證保留驗證碼於安全日誌由管理員人工核對，確保存取不中斷，杜絕 500 內部伺服器崩潰。
                      </p>
                    </div>
                  </div>
                )}

                {/* Tab 8: Game Configurations (Real PostgreSQL API) */}
                {activeTab === 'game-configs' && (
                  <div className="container" style={{ marginTop: '24px' }}>
                    <div
                      className="card"
                      style={{
                        padding: '16px 20px',
                        backgroundColor: '#ECFDF5',
                        border: '1px solid #A7F3D0',
                        borderRadius: 'var(--radius-md)',
                        marginBottom: '20px',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px' }}>
                        <Activity size={20} color="#047857" style={{ flexShrink: 0, marginTop: '2px' }} />
                        <div>
                          <h4 style={{ fontSize: '14px', fontWeight: 700, color: '#065F46', margin: '0 0 4px 0' }}>
                            五大教育遊戲全域參數與遊玩紀錄（PostgreSQL 即時持久化）
                          </h4>
                          <p style={{ fontSize: '12px', color: '#065F46', margin: 0, lineHeight: 1.6 }}>
                            所有開關、關卡倒數秒數、容差門檻、關卡數與計分倍率均直接儲存於 PostgreSQL <code>GameConfigSetting</code>，變更即刻同步並寫入 <code>AuditLog</code>。
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Top Toolbar */}
                    <div
                      className="card"
                      style={{
                        padding: '16px 20px',
                        marginBottom: '20px',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: '12px',
                      }}
                    >
                      <div>
                        <h3 style={{ fontSize: '16px', fontWeight: 700, margin: '0 0 4px 0', color: 'var(--text-primary)' }}>
                          五大教育遊戲營運參數調整
                        </h3>
                        <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                          參數變更立即儲存資料庫並影響前台遊戲規則
                        </div>
                      </div>

                      <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                        {gameSettingFeedback && (
                          <span style={{ fontSize: '12px', color: '#15803D', fontWeight: 600 }}>
                            {gameSettingFeedback}
                          </span>
                        )}
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          onClick={fetchGameDbConfigs}
                          disabled={loadingGameConfigs}
                        >
                          <RefreshCw size={14} /> 重新整理
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          onClick={handleResetAllGameConfigs}
                          style={{ minHeight: '40px', color: '#DC2626', borderColor: '#FCA5A5' }}
                        >
                          <RefreshCw size={14} />
                          <span>全部重設為官方預設值</span>
                        </button>
                      </div>
                    </div>

                    {loadingGameConfigs && gameDbConfigs.length === 0 ? (
                      <div className="card" style={{ padding: '28px', textAlign: 'center' }}>載入教育遊戲參數與統計資料中...</div>
                    ) : (
                      <>
                        {/* Game Config Cards Grid */}
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))', gap: '20px' }}>
                          {gameDbConfigs.map((setting) => {
                            const key = setting.gameType;
                            return (
                              <div
                                key={key}
                                className="card"
                                style={{
                                  padding: '20px',
                                  border: '1px solid var(--border-default)',
                                  borderRadius: 'var(--radius-md)',
                                  backgroundColor: 'var(--surface-base)',
                                  display: 'flex',
                                  flexDirection: 'column',
                                  justifyContent: 'space-between',
                                }}
                              >
                                <div>
                                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                                    <h4 style={{ fontSize: '15px', fontWeight: 700, margin: 0, color: 'var(--text-primary)' }}>
                                      {setting.gameName}
                                    </h4>
                                    <span
                                      style={{
                                        fontSize: '11px',
                                        fontWeight: 700,
                                        padding: '2px 8px',
                                        borderRadius: '12px',
                                        backgroundColor: setting.isEnabled ? '#DCFCE7' : '#FEE2E2',
                                        color: setting.isEnabled ? '#15803D' : '#991B1B',
                                      }}
                                    >
                                      {setting.isEnabled ? '正常開放中' : '已停用維護'}
                                    </span>
                                  </div>
                                  <div style={{ fontSize: '12px', color: '#64748B', marginBottom: '12px' }}>
                                    累計遊玩 {setting.stats.totalPlays} 次 · 平均得分 {setting.stats.averageScore ?? '--'}
                                  </div>

                                  <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginBottom: '16px' }}>
                                    <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '13px', fontWeight: 600 }}>
                                      <input
                                        type="checkbox"
                                        checked={setting.isEnabled}
                                        onChange={(e) => handleUpdateGameConfig(key, { isEnabled: e.target.checked })}
                                        style={{ width: '16px', height: '16px' }}
                                      />
                                      <span>允許學員遊玩此遊戲</span>
                                    </label>

                                    <div>
                                      <label style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', fontWeight: 600, marginBottom: '4px' }}>
                                        <span>關卡倒數計時（秒）：</span>
                                        <span style={{ color: 'var(--text-muted)' }}>{setting.timeLimitSeconds === 0 ? '無時間限制' : `${setting.timeLimitSeconds} 秒`}</span>
                                      </label>
                                      <input
                                        type="number"
                                        min={0}
                                        max={300}
                                        step={5}
                                        value={setting.timeLimitSeconds}
                                        onChange={(e) => {
                                          const val = Math.max(0, Math.min(300, Number(e.target.value) || 0));
                                          void handleUpdateGameConfig(key, { timeLimitSeconds: val });
                                        }}
                                        style={{ width: '100%', padding: '6px 10px', fontSize: '13px', borderRadius: '4px', border: '1px solid var(--border-default)' }}
                                      />
                                    </div>

                                    <div>
                                      <label style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', fontWeight: 600, marginBottom: '4px' }}>
                                        <span>比對容差門檻（%）：</span>
                                        <span style={{ color: 'var(--text-muted)' }}>{setting.tolerancePercentage}%</span>
                                      </label>
                                      <input
                                        type="number"
                                        min={0}
                                        max={50}
                                        step={1}
                                        value={setting.tolerancePercentage}
                                        onChange={(e) => {
                                          const val = Math.max(0, Math.min(50, Number(e.target.value) || 0));
                                          void handleUpdateGameConfig(key, { tolerancePercentage: val });
                                        }}
                                        style={{ width: '100%', padding: '6px 10px', fontSize: '13px', borderRadius: '4px', border: '1px solid var(--border-default)' }}
                                      />
                                    </div>

                                    <div className="ctk-grid-2-responsive" style={{ gap: '8px' }}>
                                      <div>
                                        <label style={{ fontSize: '12px', fontWeight: 600 }}>關卡數</label>
                                        <input
                                          type="number"
                                          min={1}
                                          max={10}
                                          value={setting.levelCount}
                                          onChange={(e) => {
                                            const val = Math.max(1, Math.min(10, Number(e.target.value) || 4));
                                            void handleUpdateGameConfig(key, { levelCount: val });
                                          }}
                                          style={{ width: '100%', padding: '6px 10px', fontSize: '13px', borderRadius: '4px', border: '1px solid var(--border-default)' }}
                                        />
                                      </div>
                                      <div>
                                        <label style={{ fontSize: '12px', fontWeight: 600 }}>計分倍率</label>
                                        <input
                                          type="number"
                                          min={0.5}
                                          max={3.0}
                                          step={0.1}
                                          value={setting.scoreMultiplier}
                                          onChange={(e) => {
                                            const val = Math.max(0.5, Math.min(3.0, Number(e.target.value) || 1.0));
                                            void handleUpdateGameConfig(key, { scoreMultiplier: val });
                                          }}
                                          style={{ width: '100%', padding: '6px 10px', fontSize: '13px', borderRadius: '4px', border: '1px solid var(--border-default)' }}
                                        />
                                      </div>
                                    </div>
                                  </div>
                                </div>

                                <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: '10px', fontSize: '11px', color: 'var(--text-muted)', display: 'flex', justifyContent: 'space-between' }}>
                                  <span>識別碼: {setting.gameType}</span>
                                  <span>更新: {new Date(setting.updatedAt).toLocaleString('zh-TW')}</span>
                                </div>
                              </div>
                            );
                          })}
                        </div>

                        {/* Recent Game Sessions */}
                        <div className="card" style={{ padding: '18px', marginTop: '20px' }}>
                          <h4 style={{ margin: '0 0 10px', fontSize: '15px', fontWeight: 700 }}>近期學員遊戲參與紀錄 ({gameRecentSessions.length} 筆)</h4>
                          {gameRecentSessions.length === 0 ? (
                            <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>尚無資料庫遊玩場次紀錄。</div>
                          ) : (
                            <div style={{ display: 'grid', gap: '6px', fontSize: '12px' }}>
                              {gameRecentSessions.map((gs) => (
                                <div key={gs.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 8px', borderBottom: '1px solid #F1F5F9' }}>
                                  <span><strong>{gs.player?.displayName || '匿名/體驗學員'}</strong> · {gs.gameType} (Lv.{gs.level})</span>
                                  <span>分數 {gs.score} · {new Date(gs.createdAt).toLocaleString('zh-TW')}</span>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                )}

                {/* Tab: Email Notification System Operations (CTK-EMAIL-01) */}
                {activeTab === 'email' && (
                  <div className="container" style={{ marginTop: '24px' }}>
                    <AdminEmailManagementPanel adminEmail={user?.email} />
                  </div>
                )}

                {/* Tab: Platform Announcements Management (Real PostgreSQL API) */}
                {activeTab === 'announcements' && (
                  <div className="container" style={{ marginTop: '24px' }}>
                    <div className="card" style={{ padding: '24px', marginBottom: '20px' }}>
                      <h2 style={{ fontSize: '18px', fontWeight: 700, marginBottom: '12px' }}>發布新平台公告</h2>
                      <form onSubmit={handleCreateAnnouncement} style={{ display: 'grid', gap: '12px' }}>
                        <input
                          type="text"
                          placeholder="公告標題（例：115年度網頁設計丙級題庫更新通知）"
                          value={announcementTitle}
                          onChange={(e) => setAnnouncementTitle(e.target.value)}
                          maxLength={150}
                          style={{ width: '100%', padding: '10px 12px', borderRadius: '6px', border: '1px solid var(--border-default)', fontSize: '14px' }}
                          required
                        />
                        <textarea
                          placeholder="公告詳細內容..."
                          value={announcementContent}
                          onChange={(e) => setAnnouncementContent(e.target.value)}
                          maxLength={5000}
                          rows={3}
                          style={{ width: '100%', padding: '10px 12px', borderRadius: '6px', border: '1px solid var(--border-default)', fontSize: '14px' }}
                          required
                        />
                        <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', alignItems: 'center' }}>
                          <select
                            value={announcementCategory}
                            onChange={(e) => setAnnouncementCategory(e.target.value as 'GENERAL' | 'EXAM_NEWS' | 'MAINTENANCE')}
                            style={{ padding: '8px 10px', borderRadius: '6px', border: '1px solid var(--border-default)', fontSize: '13px' }}
                          >
                            <option value="GENERAL">一般公告</option>
                            <option value="EXAM_NEWS">檢定資訊</option>
                            <option value="MAINTENANCE">系統維運</option>
                          </select>
                          <select
                            value={announcementTargetRole}
                            onChange={(e) => setAnnouncementTargetRole(e.target.value as 'ALL' | 'STUDENT' | 'TEACHER')}
                            style={{ padding: '8px 10px', borderRadius: '6px', border: '1px solid var(--border-default)', fontSize: '13px' }}
                          >
                            <option value="ALL">全體對象</option>
                            <option value="STUDENT">僅限學習者</option>
                            <option value="TEACHER">僅限教育者</option>
                          </select>
                          <select
                            value={announcementStatus}
                            onChange={(e) => setAnnouncementStatus(e.target.value as 'DRAFT' | 'PUBLISHED')}
                            style={{ padding: '8px 10px', borderRadius: '6px', border: '1px solid var(--border-default)', fontSize: '13px' }}
                          >
                            <option value="PUBLISHED">立即發布</option>
                            <option value="DRAFT">儲存為草稿</option>
                          </select>
                          <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '13px' }}>
                            <input
                              type="checkbox"
                              checked={announcementPinned}
                              onChange={(e) => setAnnouncementPinned(e.target.checked)}
                            />
                            <span>置頂顯示</span>
                          </label>
                          <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: 'var(--text-secondary)' }}>
                            <span>排程發布：</span>
                            <input
                              type="datetime-local"
                              value={announcementScheduledAt}
                              onChange={(e) => setAnnouncementScheduledAt(e.target.value)}
                              style={{ padding: '6px 8px', borderRadius: '6px', border: '1px solid var(--border-default)', fontSize: '12px' }}
                            />
                          </label>
                          <button type="submit" className="btn btn-primary btn-sm" disabled={submittingAnnouncement}>
                            {submittingAnnouncement ? '送出中...' : '建立公告'}
                          </button>
                        </div>
                      </form>
                    </div>

                    {editingAnnouncement && (
                      <div className="card" style={{ padding: '20px', marginBottom: '20px', border: '1px solid #BDA77E', backgroundColor: '#FAF8F2' }}>
                        <h3 style={{ fontSize: '15px', fontWeight: 700, margin: '0 0 10px' }}>編輯公告內容：{editingAnnouncement.title}</h3>
                        <form onSubmit={handleSaveEditAnnouncement} style={{ display: 'grid', gap: '10px' }}>
                          <input type="text" value={editAnnTitle} onChange={(e) => setEditAnnTitle(e.target.value)} required style={{ padding: '8px 10px', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '13px' }} />
                          <textarea rows={3} value={editAnnContent} onChange={(e) => setEditAnnContent(e.target.value)} required style={{ padding: '8px 10px', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '13px' }} />
                          <div style={{ display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'wrap' }}>
                            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '13px' }}>
                              <input type="checkbox" checked={editAnnPinned} onChange={(e) => setEditAnnPinned(e.target.checked)} />
                              <span>置頂顯示</span>
                            </label>
                            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '12px' }}>
                              <span>排程時間：</span>
                              <input type="datetime-local" value={editAnnScheduledAt} onChange={(e) => setEditAnnScheduledAt(e.target.value)} style={{ padding: '6px 8px', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '12px' }} />
                            </label>
                            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditingAnnouncement(null)}>取消</button>
                            <button type="submit" className="btn btn-primary btn-sm" disabled={submittingAnnouncement}>儲存編輯</button>
                          </div>
                        </form>
                      </div>
                    )}

                    <div className="card" style={{ padding: '24px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                        <h3 style={{ fontSize: '16px', fontWeight: 700, margin: 0 }}>現有公告列表（共 {announcements.length} 筆）</h3>
                        <button type="button" className="btn btn-outline btn-sm" onClick={fetchAnnouncements} disabled={loadingAnnouncements}>
                          {loadingAnnouncements ? '載入中...' : '重新載入'}
                        </button>
                      </div>
                      {announcements.length === 0 ? (
                        <EmptyState title="尚無平台公告" description="可透過上方表單發布正式公告或維運通知。" />
                      ) : (
                        <div style={{ display: 'grid', gap: '12px' }}>
                          {announcements.map((item) => (
                            <div
                              key={item.id}
                              style={{
                                border: '1px solid var(--border-subtle)',
                                borderRadius: '8px',
                                padding: '14px 16px',
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'flex-start',
                                gap: '12px',
                                flexWrap: 'wrap',
                              }}
                            >
                              <div style={{ flex: 1, minWidth: '240px' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '6px' }}>
                                  <span className={`badge ${item.status === 'PUBLISHED' ? 'badge-gold' : 'badge-neutral'}`}>{item.status}</span>
                                  {item.isPinned && <span className="badge badge-neutral">置頂</span>}
                                  <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{item.category} · {item.targetRole}</span>
                                </div>
                                <div style={{ fontWeight: 700, fontSize: '15px', marginBottom: '4px' }}>{item.title}</div>
                                <div style={{ fontSize: '13px', color: 'var(--text-secondary)', whiteSpace: 'pre-wrap' }}>{item.content}</div>
                              </div>
                              <div style={{ display: 'flex', gap: '8px' }}>
                                <button type="button" className="btn btn-outline btn-sm" onClick={() => handleStartEditAnnouncement(item)}>
                                  編輯
                                </button>
                                <button type="button" className="btn btn-outline btn-sm" onClick={() => handleToggleAnnouncementStatus(item)}>
                                  {item.status === 'PUBLISHED' ? '封存' : '發布'}
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-outline btn-sm"
                                  style={{ color: '#DC2626', borderColor: '#DC2626' }}
                                  onClick={() => handleDeleteAnnouncement(item)}
                                >
                                  刪除
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {questionRevisionsModal && (
                  <div style={{ position: 'fixed', inset: 0, zIndex: 1200, backgroundColor: 'rgba(15,23,42,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px' }}>
                    <div className="card" style={{ maxWidth: '620px', width: '100%', maxHeight: '80vh', overflowY: 'auto', padding: '20px', backgroundColor: '#FFFFFF' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                        <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 700 }}>題目版本與編修歷史 (目前 v{questionRevisionsModal.question.version ?? 1})</h3>
                        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setQuestionRevisionsModal(null)}><X size={16} /></button>
                      </div>
                      <div style={{ fontSize: '12px', color: '#475569', marginBottom: '10px' }}>
                        來源：{questionRevisionsModal.question.sourceName} · {questionRevisionsModal.question.isOfficialProtected ? '官方原題保護中' : '平台補編題目'}
                      </div>
                      {questionRevisionsModal.revisions.length === 0 ? (
                        <div style={{ fontSize: '12px', color: '#64748B' }}>此題目目前為初始版本，尚無歷史修訂紀錄。</div>
                      ) : (
                        <div style={{ display: 'grid', gap: '8px' }}>
                          {questionRevisionsModal.revisions.map((r) => (
                            <div key={r.id} style={{ padding: '8px 10px', borderRadius: '6px', border: '1px solid #E2E8F0', fontSize: '12px' }}>
                              <div><strong>v{r.version}</strong> · {r.note || '修訂紀錄'}</div>
                              <div style={{ color: '#64748B' }}>編修人：{r.editedBy?.displayName || '系統'} · {new Date(r.createdAt).toLocaleString('zh-TW')}</div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Drawer: Teacher Application Case Detail, Private Documents & Review History Timeline */}
                {detailDrawerApp && (
                  <div
                    style={{
                      position: 'fixed',
                      inset: 0,
                      backgroundColor: 'rgba(15, 23, 42, 0.55)',
                      display: 'flex',
                      justifyContent: 'flex-end',
                      zIndex: 9998,
                    }}
                    onClick={() => setDetailDrawerApp(null)}
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="case-detail-drawer-title"
                  >
                    <div
                      style={{
                        width: '100%',
                        maxWidth: '560px',
                        height: '100vh',
                        backgroundColor: '#FFFFFF',
                        boxShadow: 'var(--shadow-xl)',
                        padding: '24px',
                        overflowY: 'auto',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '18px',
                      }}
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-subtle)', paddingBottom: '14px' }}>
                        <div>
                          <h3 id="case-detail-drawer-title" style={{ fontSize: '18px', fontWeight: 700, margin: 0 }}>
                            教師資格審核案件詳情
                          </h3>
                          <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '2px' }}>
                            案件編號：{detailDrawerApp.id}
                          </div>
                        </div>
                        <button
                          type="button"
                          className="btn btn-outline btn-xs"
                          onClick={() => setDetailDrawerApp(null)}
                          aria-label="關閉詳情抽屜"
                        >
                          <X size={16} />
                        </button>
                      </div>

                      {loadingDetailDrawer ? (
                        <div style={{ padding: '32px', textAlign: 'center', color: 'var(--text-muted)' }}>
                          <RefreshCw size={22} className="animate-spin" style={{ margin: '0 auto 10px' }} />
                          <div>載入案件完整證明文件與審核歷程中...</div>
                        </div>
                      ) : (
                        <>
                          {/* Applicant Metadata */}
                          <div style={{ padding: '14px', backgroundColor: 'var(--surface-sunken)', borderRadius: '8px', fontSize: '13px', lineHeight: 1.7 }}>
                            <div><strong>申請人：</strong>{detailDrawerApp.user?.displayName || '—'} ({detailDrawerApp.user?.email || '—'})</div>
                            <div><strong>目前狀態：</strong><span className="badge badge-gold">{detailDrawerApp.status}</span></div>
                            <div><strong>任教學校：</strong>{detailDrawerApp.schoolName}</div>
                            <div><strong>任教學科：</strong>{detailDrawerApp.subject}</div>
                            <div><strong>申請說明：</strong>{detailDrawerApp.reason}</div>
                            {detailDrawerApp.revisionDueAt && (
                              <div><strong>補件期限：</strong>{new Date(detailDrawerApp.revisionDueAt).toLocaleString('zh-TW')}</div>
                            )}
                            {detailDrawerApp.proofUrl && (
                              <div>
                                <strong>公開連結：</strong>
                                <a href={detailDrawerApp.proofUrl} target="_blank" rel="noopener noreferrer" style={{ color: '#2563EB' }}>
                                  {detailDrawerApp.proofUrl}
                                </a>
                              </div>
                            )}
                          </div>

                          {/* Private Verification Documents */}
                          <div style={{ border: '1px solid var(--border-default)', borderRadius: '8px', padding: '14px' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 700, fontSize: '14px', marginBottom: '10px' }}>
                              <ShieldCheck size={16} color="var(--color-brand-deep-slate)" />
                              <span>私有證明文件 ({detailDrawerApp.documents?.length || 0} 份)</span>
                            </div>
                            {!detailDrawerApp.documents || detailDrawerApp.documents.length === 0 ? (
                              <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                                申請人尚未上傳私有證明文件。
                              </div>
                            ) : (
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                                {detailDrawerApp.documents.map((doc) => (
                                  <div
                                    key={doc.id}
                                    style={{
                                      display: 'flex',
                                      justifyContent: 'space-between',
                                      alignItems: 'center',
                                      gap: '10px',
                                      padding: '10px',
                                      backgroundColor: 'var(--surface-sunken)',
                                      borderRadius: '6px',
                                      fontSize: '12px',
                                      flexWrap: 'wrap',
                                    }}
                                  >
                                    <div style={{ minWidth: 0, flex: 1 }}>
                                      <div style={{ fontWeight: 600, wordBreak: 'break-all' }}>{doc.originalFileName}</div>
                                      <div style={{ color: 'var(--text-muted)', fontSize: '11px' }}>
                                        {doc.mimeType} · {(doc.fileSizeBytes / 1024).toFixed(1)} KB · SHA-256: {doc.sha256Hash.slice(0, 12)}…
                                      </div>
                                      <div style={{ color: 'var(--text-muted)', fontSize: '11px' }}>
                                        狀態：{doc.status}
                                        {doc.expiresAt ? ` · 預計清理日：${new Date(doc.expiresAt).toLocaleDateString('zh-TW')}` : ''}
                                      </div>
                                    </div>
                                    {doc.status === 'ACTIVE' && (
                                      <button
                                        type="button"
                                        className="btn btn-primary btn-xs"
                                        disabled={viewingAdminDocId === doc.id}
                                        onClick={() => handleAdminViewDocument(detailDrawerApp.id, doc.id)}
                                        style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                                      >
                                        <ExternalLink size={12} />
                                        <span>{viewingAdminDocId === doc.id ? '產生中...' : '安全檢視（120 秒）'}</span>
                                      </button>
                                    )}
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>

                          {/* Immutable Review History Timeline */}
                          <div style={{ border: '1px solid var(--border-default)', borderRadius: '8px', padding: '14px' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 700, fontSize: '14px', marginBottom: '10px' }}>
                              <Clock size={16} color="var(--color-brand-gold)" />
                              <span>不可竄改審核歷程時間軸 ({detailDrawerApp.reviewLogs?.length || 0} 筆)</span>
                            </div>
                            {!detailDrawerApp.reviewLogs || detailDrawerApp.reviewLogs.length === 0 ? (
                              <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>尚無歷程紀錄。</div>
                            ) : (
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                                {detailDrawerApp.reviewLogs.map((entry) => (
                                  <div
                                    key={entry.id}
                                    style={{
                                      borderLeft: '3px solid var(--color-brand-gold)',
                                      paddingLeft: '10px',
                                      fontSize: '12px',
                                      lineHeight: 1.5,
                                    }}
                                  >
                                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
                                      <strong style={{ color: 'var(--color-brand-charcoal)' }}>
                                        {entry.action}
                                        {entry.previousStatus || entry.nextStatus
                                          ? ` (${entry.previousStatus || '—'} → ${entry.nextStatus || '—'})`
                                          : ''}
                                      </strong>
                                      <span style={{ color: 'var(--text-muted)', fontSize: '11px' }}>
                                        {new Date(entry.createdAt).toLocaleString('zh-TW')}
                                      </span>
                                    </div>
                                    <div style={{ color: 'var(--text-muted)', fontSize: '11px' }}>
                                      操作者：{entry.actor?.displayName || '系統'} ({entry.actorRole})
                                    </div>
                                    {entry.note && <div style={{ color: 'var(--text-secondary)', marginTop: '2px' }}>{entry.note}</div>}
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>

                          {/* Quick Actions in Drawer */}
                          {(detailDrawerApp.status === 'PENDING' || detailDrawerApp.status === 'RESUBMITTED') && (
                            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', paddingTop: '8px', borderTop: '1px solid var(--border-subtle)' }}>
                              <button type="button" className="btn btn-primary btn-sm" onClick={() => handleApprove(detailDrawerApp)}>
                                核准資格
                              </button>
                              <button
                                type="button"
                                className="btn btn-outline btn-sm"
                                style={{ color: '#B45309', borderColor: '#F59E0B' }}
                                onClick={() => handleRequestRevision(detailDrawerApp)}
                              >
                                要求補件
                              </button>
                              <button
                                type="button"
                                className="btn btn-outline btn-sm"
                                style={{ color: '#DC2626', borderColor: '#DC2626' }}
                                onClick={() => handleReject(detailDrawerApp)}
                              >
                                退回申請
                              </button>
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                )}

                {/* Modal: Review Decision (Approve / Request Revision / Reject) */}
                {reviewModalApp && (
                  <div
                    style={{
                      position: 'fixed',
                      top: 0,
                      left: 0,
                      right: 0,
                      bottom: 0,
                      backgroundColor: 'rgba(15, 23, 42, 0.65)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      zIndex: 9999,
                      padding: '16px',
                    }}
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="review-decision-title"
                  >
                    <div className="card" style={{ maxWidth: '500px', width: '100%', padding: '24px', backgroundColor: '#FFFFFF' }}>
                      <h3 id="review-decision-title" style={{ fontSize: '18px', fontWeight: 700, margin: '0 0 12px 0' }}>
                        {reviewAction === 'approve'
                          ? '核准教師資格申請'
                          : reviewAction === 'request_revision'
                            ? '要求申請人補充證明資料'
                            : '退回教師資格申請'}
                      </h3>
                      <p style={{ fontSize: '13px', color: 'var(--text-muted)', marginBottom: '14px' }}>
                        申請人：<strong>{reviewModalApp.user?.displayName}</strong> ({reviewModalApp.schoolName} - {reviewModalApp.subject})
                      </p>

                      {reviewAction === 'request_revision' && (
                        <div style={{ marginBottom: '12px' }}>
                          <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: '6px' }}>
                            補件期限天數：
                          </label>
                          <select
                            value={revisionDueDays}
                            onChange={(e) => setRevisionDueDays(Number(e.target.value))}
                            style={{
                              width: '100%',
                              padding: '8px 10px',
                              borderRadius: '4px',
                              border: '1px solid var(--border-default)',
                              fontSize: '13px',
                            }}
                          >
                            <option value={7}>7 天內補件</option>
                            <option value={14}>14 天內補件（建議）</option>
                            <option value={30}>30 天內補件</option>
                          </select>
                        </div>
                      )}

                      <div style={{ marginBottom: '16px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                          <label style={{ fontSize: '13px', fontWeight: 600 }}>
                            {reviewAction === 'approve'
                              ? '審核備註與通知理由（選填）：'
                              : reviewAction === 'request_revision'
                                ? '具體補件說明（必填，至少 10 字）：'
                                : '退回審核原因（必填，至少 10 字）：'}
                          </label>
                          <span
                            style={{
                              fontSize: '11px',
                              color:
                                reviewAction === 'approve' || reviewNote.trim().length >= 10
                                  ? '#15803D'
                                  : '#DC2626',
                            }}
                          >
                            {reviewNote.trim().length} / 500 字
                          </span>
                        </div>
                        <textarea
                          value={reviewNote}
                          onChange={(e) => setReviewNote(e.target.value)}
                          placeholder={
                            reviewAction === 'request_revision'
                              ? '例如：請補充任職學校在職證明或教師聘書掃描檔（PDF 或清晰圖片），以便完成審核。'
                              : reviewAction === 'reject'
                                ? '請詳細說明退回原因（至少 10 字），系統將留存不可竄改審核歷程並通知申請人。'
                                : '審核通過，已開通教師教學主控台權限'
                          }
                          style={{
                            width: '100%',
                            minHeight: '90px',
                            padding: '8px 12px',
                            borderRadius: '4px',
                            border: '1px solid var(--border-default)',
                            fontSize: '13px',
                          }}
                          maxLength={500}
                        />
                      </div>

                      {reviewFeedback && (
                        <div style={{ fontSize: '12px', color: '#DC2626', marginBottom: '12px' }}>
                          {reviewFeedback}
                        </div>
                      )}

                      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          onClick={() => setReviewModalApp(null)}
                          disabled={submittingReview}
                        >
                          取消
                        </button>
                        <button
                          type="button"
                          className={`btn btn-sm ${reviewAction === 'approve' ? 'btn-primary' : 'btn-outline'}`}
                          style={
                            reviewAction === 'reject'
                              ? { color: '#DC2626', borderColor: '#DC2626' }
                              : reviewAction === 'request_revision'
                                ? { color: '#B45309', borderColor: '#F59E0B' }
                                : {}
                          }
                          onClick={submitReviewDecision}
                          disabled={submittingReview}
                        >
                          {submittingReview
                            ? '處理中...'
                            : reviewAction === 'approve'
                              ? '確認核准'
                              : reviewAction === 'request_revision'
                                ? '確認要求補件'
                                : '確認退回'}
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
        </>
      )}
    </AdminLayout>
  );
};
