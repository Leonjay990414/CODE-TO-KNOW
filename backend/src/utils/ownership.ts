import { NextFunction, Request, Response } from 'express';
import { expandCompatibleRoles } from '../middleware/authorize.js';
import { ForbiddenError, UnauthorizedError } from './errors.js';

export interface OwnershipActor {
  id: string;
  roles: string[];
}

export interface OwnershipScopeOptions {
  /**
   * Explicitly allow ADMIN / PLATFORM_ADMIN override on this operation.
   * Defaults to false so routes remain fail-closed unless an override is explicitly intended.
   * Note: SYSTEM_OPERATOR is intentionally excluded from user-data ownership overrides.
   */
  allowAdminOverride?: boolean;
  /** Human-readable resource label for error messages (never includes internal IDs). */
  resourceName?: string;
}

export type ModelOwnershipStrategy =
  | 'USER_SELF'
  | 'DIRECT_USER_ID'
  | 'NESTED_PARENT'
  | 'TEACHER_OR_ENROLLED'
  | 'ADMIN_ONLY'
  | 'ADMIN_MANAGED_CATALOG';

export interface ModelOwnershipEntry {
  model: string;
  strategy: ModelOwnershipStrategy;
  ownerFieldOrPath: string;
  adminOverride: string;
  apiStatus: 'IMPLEMENTED' | 'NOT_IMPLEMENTED';
  notes: string;
}

/**
 * Exhaustive ownership & access-scope inventory for all 86 Prisma models in backend/prisma/schema.prisma.
 * Avoids assuming every table has a direct `userId` column and records explicit API implementation state.
 */
