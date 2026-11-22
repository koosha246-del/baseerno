import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { isSameOriginRequest, csrfRejectedResponse } from "@/lib/csrf";
import { repository } from "@/lib/db/repository";
import { env } from "@/lib/env";
import { siteConfig } from "@/config/site";
import { withRateLimit } from "@/lib/api-middleware";
import { RATE_LIMIT_PRESETS } from "@/lib/rate-limit";
import {
  createReportCardShare,
  createShareSchema,
  buildShareResponse,
} from "@/lib/useCases/reportCards/createShare";
import { canAccessStudentCard } from "@/lib/useCases/reportCards/access";

/** Absolute origin for links that leave the app (copied / pasted). */
function publicBaseUrl(): string {
  return (env.NEXT_PUBLIC_SITE_URL ?? siteConfig.url).replace(/\/$/, "");
}

function shareUrl(token: string): string {
  return `${publicBaseUrl()}/verify/card/${token}`;
}

/**
 * GET /api/report-cards/share?studentId=...
 *
 * Lists the active (not revoked / not expired) share links for a student.
 * Students may only list their own; teachers only for students on their
 * roster; admins for anyone.
 */
async function listSharesHandler(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "احراز هویت نشده." }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const studentId =
    user.role === "STUDENT" ? user.id : searchParams.get("studentId");

  if (!studentId) {
    return NextResponse.json(
      { error: "شناسه دانشجو الزامی است." },
      { status: 422 },
    );
  }

  const allowed = await canAccessStudentCard(
    { id: user.id, role: user.role },
    studentId,
  );
  if (!allowed) {
    return NextResponse.json({ error: "دسترسی غیرمجاز." }, { status: 403 });
  }

  const rows = await repository.listReportCardShares(studentId);
  const shares = rows
    .filter((share) => repository.isReportCardShareActive(share))
    .map((share) => ({
      id: share.id,
      token: share.token,
      url: shareUrl(share.token),
      label: share.label,
      createdAt: share.createdAt,
      expiresAt: share.expiresAt,
      viewCount: share.viewCount,
      lastViewedAt: share.lastViewedAt,
    }));

  return NextResponse.json({ shares });
}

/**
 * POST /api/report-cards/share
 * Body: { studentId?, label?, expiresInDays? }
 *
 * A student creates a link for their own card; a teacher/admin names the
 * student. The response contains the absolute public URL once.
 */
async function createShareHandler(req: Request) {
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
    return NextResponse.json(
      { error: "بدنه درخواست نامعتبر است." },
      { status: 400 },
    );
  }

  const parsed = createShareSchema.safeParse(body ?? {});
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return NextResponse.json(
      { error: first?.message ?? "ورودی نامعتبر." },
      { status: 422 },
    );
  }

  const result = await createReportCardShare(
    parsed.data,
    { actorId: user.id, actorRole: user.role },
    { baseUrl: publicBaseUrl() },
  );

  return buildShareResponse(result);
}

export const GET = withRateLimit(listSharesHandler, RATE_LIMIT_PRESETS.READ, {
  keyPrefix: "report-cards:share:list",
});

export const POST = withRateLimit(createShareHandler, RATE_LIMIT_PRESETS.API, {
  keyPrefix: "report-cards:share:create",
});
