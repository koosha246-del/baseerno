import { NextResponse } from "next/server";
import { repository } from "@/lib/db/repository";
import { getCurrentUser } from "@/lib/auth/session";
import { isSameOriginRequest, csrfRejectedResponse } from "@/lib/csrf";
import { withRateLimit } from "@/lib/api-middleware";
import { RATE_LIMIT_PRESETS } from "@/lib/rate-limit";

/** DELETE /api/calendar/[id] — mentor of the event's course (or admin). */
async function deleteHandler(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!isSameOriginRequest(req)) return csrfRejectedResponse();

  const user = await getCurrentUser();
  if (!user || (user.role !== "TEACHER" && user.role !== "ADMIN")) {
    return NextResponse.json({ error: "دسترسی غیرمجاز." }, { status: 403 });
  }

  const { id } = await params;
  const ok = await repository.deleteEvent(id, user.role === "ADMIN" ? undefined : user.id);
  if (!ok) return NextResponse.json({ error: "رویداد یافت نشد." }, { status: 404 });

  return NextResponse.json({ ok: true });
}

export const DELETE = withRateLimit(deleteHandler, RATE_LIMIT_PRESETS.API, { keyPrefix: "cal:del" });