export const PRISMA_MODEL_OWNERSHIP_INVENTORY: readonly ModelOwnershipEntry[] = [
  // 1. Core Identity & Security (10 Models)
  { model: 'User', strategy: 'USER_SELF', ownerFieldOrPath: 'id', adminOverride: 'ADMIN / PLATFORM_ADMIN (read/moderate only)', apiStatus: 'IMPLEMENTED', notes: 'Auth endpoints resolve actor strictly via req.user.id' },
  { model: 'Role', strategy: 'ADMIN_MANAGED_CATALOG', ownerFieldOrPath: 'N/A (catalog)', adminOverride: 'ADMIN / PLATFORM_ADMIN manage; System assign-on-register', apiStatus: 'IMPLEMENTED', notes: 'Static RBAC lookup table; no user owner' },
  { model: 'UserRole', strategy: 'DIRECT_USER_ID', ownerFieldOrPath: 'userId', adminOverride: 'ADMIN / PLATFORM_ADMIN approve TEACHER role', apiStatus: 'IMPLEMENTED', notes: 'Read own via /api/auth/me; client body role ignored' },
  { model: 'UserProfile', strategy: 'DIRECT_USER_ID', ownerFieldOrPath: 'userId', adminOverride: 'ADMIN read support', apiStatus: 'IMPLEMENTED', notes: 'Created during registration; future edit routes must bind req.user.id' },
  { model: 'UserIdentity', strategy: 'DIRECT_USER_ID', ownerFieldOrPath: 'userId', adminOverride: 'ADMIN / PLATFORM_ADMIN read sanitized provider/email metadata only (providerSubject never exposed)', apiStatus: 'IMPLEMENTED', notes: 'External OIDC identities (Google) linked/unlinked strictly via req.user.id + CSRF + re-auth (/api/auth/identities, /api/auth/google/link)' },
  { model: 'UserPrivateIdentity', strategy: 'DIRECT_USER_ID', ownerFieldOrPath: 'userId', adminOverride: 'ADMIN / PLATFORM_ADMIN audited read only (/api/admin/users/:id/legal-identity)', apiStatus: 'IMPLEMENTED', notes: 'Isolated PII (legalName); owner read/write via /api/auth/identity/legal; blocked from public User projections' },
  { model: 'Session', strategy: 'DIRECT_USER_ID', ownerFieldOrPath: 'userId', adminOverride: 'ADMIN revoke/audit only', apiStatus: 'IMPLEMENTED', notes: 'Token hash verified server-side; logout/reset revokes req.user.id sessions' },
  { model: 'TeacherApplication', strategy: 'DIRECT_USER_ID', ownerFieldOrPath: 'userId', adminOverride: 'ADMIN / PLATFORM_ADMIN list & review (/api/admin/teacher-applications)', apiStatus: 'IMPLEMENTED', notes: 'Users submit/read own via /api/teachers/*; admin reviews by UUID :id' },
  { model: 'EmailVerificationToken', strategy: 'DIRECT_USER_ID', ownerFieldOrPath: 'userId', adminOverride: 'None (token-possession + active account status check)', apiStatus: 'IMPLEMENTED', notes: 'AuthService.verifyEmail verifies token hash + user deletedAt/status' },
  { model: 'PasswordResetToken', strategy: 'DIRECT_USER_ID', ownerFieldOrPath: 'userId', adminOverride: 'None (token-possession + ACTIVE account status check)', apiStatus: 'IMPLEMENTED', notes: 'AuthService.resetPassword verifies token hash + user deletedAt/status' },
  { model: 'AuditLog', strategy: 'ADMIN_ONLY', ownerFieldOrPath: 'userId (nullable actor ref)', adminOverride: 'ADMIN / PLATFORM_ADMIN read-only via /api/admin/audit-logs', apiStatus: 'IMPLEMENTED', notes: 'Append-only (app_runtime SELECT+INSERT only); details redacted' },

  // 2. Announcements (2 Models)
  { model: 'Announcement', strategy: 'ADMIN_MANAGED_CATALOG', ownerFieldOrPath: 'authorId (for management)', adminOverride: 'ADMIN / PLATFORM_ADMIN publish/manage; public/auth read PUBLISHED', apiStatus: 'IMPLEMENTED', notes: 'Full CRUD & RBAC module (/api/announcements); non-admins read PUBLISHED only' },
  { model: 'AnnouncementRead', strategy: 'DIRECT_USER_ID', ownerFieldOrPath: 'userId', adminOverride: 'Optional ADMIN read aggregate', apiStatus: 'NOT_IMPLEMENTED', notes: 'No HTTP module implemented yet' },

  // 3. Certifications & Question Bank (6 Models)
  { model: 'Certification', strategy: 'ADMIN_MANAGED_CATALOG', ownerFieldOrPath: 'N/A (public catalog)', adminOverride: 'ADMIN / PLATFORM_ADMIN write', apiStatus: 'IMPLEMENTED', notes: 'Certification catalog query (/api/certifications)' },
  { model: 'Subject', strategy: 'ADMIN_MANAGED_CATALOG', ownerFieldOrPath: 'certificationId -> Certification', adminOverride: 'ADMIN / PLATFORM_ADMIN write', apiStatus: 'IMPLEMENTED', notes: 'Subject categories for theory questions' },
  { model: 'Question', strategy: 'ADMIN_MANAGED_CATALOG', ownerFieldOrPath: 'subjectId -> Subject', adminOverride: 'ADMIN / PLATFORM_ADMIN write; hide correctAnswer during live exam', apiStatus: 'IMPLEMENTED', notes: 'Official 605 questions query (/api/questions)' },
  { model: 'QuestionOption', strategy: 'ADMIN_MANAGED_CATALOG', ownerFieldOrPath: 'questionId -> Question', adminOverride: 'ADMIN / PLATFORM_ADMIN write', apiStatus: 'IMPLEMENTED', notes: 'Question options query' },
  { model: 'QuestionTag', strategy: 'ADMIN_MANAGED_CATALOG', ownerFieldOrPath: 'N/A (catalog)', adminOverride: 'ADMIN / PLATFORM_ADMIN write', apiStatus: 'NOT_IMPLEMENTED', notes: 'No HTTP module implemented yet' },
  { model: 'QuestionTagRelation', strategy: 'ADMIN_MANAGED_CATALOG', ownerFieldOrPath: 'questionId -> Question', adminOverride: 'ADMIN / PLATFORM_ADMIN write', apiStatus: 'NOT_IMPLEMENTED', notes: 'No HTTP module implemented yet' },

  // 4. Student Learning Progress (5 Models)
  { model: 'CertificationEnrollment', strategy: 'DIRECT_USER_ID', ownerFieldOrPath: 'userId', adminOverride: 'Optional ADMIN support read', apiStatus: 'NOT_IMPLEMENTED', notes: 'No HTTP module implemented yet' },
  { model: 'UnitProgress', strategy: 'DIRECT_USER_ID', ownerFieldOrPath: 'userId', adminOverride: 'Optional ADMIN support read', apiStatus: 'IMPLEMENTED', notes: 'Aggregated per-subject progress in StudentService.getProgressAnalytics (/api/student/progress-analytics) & WeaknessDiagnosisService' },
  { model: 'WrongQuestionRecord', strategy: 'DIRECT_USER_ID', ownerFieldOrPath: 'userId', adminOverride: 'Optional ADMIN support read', apiStatus: 'IMPLEMENTED', notes: 'Wrong question notebook with mastery state machine (/api/wrong-questions)' },
  { model: 'QuestionBookmark', strategy: 'DIRECT_USER_ID', ownerFieldOrPath: 'userId', adminOverride: 'Optional ADMIN support read', apiStatus: 'IMPLEMENTED', notes: 'Student question bookmarks & personal study notes (/api/student/bookmarks)' },
  { model: 'StudyTimeLog', strategy: 'DIRECT_USER_ID', ownerFieldOrPath: 'userId', adminOverride: 'Optional ADMIN support read', apiStatus: 'IMPLEMENTED', notes: 'Recorded and aggregated via POST/GET /api/student/study-time in StudentService' },

  // 5. Teacher & Class Management (4 Models)
  { model: 'TeacherProfile', strategy: 'DIRECT_USER_ID', ownerFieldOrPath: 'userId', adminOverride: 'ADMIN / PLATFORM_ADMIN moderate via /api/admin/teachers/:id', apiStatus: 'IMPLEMENTED', notes: 'Owner read/edit via GET/PATCH /api/teachers/profile; strict userId binding' },
  { model: 'Class', strategy: 'TEACHER_OR_ENROLLED', ownerFieldOrPath: 'creatorId (write) / enrollments[].studentId (read)', adminOverride: 'ADMIN / PLATFORM_ADMIN full override', apiStatus: 'IMPLEMENTED', notes: 'Classroom management endpoints (/api/classrooms)' },
  { model: 'ClassEnrollment', strategy: 'TEACHER_OR_ENROLLED', ownerFieldOrPath: 'studentId OR class.creatorId', adminOverride: 'ADMIN / PLATFORM_ADMIN full override', apiStatus: 'IMPLEMENTED', notes: 'Classroom student enrollment & roster management' },
  { model: 'ClassAssignment', strategy: 'NESTED_PARENT', ownerFieldOrPath: 'class.creatorId (write) / class.enrollments[].studentId (read)', adminOverride: 'ADMIN / PLATFORM_ADMIN full override', apiStatus: 'IMPLEMENTED', notes: 'Class assignment dispatch, student inquiry & submission grades endpoints (/api/classrooms/:id/assignments, /api/student/my-assignments, /api/classrooms/:id/assignments/:assignmentId/submissions)' },

  // 6. Practical Exam System (4 Models)
  { model: 'PracticalTask', strategy: 'ADMIN_MANAGED_CATALOG', ownerFieldOrPath: 'N/A (public catalog)', adminOverride: 'ADMIN / PLATFORM_ADMIN write', apiStatus: 'IMPLEMENTED', notes: 'Five official practical task sets catalog (/api/practical-tasks)' },
  { model: 'PracticalStep', strategy: 'ADMIN_MANAGED_CATALOG', ownerFieldOrPath: 'taskId -> PracticalTask', adminOverride: 'ADMIN / PLATFORM_ADMIN write', apiStatus: 'IMPLEMENTED', notes: 'Version A and B step guide catalog' },
  { model: 'PracticalProgress', strategy: 'DIRECT_USER_ID', ownerFieldOrPath: 'userId', adminOverride: 'Optional ADMIN / class teacher read-only view if enrolled', apiStatus: 'IMPLEMENTED', notes: 'Student code persistence and progress per version' },
  { model: 'PracticalStepProgress', strategy: 'NESTED_PARENT', ownerFieldOrPath: 'progress.userId (via PracticalProgress)', adminOverride: 'Optional ADMIN support read', apiStatus: 'IMPLEMENTED', notes: 'Owned via progressId -> PracticalProgress.userId' },

  // 7. Mock Exam System (3 Models)
  { model: 'ExamPaper', strategy: 'ADMIN_MANAGED_CATALOG', ownerFieldOrPath: 'N/A (catalog)', adminOverride: 'ADMIN / PLATFORM_ADMIN write', apiStatus: 'IMPLEMENTED', notes: 'Official 80-question mock exam catalog' },
  { model: 'ExamAttempt', strategy: 'DIRECT_USER_ID', ownerFieldOrPath: 'userId', adminOverride: 'Optional ADMIN / class teacher read-only review', apiStatus: 'IMPLEMENTED', notes: 'Generated & submitted via /api/exams' },
  { model: 'ExamAnswerSnapshot', strategy: 'NESTED_PARENT', ownerFieldOrPath: 'attempt.userId (via ExamAttempt)', adminOverride: 'Optional ADMIN / class teacher read-only review', apiStatus: 'IMPLEMENTED', notes: 'Immutable snapshot created upon exam submission' },

  // 8. AI Coach & Scaffolding (3 Models)
  { model: 'AIChatSession', strategy: 'DIRECT_USER_ID', ownerFieldOrPath: 'userId', adminOverride: 'Optional ADMIN moderation read', apiStatus: 'IMPLEMENTED', notes: 'Student AI Socratic guidance sessions (/api/ai/sessions) in OFFLINE_RULES mode' },
  { model: 'AIChatMessage', strategy: 'NESTED_PARENT', ownerFieldOrPath: 'session.userId (via AIChatSession)', adminOverride: 'Optional ADMIN moderation read', apiStatus: 'IMPLEMENTED', notes: 'Owned via sessionId -> AIChatSession.userId (/api/ai/sessions/:id/messages)' },
  { model: 'StudentWeaknessAnalysis', strategy: 'DIRECT_USER_ID', ownerFieldOrPath: 'userId', adminOverride: 'ADMIN / class teacher authorized analytics', apiStatus: 'IMPLEMENTED', notes: 'Weakness diagnosis snapshots & recalculation via /api/student/weakness-analysis* in WeaknessDiagnosisService' },

  // 9. Platform Email Notifications & Delivery Audit (CTK-EMAIL-01 - 5 Models)
  { model: 'EmailTemplate', strategy: 'ADMIN_MANAGED_CATALOG', ownerFieldOrPath: 'N/A (admin template catalog)', adminOverride: 'ADMIN / PLATFORM_ADMIN manage', apiStatus: 'IMPLEMENTED', notes: 'Managed via /api/admin/email/templates; allowlisted against GAS templates' },
  { model: 'NotificationPreference', strategy: 'DIRECT_USER_ID', ownerFieldOrPath: 'userId', adminOverride: 'Owner only via req.user.id', apiStatus: 'IMPLEMENTED', notes: 'Strict owner-scoped preferences via /api/notifications/preferences' },
  { model: 'EmailNotification', strategy: 'DIRECT_USER_ID', ownerFieldOrPath: 'userId', adminOverride: 'ADMIN support read & retry via /api/admin/email/*', apiStatus: 'IMPLEMENTED', notes: 'Owner-scoped read/mark-read via /api/notifications; payloadJson strips secrets/tokens' },
  { model: 'EmailQueue', strategy: 'ADMIN_ONLY', ownerFieldOrPath: 'notification.userId (backend queue)', adminOverride: 'ADMIN queue monitoring & retry only', apiStatus: 'IMPLEMENTED', notes: 'Internal persistent delivery queue managed by backend & /api/admin/email/*' },
  { model: 'EmailDeliveryLog', strategy: 'ADMIN_ONLY', ownerFieldOrPath: 'notification.userId (append-only audit)', adminOverride: 'ADMIN read-only audit via /api/admin/email/logs', apiStatus: 'IMPLEMENTED', notes: 'Double Append-Only (Table ACL + RLS); immutable GAS delivery audit trail' },

  // 10. Teacher Verification Documents & Review History (BATCH 02 - 2 Models)
  { model: 'TeacherVerificationDocument', strategy: 'DIRECT_USER_ID', ownerFieldOrPath: 'uploaderUserId / application.userId', adminOverride: 'ADMIN / PLATFORM_ADMIN signed <=120s view with audit log', apiStatus: 'IMPLEMENTED', notes: 'Private bucket metadata; Magic Bytes + SHA-256 + 30d closed-case retention purge' },
  { model: 'TeacherApplicationReviewLog', strategy: 'ADMIN_ONLY', ownerFieldOrPath: 'application.userId (append-only review timeline)', adminOverride: 'ADMIN / PLATFORM_ADMIN timeline read; owner sees own sanitized timeline', apiStatus: 'IMPLEMENTED', notes: 'Double Append-Only (Table ACL + RLS); immutable teacher verification audit trail' },

  // 11. CTK-RESOURCE-01 Learning Resources & Audio Pairing Audit (4 Models)
  { model: 'LearningResourceAsset', strategy: 'ADMIN_MANAGED_CATALOG', ownerFieldOrPath: 'N/A (official & teacher resource catalog)', adminOverride: 'TEACHER / ADMIN manage; authenticated users stream signed/scoped binaries', apiStatus: 'IMPLEMENTED', notes: 'Catalog metadata + private bucket keys via /api/resources/catalog & /api/resources/assets/:key/content' },
  { model: 'ResourceAudioPairing', strategy: 'ADMIN_MANAGED_CATALOG', ownerFieldOrPath: 'reviewedById (teacher/admin reviewer)', adminOverride: 'TEACHER / ADMIN / PLATFORM_ADMIN review via PATCH /api/resources/pairings/:key', apiStatus: 'IMPLEMENTED', notes: 'Tracks CONFIRMED/PROBABLE/UNMATCHED/MANUAL_REVIEW verification state with AuditLog' },
  { model: 'PracticalEditionChange', strategy: 'ADMIN_MANAGED_CATALOG', ownerFieldOrPath: 'N/A (official vs teaching edition changelog)', adminOverride: 'ADMIN / PLATFORM_ADMIN write; public/auth read transparency logs', apiStatus: 'IMPLEMENTED', notes: 'Documents every difference between original reference answers and corrected teaching edition' },
  { model: 'ResourceAccessLog', strategy: 'ADMIN_ONLY', ownerFieldOrPath: 'userId (append-only resource stream & download audit)', adminOverride: 'ADMIN read-only audit; server inserts on authenticated stream/download/review', apiStatus: 'IMPLEMENTED', notes: 'Double Append-Only (Table ACL + RLS); immutable resource access trail' },

  // 12. CTK-ADMIN-01 Governance, Security Telemetry & System Settings (3 Models)
  { model: 'SystemAlert', strategy: 'ADMIN_ONLY', ownerFieldOrPath: 'acknowledgedById / resolvedById (ops & admin triage)', adminOverride: 'ADMIN / PLATFORM_ADMIN / SYSTEM_OPERATOR acknowledge & resolve with AuditLog', apiStatus: 'IMPLEMENTED', notes: 'Tracks OPEN/ACKNOWLEDGED/RESOLVED API, DB, GAS, Storage & Queue alerts' },
  { model: 'SecurityEvent', strategy: 'ADMIN_ONLY', ownerFieldOrPath: 'userId (append-only security telemetry)', adminOverride: 'ADMIN / PLATFORM_ADMIN / SYSTEM_OPERATOR read-only security monitor', apiStatus: 'IMPLEMENTED', notes: 'Double Append-Only (Table ACL + RLS); records redacted login, CSRF, RBAC & rate-limit events' },
  { model: 'SystemSetting', strategy: 'ADMIN_MANAGED_CATALOG', ownerFieldOrPath: 'updatedById (platform settings)', adminOverride: 'PLATFORM_ADMIN write; ADMIN read-only sanitized settings (zero secrets)', apiStatus: 'IMPLEMENTED', notes: 'Stores non-secret governance settings (AI mode toggle, retention days, maintenance notice, game configs)' },

  // 13. Digital Resource Center Personal Annotations, Standalone Checklists & Admin Resource Catalog (3 Models)
  { model: 'UserResourceAnnotation', strategy: 'DIRECT_USER_ID', ownerFieldOrPath: 'userId', adminOverride: 'Optional ADMIN support read', apiStatus: 'IMPLEMENTED', notes: 'PDF canvas strokes, highlighters, text notes, reading page & resource bookmarks synced via /api/resources/annotations & /api/resources/merge-guest' },
  { model: 'UserPracticalChecklist', strategy: 'DIRECT_USER_ID', ownerFieldOrPath: 'userId', adminOverride: 'Optional ADMIN / teacher support read', apiStatus: 'IMPLEMENTED', notes: 'Independent per-group (1..5) practical checklist state & personal notes synced via /api/resources/checklists' },
  { model: 'AdminManagedResource', strategy: 'ADMIN_MANAGED_CATALOG', ownerFieldOrPath: 'updatedById', adminOverride: 'ADMIN / PLATFORM_ADMIN manage via /api/resources/admin-items', apiStatus: 'IMPLEMENTED', notes: 'Stores admin-managed PDF/audio/ZIP resource metadata, version tags & active status with AuditLog' },

  // 14. Question Deep Pedagogical Explanation Governance (1 Model)
  { model: 'QuestionExplanationRecord', strategy: 'ADMIN_MANAGED_CATALOG', ownerFieldOrPath: 'updatedById / verifiedById', adminOverride: 'ADMIN manage/verify via /api/admin/question-explanations; public/auth read published teaching explanations', apiStatus: 'IMPLEMENTED', notes: 'Stores curated & admin-verified 6-part deep explanations, NEEDS_REVIEW audit state, version & AuditLog' },

  // 15. CTK-ADMIN-CORE-01 Full Admin Console & Database Governance (8 Models)
  { model: 'QuestionRevision', strategy: 'ADMIN_ONLY', ownerFieldOrPath: 'editedById (append-only question version log)', adminOverride: 'ADMIN read/write question revisions via /api/admin/questions/:id/revisions', apiStatus: 'IMPLEMENTED', notes: 'Captures immutable question content/answer snapshots on every admin edit' },
  { model: 'HtmlMaterial', strategy: 'ADMIN_MANAGED_CATALOG', ownerFieldOrPath: 'createdById / updatedById', adminOverride: 'ADMIN manage via /api/admin/html-materials; public/auth isolated read via /api/resources/html/:slug', apiStatus: 'IMPLEMENTED', notes: 'Multi-file HTML learning bundles served in null-origin CSP sandbox without allow-same-origin' },
  { model: 'HtmlMaterialFile', strategy: 'NESTED_PARENT', ownerFieldOrPath: 'materialId -> HtmlMaterial', adminOverride: 'ADMIN upload/replace; served under CSP sandbox with path-traversal protection', apiStatus: 'IMPLEMENTED', notes: 'Individual file payloads inside an HtmlMaterial package' },
  { model: 'HtmlMaterialRevision', strategy: 'NESTED_PARENT', ownerFieldOrPath: 'materialId -> HtmlMaterial', adminOverride: 'ADMIN read revision snapshots', apiStatus: 'IMPLEMENTED', notes: 'Version history snapshots on every HtmlMaterial creation or edit' },
  { model: 'GameConfigSetting', strategy: 'ADMIN_MANAGED_CATALOG', ownerFieldOrPath: 'updatedById', adminOverride: 'ADMIN manage via /api/admin/game-configs; public read via /api/announcements/game-configs', apiStatus: 'IMPLEMENTED', notes: 'Replaces frontend localStorage game prototype with real PostgreSQL persistence' },
  { model: 'GamePlaySession', strategy: 'DIRECT_USER_ID', ownerFieldOrPath: 'userId (optional)', adminOverride: 'ADMIN read aggregated play stats via /api/admin/game-configs', apiStatus: 'IMPLEMENTED', notes: 'Educational game session logs & participation telemetry' },
  { model: 'BackupRecord', strategy: 'ADMIN_ONLY', ownerFieldOrPath: 'createdById', adminOverride: 'PLATFORM_ADMIN / SYSTEM_OPERATOR trigger metadata snapshots; ADMIN / SYSTEM_OPERATOR read via /api/admin/system/backups', apiStatus: 'IMPLEMENTED', notes: 'Metadata & SHA-256 snapshot verification records (zero raw secrets or bulk PII download)' },
  { model: 'DeploymentLog', strategy: 'ADMIN_ONLY', ownerFieldOrPath: 'recordedById', adminOverride: 'PLATFORM_ADMIN / SYSTEM_OPERATOR record deployments; ADMIN / SYSTEM_OPERATOR read via /api/admin/system/deployments', apiStatus: 'IMPLEMENTED', notes: 'Tracks local/staging/production deployment metadata safely' },

  // 16. CTK-EXAM-ANALYSIS-02 Teacher Question Bank, Exam Paper Builder & Paper Versioning (3 Models)
  { model: 'ExamPaperItem', strategy: 'NESTED_PARENT', ownerFieldOrPath: 'examPaper.creatorId', adminOverride: 'ADMIN override; Teacher manages own custom paper question selections', apiStatus: 'IMPLEMENTED', notes: 'Ordered questions attached to custom teacher ExamPapers with optional per-question weight' },
  { model: 'ExamPaperVersion', strategy: 'NESTED_PARENT', ownerFieldOrPath: 'examPaper.creatorId / createdById', adminOverride: 'ADMIN override; Teacher creates fixed/random/class-scoped immutable paper versions', apiStatus: 'IMPLEMENTED', notes: 'Stores frozen questionOrderJson, optionOrderMapJson, randomSeed, and class targeting' },
  { model: 'TeacherQuestionCuration', strategy: 'DIRECT_USER_ID', ownerFieldOrPath: 'teacherId', adminOverride: 'ADMIN read/override; Teacher stores non-destructive custom categories & exclusion preferences without mutating official Question records', apiStatus: 'IMPLEMENTED', notes: 'Preserves official Question immutability while enabling per-teacher curation and exclusion' },

  // 17. CTK-PDF-AUDIO-01 & CTK-PDF-QUESTION-LINK-01 Smart PDF Reader & Bidirectional Question Links (5 Models)
  { model: 'PdfResource', strategy: 'DIRECT_USER_ID', ownerFieldOrPath: 'ownerUserId (nullable for system/public catalog)', adminOverride: 'Owner manages private uploads; TEACHER / ADMIN manage links & curriculum PDFs; public reads PUBLIC visibility only', apiStatus: 'IMPLEMENTED', notes: 'Unified catalog of curated PDFs & uploaded user/teacher PDFs with version governance and TextLayer/scan flags' },
  { model: 'PdfQuestionLink', strategy: 'NESTED_PARENT', ownerFieldOrPath: 'pdfResource.ownerUserId / createdById', adminOverride: 'TEACHER / ADMIN manage official links; owners manage private PDF links; students/guests read non-rejected links', apiStatus: 'IMPLEMENTED', notes: 'Normalized top-left crop-box mappings between PDF pages and questionKeys with verification status' },
  { model: 'PdfBookmark', strategy: 'DIRECT_USER_ID', ownerFieldOrPath: 'userId', adminOverride: 'Owner-only bookmarks', apiStatus: 'IMPLEMENTED', notes: 'User page bookmarks persisted via /api/pdfs/bookmarks' },
  { model: 'PdfReadingProgress', strategy: 'DIRECT_USER_ID', ownerFieldOrPath: 'userId', adminOverride: 'Owner-only reading position', apiStatus: 'IMPLEMENTED', notes: 'User lastPage, zoomScale & fitMode persisted via /api/pdfs/progress' },
  { model: 'PdfUploadRecord', strategy: 'DIRECT_USER_ID', ownerFieldOrPath: 'userId', adminOverride: 'Owner & ADMIN list/download/delete; rejects non-owner student IDOR access', apiStatus: 'IMPLEMENTED', notes: 'Tracks private user/teacher uploaded PDF blobs, SHA-256, MIME and visibility' },

  // 18. CTK-MEMBER-SYNC Membership Upgrade & Bidirectional Outbox Sync (7 Models)
  { model: 'VerificationChallenge', strategy: 'DIRECT_USER_ID', ownerFieldOrPath: 'userId (nullable before registration)', adminOverride: 'None (codeHash HMAC-verified server-side with cooldown & maxAttempts)', apiStatus: 'IMPLEMENTED', notes: 'Timed, attempt-limited single-use OTP challenges for register, reset, sensitive profile & email change' },
  { model: 'ProfileChangeLog', strategy: 'DIRECT_USER_ID', ownerFieldOrPath: 'userId', adminOverride: 'ADMIN read audit', apiStatus: 'IMPLEMENTED', notes: 'Immutable change log recording non-credential profile modifications & verificationId' },
  { model: 'SyncOutboxEvent', strategy: 'ADMIN_ONLY', ownerFieldOrPath: 'entityId (peer-scoped)', adminOverride: 'PLATFORM_ADMIN / ADMIN via /api/sync/outbox', apiStatus: 'IMPLEMENTED', notes: 'Transactional outbox excluding passwordHash/sessionToken/secrets' },
  { model: 'SyncInboxReceipt', strategy: 'ADMIN_ONLY', ownerFieldOrPath: 'eventId (dedupe receipt)', adminOverride: 'PLATFORM_ADMIN / ADMIN via /api/sync/*', apiStatus: 'IMPLEMENTED', notes: 'Idempotency receipt preventing duplicate inbound event replay' },
  { model: 'SyncConflictQueue', strategy: 'ADMIN_ONLY', ownerFieldOrPath: 'entityId (version conflict)', adminOverride: 'PLATFORM_ADMIN / ADMIN resolve via /api/sync/conflicts/:id/resolve', apiStatus: 'IMPLEMENTED', notes: 'Stores version mismatches for explicit resolution instead of silent timestamp overwrite' },
  { model: 'SyncWatermark', strategy: 'ADMIN_ONLY', ownerFieldOrPath: 'peerEnv', adminOverride: 'PLATFORM_ADMIN / ADMIN read via /api/sync/status', apiStatus: 'IMPLEMENTED', notes: 'Tracks last pulled/pushed checkpoints for offline recovery' },
  { model: 'SyncAuditLog', strategy: 'ADMIN_ONLY', ownerFieldOrPath: 'actorUserId', adminOverride: 'PLATFORM_ADMIN / ADMIN read via /api/sync/status', apiStatus: 'IMPLEMENTED', notes: 'Records Dry-Run, Pull, Push & Rollback execution summaries' },

  // 19. CTK-COOKIE-01 First-Party Cookie Consent & Privacy-Preserving Analytics (4 Models)
  { model: 'CookieConsent', strategy: 'DIRECT_USER_ID', ownerFieldOrPath: 'userId (nullable anonymous consentClientId hash)', adminOverride: 'ADMIN aggregated consent breakdown via /api/admin/analytics/summary', apiStatus: 'IMPLEMENTED', notes: 'Stores versioned 4-category consent choices & withdrawal status without raw tokens' },
  { model: 'AnalyticsEvent', strategy: 'ADMIN_ONLY', ownerFieldOrPath: 'anonymousHash (salted hash when consented; no raw PII)', adminOverride: 'ADMIN / PLATFORM_ADMIN read & retention purge via /api/admin/analytics/*', apiStatus: 'IMPLEMENTED', notes: 'Ingests consented page/feature/audio/error events with 90-day retentionUntil' },
  { model: 'AnalyticsDailySummary', strategy: 'ADMIN_ONLY', ownerFieldOrPath: 'aggregated daily metrics (no userId)', adminOverride: 'ADMIN / PLATFORM_ADMIN read via /api/admin/analytics/summary', apiStatus: 'IMPLEMENTED', notes: 'Daily rolled-up counts by eventType, featureKey, pagePath & deviceCategory' },
  { model: 'AnalyticsRetentionLog', strategy: 'ADMIN_ONLY', ownerFieldOrPath: 'executedBy (admin userId)', adminOverride: 'ADMIN / PLATFORM_ADMIN read & trigger via /api/admin/analytics/retention/purge', apiStatus: 'IMPLEMENTED', notes: 'Records data retention purge execution count & cutoffDate' },

  // 20. ZHIQ Generic QuestionBank & AI Candidate Governance (3 Models)
  { model: 'QuestionBank', strategy: 'DIRECT_USER_ID', ownerFieldOrPath: 'ownerId (+ classroomId ClassEnrollment / public visibility)', adminOverride: 'ADMIN override; owner writes; private isolated; classroom requires ClassEnrollment', apiStatus: 'IMPLEMENTED', notes: 'Generic question bank supporting private, classroom, and published public scopes' },
  { model: 'QuestionBankItem', strategy: 'NESTED_PARENT', ownerFieldOrPath: 'bankId -> QuestionBank.ownerId', adminOverride: 'ADMIN override; bank owner manages items in Prisma transaction', apiStatus: 'IMPLEMENTED', notes: 'Links QuestionBank to Question records' },
  { model: 'QuestionBankCandidate', strategy: 'NESTED_PARENT', ownerFieldOrPath: 'bankId -> QuestionBank.ownerId / createdBy', adminOverride: 'ADMIN override; PENDING_REVIEW candidates require explicit approval before entering QuestionBankItem', apiStatus: 'IMPLEMENTED', notes: 'Stores AI-generated candidates pending human review' },
  { model: 'QuestionBankMaterial', strategy: 'DIRECT_USER_ID', ownerFieldOrPath: 'ownerId', adminOverride: 'ADMIN override; owner manages uploaded material metadata', apiStatus: 'IMPLEMENTED', notes: 'Persists uploaded member material metadata and parseStatus' },
] as const;

