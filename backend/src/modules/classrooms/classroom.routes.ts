import { Router } from 'express';
import { classroomController } from './classroom.controller.js';
import { authenticate } from '../../middleware/authenticate.js';
import { requireRoles } from '../../middleware/authorize.js';
import { validateBody, validateParams } from '../../middleware/validate.js';
import {
  createClassroomSchema,
  updateClassroomSchema,
  joinClassroomSchema,
  classroomIdParamSchema,
  removeMemberParamSchema,
  studentProgressParamSchema,
  createAssignmentSchema,
  assignmentIdParamSchema,
} from './classroom.schema.js';
import { rejectForgedOwnerFields } from '../../utils/ownership.js';

const router = Router();

// All classroom endpoints require an authenticated user
router.use(authenticate);

// 1. Teacher create classroom
router.post(
  '/',
  requireRoles(['TEACHER', 'ADMIN']),
  rejectForgedOwnerFields(['creatorId'], { resourceName: '班級創建' }),
  validateBody(createClassroomSchema),
  (req, res, next) => classroomController.createClassroom(req, res, next)
);

// 2. Teacher query owned classrooms
router.get(
  '/my-teaching',
  requireRoles(['TEACHER', 'ADMIN']),
  (req, res, next) => classroomController.getMyTeachingClassrooms(req, res, next)
);

// 2b. Teacher update classroom details / status
router.patch(
  '/:id',
  requireRoles(['TEACHER', 'ADMIN']),
  validateParams(classroomIdParamSchema),
  rejectForgedOwnerFields(['creatorId', 'id'], { resourceName: '班級更新' }),
  validateBody(updateClassroomSchema),
  (req, res, next) => classroomController.updateClassroom(req, res, next)
);

// 2c. Teacher delete empty classroom or archive classroom with records
router.delete(
  '/:id',
  requireRoles(['TEACHER', 'ADMIN']),
  validateParams(classroomIdParamSchema),
  (req, res, next) => classroomController.deleteOrArchiveClassroom(req, res, next)
);

// 3. Student query enrolled classrooms
router.get(
  '/my-enrolled',
  requireRoles(['STUDENT', 'ADMIN']),
  (req, res, next) => classroomController.getMyEnrolledClassrooms(req, res, next)
);

// 4. Student join classroom via join code
router.post(
  '/join',
  requireRoles(['STUDENT', 'ADMIN']),
  rejectForgedOwnerFields(['studentId'], { resourceName: '班級加入' }),
  validateBody(joinClassroomSchema),
  (req, res, next) => classroomController.joinClassroom(req, res, next)
);

// 5. Teacher query classroom student roster (Scoped by ownership)
router.get(
  '/:id/members',
  requireRoles(['TEACHER', 'ADMIN']),
  validateParams(classroomIdParamSchema),
  (req, res, next) => classroomController.getClassroomMembers(req, res, next)
);

// 6. Teacher remove student from classroom (Scoped by ownership)
router.delete(
  '/:id/members/:studentId',
  requireRoles(['TEACHER', 'ADMIN']),
  validateParams(removeMemberParamSchema),
  (req, res, next) => classroomController.removeMember(req, res, next)
);

// 7. Teacher query classroom analytics (Scoped by ownership)
router.get(
  '/:id/analytics',
  requireRoles(['TEACHER', 'ADMIN']),
  validateParams(classroomIdParamSchema),
  (req, res, next) => classroomController.getClassroomAnalytics(req, res, next)
);

// 7b. Teacher query classroom wrong-question hotspots (Scoped by ownership)
router.get(
  '/:id/hotspots',
  requireRoles(['TEACHER', 'ADMIN']),
  validateParams(classroomIdParamSchema),
  (req, res, next) => classroomController.getClassroomHotspots(req, res, next)
);

// 8. Teacher query specific student classroom progress (Strict class boundary enforcement)
router.get(
  '/:id/students/:studentId/progress',
  requireRoles(['TEACHER', 'ADMIN']),
  validateParams(studentProgressParamSchema),
  (req, res, next) => classroomController.getStudentClassroomProgress(req, res, next)
);

// 9. Teacher create assignment for classroom
router.post(
  '/:id/assignments',
  requireRoles(['TEACHER', 'ADMIN']),
  validateParams(classroomIdParamSchema),
  validateBody(createAssignmentSchema),
  (req, res, next) => classroomController.createAssignment(req, res, next)
);

// 10. List assignments for classroom (Teacher, enrolled Student, or Admin)
router.get(
  '/:id/assignments',
  requireRoles(['TEACHER', 'STUDENT', 'ADMIN']),
  validateParams(classroomIdParamSchema),
  (req, res, next) => classroomController.listAssignments(req, res, next)
);

// 11. Teacher delete/revoke assignment
router.delete(
  '/:id/assignments/:assignmentId',
  requireRoles(['TEACHER', 'ADMIN']),
  validateParams(assignmentIdParamSchema),
  (req, res, next) => classroomController.deleteAssignment(req, res, next)
);

// 12. Teacher view student assignment submissions & grades (Scoped by ownership)
router.get(
  '/:id/assignments/:assignmentId/submissions',
  requireRoles(['TEACHER', 'ADMIN']),
  validateParams(assignmentIdParamSchema),
  (req, res, next) => classroomController.getAssignmentSubmissions(req, res, next)
);

// 13. Teacher export classroom roster (XLSX / CSV) & learning analytics (XLSX / CSV / PDF)
router.get(
  '/:id/roster-export',
  requireRoles(['TEACHER', 'ADMIN']),
  validateParams(classroomIdParamSchema),
  (req, res, next) => classroomController.exportRoster(req, res, next)
);

router.get(
  '/:id/analytics-export',
  requireRoles(['TEACHER', 'ADMIN']),
  validateParams(classroomIdParamSchema),
  (req, res, next) => classroomController.exportClassroomAnalytics(req, res, next)
);

export const classroomRoutes = router;
