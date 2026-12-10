import type { Response } from "express";
import type { AuthenticatedRequest } from "../auth/auth.middleware.js";
import { muallimService } from "./muallim.service.js";
import { muallimAttendanceService } from "../muallimAttendance/muallimAttendance.service.js";
import { AppError } from "../../utils/AppError.js";
import {
  validateMarkAttendanceInput,
  validatePracticalEvaluationInput,
  validateCreatePracticalSubjectInput,
  validateUpdatePracticalSubjectInput,
  validateCreateSubjectInput,
  validateUpdateSubjectInput,
  validateCreateAchievementInput,
  validateCreatePeriodInput,
  validateUpdatePeriodInput,
} from "./muallim.validators.js";
import { asyncHandler } from "../../utils/asyncHandler.js";

export class MuallimController {
  /**
   * =========================================================================
   * MUALLIM WORKSPACE & CLASSROOM HANDLERS
   * =========================================================================
   */

  /**
   * Get Muallim dashboard overview stats
   */
  getDashboard = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const muallimId = req.user?.id || "";
    const classId = typeof req.query.classId === "string" ? req.query.classId : undefined;
    if (req.user?.role === "SADHR_MUALLIM" && !classId) {
      return res.status(400).json({ success: false, message: "A selected class is required for Sadhr dashboard statistics" });
    }
    const stats = await muallimService.getMuallimDashboardStats(muallimId, classId);

