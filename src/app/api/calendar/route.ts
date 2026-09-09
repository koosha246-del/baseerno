import { NextResponse } from "next/server";
import { z } from "zod";
import { repository } from "@/lib/db/repository";
import { getCurrentUser } from "@/lib/auth/session";
import { isSameOriginRequest, csrfRejectedResponse } from "@/lib/csrf";
import { withRateLimit } from "@/lib/api-middleware";
import { RATE_LIMIT_PRESETS } from "@/lib/rate-limit";

const createSchema = z.object({
  title: z.string().min(2, "عنوان خیلی کوتاه است.").max(200),
  type: z.enum(["exam", "deadline", "event", "holiday"]).default("event"),
  date: z.coerce.date(),
  courseId: z.string().min(1).nullable().optional(),
});

const EVENT_TYPE_LABELS: Record<string, string> = {
  exam: "امتحان",
  deadline: "مهلت",
  event: "رویداد",
  holiday: "تعطیلات",
};

/**
 * GET /api/calendar — upcoming events visible to the caller
 * (global events + events of their courses).
 */
async function getHandler() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "احراز هویت نشده." }, { status: 401 });
  const events = await repository.listUpcomingEvents(user.id, user.role);
  const labeled = events.map((e) => ({ ...e, typeLabel: EVENT_TYPE_LABELS[e.type] ?? e.type }));
  return NextResponse.json({ events: labeled });
}

/**
 * POST /api/calendar — TEACHER adds an event to one of their courses,
 * ADMIN can also create global events (courseId: null).
 */
async function postHandler(req: Request) {
  if (!isSameOriginRequest(req)) return csrfRejectedResponse();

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

  const { courseId } = parsed.data;
  if (courseId) {
    const course = await repository.findCourseById(courseId);
    if (!course) return NextResponse.json({ error: "دوره یافت نشد." }, { status: 404 });
    if (user.role !== "ADMIN" && course.mentorId !== user.id) {
      return NextResponse.json({ error: "شما مدرس این دوره نیستید." }, { status: 403 });
    }
  } else if (user.role !== "ADMIN") {
    return NextResponse.json({ error: "فقط مدیر می‌تواند رویداد سراسری بسازد." }, { status: 403 });
  }

  const event = await repository.createEvent({
    title: parsed.data.title,
    type: parsed.data.type,
    date: parsed.data.date,
    courseId: courseId ?? null,
  });
  return NextResponse.json({ event }, { status: 201 });
}

export const GET = withRateLimit(getHandler, RATE_LIMIT_PRESETS.API, { keyPrefix: "cal:list" });
export const POST = withRateLimit(postHandler, RATE_LIMIT_PRESETS.SENSITIVE, { keyPrefix: "cal:new" });
