import { NextResponse } from "next/server";
import { z } from "zod";
import { repository } from "@/lib/db/repository";
import { getCurrentUser } from "@/lib/auth/session";
import { isSameOriginRequest, csrfRejectedResponse } from "@/lib/csrf";
import { withRateLimit } from "@/lib/api-middleware";
import { RATE_LIMIT_PRESETS } from "@/lib/rate-limit";

const submitSchema = z.object({
  // fileUrl comes from a prior POST /api/upload?folder=homework — the route
  // re-validates nothing about trust: it only stores what the authenticated
  // student uploaded. We constrain shape + size to sane document bounds.
  fileUrl: z.string().url().max(2048),
  fileName: z.string().min(1).max(240),
  fileSize: z.number().int().positive().max(20 * 1024 * 1024),
  fileType: z.string().min(3).max(120),
  comment: z.string().max(2000).optional(),
});

/**
 * POST /api/homework/[id]/submit — a student uploads their homework.
 * The student must be enrolled in the homework's course (server-side check;
 * we never trust a client-supplied course/student pairing).
 */
async function submitHandler(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!isSameOriginRequest(req)) return csrfRejectedResponse();

  const user = await getCurrentUser();
  if (!user || user.role !== "STUDENT") {
    return NextResponse.json({ error: "فقط دانش‌آموز می‌تواند تکلیف ارسال کند." }, { status: 403 });
  }

  const { id } = await params;
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "بدنه درخواست نامعتبر است." }, { status: 400 });
  }

  const parsed = submitSchema.safeParse(body);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return NextResponse.json({ error: first?.message ?? "ورودی نامعتبر." }, { status: 422 });
  }

  const homework = await repository.findHomework(id);
  if (!homework) return NextResponse.json({ error: "تکلیف یافت نشد." }, { status: 404 });

  // Authorization: enrolled in this homework's course.
  const enrolled = await repository.isStudentEnrolledInHomework(id, user.id);
  if (!enrolled) {
    return NextResponse.json({ error: "شما در این دوره ثبت‌نام نکرده‌اید." }, { status: 403 });
  }

  const submission = await repository.upsertSubmission({
    homeworkId: id,
    studentId: user.id,
    fileUrl: parsed.data.fileUrl,
    fileName: parsed.data.fileName,
    fileSize: parsed.data.fileSize,
    fileType: parsed.data.fileType,
    comment: parsed.data.comment,
    dueDate: homework.dueDate,
  });

  return NextResponse.json({ submission }, { status: 201 });
}

/** max=15, burst=4/min — enough for real uploads without abuse. */
export const POST = withRateLimit(submitHandler, {
  windowMs: 60_000,
  max: 15,
  burst: 4,
  burstWindowMs: 15_000,
}, { keyPrefix: "hw:submit" });
