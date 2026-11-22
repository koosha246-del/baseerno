import { NextResponse } from "next/server";
import { renderToBuffer } from "@react-pdf/renderer";
import { repository } from "@/lib/db/repository";
import { isReportCardShareActive } from "@/lib/db/domains/report-cards.repo";
import { ReportCardPdfDocument } from "@/components/report-cards/ReportCardPdfDocument";
import { withRateLimit } from "@/lib/api-middleware";
import { RATE_LIMIT_PRESETS } from "@/lib/rate-limit";

type Ctx = { params: Promise<{ token: string }> };

/**
 * GET /api/report-cards/pdf/[token] — public PDF of a shared report card.
 *
 * No auth: access is gated by the unguessable share token. A revoked or
 * expired link (or one whose card has no grades) answers 404 so a stale
 * link can't leak anything.
 */
async function pdfHandler(_req: Request, { params }: Ctx) {
  const { token } = await params;

  const share = await repository.findReportCardShareByToken(token);
  if (!share || !isReportCardShareActive(share)) {
    return NextResponse.json({ error: "کارنامه یافت نشد." }, { status: 404 });
  }

  const card = await repository.buildReportCard(share.studentId);
  if (!card || card.totalGrades === 0) {
    return NextResponse.json(
      { error: "هنوز نمره‌ای برای این کارنامه ثبت نشده است." },
      { status: 404 },
    );
  }

  try {
    const buffer = await renderToBuffer(
      ReportCardPdfDocument({
        studentName: card.student.name,
        courses: card.courses.map((c) => ({
          courseTitle: c.courseTitle,
          teacherName: c.teacherName,
          progress: c.progress,
          average: c.average,
          grades: c.grades.map((g) => ({
            score: g.score,
            feedback: g.feedback,
            gradedAt: g.gradedAt.toISOString(),
          })),
        })),
        overallAverage: card.overallAverage,
        totalGrades: card.totalGrades,
        generatedAt: card.generatedAt.toISOString(),
      }),
    );

    const blob = new Blob([new Uint8Array(buffer)], { type: "application/pdf" });
    return new NextResponse(blob, {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Length": String(buffer.byteLength),
        "Content-Disposition": `inline; filename="report-card-${token.slice(0, 8)}.pdf"`,
        "Cache-Control": "private, max-age=300",
      },
    });
  } catch (err) {
    console.error("[GET /api/report-cards/pdf/:token]", err);
    return NextResponse.json({ error: "خطا در تولید PDF" }, { status: 500 });
  }
}

export const GET = withRateLimit(
  pdfHandler,
  { windowMs: 60_000, max: 10, burst: 2, burstWindowMs: 10_000 },
  { keyPrefix: "report-cards:pdf" },
);
