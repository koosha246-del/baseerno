import { NextResponse } from "next/server";
import { z } from "zod";
import { repository } from "@/lib/db/repository";
import { getCurrentUser } from "@/lib/auth/session";
import { isSameOriginRequest, csrfRejectedResponse } from "@/lib/csrf";
import { withRateLimit } from "@/lib/api-middleware";
import { RATE_LIMIT_PRESETS } from "@/lib/rate-limit";

/**
 * One answer per question, in question sortOrder:
 *  - choice questions: option index, or -1 when left unanswered (the
 *    timeout auto-submit sends the current draft as-is).
 *  - short_answer questions: the student's written text (B-01).
 */
const answerSchema = z.union([z.number().int().min(-1).max(50), z.string().max(4000)]);

const schema = z.object({
  answers: z.array(answerSchema).min(1).max(50),
});

type Ctx = { params: Promise<{ id: string }> };

/**
 * POST /api/quizzes/[id]/attempt — submit answers, get score/pass state.
 *
 * Quizzes containing short_answer questions are stored as PENDING_REVIEW:
 * the response says so and `passed` stays false until a teacher reviews.
 * Grading is server-side; the answer key never reaches the client.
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

  // Server-side clock + draft storage: the GET that rendered the quiz opens
  // an attempt, so attach it here for BOTH timed and untimed quizzes (an
  // untimed submission must close the same draft, not leave it dangling).
  const openAttempt = await repository.findOpenAttempt(quiz.id, user.id);

  try {
    const result = await repository.submitAttempt({
      quizId: quiz.id,
      userId: user.id,
      answers: parsed.data.answers,
      openAttempt,
    });

    // Quiz-as-gate: only a FINAL pass completes the lesson. A pending
    // manual review never completes it — the teacher's score decides.
    let progress: number | null = null;
    let courseCompleted = false;
    if (result.passed && !result.pendingReview) {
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
      pendingReview: result.pendingReview,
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
    if (err instanceof Error && err.message === "TIME_EXPIRED") {
      return NextResponse.json(
        { error: "زمان آزمون به پایان رسیده است." },
        { status: 409 },
      );
    }
    if (err instanceof Error && err.message === "ATTEMPT_NOT_STARTED") {
      return NextResponse.json(
        { error: "آزمون را از صفحه درس شروع کنید." },
        { status: 409 },
      );
    }
    throw err;
  }
}

/**
 * PATCH /api/quizzes/[id]/attempt — persist draft answers on the open
 * attempt so a refresh or a dropped connection does not lose them (B-11).
 */
async function saveDraftHandler(req: Request, { params }: Ctx) {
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
    return NextResponse.json({ error: "ورودی نامعتبر." }, { status: 422 });
  }

  try {
    await repository.saveAttemptAnswers({
      quizId,
      userId: user.id,
      answers: parsed.data.answers,
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof Error && err.message === "QUIZ_NOT_FOUND") {
      return NextResponse.json({ error: "آزمون یافت نشد." }, { status: 404 });
    }
    if (err instanceof Error && err.message === "NO_OPEN_ATTEMPT") {
      return NextResponse.json(
        { error: "آزمون فعالی برای ذخیره پاسخ وجود ندارد." },
        { status: 409 },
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

export const PATCH = withRateLimit(saveDraftHandler, RATE_LIMIT_PRESETS.API, {
  keyPrefix: "quizzes:draft",
});
