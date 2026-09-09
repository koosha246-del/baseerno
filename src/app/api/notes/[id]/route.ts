import { NextResponse } from "next/server";
import { z } from "zod";
import { repository } from "@/lib/db/repository";
import { getCurrentUser } from "@/lib/auth/session";
import { isSameOriginRequest, csrfRejectedResponse } from "@/lib/csrf";
import { withRateLimit } from "@/lib/api-middleware";
import { RATE_LIMIT_PRESETS } from "@/lib/rate-limit";

const patchSchema = z.object({
  content: z.string().min(2, "متن یادداشت خیلی کوتاه است.").max(4000),
});

/** PATCH /api/notes/[id] — author-scoped edit of a private note. */
async function patchHandler(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!isSameOriginRequest(req)) return csrfRejectedResponse();

  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "احراز هویت نشده." }, { status: 401 });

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

  const ok = await repository.updateNote({ id, teacherId: user.id, content: parsed.data.content });
  if (!ok) return NextResponse.json({ error: "یادداشت یافت نشد." }, { status: 404 });

  const note = await repository.findNoteForTeacher(id, user.id);
  return NextResponse.json({ note });
}

/** DELETE /api/notes/[id] — author-scoped soft-delete. */
async function deleteHandler(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!isSameOriginRequest(req)) return csrfRejectedResponse();

  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "احراز هویت نشده." }, { status: 401 });

  const { id } = await params;
  const ok = await repository.deleteNote(id, user.id);
  if (!ok) return NextResponse.json({ error: "یادداشت یافت نشد." }, { status: 404 });

  return NextResponse.json({ ok: true });
}

export const PATCH = withRateLimit(patchHandler, RATE_LIMIT_PRESETS.API, { keyPrefix: "notes:patch" });
export const DELETE = withRateLimit(deleteHandler, RATE_LIMIT_PRESETS.API, { keyPrefix: "notes:del" });
