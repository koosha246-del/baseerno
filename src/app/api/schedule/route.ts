import { NextResponse } from "next/server";
import { z } from "zod";
import { repository } from "@/lib/db/repository";
import { getCurrentUser } from "@/lib/auth/session";
import { isSameOriginRequest, csrfRejectedResponse } from "@/lib/csrf";
import { withRateLimit } from "@/lib/api-middleware";
import { RATE_LIMIT_PRESETS } from "@/lib/rate-limit";

const createSchema = z.object({
  courseId: z.string().min(1),
  /** 0=شنبه … 6=جمعه */
  weekday: z.number().int().min(0).max(6),
  startTime: z.string().regex(/^\d{2}:\d{2}$/, "ساعت شروع باید HH:MM باشد."),
  endTime: z.string().regex(/^\d{2}:\d{2}$/, "ساعت پایان باید HH:MM باشد."),
  room: z.string().max(80).optional(),
});

/** GET /api/schedule — weekly slots for the caller's courses. */
async function getHandler() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "احراز هویت نشده." }, { status: 401 });
  const slots = await repository.listSlotsForUser(user.id, user.role);
  return NextResponse.json({ slots });
}

/** POST /api/schedule — TEACHER adds a slot to one of their courses. */
async function postHandler(req: Request) {
  if (!isSameOriginRequest(req)) return csrfRejectedResponse();

  const user = await getCurrentUser();
  if (!user || (user.role !== "TEACHER" && user.role !== "ADMIN")) {
    return NextResponse.json({ error: "فقط معلم می‌تواند برنامه ثبت کند." }, { status: 403 });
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
  if (user.role !== "ADMIN" && course.mentorId !== user.id) {
    return NextResponse.json({ error: "شما مدرس این دوره نیستید." }, { status: 403 });
  }

  if (parsed.data.endTime <= parsed.data.startTime) {
    return NextResponse.json({ error: "ساعت پایان باید بعد از شروع باشد." }, { status: 422 });
  }

  const slot = await repository.createSlot(parsed.data);
  return NextResponse.json({ slot }, { status: 201 });
}

export const GET = withRateLimit(getHandler, RATE_LIMIT_PRESETS.API, { keyPrefix: "sched:list" });
export const POST = withRateLimit(postHandler, RATE_LIMIT_PRESETS.SENSITIVE, { keyPrefix: "sched:new" });
