import { Request, Response, NextFunction } from 'express';
import { classroomService } from './classroom.service.js';
import { requireActor } from '../../utils/ownership.js';
import {
  buildTableCsvBuffer,
  buildTablePdfBuffer,
  buildTableXlsxBuffer,
} from '../teacher-exams/exam-export.service.js';

export class ClassroomController {
  async createClassroom(req: Request, res: Response, next: NextFunction) {
    try {
      const actor = requireActor(req);
      const classroom = await classroomService.createClassroom(
        actor.id,
        req.body,
        req.ip,
        req.get('user-agent')
      );
      return res.status(201).json({
        success: true,
        message: '班級建立成功',
        data: { classroom },
      });
    } catch (error) {
      return next(error);
    }
  }

  async getMyTeachingClassrooms(req: Request, res: Response, next: NextFunction) {
    try {
      const actor = requireActor(req);
      const classrooms = await classroomService.getMyTeachingClassrooms(actor.id);
      return res.status(200).json({
        success: true,
        data: { classrooms },
      });
    } catch (error) {
      return next(error);
    }
  }

  async getMyEnrolledClassrooms(req: Request, res: Response, next: NextFunction) {
    try {
      const actor = requireActor(req);
      const enrolled = await classroomService.getMyEnrolledClassrooms(actor.id);
      return res.status(200).json({
        success: true,
        data: { enrolled },
      });
    } catch (error) {
      return next(error);
    }
  }

  async joinClassroom(req: Request, res: Response, next: NextFunction) {
    try {
      const actor = requireActor(req);
      const result = await classroomService.joinClassroom(
        actor.id,
        req.body,
        req.ip,
        req.get('user-agent')
      );
      return res.status(200).json({
        success: true,
        message: '成功加入班級！',
        data: result,
      });
    } catch (error) {
      return next(error);
    }
  }

  async getClassroomMembers(req: Request, res: Response, next: NextFunction) {
    try {
      const actor = requireActor(req);
      const classId = req.params.id as string;
      const result = await classroomService.getClassroomMembers(actor.id, actor.roles, classId);
      return res.status(200).json({
        success: true,
        data: result,
      });
    } catch (error) {
      return next(error);
    }
  }

  async removeMember(req: Request, res: Response, next: NextFunction) {
    try {
      const actor = requireActor(req);
      const classId = req.params.id as string;
      const studentId = req.params.studentId as string;
      const result = await classroomService.removeMember(
        actor.id,
        actor.roles,
        classId,
        studentId,
        req.ip,
        req.get('user-agent')
      );
      return res.status(200).json(result);
    } catch (error) {
      return next(error);
    }
  }

  async getClassroomAnalytics(req: Request, res: Response, next: NextFunction) {
    try {
      const actor = requireActor(req);
      const classId = req.params.id as string;
      const result = await classroomService.getClassroomAnalytics(actor.id, actor.roles, classId);
      return res.status(200).json({
        success: true,
        data: result,
      });
    } catch (error) {
      return next(error);
    }
  }

  async getStudentClassroomProgress(req: Request, res: Response, next: NextFunction) {
    try {
      const actor = requireActor(req);
      const classId = req.params.id as string;
      const studentId = req.params.studentId as string;
      const result = await classroomService.getStudentClassroomProgress(
        actor.id,
        actor.roles,
        classId,
        studentId
      );
      return res.status(200).json({
        success: true,
        data: result,
      });
    } catch (error) {
      return next(error);
    }
  }

  async createAssignment(req: Request, res: Response, next: NextFunction) {
    try {
      const actor = requireActor(req);
      const classId = req.params.id as string;
      const assignment = await classroomService.createAssignment(
        actor.id,
        classId,
        req.body,
        actor.roles,
        req.ip,
        req.get('user-agent')
      );
      return res.status(201).json({
        success: true,
        message: '作業指派成功',
        data: { assignment },
      });
    } catch (error) {
      return next(error);
    }
  }

  async listAssignments(req: Request, res: Response, next: NextFunction) {
    try {
      const actor = requireActor(req);
      const classId = req.params.id as string;
      const assignments = await classroomService.listAssignments(
        actor.id,
        classId,
        actor.roles
      );
      return res.status(200).json({
        success: true,
        data: { assignments },
      });
    } catch (error) {
      return next(error);
    }
  }

  async deleteAssignment(req: Request, res: Response, next: NextFunction) {
    try {
      const actor = requireActor(req);
      const classId = req.params.id as string;
      const assignmentId = req.params.assignmentId as string;
      const result = await classroomService.deleteAssignment(
        actor.id,
        classId,
        assignmentId,
        actor.roles,
        req.ip,
        req.get('user-agent')
      );
      return res.status(200).json(result);
    } catch (error) {
      return next(error);
    }
  }

  async getAssignmentSubmissions(req: Request, res: Response, next: NextFunction) {
    try {
      const actor = requireActor(req);
      const classId = req.params.id as string;
      const assignmentId = req.params.assignmentId as string;
      const result = await classroomService.getAssignmentSubmissions(
        actor.id,
        actor.roles,
        classId,
        assignmentId
      );
      return res.status(200).json({
        success: true,
        data: result,
      });
    } catch (error) {
      return next(error);
    }
  }

