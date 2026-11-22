/**
 * Report cards domain — shareable report-card links + the aggregated
 * per-student report card data both the private page and the public
 * share page render.
 */
import { randomBytes } from "node:crypto";
import { prisma } from "../prisma-client";

/* ─── Share links ──────────────────────────────────────────────── */

/** Mint a URL-safe token. 24 bytes → 32 base64url chars, unguessable. */
function newToken(): string {
  return randomBytes(24)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

export async function createReportCardShare(input: {
  studentId: string;
  createdById: string;
  label?: string | null;
  /** Days until the link expires. Null/omitted = no expiry. */
  expiresInDays?: number | null;
}) {
  const expiresAt =
    input.expiresInDays && input.expiresInDays > 0
      ? new Date(Date.now() + input.expiresInDays * 24 * 60 * 60 * 1000)
      : null;

  return prisma.reportCardShare.create({
    data: {
      token: newToken(),
      studentId: input.studentId,
      createdById: input.createdById,
      label: input.label ?? null,
      expiresAt,
    },
  });
}

/** Active share links owned by a student, newest first. */
export async function listReportCardShares(studentId: string) {
  return prisma.reportCardShare.findMany({
    where: { studentId, revokedAt: null },
    orderBy: { createdAt: "desc" },
  });
}

/** A share row by token — includes the owner for the public page. */
export async function findReportCardShareByToken(token: string) {
  return prisma.reportCardShare.findFirst({
    where: { token },
    include: { student: { select: { id: true, name: true } } },
  });
}

export async function findReportCardShareById(id: string) {
  return prisma.reportCardShare.findFirst({ where: { id } });
}

/**
 * Revoke a link. Scoped to the owner (or their teacher) by the caller —
 * this function itself does no authorization.
 */
export async function revokeReportCardShare(id: string) {
  return prisma.reportCardShare.update({
    where: { id },
    data: { revokedAt: new Date() },
  });
}

/** Bump the view counter for a public visit. Best-effort. */
export async function touchReportCardShare(id: string) {
  return prisma.reportCardShare.update({
    where: { id },
    data: { viewCount: { increment: 1 }, lastViewedAt: new Date() },
  });
}

/** True when the share link is still usable (not revoked, not expired). */
export function isReportCardShareActive(share: {
  revokedAt: Date | null;
  expiresAt: Date | null;
  deletedAt?: Date | null;
}): boolean {
  if (share.deletedAt) return false;
  if (share.revokedAt) return false;
  if (share.expiresAt && share.expiresAt.getTime() <= Date.now()) return false;
  return true;
}

/* ─── Report card data ─────────────────────────────────────────── */

export interface ReportCardCourseRow {
  courseId: string;
  courseTitle: string;
  teacherName: string | null;
  progress: number;
  status: string;
  grades: Array<{
    id: string;
    score: number;
    feedback: string | null;
    gradedAt: Date;
  }>;
  /** Mean of this course's grades, or null when ungraded. */
  average: number | null;
}

export interface ReportCardData {
  student: { id: string; name: string };
  courses: ReportCardCourseRow[];
  /** Mean across every recorded grade, or null when there are none. */
  overallAverage: number | null;
  totalGrades: number;
  generatedAt: Date;
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

/**
 * Build the full report card for a student: one row per enrolled course
 * with that course's grades and average, plus the overall average.
 *
 * Uses a single enrollment query with nested grades/course/mentor, so a
 * student with N courses costs one round-trip, not N+1.
 */
export async function buildReportCard(
  studentId: string,
  opts?: { courseId?: string },
): Promise<ReportCardData | null> {
  const student = await prisma.user.findFirst({
    where: { id: studentId, deletedAt: null },
    select: { id: true, name: true },
  });
  if (!student) return null;

  const enrollments = await prisma.enrollment.findMany({
    where: {
      userId: studentId,
      deletedAt: null,
      ...(opts?.courseId ? { courseId: opts.courseId } : {}),
    },
    orderBy: { enrolledAt: "desc" },
    include: {
      course: {
        select: {
          id: true,
          title: true,
          mentor: { select: { name: true } },
        },
      },
      grades: {
        where: { deletedAt: null },
        orderBy: { gradedAt: "asc" },
      },
    },
  });

  const courses: ReportCardCourseRow[] = enrollments.map((e) => {
    const grades = e.grades.map((g) => ({
      id: g.id,
      score: g.score,
      feedback: g.feedback,
      gradedAt: g.gradedAt,
    }));
    const average =
      grades.length === 0
        ? null
        : round1(grades.reduce((s, g) => s + g.score, 0) / grades.length);
    return {
      courseId: e.courseId,
      courseTitle: e.course.title,
      teacherName: e.course.mentor?.name ?? null,
      progress: e.progress,
      status: e.status,
      grades,
      average,
    };
  });

  const allGrades = courses.flatMap((c) => c.grades);
  const overallAverage =
    allGrades.length === 0
      ? null
      : round1(allGrades.reduce((s, g) => s + g.score, 0) / allGrades.length);

  return {
    student,
    courses,
    overallAverage,
    totalGrades: allGrades.length,
    generatedAt: new Date(),
  };
}
