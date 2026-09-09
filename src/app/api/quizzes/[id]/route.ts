import { NextResponse } from "next/server";
import { z } from "zod";
import { repository } from "@/lib/db/repository";
import { getCurrentUser } from "@/lib/auth/session";
import { isSameOriginRequest, csrfRejectedResponse } from "@/lib/csrf";
import { withRateLimit } from "@/lib/api-middleware";
import { RATE_LIMIT_PRESETS } from "@/lib/rate-limit";

type Ctx = { params: Promise<{ id: string }> };

const patchSchema = z.object({
  title: z.string().min(1).max(200).optional(),
  timeLimitMinutes: z.number().int().min(1).max(180).nullable().optional(),
  maxAttempts: z.number().int().min(1).max(10).optional(),
  passScore: z.number().int().min(0).max(100).optional(),
});

/**
 * GET /api/quizzes/[id] — quiz for taking.
 * Students (enrolled): questions WITHOUT correct answers + attempt state.
 * Owners (mentor/admin): full key + all metadata.
 */
async function getQuizHandler(_req: Request, { params }: Ctx) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "احراز هویت نشده." }, { status: 401 });
  }
  const { id } = await params;
  const quiz = await repository.findQuizById(id);
  if (!quiz) {
    return NextResponse.json({ error: "آزمون یافت نشد." }, { status: 404 });
  }

  const lesson = await repository.findLessonById(quiz.lessonId);
  if (!lesson) {
    return NextResponse.json({ error: "درس یافت نشد." }, { status: 404 });
  }
  const course = await repository.findCourseById(lesson.courseId);
  if (!course) {
    return NextResponse.json({ error: "دوره یافت نشد." }, { status: 404 });
  }

  const isOwner = user.role === "ADMIN" || course.mentorId === user.id;
  if (!isOwner) {
    const enrollment = await repository.findEnrollment(user.id, course.id);
    if (!enrollment) {
      return NextResponse.json(
        { error: "برای شرکت در آزمون باید در دوره ثبت‌نام کرده باشید." },
        { status: 403 },
      );
    }
  }

  const attemptsUsed = await repository.countAttempts(quiz.id, user.id);
  const passed = await repository.hasPassedQuiz(quiz.id, user.id);

  if (isOwner) {
    return NextResponse.json({ quiz, attemptsUsed, passed, isOwner: true });
  }

  // Strip the answer key for students.
  const safeQuestions = quiz.questions.map((q) => ({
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
      lessonId: quiz.lessonId,
      courseId: quiz.courseId,
      title: quiz.title,
      timeLimitMinutes: quiz.timeLimitMinutes,
      maxAttempts: quiz.maxAttempts,
      passScore: quiz.passScore,
      questions: safeQuestions,
    },
    attemptsUsed,
    attemptsLeft: Math.max(0, quiz.maxAttempts - attemptsUsed),
    passed,
    isOwner: false,
  });
}

export const GET = withRateLimit(getQuizHandler, RATE_LIMIT_PRESETS.READ, {
  keyPrefix: "quizzes:get",
});

async function patchQuizHandler(req: Request, { params }: Ctx) {
  if (!isSameOriginRequest(req)) {
    return csrfRejectedResponse();
  }
  const user = await getCurrentUser();
  if (!user || (user.role !== "TEACHER" && user.role !== "ADMIN")) {
    return NextResponse.json({ error: "دسترسی غیرمجاز." }, { status: 403 });
  }
  const { id } = await params;
  const quiz = await repository.findQuizById(id);
  if (!quiz) {
    return NextResponse.json({ error: "آزمون یافت نشد." }, { status: 404 });
  }
  const lesson = await repository.findLessonById(quiz.lessonId);
  const course = lesson ? await repository.findCourseById(lesson.courseId) : null;
  if (!course) {
    return NextResponse.json({ error: "دوره یافت نشد." }, { status: 404 });
  }
  if (user.role === "TEACHER" && course.mentorId !== user.id) {
    return NextResponse.json({ error: "شما مدرس این دوره نیستید." }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "بدنه درخواست نامعتبر است." }, { status: 400 });
  }
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return NextResponse.json({ error: first?.message ?? "ورودی نامعتبر." }, { status: 422 });
  }

  const updated = await repository.updateQuiz(id, parsed.data);
  return NextResponse.json({ quiz: updated });
}

export const PATCH = withRateLimit(patchQuizHandler, RATE_LIMIT_PRESETS.API, {
  keyPrefix: "quizzes:patch",
});

async function deleteQuizHandler(req: Request, { params }: Ctx) {
  if (!isSameOriginRequest(req)) {
    return csrfRejectedResponse();
  }
  const user = await getCurrentUser();
  if (!user || (user.role !== "TEACHER" && user.role !== "ADMIN")) {
    return NextResponse.json({ error: "دسترسی غیرمجاز." }, { status: 403 });
  }
  const { id } = await params;
  const quiz = await repository.findQuizById(id);
  if (!quiz) {
    return NextResponse.json({ error: "آزمون یافت نشد." }, { status: 404 });
  }
  const lesson = await repository.findLessonById(quiz.lessonId);
  const course = lesson ? await repository.findCourseById(lesson.courseId) : null;
  if (!course) {
    return NextResponse.json({ error: "دوره یافت نشد." }, { status: 404 });
  }
  if (user.role === "TEACHER" && course.mentorId !== user.id) {
    return NextResponse.json({ error: "شما مدرس این دوره نیستید." }, { status: 403 });
  }

  await repository.deleteQuiz(id);
  return NextResponse.json({ ok: true });
}

export const DELETE = withRateLimit(deleteQuizHandler, RATE_LIMIT_PRESETS.API, {
  keyPrefix: "quizzes:delete",
});
