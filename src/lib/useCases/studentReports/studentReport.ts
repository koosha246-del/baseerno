/**
 * UseCase: Teacher composes a termly progress report for a student
 * (گزارش کار دوره‌ای) and sends it.
 *
 * Create → DRAFT (invisible to the student).
 * Send   → SENT + notification + `report:sent` event.
 *
 * Only the authoring teacher may send/edit/delete their own report.
 */

import { z } from "zod";
import { NextResponse } from "next/server";
import { repository } from "@/lib/db/repository";
import { publish } from "@/lib/events";
import { canAccessStudentCard } from "@/lib/useCases/reportCards/access";

const isoDate = z
  .string()
  .min(1)
  .refine((v) => !Number.isNaN(new Date(v).getTime()), "تاریخ نامعتبر است.");

export const createStudentReportSchema = z
  .object({
    studentId: z.string().min(1, "شناسه دانشجو الزامی است."),
    courseId: z.string().min(1).nullable().optional(),
    title: z.string().min(1, "عنوان الزامی است.").max(160),
    periodStart: isoDate,
    periodEnd: isoDate,
    summary: z.string().min(10, "متن گزارش حداقل ۱۰ نویسه باشد.").max(5000),
    strengths: z.array(z.string().max(300)).max(10).optional(),
    focusAreas: z.array(z.string().max(300)).max(10).optional(),
  })
  .refine(
    (v) => new Date(v.periodEnd).getTime() >= new Date(v.periodStart).getTime(),
    { message: "پایان بازه نباید قبل از شروع آن باشد.", path: ["periodEnd"] },
  );

export type CreateStudentReportInput = z.infer<typeof createStudentReportSchema>;

export interface StudentReportContext {
  teacherId: string;
}

export type CreateStudentReportResponse =
  | {
      ok: true;
      report: {
        id: string;
        studentId: string;
        title: string;
        status: string;
      };
    }
  | { ok: false; error: string; status: number };

export async function createStudentReport(
  input: CreateStudentReportInput,
  ctx: StudentReportContext,
): Promise<CreateStudentReportResponse> {
  // RBAC: same roster rule as the report card (assigned student OR enrolled
  // in one of the teacher's courses). The old check only looked at
  // User.teacherId, so a teacher could not write a report for a student
  // taking their course but not "assigned" to them (B-04).
  const student = await repository.findSafeUserById(input.studentId);
  if (!student) {
    return { ok: false, error: "دانشجو یافت نشد.", status: 404 };
  }
  const allowed = await canAccessStudentCard(
    { id: ctx.teacherId, role: "TEACHER" },
    input.studentId,
  );
  if (!allowed) {
    return {
      ok: false,
      error: "این دانشجو به شما اختصاص داده نشده است.",
      status: 403,
    };
  }

  // When a course is named it must belong to the authoring teacher —
  // otherwise a valid roster student could be reported under a foreign course.
  if (input.courseId) {
    const course = await repository.findCourseById(input.courseId);
    if (!course || course.mentorId !== ctx.teacherId) {
      return {
        ok: false,
        error: "دوره انتخاب‌شده متعلق به شما نیست.",
        status: 403,
      };
    }
  }

  const report = await repository.createStudentReport({
    teacherId: ctx.teacherId,
    studentId: input.studentId,
    courseId: input.courseId ?? null,
    title: input.title,
    periodStart: new Date(input.periodStart),
    periodEnd: new Date(input.periodEnd),
    summary: input.summary,
    strengths: input.strengths ?? [],
    focusAreas: input.focusAreas ?? [],
  });

  return {
    ok: true,
    report: {
      id: report.id,
      studentId: report.studentId,
      title: report.title,
      status: report.status,
    },
  };
}

export function buildStudentReportResponse(
  result: CreateStudentReportResponse,
): NextResponse {
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }
  return NextResponse.json({ report: result.report }, { status: 201 });
}

/* ─── Send ─────────────────────────────────────────────────────── */

export type SendStudentReportResponse =
  | { ok: true; sentAt: string }
  | { ok: false; error: string; status: number };

/**
 * Publish a DRAFT report to the student. Idempotent-ish: re-sending an
 * already-sent report is rejected (409) so the student isn't re-notified.
 */
export async function sendStudentReport(
  reportId: string,
  ctx: StudentReportContext,
): Promise<SendStudentReportResponse> {
  const report = await repository.findStudentReportById(reportId);
  if (!report) {
    return { ok: false, error: "گزارش یافت نشد.", status: 404 };
  }
  if (report.teacherId !== ctx.teacherId) {
    return { ok: false, error: "این گزارش متعلق به شما نیست.", status: 403 };
  }
  if (report.status === "SENT") {
    return { ok: false, error: "این گزارش قبلاً ارسال شده است.", status: 409 };
  }

  const sent = await repository.sendStudentReport(reportId);

  await publish({
    type: "report:sent",
    studentId: report.studentId,
    teacherId: ctx.teacherId,
    reportTitle: report.title,
    reportId: report.id,
  });

  return { ok: true, sentAt: (sent.sentAt ?? new Date()).toISOString() };
}

