import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { isSameOriginRequest, csrfRejectedResponse } from "@/lib/csrf";
import { withRateLimit } from "@/lib/api-middleware";
import { RATE_LIMIT_PRESETS } from "@/lib/rate-limit";
import {
  updateStudentReport,
  updateStudentReportSchema,
  deleteStudentReport,
  buildMutationResponse,
} from "@/lib/useCases/studentReports/studentReport";

type Ctx = { params: Promise<{ id: string }> };

/** PATCH /api/student-reports/[id] — edit a DRAFT (author only). */
async function updateHandler(req: Request, { params }: Ctx) {
  if (!isSameOriginRequest(req)) {
    return csrfRejectedResponse();
  }

  const user = await getCurrentUser();
  if (!user || user.role !== "TEACHER") {
    return NextResponse.json(
      { error: "فقط معلم می‌تواند گزارش را ویرایش کند." },
      { status: 403 },
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: "بدنه درخواست نامعتبر است." },
      { status: 400 },
    );
  }

  const parsed = updateStudentReportSchema.safeParse(body ?? {});
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return NextResponse.json(
      { error: first?.message ?? "ورودی نامعتبر." },
      { status: 422 },
    );
  }

  const { id } = await params;
  const result = await updateStudentReport(id, parsed.data, {
    teacherId: user.id,
  });
  return buildMutationResponse(result);
}

/** DELETE /api/student-reports/[id] — soft-delete (author only). */
async function deleteHandler(req: Request, { params }: Ctx) {
  if (!isSameOriginRequest(req)) {
    return csrfRejectedResponse();
  }

  const user = await getCurrentUser();
  if (!user || user.role !== "TEACHER") {
    return NextResponse.json(
      { error: "فقط معلم می‌تواند گزارش را حذف کند." },
      { status: 403 },
    );
  }

  const { id } = await params;
  const result = await deleteStudentReport(id, { teacherId: user.id });
  return buildMutationResponse(result);
}

export const PATCH = withRateLimit(updateHandler, RATE_LIMIT_PRESETS.API, {
  keyPrefix: "student-reports:update",
});

export const DELETE = withRateLimit(deleteHandler, RATE_LIMIT_PRESETS.API, {
  keyPrefix: "student-reports:delete",
});
