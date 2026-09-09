/**
 * Lesson-progress domain — per-lesson completion records and the
 * derived Enrollment.progress percentage.
 *
 * Enrollment.progress is intentionally denormalized (computed here,
 * stored on the enrollment) so course cards and certificate checks
 * never need a join. This module is the ONLY writer of that field.
 */
import { prisma } from "../prisma-client";

/** Mark a lesson complete for a user. Idempotent (re-completing refreshes the timestamp). */
export async function markLessonComplete(input: {
  userId: string;
  lessonId: string;
  courseId: string;
}) {
  return prisma.lessonProgress.upsert({
    where: {
      userId_lessonId: { userId: input.userId, lessonId: input.lessonId },
    },
    create: {
      userId: input.userId,
      lessonId: input.lessonId,
      courseId: input.courseId,
    },
    update: {
      // Re-marking a previously completed (possibly soft-deleted) lesson
      // revives the row instead of creating a duplicate.
      deletedAt: null,
      completedAt: new Date(),
    },
  });
}

/** Completed lesson ids for a user in a course (live rows only). */
export async function listCompletedLessonIds(
  userId: string,
  courseId: string,
): Promise<string[]> {
  const rows = await prisma.lessonProgress.findMany({
    where: { userId, courseId },
    select: { lessonId: true },
  });
  return rows.map((r) => r.lessonId);
}

/**
 * Recompute Enrollment.progress from completed ÷ published lessons.
 * When every published lesson is done, flips the enrollment to COMPLETED
 * and stamps completedAt (once). Returns the new percentage and whether
 * the course was just completed.
 */
export async function recomputeEnrollmentProgress(
  userId: string,
  courseId: string,
): Promise<{ progress: number; justCompleted: boolean }> {
  const [totalLessons, completedLessons, enrollment] = await Promise.all([
    prisma.lesson.count({ where: { courseId, published: true } }),
    prisma.lessonProgress.count({ where: { userId, courseId } }),
    prisma.enrollment.findUnique({ where: { userId_courseId: { userId, courseId } } }),
  ]);

  if (!enrollment) {
    return { progress: 0, justCompleted: false };
  }

  const progress =
    totalLessons === 0 ? 0 : Math.min(100, Math.round((completedLessons / totalLessons) * 100));
  const isComplete = totalLessons > 0 && completedLessons >= totalLessons;

  const wasCompleted = enrollment.status === "COMPLETED";
  const nextStatus = isComplete ? "COMPLETED" : enrollment.status === "COMPLETED" ? "ACTIVE" : enrollment.status;

  if (progress !== enrollment.progress || nextStatus !== enrollment.status) {
    await prisma.enrollment.update({
      where: { id: enrollment.id },
      data: {
        progress,
        status: nextStatus,
        completedAt: isComplete ? (enrollment.completedAt ?? new Date()) : null,
      },
    });
  }

  return { progress, justCompleted: isComplete && !wasCompleted };
}

/**
 * Sequential-lock check for courses with `requireSequential`.
 * A lesson is locked when any earlier published lesson (by sortOrder)
 * is still incomplete. Non-sequential courses never lock.
 */
export async function isLessonLocked(input: {
  userId: string;
  courseId: string;
  lessonId: string;
}): Promise<boolean> {
  const course = await prisma.course.findFirst({ where: { id: input.courseId } });
  if (!course || !course.requireSequential) return false;

  const lessons = await prisma.lesson.findMany({
    where: { courseId: input.courseId, published: true },
    orderBy: { sortOrder: "asc" },
    select: { id: true },
  });
  const idx = lessons.findIndex((l) => l.id === input.lessonId);
  if (idx <= 0) return false; // first lesson (or unknown — caller 404s) is open

  const previousIds = lessons.slice(0, idx).map((l) => l.id);
  const done = await prisma.lessonProgress.count({
    where: { userId: input.userId, lessonId: { in: previousIds } },
  });
  return done < previousIds.length;
}
