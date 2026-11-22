import type { Metadata } from "next";
import Link from "next/link";
import {
  BookOpen,
  CalendarDays,
  Clock,
  GraduationCap,
  ShieldX,
  TrendingUp,
} from "lucide-react";
import { repository } from "@/lib/db/repository";
import { Container } from "@/components/shared/Container";
import { siteConfig } from "@/config/site";
import { formatDate, toPersianDigits } from "@/lib/format";
import { PrintReportCardButton } from "./PrintReportCardButton";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata: Metadata = {
  title: "کارنامه دانش‌آموز",
  description: "کارنامه آموزشی اشتراک‌گذاشته‌شده از سوی آموزشگاه زبان بصیر.",
  // A share token is a capability URL. It must never appear in search
  // results or social previews.
  robots: {
    index: false,
    follow: false,
    nocache: true,
    googleBot: { index: false, follow: false },
  },
};

const STATUS_LABEL: Record<string, string> = {
  ACTIVE: "فعال",
  COMPLETED: "تکمیل‌شده",
  DROPPED: "لغو شده",
};

type PageProps = { params: Promise<{ token: string }> };

export default async function PublicReportCardPage({ params }: PageProps) {
  const { token } = await params;

  let share: Awaited<ReturnType<typeof repository.findReportCardShareByToken>>;
  try {
    share = await repository.findReportCardShareByToken(decodeURIComponent(token));
  } catch {
    return <UnavailableCard reason="db" />;
  }

  if (!share || !repository.isReportCardShareActive(share)) {
    const reason = !share
      ? "not-found"
      : share.revokedAt
        ? "revoked"
        : share.expiresAt && share.expiresAt.getTime() <= Date.now()
          ? "expired"
          : "not-found";
    return <UnavailableCard reason={reason} />;
  }

  let card: Awaited<ReturnType<typeof repository.buildReportCard>>;
  try {
    card = await repository.buildReportCard(share.studentId);
  } catch {
    return <UnavailableCard reason="db" />;
  }
  if (!card) return <UnavailableCard reason="not-found" />;

  // Best-effort view counter — never let analytics break the page.
  await repository.touchReportCardShare(share.id).catch(() => undefined);

  return (
    <main className="bg-surface-muted pb-20 pt-[calc(var(--header-h)+2rem)] print:bg-white print:pt-0">
      <Container width="page">
        <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-brand-gradient text-white shadow-soft">
              <GraduationCap className="size-6" />
            </span>
            <div>
              <p className="text-xs font-bold text-blue-700">{siteConfig.name}</p>
              <h1 className="font-display text-2xl font-extrabold text-ink-900">
                کارنامه آموزشی
              </h1>
              <p className="mt-1 text-sm text-fg-secondary">
                {card.student.name}
                {share.label ? ` — ${share.label}` : ""}
              </p>
            </div>
          </div>
          <div className="flex flex-col items-end gap-2 print:hidden">
            <PrintReportCardButton />
            <span className="flex items-center gap-1 text-[0.7rem] text-fg-muted">
              <Clock className="size-3.5" />
              {formatDate(card.generatedAt, "datetime")}
            </span>
          </div>
        </div>

        <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-ink-900/10 bg-white p-5 shadow-soft">
            <div className="flex items-center gap-2 text-xs font-bold text-fg-secondary">
              <TrendingUp className="size-4 text-blue-600" />
              میانگین کل
            </div>
            <p className="mt-2 font-display text-3xl font-extrabold text-ink-900">
              {card.overallAverage === null
                ? "—"
                : `${toPersianDigits(card.overallAverage)} / ۲۰`}
            </p>
          </div>
          <div className="rounded-2xl border border-ink-900/10 bg-white p-5 shadow-soft">
            <div className="flex items-center gap-2 text-xs font-bold text-fg-secondary">
              <BookOpen className="size-4 text-emerald-600" />
              دوره‌ها
            </div>
            <p className="mt-2 font-display text-3xl font-extrabold text-ink-900">
              {toPersianDigits(card.courses.length)}
            </p>
          </div>
          <div className="rounded-2xl border border-ink-900/10 bg-white p-5 shadow-soft">
            <div className="flex items-center gap-2 text-xs font-bold text-fg-secondary">
              <CalendarDays className="size-4 text-amber-600" />
              نمرات ثبت‌شده
            </div>
            <p className="mt-2 font-display text-3xl font-extrabold text-ink-900">
              {toPersianDigits(card.totalGrades)}
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-4">
          {card.courses.map((course) => (
            <section
              key={course.courseId}
              className="overflow-hidden rounded-2xl border border-ink-900/10 bg-white shadow-soft"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ink-900/10 px-5 py-4">
                <div>
                  <h2 className="font-bold text-ink-900">{course.courseTitle}</h2>
                  <p className="mt-0.5 text-xs text-fg-secondary">
                    مدرس: {course.teacherName ?? "—"} · وضعیت:{" "}
                    {STATUS_LABEL[course.status] ?? course.status}
                  </p>
                </div>
                <div className="flex items-center gap-4">
                  <div className="text-right">
                    <p className="text-[0.65rem] text-fg-muted">پیشرفت</p>
                    <p className="text-sm font-bold text-ink-900">
                      {toPersianDigits(course.progress)}٪
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-[0.65rem] text-fg-muted">میانگین دوره</p>
                    <p className="text-sm font-extrabold text-blue-700">
                      {course.average === null
                        ? "—"
                        : `${toPersianDigits(course.average)} / ۲۰`}
                    </p>
                  </div>
                </div>
              </div>

              {course.grades.length === 0 ? (
                <p className="px-5 py-4 text-sm text-fg-secondary">
                  برای این دوره هنوز نمره‌ای ثبت نشده است.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-ink-900/10 text-xs text-fg-secondary">
                        <th className="px-5 py-3 text-right font-medium">نمره</th>
                        <th className="px-5 py-3 text-right font-medium">بازخورد</th>
                        <th className="px-5 py-3 text-right font-medium">تاریخ</th>
                      </tr>
                    </thead>
                    <tbody>
                      {course.grades.map((grade) => (
                        <tr
                          key={grade.id}
                          className="border-b border-ink-900/5 last:border-0"
                        >
                          <td className="px-5 py-3">
                            <span
                              className={
                                grade.score >= 16
                                  ? "rounded-full bg-emerald-500/10 px-3 py-1 text-sm font-extrabold text-emerald-700"
                                  : grade.score >= 12
                                    ? "rounded-full bg-amber-400/25 px-3 py-1 text-sm font-extrabold text-[#9a6a00]"
                                    : "rounded-full bg-red-500/10 px-3 py-1 text-sm font-extrabold text-red-600"
                              }
                            >
                              {toPersianDigits(grade.score)} / ۲۰
                            </span>
                          </td>
                          <td className="max-w-[420px] px-5 py-3 text-fg-secondary">
                            {grade.feedback ?? "—"}
                          </td>
                          <td className="px-5 py-3 text-xs text-fg-muted">
                            {formatDate(grade.gradedAt)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          ))}

          {card.courses.length === 0 ? (
            <div className="rounded-2xl border border-ink-900/10 bg-white p-10 text-center text-fg-secondary">
              هنوز دوره‌ای برای این دانش‌آموز ثبت نشده است.
            </div>
          ) : null}
        </div>

        <p className="mt-6 text-center text-xs leading-6 text-fg-muted print:hidden">
          این صفحه یک لینک اختصاصی و قابل ابطال است. در صورت نیاز، از صفحه
          نمرات آن را لغو کنید.
        </p>
      </Container>
    </main>
  );
}

function UnavailableCard({ reason }: { reason: string }) {
  const copy =
    reason === "expired"
      ? "مهلت استفاده از این لینک به پایان رسیده است."
      : reason === "revoked"
        ? "این لینک توسط صاحب کارنامه لغو شده است."
        : reason === "db"
          ? "در حال حاضر امکان نمایش کارنامه وجود ندارد. لطفاً بعداً دوباره تلاش کنید."
          : "این لینک معتبر نیست یا کارنامه‌ای برای آن یافت نشد.";

  return (
    <main className="bg-surface-muted pb-20 pt-[calc(var(--header-h)+2rem)]">
      <Container width="narrow">
        <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-6 sm:p-8">
          <div className="flex items-start gap-3">
            <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-amber-100 text-amber-700">
              <ShieldX className="size-7" />
            </span>
            <div>
              <h1 className="text-xl font-bold text-amber-900">
                کارنامه در دسترس نیست
              </h1>
              <p className="mt-1 text-sm leading-6 text-amber-800/80">{copy}</p>
              <Link
                href="/"
                className="mt-4 inline-flex rounded-xl bg-white px-4 py-2 text-sm font-bold text-ink-900 shadow-soft"
              >
                بازگشت به صفحه اصلی
              </Link>
            </div>
          </div>
        </div>
      </Container>
    </main>
  );
}
