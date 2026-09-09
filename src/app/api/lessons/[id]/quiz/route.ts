import { NextResponse } from "next/server";
import { repository } from "@/lib/db/repository";
import { getCurrentUser } from "@/lib/auth/session";
import { withRateLimit } from "@/lib/api-middleware";
import { RATE_LIMIT_PRESETS } from "@/lib/rate-limit";

/**
 * GET /api/lessons/[id]/quiz — student-safe quiz payload for the learn
 * player: questions WITHOUT the answer key, plus attempt state.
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

  const attemptsUsed = await repository.countAttempts(quiz.id, user.id);
  const passed = await repository.hasPassedQuiz(quiz.id, user.id);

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
    attemptsLeft: Math.max(0, quiz.maxAttempts - attemptsUsed),
    passed,
  });
}

/** READ with auth + per-lesson lookup — standard read throttle. */
export const GET = withRateLimit(getLessonQuizHandler, RATE_LIMIT_PRESETS.READ, {
  keyPrefix: "lessons:quiz",
});
