import { NextResponse } from "next/server";
import { z } from "zod";
import { repository } from "@/lib/db/repository";
import { getCurrentUser } from "@/lib/auth/session";
import { isSameOriginRequest, csrfRejectedResponse } from "@/lib/csrf";
import { withRateLimit } from "@/lib/api-middleware";
import { RATE_LIMIT_PRESETS } from "@/lib/rate-limit";

const schema = z.object({
  answers: z.array(z.number().int().min(0)).min(1).max(50),
});

type Ctx = { params: Promise<{ id: string }> };

/**
 * POST /api/quizzes/[id]/attempt — submit answers, get score + pass/fail.
 * Enrollment-only; grading happens server-side so the key never leaks.
 * A passing attempt auto-completes the lesson (quiz as completion gate).
 */
async function attemptHandler(req: Request, { params }: Ctx) {
  if (!isSameOriginRequest(req)) {
    return csrfRejectedResponse();
  }

  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "احراز هویت نشده." }, { status: 401 });
  }

  const { id: quizId } = await params;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "بدنه درخواست نامعتبر است." }, { status: 400 });
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return NextResponse.json({ error: first?.message ?? "ورودی نامعتبر." }, { status: 422 });
  }

  const quiz = await repository.findQuizById(quizId);
  if (!quiz) {
    return NextResponse.json({ error: "آزمون یافت نشد." }, { status: 404 });
  }
  const lesson = await repository.findLessonById(quiz.lessonId);
  if (!lesson) {
    return NextResponse.json({ error: "درس یافت نشد." }, { status: 404 });
  }
  const enrollment = await repository.findEnrollment(user.id, lesson.courseId);
  if (!enrollment) {
    return NextResponse.json(
      { error: "برای شرکت در آزمون باید در دوره ثبت‌نام کرده باشید." },
      { status: 403 },
    );
  }

  try {
    const result = await repository.submitAttempt({
      quizId: quiz.id,
      userId: user.id,
      answers: parsed.data.answers,
    });

    // Quiz-as-gate: passing auto-marks the lesson complete so progress,
    // certificates and the celebration banner follow the same path.
    let progress: number | null = null;
    let courseCompleted = false;
    if (result.passed) {
      await repository.markLessonComplete({
        userId: user.id,
        lessonId: lesson.id,
        courseId: lesson.courseId,
      });
      const recomputed = await repository.recomputeEnrollmentProgress(
        user.id,
        lesson.courseId,
      );
      progress = recomputed.progress;
      courseCompleted = recomputed.justCompleted;
    }

    return NextResponse.json({
      ok: true,
      score: result.score,
      passed: result.passed,
      attemptsUsed: result.attemptsUsed,
      attemptsLeft: Math.max(0, result.maxAttempts - result.attemptsUsed),
      progress,
      courseCompleted,
    });
  } catch (err) {
    if (err instanceof Error && err.message === "MAX_ATTEMPTS") {
      return NextResponse.json(
        { error: "سقف تلاش‌های مجاز تمام شده است." },
        { status: 403 },
      );
    }
    if (err instanceof Error && err.message === "BAD_ANSWERS") {
      return NextResponse.json({ error: "پاسخ‌ها معتبر نیستند." }, { status: 422 });
    }
    throw err;
  }
}

/** SENSITIVE: attempts are graded + limited, throttle harder than plain API. */
export const POST = withRateLimit(attemptHandler, RATE_LIMIT_PRESETS.SENSITIVE, {
  keyPrefix: "quizzes:attempt",
});
