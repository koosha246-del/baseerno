/**
 * Student reports domain — teacher-authored termly progress reports
 * (گزارش کار دوره‌ای).
 *
 * Lifecycle: DRAFT (teacher-only) → SENT (visible to the student) →
 * optional seenAt once the student opens it. Teachers may only write
 * reports for students they are assigned to; that check lives in the
 * use case, not here.
 */
import { prisma } from "../prisma-client";

export interface StudentReportInput {
  teacherId: string;
  studentId: string;
  courseId?: string | null;
  title: string;
  periodStart: Date;
  periodEnd: Date;
  summary: string;
  strengths?: string[];
  focusAreas?: string[];
}

export async function createStudentReport(input: StudentReportInput) {
  return prisma.studentReport.create({
    data: {
      teacherId: input.teacherId,
      studentId: input.studentId,
      courseId: input.courseId ?? null,
      title: input.title,
      periodStart: input.periodStart,
      periodEnd: input.periodEnd,
      summary: input.summary,
      strengths: input.strengths ?? [],
      focusAreas: input.focusAreas ?? [],
      status: "DRAFT",
    },
  });
}

export async function updateStudentReport(
  id: string,
  patch: Partial<{
    title: string;
    courseId: string | null;
    periodStart: Date;
    periodEnd: Date;
    summary: string;
    strengths: string[];
    focusAreas: string[];
  }>,
) {
  return prisma.studentReport.update({ where: { id }, data: patch });
}

export async function findStudentReportById(id: string) {
  return prisma.studentReport.findFirst({ where: { id } });
}

/** Reports authored by a teacher, newest first, with the student's name. */
export async function listStudentReportsByTeacher(
  teacherId: string,
  opts?: { take?: number; skip?: number },
) {
  return prisma.studentReport.findMany({
    where: { teacherId, deletedAt: null },
    orderBy: { createdAt: "desc" },
    take: opts?.take,
    skip: opts?.skip,
    include: {
      student: { select: { id: true, name: true } },
      course: { select: { id: true, title: true } },
    },
  });
}

export async function countStudentReportsByTeacher(teacherId: string) {
  return prisma.studentReport.count({ where: { teacherId, deletedAt: null } });
}

/**
 * Reports a student has received. Only SENT reports — a DRAFT must never
 * be visible to the student.
 */
export async function listSentReportsForStudent(studentId: string) {
  return prisma.studentReport.findMany({
    where: { studentId, status: "SENT", deletedAt: null },
    orderBy: { sentAt: "desc" },
    include: {
      teacher: { select: { id: true, name: true } },
      course: { select: { id: true, title: true } },
    },
  });
}

/** Mark a report as sent to the student. */
export async function sendStudentReport(id: string) {
  return prisma.studentReport.update({
    where: { id },
    data: { status: "SENT", sentAt: new Date() },
  });
}

/** Stamp the first time the student opens a sent report. */
export async function markStudentReportSeen(id: string) {
  return prisma.studentReport.updateMany({
    where: { id, status: "SENT", seenAt: null },
    data: { seenAt: new Date() },
  });
}

/**
 * Withdraw an already-SENT report.
 *
 * The row stays (history + AuditLog), only the lifecycle status changes so
 * the student stops seeing it. Never hard-delete delivered history (B-15).
 */
export async function withdrawStudentReport(id: string) {
  return prisma.studentReport.update({
    where: { id },
    data: { status: "WITHDRAWN" },
  });
}

export async function softDeleteStudentReport(id: string) {
  return prisma.studentReport.update({
    where: { id },
    data: { deletedAt: new Date() },
  });
}

/** Count reports a student has received but not opened — drives a badge. */
export async function countUnseenReportsForStudent(studentId: string) {
  return prisma.studentReport.count({
    where: { studentId, status: "SENT", seenAt: null, deletedAt: null },
  });
}
