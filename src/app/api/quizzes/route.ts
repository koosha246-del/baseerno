import { NextResponse } from "next/server";
import { z } from "zod";
import { repository } from "@/lib/db/repository";
import { getCurrentUser } from "@/lib/auth/session";
import { isSameOriginRequest, csrfRejectedResponse } from "@/lib/csrf";
import { withRateLimit } from "@/lib/api-middleware";
import { RATE_LIMIT_PRESETS } from "@/lib/rate-limit";

const questionSchema = z.object({
  text: z.string().min(1, "متن سؤال الزامی است.").max(2000),
  type: z.enum(["multiple_choice", "true_false", "short_answer"]).default("multiple_choice"),
  options: z.array(z.string().max(500)).max(6).default([]),
  correctIndex: z.number().int().min(0).max(5).default(0),
  /** Reference answer for short_answer — shown to the reviewing teacher. */
  correctText: z.string().max(1000).optional(),
  points: z.number().int().min(1).max(100).default(1),
});

const createSchema = z.object({
  lessonId: z.string().min(1),
  title: z.string().min(1, "عنوان آزمون الزامی است.").max(200),
  timeLimitMinutes: z.number().int().min(1).max(180).nullable().optional(),
  maxAttempts: z.number().int().min(1).max(10).optional(),
  passScore: z.number().int().min(0).max(100).optional(),
  questions: z.array(questionSchema).min(1, "حداقل یک سؤال لازم است.").max(50),
});

async function createQuizHandler(req: Request) {
  if (!isSameOriginRequest(req)) {
    return csrfRejectedResponse();
  }

  const user = await getCurrentUser();
  if (!user || (user.role !== "TEACHER" && user.role !== "ADMIN")) {
    return NextResponse.json({ error: "دسترسی غیرمجاز." }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "بدنه درخواست نامعتبر است." }, { status: 400 });
  }
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return NextResponse.json({ error: first?.message ?? "ورودی نامعتبر." }, { status: 422 });
  }

  const lesson = await repository.findLessonById(parsed.data.lessonId);
  if (!lesson) {
    return NextResponse.json({ error: "درس یافت نشد." }, { status: 404 });
  }
  const course = await repository.findCourseById(lesson.courseId);
  if (!course) {
    return NextResponse.json({ error: "دوره یافت نشد." }, { status: 404 });
  }
  if (user.role === "TEACHER" && course.mentorId !== user.id) {
    return NextResponse.json({ error: "شما مدرس این دوره نیستید." }, { status: 403 });
  }

  // Per-question sanity: choice questions need ≥2 options and a valid key.
  for (const [i, q] of parsed.data.questions.entries()) {
    if (q.type === "short_answer") continue;
    const options = q.type === "true_false" && q.options.length === 0
      ? ["درست", "نادرست"]
      : q.options;
    if (options.length < 2) {
      return NextResponse.json(
        { error: `سؤال ${i + 1}: حداقل دو گزینه لازم است.` },
        { status: 422 },
      );
    }
    if (q.correctIndex >= options.length) {
      return NextResponse.json(
        { error: `سؤال ${i + 1}: گزینه صحیح معتبر نیست.` },
        { status: 422 },
      );
    }
  }

  const questions = parsed.data.questions.map((q) => ({
    ...q,
    options: q.type === "true_false" && q.options.length === 0
      ? ["درست", "نادرست"]
      : q.options,
  }));

  try {
    const quiz = await repository.createQuiz({
      lessonId: lesson.id,
      courseId: course.id,
      title: parsed.data.title,
      timeLimitMinutes: parsed.data.timeLimitMinutes,
      maxAttempts: parsed.data.maxAttempts,
      passScore: parsed.data.passScore,
      questions,
    });
    return NextResponse.json({ quiz }, { status: 201 });
  } catch (err) {
    if (err instanceof Error && err.message === "QUIZ_EXISTS") {
      return NextResponse.json(
        { error: "برای این درس قبلاً آزمون ساخته شده است." },
        { status: 409 },
      );
    }
    throw err;
  }
}

/** API: quiz authoring is a catalog mutation. */
export const POST = withRateLimit(createQuizHandler, RATE_LIMIT_PRESETS.API, {
  keyPrefix: "quizzes:create",
});
