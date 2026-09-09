import { NextResponse } from "next/server";
import { z } from "zod";
import { repository } from "@/lib/db/repository";
import { getCurrentUser } from "@/lib/auth/session";
import { isSameOriginRequest, csrfRejectedResponse } from "@/lib/csrf";
import { withRateLimit } from "@/lib/api-middleware";
import { RATE_LIMIT_PRESETS } from "@/lib/rate-limit";

const reviewSchema = z.object({
  submissionId: z.string().min(1),
  status: z.enum(["REVIEWED", "NEEDS_REVISION"]),
  feedback: z.string().min(1, "بازخورد را وارد کنید.").max(4000),
});

/** Load a homework and confirm the caller is its mentor (or admin). */
async function assertHomeworkOwnership(homeworkId: string, userId: string, role: string) {
  const homework = await repository.findHomework(homeworkId);
  if (!homework) return { homework: null, forbidden: false as const };
  if (role !== "ADMIN" && homework.course.mentorId !== userId) {
    return { homework, forbidden: true as const };
  }
  return { homework, forbidden: false as const };
}

/**
 * GET /api/homework/[id]/submissions — teacher lists submissions to review.
 */
async function getHandler(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "احراز هویت نشده." }, { status: 401 });
  if (user.role !== "TEACHER" && user.role !== "ADMIN") {
    return NextResponse.json({ error: "دسترسی غیرمجاز." }, { status: 403 });
  }

  const { id } = await params;
  const { forbidden } = await assertHomeworkOwnership(id, user.id, user.role);
  if (forbidden) return NextResponse.json({ error: "شما مدرس این تکلیف نیستید." }, { status: 403 });

  const submissions = await repository.listSubmissionsForHomework(id);
  return NextResponse.json({ submissions });
}

/**
 * POST /api/homework/[id]/submissions — teacher reviews a submission
 * (marks REVIEWED / NEEDS_REVISION + feedback). Ownership enforced by the
 * teacherId-scoped updateMany in the repository.
 */
async function postHandler(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!isSameOriginRequest(req)) return csrfRejectedResponse();

  const user = await getCurrentUser();
  if (!user || (user.role !== "TEACHER" && user.role !== "ADMIN")) {
    return NextResponse.json({ error: "دسترسی غیرمجاز." }, { status: 403 });
  }

  const { id: homeworkId } = await params;
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "بدنه درخواست نامعتبر است." }, { status: 400 });
  }

  const parsed = reviewSchema.safeParse(body);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return NextResponse.json({ error: first?.message ?? "ورودی نامعتبر." }, { status: 422 });
  }

  const ok = await repository.reviewSubmission({
    submissionId: parsed.data.submissionId,
    teacherId: user.role === "ADMIN" ? undefined as unknown as string : user.id,
    status: parsed.data.status,
    feedback: parsed.data.feedback,
  });
  // teacherId scoped update: if the submission isn't under this teacher's
  // homework, reviewSubmission returns false (count === 0).
  if (!ok) return NextResponse.json({ error: "ارسال یافت نشد یا مجاز نیستید." }, { status: 404 });

  return NextResponse.json({ ok: true });
}

export const GET = withRateLimit(getHandler, RATE_LIMIT_PRESETS.API, { keyPrefix: "hw:sub:list" });
export const POST = withRateLimit(postHandler, RATE_LIMIT_PRESETS.API, { keyPrefix: "hw:review" });
