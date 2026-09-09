import { NextResponse } from "next/server";
import { z } from "zod";
import { repository } from "@/lib/db/repository";
import { getCurrentUser } from "@/lib/auth/session";
import { isSameOriginRequest, csrfRejectedResponse } from "@/lib/csrf";
import { withRateLimit } from "@/lib/api-middleware";
import { RATE_LIMIT_PRESETS } from "@/lib/rate-limit";

const patchSchema = z.object({
  title: z.string().min(1).max(200).optional(),
  sortOrder: z.number().int().min(0).optional(),
});

type Ctx = { params: Promise<{ id: string }> };

/** Resolve the section + its course and enforce mentor ownership. */
async function loadOwnedSection(id: string, userId: string, role: string) {
  const section = await repository.findSectionById(id);
  if (!section) return { error: "فصل یافت نشد." as const, status: 404 as const };
  const course = await repository.findCourseById(section.courseId);
  if (!course) return { error: "دوره یافت نشد." as const, status: 404 as const };
  if (role !== "ADMIN" && course.mentorId !== userId) {
    return { error: "شما مدرس این دوره نیستید." as const, status: 403 as const };
  }
  return { section };
}

async function patchSectionHandler(req: Request, { params }: Ctx) {
  if (!isSameOriginRequest(req)) {
    return csrfRejectedResponse();
  }
  const user = await getCurrentUser();
  if (!user || (user.role !== "TEACHER" && user.role !== "ADMIN")) {
    return NextResponse.json({ error: "دسترسی غیرمجاز." }, { status: 403 });
  }
  const { id } = await params;
  const owned = await loadOwnedSection(id, user.id, user.role);
  if ("error" in owned) {
    return NextResponse.json({ error: owned.error }, { status: owned.status });
  }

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

  const section = await repository.updateSection(id, parsed.data);
  return NextResponse.json({ section });
}

export const PATCH = withRateLimit(patchSectionHandler, RATE_LIMIT_PRESETS.API, {
  keyPrefix: "sections:patch",
});

async function deleteSectionHandler(req: Request, { params }: Ctx) {
  if (!isSameOriginRequest(req)) {
    return csrfRejectedResponse();
  }
  const user = await getCurrentUser();
  if (!user || (user.role !== "TEACHER" && user.role !== "ADMIN")) {
    return NextResponse.json({ error: "دسترسی غیرمجاز." }, { status: 403 });
  }
  const { id } = await params;
  const owned = await loadOwnedSection(id, user.id, user.role);
  if ("error" in owned) {
    return NextResponse.json({ error: owned.error }, { status: owned.status });
  }

  await repository.deleteSection(id);
  return NextResponse.json({ ok: true });
}

export const DELETE = withRateLimit(deleteSectionHandler, RATE_LIMIT_PRESETS.API, {
  keyPrefix: "sections:delete",
});
