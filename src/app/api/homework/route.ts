import { NextResponse } from "next/server";
import { z } from "zod";
import { repository } from "@/lib/db/repository";
import { getCurrentUser } from "@/lib/auth/session";
import { isSameOriginRequest, csrfRejectedResponse } from "@/lib/csrf";
import { withRateLimit } from "@/lib/api-middleware";
import { RATE_LIMIT_PRESETS } from "@/lib/rate-limit";

const createSchema = z.object({
  courseId: z.string().min(1),
  title: z.string().min(3, "عنوان خیلی کوتاه است.").max(160),
  description: z.string().min(3, "توضیح خیلی کوتاه است.").max(4000),
  dueDate: z.coerce.date().refine((d) => !Number.isNaN(d.getTime()), "تاریخ نامعتبر است."),
});

/**
 * GET /api/homework — role-aware list.
 *  - STUDENT → homework of their enrolled courses (with own submission state)
 *  - TEACHER → homework on courses they mentor (with submission counts)
 *  - ADMIN   → same as teacher view across all courses is adminPanel; here we
 *              return their own (usually none) — admin monitors via other view
 */
async function getHandler() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "احراز هویت نشده." }, { status: 401 });

  if (user.role === "TEACHER") {
    const homework = await repository.listHomeworkForTeacher(user.id);
    return NextResponse.json({ homework });
  }
  if (user.role === "STUDENT") {
    const homework = await repository.listHomeworkForStudent(user.id);
    return NextResponse.json({ homework });
  }
  return NextResponse.json({ homework: [] });
}

/** POST /api/homework — TEACHER creates homework on one of their courses. */
async function postHandler(req: Request) {
  if (!isSameOriginRequest(req)) return csrfRejectedResponse();

  const user = await getCurrentUser();
  if (!user || (user.role !== "TEACHER" && user.role !== "ADMIN")) {
    return NextResponse.json({ error: "فقط معلم می‌تواند تکلیف بسازد." }, { status: 403 });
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

  const course = await repository.findCourseById(parsed.data.courseId);
  if (!course) return NextResponse.json({ error: "دوره یافت نشد." }, { status: 404 });

  // Ownership: a teacher may only post on their own course.
  if (user.role !== "ADMIN" && course.mentorId !== user.id) {
    return NextResponse.json({ error: "شما مدرس این دوره نیستید." }, { status: 403 });
  }

  const homework = await repository.createHomework({
    courseId: parsed.data.courseId,
    title: parsed.data.title,
    description: parsed.data.description,
    dueDate: parsed.data.dueDate,
  });

  return NextResponse.json({ homework }, { status: 201 });
}

export const GET = withRateLimit(getHandler, RATE_LIMIT_PRESETS.API, { keyPrefix: "hw:list" });
export const POST = withRateLimit(postHandler, RATE_LIMIT_PRESETS.SENSITIVE, { keyPrefix: "hw:new" });
