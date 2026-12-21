import React, { useState, useEffect } from 'react';
const formatPracticalTaskGroupLabel = (taskNumber: number, title?: string) =>
  title ? `實作模組 ${taskNumber}｜${title}` : `實作模組 ${taskNumber}`;
import {
  School,
  Users,
  Award,
  AlertCircle,
  Download,
  PlusCircle,
  Sparkles,
  CheckCircle2,
  Clock,
  XCircle,
  RefreshCw,
  BookOpen,
  FileCheck2,
  Search,
  Layers,
  Bell,
  CheckSquare,
  Copy,
  Trash2,
  Info,
  X,
  Check,
  UserCheck,
  Gamepad2,
  Star,
  Edit3,
  ClipboardList,
  FolderKanban,
  SlidersHorizontal,
  RotateCcw,
} from 'lucide-react';
import { Navbar } from '../../components/Navbar';
import { UserAvatarBadge } from '../../components/UserAvatarBadge';
import { getPreferredDisplayName } from '../../utils/userDisplay';
import { TeacherResourcesAdminPanel } from '../../components/resources/TeacherResourcesAdminPanel';
import { TeacherQuestionBankPanel } from '../../components/teacher/TeacherQuestionBankPanel';
import { TeacherExamPaperCenterPanel } from '../../components/teacher/TeacherExamPaperCenterPanel';
import { TeacherPdfQuestionLinkPanel } from '../../components/teacher/TeacherPdfQuestionLinkPanel';
import { AnnouncementBanner } from '../../components/AnnouncementBanner';
import { Footer } from '../../components/Footer';
import { StatCard, EmptyState, GlassSurface, GlassCard, GlassPanel, GlassButton } from '../../components/common';
import {
  TeacherLayoutPreferences,
  getTeacherLayoutPrefs,
  saveTeacherLayoutPrefs,
  resetTeacherLayoutPrefs,
  areTeacherLayoutPrefsEqual,
} from '../../utils/teacherLayoutStorage';
import { useToast } from '../../components/common/ToastProvider';
import { useAuth } from '../../context/AuthContext';
import { useNavigation } from '../../context/NavigationContext';
import {
  teacherApi,
  TeacherApplication,
  classroomApi,
  ClassroomItem,
  ClassroomMemberItem,
  ClassAssignmentItem,
  ClassroomAnalyticsResponse,
  StudentClassroomProgressResponse,
} from '../../services/api';
import { ALL_OFFICIAL_THEORY_QUESTIONS } from '../../data/questionBankAdapter';
interface TaskStep {
  stepNumber: number;
  title: string;
  description?: string;
  goal?: string;
  targetFile?: string;
  estimatedMinutes?: number;
  [key: string]: any;
}
interface UnifiedTaskCurriculum {
  taskId: number;
  title: string;
  code?: string;
  steps: TaskStep[];
  [key: string]: any;
}
const UNIFIED_PRACTICAL_CURRICULUM_MAP: Record<number, UnifiedTaskCurriculum> = {};
import {
  GameTypeKey,
  TeacherGameTask,
  GAME_TYPE_METADATA,
  getAssignedGameTasks,
  assignGameTask,
  updateGameTask,
  revokeGameTask,
  hasTeacherAssignmentPermission,
} from '../../utils/teacherGameTaskManager';

const UNIFIED_PRACTICAL_TASKS: UnifiedTaskCurriculum[] = Object.values(UNIFIED_PRACTICAL_CURRICULUM_MAP);

interface TeacherDashboardPageProps {
  onOpenTeacherApply?: () => void;
}

