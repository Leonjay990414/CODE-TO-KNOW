import { Request, Response, NextFunction } from 'express';
import { adminService } from './admin.service.js';
import { adminGovernanceService } from './admin-governance.service.js';
import { adminExtendedService } from './admin-extended.service.js';
import { teacherService } from '../teachers/teacher.service.js';
import { questionExplanationService } from '../questions/explanation.service.js';
import { env } from '../../config/env.js';
import { classifySupabaseStorageKey } from '../../utils/supabase-storage-auth.js';

function parseValidatedPositiveInt(raw: unknown, fallback: number): number {
  if (typeof raw === 'number' && Number.isInteger(raw) && raw >= 1) {
    return raw;
  }
  if (typeof raw === 'string' && /^\d+$/.test(raw)) {
    const parsed = parseInt(raw, 10);
    if (parsed >= 1) {
      return parsed;
    }
  }
  return fallback;
}

function resolveAdminActorRole(roles?: string[]): 'ADMIN' | 'PLATFORM_ADMIN' {
  return roles?.includes('PLATFORM_ADMIN') ? 'PLATFORM_ADMIN' : 'ADMIN';
}

export class AdminController {
  async listTeacherApplications(req: Request, res: Response, next: NextFunction) {
    try {
      const status = req.query.status as
        | 'PENDING'
        | 'NEEDS_REVISION'
        | 'RESUBMITTED'
        | 'APPROVED'
        | 'REJECTED'
        | undefined;
      const search = typeof req.query.search === 'string' ? req.query.search : undefined;
      const page = parseValidatedPositiveInt(req.query.page, 1);
      const limit = parseValidatedPositiveInt(req.query.limit, 20);

      const result = await adminService.listTeacherApplications(status, page, limit, search);

      return res.status(200).json({
        success: true,
        data: result,
      });
    } catch (error) {
      return next(error);
    }
  }

  async getTeacherApplicationDetail(req: Request, res: Response, next: NextFunction) {
    try {
      const application = await adminService.getTeacherApplicationDetail(req.params.id as string);

      return res.status(200).json({
        success: true,
        data: { application },
      });
    } catch (error) {
      return next(error);
    }
  }

