import { NextResponse } from "next/server";
import { z } from "zod";
import { repository } from "@/lib/db/repository";
import { getCurrentUser } from "@/lib/auth/session";
import { isSameOriginRequest, csrfRejectedResponse } from "@/lib/csrf";
import { withRateLimit } from "@/lib/api-middleware";
import { RATE_LIMIT_PRESETS } from "@/lib/rate-limit";

const patchSchema = z.object({
  title: z.string().min(3).max(160).optional(),
  body: z.string().min(5).max(4000).optional(),
  pinned: z.boolean().optional(),
  publishAt: z.coerce.date().optional(),
  expiresAt: z.coerce.date().nullable().optional(),
});

/** PATCH /api/announcements/[id] — ADMIN ONLY (edit / pin / schedule). */
async function patchHandler(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!isSameOriginRequest(req)) return csrfRejectedResponse();

  const user = await getCurrentUser();
  if (!user || user.role !== "ADMIN") {
    return NextResponse.json({ error: "دسترسی غیرمجاز." }, { status: 403 });
  }

  const { id } = await params;
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "بدنه درخواست نامعتبر است." }, { status: 400 });
  }

  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return NextResponse.json({ error: first?.message ?? "ورودی نامعتبر." }, { status: 422 });
  }

  const existing = await repository.findAnnouncement(id);
  if (!existing) return NextResponse.json({ error: "اعلان یافت نشد." }, { status: 404 });

  const announcement = await repository.updateAnnouncement(id, parsed.data);
  return NextResponse.json({ announcement });
}

/** DELETE /api/announcements/[id] — ADMIN ONLY (soft-delete). */
async function deleteHandler(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!isSameOriginRequest(req)) return csrfRejectedResponse();

  const user = await getCurrentUser();
  if (!user || user.role !== "ADMIN") {
    return NextResponse.json({ error: "دسترسی غیرمجاز." }, { status: 403 });
  }

  const { id } = await params;
  const existing = await repository.findAnnouncement(id);
  if (!existing) return NextResponse.json({ error: "اعلان یافت نشد." }, { status: 404 });

  await repository.deleteAnnouncement(id);
  return NextResponse.json({ ok: true });
}

export const PATCH = withRateLimit(patchHandler, RATE_LIMIT_PRESETS.API, { keyPrefix: "ann:patch" });
export const DELETE = withRateLimit(deleteHandler, RATE_LIMIT_PRESETS.API, { keyPrefix: "ann:del" });
