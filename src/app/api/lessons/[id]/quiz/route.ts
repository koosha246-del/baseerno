import { NextResponse } from "next/server";
import { repository } from "@/lib/db/repository";
import { getCurrentUser } from "@/lib/auth/session";
import { withRateLimit } from "@/lib/api-middleware";
import { RATE_LIMIT_PRESETS } from "@/lib/rate-limit";

/**
 * GET /api/lessons/[id]/quiz — student-safe quiz payload for the learn
 * player: questions WITHOUT the answer key, plus attempt state, the
 * server-authoritative remaining time, saved draft answers and the latest
 * submitted result.
 *
 * Enrollment-only; the answer key never crosses to the client.
 */
async function getLessonQuizHandler(
  _req: Request,
  context: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "احراز هویت نشده." }, { status: 401 });
  }

  const { id: lessonId } = await context.params;
  const lesson = await repository.findLessonById(lessonId);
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

  const quiz = await repository.findQuizByLessonId(lessonId);
  if (!quiz) {
    return NextResponse.json({ quiz: null });
  }

  const passed = await repository.hasPassedQuiz(quiz.id, user.id);

  // Close an abandoned timed attempt before deciding whether a new one may
  // open — otherwise an expired open row would block the next try forever.
  if (!passed) {
    await repository.expireStaleAttempt(quiz.id, user.id, quiz.timeLimitMinutes);
  }

  const attemptsUsed = await repository.countAttempts(quiz.id, user.id);
  const attemptsLeft = Math.max(0, quiz.maxAttempts - attemptsUsed);

  // Server-authoritative clock + draft answers: open (or reuse) the attempt
  // for every quiz, timed or not, while the student still has a try left.
  let secondsLeft: number | null = null;
  let draftAnswers: unknown = null;
  let startedAt: string | null = null;
  if (!passed && attemptsLeft > 0) {
    const attempt = await repository.openAttempt(quiz.id, user.id);
    startedAt = attempt.startedAt.toISOString();
    if (Array.isArray(attempt.answers) && attempt.answers.length > 0) {
      draftAnswers = attempt.answers;
    }
    if (quiz.timeLimitMinutes) {
      const deadline = attempt.startedAt.getTime() + quiz.timeLimitMinutes * 60_000;
      secondsLeft = Math.max(0, Math.round((deadline - Date.now()) / 1000));
    }
  }

  // Result after (re)load — the runner used to lose it on refresh (B-12).
  const lastAttempt = await repository.lastAttemptSummary(quiz.id, user.id);

  const questions = quiz.questions.map((q) => ({
    id: q.id,
    text: q.text,
    type: q.type,
    options: q.options,
    points: q.points,
    sortOrder: q.sortOrder,
  }));

  return NextResponse.json({
    quiz: {
      id: quiz.id,
      title: quiz.title,
      timeLimitMinutes: quiz.timeLimitMinutes,
      maxAttempts: quiz.maxAttempts,
      passScore: quiz.passScore,
      questions,
    },
    attemptsUsed,
    attemptsLeft,
    passed,
    secondsLeft,
    startedAt,
    draftAnswers,
    lastAttempt,
  });
}

/** READ with auth + per-lesson lookup — standard read throttle. */
export const GET = withRateLimit(getLessonQuizHandler, RATE_LIMIT_PRESETS.READ, {
  keyPrefix: "lessons:quiz",
});
