import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { isSameOriginRequest, csrfRejectedResponse } from "@/lib/csrf";
import { repository } from "@/lib/db/repository";
import { withRateLimit } from "@/lib/api-middleware";
import { RATE_LIMIT_PRESETS } from "@/lib/rate-limit";
import { canAccessStudentCard } from "@/lib/useCases/reportCards/access";

type Ctx = { params: Promise<{ id: string }> };

/**
 * DELETE /api/report-cards/share/[id] — revoke a public link.
 *
 * Revocation is permanent: the token stays in the database for the audit
 * trail but `isReportCardShareActive` rejects it from then on.
 */
async function revokeShareHandler(req: Request, { params }: Ctx) {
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
    share.createdById === user.id ||
    (await canAccessStudentCard(
      { id: user.id, role: user.role },
      share.studentId,
    ));

  if (!allowed) {
    return NextResponse.json({ error: "دسترسی غیرمجاز." }, { status: 403 });
  }

  if (!share.revokedAt) {
    await repository.revokeReportCardShare(share.id);
  }

  return NextResponse.json({ ok: true });
}

export const DELETE = withRateLimit(
  revokeShareHandler,
  RATE_LIMIT_PRESETS.API,
  { keyPrefix: "report-cards:share:revoke" },
);