export function buildSendResponse(
  result: SendStudentReportResponse,
): NextResponse {
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }
  return NextResponse.json({ ok: true, sentAt: result.sentAt });
}

/* ─── Update (drafts only) ──────────────────────────────────────── */

export const updateStudentReportSchema = z
  .object({
    title: z.string().min(1, "عنوان الزامی است.").max(160).optional(),
    courseId: z.string().min(1).nullable().optional(),
    periodStart: isoDate.optional(),
    periodEnd: isoDate.optional(),
    summary: z.string().min(10, "متن گزارش حداقل ۱۰ نویسه باشد.").max(5000).optional(),
    strengths: z.array(z.string().max(300)).max(10).optional(),
    focusAreas: z.array(z.string().max(300)).max(10).optional(),
  })
  .refine(
    (v) =>
      !v.periodStart ||
      !v.periodEnd ||
      new Date(v.periodEnd).getTime() >= new Date(v.periodStart).getTime(),
    { message: "پایان بازه نباید قبل از شروع آن باشد.", path: ["periodEnd"] },
  );

export type UpdateStudentReportInput = z.infer<typeof updateStudentReportSchema>;

export type MutationResponse =
  | { ok: true; report?: { id: string; title: string; status: string } }
  | { ok: false; error: string; status: number };

/**
 * Edit a DRAFT. Sent reports are immutable on purpose: the student has
 * already been notified, so silently changing the text would break trust.
 */
export async function updateStudentReport(
  reportId: string,
  input: UpdateStudentReportInput,
  ctx: StudentReportContext,
): Promise<MutationResponse> {
  const report = await repository.findStudentReportById(reportId);
  if (!report) {
    return { ok: false, error: "گزارش یافت نشد.", status: 404 };
  }
  if (report.teacherId !== ctx.teacherId) {
    return { ok: false, error: "این گزارش متعلق به شما نیست.", status: 403 };
  }
  if (report.status !== "DRAFT") {
    return {
      ok: false,
      error: "گزارش ارسال‌شده قابل ویرایش نیست.",
      status: 409,
    };
  }

  const patch: Parameters<typeof repository.updateStudentReport>[1] = {};
  if (input.title !== undefined) patch.title = input.title;
  if (input.courseId !== undefined) patch.courseId = input.courseId;
  if (input.periodStart !== undefined) patch.periodStart = new Date(input.periodStart);
  if (input.periodEnd !== undefined) patch.periodEnd = new Date(input.periodEnd);
  if (input.summary !== undefined) patch.summary = input.summary;
  if (input.strengths !== undefined) patch.strengths = input.strengths;
  if (input.focusAreas !== undefined) patch.focusAreas = input.focusAreas;

  const updated = await repository.updateStudentReport(reportId, patch);
  return {
    ok: true,
    report: { id: updated.id, title: updated.title, status: updated.status },
  };
}

/** Soft-delete a report. The author is the only one who may remove it. */
export async function deleteStudentReport(
  reportId: string,
  ctx: StudentReportContext,
): Promise<MutationResponse> {
  const report = await repository.findStudentReportById(reportId);
  if (!report) {
    return { ok: false, error: "گزارش یافت نشد.", status: 404 };
  }
  if (report.teacherId !== ctx.teacherId) {
    return { ok: false, error: "این گزارش متعلق به شما نیست.", status: 403 };
  }

  // A DRAFT is private and can be discarded. A SENT report is history the
  // student has already received: it is WITHDRAWN (row kept, student sees
  // nothing new, AuditLog records it) instead of being silently deleted
  // (B-15).
  if (report.status === "DRAFT") {
    await repository.softDeleteStudentReport(reportId);
    return { ok: true };
  }

  const withdrawn = await repository.withdrawStudentReport(reportId);
  await publish({
    type: "report:withdrawn",
    reportId,
    studentId: report.studentId,
    teacherId: ctx.teacherId,
    reportTitle: report.title,
  });
  return {
    ok: true,
    report: { id: withdrawn.id, title: withdrawn.title, status: withdrawn.status },
  };
}

export function buildMutationResponse(result: MutationResponse): NextResponse {
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }
  return NextResponse.json({ ok: true, report: result.report });
}

/* ─── Seen (student) ────────────────────────────────────────────── */

/**
 * Stamp the first open of a SENT report. Scoped to the target student;
 * teachers cannot mark a report as seen on the student's behalf.
 */
export async function markStudentReportSeen(
  reportId: string,
  studentId: string,
): Promise<{ ok: true } | { ok: false; error: string; status: number }> {
  const report = await repository.findStudentReportById(reportId);
  if (!report) {
    return { ok: false, error: "گزارش یافت نشد.", status: 404 };
  }
  if (report.studentId !== studentId) {
    return { ok: false, error: "این گزارش برای شما نیست.", status: 403 };
  }
  if (report.status !== "SENT") {
    return { ok: false, error: "این گزارش هنوز ارسال نشده است.", status: 409 };
  }

  await repository.markStudentReportSeen(reportId);
  return { ok: true };
}

export function buildSeenResponse(
  result: { ok: true } | { ok: false; error: string; status: number },
): NextResponse {
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }
  return NextResponse.json({ ok: true });
}
