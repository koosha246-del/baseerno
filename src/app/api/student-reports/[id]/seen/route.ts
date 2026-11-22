import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { isSameOriginRequest, csrfRejectedResponse } from "@/lib/csrf";
import { withRateLimit } from "@/lib/api-middleware";
import { RATE_LIMIT_PRESETS } from "@/lib/rate-limit";
import {
  markStudentReportSeen,
  buildSeenResponse,
} from "@/lib/useCases/studentReports/studentReport";

type Ctx = { params: Promise<{ id: string }> };

/** PATCH /api/student-reports/[id]/seen — first open by the student. */
async function seenHandler(req: Request, { params }: Ctx) {
  if (!isSameOriginRequest(req)) {
    return csrfRejectedResponse();
  }

  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "احراز هویت نشده." }, { status: 401 });
  }

  const { id } = await params;
  const result = await markStudentReportSeen(id, user.id);
  return buildSeenResponse(result);
}

export const PATCH = withRateLimit(seenHandler, RATE_LIMIT_PRESETS.API, {
  keyPrefix: "student-reports:seen",
});
