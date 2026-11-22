import { NextResponse } from "next/server";
import {
  updateGrade,
  deleteGrade,
  updateGradeSchema,
  buildManageGradeResponse,
} from "@/lib/useCases/grades/manageGrade";
import { getCurrentUser } from "@/lib/auth/session";
import { isSameOriginRequest, csrfRejectedResponse } from "@/lib/csrf";
import { withRateLimit } from "@/lib/api-middleware";
import { RATE_LIMIT_PRESETS } from "@/lib/rate-limit";

type Ctx = { params: Promise<{ id: string }> };

/**
 * PATCH /api/grades/[id] — edit a grade's score/feedback (B-05).
 * DELETE /api/grades/[id] — soft-delete a grade.
 *
 * Both are CSRF-protected, role-gated, and authorization is re-checked in the
 * use case (teacher owns the grade + course, or admin per the system policy).
 */

async function patchHandler(req: Request, { params }: Ctx) {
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
  const parsed = updateGradeSchema.safeParse(body);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return NextResponse.json({ error: first?.message ?? "ورودی نامعتبر." }, { status: 422 });
  }

  const { id } = await params;
  const result = await updateGrade(id, parsed.data, {
    actorId: user.id,
    actorRole: user.role === "ADMIN" ? "ADMIN" : "TEACHER",
  });
  return buildManageGradeResponse(result);
}

async function deleteHandler(req: Request, { params }: Ctx) {
  if (!isSameOriginRequest(req)) return csrfRejectedResponse();

  const user = await getCurrentUser();
  if (!user || (user.role !== "TEACHER" && user.role !== "ADMIN")) {
    return NextResponse.json({ error: "دسترسی غیرمجاز." }, { status: 403 });
  }

  const { id } = await params;
  const result = await deleteGrade(id, {
    actorId: user.id,
    actorRole: user.role === "ADMIN" ? "ADMIN" : "TEACHER",
  });
  return buildManageGradeResponse(result);
}

export const PATCH = withRateLimit(patchHandler, RATE_LIMIT_PRESETS.API, {
  keyPrefix: "grades:patch",
});
export const DELETE = withRateLimit(deleteHandler, RATE_LIMIT_PRESETS.SENSITIVE, {
  keyPrefix: "grades:delete",
});
