import { NextResponse } from "next/server";
import {
  createReportCardShare,
  buildShareResponse,
} from "@/lib/useCases/reportCards/createShare";
import { getCurrentUser } from "@/lib/auth/session";
import { repository } from "@/lib/db/repository";
import { isSameOriginRequest, csrfRejectedResponse } from "@/lib/csrf";
import { withRateLimit } from "@/lib/api-middleware";
import { RATE_LIMIT_PRESETS } from "@/lib/rate-limit";
import { env } from "@/lib/env";
import { siteConfig } from "@/config/site";

/**
 * GET /api/report-cards — the current user's own active share links.
 */
async function getHandler(_req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "احراز هویت نشده." }, { status: 401 });
  }
  const shares = await repository.listReportCardShares(user.id);
  return NextResponse.json({ shares });
}

/**
 * POST /api/report-cards — mint a public link to a report card.
 *
 * A student shares their own; a teacher shares one of their students'.
 * The target is resolved inside the use case (RBAC lives there).
 */
async function postHandler(req: Request) {
  if (!isSameOriginRequest(req)) {
    return csrfRejectedResponse();
  }

  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "احراز هویت نشده." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "بدنه درخواست نامعتبر است." }, { status: 400 });
  }

  const origin =
    env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") || siteConfig.url.replace(/\/$/, "");

  // Reuse the use-case schema by importing it through the module.
  const { createShareSchema } = await import("@/lib/useCases/reportCards/createShare");
  const parsed = createShareSchema.safeParse(body);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return NextResponse.json({ error: first?.message ?? "ورودی نامعتبر." }, { status: 422 });
  }

  const result = await createReportCardShare(
    parsed.data,
    { actorId: user.id, actorRole: user.role },
    { baseUrl: origin },
  );
  return buildShareResponse(result);
}

export const GET = withRateLimit(getHandler, RATE_LIMIT_PRESETS.READ, {
  keyPrefix: "report-cards:list",
});
export const POST = withRateLimit(postHandler, RATE_LIMIT_PRESETS.SENSITIVE, {
  keyPrefix: "report-cards:create",
});
