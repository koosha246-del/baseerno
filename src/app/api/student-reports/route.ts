import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { isSameOriginRequest, csrfRejectedResponse } from "@/lib/csrf";
import { repository } from "@/lib/db/repository";
import { withRateLimit } from "@/lib/api-middleware";
import { RATE_LIMIT_PRESETS } from "@/lib/rate-limit";
import {
  createStudentReport,
  createStudentReportSchema,
  buildStudentReportResponse,
} from "@/lib/useCases/studentReports/studentReport";

/**
 * GET /api/student-reports
 *
 * STUDENT → reports sent to them (DRAFTs are never visible).
 * TEACHER → reports they authored, drafts included.
 * ADMIN  → not supported here; use the admin reports dashboard.
 */
async function listReportsHandler(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "احراز هویت نشده." }, { status: 401 });
  }

  if (user.role === "STUDENT") {
    const reports = await repository.listSentReportsForStudent(user.id);
    return NextResponse.json({ reports });
  }

  if (user.role === "TEACHER") {
    const { searchParams } = new URL(req.url);
    const studentId = searchParams.get("studentId");
    let reports = await repository.listStudentReportsByTeacher(user.id, {
      take: 200,
    });
    if (studentId) {
      reports = reports.filter((report) => report.studentId === studentId);
    }
    return NextResponse.json({ reports });
  }

  return NextResponse.json(
    { error: "این بخش برای مدیران در دسترس نیست." },
    { status: 403 },
  );
}

/** POST /api/student-reports — create a DRAFT (teacher only). */
async function createReportHandler(req: Request) {
  if (!isSameOriginRequest(req)) {
    return csrfRejectedResponse();
  }

  const user = await getCurrentUser();
  if (!user || user.role !== "TEACHER") {
    return NextResponse.json(
      { error: "فقط معلم می‌تواند گزارش کار بنویسد." },
      { status: 403 },
    );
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

  const parsed = createStudentReportSchema.safeParse(body);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return NextResponse.json(
      { error: first?.message ?? "ورودی نامعتبر." },
      { status: 422 },
    );
  }

  const result = await createStudentReport(parsed.data, { teacherId: user.id });
  return buildStudentReportResponse(result);
}

export const GET = withRateLimit(listReportsHandler, RATE_LIMIT_PRESETS.READ, {
  keyPrefix: "student-reports:list",
});

export const POST = withRateLimit(createReportHandler, RATE_LIMIT_PRESETS.API, {
  keyPrefix: "student-reports:create",
});
