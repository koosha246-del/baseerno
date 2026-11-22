import { NextResponse } from "next/server";
import { z } from "zod";
import { repository } from "@/lib/db/repository";
import { getCurrentUser } from "@/lib/auth/session";
import { isSameOriginRequest, csrfRejectedResponse } from "@/lib/csrf";
import { withRateLimit } from "@/lib/api-middleware";
import { RATE_LIMIT_PRESETS } from "@/lib/rate-limit";
import { publish } from "@/lib/events";

type Ctx = { params: Promise<{ id: string; attemptId: string }> };

const reviewSchema = z.object({
  scores: z
    .array(
      z.object({
        questionId: z.string().min(1),
        points: z.number().int().min(0).max(100),
      }),
    )
    .min(1)
    .max(50),
});

/**
 * POST /api/quizzes/[id]/attempts/[attemptId]/review
 *
 * Teacher (course mentor) or admin awards points for the short-answer
 * questions of a PENDING_REVIEW attempt. Only after this call is the final
 * score written and (when it passes) the lesson completed.
 */
async function reviewHandler(req: Request, { params }: Ctx) {
  if (!isSameOriginRequest(req)) return csrfRejectedResponse();

  const user = await getCurrentUser();
  if (!user || (user.role !== "TEACHER" && user.role !== "ADMIN")) {
    return NextResponse.json({ error: "دسترسی غیرمجاز." }, { status: 403 });
  }

  const { id: quizId, attemptId } = await params;
  const quiz = await repository.findQuizById(quizId);
  if (!quiz) {
    return NextResponse.json({ error: "آزمون یافت نشد." }, { status: 404 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "بدنه درخواست نامعتبر است." }, { status: 400 });
  }
  const parsed = reviewSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "نمرات ارسالی معتبر نیستند." }, { status: 422 });
  }

  try {
    const result = await repository.reviewAttempt({
      attemptId,
      reviewerId: user.id,
      reviewerRole: user.role === "ADMIN" ? "ADMIN" : "TEACHER",
      scores: parsed.data.scores,
    });

    // Final pass → the lesson gate follows the reviewed score, exactly like
    // an auto-graded pass.
    let progress: number | null = null;
    let courseCompleted = false;
    if (result.passed) {
      const lesson = await repository.findLessonById(quiz.lessonId);
      if (lesson) {
        await repository.markLessonComplete({
          userId: result.userId,
          lessonId: lesson.id,
          courseId: lesson.courseId,
        });
        const recomputed = await repository.recomputeEnrollmentProgress(
          result.userId,
          lesson.courseId,
        );
        progress = recomputed.progress;
        courseCompleted = recomputed.justCompleted;
      }
    }

    await publish({
      type: "quiz:reviewed",
      attemptId,
      userId: result.userId,
      courseId: result.courseId,
      courseName: result.courseTitle,
      score: result.score,
      passed: result.passed,
      reviewerId: user.id,
    });

    return NextResponse.json({
      ok: true,
      score: result.score,
      passed: result.passed,
      progress,
      courseCompleted,
    });
  } catch (err) {
    if (err instanceof Error && err.message === "ATTEMPT_NOT_FOUND") {
      return NextResponse.json({ error: "تلاش آزمون یافت نشد." }, { status: 404 });
    }
    if (err instanceof Error && err.message === "NOT_PENDING_REVIEW") {
      return NextResponse.json(
        { error: "این تلاش در انتظار تصحیح نیست." },
        { status: 409 },
      );
    }
    if (err instanceof Error && err.message === "FORBIDDEN") {
      return NextResponse.json(
        { error: "شما مجاز به تصحیح این آزمون نیستید." },
        { status: 403 },
      );
    }
    if (err instanceof Error && err.message === "BAD_MANUAL_SCORES") {
      return NextResponse.json(
        { error: "نمره هر سؤال تشریحی باید کامل و در بازه مجاز باشد." },
        { status: 422 },
      );
    }
    throw err;
  }
}

export const POST = withRateLimit(reviewHandler, RATE_LIMIT_PRESETS.API, {
  keyPrefix: "quizzes:review",
});
