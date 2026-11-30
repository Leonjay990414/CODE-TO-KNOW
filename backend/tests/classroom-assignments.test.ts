import { describe, it, expect, beforeEach, vi } from 'vitest';
import request from 'supertest';
import { hashToken } from '../src/utils/tokens.js';
import { SESSION_COOKIE_NAME } from '../src/middleware/authenticate.js';

const USER_IDS = {
  ADMIN: '11111111-1111-4111-8111-111111111111',
  TEACHER_1: '44444444-4444-4444-8444-444444444444',
  TEACHER_2: '66666666-6666-4666-8666-666666666666',
  STUDENT_1: '33333333-3333-4333-8333-333333333333',
  STUDENT_2: '77777777-7777-4777-8777-777777777777',
};

const TOKENS = {
  ADMIN: 'admin-token',
  TEACHER_1: 'teacher-1-token',
  TEACHER_2: 'teacher-2-token',
  STUDENT_1: 'student-1-token',
  STUDENT_2: 'student-2-token',
};

function authCookies(sessionToken: string, csrf = 'csrf-test-token-123') {
  return [`${SESSION_COOKIE_NAME}=${sessionToken}`, `XSRF-TOKEN=${csrf}`];
}

const mockState = {
  classes: new Map<string, any>(),
  enrollments: [] as any[],
  assignments: new Map<string, any>(),
  attempts: [] as any[],
  practicalProgress: [] as any[],
  auditLogs: [] as any[],
};

function makeSessionUser(tokenHash: string) {
  const map: Record<string, { id: string; email: string; displayName: string; roles: string[] }> = {
    [hashToken(TOKENS.ADMIN)]: {
      id: USER_IDS.ADMIN,
      email: 'admin@codetoknow.edu',
      displayName: 'Platform Admin',
      roles: ['ADMIN'],
    },
    [hashToken(TOKENS.TEACHER_1)]: {
      id: USER_IDS.TEACHER_1,
      email: 'teacher1@codetoknow.edu',
      displayName: 'Teacher One',
      roles: ['TEACHER', 'STUDENT'],
    },
    [hashToken(TOKENS.TEACHER_2)]: {
      id: USER_IDS.TEACHER_2,
      email: 'teacher2@codetoknow.edu',
      displayName: 'Teacher Two',
      roles: ['TEACHER'],
    },
    [hashToken(TOKENS.STUDENT_1)]: {
      id: USER_IDS.STUDENT_1,
      email: 'student1@codetoknow.edu',
      displayName: 'Student One',
      roles: ['STUDENT'],
    },
    [hashToken(TOKENS.STUDENT_2)]: {
      id: USER_IDS.STUDENT_2,
      email: 'student2@codetoknow.edu',
      displayName: 'Student Two',
      roles: ['STUDENT'],
    },
  };

  const user = map[tokenHash];
  if (!user) return null;

  return {
    id: `sess-${user.id}`,
    userId: user.id,
    tokenHash,
    expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    revokedAt: null,
    user: {
      id: user.id,
      email: user.email,
      displayName: user.displayName,
      status: 'ACTIVE',
      deletedAt: null,
      roles: user.roles.map((name) => ({ role: { name } })),
    },
  };
}