/**
 * Checks whether the actor has an administrative override role (ADMIN or PLATFORM_ADMIN).
 * SYSTEM_OPERATOR is intentionally excluded from educational/student data overrides.
 */
export function hasAdminOverrideRole(roles: readonly string[] = []): boolean {
  return expandCompatibleRoles([...roles]).includes('ADMIN');
}

/**
 * Extracts authenticated actor identity from Express Request or fails closed with 401.
 */
export function requireActor(req: Request): OwnershipActor {
  if (!req.user?.id) {
    throw new UnauthorizedError('請先登入以存取此資源', 'UNAUTHENTICATED');
  }
  return {
    id: req.user.id,
    roles: Array.isArray(req.user.roles) ? req.user.roles : [],
  };
}

/**
 * Resolves the authoritative owner userId for an operation.
 * Client-supplied `requestedTargetUserId` (body/query) is NEVER trusted as authorization:
 * if provided and different from `actor.id`, it is rejected with 403 unless `allowAdminOverride`
 * is explicitly enabled AND the actor holds an ADMIN / PLATFORM_ADMIN role.
 */
export function resolveScopedUserId(
  actor: OwnershipActor,
  requestedTargetUserId?: unknown,
  options: OwnershipScopeOptions = {}
): string {
  const { allowAdminOverride = false, resourceName = '資源' } = options;

  if (requestedTargetUserId === undefined || requestedTargetUserId === null || requestedTargetUserId === '') {
    return actor.id;
  }

  if (typeof requestedTargetUserId !== 'string' || !requestedTargetUserId.trim()) {
    throw new ForbiddenError(`無權以無效識別碼存取${resourceName}`, 'OWNERSHIP_FORBIDDEN');
  }

  const normalizedTarget = requestedTargetUserId.trim();
  if (normalizedTarget === actor.id) {
    return actor.id;
  }

  if (allowAdminOverride && hasAdminOverrideRole(actor.roles)) {
    return normalizedTarget;
  }

  throw new ForbiddenError(
    `禁止跨帳號指定或存取其他使用者的${resourceName}`,
    'OWNERSHIP_FORBIDDEN'
  );
}