  async getClassroomHotspots(req: Request, res: Response, next: NextFunction) {
    try {
      const actor = requireActor(req);
      const classId = req.params.id as string;
      const result = await classroomService.getClassroomHotspots(actor.id, actor.roles, classId);
      return res.status(200).json({
        success: true,
        data: result,
      });
    } catch (error) {
      return next(error);
    }
  }

  async updateClassroom(req: Request, res: Response, next: NextFunction) {
    try {
      const actor = requireActor(req);
      const classId = req.params.id as string;
      const classroom = await classroomService.updateClassroom(
        actor.id,
        actor.roles,
        classId,
        req.body,
        req.ip,
        req.get('user-agent')
      );
      return res.status(200).json({
        success: true,
        message: '班級資料已更新',
        data: { classroom },
      });
    } catch (error) {
      return next(error);
    }
  }

  async deleteOrArchiveClassroom(req: Request, res: Response, next: NextFunction) {
    try {
      const actor = requireActor(req);
      const classId = req.params.id as string;
      const result = await classroomService.deleteOrArchiveClassroom(
        actor.id,
        actor.roles,
        classId,
        req.ip,
        req.get('user-agent')
      );
      return res.status(200).json({
        success: true,
        ...result,
      });
    } catch (error) {
      return next(error);
    }
  }

  async exportRoster(req: Request, res: Response, next: NextFunction) {
    try {
      const actor = requireActor(req);
      const classId = req.params.id as string;
      const format = String(req.query.format || 'xlsx').toLowerCase() === 'csv' ? 'csv' : 'xlsx';
      const data = await classroomService.getClassroomMembers(actor.id, actor.roles, classId);
      const today = new Date().toISOString().slice(0, 10);
      const table = {
        title: `${data.class.name} — 班級學生名冊`,
        subtitle: `邀請碼：${data.class.joinCode} · 學生數：${data.members.length} 人 · 匯出日期 ${today}`,
        sheetName: '班級名單',
        headers: ['座號', '學生姓名', '電子郵件', '加入時間'],
        rows: data.members.map((m) => [
          m.seatNumber || '-',
          m.displayName,
          m.email,
          new Date(m.joinedAt).toISOString(),
        ]),
      };
      const fileName = `${data.class.name}_班級名單_${today}.${format}`.replace(/[\\/:*?"<>|]/g, '_');
      const buf = format === 'csv' ? buildTableCsvBuffer(table) : buildTableXlsxBuffer(table);
      const mime =
        format === 'csv'
          ? 'text/csv; charset=utf-8'
          : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
      res.setHeader('Content-Type', mime);
      res.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(fileName)}`);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      return res.status(200).send(buf);
    } catch (error) {
      return next(error);
    }
  }

  async exportClassroomAnalytics(req: Request, res: Response, next: NextFunction) {
    try {
      const actor = requireActor(req);
      const classId = req.params.id as string;
      const rawFmt = String(req.query.format || 'xlsx').toLowerCase();
      const format = rawFmt === 'csv' ? 'csv' : rawFmt === 'pdf' ? 'pdf' : 'xlsx';
      const stats = await classroomService.getClassroomAnalytics(actor.id, actor.roles, classId);
      const today = new Date().toISOString().slice(0, 10);
      const table = {
        title: `${stats.className} — 班級學習統計報表`,
        subtitle: `檢定科目：${stats.certificationName} · 匯出日期 ${today}`,
        sheetName: '學習統計',
        headers: ['指標項目', '統計數值'],
        rows: [
          ['班級名稱', stats.className],
          ['班級總人數', stats.totalStudents],
          ['模考總作答次數', stats.examStats.totalExamsTaken],
          ['模考通過次數', stats.examStats.passedExamsCount],
          ['模考及格率 (%)', stats.examStats.passRate],
          ['平均分數', stats.examStats.averageScore ?? '尚無資料'],
          ['最高分數', stats.examStats.highestScore ?? '尚無資料'],
          ['最低分數', stats.examStats.lowestScore ?? '尚無資料'],
          ['平均術科完成步驟 (版本A)', stats.practicalStats.averageCompletedStepsVA],
          ['平均術科完成步驟 (版本B)', stats.practicalStats.averageCompletedStepsVB],
          ['尚未掌握錯題數', stats.wrongQuestionStats.totalUnresolved],
          ['已精熟錯題數', stats.wrongQuestionStats.totalMastered],
        ],
      };
      const fileName = `${stats.className}_學習統計_${today}.${format}`.replace(/[\\/:*?"<>|]/g, '_');
      const buf =
        format === 'csv'
          ? buildTableCsvBuffer(table)
          : format === 'pdf'
            ? await buildTablePdfBuffer(table)
            : buildTableXlsxBuffer(table);
      const mime =
        format === 'csv'
          ? 'text/csv; charset=utf-8'
          : format === 'pdf'
            ? 'application/pdf'
            : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
      res.setHeader('Content-Type', mime);
      res.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(fileName)}`);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      return res.status(200).send(buf);
    } catch (error) {
      return next(error);
    }
  }
}

export const classroomController = new ClassroomController();
