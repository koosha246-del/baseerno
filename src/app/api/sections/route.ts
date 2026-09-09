import { NextResponse } from "next/server";
import { z } from "zod";
import { repository } from "@/lib/db/repository";
import { getCurrentUser } from "@/lib/auth/session";
import { isSameOriginRequest, csrfRejectedResponse } from "@/lib/csrf";
import { withRateLimit } from "@/lib/api-middleware";
import { RATE_LIMIT_PRESETS } from "@/lib/rate-limit";

const createSchema = z.object({
  courseId: z.string().min(1),
  title: z.string().min(1, "عنوان فصل الزامی است.").max(200),
  sortOrder: z.number().int().min(0).optional(),
});

async function listSectionsHandler(req: Request) {
  const { searchParams } = new URL(req.url);
  const courseId = searchParams.get("courseId");
  if (!courseId) {
    return NextResponse.json({ error: "courseId الزامی است." }, { status: 400 });
  }
  const sections = await repository.listSections(courseId);
  return NextResponse.json({ sections });
}

/** READ: cheap list, same throttle as lessons list. */
export const GET = withRateLimit(listSectionsHandler, RATE_LIMIT_PRESETS.READ, {
  keyPrefix: "sections:list",
});

async function createSectionHandler(req: Request) {
  if (!isSameOriginRequest(req)) {
    return csrfRejectedResponse();
  }

  const user = await getCurrentUser();
  if (!user || (user.role !== "TEACHER" && user.role !== "ADMIN")) {
    return NextResponse.json({ error: "دسترسی غیرمجاز." }, { status: 403 });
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

  const course = await repository.findCourseById(parsed.data.courseId);
  if (!course) {
    return NextResponse.json({ error: "دوره یافت نشد." }, { status: 404 });
  }
  if (user.role === "TEACHER" && course.mentorId !== user.id) {
    return NextResponse.json({ error: "شما مدرس این دوره نیستید." }, { status: 403 });
  }

  const section = await repository.createSection(parsed.data);
  return NextResponse.json({ section }, { status: 201 });
}

/** API: catalog mutation throttle. */
export const POST = withRateLimit(createSectionHandler, RATE_LIMIT_PRESETS.API, {
  keyPrefix: "sections:create",
});