/**
 * Verifies ownership of a loaded record against `actor.id` (or explicit admin override).
 * Fail-closed when `ownerUserId` is null or undefined.
 */
export function assertResourceOwnership(
  actor: OwnershipActor,
  ownerUserId: string | null | undefined,
  options: OwnershipScopeOptions = {}
): void {
  const { allowAdminOverride = false, resourceName = '資源' } = options;

  if (!ownerUserId) {
    throw new ForbiddenError(`無權存取未歸屬或受限的${resourceName}`, 'OWNERSHIP_FORBIDDEN');
  }

  if (ownerUserId === actor.id) {
    return;
  }

  if (allowAdminOverride && hasAdminOverrideRole(actor.roles)) {
    return;
  }

  throw new ForbiddenError(`無權存取或操作其他使用者的${resourceName}`, 'OWNERSHIP_FORBIDDEN');
}

/**
 * Verifies ownership for nested/parent-scoped models without a direct `userId` column
 * (e.g., ExamAnswerSnapshot -> ExamAttempt.userId, ClassAssignment -> Class.creatorId).
 */
export async function assertNestedOwnership(
  actor: OwnershipActor,
  resolvePermittedOwnerIds: () => Promise<string | readonly string[] | null | undefined>,
  options: OwnershipScopeOptions = {}
): Promise<void> {
  const { allowAdminOverride = false, resourceName = '關聯資源' } = options;

  if (allowAdminOverride && hasAdminOverrideRole(actor.roles)) {
    const resolved = await resolvePermittedOwnerIds();
    const list = Array.isArray(resolved) ? resolved : resolved ? [resolved] : [];
    if (list.length > 0) {
      return;
    }
    throw new ForbiddenError(`無權存取未歸屬或不存在的${resourceName}`, 'OWNERSHIP_FORBIDDEN');
  }

  const resolved = await resolvePermittedOwnerIds();
  const permittedIds = Array.isArray(resolved)
    ? resolved
    : typeof resolved === 'string' && resolved
      ? [resolved]
      : [];

  if (!permittedIds.includes(actor.id)) {
    throw new ForbiddenError(`無權存取或操作其他使用者的${resourceName}`, 'OWNERSHIP_FORBIDDEN');
  }
}

