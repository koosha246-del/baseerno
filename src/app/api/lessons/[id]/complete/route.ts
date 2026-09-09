import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/session";
import { repository } from "@/lib/db/repository";
import { isSameOriginRequest, csrfRejectedResponse } from "@/lib/csrf";
import { publish } from "@/lib/events";
import { withRateLimit } from "@/lib/api-middleware";
import { RATE_LIMIT_PRESETS } from "@/lib/rate-limit";

const schema = z.object({
  courseId: z.string().min(1),
});

/**
 * POST /api/lessons/[id]/complete — mark a lesson done for the current
 * student, recompute the enrollment percentage, and (on the final lesson)
 * fire the `course:completed` event.
 *
 * Enrollment-only: free-preview lessons are completed the same way as the
 * rest — a visitor without an enrollment gets 403 so progress stats stay
 * clean.
 */
async function completeLessonHandler(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  if (!isSameOriginRequest(req)) {
    return csrfRejectedResponse();
  }

  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "احراز هویت نشده." }, { status: 401 });
  }

  const { id: lessonId } = await context.params;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "بدنه درخواست نامعتبر است." }, { status: 400 });
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return NextResponse.json(
      { error: first?.message ?? "ورودی نامعتبر." },
      { status: 422 },
    );
  }
  const courseId = parsed.data.courseId;

  // The lesson must exist and belong to the claimed course — otherwise a
  // crafted body could attribute progress to the wrong course.
  const lesson = await repository.findLessonById(lessonId);
  if (!lesson || lesson.courseId !== courseId) {
    return NextResponse.json({ error: "درس یافت نشد." }, { status: 404 });
  }

  const enrollment = await repository.findEnrollment(user.id, courseId);
  if (!enrollment) {
    return NextResponse.json(
      { error: "برای ثبت پیشرفت باید در دوره ثبت‌نام کرده باشید." },
      { status: 403 },
    );
  }

  // Sequential-lock: on requireSequential courses every earlier published
  // lesson must be done first.
  const locked = await repository.isLessonLocked({
    userId: user.id,
    courseId,
    lessonId,
  });
  if (locked) {
    return NextResponse.json(
      { error: "ابتدا درس‌های قبلی را کامل کنید." },
      { status: 403 },
    );
  }

  // Quiz-as-gate: a lesson with a quiz completes only after passing it
  // (passing via /api/quizzes/[id]/attempt auto-completes, so reaching
  // here without a pass means the student skipped the quiz).
  const quiz = await repository.findQuizByLessonId(lessonId);
  if (quiz) {
    const passed = await repository.hasPassedQuiz(quiz.id, user.id);
    if (!passed) {
      return NextResponse.json(
        { error: "ابتدا در آزمون این درس قبول شوید.", quizId: quiz.id },
        { status: 422 },
      );
    }
  }

  await repository.markLessonComplete({ userId: user.id, lessonId, courseId });
  const { progress, justCompleted } = await repository.recomputeEnrollmentProgress(
    user.id,
    courseId,
  );

  let certificateNumber: string | null = null;
  if (justCompleted) {
    const course = await repository.findCourseById(courseId);
    // Auto-issue: completion now mints the certificate (idempotent upsert
    // on enrollmentId — re-completions never duplicate). Manual issuance
    // via /api/admin/certificates stays for legacy/backfill cases.
    try {
      const certificate = await repository.issueCertificate({
        userId: user.id,
        courseId,
        enrollmentId: enrollment.id,
      });
      certificateNumber = certificate.certificateNumber;
      await publish({
        type: "certificate:issued",
        userId: user.id,
        courseName: course?.title ?? "دوره",
      });
    } catch {
      // Certificate mint must never fail the completion itself — the
      // admin backfill route can re-issue (same upsert key).
      certificateNumber = null;
    }
    await publish({
      type: "course:completed",
      userId: user.id,
      courseId,
      courseName: course?.title ?? "دوره",
    });
  }

  return NextResponse.json({ ok: true, progress, completed: justCompleted, certificateNumber });
}

/** API preset — one call per finished lesson; generous but bounded. */
export const POST = withRateLimit(completeLessonHandler, RATE_LIMIT_PRESETS.API, {
  keyPrefix: "lesson:complete",
});
