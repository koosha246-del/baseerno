import { NextResponse } from "next/server";
import { repository } from "@/lib/db/repository";
import { getCurrentUser } from "@/lib/auth/session";
import { isSameOriginRequest, csrfRejectedResponse } from "@/lib/csrf";
import { withRateLimit } from "@/lib/api-middleware";
import { RATE_LIMIT_PRESETS } from "@/lib/rate-limit";

type Ctx = { params: Promise<{ id: string }> };

/**
 * DELETE /api/report-cards/[id] — revoke one of the caller's share links.
 *
 * Authorization: the student who owns the card, the creator of the link,
 * or an admin. Revoking is idempotent — an already-revoked link stays
 * revoked and still answers 200.
 */
async function deleteHandler(req: Request, { params }: Ctx) {
  if (!isSameOriginRequest(req)) {
    return csrfRejectedResponse();
  }

  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "احراز هویت نشده." }, { status: 401 });
  }

  const { id } = await params;
  const share = await repository.findReportCardShareById(id);
  if (!share) {
    return NextResponse.json({ error: "لینک یافت نشد." }, { status: 404 });
  }

  const allowed =
    user.role === "ADMIN" ||
    share.studentId === user.id ||
    share.createdById === user.id;
  if (!allowed) {
    return NextResponse.json({ error: "دسترسی غیرمجاز." }, { status: 403 });
  }

  if (!share.revokedAt) {
    await repository.revokeReportCardShare(id);
  }

  return NextResponse.json({ ok: true, revoked: true });
}

export const DELETE = withRateLimit(deleteHandler, RATE_LIMIT_PRESETS.SENSITIVE, {
  keyPrefix: "report-cards:revoke",
});