/**
 * Builds a Prisma `where` clause enforcing ownership via `[ownerField] = actor.id`,
 * unless explicit admin override is enabled and held by the actor.
 */
export function buildOwnedWhere<
  TWhere extends Record<string, unknown>,
  TField extends string = 'userId',
>(
  actor: OwnershipActor,
  baseWhere: TWhere,
  ownerField: TField = 'userId' as TField,
  options: OwnershipScopeOptions = {}
): TWhere & Record<string, unknown> {
  const { allowAdminOverride = false, resourceName = '資源' } = options;
  const requestedOwner = baseWhere[ownerField];

  if (requestedOwner !== undefined) {
    const targetOwnerId = resolveScopedUserId(actor, requestedOwner, {
      allowAdminOverride,
      resourceName,
    });
    return {
      ...baseWhere,
      [ownerField]: targetOwnerId,
    };
  }

  if (allowAdminOverride && hasAdminOverrideRole(actor.roles)) {
    return { ...baseWhere };
  }

  return {
    ...baseWhere,
    [ownerField]: actor.id,
  };
}

/**
 * Express middleware that blocks IDOR attempts supplying mismatched owner fields
 * (such as `userId`, `creatorId`, `studentId`, `authorId`) in request body or query.
 */
export function rejectForgedOwnerFields(
  fields: readonly string[] = ['userId'],
  options: OwnershipScopeOptions = {}
) {
  return (req: Request, _res: Response, next: NextFunction) => {
    try {
      const actor = requireActor(req);
      const sources: Array<Record<string, unknown> | undefined> = [
        req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : undefined,
        req.query && typeof req.query === 'object' ? (req.query as Record<string, unknown>) : undefined,
      ];

      for (const source of sources) {
        if (!source) continue;
        for (const field of fields) {
          if (Object.prototype.hasOwnProperty.call(source, field) && source[field] !== undefined) {
            resolveScopedUserId(actor, source[field], options);
          }
        }
      }

      return next();
    } catch (error) {
      return next(error);
    }
  };
}
