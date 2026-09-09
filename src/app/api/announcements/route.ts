import { NextResponse } from "next/server";
import { z } from "zod";
import { repository } from "@/lib/db/repository";
import { getCurrentUser } from "@/lib/auth/session";
import { isSameOriginRequest, csrfRejectedResponse } from "@/lib/csrf";
import { withRateLimit } from "@/lib/api-middleware";
import { RATE_LIMIT_PRESETS } from "@/lib/rate-limit";

const createSchema = z.object({
  title: z.string().min(3, "عنوان کوتاه‌تر از ۳ حرف است.").max(160),
  body: z.string().min(5, "متن خیلی کوتاه است.").max(4000),
  pinned: z.boolean().default(false),
  publishAt: z.coerce.date().optional(),
  expiresAt: z.coerce.date().nullable().optional(),
});

/**
 * GET /api/announcements
 *  - any authenticated user → active (published, unexpired) list
 *  - ADMIN with ?all=1      → everything (drafts/expired included)
 */
async function getHandler(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "احراز هویت نشده." }, { status: 401 });

  const wantAll = new URL(req.url).searchParams.get("all") === "1";
  if (wantAll && user.role !== "ADMIN") {
    return NextResponse.json({ error: "دسترسی غیرمجاز." }, { status: 403 });
  }

  const announcements = wantAll
    ? await repository.listAllAnnouncements()
    : await repository.listActiveAnnouncements();

  return NextResponse.json({ announcements });
}

/**
 * POST /api/announcements — ADMIN ONLY. Creates a global announcement.
 */
async function postHandler(req: Request) {
  if (!isSameOriginRequest(req)) return csrfRejectedResponse();

  const user = await getCurrentUser();
  if (!user || user.role !== "ADMIN") {
    return NextResponse.json({ error: "فقط مدیر می‌تواند اعلان عمومی بسازد." }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "بدنه درخواست نامعتبر است." }, { status: 400 });
  }

  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return NextResponse.json({ error: first?.message ?? "ورودی نامعتبر." }, { status: 422 });
  }

  const announcement = await repository.createAnnouncement({
    authorId: user.id,
    ...parsed.data,
  });
  return NextResponse.json({ announcement }, { status: 201 });
}

export const GET = withRateLimit(getHandler, RATE_LIMIT_PRESETS.API, { keyPrefix: "ann:get" });
export const POST = withRateLimit(postHandler, RATE_LIMIT_PRESETS.SENSITIVE, { keyPrefix: "ann:new" });