export const TeacherDashboardPage: React.FC<TeacherDashboardPageProps> = ({ onOpenTeacherApply }) => {
  const { user, openAuth, openProfileSettings } = useAuth();
  const preferredTeacherName = getPreferredDisplayName(user, '認證教師教學主控台');
  const { goToHome } = useNavigation();

  const userId = user?.id || 'demo-teacher';

  // Active view tab ('roster' | 'question-bank' | 'paper-builder' | 'assignments' | 'benchmark' | 'curriculum' | 'resources' | 'announcements' | 'game-tasks')
  const [activeTab, setActiveTab] = useState<
    | 'roster'
    | 'question-bank'
    | 'paper-builder'
    | 'assignments'
    | 'benchmark'
    | 'curriculum'
    | 'resources'
    | 'pdf-links'
    | 'announcements'
    | 'game-tasks'
  >('roster');
  const { showToast } = useToast();
  const [editingClassModalOpen, setEditingClassModalOpen] = useState(false);
  const [editClassName, setEditClassName] = useState('');
  const [editClassDesc, setEditClassDesc] = useState('');
  const [updatingClass, setUpdatingClass] = useState(false);
  const [preselectedPaperQuestionIds, setPreselectedPaperQuestionIds] = useState<string[]>([]);

  // Real DB Class Assignments States (PostgreSQL 17 Sandbox)
  const [assignments, setAssignments] = useState<ClassAssignmentItem[]>([]);
  const [loadingAssignments, setLoadingAssignments] = useState<boolean>(false);
  const [assignmentsError, setAssignmentsError] = useState<string | null>(null);
  const [assignmentSuccessMsg, setAssignmentSuccessMsg] = useState<string | null>(null);
  const [assignmentTitle, setAssignmentTitle] = useState<string>('');
  const [assignmentType, setAssignmentType] = useState<'MOCK_EXAM' | 'PRACTICAL_TASK'>('MOCK_EXAM');
  const [assignmentDeadline, setAssignmentDeadline] = useState<string>(
    new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 16)
  );
  const [assignmentPassingScore, setAssignmentPassingScore] = useState<number>(60);
  const [creatingAssignment, setCreatingAssignment] = useState<boolean>(false);

  // Game Task Assignment States (P14-GAM-014 Local Prototype)
  const [assignedGameTasks, setAssignedGameTasks] = useState<TeacherGameTask[]>([]);
  const [selectedGameType, setSelectedGameType] = useState<GameTypeKey>('puzzle');
  const [selectedGameLevel, setSelectedGameLevel] = useState<number>(1);
  const [selectedTargetStars, setSelectedTargetStars] = useState<number>(2);
  const [taskDueDate, setTaskDueDate] = useState<string>(
    new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0]
  );
  const [taskDescription, setTaskDescription] = useState<string>('');
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [editStars, setEditStars] = useState<number>(2);
  const [editDueDate, setEditDueDate] = useState<string>('');
  const [editDescription, setEditDescription] = useState<string>('');

  // Teacher Application Status State
  const [application, setApplication] = useState<TeacherApplication | null>(null);
  const [loadingApp, setLoadingApp] = useState<boolean>(true);
  const [appError, setAppError] = useState<string | null>(null);

  // Certified Teacher Self-Profile States (CTK-FINAL-COMPLETION-01 C4)
  const [profileSchoolName, setProfileSchoolName] = useState<string>('');
  const [profileDepartment, setProfileDepartment] = useState<string>('');
  const [profileTitle, setProfileTitle] = useState<string>('');
  const [profileEditing, setProfileEditing] = useState<boolean>(false);
  const [savingProfile, setSavingProfile] = useState<boolean>(false);
  const [profileError, setProfileError] = useState<string | null>(null);

  // Classroom Management States
  const [classrooms, setClassrooms] = useState<ClassroomItem[]>([]);
  const [loadingClassrooms, setLoadingClassrooms] = useState<boolean>(false);
  const [classroomsError, setClassroomsError] = useState<string | null>(null);
  const [selectedClassId, setSelectedClassId] = useState<string | null>(null);

  // Student Roster States
  const [members, setMembers] = useState<ClassroomMemberItem[]>([]);
  const [loadingMembers, setLoadingMembers] = useState<boolean>(false);
  const [membersError, setMembersError] = useState<string | null>(null);
  const [memberSearch, setMemberSearch] = useState<string>('');

  // Classroom Analytics States (INT-004)
  const [classroomAnalytics, setClassroomAnalytics] = useState<ClassroomAnalyticsResponse | null>(null);
  const [classroomHotspots, setClassroomHotspots] = useState<
    Array<{
      questionId: string;
      officialNumber: number | null;
      sectionCode: string;
      sectionTitle: string;
      questionText: string;
      totalWrongCount: number;
      affectedStudentsCount: number;
      unresolvedCount: number;
    }>
  >([]);
  const [loadingAnalytics, setLoadingAnalytics] = useState<boolean>(false);

  // Student Progress Modal States (INT-004)
  const [studentProgressModalOpen, setStudentProgressModalOpen] = useState<boolean>(false);
  const [selectedStudentProgress, setSelectedStudentProgress] = useState<StudentClassroomProgressResponse | null>(null);
  const [loadingStudentProgress, setLoadingStudentProgress] = useState<boolean>(false);
  const [studentProgressError, setStudentProgressError] = useState<string | null>(null);

  // Assignment Submissions Modal States (Sprint Task 2)
  const [submissionsModalOpen, setSubmissionsModalOpen] = useState<boolean>(false);
  const [selectedAssignmentForSubmissions, setSelectedAssignmentForSubmissions] = useState<ClassAssignmentItem | null>(null);
  const [assignmentSubmissions, setAssignmentSubmissions] = useState<Array<{
    student: { id: string; email: string; displayName: string; avatarUrl?: string | null };
    status: 'COMPLETED' | 'PENDING';
    isCompleted: boolean;
    score: number | null;
    isPassed: boolean | null;
    submittedAt: string | null;
  }>>([]);
  const [loadingSubmissions, setLoadingSubmissions] = useState<boolean>(false);
  const [submissionsError, setSubmissionsError] = useState<string | null>(null);

  // Modals & Forms
  const [isCreateClassModalOpen, setIsCreateClassModalOpen] = useState(false);
  const [createClassName, setCreateClassName] = useState('');
  const [createClassDesc, setCreateClassDesc] = useState('');
  const [createClassCertId, setCreateClassCertId] = useState('GENERAL');
  const [creatingClass, setCreatingClass] = useState(false);
  const [createClassError, setCreateClassError] = useState<string | null>(null);

  const [removeTargetMember, setRemoveTargetMember] = useState<ClassroomMemberItem | null>(null);
  const [removingMember, setRemovingMember] = useState(false);

  // Immediate UI feedback
  const [copiedJoinCode, setCopiedJoinCode] = useState<string | null>(null);
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);

  // Curriculum Inspector Filter State
  const [curriculumMode, setCurriculumMode] = useState<'theory' | 'practical'>('theory');
  const [questionSearch, setQuestionSearch] = useState<string>('');
  const [selectedTopic, setSelectedTopic] = useState<string>('all');
  const [selectedTaskIndex, setSelectedTaskIndex] = useState<number>(0);

  // Announcements State with LocalStorage Persistence
  const ANNOUNCEMENTS_KEY = `ctk_teacher_announcements:${userId}`;
  const [announcements, setAnnouncements] = useState<Array<{ id: string; title: string; content: string; date: string }>>(() => {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        const raw = window.localStorage.getItem(ANNOUNCEMENTS_KEY);
        if (raw) return JSON.parse(raw);
      }
    } catch { }
    return [
      {
        id: 'ann-1',
        title: '【班級通知】第一階段綜合模擬測驗公告',
        content: '請全體修課同學於本週完成學科 605 題基礎題目自測，及格門檻為 60 分。',
        date: '2026-11-12',
      },
      {
        id: 'ann-2',
        title: '【術科提醒】題組一版型與跑馬燈自評查核重點',
        content: '請務必參照 35 項自評表，確認跑馬燈 31 字完全無錯漏字、字型為標楷體、顏色為藍色 (#0000FF)。',
        date: '2026-11-14',
      },
    ];
  });
  const [newAnnTitle, setNewAnnTitle] = useState('');
  const [newAnnContent, setNewAnnContent] = useState('');

  // Teacher Dashboard Layout Configuration (Live Preview + Per-User Persistence)
  const [layoutPanelOpen, setLayoutPanelOpen] = useState<boolean>(false);
  const [savedLayoutPrefs, setSavedLayoutPrefs] = useState<TeacherLayoutPreferences>(() =>
    getTeacherLayoutPrefs(userId)
  );
  const [draftLayoutPrefs, setDraftLayoutPrefs] = useState<TeacherLayoutPreferences>(() =>
    getTeacherLayoutPrefs(userId)
  );

  useEffect(() => {
    const loaded = getTeacherLayoutPrefs(userId);
    setSavedLayoutPrefs(loaded);
    setDraftLayoutPrefs(loaded);
  }, [userId]);

  const isLayoutDraftDirty = !areTeacherLayoutPrefsEqual(draftLayoutPrefs, savedLayoutPrefs);

  const handleSaveLayoutPrefs = () => {
    const persisted = saveTeacherLayoutPrefs(userId, draftLayoutPrefs);
    setSavedLayoutPrefs(persisted);
    setDraftLayoutPrefs(persisted);
    showToast({
      type: 'success',
      title: '教師中心版面配置已儲存',
      message: '下次重新整理或登入後將自動套用目前配置。',
    });
  };

  const handleRevertLayoutPrefs = () => {
    setDraftLayoutPrefs(savedLayoutPrefs);
    showToast({
      type: 'info',
      title: '已取消未儲存的版面預覽',
      message: '已恢復為先前儲存的版面配置。',
    });
  };

  const handleResetLayoutPrefs = () => {
    const defaults = resetTeacherLayoutPrefs(userId);
    setSavedLayoutPrefs(defaults);
    setDraftLayoutPrefs(defaults);
    showToast({
      type: 'info',
      title: '已恢復教師中心預設版面',
      message: '導覽列、工作區寬度、密度與 KPI 顯示已還原為系統預設值。',
    });
  };

  // 1. Fetch Teacher Application
  const fetchApplication = async () => {
    setLoadingApp(true);
    setAppError(null);
    try {
      const res = await teacherApi.getMyApplication();
      if (res.success && res.data?.application) {
        setApplication(res.data.application);
      } else {
        setApplication(null);
      }
    } catch {
      setAppError('無法載入教師資格審核狀態，請檢查網路連線或稍後再試。');
    } finally {
      setLoadingApp(false);
    }
  };

  // 2. Fetch Teaching Classrooms
  const fetchTeachingClassrooms = async () => {
    setLoadingClassrooms(true);
    setClassroomsError(null);
    try {
      const res = await classroomApi.getMyTeachingClassrooms();
      if (res.success && res.data?.classrooms) {
        const list = res.data.classrooms;
        setClassrooms(list);
        if (list.length > 0) {
          setSelectedClassId((prev) => (prev && list.some((c) => c.id === prev) ? prev : list[0].id));
        } else {
          setSelectedClassId(null);
        }
      } else {
        setClassrooms([]);
        setSelectedClassId(null);
      }
    } catch {
      setClassroomsError('無法連線載入班級列表，請檢查網路連線或重整頁面。');
    } finally {
      setLoadingClassrooms(false);
    }
  };

  // 3. Fetch Members of Selected Classroom
  const fetchClassroomMembers = async (classId: string) => {
    if (!classId) {
      setMembers([]);
      return;
    }
    setLoadingMembers(true);
    setMembersError(null);
    try {
      const res = await classroomApi.getClassroomMembers(classId);
      if (res.success && res.data?.members) {
        setMembers(res.data.members);
      } else {
        setMembers([]);
      }
    } catch {
      setMembersError('無法載入學生名冊，請稍後再試。');
    } finally {
      setLoadingMembers(false);
    }
  };

  // 4. Load Assignments for Selected Classroom (PostgreSQL 17 Sandbox)
  const loadAssignments = async (classId: string) => {
    if (!classId) {
      setAssignments([]);
      return;
    }
    setLoadingAssignments(true);
    setAssignmentsError(null);
    try {
      const res = await classroomApi.listAssignments(classId);
      if (res.success && res.data?.assignments) {
        setAssignments(res.data.assignments);
      } else {
        setAssignments([]);
      }
    } catch (err: any) {
      setAssignments([]);
      setAssignmentsError(err?.message || '載入班級作業失敗');
    } finally {
      setLoadingAssignments(false);
    }
  };

  const handleCreateAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedClassId) {
      setAssignmentsError('請先選擇目標班級');
      return;
    }
    if (!assignmentTitle.trim()) {
      setAssignmentsError('請填寫作業名稱');
      return;
    }
    setCreatingAssignment(true);
    setAssignmentsError(null);
    try {
      const res = await classroomApi.createAssignment(selectedClassId, {
        title: assignmentTitle.trim(),
        type: assignmentType,
        deadline: new Date(assignmentDeadline).toISOString(),
        passingScore: Number(assignmentPassingScore) || 60,
      });
      if (res.success && res.data?.assignment) {
        setAssignmentSuccessMsg(`作業「${res.data.assignment.title}」已成功指派至班級！`);
        setAssignmentTitle('');
        loadAssignments(selectedClassId);
        setTimeout(() => setAssignmentSuccessMsg(null), 4000);
      } else {
        setAssignmentsError(res.error?.message || '指派作業失敗');
      }
    } catch (err: any) {
      setAssignmentsError(err?.message || '指派作業失敗');
    } finally {
      setCreatingAssignment(false);
    }
  };

  const handleDeleteAssignment = async (assignmentId: string, title: string) => {
    if (!selectedClassId) return;
    if (!window.confirm(`確定要撤銷作業「${title}」嗎？撤銷後學員將不再看到此指派。`)) return;
    try {
      const res = await classroomApi.deleteAssignment(selectedClassId, assignmentId);
      if (res.success) {
        setAssignmentSuccessMsg(`作業「${title}」已成功撤銷`);
        setAssignments((prev) => prev.filter((a) => a.id !== assignmentId));
        setTimeout(() => setAssignmentSuccessMsg(null), 4000);
      } else {
        setAssignmentsError(res.error?.message || '撤銷作業失敗');
      }
    } catch (err: any) {
      setAssignmentsError(err?.message || '撤銷作業失敗');
    }
  };

  const handleViewSubmissions = async (assignment: ClassAssignmentItem) => {
    if (!selectedClassId) return;
    setSelectedAssignmentForSubmissions(assignment);
    setSubmissionsModalOpen(true);
    setLoadingSubmissions(true);
    setSubmissionsError(null);
    try {
      const res = await classroomApi.getAssignmentSubmissions(selectedClassId, assignment.id);
      if (res.success && res.data) {
        setAssignmentSubmissions(res.data.submissions);
      } else {
        setSubmissionsError(res.error?.message || '無法取得作業繳交名冊');
      }
    } catch (err: any) {
      setSubmissionsError(err?.message || '無法取得作業繳交名冊');
    } finally {
      setLoadingSubmissions(false);
    }
  };

  useEffect(() => {
    fetchApplication();
    fetchTeachingClassrooms();
  }, [user]);

  useEffect(() => {
    if (!user?.roles?.includes('TEACHER') && !user?.roles?.includes('ADMIN') && !user?.roles?.includes('PLATFORM_ADMIN')) return;
    void teacherApi.getMyProfile().then((res) => {
      if (res.success && res.data?.profile) {
        setProfileSchoolName(res.data.profile.schoolName || '');
        setProfileDepartment(res.data.profile.department || '');
        setProfileTitle(res.data.profile.title || '');
      }
    });
  }, [user]);

  const handleSaveTeacherProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileError(null);
    if (profileSchoolName.trim().length < 2 || profileDepartment.trim().length < 2) {
      setProfileError('任教學校／機構與科系專長至少需各 2 個字元');
      return;
    }
    setSavingProfile(true);
    try {
      const res = await teacherApi.updateMyProfile({
        schoolName: profileSchoolName.trim(),
        department: profileDepartment.trim(),
        title: profileTitle.trim() || null,
      });
      if (res.success && res.data?.profile) {
        setProfileSchoolName(res.data.profile.schoolName);
        setProfileDepartment(res.data.profile.department);
        setProfileTitle(res.data.profile.title || '');
        setProfileEditing(false);
        setFeedbackMessage('教師個人教學檔案已儲存至資料庫！');
        setTimeout(() => setFeedbackMessage(null), 4000);
      } else {
        setProfileError(res.error?.message || '儲存教師檔案失敗');
      }
    } catch {
      setProfileError('無法連線伺服器，請稍後再試');
    } finally {
      setSavingProfile(false);
    }
  };

  useEffect(() => {
    if (selectedClassId) {
      fetchClassroomMembers(selectedClassId);
      loadAssignments(selectedClassId);
      // Fetch real DB classroom analytics (INT-004)
      setLoadingAnalytics(true);
      classroomApi
        .getClassroomAnalytics(selectedClassId)
        .then((res) => {
          if (res.success && res.data) {
            setClassroomAnalytics(res.data);
          } else {
            setClassroomAnalytics(null);
          }
        })
        .catch(() => setClassroomAnalytics(null))
        .finally(() => setLoadingAnalytics(false));

      classroomApi
        .getClassroomHotspots(selectedClassId)
        .then((res) => {
          if (res.success && res.data?.hotspots) {
            setClassroomHotspots(res.data.hotspots);
          } else {
            setClassroomHotspots([]);
          }
        })
        .catch(() => setClassroomHotspots([]));
    } else {
      setMembers([]);
      setAssignments([]);
      setClassroomAnalytics(null);
      setClassroomHotspots([]);
    }
  }, [selectedClassId]);

  // View Student Individual Progress Modal Handler (INT-004)
  const handleViewStudentProgress = async (studentId: string) => {
    if (!selectedClassId) return;
    setLoadingStudentProgress(true);
    setStudentProgressError(null);
    setSelectedStudentProgress(null);
    setStudentProgressModalOpen(true);
    try {
      const res = await classroomApi.getStudentClassroomProgress(selectedClassId, studentId);
      if (res.success && res.data) {
        setSelectedStudentProgress(res.data);
      } else {
        setStudentProgressError(res.error?.message || '無法取得學員學習進度');
      }
    } catch {
      setStudentProgressError('網路連線逾時，無法取得學員學習進度');
    } finally {
      setLoadingStudentProgress(false);
    }
  };

  // 4. Create Classroom Handler
  const handleCreateClassroom = async () => {
    if (!createClassName.trim()) {
      setCreateClassError('請輸入班級名稱');
      return;
    }
    setCreatingClass(true);
    setCreateClassError(null);
    try {
      const res = await classroomApi.createClassroom({
        name: createClassName.trim(),
        description: createClassDesc.trim() || undefined,
        certificationId: createClassCertId,
      });
      if (res.success && res.data?.classroom) {
        const created = res.data.classroom;
        setClassrooms((prev) => [created, ...prev]);
        setSelectedClassId(created.id);
        setIsCreateClassModalOpen(false);
        setCreateClassName('');
        setCreateClassDesc('');
        const okMsg = `✓ 班級「${created.name}」建立成功！班級代碼為 ${created.joinCode}`;
        setFeedbackMessage(okMsg);
        showToast({ type: 'success', title: '班級建立成功', message: `代碼：${created.joinCode}，已寫入 PostgreSQL。` });
        setTimeout(() => setFeedbackMessage(null), 4000);
      } else {
        const errText = res.error?.message || '建立班級失敗，請重試';
        setCreateClassError(errText);
        showToast({ type: 'error', title: '建立班級失敗', message: errText, persistent: true });
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : '建立班級發生錯誤';
      setCreateClassError(msg);
      showToast({ type: 'error', title: '建立班級發生錯誤', message: msg, persistent: true });
    } finally {
      setCreatingClass(false);
    }
  };

  // 5. Remove Student Member Handler
  const handleRemoveMember = async () => {
    if (!selectedClassId || !removeTargetMember) return;
    setRemovingMember(true);
    try {
      const res = await classroomApi.removeMember(selectedClassId, removeTargetMember.studentId);
      if (res.success) {
        setMembers((prev) => prev.filter((m) => m.studentId !== removeTargetMember.studentId));
        setClassrooms((prev) =>
          prev.map((c) =>
            c.id === selectedClassId ? { ...c, memberCount: Math.max(0, (c.memberCount || 1) - 1) } : c
          )
        );
        setFeedbackMessage(`✓ 已將學員「${removeTargetMember.displayName}」自班級移除。`);
        setTimeout(() => setFeedbackMessage(null), 3000);
        setRemoveTargetMember(null);
      } else {
        alert(res.error?.message || '移除學員失敗');
      }
    } catch {
      alert('移除學員失敗，請稍後再試。');
    } finally {
      setRemovingMember(false);
    }
  };

  // 6. Copy Join Code Helper
  const handleCopyJoinCode = (code: string) => {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(code);
      }
    } catch { }
    setCopiedJoinCode(code);
    setTimeout(() => setCopiedJoinCode(null), 2500);
  };

  // 7. Save Announcement Helper
  const handleSaveAnnouncement = () => {
    if (!newAnnTitle.trim() || !newAnnContent.trim()) {
      alert('請填寫公告主旨與內容');
      return;
    }
    const newEntry = {
      id: 'ann-' + Date.now(),
      title: newAnnTitle.trim(),
      content: newAnnContent.trim(),
      date: new Date().toISOString().split('T')[0],
    };
    const updated = [newEntry, ...announcements];
    setAnnouncements(updated);
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(ANNOUNCEMENTS_KEY, JSON.stringify(updated));
      }
    } catch { }
    setNewAnnTitle('');
    setNewAnnContent('');
    setFeedbackMessage('✓ 教學備忘已儲存為本機草稿（尚未連線雲端公告廣播服務）');
    setTimeout(() => setFeedbackMessage(null), 3000);
  };

  const isTeacherApproved =
    user?.roles.includes('TEACHER') ||
    user?.roles.includes('ADMIN') ||
    user?.roles.includes('PLATFORM_ADMIN') ||
    application?.status === 'APPROVED';

  // Game Task Handlers (P14-GAM-014 Local Prototype)
  useEffect(() => {
    if (selectedClassId) {
      setAssignedGameTasks(getAssignedGameTasks(selectedClassId, userId));
    } else {
      setAssignedGameTasks([]);
    }
  }, [selectedClassId, userId, activeTab]);

  const handleAssignGameTask = () => {
    if (!selectedClassId) {
      alert('請先選擇或建立教學班級！');
      return;
    }
    const hasPermission = hasTeacherAssignmentPermission(
      user?.roles?.includes('TEACHER')
        ? 'TEACHER'
        : user?.roles?.includes('ADMIN') || user?.roles?.includes('PLATFORM_ADMIN')
          ? 'ADMIN'
          : ((user as any)?.role || 'STUDENT'),
      application?.status
    );
    if (!hasPermission && !isTeacherApproved) {
      alert('權限不足：僅有經認證核准之教師可指派班級遊戲作業！');
      return;
    }

    try {
      const task = assignGameTask(selectedClassId, {
        gameType: selectedGameType,
        levelId: selectedGameLevel,
        targetStars: selectedTargetStars,
        dueDate: taskDueDate,
        description: taskDescription.trim() || undefined,
        teacherId: userId,
      });
      setAssignedGameTasks((prev) => [task, ...prev.filter((t) => t.id !== task.id)]);
      setTaskDescription('');
      setFeedbackMessage(`✓ 成功為班級指派【${task.gameTitle} · 第 ${task.levelId} 關】作業！`);
      setTimeout(() => setFeedbackMessage(null), 3500);
    } catch (err) {
      console.error(err);
      alert('指派作業失敗');
    }
  };

  const handleUpdateGameTask = (taskId: string) => {
    if (!selectedClassId) return;
    const updated = updateGameTask(
      selectedClassId,
      taskId,
      {
        targetStars: editStars,
        dueDate: editDueDate,
        description: editDescription,
      },
      userId
    );
    if (updated) {
      setAssignedGameTasks((prev) => prev.map((t) => (t.id === taskId ? updated : t)));
      setEditingTaskId(null);
      setFeedbackMessage('✓ 作業設定已成功更新！');
      setTimeout(() => setFeedbackMessage(null), 3000);
    }
  };

  const handleRevokeGameTask = (taskId: string) => {
    if (!selectedClassId) return;
    if (confirm('確定要撤銷此項遊戲作業嗎？')) {
      const success = revokeGameTask(selectedClassId, taskId, userId);
      if (success) {
        setAssignedGameTasks((prev) => prev.filter((t) => t.id !== taskId));
        setFeedbackMessage('✓ 該項遊戲作業已撤銷！');
        setTimeout(() => setFeedbackMessage(null), 3000);
      }
    }
  };

  // Derived current selected classroom
  const currentClass = classrooms.find((c) => c.id === selectedClassId);

  // Total students sum
  const totalStudentsCount = classrooms.reduce((sum, c) => sum + (c.memberCount || 0), 0);

  // Filtered members by search
  const filteredMembers = members.filter((m) => {
    if (!memberSearch.trim()) return true;
    const q = memberSearch.trim().toLowerCase();
    return (
      m.displayName.toLowerCase().includes(q) ||
      m.email.toLowerCase().includes(q) ||
      (m.seatNumber && m.seatNumber.toLowerCase().includes(q))
    );
  });

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', backgroundColor: 'var(--surface-base)' }}>
      <Navbar onOpenAuth={openAuth} onOpenTeacherApply={onOpenTeacherApply} />

      <main
        className="ctk-teacher-shell"
        data-nav-layout={draftLayoutPrefs.navLayout}
        data-workspace-width={draftLayoutPrefs.workspaceWidth}
        data-density={draftLayoutPrefs.density}
        style={{ flex: 1, paddingBottom: 'var(--space-16)' }}
      >
        <AnnouncementBanner audience="TEACHER" />
        {/* Header Breadcrumbs (Liquid Glass 3D) */}
        <section style={{ padding: 'var(--space-6) 0 var(--space-4)' }}>
          <div className="ctk-teacher-container">
            <GlassSurface variant="surface" padding="24px">
              <nav className="breadcrumb-nav" aria-label="導覽路徑" style={{ marginBottom: '12px' }}>
                <a href="#hero" onClick={(e) => { e.preventDefault(); goToHome(); }}>首頁</a>
                <span>/</span>
                <span style={{ color: 'var(--text-primary)', fontWeight: 600 }}>教師教學管理中心 (Educator Dashboard)</span>
              </nav>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                {user ? (
                  <UserAvatarBadge
                    avatarUrl={user.avatarUrl}
                    avatarType={user.avatarType}
                    avatarPresetId={user.avatarPresetId}
                    displayName={preferredTeacherName}
                    size={56}
                  />
                ) : (
                  <div
                    style={{
                      width: '56px',
                      height: '56px',
                      borderRadius: '50%',
                      backgroundColor: 'var(--color-brand-deep-slate)',
                      color: '#FFFFFF',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: '22px',
                      fontWeight: 700,
                    }}
                    aria-hidden="true"
                  >
                    <School size={28} />
                  </div>
                )}
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px', flexWrap: 'wrap' }}>
                    <h1 data-testid="teacher-dashboard-display-name" style={{ fontSize: '24px', fontWeight: 700, margin: 0 }}>
                      {preferredTeacherName}
                    </h1>
                    {isTeacherApproved ? (
                      <span className="badge badge-gold" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                        <CheckCircle2 size={12} />
                        <span>認證教師資格</span>
                      </span>
                    ) : application?.status === 'PENDING' ? (
                      <span className="badge badge-gold" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                        <Clock size={12} />
                        <span>資格審核中</span>
                      </span>
                    ) : application?.status === 'REJECTED' ? (
                      <span className="badge" style={{ backgroundColor: '#FEE2E2', color: '#B91C1C', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                        <XCircle size={12} />
                        <span>資格未核准</span>
                      </span>
                    ) : (
                      <span className="badge badge-neutral">一般學員</span>
                    )}
                  </div>
                  <p style={{ fontSize: '13px', color: 'var(--text-muted)', margin: 0 }}>
                    教學管理：班級題庫與模擬測驗
                  </p>
                </div>
              </div>

              <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => {
                    fetchApplication();
                    fetchTeachingClassrooms();
                  }}
                  disabled={loadingApp || loadingClassrooms || loadingAnalytics}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                  title="重新整理班級與狀態"
                  aria-label="重新整理教師審核狀態與班級列表"
                >
                  <RefreshCw size={14} className={loadingApp || loadingClassrooms || loadingAnalytics ? 'animate-spin' : ''} />
                  <span>整理狀態</span>
                </button>

                <GlassButton
                  tone={layoutPanelOpen ? 'slate' : 'ivory'}
                  className="btn btn-sm"
                  data-testid="teacher-layout-settings-btn"
                  aria-expanded={layoutPanelOpen}
                  onClick={() => setLayoutPanelOpen((prev) => !prev)}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                  title="即時預覽與儲存教師中心版面配置"
                >
                  <SlidersHorizontal size={14} />
                  <span>版面配置設定</span>
                  {isLayoutDraftDirty && (
                    <span className="badge badge-gold" style={{ fontSize: '10px', padding: '1px 6px' }}>
                      預覽中
                    </span>
                  )}
                </GlassButton>

                {user && (
                  <GlassButton
                    tone="ivory"
                    className="btn btn-sm"
                    data-testid="teacher-profile-settings-btn"
                    onClick={openProfileSettings}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                    title="開啟個人資料、頭像、信箱與密碼設定"
                  >
                    <Edit3 size={14} />
                    <span>個人資料設定</span>
                  </GlassButton>
                )}

                {isTeacherApproved && (
                  <>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => setIsCreateClassModalOpen(true)}
                      style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                    >
                      <PlusCircle size={15} />
                      <span>建立新教學班級</span>
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => setActiveTab('assignments')}
                      style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                    >
                      <FileCheck2 size={15} />
                      <span>指派模擬測驗</span>
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={async () => {
                        if (!selectedClassId) {
                          setActiveTab('roster');
                          showToast({
                            type: 'info',
                            title: '請先選擇教學班級',
                            message: '建立或選取班級後即可匯出該班級之學員統計報表（CSV／XLSX／PDF）。',
                          });
                          return;
                        }
                        const r = await classroomApi.downloadAnalyticsExport(selectedClassId, 'csv');
                        if (r.success) {
                          showToast({ type: 'success', title: '班級成績報表已匯出 (CSV)', message: r.fileName });
                        } else {
                          showToast({ type: 'error', title: '匯出成績報表失敗', message: r.error, persistent: true });
                        }
                      }}
                      style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                    >
                      <Download size={15} />
                      <span>匯出成績報表</span>
                    </button>
                  </>
                )}
              </div>
            </div>
            </GlassSurface>
          </div>
        </section>

        {/* Interactive Layout Configuration Drawer Panel */}
        {layoutPanelOpen && (
          <div className="ctk-teacher-container" style={{ marginTop: '12px' }}>
            <GlassSurface variant="surface" padding="20px" data-testid="teacher-layout-settings-panel">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '12px', marginBottom: '16px' }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '4px' }}>
                    <h2 style={{ margin: 0, fontSize: '16px', fontWeight: 800, color: '#26343D' }}>
                      教師中心版面配置設定（即時生效預覽）
                    </h2>
                    <span className={`badge ${isLayoutDraftDirty ? 'badge-gold' : 'badge-slate'}`} data-testid="teacher-layout-status-badge" style={{ fontSize: '11px' }}>
                      {isLayoutDraftDirty ? '預覽中 · 尚未儲存' : '已與儲存配置同步'}
                    </span>
                  </div>
                  <p style={{ margin: 0, fontSize: '12.5px', color: '#526B7B', lineHeight: 1.5 }}>
                    目前儲存配置：<strong>{savedLayoutPrefs.navLayout === 'left-rail' ? '左側導覽側欄' : '頂部水平頁籤'}</strong> ·{' '}
                    <strong>{savedLayoutPrefs.workspaceWidth === 'wide' ? '寬域雙欄 (1520px)' : '標準寬度 (1280px)'}</strong> ·{' '}
                    <strong>{savedLayoutPrefs.density === 'compact' ? '緊湊高密度' : '舒朗標準間距'}</strong> ·{' '}
                    <strong>{savedLayoutPrefs.showStatsOverview ? '顯示 KPI 總覽列' : '收合 KPI 總覽列'}</strong>
                  </p>
                </div>

                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  {isLayoutDraftDirty && (
                    <button
                      type="button"
                      className="btn btn-outline btn-xs"
                      data-testid="teacher-layout-revert-btn"
                      onClick={handleRevertLayoutPrefs}
                    >
                      取消預覽變更
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn btn-outline btn-xs"
                    data-testid="teacher-layout-reset-btn"
                    onClick={handleResetLayoutPrefs}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                  >
                    <RotateCcw size={12} />
                    <span>恢復預設配置</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary btn-xs"
                    data-testid="teacher-layout-save-btn"
                    onClick={handleSaveLayoutPrefs}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                  >
                    <Check size={13} />
                    <span>儲存目前配置</span>
                  </button>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 220px), 1fr))', gap: '12px' }}>
                <GlassCard interactive={false} style={{ padding: '14px' }}>
                  <div style={{ fontSize: '12px', fontWeight: 700, color: '#26343D', marginBottom: '8px' }}>1. 功能導覽配置</div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '12.5px' }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '7px', cursor: 'pointer' }}>
                      <input
                        type="radio"
                        name="teacherNavLayout"
                        checked={draftLayoutPrefs.navLayout === 'top-tabs'}
                        onChange={() => setDraftLayoutPrefs((p) => ({ ...p, navLayout: 'top-tabs' }))}
                      />
                      <span>頂部水平頁籤（Top Tabs）</span>
                    </label>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '7px', cursor: 'pointer' }}>
                      <input
                        type="radio"
                        name="teacherNavLayout"
                        checked={draftLayoutPrefs.navLayout === 'left-rail'}
                        onChange={() => setDraftLayoutPrefs((p) => ({ ...p, navLayout: 'left-rail' }))}
                      />
                      <span>左側功能側欄（Left Rail · 行動端自動收整）</span>
                    </label>
                  </div>
                </GlassCard>

                <GlassCard interactive={false} style={{ padding: '14px' }}>
                  <div style={{ fontSize: '12px', fontWeight: 700, color: '#26343D', marginBottom: '8px' }}>2. 工作區最大寬度</div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '12.5px' }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '7px', cursor: 'pointer' }}>
                      <input
                        type="radio"
                        name="teacherWorkspaceWidth"
                        checked={draftLayoutPrefs.workspaceWidth === 'standard'}
                        onChange={() => setDraftLayoutPrefs((p) => ({ ...p, workspaceWidth: 'standard' }))}
                      />
                      <span>標準教學工作區（1280px）</span>
                    </label>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '7px', cursor: 'pointer' }}>
                      <input
                        type="radio"
                        name="teacherWorkspaceWidth"
                        checked={draftLayoutPrefs.workspaceWidth === 'wide'}
                        onChange={() => setDraftLayoutPrefs((p) => ({ ...p, workspaceWidth: 'wide' }))}
                      />
                      <span>寬域大螢幕模式（1520px）</span>
                    </label>
                  </div>
                </GlassCard>

                <GlassCard interactive={false} style={{ padding: '14px' }}>
                  <div style={{ fontSize: '12px', fontWeight: 700, color: '#26343D', marginBottom: '8px' }}>3. 卡片與表格資訊密度</div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '12.5px' }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '7px', cursor: 'pointer' }}>
                      <input
                        type="radio"
                        name="teacherDensity"
                        checked={draftLayoutPrefs.density === 'comfortable'}
                        onChange={() => setDraftLayoutPrefs((p) => ({ ...p, density: 'comfortable' }))}
                      />
                      <span>舒朗標準間距（Comfortable）</span>
                    </label>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '7px', cursor: 'pointer' }}>
                      <input
                        type="radio"
                        name="teacherDensity"
                        checked={draftLayoutPrefs.density === 'compact'}
                        onChange={() => setDraftLayoutPrefs((p) => ({ ...p, density: 'compact' }))}
                      />
                      <span>緊湊名單檢視（Compact）</span>
                    </label>
                  </div>
                </GlassCard>

                <GlassCard interactive={false} style={{ padding: '14px' }}>
                  <div style={{ fontSize: '12px', fontWeight: 700, color: '#26343D', marginBottom: '8px' }}>4. 頂部 KPI 統計總覽列</div>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12.5px', cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={draftLayoutPrefs.showStatsOverview}
                      onChange={(e) => setDraftLayoutPrefs((p) => ({ ...p, showStatsOverview: e.target.checked }))}
                    />
                    <span>顯示 4 項即時統計卡片</span>
                  </label>
                  <div style={{ fontSize: '11.5px', color: '#526B7B', marginTop: '8px', lineHeight: 1.45 }}>
                    切換後畫面立即即時預覽變化，按右上角「儲存目前配置」即永久記憶於此帳號瀏覽器。
                  </div>
                </GlassCard>
              </div>
            </GlassSurface>
          </div>
        )}

        {/* Feedback Banner */}
        {feedbackMessage && (
          <div className="ctk-teacher-container" style={{ marginTop: '16px' }}>
            <div style={{ backgroundColor: '#F0FDF4', border: '1px solid #86EFAC', color: '#166534', padding: '12px 16px', borderRadius: '12px', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <CheckCircle2 size={16} color="#15803D" />
              <span>{feedbackMessage}</span>
            </div>
          </div>
        )}

        {/* Application Status Alert Card */}
        <div className="ctk-teacher-container" style={{ marginTop: '18px' }}>
          {loadingApp && (
            <div className="card" style={{ padding: '16px 20px', display: 'flex', alignItems: 'center', gap: '12px', backgroundColor: '#F8FAFC' }}>
              <div style={{ width: '18px', height: '18px', border: '2px solid #CBD5E1', borderTopColor: '#2563EB', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
              <span style={{ fontSize: '13px', color: '#64748B' }}>正在檢查教師身分與申請審核狀態...</span>
            </div>
          )}

          {!loadingApp && appError && (
            <div className="card" style={{ padding: '16px 20px', backgroundColor: '#FEF2F2', border: '1px solid #FCA5A5', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', color: '#991B1B', fontSize: '13px' }}>
                <AlertCircle size={18} />
                <span>{appError}</span>
              </div>
              <button type="button" className="btn btn-outline btn-sm" onClick={fetchApplication} style={{ fontSize: '12px', padding: '4px 8px' }}>
                重試
              </button>
            </div>
          )}

          {!loadingApp && application && application.status === 'PENDING' && (
            <div className="card" style={{ padding: '18px 24px', backgroundColor: '#FFFBEB', border: '1px solid #FCD34D', borderRadius: 'var(--radius-md)' }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px' }}>
                <Clock size={20} color="#D97706" style={{ flexShrink: 0, marginTop: '2px' }} />
                <div>
                  <h3 style={{ fontSize: '15px', fontWeight: 700, color: '#92400E', margin: '0 0 6px 0' }}>
                    教師資格審核中 (Pending Verification)
                  </h3>
                  <p style={{ fontSize: '13px', color: '#78350F', margin: '0 0 8px 0', lineHeight: 1.6 }}>
                    您於 <strong>{new Date(application.createdAt).toLocaleDateString()}</strong> 提交的 <strong>{application.schoolName} ({application.subject})</strong> 教師資格申請已送達。管理員正於 1-3 個工作天內核對教師身分，審核通過後將自動啟用完整班級管理與測驗指派權限。
                  </p>
                  <div style={{ fontSize: '12px', color: '#B45309' }}>
                    申請理由：{application.reason}
                  </div>
                </div>
              </div>
            </div>
          )}

          {!loadingApp && application && application.status === 'APPROVED' && (
            <div className="card" style={{ padding: '16px 20px', backgroundColor: '#F0FDF4', border: '1px solid #86EFAC', borderRadius: 'var(--radius-md)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <CheckCircle2 size={20} color="#15803D" style={{ flexShrink: 0 }} />
                <div style={{ flex: 1 }}>
                  <span style={{ fontSize: '14px', fontWeight: 600, color: '#166534' }}>
                    教師資格已核准 <span aria-hidden="true">·</span> {application.schoolName} ({application.subject})
                  </span>
                  {application.reviewNote && (
                    <span style={{ fontSize: '12px', color: '#15803D', marginLeft: '12px' }}>
                      審核備註：{application.reviewNote}
                    </span>
                  )}
                </div>
              </div>
            </div>
          )}

          {!loadingApp && application && application.status === 'NEEDS_REVISION' && (
            <div className="card" style={{ padding: '18px 24px', backgroundColor: '#FFFBEB', border: '1px solid #F59E0B', borderRadius: 'var(--radius-md)' }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px' }}>
                <AlertCircle size={20} color="#D97706" style={{ flexShrink: 0, marginTop: '2px' }} />
                <div style={{ flex: 1 }}>
                  <h3 style={{ fontSize: '15px', fontWeight: 700, color: '#92400E', margin: '0 0 6px 0' }}>
                    教師資格申請需要補件 (Needs Revision)
                  </h3>
                  <p style={{ fontSize: '13px', color: '#78350F', margin: '0 0 10px 0', lineHeight: 1.6 }}>
                    審核意見：{application.reviewNote || '請補齊更明確的任職證明文件或更新申請說明後重新送審。'}
                  </p>
                  {onOpenTeacherApply && (
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={onOpenTeacherApply}
                      style={{ fontSize: '12px' }}
                    >
                      立即補件並重新送審
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {!loadingApp && application && application.status === 'RESUBMITTED' && (
            <div className="card" style={{ padding: '18px 24px', backgroundColor: '#EFF6FF', border: '1px solid #93C5FD', borderRadius: 'var(--radius-md)' }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px' }}>
                <Clock size={20} color="#2563EB" style={{ flexShrink: 0, marginTop: '2px' }} />
                <div style={{ flex: 1 }}>
                  <h3 style={{ fontSize: '15px', fontWeight: 700, color: '#1E40AF', margin: '0 0 6px 0' }}>
                    已補件待複審 (Resubmitted · 第 {application.revisionCount || 1} 次補件)
                  </h3>
                  <p style={{ fontSize: '13px', color: '#1E3A8A', margin: 0, lineHeight: 1.6 }}>
                    您提交的補件資料與佐證文件正由管理員複審中，您可隨時點開教師申請視窗檢視或補充上傳文件。
                  </p>
                </div>
              </div>
            </div>
          )}

          {!loadingApp && application && application.status === 'REJECTED' && (
            <div className="card" style={{ padding: '18px 24px', backgroundColor: '#FEF2F2', border: '1px solid #FCA5A5', borderRadius: 'var(--radius-md)' }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px' }}>
                <XCircle size={20} color="#DC2626" style={{ flexShrink: 0, marginTop: '2px' }} />
                <div style={{ flex: 1 }}>
                  <h3 style={{ fontSize: '15px', fontWeight: 700, color: '#991B1B', margin: '0 0 6px 0' }}>
                    教師資格審核未通過
                  </h3>
                  <p style={{ fontSize: '13px', color: '#7F1D1D', margin: '0 0 10px 0' }}>
                    退回原因：{application.reviewNote || '請提供更完整的在職學校證明文件'}
                  </p>
                  {onOpenTeacherApply && (
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={onOpenTeacherApply}
                      style={{ fontSize: '12px' }}
                    >
                      重新提交申請
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {!loadingApp && !application && !isTeacherApproved && (
            <div className="card" style={{ padding: '18px 24px', backgroundColor: 'var(--surface-sunken)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-md)' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <BookOpen size={20} color="var(--color-brand-deep-slate)" />
                  <div>
                    <span style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)' }}>
                      您目前為一般學員帳號，尚未開通教師權限
                    </span>
                    <p style={{ fontSize: '12px', color: 'var(--text-muted)', margin: '2px 0 0 0' }}>
                      各級學校、職訓機構與補習班教師可申請認證，取得班級學員學習進度追蹤與試卷指派功能。
                    </p>
                  </div>
                </div>
                {onOpenTeacherApply && (
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={onOpenTeacherApply}
                    style={{ fontSize: '12px' }}
                  >
                    申請教師資格
                  </button>
                )}
              </div>
            </div>
          )}

          {isTeacherApproved && (
            <div className="card" style={{ padding: '16px 20px', marginTop: '12px', backgroundColor: '#FFFFFF', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-md)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                <div>
                  <div style={{ fontSize: '14px', fontWeight: 700, color: 'var(--color-brand-charcoal)' }}>
                    教師個人教學檔案（Teacher Profile）
                  </div>
                  <div style={{ fontSize: '13px', color: 'var(--text-secondary)', marginTop: '4px' }}>
                    {profileSchoolName || application?.schoolName || '尚未填寫學校／機構'} ·{' '}
                    {profileDepartment || application?.subject || '尚未填寫科系／專長'}
                    {profileTitle ? ` · ${profileTitle}` : ''}
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => {
                    setProfileError(null);
                    setProfileEditing((v) => !v);
                  }}
                >
                  <Edit3 size={14} />
                  <span>{profileEditing ? '取消編輯' : '編輯教學檔案'}</span>
                </button>
              </div>

              {profileEditing && (
                <form onSubmit={handleSaveTeacherProfile} style={{ marginTop: '14px', paddingTop: '14px', borderTop: '1px solid var(--border-subtle)', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '12px', alignItems: 'end' }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '4px' }}>任教學校／培訓機構 *</label>
                    <input
                      type="text"
                      value={profileSchoolName}
                      onChange={(e) => setProfileSchoolName(e.target.value)}
                      required
                      minLength={2}
                      maxLength={100}
                      style={{ width: '100%', padding: '8px 10px', borderRadius: '6px', border: '1px solid var(--border-default)', fontSize: '13px' }}
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '4px' }}>任教科系／教授專長 *</label>
                    <input
                      type="text"
                      value={profileDepartment}
                      onChange={(e) => setProfileDepartment(e.target.value)}
                      required
                      minLength={2}
                      maxLength={100}
                      style={{ width: '100%', padding: '8px 10px', borderRadius: '6px', border: '1px solid var(--border-default)', fontSize: '13px' }}
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '4px' }}>教師職稱（選填）</label>
                    <input
                      type="text"
                      value={profileTitle}
                      onChange={(e) => setProfileTitle(e.target.value)}
                      placeholder="例如：資訊科專任教師"
                      maxLength={60}
                      style={{ width: '100%', padding: '8px 10px', borderRadius: '6px', border: '1px solid var(--border-default)', fontSize: '13px' }}
                    />
                  </div>
                  <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                    <button type="submit" className="btn btn-primary btn-sm" disabled={savingProfile}>
                      {savingProfile ? '儲存中...' : '儲存教學檔案'}
                    </button>
                  </div>
                  {profileError && (
                    <div style={{ gridColumn: '1 / -1', fontSize: '12px', color: '#B91C1C' }}>
                      {profileError}
                    </div>
                  )}
                </form>
              )}
            </div>
          )}
        </div>

        {/* Overview Stats Row (Controlled by Teacher Layout Preferences) */}
        {draftLayoutPrefs.showStatsOverview && (
          <div className="ctk-teacher-container" data-testid="teacher-stats-row" style={{ marginTop: '20px' }}>
            <div className="stats-row">
              <StatCard
                label="已建立教學班級"
                value={String(classrooms.length)}
                unit="班"
                icon={School}
                iconColor="var(--color-brand-deep-slate)"
                subText="教學班級即時統計"
              />
              <StatCard
                label="指導修課人次"
                value={String(totalStudentsCount)}
                unit="人次"
                icon={Users}
                iconColor="var(--color-brand-gold)"
                subText="全班級加入學員累計人次（非獨立人數）"
              />
              <StatCard
                label="教學支援領域"
                value="跨學科"
                subText="通用科目與自訂題庫"
                icon={Award}
                iconColor="#2E7D32"
              />
              <StatCard
                label="教學備忘草稿"
                value={String(announcements.length)}
                unit="則"
                icon={Bell}
                iconColor="var(--color-brand-deep-slate)"
                subText="本機草稿與備忘統計"
              />
            </div>
          </div>
        )}

        {/* Configurable Teacher Workspace Grid: Navigation + Active Tab Content */}
        <div className="ctk-teacher-container" style={{ marginTop: '22px' }}>
          <div className="ctk-teacher-workspace-grid">
            <GlassPanel className="ctk-teacher-nav-panel" style={{ padding: '10px' }}>
              <div className="ctk-teacher-tabs-bar" role="tablist" aria-label="教師功能導覽">
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'roster'}
                  className={`ctk-teacher-tab-btn ${activeTab === 'roster' ? 'is-active' : ''}`}
                  onClick={() => setActiveTab('roster')}
                >
                  <Users size={14} />
                  <span>教學班級與學生名冊 ({classrooms.length} 班)</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'question-bank'}
                  data-testid="teacher-tab-question-bank"
                  className={`ctk-teacher-tab-btn ${activeTab === 'question-bank' ? 'is-active' : ''}`}
                  onClick={() => setActiveTab('question-bank')}
                >
                  <Search size={14} />
                  <span>教師題庫管理中心</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'paper-builder'}
                  data-testid="teacher-tab-paper-builder"
                  className={`ctk-teacher-tab-btn ${activeTab === 'paper-builder' ? 'is-active' : ''}`}
                  onClick={() => setActiveTab('paper-builder')}
                >
                  <FileCheck2 size={14} />
                  <span>教師組卷與試卷版本中心</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'assignments'}
                  className={`ctk-teacher-tab-btn ${activeTab === 'assignments' ? 'is-active' : ''}`}
                  onClick={() => setActiveTab('assignments')}
                >
                  <ClipboardList size={14} />
                  <span>班級作業與檢定指派 ({assignments.length} 項)</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'benchmark'}
                  className={`ctk-teacher-tab-btn ${activeTab === 'benchmark' ? 'is-active' : ''}`}
                  onClick={() => setActiveTab('benchmark')}
                >
                  <FileCheck2 size={14} />
                  <span>檢定常模分析與失分熱點</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'curriculum'}
                  className={`ctk-teacher-tab-btn ${activeTab === 'curriculum' ? 'is-active' : ''}`}
                  onClick={() => setActiveTab('curriculum')}
                >
                  <Layers size={14} />
                  <span>通用題庫與教材備課</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'announcements'}
                  className={`ctk-teacher-tab-btn ${activeTab === 'announcements' ? 'is-active' : ''}`}
                  onClick={() => setActiveTab('announcements')}
                >
                  <Bell size={14} />
                  <span>教學備忘與草稿 ({announcements.length} 則)</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'game-tasks'}
                  className={`ctk-teacher-tab-btn ${activeTab === 'game-tasks' ? 'is-active' : ''}`}
                  onClick={() => setActiveTab('game-tasks')}
                >
                  <Gamepad2 size={14} />
                  <span>遊戲化作業指派 (P14-GAM-014 展示原型)</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'resources'}
                  data-testid="teacher-tab-resources"
                  className={`ctk-teacher-tab-btn ${activeTab === 'resources' ? 'is-active' : ''}`}
                  onClick={() => setActiveTab('resources')}
                >
                  <FolderKanban size={14} />
                  <span>教材資源與音訊配對管理</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'pdf-links'}
                  data-testid="teacher-tab-pdf-links"
                  className={`ctk-teacher-tab-btn ${activeTab === 'pdf-links' ? 'is-active' : ''}`}
                  onClick={() => setActiveTab('pdf-links')}
                >
                  <Layers size={14} />
                  <span>PDF 題目定位管理</span>
                </button>
              </div>
            </GlassPanel>

            <div style={{ minWidth: 0 }}>
        {/* Tab 1: Classroom Management & Student Roster (Batch 2 & 3 Completion) */}
        {activeTab === 'roster' && (
          <div>
            {loadingClassrooms ? (
              <div className="card" style={{ padding: '40px', textAlign: 'center', color: 'var(--text-muted)' }}>
                <RefreshCw size={24} className="animate-spin" style={{ margin: '0 auto 12px' }} />
                <div>正在載入班級列表...</div>
              </div>
            ) : classroomsError ? (
              <div className="card" style={{ padding: '24px', backgroundColor: '#FEF2F2', border: '1px solid #FCA5A5', color: '#991B1B' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <AlertCircle size={18} />
                    <span>{classroomsError}</span>
                  </div>
                  <button type="button" className="btn btn-outline btn-sm" onClick={fetchTeachingClassrooms}>
                    重試
                  </button>
                </div>
              </div>
            ) : classrooms.length === 0 ? (
              <EmptyState
                icon={School}
                title="尚未建立任何教學班級"
                description="點擊下方按鈕即可建立您的第一個教學班級，系統將自動生成專屬的 8 位加入碼，提供給修課學生輸入加入！"
                actionLabel="立即建立教學班級"
                onAction={() => setIsCreateClassModalOpen(true)}
                actionIcon={PlusCircle}
              />
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: '320px 1fr', gap: '24px', alignItems: 'stretch' }} className="teacher-grid">
                {/* Left Column: Classrooms List */}
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
                    <h3 style={{ fontSize: '15px', fontWeight: 700, margin: 0 }}>我的教學班級</h3>
                    <button
                      type="button"
                      className="btn btn-outline btn-xs"
                      onClick={() => setIsCreateClassModalOpen(true)}
                      style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                    >
                      <PlusCircle size={13} />
                      <span>建班</span>
                    </button>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    {classrooms.map((cls) => {
                      const isSelected = cls.id === selectedClassId;
                      return (
                        <div
                          key={cls.id}
                          onClick={() => setSelectedClassId(cls.id)}
                          style={{
                            padding: '16px',
                            borderRadius: 'var(--radius-md)',
                            border: isSelected ? '2px solid var(--color-brand-gold)' : '1px solid var(--border-default)',
                            backgroundColor: isSelected ? 'rgba(189, 167, 126, 0.08)' : 'var(--surface-base)',
                            cursor: 'pointer',
                            transition: 'all 0.2s ease',
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '6px' }}>
                            <span style={{ fontSize: '14px', fontWeight: 700, color: 'var(--color-brand-charcoal)' }}>
                              {cls.name}
                            </span>
                            <span className="badge badge-slate" style={{ fontSize: '10px' }}>
                              代碼 {cls.joinCode}
                            </span>
                          </div>
                          {cls.description && (
                            <p style={{ fontSize: '12px', color: 'var(--text-secondary)', margin: '0 0 8px 0', lineHeight: 1.4 }}>
                              {cls.description}
                            </p>
                          )}
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '11px', color: 'var(--text-muted)' }}>
                            <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                              <UserCheck size={13} />
                              <span>{cls.memberCount || 0} 位學員</span>
                            </span>
                            <span>{new Date(cls.createdAt).toLocaleDateString()} 建立</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Right Column: Selected Classroom Roster & Details */}
                <div>
                  {currentClass ? (
                    <div>
                      {/* Class Details Banner */}
                      <div className="card ctk-glass-card" style={{ padding: '24px', marginBottom: '20px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '12px', marginBottom: '14px' }}>
                          <div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                              <h2 style={{ fontSize: '20px', fontWeight: 700, margin: 0, color: 'var(--color-brand-charcoal)' }}>
                                {currentClass.name}
                              </h2>
                              <span className="badge badge-neutral" style={{ fontSize: '11px' }}>
                                {currentClass.certification?.name || '通用科目分類'}
                              </span>
                            </div>
                            {currentClass.description && (
                              <p style={{ fontSize: '13px', color: 'var(--text-secondary)', margin: '0 0 6px 0' }}>
                                {currentClass.description}
                              </p>
                            )}
                          </div>

                          {/* Join Code Card with Copy Action */}
                          <div style={{ backgroundColor: 'var(--surface-sunken)', padding: '10px 16px', borderRadius: '6px', border: '1px solid var(--border-default)', textAlign: 'right' }}>
                            <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginBottom: '2px' }}>學生加入代碼</div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                              <span style={{ fontFamily: 'Consolas, monospace', fontSize: '18px', fontWeight: 800, color: 'var(--color-brand-deep-slate)', letterSpacing: '1px' }}>
                                {currentClass.joinCode}
                              </span>
                              <button
                                type="button"
                                className="btn btn-outline btn-xs"
                                onClick={() => handleCopyJoinCode(currentClass.joinCode)}
                                style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                                title="複製加入代碼"
                              >
                                {copiedJoinCode === currentClass.joinCode ? (
                                  <>
                                    <Check size={12} color="#15803D" />
                                    <span style={{ color: '#15803D' }}>已複製</span>
                                  </>
                                ) : (
                                  <>
                                    <Copy size={12} />
                                    <span>複製</span>
                                  </>
                                )}
                              </button>
                            </div>
                          </div>
                        </div>

                        <div style={{ display: 'flex', gap: '12px', fontSize: '12px', color: 'var(--text-muted)', borderTop: '1px solid var(--border-subtle)', paddingTop: '12px', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
                          <div style={{ display: 'flex', gap: '14px', flexWrap: 'wrap', alignItems: 'center' }}>
                            <span>班級總人數：<strong>{members.length}</strong> 人</span>
                            <span>建立時間：{new Date(currentClass.createdAt).toLocaleDateString()}</span>
                            <span>
                              狀態：<strong style={{ color: currentClass.status === 'ARCHIVED' ? '#92400E' : '#15803D' }}>{currentClass.status === 'ARCHIVED' ? '已封存 (Archived)' : '進行中 (Active)'}</strong>
                            </span>
                          </div>
                          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                            <button
                              type="button"
                              className="btn btn-outline btn-xs"
                              data-testid="teacher-edit-class-btn"
                              onClick={() => {
                                setEditClassName(currentClass.name);
                                setEditClassDesc(currentClass.description || '');
                                setEditingClassModalOpen(true);
                              }}
                            >
                              <Edit3 size={12} /> <span>編輯班級</span>
                            </button>
                            <button
                              type="button"
                              className="btn btn-outline btn-xs"
                              data-testid="teacher-toggle-archive-class-btn"
                              onClick={async () => {
                                if (currentClass.status === 'ARCHIVED') {
                                  const r = await classroomApi.updateClassroom(currentClass.id, { status: 'ACTIVE' });
                                  if (r.success && r.data?.classroom) {
                                    setClassrooms((prev) => prev.map((c) => (c.id === currentClass.id ? r.data!.classroom : c)));
                                    showToast({ type: 'success', title: '班級已重新啟用', message: currentClass.name });
                                  }
                                } else {
                                  const r = await classroomApi.deleteOrArchiveClassroom(currentClass.id);
                                  if (r.success && r.data) {
                                    showToast({ type: 'info', title: '班級狀態更新', message: r.data.message });
                                    await fetchTeachingClassrooms();
                                  }
                                }
                              }}
                            >
                              <span>{currentClass.status === 'ARCHIVED' ? '恢復啟用' : '停用／封存'}</span>
                            </button>
                            <button
                              type="button"
                              className="btn btn-outline btn-xs"
                              onClick={async () => {
                                const r = await classroomApi.downloadAnalyticsExport(currentClass.id, 'xlsx');
                                if (r.success) showToast({ type: 'success', title: '統計報表已匯出', message: r.fileName });
                                else showToast({ type: 'error', title: '匯出失敗', message: r.error, persistent: true });
                              }}
                            >
                              <Download size={12} /> <span>統計 XLSX</span>
                            </button>
                            <button
                              type="button"
                              className="btn btn-outline btn-xs"
                              onClick={async () => {
                                const r = await classroomApi.downloadAnalyticsExport(currentClass.id, 'pdf');
                                if (r.success) showToast({ type: 'success', title: '統計 PDF 已匯出', message: r.fileName });
                                else showToast({ type: 'error', title: '匯出失敗', message: r.error, persistent: true });
                              }}
                            >
                              <Download size={12} /> <span>統計 PDF</span>
                            </button>
                          </div>
                        </div>

                        {/* Real Database Classroom Analytics (INT-004) */}
                        {classroomAnalytics && (
                          <div style={{ marginTop: '16px', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '10px' }}>
                            <div style={{ backgroundColor: 'var(--surface-sunken)', padding: '10px 12px', borderRadius: '6px', border: '1px solid var(--border-subtle)' }}>
                              <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>全真模考次數</div>
                              <div style={{ fontSize: '16px', fontWeight: 700, color: 'var(--color-brand-deep-slate)' }}>
                                {classroomAnalytics.examStats.totalExamsTaken} 次 ({classroomAnalytics.totalStudents} 位學員)
                              </div>
                            </div>
                            <div style={{ backgroundColor: 'var(--surface-sunken)', padding: '10px 12px', borderRadius: '6px', border: '1px solid var(--border-subtle)' }}>
                              <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>模考班平均分</div>
                              <div style={{ fontSize: '16px', fontWeight: 700, color: (classroomAnalytics.examStats.averageScore ?? 0) >= 60 ? '#15803D' : '#D97706' }}>
                                {classroomAnalytics.examStats.averageScore ?? 0} 分
                              </div>
                            </div>
                            <div style={{ backgroundColor: 'var(--surface-sunken)', padding: '10px 12px', borderRadius: '6px', border: '1px solid var(--border-subtle)' }}>
                              <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>模考及格率</div>
                              <div style={{ fontSize: '16px', fontWeight: 700, color: classroomAnalytics.examStats.passRate >= 60 ? '#15803D' : '#D97706' }}>
                                {classroomAnalytics.examStats.passRate}%
                              </div>
                            </div>
                            <div style={{ backgroundColor: 'var(--surface-sunken)', padding: '10px 12px', borderRadius: '6px', border: '1px solid var(--border-subtle)' }}>
                              <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>術科實作啟動</div>
                              <div style={{ fontSize: '16px', fontWeight: 700, color: 'var(--color-brand-gold-text)' }}>
                                {classroomAnalytics.practicalStats.studentsWithPracticalRecords} 人
                              </div>
                            </div>
                          </div>
                        )}

                        {classroomHotspots.length > 0 && (
                          <div style={{ marginTop: '16px', paddingTop: '14px', borderTop: '1px dashed var(--border-subtle)' }}>
                            <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--color-brand-deep-slate)', marginBottom: '8px' }}>
                              本班高頻錯題熱點（真實錯題資料庫彙整 Top {Math.min(5, classroomHotspots.length)}）
                            </div>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                              {classroomHotspots.slice(0, 5).map((hs) => (
                                <div
                                  key={hs.questionId}
                                  style={{
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                    alignItems: 'center',
                                    gap: '10px',
                                    padding: '8px 12px',
                                    borderRadius: '6px',
                                    backgroundColor: '#FFFBEB',
                                    border: '1px solid #FDE68A',
                                    fontSize: '12px',
                                  }}
                                >
                                  <div style={{ flex: 1, minWidth: 0 }}>
                                    <span style={{ fontWeight: 700, color: '#92400E', marginRight: '8px' }}>
                                      [{hs.sectionCode}] #{hs.officialNumber ?? '-'}
                                    </span>
                                    <span style={{ color: '#334155' }}>
                                      {hs.questionText.length > 70 ? `${hs.questionText.slice(0, 70)}...` : hs.questionText}
                                    </span>
                                  </div>
                                  <div style={{ whiteSpace: 'nowrap', fontWeight: 700, color: '#B45309' }}>
                                    錯 {hs.totalWrongCount} 次（{hs.affectedStudentsCount} 人）
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Student Roster Section */}
                      <div className="card ctk-glass-card" style={{ padding: '24px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '12px' }}>
                          <h3 style={{ fontSize: '16px', fontWeight: 700, margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <Users size={18} color="var(--color-brand-deep-slate)" />
                            <span>班級學員名冊 ({filteredMembers.length} 人)</span>
                          </h3>

                          {/* Member Search & Roster Export */}
                          <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                            <button
                              type="button"
                              className="btn btn-outline btn-xs"
                              onClick={async () => {
                                const r = await classroomApi.downloadRosterExport(currentClass.id, 'xlsx');
                                if (r.success) showToast({ type: 'success', title: '班級名單 Excel 已匯出', message: r.fileName });
                                else showToast({ type: 'error', title: '匯出失敗', message: r.error, persistent: true });
                              }}
                            >
                              <Download size={12} /> <span>名單 XLSX</span>
                            </button>
                            <button
                              type="button"
                              className="btn btn-outline btn-xs"
                              onClick={async () => {
                                const r = await classroomApi.downloadRosterExport(currentClass.id, 'csv');
                                if (r.success) showToast({ type: 'success', title: '班級名單 CSV 已匯出', message: r.fileName });
                                else showToast({ type: 'error', title: '匯出失敗', message: r.error, persistent: true });
                              }}
                            >
                              <Download size={12} /> <span>名單 CSV</span>
                            </button>
                            <div style={{ position: 'relative', width: '210px' }}>
                              <Search size={14} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                              <input
                                type="text"
                                placeholder="搜尋學員姓名、座號..."
                                value={memberSearch}
                                onChange={(e) => setMemberSearch(e.target.value)}
                                style={{
                                  width: '100%',
                                  padding: '6px 10px 6px 30px',
                                  fontSize: '12px',
                                  borderRadius: '4px',
                                  border: '1px solid var(--border-default)',
                                }}
                              />
                            </div>
                          </div>
                        </div>

                        {loadingMembers ? (
                          <div style={{ padding: '32px', textAlign: 'center', color: 'var(--text-muted)' }}>
                            <RefreshCw size={20} className="animate-spin" style={{ margin: '0 auto 8px' }} />
                            <div style={{ fontSize: '13px' }}>正在載入學員名冊...</div>
                          </div>
                        ) : membersError ? (
                          <div style={{ padding: '16px', backgroundColor: '#FEF2F2', color: '#991B1B', borderRadius: '4px', fontSize: '13px' }}>
                            {membersError}
                          </div>
                        ) : filteredMembers.length === 0 ? (
                          <div style={{ padding: '32px 16px', textAlign: 'center', backgroundColor: 'var(--surface-sunken)', borderRadius: '6px' }}>
                            <Users size={32} color="var(--color-brand-gold)" style={{ margin: '0 auto 10px', opacity: 0.7 }} />
                            <div style={{ fontSize: '14px', fontWeight: 700, color: 'var(--color-brand-charcoal)', marginBottom: '4px' }}>
                              {memberSearch ? '查無符合條件的學員' : '此班級目前尚無學員加入'}
                            </div>
                            <p style={{ fontSize: '12px', color: 'var(--text-muted)', maxWidth: '420px', margin: '0 auto', lineHeight: 1.6 }}>
                              {memberSearch
                                ? '請嘗試清除搜尋關鍵字。'
                                : `請將上方 8 碼班級加入代碼【${currentClass.joinCode}】發送給學生，學生登入後於「學生中心」輸入代碼即可自動完成班級綁定！`}
                            </p>
                          </div>
                        ) : (
                          <div className="ctk-teacher-table-wrap">
                            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', minWidth: '580px' }}>
                              <thead>
                                <tr style={{ borderBottom: '1px solid var(--border-default)', textAlign: 'left', color: 'var(--text-muted)' }}>
                                  <th style={{ padding: '10px 8px', width: '70px' }}>座號</th>
                                  <th style={{ padding: '10px 8px' }}>學員姓名</th>
                                  <th style={{ padding: '10px 8px' }}>登入帳號 / Email</th>
                                  <th style={{ padding: '10px 8px' }}>加入時間</th>
                                  <th style={{ padding: '10px 8px', textAlign: 'right' }}>管理操作</th>
                                </tr>
                              </thead>
                              <tbody>
                                {filteredMembers.map((m, idx) => (
                                  <tr key={m.enrollmentId || m.studentId} style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                                    <td style={{ padding: '12px 8px', fontFamily: 'Consolas, monospace', color: 'var(--text-secondary)' }}>
                                      {m.seatNumber || `#${idx + 1}`}
                                    </td>
                                    <td style={{ padding: '12px 8px', fontWeight: 600, color: 'var(--color-brand-charcoal)' }}>
                                      {m.displayName}
                                    </td>
                                    <td style={{ padding: '12px 8px', color: 'var(--text-secondary)' }}>
                                      {m.email}
                                    </td>
                                    <td style={{ padding: '12px 8px', color: 'var(--text-muted)', fontSize: '12px' }}>
                                      {new Date(m.joinedAt).toLocaleDateString()}
                                    </td>
                                    <td style={{ padding: '12px 8px', textAlign: 'right' }}>
                                      <button
                                        type="button"
                                        className="btn btn-outline btn-xs"
                                        onClick={() => handleViewStudentProgress(m.studentId)}
                                        style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', marginRight: '6px' }}
                                        title="檢視學生學習數據與歷程"
                                      >
                                        <Award size={12} color="var(--color-brand-deep-slate)" />
                                        <span>學習進度</span>
                                      </button>
                                      <button
                                        type="button"
                                        className="btn btn-outline btn-xs"
                                        onClick={() => setRemoveTargetMember(m)}
                                        style={{ color: '#DC2626', borderColor: 'rgba(220, 38, 38, 0.3)', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                                        title="自班級移除學員"
                                      >
                                        <Trash2 size={12} />
                                        <span>移出</span>
                                      </button>
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </div>
                    </div>
                  ) : null}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Tab: Real Class Assignments (Backed by PostgreSQL 17) */}
        {activeTab === 'assignments' && (
          <div>
            {/* Real DB Banner */}
            <div
              className="card ctk-glass-card"
              style={{
                padding: '16px 20px',
                backgroundColor: '#F0FDF4',
                border: '1px solid #BBF7D0',
                borderRadius: 'var(--radius-md)',
                marginBottom: '20px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px' }}>
                <CheckCircle2 size={20} color="#15803D" style={{ flexShrink: 0, marginTop: '2px' }} />
                <div>
                  <h4 style={{ fontSize: '14px', fontWeight: 700, color: '#166534', margin: '0 0 4px 0' }}>
                    【正式功能】PostgreSQL 17 班級作業與檢定指派系統
                  </h4>
                  <p style={{ fontSize: '12px', color: '#166534', margin: 0, lineHeight: 1.6 }}>
                    此處指派之學科模擬試卷與術科實作題組作業，透過後端 API 與本機 PostgreSQL 17 資料庫安全持久化。已加入該班級之學員登入學生中心後，將即時同步收到專屬作業清單與倒數截止時程。
                  </p>
                </div>
              </div>
            </div>

            {/* Target Classroom Selection Bar */}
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
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <School size={18} color="var(--color-brand-deep-slate)" />
                <span style={{ fontSize: '14px', fontWeight: 600 }}>指派目標教學班級：</span>
                <select
                  value={selectedClassId || ''}
                  onChange={(e) => setSelectedClassId(e.target.value || null)}
                  style={{
                    padding: '6px 12px',
                    fontSize: '13px',
                    borderRadius: '4px',
                    border: '1px solid var(--border-default)',
                    fontWeight: 600,
                  }}
                  aria-label="選擇目標班級"
                >
                  {classrooms.length === 0 && <option value="">(尚未建立任何教學班級)</option>}
                  {classrooms.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.memberCount || 0} 位學員)
                    </option>
                  ))}
                </select>
              </div>

              <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
                該班級已指派 <strong>{assignments.length}</strong> 項檢定作業
              </div>
            </div>

            {assignmentSuccessMsg && (
              <div
                style={{
                  padding: '12px 16px',
                  backgroundColor: '#F0FDF4',
                  border: '1px solid #BBF7D0',
                  color: '#15803D',
                  borderRadius: '6px',
                  marginBottom: '16px',
                  fontSize: '13px',
                  fontWeight: 600,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                }}
              >
                <CheckCircle2 size={16} />
                <span>{assignmentSuccessMsg}</span>
              </div>
            )}

            {assignmentsError && (
              <div
                style={{
                  padding: '12px 16px',
                  backgroundColor: '#FEF2F2',
                  border: '1px solid #FCA5A5',
                  color: '#991B1B',
                  borderRadius: '6px',
                  marginBottom: '16px',
                  fontSize: '13px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <AlertCircle size={16} />
                  <span>{assignmentsError}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setAssignmentsError(null)}
                  style={{ background: 'none', border: 'none', color: '#991B1B', cursor: 'pointer' }}
                >
                  <X size={14} />
                </button>
              </div>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.3fr', gap: '24px', alignItems: 'stretch' }} className="teacher-grid">
              {/* Left Column: Create Assignment Form */}
              <div className="card ctk-glass-card" style={{ padding: '24px' }}>
                <h3 style={{ fontSize: '16px', fontWeight: 700, margin: '0 0 16px 0', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <PlusCircle size={18} color="var(--color-brand-deep-slate)" />
                  <span>新增檢定作業指派</span>
                </h3>

                <form onSubmit={handleCreateAssignment} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: '6px' }}>
                      作業標題 <span style={{ color: '#DC2626' }}>*</span>
                    </label>
                    <input
                      type="text"
                      className="input"
                      placeholder="例：第一次學科全真模擬考（80題限時）"
                      value={assignmentTitle}
                      onChange={(e) => setAssignmentTitle(e.target.value)}
                      required
                      style={{ width: '100%', fontSize: '13px' }}
                    />
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: '6px' }}>
                      作業類型 <span style={{ color: '#DC2626' }}>*</span>
                    </label>
                    <div style={{ display: 'flex', gap: '12px' }}>
                      <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', cursor: 'pointer' }}>
                        <input
                          type="radio"
                          name="assignmentType"
                          value="MOCK_EXAM"
                          checked={assignmentType === 'MOCK_EXAM'}
                          onChange={() => setAssignmentType('MOCK_EXAM')}
                        />
                        <span>學科模擬試卷 (Mock Exam)</span>
                      </label>
                      <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', cursor: 'pointer' }}>
                        <input
                          type="radio"
                          name="assignmentType"
                          value="PRACTICAL_TASK"
                          checked={assignmentType === 'PRACTICAL_TASK'}
                          onChange={() => setAssignmentType('PRACTICAL_TASK')}
                        />
                        <span>術科實作題組 (Practical Task)</span>
                      </label>
                    </div>
                  </div>

                  <div className="ctk-grid-2-responsive" style={{ gap: '12px' }}>
                    <div>
                      <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: '6px' }}>
                        及格分數門檻 (分)
                      </label>
                      <input
                        type="number"
                        min="0"
                        max="100"
                        className="input"
                        value={assignmentPassingScore}
                        onChange={(e) => setAssignmentPassingScore(Number(e.target.value))}
                        style={{ width: '100%', fontSize: '13px' }}
                      />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: '6px' }}>
                        繳交截止時間 <span style={{ color: '#DC2626' }}>*</span>
                      </label>
                      <input
                        type="datetime-local"
                        className="input"
                        value={assignmentDeadline}
                        onChange={(e) => setAssignmentDeadline(e.target.value)}
                        required
                        style={{ width: '100%', fontSize: '13px' }}
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={creatingAssignment || !selectedClassId || !assignmentTitle.trim()}
                    style={{ marginTop: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}
                  >
                    {creatingAssignment ? (
                      <>
                        <RefreshCw size={14} className="animate-spin" />
                        <span>儲存至資料庫中...</span>
                      </>
                    ) : (
                      <>
                        <CheckSquare size={14} />
                        <span>確認指派至班級</span>
                      </>
                    )}
                  </button>
                </form>
              </div>

              {/* Right Column: Existing Assignments */}
              <div className="card ctk-glass-card" style={{ padding: '24px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                  <h3 style={{ fontSize: '16px', fontWeight: 700, margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <ClipboardList size={18} color="var(--color-brand-deep-slate)" />
                    <span>已指派作業列表 ({assignments.length})</span>
                  </h3>
                  {selectedClassId && (
                    <button
                      type="button"
                      className="btn btn-outline btn-xs"
                      onClick={() => loadAssignments(selectedClassId)}
                      disabled={loadingAssignments}
                    >
                      <RefreshCw size={12} className={loadingAssignments ? 'animate-spin' : ''} />
                      <span>重新載入</span>
                    </button>
                  )}
                </div>

                {loadingAssignments ? (
                  <div style={{ padding: '36px', textAlign: 'center', color: 'var(--text-muted)' }}>
                    <RefreshCw size={24} className="animate-spin" style={{ margin: '0 auto 12px' }} />
                    <div>正在從資料庫載入作業資料...</div>
                  </div>
                ) : assignments.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: '36px 16px', backgroundColor: 'var(--surface-sunken)', borderRadius: 'var(--radius-sm)' }}>
                    <ClipboardList size={36} color="var(--text-muted)" style={{ margin: '0 auto 10px', opacity: 0.6 }} />
                    <div style={{ fontSize: '14px', fontWeight: 700, color: 'var(--color-brand-charcoal)', marginBottom: '4px' }}>
                      該班級目前尚未指派檢定作業
                    </div>
                    <p style={{ fontSize: '12px', color: 'var(--text-muted)', margin: 0 }}>
                      於左側表單設定作業標題、類型與截止時間，即可立即指派給全班學員。
                    </p>
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    {assignments.map((a) => {
                      const isOverdue = new Date(a.deadline).getTime() < Date.now();
                      const deadlineText = new Date(a.deadline).toLocaleString('zh-TW', {
                        year: 'numeric',
                        month: '2-digit',
                        day: '2-digit',
                        hour: '2-digit',
                        minute: '2-digit',
                      });
                      return (
                        <div
                          key={a.id}
                          style={{
                            padding: '16px',
                            borderRadius: '6px',
                            border: '1px solid var(--border-default)',
                            backgroundColor: 'var(--surface-sunken)',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            gap: '12px',
                            flexWrap: 'wrap',
                          }}
                        >
                          <div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
                              <span
                                className="badge"
                                style={{
                                  fontSize: '11px',
                                  backgroundColor: a.type === 'MOCK_EXAM' ? '#EFF6FF' : '#FEF3C7',
                                  color: a.type === 'MOCK_EXAM' ? '#1E40AF' : '#92400E',
                                  border: `1px solid ${a.type === 'MOCK_EXAM' ? '#BFDBFE' : '#FDE68A'}`,
                                }}
                              >
                                {a.type === 'MOCK_EXAM' ? '學科模擬考' : '術科實作題組'}
                              </span>
                              <strong style={{ fontSize: '14px', color: 'var(--color-brand-charcoal)' }}>{a.title}</strong>
                            </div>
                            <div style={{ display: 'flex', gap: '14px', fontSize: '12px', color: 'var(--text-muted)', flexWrap: 'wrap' }}>
                              <span>及格標準：<strong>{a.passingScore}</strong> 分</span>
                              <span>繳交進度：<strong style={{ color: 'var(--color-brand-deep-slate)' }}>{a.stats?.completedCount ?? 0} / {a.stats?.totalStudents ?? 0} 人</strong></span>
                              <span style={{ color: isOverdue ? '#DC2626' : 'inherit' }}>
                                截止：{deadlineText} {isOverdue && '(已逾期)'}
                              </span>
                            </div>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <button
                              type="button"
                              className="btn btn-outline btn-xs"
                              onClick={() => handleViewSubmissions(a)}
                              style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                              title="查閱全班繳交與成績名冊"
                            >
                              <UserCheck size={13} />
                              <span>繳交名冊 ({a.stats?.completedCount ?? 0}人)</span>
                            </button>
                            <button
                              type="button"
                              className="btn btn-ghost btn-xs"
                              onClick={() => handleDeleteAssignment(a.id, a.title)}
                              style={{ color: '#DC2626', display: 'flex', alignItems: 'center', gap: '4px' }}
                              title="撤銷此作業"
                            >
                              <Trash2 size={13} />
                              <span>撤銷</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Tab 2: Benchmark Diagnostics & Error Hotspots */}
        {activeTab === 'benchmark' && (
          <div>
            <div className="demo-banner" style={{ marginBottom: '24px' }}>
              <Sparkles size={16} />
              <span>
                <strong>班級測驗統計基準：</strong>以下數據作為授課教師進行班級弱點診斷與重點複習之教學參考。
              </span>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 0.8fr', gap: '24px', alignItems: 'stretch' }} className="teacher-grid">
              <div className="card ctk-glass-card" style={{ padding: '28px' }}>
                <h3 style={{ fontSize: '16px', fontWeight: 700, margin: '0 0 16px 0', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <AlertCircle size={18} color="#C62828" />
                  <span>學科常模高頻失分題型統計 (Top Error Hotspots)</span>
                </h3>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                  <div style={{ background: 'var(--surface-sunken)', padding: '16px', borderRadius: 'var(--radius-sm)', borderLeft: '4px solid #C62828' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', fontWeight: 700, color: 'var(--color-brand-deep-slate)', marginBottom: '6px' }}>
                      <span>#058 box-sizing 盒模型寬高計算</span>
                      <span style={{ color: '#C62828' }}>常模錯誤率 47%</span>
                    </div>
                    <p style={{ fontSize: '12px', color: 'var(--text-secondary)', margin: 0, lineHeight: 1.6 }}>
                      學生常將 padding 與 border 重複向外加，混淆了 <code>box-sizing: border-box</code> 與 <code>content-box</code> 的差異。建議課堂以彩色框線實作示範。
                    </p>
                  </div>

                  <div style={{ background: 'var(--surface-sunken)', padding: '16px', borderRadius: 'var(--radius-sm)', borderLeft: '4px solid #C62828' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', fontWeight: 700, color: 'var(--color-brand-deep-slate)', marginBottom: '6px' }}>
                      <span>#305 1024px 水平置中宣告</span>
                      <span style={{ color: '#C62828' }}>常模錯誤率 36%</span>
                    </div>
                    <p style={{ fontSize: '12px', color: 'var(--text-secondary)', margin: 0, lineHeight: 1.6 }}>
                      多數學生誤填 <code>text-align: center</code> 或想像中的 <code>float: center</code>。需再強調區塊元素定義寬度後使用 <code>margin: 0 auto</code> 的原理。
                    </p>
                  </div>

                  <div style={{ background: 'var(--surface-sunken)', padding: '16px', borderRadius: 'var(--radius-sm)', borderLeft: '4px solid #D97706' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', fontWeight: 700, color: 'var(--color-brand-deep-slate)', marginBottom: '6px' }}>
                      <span>#112 色彩十六進位代碼解析 (#RRGGBB)</span>
                      <span style={{ color: '#D97706' }}>常模錯誤率 28%</span>
                    </div>
                    <p style={{ fontSize: '12px', color: 'var(--text-secondary)', margin: 0, lineHeight: 1.6 }}>
                      學生對 RGB 數值與十六進位對應不熟練（如 #FF0000 為紅色、#00FF00 為綠色、#0000FF 為藍色）。
                    </p>
                  </div>
                </div>
              </div>

              <aside>
                <div className="card ctk-glass-card" style={{ padding: '24px' }}>
                  <h4 style={{ fontSize: '15px', fontWeight: 700, marginBottom: '14px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <BookOpen size={16} color="var(--color-brand-deep-slate)" />
                    <span>知趣 ZHIQ 教師教材與題庫規範</span>
                  </h4>
                  <p style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '16px', lineHeight: 1.5 }}>
                    教師可上傳多格式教材並建立班級專屬題庫，所有 AI 生成題目皆須經過人工審核：
                  </p>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', fontSize: '13px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 12px', backgroundColor: 'var(--surface-sunken)', borderRadius: '4px' }}>
                      <div>
                        <div style={{ fontWeight: 600 }}>多格式教材解析與班級隔離</div>
                        <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>支援 PDF / DOCX / PPTX / XLSX / TXT</div>
                      </div>
                      <span className="badge badge-neutral" style={{ fontSize: '11px' }}>已內建於系統</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 12px', backgroundColor: 'var(--surface-sunken)', borderRadius: '4px' }}>
                      <div>
                        <div style={{ fontWeight: 600 }}>通用題庫與 AI 候選題審核</div>
                        <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>個人私人、班級共享與授權公開題庫</div>
                      </div>
                      <span className="badge badge-gold" style={{ fontSize: '11px' }}>PostgreSQL 持久化</span>
                    </div>
                  </div>
                </div>
              </aside>
            </div>
          </div>
        )}

        {/* Tab 3: Curriculum & Question Bank Inspector */}
        {activeTab === 'curriculum' && (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', flexWrap: 'wrap', gap: '12px' }}>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  type="button"
                  className={`btn btn-sm ${curriculumMode === 'theory' ? 'btn-primary' : 'btn-outline'}`}
                  onClick={() => setCurriculumMode('theory')}
                >
                  通用題庫檢視
                </button>
                <button
                  type="button"
                  className={`btn btn-sm ${curriculumMode === 'practical' ? 'btn-primary' : 'btn-outline'}`}
                  onClick={() => setCurriculumMode('practical')}
                >
                  教材與實作任務檢視
                </button>
              </div>

              {curriculumMode === 'theory' && (
                <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
                  <div style={{ position: 'relative', width: '220px' }}>
                    <Search size={14} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                    <input
                      type="text"
                      placeholder="搜尋題目關鍵字..."
                      value={questionSearch}
                      onChange={(e) => setQuestionSearch(e.target.value)}
                      style={{
                        width: '100%',
                        padding: '6px 10px 6px 30px',
                        fontSize: '12px',
                        borderRadius: '4px',
                        border: '1px solid var(--border-default)',
                      }}
                    />
                  </div>
                  <select
                    value={selectedTopic}
                    onChange={(e) => setSelectedTopic(e.target.value)}
                    style={{ padding: '6px 10px', fontSize: '12px', borderRadius: '4px', border: '1px solid var(--border-default)' }}
                  >
                    <option value="all">所有題庫分類（目前共 {ALL_OFFICIAL_THEORY_QUESTIONS.length} 題）</option>
                    <option value="01">分類 01：基礎概念</option>
                    <option value="02">分類 02：實務應用</option>
                    <option value="03">分類 03：進階分析</option>
                    <option value="04">分類 04：安全與規範</option>
                  </select>
                </div>
              )}
            </div>

            {/* Theory Questions List */}
            {curriculumMode === 'theory' && (
              <div>
                {(() => {
                  const filtered = ALL_OFFICIAL_THEORY_QUESTIONS.filter((q) => {
                    const matchSearch =
                      questionSearch === '' ||
                      q.question.toLowerCase().includes(questionSearch.toLowerCase()) ||
                      q.explanation.toLowerCase().includes(questionSearch.toLowerCase()) ||
                      String(q.officialNumber).includes(questionSearch);
                    const matchTopic = selectedTopic === 'all' || q.officialSection === selectedTopic;
                    return matchSearch && matchTopic;
                  });

                  if (filtered.length === 0) {
                    return (
                      <EmptyState
                        icon={BookOpen}
                        title="查無符合條件的學科題目"
                        description="請嘗試調整關鍵字或選擇其他工作項目分類。"
                      />
                    );
                  }

                  return (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                      <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
                        可用題庫試題共 <strong>{ALL_OFFICIAL_THEORY_QUESTIONS.length}</strong> 題（符合條件 <strong>{filtered.length}</strong> 題，顯示前 20 題供教師備課）：
                      </div>
                      {filtered.slice(0, 20).map((q) => (
                        <div key={q.id} className="card" style={{ padding: '20px' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '8px', flexWrap: 'wrap', gap: '8px' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                              <span className="badge badge-gold" style={{ fontSize: '11px' }}>
                                官方題號 #{q.officialNumber}
                              </span>
                              <span className="badge badge-neutral" style={{ fontSize: '11px' }}>
                                工作項目 {q.officialSection}：{q.sectionName}
                              </span>
                              <span className="badge" style={{ fontSize: '11px', backgroundColor: '#EFF6FF', color: '#1D4ED8' }}>
                                卷面頁次 P.{q.officialPage}
                              </span>
                            </div>
                            <span style={{ fontSize: '12px', color: '#15803D', fontWeight: 700 }}>
                              官方正解：{q.correctAnswer}
                            </span>
                          </div>

                          <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '12px', lineHeight: 1.6 }}>
                            {q.question}
                          </div>

                          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '8px', marginBottom: '12px' }}>
                            {q.options.map((opt) => (
                              <div
                                key={opt.key}
                                style={{
                                  padding: '8px 12px',
                                  borderRadius: '4px',
                                  fontSize: '13px',
                                  backgroundColor: q.correctAnswer === opt.key ? 'rgba(21, 128, 61, 0.08)' : 'var(--surface-sunken)',
                                  border: q.correctAnswer === opt.key ? '1px solid #86EFAC' : '1px solid transparent',
                                  color: q.correctAnswer === opt.key ? '#166534' : 'var(--text-secondary)',
                                }}
                              >
                                <strong>({opt.key})</strong> {opt.text}
                              </div>
                            ))}
                          </div>

                          {q.explanation && (
                            <div style={{ fontSize: '12px', color: 'var(--text-muted)', backgroundColor: 'var(--surface-sunken)', padding: '10px 14px', borderRadius: '4px', lineHeight: 1.5 }}>
                              <strong>【教學解析導引】：</strong>{q.explanation}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  );
                })()}
              </div>
            )}

            {/* Practical Task Curriculum */}
            {curriculumMode === 'practical' && (
              <div>
                <div style={{ display: 'flex', gap: '10px', marginBottom: '20px', flexWrap: 'wrap' }}>
                  {UNIFIED_PRACTICAL_TASKS.map((t: UnifiedTaskCurriculum, idx: number) => (
                    <button
                      key={t.taskId}
                      type="button"
                      className={`btn btn-sm ${selectedTaskIndex === idx ? 'btn-primary' : 'btn-outline'}`}
                      onClick={() => setSelectedTaskIndex(idx)}
                    >
                      {t.code} {t.title}
                    </button>
                  ))}
                </div>

                {(() => {
                  const task = UNIFIED_PRACTICAL_TASKS[selectedTaskIndex];
                  if (!task) return null;
                  const version = task.versionA;

                  return (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                      <div className="card" style={{ padding: '24px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', flexWrap: 'wrap', gap: '8px' }}>
                          <h3 style={{ fontSize: '18px', fontWeight: 700, margin: 0 }}>
                            {task.code}｜{task.title}（{version.subtitle}）
                          </h3>
                          <span className="badge badge-gold">
                            標準解題步驟：共 {version.steps.length} 階段 <span aria-hidden="true">·</span> 自評核對：{version.selfChecklist?.length || 0} 考點
                          </span>
                        </div>
                        <p style={{ fontSize: '13px', color: 'var(--text-secondary)', margin: 0, lineHeight: 1.6 }}>
                          {version.sourceDescription}
                        </p>
                      </div>

                      {/* Step by step */}
                      <div className="card" style={{ padding: '24px' }}>
                        <h4 style={{ fontSize: '15px', fontWeight: 700, marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <Layers size={16} />
                          <span>解題步驟教學大綱與驗證指標</span>
                        </h4>

                        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                          {version.steps.map((st: TaskStep) => (
                            <div key={st.stepNumber} style={{ padding: '14px', borderRadius: '4px', backgroundColor: 'var(--surface-sunken)', borderLeft: '4px solid var(--color-brand-deep-slate)' }}>
                              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', fontWeight: 700, marginBottom: '6px' }}>
                                <span>步驟 {st.stepNumber}：{st.title}</span>
                                <span style={{ color: 'var(--color-brand-gold-text)', fontSize: '12px' }}>教學目標</span>
                              </div>
                              <p style={{ fontSize: '12px', color: 'var(--text-secondary)', margin: '0 0 6px 0', lineHeight: 1.5 }}>
                                {st.purpose}
                              </p>
                              {st.verificationPoint && (
                                <div style={{ fontSize: '11px', color: '#15803D', fontWeight: 600 }}>
                                  ✓ 評分查核點：{st.verificationPoint}
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Checklist */}
                      {version.selfChecklist && version.selfChecklist.length > 0 && (
                        <div className="card" style={{ padding: '24px' }}>
                          <h4 style={{ fontSize: '15px', fontWeight: 700, marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <CheckSquare size={16} color="var(--color-brand-gold)" />
                            <span>全真評審查核清單 (Self Checklist <span aria-hidden="true">·</span> 共 {version.selfChecklist.length} 項)</span>
                          </h4>

                          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '10px' }}>
                            {version.selfChecklist.map((item: string, i: number) => (
                              <div key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: '8px', fontSize: '12px', padding: '8px 12px', backgroundColor: 'var(--surface-sunken)', borderRadius: '4px' }}>
                                <span style={{ color: 'var(--color-brand-deep-slate)', fontWeight: 700 }}>{i + 1}.</span>
                                <span style={{ color: 'var(--text-primary)', lineHeight: 1.4 }}>{item}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })()}
              </div>
            )}
          </div>
        )}

        {/* Tab 4: Announcements & Teaching Notes */}
        {activeTab === 'announcements' && (
          <div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 340px', gap: '24px', alignItems: 'stretch' }} className="teacher-grid">
              {/* Left: Published Announcements */}
              <div className="card ctk-glass-card" style={{ padding: '24px' }}>
                <div style={{ backgroundColor: 'rgba(234, 179, 8, 0.1)', border: '1px solid #FACC15', borderRadius: '6px', padding: '12px 16px', marginBottom: '16px', fontSize: '13px', color: '#854D0E', lineHeight: 1.5 }}>
                  <strong>【本機備忘與草稿功能提示】</strong> 目前公告僅儲存於當前瀏覽器本機（LocalStorage），供教師個人備課與記錄備忘，學生端尚未能直接同步讀取。全校/班級雲端公告推播功能將於後續波次對接後端 API。
                </div>

                <h3 style={{ fontSize: '16px', fontWeight: 700, marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Bell size={18} color="var(--color-brand-gold)" />
                  <span>本機教學備忘與草稿清單 ({announcements.length} 則)</span>
                </h3>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                  {announcements.map((ann) => (
                    <div key={ann.id} style={{ padding: '16px', borderRadius: '6px', border: '1px solid var(--border-subtle)', backgroundColor: 'var(--surface-sunken)' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                        <span style={{ fontSize: '14px', fontWeight: 700, color: 'var(--color-brand-deep-slate)' }}>{ann.title}</span>
                        <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{ann.date}</span>
                      </div>
                      <p style={{ fontSize: '13px', color: 'var(--text-secondary)', margin: 0, lineHeight: 1.6 }}>
                        {ann.content}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Right: Compose draft */}
              <aside>
                <div className="card" style={{ padding: '20px' }}>
                  <h4 style={{ fontSize: '15px', fontWeight: 700, marginBottom: '12px' }}>
                    新增本機教學備忘草稿
                  </h4>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    <div>
                      <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '4px' }}>
                        備忘主旨標題：
                      </label>
                      <input
                        type="text"
                        value={newAnnTitle}
                        onChange={(e) => setNewAnnTitle(e.target.value)}
                        placeholder="例如：第三次模考指派與注意事項"
                        style={{ width: '100%', padding: '8px 10px', fontSize: '13px', borderRadius: '4px', border: '1px solid var(--border-default)' }}
                      />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '4px' }}>
                        備忘內文說明：
                      </label>
                      <textarea
                        value={newAnnContent}
                        onChange={(e) => setNewAnnContent(e.target.value)}
                        placeholder="填寫教學備忘、應試提醒或作業繳交截止時間..."
                        rows={4}
                        style={{ width: '100%', padding: '8px 10px', fontSize: '13px', borderRadius: '4px', border: '1px solid var(--border-default)' }}
                      />
                    </div>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={handleSaveAnnouncement}
                      style={{ width: '100%', marginTop: '4px' }}
                    >
                      儲存本機備忘草稿
                    </button>
                    <div style={{ fontSize: '11px', color: 'var(--text-muted)', lineHeight: 1.4 }}>
                      提示：本資料持久化儲存於當前瀏覽器本機。後續雲端發布 API 連通後，將支援同步推播至班級學員端。
                    </div>
                  </div>
                </div>
              </aside>
            </div>
          </div>
        )}

        {/* Tab 6: Teacher Resource & Audio Pairing Audit Panel */}
        {activeTab === 'resources' && (
          <div>
            <TeacherResourcesAdminPanel />
          </div>
        )}

        {/* Tab 7: Teacher PDF Question Link & Version Governance Panel */}
        {activeTab === 'pdf-links' && (
          <div>
            <TeacherPdfQuestionLinkPanel />
          </div>
        )}

        {/* Teacher Question Bank Management Center */}
        {activeTab === 'question-bank' && (
          <div>
            <TeacherQuestionBankPanel
              onSendSelectedToPaperBuilder={(ids) => {
                setPreselectedPaperQuestionIds(ids);
                setActiveTab('paper-builder');
              }}
            />
          </div>
        )}

        {/* Teacher Exam Paper Builder, Versioning & Class Dispatch Center */}
        {activeTab === 'paper-builder' && (
          <div>
            <TeacherExamPaperCenterPanel
              classrooms={classrooms}
              preselectedQuestionIds={preselectedPaperQuestionIds}
              onClearPreselected={() => setPreselectedPaperQuestionIds([])}
            />
          </div>
        )}

        {/* Tab 5: Game Task Assignment (P14-GAM-014 Local Prototype) */}
        {activeTab === 'game-tasks' && (
          <div>
            {/* Prototype Transparency Notice Banner */}
            <div
              className="card ctk-glass-card"
              style={{
                padding: '16px 20px',
                backgroundColor: '#EFF6FF',
                border: '1px solid #BFDBFE',
                borderRadius: 'var(--radius-md)',
                marginBottom: '20px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px' }}>
                <Info size={20} color="#1D4ED8" style={{ flexShrink: 0, marginTop: '2px' }} />
                <div>
                  <h4 style={{ fontSize: '14px', fontWeight: 700, color: '#1E40AF', margin: '0 0 4px 0' }}>
                    【本機展示原型】教師遊戲關卡作業指派系統 (P14-GAM-014)
                  </h4>
                  <p style={{ fontSize: '12px', color: '#1E3A8A', margin: 0, lineHeight: 1.6 }}>
                    此介面為教育遊戲作業指派之本機互動原型。作業資料以 <code>ctk_teacher_game_tasks:{'{teacherId}'}:{'{classroomId}'}</code> 格式實施教師與班級本機隔離存儲。本原型尚未介接雲端 Supabase 資料庫與班級即時推播 API，一般學員端展示模式亦不會受未授權指派干擾。
                  </p>
                </div>
              </div>
            </div>

            {/* Current Classroom Selection Header */}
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
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <School size={18} color="var(--color-brand-deep-slate)" />
                <span style={{ fontSize: '14px', fontWeight: 600 }}>目前作業指派目標班級：</span>
                <select
                  value={selectedClassId || ''}
                  onChange={(e) => setSelectedClassId(e.target.value || null)}
                  style={{
                    padding: '6px 12px',
                    fontSize: '13px',
                    borderRadius: '4px',
                    border: '1px solid var(--border-default)',
                    fontWeight: 600,
                  }}
                  aria-label="選擇目標班級"
                >
                  {classrooms.length === 0 && <option value="">(尚未建立任何教學班級)</option>}
                  {classrooms.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.memberCount || 0} 位學員)
                    </option>
                  ))}
                </select>
              </div>

              <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
                該班級目前已指派 <strong>{assignedGameTasks.length}</strong> 項關卡任務
              </div>
            </div>

            {/* Main Assignment Workspace Grid */}
            <div className="ctk-grid-2-responsive" style={{ gap: '24px' }}>
              {/* Left Column: New Task Assignment Form */}
              <div className="card" style={{ padding: '24px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px' }}>
                  <PlusCircle size={18} color="var(--color-brand-gold-text)" />
                  <h3 style={{ fontSize: '16px', fontWeight: 700, margin: 0, color: 'var(--text-primary)' }}>
                    指派新遊戲關卡任務
                  </h3>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                  {/* Select Game Type */}
                  <div>
                    <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: '6px' }}>
                      選擇教育遊戲項目：
                    </label>
                    <select
                      value={selectedGameType}
                      onChange={(e) => {
                        const gt = e.target.value as GameTypeKey;
                        setSelectedGameType(gt);
                        setSelectedGameLevel(1);
                      }}
                      style={{
                        width: '100%',
                        padding: '8px 12px',
                        fontSize: '13px',
                        borderRadius: '4px',
                        border: '1px solid var(--border-default)',
                      }}
                    >
                      {(Object.keys(GAME_TYPE_METADATA) as GameTypeKey[]).map((key) => (
                        <option key={key} value={key}>
                          {GAME_TYPE_METADATA[key].name}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Select Level */}
                  <div>
                    <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: '6px' }}>
                      指派目標關卡（第 1 ～ {GAME_TYPE_METADATA[selectedGameType]?.maxLevel || 4} 關）：
                    </label>
                    <div style={{ display: 'flex', gap: '8px' }}>
                      {Array.from({ length: GAME_TYPE_METADATA[selectedGameType]?.maxLevel || 4 }, (_, i) => i + 1).map((lvl) => (
                        <button
                          key={lvl}
                          type="button"
                          className={`btn btn-sm ${selectedGameLevel === lvl ? 'btn-primary' : 'btn-outline'}`}
                          onClick={() => setSelectedGameLevel(lvl)}
                          style={{ flex: 1, minHeight: '44px' }}
                        >
                          第 {lvl} 關
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Target Stars */}
                  <div>
                    <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: '6px' }}>
                      過關星級門檻要求：
                    </label>
                    <div style={{ display: 'flex', gap: '8px' }}>
                      {[1, 2, 3].map((star) => (
                        <button
                          key={star}
                          type="button"
                          className={`btn btn-sm ${selectedTargetStars === star ? 'btn-primary' : 'btn-outline'}`}
                          onClick={() => setSelectedTargetStars(star)}
                          style={{ flex: 1, minHeight: '44px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '4px' }}
                        >
                          <Star size={14} fill={selectedTargetStars === star ? 'currentColor' : 'none'} />
                          <span>{star} 星滿星</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Due Date */}
                  <div>
                    <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: '6px' }}>
                      作業繳交截止日期：
                    </label>
                    <div style={{ position: 'relative' }}>
                      <input
                        type="date"
                        value={taskDueDate}
                        onChange={(e) => setTaskDueDate(e.target.value)}
                        style={{
                          width: '100%',
                          padding: '8px 12px',
                          fontSize: '13px',
                          borderRadius: '4px',
                          border: '1px solid var(--border-default)',
                        }}
                      />
                    </div>
                  </div>

                  {/* Notes / Description */}
                  <div>
                    <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: '6px' }}>
                      學習重點與備註提示（選填）：
                    </label>
                    <textarea
                      value={taskDescription}
                      onChange={(e) => setTaskDescription(e.target.value)}
                      placeholder="例如：請同學注意排版浮動塌陷問題，嘗試以兩星以上過關..."
                      rows={3}
                      style={{
                        width: '100%',
                        padding: '8px 12px',
                        fontSize: '13px',
                        borderRadius: '4px',
                        border: '1px solid var(--border-default)',
                      }}
                    />
                  </div>

                  {/* Submit Button */}
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={handleAssignGameTask}
                    style={{
                      width: '100%',
                      minHeight: '44px',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '8px',
                      fontWeight: 600,
                    }}
                  >
                    <CheckSquare size={16} />
                    <span>確認發布指派至目前班級</span>
                  </button>
                </div>
              </div>

              {/* Right Column: Currently Assigned Tasks List */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
                  <h3 style={{ fontSize: '16px', fontWeight: 700, margin: 0, color: 'var(--text-primary)' }}>
                    班級已發布遊戲作業清單
                  </h3>
                  <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                    依時間倒序排列
                  </span>
                </div>

                {assignedGameTasks.length === 0 ? (
                  <div
                    className="card"
                    style={{
                      padding: '40px 20px',
                      textAlign: 'center',
                      color: 'var(--text-muted)',
                      backgroundColor: 'var(--surface-sunken)',
                    }}
                  >
                    <Gamepad2 size={36} style={{ margin: '0 auto 12px', opacity: 0.5 }} />
                    <div style={{ fontSize: '14px', fontWeight: 600, marginBottom: '4px' }}>
                      此班級尚未指派任何遊戲關卡任務
                    </div>
                    <div style={{ fontSize: '12px' }}>
                      請從左側表單選取關卡與目標星級，一鍵派送給全班學員自主演練。
                    </div>
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                    {assignedGameTasks.map((task) => {
                      const isEditing = editingTaskId === task.id;
                      return (
                        <div
                          key={task.id}
                          className="card"
                          style={{
                            padding: '18px 20px',
                            border: '1px solid var(--border-default)',
                            borderRadius: 'var(--radius-md)',
                            backgroundColor: 'var(--surface-base)',
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '10px' }}>
                            <div>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                                <span
                                  style={{
                                    fontSize: '11px',
                                    fontWeight: 700,
                                    padding: '2px 8px',
                                    borderRadius: '12px',
                                    backgroundColor: '#EFF6FF',
                                    color: '#1D4ED8',
                                  }}
                                >
                                  {task.gameTitle}
                                </span>
                                <span
                                  style={{
                                    fontSize: '11px',
                                    fontWeight: 700,
                                    padding: '2px 8px',
                                    borderRadius: '12px',
                                    backgroundColor: '#FEF3C7',
                                    color: '#B45309',
                                  }}
                                >
                                  第 {task.levelId} 關
                                </span>
                              </div>
                              <h4 style={{ fontSize: '15px', fontWeight: 700, margin: 0, color: 'var(--text-primary)' }}>
                                目標：達成 {task.targetStars} 星通關
                              </h4>
                            </div>

                            <div style={{ display: 'flex', gap: '6px' }}>
                              {!isEditing && (
                                <button
                                  type="button"
                                  className="btn btn-outline btn-sm"
                                  onClick={() => {
                                    setEditingTaskId(task.id);
                                    setEditStars(task.targetStars);
                                    setEditDueDate(task.dueDate);
                                    setEditDescription(task.description || '');
                                  }}
                                  style={{ fontSize: '11px', padding: '4px 8px', minHeight: '32px' }}
                                  aria-label="編輯作業"
                                >
                                  <Edit3 size={13} />
                                  <span>編輯</span>
                                </button>
                              )}
                              <button
                                type="button"
                                className="btn btn-outline btn-sm"
                                onClick={() => handleRevokeGameTask(task.id)}
                                style={{ fontSize: '11px', padding: '4px 8px', minHeight: '32px', color: '#DC2626', borderColor: '#FCA5A5' }}
                                aria-label="撤銷作業"
                              >
                                <Trash2 size={13} />
                                <span>撤銷</span>
                              </button>
                            </div>
                          </div>

                          {isEditing ? (
                            <div style={{ marginTop: '12px', padding: '12px', backgroundColor: 'var(--surface-sunken)', borderRadius: '4px' }}>
                              <div className="ctk-grid-2-responsive" style={{ gap: '10px', marginBottom: '10px' }}>
                                <div>
                                  <label style={{ display: 'block', fontSize: '11px', fontWeight: 600, marginBottom: '2px' }}>
                                    調整星級門檻：
                                  </label>
                                  <select
                                    value={editStars}
                                    onChange={(e) => setEditStars(Number(e.target.value))}
                                    style={{ width: '100%', padding: '4px 8px', fontSize: '12px' }}
                                  >
                                    <option value={1}>1 星即可</option>
                                    <option value={2}>2 星及格</option>
                                    <option value={3}>3 星滿星</option>
                                  </select>
                                </div>
                                <div>
                                  <label style={{ display: 'block', fontSize: '11px', fontWeight: 600, marginBottom: '2px' }}>
                                    調整截止日期：
                                  </label>
                                  <input
                                    type="date"
                                    value={editDueDate}
                                    onChange={(e) => setEditDueDate(e.target.value)}
                                    style={{ width: '100%', padding: '4px 8px', fontSize: '12px' }}
                                  />
                                </div>
                              </div>
                              <div style={{ marginBottom: '10px' }}>
                                <label style={{ display: 'block', fontSize: '11px', fontWeight: 600, marginBottom: '2px' }}>
                                  調整說明：
                                </label>
                                <input
                                  type="text"
                                  value={editDescription}
                                  onChange={(e) => setEditDescription(e.target.value)}
                                  style={{ width: '100%', padding: '4px 8px', fontSize: '12px' }}
                                />
                              </div>
                              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '6px' }}>
                                <button
                                  type="button"
                                  className="btn btn-outline btn-sm"
                                  onClick={() => setEditingTaskId(null)}
                                  style={{ fontSize: '11px', minHeight: '32px' }}
                                >
                                  取消
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-primary btn-sm"
                                  onClick={() => handleUpdateGameTask(task.id)}
                                  style={{ fontSize: '11px', minHeight: '32px' }}
                                >
                                  儲存更新
                                </button>
                              </div>
                            </div>
                          ) : (
                            <>
                              {task.description && (
                                <p style={{ fontSize: '13px', color: 'var(--text-secondary)', margin: '0 0 10px 0', lineHeight: 1.5 }}>
                                  {task.description}
                                </p>
                              )}
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '11px', color: 'var(--text-muted)', borderTop: '1px solid var(--border-subtle)', paddingTop: '8px' }}>
                                <span>截止日期：{task.dueDate}</span>
                                <span>發布時間：{new Date(task.assignedAt).toLocaleDateString()}</span>
                              </div>
                            </>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
            </div>
          </div>
        </div>

        {/* Modal: Create Classroom */}
        {isCreateClassModalOpen && (
          <div
            style={{
              position: 'fixed',
              inset: 0,
              backgroundColor: 'rgba(0, 0, 0, 0.5)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              zIndex: 1000,
              padding: '16px',
            }}
            onMouseDown={(e) => {
              (e.currentTarget as any).__downInside = e.target !== e.currentTarget;
            }}
            onClick={(e) => {
              const downInside = Boolean((e.currentTarget as any).__downInside);
              (e.currentTarget as any).__downInside = false;
              if (e.target === e.currentTarget && !downInside) setIsCreateClassModalOpen(false);
            }}
          >
            <div
              className="card ctk-glass-card"
              style={{
                maxWidth: '480px',
                width: '100%',
                padding: '28px',
                borderRadius: 'var(--radius-glass-lg, 24px)',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '18px' }}>
                <h3 style={{ fontSize: '18px', fontWeight: 700, margin: 0, color: 'var(--color-brand-charcoal)' }}>
                  建立新教學班級
                </h3>
                <button
                  type="button"
                  onClick={() => setIsCreateClassModalOpen(false)}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}
                  aria-label="關閉建立班級視窗"
                >
                  <X size={18} />
                </button>
              </div>

              {createClassError && (
                <div style={{ backgroundColor: '#FEF2F2', border: '1px solid #FCA5A5', color: '#991B1B', padding: '10px 14px', borderRadius: '4px', fontSize: '12px', marginBottom: '16px' }}>
                  {createClassError}
                </div>
              )}

              <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', marginBottom: '20px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: '6px' }}>
                    班級名稱 <span style={{ color: '#DC2626' }}>*</span>
                  </label>
                  <input
                    type="text"
                    value={createClassName}
                    onChange={(e) => setCreateClassName(e.target.value)}
                    placeholder="例如：高一資訊科技甲班、114秋季輔導班"
                    style={{ width: '100%', padding: '10px 12px', fontSize: '13px', borderRadius: '4px', border: '1px solid var(--border-default)' }}
                    autoFocus
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: '6px' }}>
                    輔導檢定科目
                  </label>
                  <select
                    value={createClassCertId}
                    onChange={(e) => setCreateClassCertId(e.target.value)}
                    style={{ width: '100%', padding: '10px 12px', fontSize: '13px', borderRadius: '4px', border: '1px solid var(--border-default)' }}
                  >
                    <option value="GENERAL">通用題庫分類（可自訂科目與教材）</option>
                    <option value="software-design-c" disabled>11900 軟體設計丙級技術士（尚未匯入題庫）</option>
                  </select>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: '6px' }}>
                    班級說明（選填）
                  </label>
                  <textarea
                    value={createClassDesc}
                    onChange={(e) => setCreateClassDesc(e.target.value)}
                    placeholder="例如：第一梯次檢定專用輔導班，每週四實習課..."
                    rows={3}
                    style={{ width: '100%', padding: '10px 12px', fontSize: '13px', borderRadius: '4px', border: '1px solid var(--border-default)' }}
                  />
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => setIsCreateClassModalOpen(false)}
                  disabled={creatingClass}
                >
                  取消
                </button>
                <button
                  type="button"
                  data-testid="create-classroom-confirm-btn"
                  className="ctk-btn-rotate-border"
                  onClick={handleCreateClassroom}
                  disabled={creatingClass}
                >
                  {creatingClass ? '建立中...' : '確認建立班級'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Edit Classroom Modal */}
        {editingClassModalOpen && currentClass && (
          <div
            style={{
              position: 'fixed',
              inset: 0,
              backgroundColor: 'rgba(15, 23, 42, 0.48)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              zIndex: 1000,
              padding: '16px',
            }}
            onMouseDown={(e) => {
              (e.currentTarget as any).__downInside = e.target !== e.currentTarget;
            }}
            onClick={(e) => {
              const downInside = Boolean((e.currentTarget as any).__downInside);
              (e.currentTarget as any).__downInside = false;
              if (e.target === e.currentTarget && !downInside) setEditingClassModalOpen(false);
            }}
          >
            <div className="card ctk-glass-card" style={{ maxWidth: '460px', width: '100%', padding: '26px' }}>
              <h3 style={{ margin: '0 0 14px 0', fontSize: '18px', fontWeight: 700 }}>編輯教學班級設定</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginBottom: '18px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '12.5px', fontWeight: 700, marginBottom: '4px' }}>班級名稱</label>
                  <input className="input" style={{ minHeight: '42px' }} value={editClassName} onChange={(e) => setEditClassName(e.target.value)} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '12.5px', fontWeight: 700, marginBottom: '4px' }}>班級說明</label>
                  <textarea className="input" rows={3} value={editClassDesc} onChange={(e) => setEditClassDesc(e.target.value)} />
                </div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                <button type="button" className="btn btn-outline btn-sm" onClick={() => setEditingClassModalOpen(false)}>取消</button>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  disabled={updatingClass || !editClassName.trim()}
                  onClick={async () => {
                    setUpdatingClass(true);
                    const r = await classroomApi.updateClassroom(currentClass.id, {
                      name: editClassName.trim(),
                      description: editClassDesc.trim() || null,
                    });
                    setUpdatingClass(false);
                    if (r.success && r.data?.classroom) {
                      setClassrooms((prev) => prev.map((c) => (c.id === currentClass.id ? r.data!.classroom : c)));
                      setEditingClassModalOpen(false);
                      showToast({ type: 'success', title: '班級資料已更新', message: r.data.classroom.name });
                    } else {
                      showToast({ type: 'error', title: '更新失敗', message: r.error?.message || '請稍後再試', persistent: true });
                    }
                  }}
                >
                  {updatingClass ? '儲存中...' : '儲存修改'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Modal: Confirm Remove Student */}
        {removeTargetMember && (
          <div
            style={{
              position: 'fixed',
              inset: 0,
              backgroundColor: 'rgba(0, 0, 0, 0.5)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              zIndex: 1000,
              padding: '16px',
            }}
            onClick={() => setRemoveTargetMember(null)}
          >
            <div
              className="card ctk-glass-card"
              style={{
                maxWidth: '420px',
                width: '100%',
                padding: '24px',
                borderRadius: 'var(--radius-glass-lg, 24px)',
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', color: '#DC2626', marginBottom: '14px' }}>
                <AlertCircle size={22} />
                <h3 style={{ fontSize: '16px', fontWeight: 700, margin: 0 }}>
                  確認將學員移出班級？
                </h3>
              </div>

              <p style={{ fontSize: '13px', color: 'var(--text-secondary)', lineHeight: 1.6, marginBottom: '20px' }}>
                確定要將學員 <strong>【{removeTargetMember.displayName}】</strong>（{removeTargetMember.email}）自目前班級中移除嗎？此操作將解除該學生與此教學班級之綁定。
              </p>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => setRemoveTargetMember(null)}
                  disabled={removingMember}
                >
                  取消
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={handleRemoveMember}
                  disabled={removingMember}
                  style={{ backgroundColor: '#DC2626', borderColor: '#DC2626' }}
                >
                  {removingMember ? '處理中...' : '確認移出'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Modal: Student Classroom Progress (INT-004) */}
        {studentProgressModalOpen && (
          <div
            style={{
              position: 'fixed',
              inset: 0,
              backgroundColor: 'rgba(0, 0, 0, 0.5)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              zIndex: 1000,
              padding: '16px',
            }}
            onClick={() => setStudentProgressModalOpen(false)}
          >
            <div
              className="card ctk-glass-card"
              style={{
                maxWidth: '620px',
                width: '100%',
                maxHeight: '85vh',
                overflowY: 'auto',
                padding: '28px',
                borderRadius: 'var(--radius-glass-lg, 24px)',
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', borderBottom: '1px solid var(--border-subtle)', paddingBottom: '12px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <Award size={22} color="var(--color-brand-deep-slate)" />
                  <h3 style={{ fontSize: '18px', fontWeight: 700, margin: 0 }}>
                    學員個人學習歷程報告
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setStudentProgressModalOpen(false)}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}
                  aria-label="關閉視窗"
                >
                  <X size={20} />
                </button>
              </div>

              {loadingStudentProgress ? (
                <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text-muted)' }}>
                  <RefreshCw size={24} className="animate-spin" style={{ margin: '0 auto 12px' }} />
                  <div>正在自 PostgreSQL 17 安全檢索學員學習數據...</div>
                </div>
              ) : studentProgressError ? (
                <div style={{ padding: '16px', backgroundColor: '#FEF2F2', color: '#991B1B', borderRadius: '6px', fontSize: '13px' }}>
                  {studentProgressError}
                </div>
              ) : selectedStudentProgress ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                  {/* Basic Info */}
                  <div style={{ backgroundColor: 'var(--surface-sunken)', padding: '14px 16px', borderRadius: '6px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                    <div>
                      <div style={{ fontSize: '16px', fontWeight: 700, color: 'var(--color-brand-charcoal)' }}>
                        {selectedStudentProgress.student.displayName}
                      </div>
                      <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                        {selectedStudentProgress.student.email}
                      </div>
                    </div>
                    <div style={{ textAlign: 'right', fontSize: '12px', color: 'var(--text-muted)' }}>
                      <div>座號：{selectedStudentProgress.student.seatNumber || '未設定'}</div>
                      <div>加入日期：{new Date(selectedStudentProgress.student.joinedAt).toLocaleDateString('zh-TW')}</div>
                    </div>
                  </div>

                  {/* Mock Exam Stats */}
                  <div>
                    <h4 style={{ fontSize: '14px', fontWeight: 700, marginBottom: '8px', color: 'var(--color-brand-deep-slate)' }}>
                      全真 80 題模擬考數據
                    </h4>
                    {selectedStudentProgress.exams.totalTaken === 0 ? (
                      <div style={{ fontSize: '13px', color: 'var(--text-muted)', backgroundColor: 'var(--surface-sunken)', padding: '12px', borderRadius: '4px' }}>
                        該學員尚未完成任何全真模擬測驗。
                      </div>
                    ) : (
                      <div className="ctk-grid-3-responsive" style={{ gap: '10px' }}>
                        <div style={{ backgroundColor: 'var(--surface-sunken)', padding: '10px', borderRadius: '4px', textAlign: 'center' }}>
                          <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>測驗次數</div>
                          <div style={{ fontSize: '16px', fontWeight: 700 }}>{selectedStudentProgress.exams.totalTaken} 次</div>
                        </div>
                        <div style={{ backgroundColor: 'var(--surface-sunken)', padding: '10px', borderRadius: '4px', textAlign: 'center' }}>
                          <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>最近測驗得分</div>
                          <div style={{ fontSize: '16px', fontWeight: 700, color: ((selectedStudentProgress.exams.history[0]?.score ?? 0) >= 60) ? '#15803D' : '#D97706' }}>
                            {selectedStudentProgress.exams.history[0]?.score ?? 0} 分
                          </div>
                        </div>
                        <div style={{ backgroundColor: 'var(--surface-sunken)', padding: '10px', borderRadius: '4px', textAlign: 'center' }}>
                          <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>及格次數</div>
                          <div style={{ fontSize: '16px', fontWeight: 700, color: '#15803D' }}>
                            {selectedStudentProgress.exams.history.filter((e) => e.isPassed).length} 次
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Wrong Questions Stats */}
                  <div>
                    <h4 style={{ fontSize: '14px', fontWeight: 700, marginBottom: '8px', color: 'var(--color-brand-deep-slate)' }}>
                      錯題本掌握度
                    </h4>
                    <div className="ctk-grid-3-responsive" style={{ gap: '10px' }}>
                      <div style={{ backgroundColor: 'var(--surface-sunken)', padding: '10px', borderRadius: '4px', textAlign: 'center' }}>
                        <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>累計收錄錯題</div>
                        <div style={{ fontSize: '15px', fontWeight: 700 }}>{selectedStudentProgress.wrongQuestions.total} 題</div>
                      </div>
                      <div style={{ backgroundColor: 'var(--surface-sunken)', padding: '10px', borderRadius: '4px', textAlign: 'center' }}>
                        <div style={{ fontSize: '11px', color: '#DC2626' }}>待攻克弱點</div>
                        <div style={{ fontSize: '15px', fontWeight: 700, color: '#DC2626' }}>{selectedStudentProgress.wrongQuestions.unresolved} 題</div>
                      </div>
                      <div style={{ backgroundColor: 'var(--surface-sunken)', padding: '10px', borderRadius: '4px', textAlign: 'center' }}>
                        <div style={{ fontSize: '11px', color: '#15803D' }}>已完全掌握</div>
                        <div style={{ fontSize: '15px', fontWeight: 700, color: '#15803D' }}>
                          {Math.max(0, selectedStudentProgress.wrongQuestions.total - selectedStudentProgress.wrongQuestions.unresolved)} 題
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Practical Tasks Progress */}
                  <div>
                    <h4 style={{ fontSize: '14px', fontWeight: 700, marginBottom: '8px', color: 'var(--color-brand-deep-slate)' }}>
                      五大官方術科題組實作狀況
                    </h4>
                    {selectedStudentProgress.practicals.length === 0 ? (
                      <div style={{ fontSize: '13px', color: 'var(--text-muted)', backgroundColor: 'var(--surface-sunken)', padding: '12px', borderRadius: '4px' }}>
                        該學員尚未開始術科題組練習。
                      </div>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                        {selectedStudentProgress.practicals.map((p) => (
                          <div
                            key={`${p.taskId}-${p.version}`}
                            style={{
                              padding: '10px 14px',
                              backgroundColor: 'var(--surface-sunken)',
                              borderRadius: '4px',
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              fontSize: '13px',
                            }}
                          >
                            <div>
                              <span style={{ fontWeight: 600, color: 'var(--color-brand-charcoal)' }}>
                                {p.taskTitle.startsWith('題組')
                                  ? p.taskTitle
                                  : `${formatPracticalTaskGroupLabel(p.taskNumber)}：${p.taskTitle}`}{' '}
                                ({p.version === 'VERSION_A' || p.version === 'A' ? '官方版本 A' : '影音教學版本 B'})
                              </span>
                            </div>
                            <div style={{ display: 'flex', gap: '12px', fontSize: '12px' }}>
                              <span>完成步驟：{p.completedStepsCount} 步</span>
                              <span>代碼儲存：{p.hasSavedCode ? '✓ 有' : '無'}</span>
                              <span style={{ color: 'var(--text-muted)' }}>
                                {p.lastPracticedAt ? new Date(p.lastPracticedAt).toLocaleDateString('zh-TW') : '-'}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ) : null}

              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '20px' }}>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => setStudentProgressModalOpen(false)}
                >
                  關閉
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Modal: Assignment Submissions & Grade Roster (Task 2) */}
        {submissionsModalOpen && selectedAssignmentForSubmissions && (
          <div
            style={{
              position: 'fixed',
              inset: 0,
              backgroundColor: 'rgba(0, 0, 0, 0.5)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              zIndex: 1000,
              padding: '16px',
            }}
            onClick={() => setSubmissionsModalOpen(false)}
          >
            <div
              className="card"
              style={{
                maxWidth: '680px',
                width: '100%',
                maxHeight: '85vh',
                overflowY: 'auto',
                padding: '28px',
                backgroundColor: 'var(--surface-base)',
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '16px' }}>
                <div>
                  <span className="badge badge-slate" style={{ fontSize: '11px', marginBottom: '6px' }}>
                    作業繳交與成績覆核名冊
                  </span>
                  <h3 style={{ fontSize: '18px', fontWeight: 700, margin: '4px 0 2px 0' }}>
                    {selectedAssignmentForSubmissions.title}
                  </h3>
                  <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                    類型：{selectedAssignmentForSubmissions.type === 'MOCK_EXAM' ? '學科模擬考' : '術科實作題組'} ｜ 及格門檻：{selectedAssignmentForSubmissions.passingScore} 分
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSubmissionsModalOpen(false)}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}
                  aria-label="關閉視窗"
                >
                  <X size={20} />
                </button>
              </div>

              {loadingSubmissions ? (
                <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text-muted)' }}>
                  <RefreshCw size={24} className="animate-spin" style={{ margin: '0 auto 12px' }} />
                  <div>正在載入班級學員繳交數據...</div>
                </div>
              ) : submissionsError ? (
                <div style={{ padding: '16px', backgroundColor: '#FEF2F2', border: '1px solid #FCA5A5', color: '#991B1B', borderRadius: '6px' }}>
                  {submissionsError}
                </div>
              ) : assignmentSubmissions.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '36px 16px', backgroundColor: 'var(--surface-sunken)', borderRadius: '6px' }}>
                  <Users size={32} color="var(--text-muted)" style={{ margin: '0 auto 8px', opacity: 0.6 }} />
                  <div style={{ fontSize: '14px', fontWeight: 700 }}>該班級目前無在班學員</div>
                  <p style={{ fontSize: '12px', color: 'var(--text-muted)', margin: '4px 0 0 0' }}>
                    請先提供班級加入代碼讓學員加入班級。
                  </p>
                </div>
              ) : (
                <div className="ctk-teacher-table-wrap">
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', minWidth: '520px' }}>
                    <thead>
                      <tr style={{ borderBottom: '1px solid var(--border-default)', textAlign: 'left', color: 'var(--text-muted)' }}>
                        <th style={{ padding: '10px 8px' }}>學員姓名 / 帳號</th>
                        <th style={{ padding: '10px 8px' }}>繳交狀態</th>
                        <th style={{ padding: '10px 8px' }}>測驗成績</th>
                        <th style={{ padding: '10px 8px' }}>及格判定</th>
                        <th style={{ padding: '10px 8px' }}>繳交日期</th>
                      </tr>
                    </thead>
                    <tbody>
                      {assignmentSubmissions.map((sub) => {
                        return (
                          <tr key={sub.student.id} style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                            <td style={{ padding: '12px 8px' }}>
                              <div style={{ fontWeight: 600, color: 'var(--color-brand-charcoal)' }}>
                                {sub.student.displayName}
                              </div>
                              <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                                {sub.student.email}
                              </div>
                            </td>
                            <td style={{ padding: '12px 8px' }}>
                              <span
                                className="badge"
                                style={{
                                  fontSize: '11px',
                                  backgroundColor: sub.isCompleted ? '#F0FDF4' : '#F3F4F6',
                                  color: sub.isCompleted ? '#166534' : '#4B5563',
                                  border: `1px solid ${sub.isCompleted ? '#BBF7D0' : '#E5E7EB'}`,
                                }}
                              >
                                {sub.isCompleted ? '✓ 已繳交' : '待完成'}
                              </span>
                            </td>
                            <td style={{ padding: '12px 8px', fontWeight: 700 }}>
                              {sub.isCompleted ? `${sub.score ?? 0} 分` : '-'}
                            </td>
                            <td style={{ padding: '12px 8px' }}>
                              {sub.isCompleted ? (
                                <span style={{ color: sub.isPassed ? '#15803D' : '#DC2626', fontWeight: 600 }}>
                                  {sub.isPassed ? '及格' : '未達標準'}
                                </span>
                              ) : (
                                <span style={{ color: 'var(--text-muted)' }}>-</span>
                              )}
                            </td>
                            <td style={{ padding: '12px 8px', fontSize: '12px', color: 'var(--text-muted)' }}>
                              {sub.submittedAt ? new Date(sub.submittedAt).toLocaleDateString('zh-TW') : '-'}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '20px' }}>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => setSubmissionsModalOpen(false)}
                >
                  關閉
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Modal: Feature Notice removed; 匯出成績報表 now uses classroomApi.downloadAnalyticsExport */}
      </main>

      <Footer />
    </div>
  );
};