    return res.json({
      success: true,
      data: stats,
    });
  });

  /**
   * Get all classes assigned to the authenticated Muallim
   */
  getAssignedClasses = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const muallimId = req.user?.id || "";
    const classes = await muallimService.getAssignedClasses(muallimId);

    return res.json({
      success: true,
      data: classes,
    });
  });

  /**
   * Get students for a specific class
   */
  getClassStudents = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const classId = String(req.params.classId || "");
    if (!classId) {
      return res.status(400).json({
        success: false,
        message: "Class ID is required",
      });
    }

    const muallimId = req.user?.id || "";
    const userRole = req.user?.role || "";
    const page = req.query.page ? parseInt(req.query.page as string, 10) : undefined;
    const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : undefined;
    const students = await muallimService.getClassStudents(classId, muallimId, page, limit, userRole);

    return res.json({
      success: true,
      count: students.length,
      data: students,
    });
  });

  /**
   * Assign, edit, or clear student roll number
   */
  updateStudentRollNumber = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const studentId = String(req.params.studentId || "");
    const { rollNumber } = req.body;
    const actorId = req.user?.id || "";
    const actorRole = req.user?.role || "";

    const updatedStudent = await muallimService.updateStudentRollNumber(
      studentId,
      rollNumber,
      actorId,
      actorRole
    );

    return res.json({
      success: true,
      message: "Student roll number updated successfully",
      data: updatedStudent,
    });
  });

  /**
   * =========================================================================
   * ATTENDANCE HANDLERS
   * =========================================================================
   */

  /**
   * Mark or update daily attendance for a class
   */
  markAttendance = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const validation = validateMarkAttendanceInput(req.body);
    if (!validation.isValid) {
      return res.status(400).json({
        success: false,
        message: validation.error,
      });
    }

    const markedById = req.user?.id || "teacher-system";
    const result = await muallimService.markClassAttendance(req.body, markedById);

    return res.json({
      success: true,
      message: "Attendance recorded successfully",
      data: result,
    });
  });

  /**
   * Get attendance for a class on a specific date
   */
  getClassAttendance = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const classId = String(req.params.classId);
    const dateStr: string =
      typeof req.query.date === "string"
        ? req.query.date
        : (new Date().toISOString().split("T")[0] as string);

    const attendance = await muallimService.getClassAttendanceByDate(classId, dateStr, req.user?.id || "");

    return res.json({
      success: true,
      date: dateStr,
      data: attendance,
    });
  });

  /**
   * Get attendance history and statistics for a student
   */
  getStudentAttendance = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const studentId = String(req.params.studentId);
    await muallimService.assertStudentAssigned(req.user?.id || "", studentId);
    const startDate = req.query.startDate as string | undefined;
    const endDate = req.query.endDate as string | undefined;

    const result = await muallimService.getStudentAttendance(studentId, startDate, endDate);

    return res.json({
      success: true,
      data: result,
    });
  });

  /**
   * =========================================================================
   * HIFZ / QURAN RECITATION HANDLERS
   * =========================================================================
   */


  /**
   * Get student's Quran recitation history
   */
  getStudentHifzHistory = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const studentId = String(req.params.studentId || "");
    await muallimService.assertStudentAssigned(req.user?.id || "", studentId);
    const limit = req.query.limit ? Number(req.query.limit) : 20;

    const history = await muallimService.getStudentHifzHistory(studentId, limit);

    return res.json({
      success: true,
      count: history.length,
      data: history,
    });
  });

  /**
   * Get student's Hifz summary and statistics
   */
  getStudentHifzSummary = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const studentId = String(req.params.studentId || "");
    await muallimService.assertStudentAssigned(req.user?.id || "", studentId);

    const summary = await muallimService.getStudentHifzSummary(studentId);

    return res.json({
      success: true,
      data: summary,
    });
  });

  /**
   * =========================================================================
   * PRACTICAL & ADAB EVALUATION HANDLERS
   * =========================================================================
   */

  /**
   * Record a new practical evaluation for a student
   */
  recordPracticalEvaluation = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const validation = validatePracticalEvaluationInput(req.body);
    if (!validation.isValid) {
      return res.status(400).json({
        success: false,
        message: validation.error,
      });
    }

    const evaluatedById = req.user?.id || "teacher-system";
    const result = await muallimService.recordEvaluation(req.body, evaluatedById);

    return res.status(201).json({
      success: true,
      message: "Practical & adab evaluation recorded successfully",
      data: result,
    });
  });

  /**
   * Get student's evaluation history
   */
  getStudentEvaluations = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const studentId = String(req.params.studentId || "");
    await muallimService.assertStudentAssigned(req.user?.id || "", studentId);

    const evaluations = await muallimService.getStudentEvaluations(studentId);

    return res.json({
      success: true,
      count: evaluations.length,
      data: evaluations,
    });
  });

  /**
   * Get student's comprehensive practical report
   */
  getStudentPracticalReport = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const studentId = String(req.params.studentId || "");
    await muallimService.assertStudentAssigned(req.user?.id || "", studentId);

    const report = await muallimService.getStudentPracticalReport(studentId);

    return res.json({
      success: true,
      data: report,
    });
  });

  /**
   * =========================================================================
   * PRACTICAL SUBJECT MANAGEMENT HANDLERS (Add, List, Update, Remove)
   * =========================================================================
   */

  /**
   * Add / Register a new practical subject for a class
   */
  addPracticalSubject = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const validation = validateCreatePracticalSubjectInput(req.body);
    if (!validation.isValid) {
      return res.status(400).json({
        success: false,
        message: validation.error,
      });
    }

    const muallimId = req.user?.id || "";
    const practicalSubject = await muallimService.addPracticalSubject(req.body, muallimId);

    return res.status(201).json({
      success: true,
      message: `Practical subject "${practicalSubject.name}" created successfully`,
      data: practicalSubject,
    });
  });

  /**
   * Get all active practical subjects (optionally filtered by class)
   */
  getPracticalSubjects = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const classId = (req.query.classId || req.params.classId) as string | undefined;
    const muallimId = req.user?.id || "";
    const subjects = await muallimService.getPracticalSubjects(classId, muallimId);

    return res.json({
      success: true,
      count: subjects.length,
      data: subjects,
    });
  });

  /**
   * Get single practical subject by ID
   */
  getPracticalSubjectById = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const id = String(req.params.id || "");
    if (!id) {
      return res.status(400).json({
        success: false,
        message: "Practical subject ID is required",
      });
    }

    const muallimId = req.user?.id || "";
    const subject = await muallimService.getPracticalSubjectById(id, muallimId);

    return res.json({
      success: true,
      data: subject,
    });
  });

  /**
   * Update practical subject details
   */
  updatePracticalSubject = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const id = String(req.params.id || "");
    if (!id) {
      return res.status(400).json({
        success: false,
        message: "Practical subject ID is required",
      });
    }

    const validation = validateUpdatePracticalSubjectInput(req.body);
    if (!validation.isValid) {
      return res.status(400).json({
        success: false,
        message: validation.error,
      });
    }

    const muallimId = req.user?.id || "";
    const updated = await muallimService.updatePracticalSubject(id, req.body, muallimId);

    return res.json({
      success: true,
      message: `Practical subject "${updated.name}" updated successfully`,
      data: updated,
    });
  });

  /**
   * Remove / Soft-delete practical subject
   */
  removePracticalSubject = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const id = String(req.params.id || "");
    if (!id) {
      return res.status(400).json({
        success: false,
        message: "Practical subject ID is required",
      });
    }

    const muallimId = req.user?.id || "";
    const result = await muallimService.removePracticalSubject(id, muallimId);

    return res.json({
      success: true,
      message: result.message,
      data: { id: result.deletedId },
    });
  });

  /**
   * =========================================================================
   * ACADEMIC SUBJECT MANAGEMENT HANDLERS (Add, Edit/Update, Remove)
   * =========================================================================
   */

  /**
   * Add / Register a new academic subject for a class
   */
  addSubject = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const validation = validateCreateSubjectInput(req.body);
    if (!validation.isValid) {
      return res.status(400).json({
        success: false,
        message: validation.error,
      });
    }

    const muallimId = req.user?.id || "";
    const subject = await muallimService.addSubject(req.body, muallimId);

    return res.status(201).json({
      success: true,
      message: `Subject "${subject.name}" created successfully`,
      data: subject,
    });
  });

  /**
   * Get all active academic subjects (filtered by class and teacher assignment)
   */
  getSubjects = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const classId = (req.query.classId || req.params.classId) as string | undefined;
    const muallimId = req.user?.id || "";
    const subjects = await muallimService.getSubjects(classId, muallimId);

    return res.json({
      success: true,
      count: subjects.length,
      data: subjects,
    });
  });

  /**
   * Get single academic subject by ID
   */
  getSubjectById = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const id = String(req.params.id || "");
    if (!id) {
      return res.status(400).json({
        success: false,
        message: "Subject ID is required",
      });
    }

    const muallimId = req.user?.id || "";
    const subject = await muallimService.getSubjectById(id, muallimId);

    return res.json({
      success: true,
      data: subject,
    });
  });

  /**
   * Edit / Update academic subject details
   */
  updateSubject = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const id = String(req.params.id || "");
    if (!id) {
      return res.status(400).json({
        success: false,
        message: "Subject ID is required",
      });
    }

    const validation = validateUpdateSubjectInput(req.body);
    if (!validation.isValid) {
      return res.status(400).json({
        success: false,
        message: validation.error,
      });
    }

    const muallimId = req.user?.id || "";
    const updated = await muallimService.updateSubject(id, req.body, muallimId);

    return res.json({
      success: true,
      message: `Subject "${updated.name}" updated successfully`,
      data: updated,
    });
  });

  /**
   * Remove / Soft-delete an academic subject
   */
  removeSubject = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const id = String(req.params.id || "");
    if (!id) {
      return res.status(400).json({
        success: false,
        message: "Subject ID is required",
      });
    }

    const muallimId = req.user?.id || "";
    const result = await muallimService.removeSubject(id, muallimId);

    return res.json({
      success: true,
      message: result.message,
      data: { id: result.deletedId },
    });
  });

  /**
   * =========================================================================
   * AWARDS & ACHIEVEMENTS HANDLERS (Create, Delete/Remove, Query)
   * =========================================================================
   */

  /**
   * Create / Award an achievement or badge to a student
   */
  createAchievement = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const validation = validateCreateAchievementInput(req.body);
    if (!validation.isValid) {
      return res.status(400).json({
        success: false,
        message: validation.error,
      });
    }

    const teacherId = req.user?.id || "teacher-system";
    const achievement = await muallimService.createAchievement(req.body, teacherId);

    return res.status(201).json({
      success: true,
      message: `Achievement "${achievement.title}" awarded to student successfully`,
      data: achievement,
    });
  });

  /**
   * Get all active awards and achievements (optionally filtered by student or class)
   */
  getAchievements = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const studentId = (req.query.studentId || req.params.studentId) as string | undefined;
    const classId = (req.query.classId || req.params.classId) as string | undefined;
    const muallimId = req.user?.id || "";

    const achievements = await muallimService.getAchievements({ studentId, classId, muallimId });

    return res.json({
      success: true,
      count: achievements.length,
      data: achievements,
    });
  });

  /**
   * Get single award / achievement by ID
   */
  getAchievementById = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const id = String(req.params.id || "");
    if (!id) {
      return res.status(400).json({
        success: false,
        message: "Achievement ID is required",
      });
    }

    const muallimId = req.user?.id || "";
    const achievement = await muallimService.getAchievementById(id, muallimId);

    return res.json({
      success: true,
      data: achievement,
    });
  });

  /**
   * Delete / Soft-delete an award or achievement
   */
  deleteAchievement = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const id = String(req.params.id || "");
    if (!id) {
      return res.status(400).json({
        success: false,
        message: "Achievement ID is required",
      });
    }

    const muallimId = req.user?.id || "";
    const result = await muallimService.deleteAchievement(id, muallimId);

    return res.json({
      success: true,
      message: result.message,
      data: { id: result.deletedId },
    });
  });

  /**
   * =========================================================================
   * TIMETABLE & PERIOD MANAGEMENT HANDLERS (Add, Edit/Update, Delete)
   * =========================================================================
   */

  /**
   * Add a new period to a class timetable
   */
  addPeriod = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const validation = validateCreatePeriodInput(req.body);
    if (!validation.isValid) {
      return res.status(400).json({
        success: false,
        message: validation.error,
      });
    }

    const muallimId = req.user?.id || "";
    const period = await muallimService.addPeriod(req.body, muallimId);

    return res.status(201).json({
      success: true,
      message: `Period ${period.periodNumber} (${period.subject}) added to timetable successfully`,
      data: period,
    });
  });

  /**
   * Get all active timetable periods (optionally filtered by class or day)
   */
  getPeriods = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const classId = (req.query.classId || req.params.classId) as string | undefined;
    const day = req.query.day as any;
    const muallimId = req.user?.id || "";

    const periods = await muallimService.getPeriods({ classId, day, muallimId });

    return res.json({
      success: true,
      count: periods.length,
      data: periods,
    });
  });

  /**
   * Get single timetable period by ID
   */
  getPeriodById = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const id = String(req.params.id || "");
    if (!id) {
      return res.status(400).json({
        success: false,
        message: "Period ID is required",
      });
    }

    const muallimId = req.user?.id || "";
    const period = await muallimService.getPeriodById(id, muallimId);

    return res.json({
      success: true,
      data: period,
    });
  });

  /**
   * Edit / Update a timetable period
   */
  updatePeriod = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const id = String(req.params.id || "");
    if (!id) {
      return res.status(400).json({
        success: false,
        message: "Period ID is required",
      });
    }

    const validation = validateUpdatePeriodInput(req.body);
    if (!validation.isValid) {
      return res.status(400).json({
        success: false,
        message: validation.error,
      });
    }

    const muallimId = req.user?.id || "";
    const updated = await muallimService.updatePeriod(id, req.body, muallimId);

    return res.json({
      success: true,
      message: `Period ${updated.periodNumber} (${updated.subject}) updated successfully`,
      data: updated,
    });
  });

  /**
   * Delete / Soft-delete a timetable period
   */
  deletePeriod = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const id = String(req.params.id || "");
    if (!id) {
      return res.status(400).json({
        success: false,
        message: "Period ID is required",
      });
    }

    const muallimId = req.user?.id || "";
    const result = await muallimService.deletePeriod(id, muallimId);

    return res.json({
      success: true,
      message: result.message,
      data: { id: result.deletedId },
    });
  });

  /**
   * =========================================================================
   * PERSONAL MUALLIM ATTENDANCE HANDLERS (READ-ONLY)
   * =========================================================================
   */

  /**
   * GET /api/muallim/my-attendance
   * Personal monthly attendance report for authenticated Muallim
   * Security: strictly uses req.user.id; never client-supplied query/body userId.
   */
  getMyAttendance = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const userId = req.user?.id;
    if (!userId) {
      throw new AppError("Authenticated user required", 401);
    }

    const year = Number(req.query.year) || new Date().getFullYear();
    const month = Number(req.query.month) || (new Date().getMonth() + 1);

    const report = await muallimAttendanceService.getMonthlyReport(year, month, userId);
    const summary = report.summaries[0] || null;

    return res.json({
      success: true,
      data: {
        year: report.year,
        month: report.month,
        monthName: report.monthName,
        daysInMonth: report.daysInMonth,
        markedDatesCount: report.markedDatesCount,
        muallim: summary?.muallim || {
          id: userId,
          name: req.user?.name || "Muallim",
          phone: req.user?.phone || "",
          designation: req.user?.designation || "Muallim",
          assignedClasses: [],
        },
        stats: summary?.stats || {
          totalScheduledShifts: 0,
          presentShifts: 0,
          clShifts: 0,
          dlShifts: 0,
          hplShifts: 0,
          llpShifts: 0,
          holidayShifts: 0,
          notRecordedShifts: 0,
          presentDayEquivalent: 0,
          clDayEquivalent: 0,
          dlDayEquivalent: 0,
          hplDayEquivalent: 0,
          llpDayEquivalent: 0,
          holidayDayEquivalent: 0,
          attendancePercentage: 0,
          cumulativeClShifts: 0,
          cumulativeDlShifts: 0,
          cumulativeHplShifts: 0,
          cumulativeLlpShifts: 0,
          cumulativeClDayEquivalent: 0,
          cumulativeDlDayEquivalent: 0,
          cumulativeHplDayEquivalent: 0,
          cumulativeLlpDayEquivalent: 0,
        },
        dailyRecords: summary?.dailyRecords || [],
      },
    });
  });

  /**
   * GET /api/muallim/my-attendance/export-pdf
   * PDF download for personal monthly attendance report
   */
  exportMyAttendancePdf = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const userId = req.user?.id;
    if (!userId) {
      throw new AppError("Authenticated user required", 401);
    }

    const year = Number(req.query.year) || new Date().getFullYear();
    const month = Number(req.query.month) || (new Date().getMonth() + 1);

    const pdfBuffer = await muallimAttendanceService.exportMonthlyPdf(year, month, userId);

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="My_Attendance_${year}_${month}.pdf"`
    );
    return res.send(pdfBuffer);
  });
}

export const muallimController = new MuallimController();




