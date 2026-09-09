import { NextResponse } from "next/server";
import { z } from "zod";
import { repository } from "@/lib/db/repository";
import { getCurrentUser } from "@/lib/auth/session";
import { isSameOriginRequest, csrfRejectedResponse } from "@/lib/csrf";
import { withRateLimit } from "@/lib/api-middleware";
import { RATE_LIMIT_PRESETS } from "@/lib/rate-limit";

const createSchema = z.object({
  studentId: z.string().min(1),
  content: z.string().min(2, "متن یادداشت خیلی کوتاه است.").max(4000),
});

/**
 * GET /api/notes?studentId=… — a teacher reads their PRIVATE notes about one
 * of their assigned students. Students can never call this for themselves
 * (role gate below); even if a student were assigned, the note query is
 * scoped to `teacherId: user.id`, so a student can only ever see notes THEY
 * authored as a teacher — never notes written about them.
 */
async function getHandler(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "احراز هویت نشده." }, { status: 401 });
  if (user.role !== "TEACHER" && user.role !== "ADMIN") {
    return NextResponse.json({ error: "دسترسی غیرمجاز." }, { status: 403 });
  }

  const studentId = new URL(req.url).searchParams.get("studentId");
  if (!studentId) return NextResponse.json({ error: "studentId الزامی است." }, { status: 400 });

  // Authorization: that student must be assigned to this teacher.
  const assigned = await repository.isStudentAssignedToTeacher(user.id, studentId);
  if (!assigned && user.role !== "ADMIN") {
    return NextResponse.json({ error: "این دانش‌آموز به شما اختصاص نیافته." }, { status: 403 });
  }

  const notes = await repository.listNotesFor(user.id, studentId);
  return NextResponse.json({ notes });
}

/** POST /api/notes — create a private note for an assigned student. */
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

  const assigned = await repository.isStudentAssignedToTeacher(user.id, parsed.data.studentId);
  if (!assigned && user.role !== "ADMIN") {
    return NextResponse.json({ error: "این دانش‌آموز به شما اختصاص نیافته." }, { status: 403 });
  }

  const note = await repository.createNote({
    teacherId: user.id,
    studentId: parsed.data.studentId,
    content: parsed.data.content,
  });
  return NextResponse.json({ note }, { status: 201 });
}

export const GET = withRateLimit(getHandler, RATE_LIMIT_PRESETS.API, { keyPrefix: "notes:list" });
export const POST = withRateLimit(postHandler, RATE_LIMIT_PRESETS.SENSITIVE, { keyPrefix: "notes:new" });
