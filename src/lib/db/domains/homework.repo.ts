/**
 * Homework domain — assignments + student submissions.
 *
 * Ownership rule (RBAC is enforced in the API layer, but the query shape
 * here makes correct authorization the path of least resistance):
 *  - A homework belongs to a Course; the owning teacher is Course.mentorId.
 *  - A student may only act on homework of a course they are enrolled in.
 *  - A teacher may only act on homework of courses they mentor.
 */
import { prisma, prismaRaw } from "../prisma-client";
import type { HomeworkStatus } from "@/generated/prisma/enums";

export interface NewHomework {
  courseId: string;
  title: string;
  description: string;
  dueDate: Date;
}

export async function createHomework(input: NewHomework) {
  return prisma.homework.create({
    data: {
      courseId: input.courseId,
      title: input.title,
      description: input.description,
      dueDate: input.dueDate,
    },
  });
}

/** Homework for a course the given TEACHER mentors (mentorId scoped). */
export async function listHomeworkForTeacher(teacherId: string) {
  return prisma.homework.findMany({
    where: { course: { mentorId: teacherId } },
    orderBy: { dueDate: "asc" },
    include: {
      course: { select: { id: true, title: true } },
      _count: { select: { submissions: true } },
    },
  });
}

/** Homework visible to a student = homework of courses they are enrolled in. */
export async function listHomeworkForStudent(studentId: string) {
  return prisma.homework.findMany({
    where: { course: { enrollments: { some: { userId: studentId } } } },
    orderBy: { dueDate: "asc" },
    include: {
      course: {
        select: {
          id: true,
          title: true,
          mentor: { select: { id: true, name: true } },
        },
      },
      submissions: {
        where: { studentId },
        select: { id: true, status: true, submittedAt: true, teacherFeedback: true },
      },
    },
  });
}

/** Single homework with course/mentor — caller must verify access. */
export async function findHomework(id: string) {
  return prisma.homework.findUnique({
    where: { id },
    include: {
      course: {
        select: {
          id: true,
          title: true,
          mentorId: true,
          enrollments: { select: { userId: true } },
        },
      },
    },
  });
}

export async function findSubmission(homeworkId: string, studentId: string) {
  return prisma.homeworkSubmission.findUnique({
    where: { homeworkId_studentId: { homeworkId, studentId } },
  });
}

/**
 * Create or replace a student's submission for a homework (idempotent on the
 * [homeworkId, studentId] unique key). Marked LATE when past the due date.
 */
export async function upsertSubmission(input: {
  homeworkId: string;
  studentId: string;
  fileUrl: string;
  fileName: string;
  fileSize: number;
  fileType: string;
  comment?: string;
  dueDate: Date;
}) {
  const now = new Date();
  const status: HomeworkStatus = now > input.dueDate ? "LATE" : "SUBMITTED";
  return prisma.homeworkSubmission.upsert({
    where: {
      homeworkId_studentId: {
        homeworkId: input.homeworkId,
        studentId: input.studentId,
      },
    },
    create: {
      homeworkId: input.homeworkId,
      studentId: input.studentId,
      fileUrl: input.fileUrl,
      fileName: input.fileName,
      fileSize: input.fileSize,
      fileType: input.fileType,
      comment: input.comment ?? null,
      status,
    },
    update: {
      fileUrl: input.fileUrl,
      fileName: input.fileName,
      fileSize: input.fileSize,
      fileType: input.fileType,
      comment: input.comment ?? null,
      status,
      submittedAt: now,
    },
  });
}

/** Submissions of a homework, joined with student names. */
export async function listSubmissionsForHomework(homeworkId: string) {
  return prisma.homeworkSubmission.findMany({
    where: { homework: { id: homeworkId } },
    include: { student: { select: { id: true, name: true, email: true } } },
    orderBy: { submittedAt: "desc" },
  });
}

/** Pending submissions across all of a teacher's courses (dashboard count). */
export async function countPendingForTeacher(teacherId: string): Promise<number> {
  return prisma.homeworkSubmission.count({
    where: {
      status: { in: ["SUBMITTED", "NEEDS_REVISION", "LATE"] },
      homework: { course: { mentorId: teacherId } },
    },
  });
}

/** Review feedback: mark REVIEWED or NEEDS_REVISION. Caller checks ownership. */
export async function reviewSubmission(input: {
  submissionId: string;
  teacherId: string;
  status: Extract<HomeworkStatus, "REVIEWED" | "NEEDS_REVISION">;
  feedback: string;
}) {
  const res = await prisma.homeworkSubmission.updateMany({
    where: {
      id: input.submissionId,
      status: { not: "REVIEWED" },
      homework: { course: { mentorId: input.teacherId } },
    },
    data: { status: input.status, teacherFeedback: input.feedback, reviewedAt: new Date() },
  });
  return res.count > 0;
}

/**
 * Is `studentId` enrolled in a course mentored by `teacherId`?
 * The "assigned" relation is exactly this — never trust ids from the client.
 */
export async function isStudentAssignedToTeacher(
  teacherId: string,
  studentId: string,
): Promise<boolean> {
  const found = await prisma.enrollment.findFirst({
    where: { userId: studentId, course: { mentorId: teacherId } },
    select: { id: true },
  });
  return Boolean(found);
}

/** Is the student enrolled in the homework's course? */
export async function isStudentEnrolledInHomework(
  homeworkId: string,
  studentId: string,
): Promise<boolean> {
  const found = await prisma.enrollment.findFirst({
    where: { userId: studentId, course: { homework: { some: { id: homeworkId } } } },
    select: { id: true },
  });
  return Boolean(found);
}

/** Admin monitor: recent submissions across all courses. */
export async function listAllRecentSubmissions(limit = 30) {
  return prisma.homeworkSubmission.findMany({
    take: limit,
    orderBy: { submittedAt: "desc" },
    include: {
      student: { select: { id: true, name: true } },
      homework: {
        select: {
          id: true,
          title: true,
          course: { select: { title: true, mentor: { select: { name: true } } } },
        },
      },
    },
  });
}

/** Soft-delete a homework (admin/teacher ownership checked in the API). */
export async function deleteHomework(id: string, mentorId?: string) {
  const where = mentorId
    ? { id, course: { mentorId } }
    : { id };
  const res = await prisma.homework.updateMany({ where, data: { deletedAt: new Date() } });
  return res.count > 0;
}