vi.mock('../src/config/database.js', () => {
  return {
    prisma: {
      $queryRaw: vi.fn(async () => [{ '?column?': 1 }]),
      session: {
        findUnique: vi.fn(async ({ where }: any) => makeSessionUser(where.tokenHash)),
      },
      class: {
        findUnique: vi.fn(async ({ where, include }: any) => {
          if (!where.id) return null;
          const cls = mockState.classes.get(where.id);
          if (!cls) return null;
          let enrollments: any[] = [];
          if (include?.enrollments) {
            const studentId = include.enrollments.where?.studentId;
            enrollments = mockState.enrollments.filter(
              (e) => e.classId === where.id && (!studentId || e.studentId === studentId) && e.status === 'JOINED'
            );
          }
          return {
            ...cls,
            enrollments,
          };
        }),
      },
      classEnrollment: {
        findFirst: vi.fn(async ({ where }: any) => {
          return (
            mockState.enrollments.find(
              (e) =>
                e.classId === where.classId &&
                e.studentId === where.studentId &&
                (!where.status || e.status === where.status)
            ) || null
          );
        }),
        findMany: vi.fn(async ({ where }: any) => {
          return mockState.enrollments
            .filter((e) => {
              if (where.studentId && e.studentId !== where.studentId) return false;
              if (where.classId && e.classId !== where.classId) return false;
              if (where.status && e.status !== where.status) return false;
              return true;
            })
            .map((e) => ({
              ...e,
              class: mockState.classes.get(e.classId),
              student: {
                id: e.studentId,
                displayName: e.studentId === USER_IDS.STUDENT_1 ? 'Student One' : 'Student Two',
                email: `${e.studentId}@codetoknow.edu`,
                avatarUrl: null,
              },
            }));
        }),
      },
      classAssignment: {
        findUnique: vi.fn(async ({ where }: any) => {
          return mockState.assignments.get(where.id) || null;
        }),
        findMany: vi.fn(async ({ where, orderBy }: any) => {
          let list = Array.from(mockState.assignments.values());
          if (where?.classId) {
            if (typeof where.classId === 'string') {
              list = list.filter((a) => a.classId === where.classId);
            } else if (where.classId?.in) {
              list = list.filter((a) => where.classId.in.includes(a.classId));
            }
          }
          return list.map((a) => ({
            ...a,
            class: mockState.classes.get(a.classId),
          }));
        }),
        create: vi.fn(async ({ data }: any) => {
          const newAssignment = {
            id: `assign-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            ...data,
            createdAt: new Date(),
            updatedAt: new Date(),
          };
          mockState.assignments.set(newAssignment.id, newAssignment);
          return newAssignment;
        }),
        delete: vi.fn(async ({ where }: any) => {
          const existing = mockState.assignments.get(where.id);
          if (existing) {
            mockState.assignments.delete(where.id);
          }
          return existing;
        }),
      },
      examPaper: {
        findFirst: vi.fn(async () => ({ id: 'paper-17300-official-80', title: '17300 網頁設計全真試卷' })),
      },
      practicalTask: {
        findFirst: vi.fn(async () => ({ id: 'task-1', taskNumber: 1, title: '校園社團介紹網' })),
      },
      examAttempt: {
        findFirst: vi.fn(async ({ where }: any) => {
          return mockState.attempts.find((a) => a.userId === where.userId && a.status === 'SUBMITTED') || null;
        }),
        findMany: vi.fn(async ({ where }: any) => {
          return mockState.attempts.filter((a) => {
            if (where.userId?.in && !where.userId.in.includes(a.userId)) return false;
            if (where.status && a.status !== where.status) return false;
            return true;
          });
        }),
      },
      practicalProgress: {
        findFirst: vi.fn(async ({ where }: any) => {
          return mockState.practicalProgress.find((p) => p.userId === where.userId && p.taskId === where.taskId) || null;
        }),
        findMany: vi.fn(async ({ where }: any) => {
          return mockState.practicalProgress.filter((p) => {
            if (where.userId?.in && !where.userId.in.includes(p.userId)) return false;
            if (where.status && p.status !== where.status) return false;
            return true;
          });
        }),
      },
      auditLog: {
        create: vi.fn(async ({ data }: any) => {
          mockState.auditLogs.push(data);
          return { id: 'audit-1', ...data, createdAt: new Date() };
        }),
      },
    },
  };
});

describe('CTK-CORE-01 Sprint: Classroom Assignments Endpoints & Integration Suite', () => {
  let app: any;
  const CSRF = 'csrf-test-token-123';
  const CLASS_ID = 'class-alpha-123';

  beforeEach(async () => {
    vi.clearAllMocks();
    mockState.classes.clear();
    mockState.enrollments = [];
    mockState.assignments.clear();
    mockState.attempts = [];
    mockState.practicalProgress = [];
    mockState.auditLogs = [];

    // Seed test class owned by TEACHER_1
    mockState.classes.set(CLASS_ID, {
      id: CLASS_ID,
      name: '資訊科技實作班',
      description: '17300 網頁設計專班',
      joinCode: 'ABCDEFGH',
      creatorId: USER_IDS.TEACHER_1,
      certificationId: 'cert-web-design-c',
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    // Seed STUDENT_1 enrolled in CLASS_ID
    mockState.enrollments.push({
      id: 'enroll-1',
      classId: CLASS_ID,
      studentId: USER_IDS.STUDENT_1,
      status: 'JOINED',
      joinedAt: new Date(),
    });

    const appModule = await import('../src/app.js');
    app = appModule.app;
  });

  describe('1. POST /api/classrooms/:id/assignments (Teacher Assignment Creation)', () => {
    it('allows class owner (TEACHER_1) to create a MOCK_EXAM assignment with auto XOR paper fallback', async () => {
      const deadline = new Date(Date.now() + 86400000 * 7).toISOString();
      const res = await request(app)
        .post(`/api/classrooms/${CLASS_ID}/assignments`)
        .set('Cookie', authCookies(TOKENS.TEACHER_1, CSRF))
        .set('x-csrf-token', CSRF)
        .send({
          title: '第一次學科全真模擬考',
          type: 'MOCK_EXAM',
          deadline,
          passingScore: 60,
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.assignment.title).toBe('第一次學科全真模擬考');
      expect(res.body.data.assignment.type).toBe('MOCK_EXAM');
      expect(res.body.data.assignment.examPaperId).toBe('paper-17300-official-80');
      expect(res.body.data.assignment.practicalTaskId).toBeNull();
      expect(mockState.assignments.size).toBe(1);

      // Verify audit log
      const log = mockState.auditLogs.find((l) => l.action === 'CLASS_ASSIGNMENT_CREATED');
      expect(log).toBeDefined();
      expect(log.userId).toBe(USER_IDS.TEACHER_1);
    });

    it('allows class owner (TEACHER_1) to create a PRACTICAL_TASK assignment with auto XOR task fallback', async () => {
      const deadline = new Date(Date.now() + 86400000 * 14).toISOString();
      const res = await request(app)
        .post(`/api/classrooms/${CLASS_ID}/assignments`)
        .set('Cookie', authCookies(TOKENS.TEACHER_1, CSRF))
        .set('x-csrf-token', CSRF)
        .send({
          title: '題組一實作練習',
          type: 'PRACTICAL_TASK',
          deadline,
          passingScore: 70,
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.assignment.type).toBe('PRACTICAL_TASK');
      expect(res.body.data.assignment.practicalTaskId).toBe('task-1');
      expect(res.body.data.assignment.examPaperId).toBeNull();
      expect(res.body.data.assignment.passingScore).toBe(70);
    });

    it('rejects non-owner teacher (TEACHER_2) with 403 Forbidden', async () => {
      const res = await request(app)
        .post(`/api/classrooms/${CLASS_ID}/assignments`)
        .set('Cookie', authCookies(TOKENS.TEACHER_2, CSRF))
        .set('x-csrf-token', CSRF)
        .send({
          title: '跨班未授權指派',
          type: 'MOCK_EXAM',
          deadline: new Date(Date.now() + 86400000).toISOString(),
        });

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });

    it('rejects student (STUDENT_1) with 403 Forbidden', async () => {
      const res = await request(app)
        .post(`/api/classrooms/${CLASS_ID}/assignments`)
        .set('Cookie', authCookies(TOKENS.STUDENT_1, CSRF))
        .set('x-csrf-token', CSRF)
        .send({
          title: '學生嘗試指派作業',
          type: 'MOCK_EXAM',
          deadline: new Date(Date.now() + 86400000).toISOString(),
        });

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
    });

    it('rejects invalid payload with 400 Bad Request', async () => {
      const res = await request(app)
        .post(`/api/classrooms/${CLASS_ID}/assignments`)
        .set('Cookie', authCookies(TOKENS.TEACHER_1, CSRF))
        .set('x-csrf-token', CSRF)
        .send({
          title: '', // empty title
          type: 'INVALID_TYPE',
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });
  });

  describe('2. GET /api/classrooms/:id/assignments (List Assignments)', () => {
    beforeEach(() => {
      // Seed an assignment in mockState
      mockState.assignments.set('assign-test-1', {
        id: 'assign-test-1',
        classId: CLASS_ID,
        title: '全真模擬考一',
        type: 'MOCK_EXAM',
        examPaperId: 'paper-17300-official-80',
        deadline: new Date(Date.now() + 86400000 * 5),
        passingScore: 60,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
    });

    it('allows class owner (TEACHER_1) to list classroom assignments with stats', async () => {
      const res = await request(app)
        .get(`/api/classrooms/${CLASS_ID}/assignments`)
        .set('Cookie', authCookies(TOKENS.TEACHER_1, CSRF));

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.assignments).toHaveLength(1);
      expect(res.body.data.assignments[0].title).toBe('全真模擬考一');
      expect(res.body.data.assignments[0].stats).toBeDefined();
      expect(res.body.data.assignments[0].stats.totalStudents).toBe(1);
    });

    it('allows enrolled student (STUDENT_1) to list classroom assignments', async () => {
      const res = await request(app)
        .get(`/api/classrooms/${CLASS_ID}/assignments`)
        .set('Cookie', authCookies(TOKENS.STUDENT_1, CSRF));

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.assignments).toHaveLength(1);
    });

    it('rejects non-enrolled student (STUDENT_2) with 403 Forbidden', async () => {
      const res = await request(app)
        .get(`/api/classrooms/${CLASS_ID}/assignments`)
        .set('Cookie', authCookies(TOKENS.STUDENT_2, CSRF));

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
    });
  });

  describe('3. GET /api/student/my-assignments (Student Aggregated Assignments & Lifecycle)', () => {
    beforeEach(() => {
      mockState.assignments.set('assign-test-1', {
        id: 'assign-test-1',
        classId: CLASS_ID,
        title: '題組一練習',
        type: 'PRACTICAL_TASK',
        practicalTaskId: 'task-1',
        deadline: new Date(Date.now() + 86400000 * 3),
        passingScore: 70,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
    });

    it('returns assignments for enrolled classes of STUDENT_1 with pending submission status', async () => {
      const res = await request(app)
        .get('/api/student/my-assignments')
        .set('Cookie', authCookies(TOKENS.STUDENT_1, CSRF));

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.assignments).toHaveLength(1);
      expect(res.body.data.assignments[0].title).toBe('題組一練習');
      expect(res.body.data.assignments[0].submission).toBeDefined();
      expect(res.body.data.assignments[0].submission.isCompleted).toBe(false);
    });

    it('returns completed submission status after student submits task', async () => {
      mockState.practicalProgress.push({
        userId: USER_IDS.STUDENT_1,
        taskId: 'task-1',
        status: 'COMPLETED',
        completedAt: new Date(),
      });

      const res = await request(app)
        .get('/api/student/my-assignments')
        .set('Cookie', authCookies(TOKENS.STUDENT_1, CSRF));

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.assignments[0].submission.isCompleted).toBe(true);
      expect(res.body.data.assignments[0].submission.score).toBe(100);
      expect(res.body.data.assignments[0].submission.isPassed).toBe(true);
    });

    it('returns empty list for student without enrolled classes (STUDENT_2)', async () => {
      const res = await request(app)
        .get('/api/student/my-assignments')
        .set('Cookie', authCookies(TOKENS.STUDENT_2, CSRF));

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.assignments).toHaveLength(0);
    });
  });

  describe('4. GET /api/classrooms/:id/assignments/:assignmentId/submissions (Teacher Grade & Submission Inquiry)', () => {
    const ASSIGNMENT_ID = 'assign-sub-test-1';

    beforeEach(() => {
      mockState.assignments.set(ASSIGNMENT_ID, {
        id: ASSIGNMENT_ID,
        classId: CLASS_ID,
        title: '第二次學科全真模擬考',
        type: 'MOCK_EXAM',
        examPaperId: 'paper-17300-official-80',
        deadline: new Date(Date.now() + 86400000 * 5),
        passingScore: 60,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      // Seed student attempt with 85 score
      mockState.attempts.push({
        userId: USER_IDS.STUDENT_1,
        examPaperId: 'paper-17300-official-80',
        score: 85,
        status: 'SUBMITTED',
        submittedAt: new Date(),
      });
    });

    it('allows class owner (TEACHER_1) to view student submission roster and grades', async () => {
      const res = await request(app)
        .get(`/api/classrooms/${CLASS_ID}/assignments/${ASSIGNMENT_ID}/submissions`)
        .set('Cookie', authCookies(TOKENS.TEACHER_1, CSRF));

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.assignment.title).toBe('第二次學科全真模擬考');
      expect(res.body.data.submissions).toHaveLength(1);
      expect(res.body.data.submissions[0].student.id).toBe(USER_IDS.STUDENT_1);
      expect(res.body.data.submissions[0].status).toBe('COMPLETED');
      expect(res.body.data.submissions[0].score).toBe(85);
      expect(res.body.data.submissions[0].isPassed).toBe(true);
    });

    it('rejects non-owner teacher (TEACHER_2) with 403 Forbidden', async () => {
      const res = await request(app)
        .get(`/api/classrooms/${CLASS_ID}/assignments/${ASSIGNMENT_ID}/submissions`)
        .set('Cookie', authCookies(TOKENS.TEACHER_2, CSRF));

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
    });

    it('rejects student (STUDENT_1) from viewing class submissions with 403 Forbidden', async () => {
      const res = await request(app)
        .get(`/api/classrooms/${CLASS_ID}/assignments/${ASSIGNMENT_ID}/submissions`)
        .set('Cookie', authCookies(TOKENS.STUDENT_1, CSRF));

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
    });

    it('returns 404 Not Found for non-existent assignment', async () => {
      const res = await request(app)
        .get(`/api/classrooms/${CLASS_ID}/assignments/non-existent-id/submissions`)
        .set('Cookie', authCookies(TOKENS.TEACHER_1, CSRF));

      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
    });
  });

  describe('5. DELETE /api/classrooms/:id/assignments/:assignmentId (Delete Assignment)', () => {
    const ASSIGNMENT_ID = 'assign-delete-1';

    beforeEach(() => {
      mockState.assignments.set(ASSIGNMENT_ID, {
        id: ASSIGNMENT_ID,
        classId: CLASS_ID,
        title: '即將撤銷之作業',
        type: 'MOCK_EXAM',
        deadline: new Date(),
        passingScore: 60,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
    });

    it('allows class owner (TEACHER_1) to delete an assignment', async () => {
      const res = await request(app)
        .delete(`/api/classrooms/${CLASS_ID}/assignments/${ASSIGNMENT_ID}`)
        .set('Cookie', authCookies(TOKENS.TEACHER_1, CSRF))
        .set('x-csrf-token', CSRF);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(mockState.assignments.has(ASSIGNMENT_ID)).toBe(false);

      // Verify audit log
      const log = mockState.auditLogs.find((l) => l.action === 'CLASS_ASSIGNMENT_DELETED');
      expect(log).toBeDefined();
    });

    it('rejects non-owner teacher (TEACHER_2) with 403 Forbidden', async () => {
      const res = await request(app)
        .delete(`/api/classrooms/${CLASS_ID}/assignments/${ASSIGNMENT_ID}`)
        .set('Cookie', authCookies(TOKENS.TEACHER_2, CSRF))
        .set('x-csrf-token', CSRF);

      expect(res.status).toBe(403);
      expect(mockState.assignments.has(ASSIGNMENT_ID)).toBe(true);
    });

    it('rejects student (STUDENT_1) with 403 Forbidden', async () => {
      const res = await request(app)
        .delete(`/api/classrooms/${CLASS_ID}/assignments/${ASSIGNMENT_ID}`)
        .set('Cookie', authCookies(TOKENS.STUDENT_1, CSRF))
        .set('x-csrf-token', CSRF);

      expect(res.status).toBe(403);
    });

    it('returns 404 Not Found for non-existent assignment', async () => {
      const res = await request(app)
        .delete(`/api/classrooms/${CLASS_ID}/assignments/non-existent-id`)
        .set('Cookie', authCookies(TOKENS.TEACHER_1, CSRF))
        .set('x-csrf-token', CSRF);

      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
    });
  });
});