  async approveTeacherApplication(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const updated = await adminService.approveTeacherApplication(
        id,
        req.user!.id,
        req.body,
        req.ip,
        req.headers['user-agent'],
        resolveAdminActorRole(req.user?.roles)
      );

      return res.status(200).json({
        success: true,
        data: {
          application: updated,
          message: '教師身分審核已核准，該使用者已獲得 TEACHER 權限',
        },
      });
    } catch (error) {
      return next(error);
    }
  }

  async requestTeacherApplicationRevision(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const updated = await adminService.requestTeacherApplicationRevision(
        id,
        req.user!.id,
        req.body,
        req.ip,
        req.headers['user-agent'],
        resolveAdminActorRole(req.user?.roles)
      );

      return res.status(200).json({
        success: true,
        data: {
          application: updated,
          message: '已通知申請人補件，狀態更新為 NEEDS_REVISION',
        },
      });
    } catch (error) {
      return next(error);
    }
  }

  async rejectTeacherApplication(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const updated = await adminService.rejectTeacherApplication(
        id,
        req.user!.id,
        req.body,
        req.ip,
        req.headers['user-agent'],
        resolveAdminActorRole(req.user?.roles)
      );

      return res.status(200).json({
        success: true,
        data: {
          application: updated,
          message: '教師身分審核已退回',
        },
      });
    } catch (error) {
      return next(error);
    }
  }

  async getTeacherDocumentViewUrl(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await teacherService.getDocumentViewUrl(
        { id: req.user!.id, roles: req.user!.roles },
        req.params.id as string,
        req.params.docId as string,
        req.ip,
        req.headers['user-agent']
      );

      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      res.setHeader('Pragma', 'no-cache');

      return res.status(200).json({
        success: true,
        data: result,
      });
    } catch (error) {
      return next(error);
    }
  }

  async purgeExpiredTeacherDocuments(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await adminService.purgeExpiredTeacherDocuments(
        req.user!.id,
        req.ip,
        req.headers['user-agent'],
        resolveAdminActorRole(req.user?.roles)
      );

      return res.status(200).json({
        success: true,
        data: result,
        message: `已完成結案過期證明文件清理（共清理 ${result.purgedCount} 份）`,
      });
    } catch (error) {
      return next(error);
    }
  }

  async listAuditLogs(req: Request, res: Response, next: NextFunction) {
    try {
      const page = parseValidatedPositiveInt(req.query.page, 1);
      const limit = parseValidatedPositiveInt(req.query.limit, 50);
      const hasFilters = Boolean(req.query.action || req.query.search || req.query.from || req.query.to);

      const result = hasFilters
        ? await adminGovernanceService.listFilteredAuditLogs({
            action: typeof req.query.action === 'string' ? req.query.action : undefined,
            search: typeof req.query.search === 'string' ? req.query.search : undefined,
            from: typeof req.query.from === 'string' ? req.query.from : undefined,
            to: typeof req.query.to === 'string' ? req.query.to : undefined,
            page,
            limit,
          })
        : await adminService.listAuditLogs(page, limit);

      return res.status(200).json({
        success: true,
        data: result,
      });
    } catch (error) {
      return next(error);
    }
  }

  async getPlatformOverview(req: Request, res: Response, next: NextFunction) {
    try {
      const overview = await adminService.getPlatformOverview();
      return res.status(200).json({
        success: true,
        data: overview,
      });
    } catch (error) {
      return next(error);
    }
  }

  async listUsers(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await adminService.listUsers(req.query as any);
      return res.status(200).json({
        success: true,
        data: result,
      });
    } catch (error) {
      return next(error);
    }
  }

  async updateUserStatus(req: Request, res: Response, next: NextFunction) {
    try {
      const targetUserId = req.params.id as string;
      const updated = await adminService.updateUserStatus(
        req.user!.id,
        targetUserId,
        req.body,
        req.ip,
        req.headers['user-agent'] as string | undefined,
        resolveAdminActorRole(req.user?.roles)
      );

      return res.status(200).json({
        success: true,
        data: updated,
        message: '使用者帳號狀態已更新',
      });
    } catch (error) {
      return next(error);
    }
  }

  async updateUserRole(req: Request, res: Response, next: NextFunction) {
    try {
      const targetUserId = req.params.id as string;
      const updated = await adminService.updateUserRole(
        req.user!.id,
        targetUserId,
        req.body,
        req.ip,
        req.headers['user-agent'] as string | undefined,
        resolveAdminActorRole(req.user?.roles)
      );

      return res.status(200).json({
        success: true,
        data: updated,
        message: '使用者角色權限已更新',
      });
    } catch (error) {
      return next(error);
    }
  }

  async listQuestions(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await adminService.listQuestions(req.query as any);
      return res.status(200).json({
        success: true,
        data: result,
      });
    } catch (error) {
      return next(error);
    }
  }

  async createQuestion(req: Request, res: Response, next: NextFunction) {
    try {
      const question = await adminService.createQuestion(
        req.user!.id,
        req.body,
        req.ip,
        req.headers['user-agent'] as string | undefined
      );
      return res.status(201).json({
        success: true,
        data: { question },
        message: '題目已成功新增至題庫並留存稽核日誌',
      });
    } catch (error) {
      return next(error);
    }
  }

  async updateQuestion(req: Request, res: Response, next: NextFunction) {
    try {
      const question = await adminService.updateQuestion(
        req.user!.id,
        req.params.id as string,
        req.body,
        req.ip,
        req.headers['user-agent'] as string | undefined,
        resolveAdminActorRole(req.user?.roles)
      );
      return res.status(200).json({
        success: true,
        data: { question },
        message: '題目內容已更新並留存稽核日誌',
      });
    } catch (error) {
      return next(error);
    }
  }

  async archiveQuestion(req: Request, res: Response, next: NextFunction) {
    try {
      const question = await adminService.archiveQuestion(
        req.user!.id,
        req.params.id as string,
        req.ip,
        req.headers['user-agent'] as string | undefined
      );
      return res.status(200).json({
        success: true,
        data: { question },
        message: '題目已下架封存（保留歷史作答關聯）',
      });
    } catch (error) {
      return next(error);
    }
  }

  async listPracticals(_req: Request, res: Response, next: NextFunction) {
    try {
      const result = await adminService.listPracticals();
      return res.status(200).json({
        success: true,
        data: result,
      });
    } catch (error) {
      return next(error);
    }
  }

  async updatePracticalTask(req: Request, res: Response, next: NextFunction) {
    try {
      const task = await adminService.updatePracticalTask(
        req.user!.id,
        req.params.id as string,
        req.body,
        req.ip,
        req.headers['user-agent'] as string | undefined
      );
      return res.status(200).json({
        success: true,
        data: { task },
        message: '術科題組設定已更新並寫入稽核日誌',
      });
    } catch (error) {
      return next(error);
    }
  }

  async updatePracticalStep(req: Request, res: Response, next: NextFunction) {
    try {
      const step = await adminService.updatePracticalStep(
        req.user!.id,
        req.params.stepId as string,
        req.body,
        req.ip,
        req.headers['user-agent'] as string | undefined
      );
      return res.status(200).json({
        success: true,
        data: { step },
        message: '術科操作步驟已更新並寫入稽核日誌',
      });
    } catch (error) {
      return next(error);
    }
  }

  // CTK-ADMIN-01 Governance, Monitoring, Analytics & Security Controllers
  async getDashboardMetrics(req: Request, res: Response, next: NextFunction) {
    try {
      const rangeDays = (Number(req.query.range) === 30 ? 30 : 7) as 7 | 30;
      const data = await adminGovernanceService.getDashboardMetrics(rangeDays);
      return res.status(200).json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  async getUserDetail(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await adminGovernanceService.getUserDetail(req.params.id as string);
      return res.status(200).json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  async getUserLegalIdentity(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await adminGovernanceService.getUserLegalIdentity(
        req.user!.id,
        req.params.id as string,
        req.ip,
        req.headers['user-agent']
      );
      return res.status(200).json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  async listStudents(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await adminGovernanceService.listStudents({
        search: typeof req.query.search === 'string' ? req.query.search : undefined,
        page: parseValidatedPositiveInt(req.query.page, 1),
        limit: parseValidatedPositiveInt(req.query.limit, 20),
      });
      return res.status(200).json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  async listClassrooms(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await adminGovernanceService.listClassrooms({
        search: typeof req.query.search === 'string' ? req.query.search : undefined,
        status: typeof req.query.status === 'string' ? req.query.status : undefined,
        page: parseValidatedPositiveInt(req.query.page, 1),
        limit: parseValidatedPositiveInt(req.query.limit, 20),
      });
      return res.status(200).json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  async getClassroomDetail(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await adminGovernanceService.getClassroomDetail(req.params.id as string);
      return res.status(200).json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  async getLearningAnalytics(_req: Request, res: Response, next: NextFunction) {
    try {
      const data = await adminGovernanceService.getLearningAnalytics();
      return res.status(200).json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  async getAiServiceGovernance(_req: Request, res: Response, next: NextFunction) {
    try {
      const data = await adminGovernanceService.getAiServiceGovernance();
      return res.status(200).json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  async updateAiConfig(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await adminGovernanceService.updateAiConfig(
        req.user!.id,
        req.user!.roles,
        req.body,
        req
      );
      return res.status(200).json({
        success: true,
        data,
        message: 'AI 服務治理設定已更新並寫入稽核日誌',
      });
    } catch (error) {
      return next(error);
    }
  }

  async getSystemHealth(_req: Request, res: Response, next: NextFunction) {
    try {
      const data = await adminGovernanceService.getSystemHealthAndTelemetry();
      return res.status(200).json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  /**
   * Non-secret cloud service diagnostics for Admin dashboard (no tokens, keys, URLs with credentials, or PII).
   */
  async getCloudStatus(_req: Request, res: Response, next: NextFunction) {
    try {
      const storageUrlConfigured = Boolean(env.SUPABASE_STORAGE_URL?.trim());
      const serviceKeyConfigured = Boolean(env.SUPABASE_STORAGE_SERVICE_KEY?.trim());
      const keyKind = serviceKeyConfigured
        ? classifySupabaseStorageKey(env.SUPABASE_STORAGE_SERVICE_KEY || '')
        : 'none';
      const hasAuthorizationJwt = Boolean(env.SUPABASE_STORAGE_AUTHORIZATION_JWT?.trim());
      const commitSha = (process.env.RENDER_GIT_COMMIT || process.env.GIT_COMMIT_SHA || '').slice(0, 7) || null;

      return res.status(200).json({
        success: true,
        data: {
          commit: commitSha,
          nodeEnv: env.NODE_ENV,
          timestamp: new Date().toISOString(),
          supabaseStorage: {
            urlConfigured: storageUrlConfigured,
            bucket: env.LEARNING_RESOURCES_BUCKET,
            serviceKeyConfigured,
            serviceKeyKind: keyKind,
            authorizationJwtConfigured: hasAuthorizationJwt,
            localFallbackEnabled: env.RESOURCE_LOCAL_FALLBACK,
          },
          gcs: {
            backupEnabled: env.GCS_BACKUP_ENABLED,
            readFallbackEnabled: env.GCS_READ_FALLBACK_ENABLED,
            projectIdConfigured: Boolean(env.GCS_PROJECT_ID?.trim()),
            bucketConfigured: Boolean(env.GCS_BUCKET?.trim()),
          },
          googleOAuth: {
            configured: Boolean(env.GOOGLE_CLIENT_ID?.trim() && env.GOOGLE_CLIENT_SECRET?.trim()),
          },
          email: {
            provider: env.EMAIL_PROVIDER,
            gasEnvironment: env.GAS_ENVIRONMENT || null,
            gasWebhookConfigured: Boolean(env.GAS_WEBHOOK_URL?.trim()),
            gmailOAuthConfigured: Boolean(
              env.GMAIL_OAUTH_CLIENT_ID?.trim() &&
              env.GMAIL_OAUTH_CLIENT_SECRET?.trim() &&
              env.GMAIL_OAUTH_REFRESH_TOKEN?.trim()
            ),
            testAllowlistConfigured: Boolean(env.EMAIL_TEST_RECIPIENT_ALLOWLIST?.trim()),
          },
        },
      });
    } catch (error) {
      return next(error);
    }
  }

  async listSystemAlerts(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await adminGovernanceService.listSystemAlerts({
        status: typeof req.query.status === 'string' ? req.query.status : undefined,
        category: typeof req.query.category === 'string' ? req.query.category : undefined,
        page: parseValidatedPositiveInt(req.query.page, 1),
        limit: parseValidatedPositiveInt(req.query.limit, 20),
      });
      return res.status(200).json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  async updateSystemAlertStatus(req: Request, res: Response, next: NextFunction) {
    try {
      const { status, resolutionNote } = req.body as {
        status: 'OPEN' | 'ACKNOWLEDGED' | 'RESOLVED';
        resolutionNote?: string;
      };
      const alert = await adminGovernanceService.updateSystemAlertStatus(
        req.params.id as string,
        req.user!.id,
        status,
        resolutionNote,
        req
      );
      return res.status(200).json({ success: true, data: { alert } });
    } catch (error) {
      return next(error);
    }
  }

  async listSecurityEvents(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await adminGovernanceService.listSecurityEvents({
        eventType: typeof req.query.eventType === 'string' ? req.query.eventType : undefined,
        severity: typeof req.query.severity === 'string' ? req.query.severity : undefined,
        search: typeof req.query.search === 'string' ? req.query.search : undefined,
        from: typeof req.query.from === 'string' ? req.query.from : undefined,
        to: typeof req.query.to === 'string' ? req.query.to : undefined,
        page: parseValidatedPositiveInt(req.query.page, 1),
        limit: parseValidatedPositiveInt(req.query.limit, 25),
      });
      return res.status(200).json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  async listRolesMatrix(_req: Request, res: Response, next: NextFunction) {
    try {
      const data = await adminGovernanceService.listRolesMatrix();
      return res.status(200).json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  async getSystemSettings(_req: Request, res: Response, next: NextFunction) {
    try {
      const data = await adminGovernanceService.getSystemSettings();
      return res.status(200).json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  async updateSystemSetting(req: Request, res: Response, next: NextFunction) {
    try {
      const setting = await adminGovernanceService.updateSystemSetting(
        req.user!.id,
        req.user!.roles,
        req.params.key as string,
        req.body.valueJson,
        req.body.description,
        req
      );
      return res.status(200).json({ success: true, data: { setting } });
    } catch (error) {
      return next(error);
    }
  }

  async listQuestionExplanations(req: Request, res: Response, next: NextFunction) {
    try {
      const q = req.query as unknown as {
        status: 'ALL' | 'VERIFIED' | 'NEEDS_REVIEW' | 'DRAFT';
        section: 'ALL' | '01' | '02' | '03' | '04';
        search?: string;
        page: number;
        limit: number;
      };
      const data = await questionExplanationService.listAdminExplanations(q);
      return res.status(200).json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  async updateQuestionExplanation(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await questionExplanationService.updateAdminExplanation(
        req.user!.id,
        req.params.questionKey,
        req.body,
        req.ip,
        req.get('user-agent')
      );
      return res.status(200).json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  async regenerateQuestionExplanationDraft(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await questionExplanationService.regenerateAdminDraft(
        req.user!.id,
        req.params.questionKey,
        req.ip,
        req.get('user-agent')
      );
      return res.status(200).json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  // ---------------------------------------------------------------------------
  // CTK-ADMIN-CORE-01 Extended Endpoints
  // ---------------------------------------------------------------------------
  async getStudentLearningDetail(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await adminExtendedService.getStudentLearningDetail(
        req.params.id,
        req.user!.id,
        req.ip,
        req.get('user-agent')
      );
      return res.status(200).json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  async listTeachers(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await adminExtendedService.listTeachers(
        typeof req.query.search === 'string' ? req.query.search : undefined
      );
      return res.status(200).json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  async updateTeacherProfile(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await adminExtendedService.updateTeacherProfile(
        req.params.id,
        req.user!.id,
        req.body,
        req.ip,
        req.get('user-agent')
      );
      return res.status(200).json({ success: true, data, message: '教師檔案資料已更新' });
    } catch (error) {
      return next(error);
    }
  }

  async createAdminClassroom(req: Request, res: Response, next: NextFunction) {
    try {
      const classroom = await adminExtendedService.createAdminClassroom(
        req.user!.id,
        req.body,
        req.ip,
        req.get('user-agent')
      );
      return res.status(201).json({ success: true, data: { classroom }, message: '班級已建立' });
    } catch (error) {
      return next(error);
    }
  }

  async updateAdminClassroom(req: Request, res: Response, next: NextFunction) {
    try {
      const classroom = await adminExtendedService.updateAdminClassroom(
        req.params.id,
        req.user!.id,
        req.body,
        req.ip,
        req.get('user-agent')
      );
      return res.status(200).json({ success: true, data: { classroom }, message: '班級資料已更新' });
    } catch (error) {
      return next(error);
    }
  }

  async addClassroomMember(req: Request, res: Response, next: NextFunction) {
    try {
      const member = await adminExtendedService.addClassroomMember(
        req.params.id,
        req.user!.id,
        req.body,
        req.ip,
        req.get('user-agent')
      );
      return res.status(201).json({ success: true, data: { member }, message: '學生已加入班級' });
    } catch (error) {
      return next(error);
    }
  }

  async removeClassroomMember(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await adminExtendedService.removeClassroomMember(
        req.params.id,
        req.params.studentId,
        req.user!.id,
        req.ip,
        req.get('user-agent')
      );
      return res.status(200).json({ success: true, data, message: '已將學生移出班級' });
    } catch (error) {
      return next(error);
    }
  }

  async listClassroomAnnouncements(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await adminExtendedService.listClassroomAnnouncements(req.params.id);
      return res.status(200).json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  async createClassroomAnnouncement(req: Request, res: Response, next: NextFunction) {
    try {
      const announcement = await adminExtendedService.createClassroomAnnouncement(
        req.params.id,
        req.user!.id,
        req.body,
        req.ip,
        req.get('user-agent')
      );
      return res.status(201).json({ success: true, data: { announcement }, message: '班級公告已發布' });
    } catch (error) {
      return next(error);
    }
  }

  async createClassroomAssignment(req: Request, res: Response, next: NextFunction) {
    try {
      const assignment = await adminExtendedService.createClassroomAssignment(
        req.params.id,
        req.user!.id,
        req.body,
        req.ip,
        req.get('user-agent')
      );
      return res.status(201).json({ success: true, data: { assignment }, message: '班級作業已建立' });
    } catch (error) {
      return next(error);
    }
  }

  async deleteClassroomAssignment(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await adminExtendedService.deleteClassroomAssignment(
        req.params.id,
        req.params.assignmentId,
        req.user!.id,
        req.ip,
        req.get('user-agent')
      );
      return res.status(200).json({ success: true, data, message: '班級作業已移除' });
    } catch (error) {
      return next(error);
    }
  }

  async getQuestionRevisions(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await adminExtendedService.getQuestionRevisions(req.params.id);
      return res.status(200).json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  async importQuestionsBatch(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await adminExtendedService.importQuestionsBatch(
        req.user!.id,
        req.body.questions,
        req.ip,
        req.get('user-agent')
      );
      return res.status(201).json({
        success: true,
        data,
        message: `已成功匯入 ${data.importedCount} 道題目至題庫`,
      });
    } catch (error) {
      return next(error);
    }
  }

  async exportQuestions(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await adminExtendedService.exportQuestions(
        req.user!.id,
        {
          subjectCode: typeof req.query.subjectCode === 'string' ? req.query.subjectCode : undefined,
          status: typeof req.query.status === 'string' ? req.query.status : undefined,
        },
        req.ip,
        req.get('user-agent')
      );
      return res.status(200).json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  async listHtmlMaterials(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await adminExtendedService.listHtmlMaterials({
        status: typeof req.query.status === 'string' ? req.query.status : undefined,
        category: typeof req.query.category === 'string' ? req.query.category : undefined,
        search: typeof req.query.search === 'string' ? req.query.search : undefined,
      });
      return res.status(200).json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  async getHtmlMaterialDetail(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await adminExtendedService.getHtmlMaterialDetail(req.params.id);
      return res.status(200).json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  async createHtmlMaterial(req: Request, res: Response, next: NextFunction) {
    try {
      const material = await adminExtendedService.createHtmlMaterial(
        req.user!.id,
        req.body,
        req.ip,
        req.get('user-agent')
      );
      return res.status(201).json({ success: true, data: { material }, message: 'HTML 教材專案已建立' });
    } catch (error) {
      return next(error);
    }
  }

  async updateHtmlMaterial(req: Request, res: Response, next: NextFunction) {
    try {
      const material = await adminExtendedService.updateHtmlMaterial(
        req.params.id,
        req.user!.id,
        req.body,
        req.ip,
        req.get('user-agent')
      );
      return res.status(200).json({ success: true, data: { material }, message: 'HTML 教材專案已更新' });
    } catch (error) {
      return next(error);
    }
  }

  async deleteHtmlMaterial(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await adminExtendedService.deleteHtmlMaterial(
        req.params.id,
        req.user!.id,
        req.ip,
        req.get('user-agent')
      );
      return res.status(200).json({ success: true, data, message: 'HTML 教材專案已刪除' });
    } catch (error) {
      return next(error);
    }
  }

  async listGameConfigs(_req: Request, res: Response, next: NextFunction) {
    try {
      const data = await adminExtendedService.listGameConfigsWithStats();
      return res.status(200).json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  async updateGameConfig(req: Request, res: Response, next: NextFunction) {
    try {
      const config = await adminExtendedService.updateGameConfig(
        req.params.gameType,
        req.user!.id,
        req.body,
        req.ip,
        req.get('user-agent')
      );
      return res.status(200).json({ success: true, data: { config }, message: '遊戲參數已儲存至資料庫' });
    } catch (error) {
      return next(error);
    }
  }

  async resetAllGameConfigs(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await adminExtendedService.resetAllGameConfigs(
        req.user!.id,
        req.ip,
        req.get('user-agent')
      );
      return res.status(200).json({ success: true, data, message: '全部遊戲參數已重設為官方預設值' });
    } catch (error) {
      return next(error);
    }
  }

  async listBackupRecords(_req: Request, res: Response, next: NextFunction) {
    try {
      const data = await adminExtendedService.listBackupRecords();
      return res.status(200).json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  async createBackupRecord(req: Request, res: Response, next: NextFunction) {
    try {
      const record = await adminExtendedService.createBackupRecord(
        req.user!.id,
        req.body,
        req.ip,
        req.get('user-agent')
      );
      return res.status(201).json({ success: true, data: { record }, message: '資料庫快照校驗紀錄已建立' });
    } catch (error) {
      return next(error);
    }
  }

  async listDeploymentLogs(_req: Request, res: Response, next: NextFunction) {
    try {
      const data = await adminExtendedService.listDeploymentLogs();
      return res.status(200).json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  async createDeploymentLog(req: Request, res: Response, next: NextFunction) {
    try {
      const log = await adminExtendedService.createDeploymentLog(
        req.user!.id,
        req.body,
        req.ip,
        req.get('user-agent')
      );
      return res.status(201).json({ success: true, data: { log }, message: '部署紀錄已登記' });
    } catch (error) {
      return next(error);
    }
  }
}

export const adminController = new AdminController();
