import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { isSameOriginRequest, csrfRejectedResponse } from "@/lib/csrf";
import { withRateLimit } from "@/lib/api-middleware";
import { RATE_LIMIT_PRESETS } from "@/lib/rate-limit";
import {
  sendStudentReport,
  buildSendResponse,
} from "@/lib/useCases/studentReports/studentReport";

type Ctx = { params: Promise<{ id: string }> };

/** POST /api/student-reports/[id]/send — publish a DRAFT to the student. */
async function sendHandler(req: Request, { params }: Ctx) {
  if (!isSameOriginRequest(req)) {
    return csrfRejectedResponse();
  }

  const user = await getCurrentUser();
  if (!user || user.role !== "TEACHER") {
    return NextResponse.json(
      { error: "فقط معلم می‌تواند گزارش را ارسال کند." },
      { status: 403 },
    );
  }

  const { id } = await params;
  const result = await sendStudentReport(id, { teacherId: user.id });
  return buildSendResponse(result);
}

export const POST = withRateLimit(sendHandler, RATE_LIMIT_PRESETS.API, {
  keyPrefix: "student-reports:send",
});
