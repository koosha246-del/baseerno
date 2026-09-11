import Link from "next/link";
import { notFound } from "next/navigation";
import { ShieldCheck, ShieldX } from "lucide-react";
import type { Metadata } from "next";
import { repository } from "@/lib/db/repository";
import { Container } from "@/components/shared/Container";
import { siteConfig } from "@/config/site";
import { formatDate } from "@/lib/format";

export const metadata: Metadata = {
  title: "استعلام گواهی‌نامه",
  description: "اعتبار گواهی‌نامه‌های صادرشده آموزشگاه زبان بصیر را بررسی کنید.",
  // Verification pages are public reference lookups; indexing them leaks
  // nothing (certificate numbers are unguessable) and helps employers
  // confirm via a plain URL search.
  robots: { index: true, follow: true },
};

export default async function VerifyCertificatePage({
  params,
}: {
  params: Promise<{ number: string }>;
}) {
  const { number } = await params;
  let certificate: Awaited<ReturnType<typeof repository.findCertificateByNumber>>;
  try {
    certificate = await repository.findCertificateByNumber(decodeURIComponent(number));
  } catch {
    notFound();
  }

  const valid = certificate !== null;

  return (
    <main className="bg-surface-muted pb-20 pt-[calc(var(--header-h)+2rem)]">
      <Container width="narrow">

        <div className="mb-6 text-center">
          <h1 className="font-display text-3xl font-extrabold text-fg-primary">
            استعلام گواهی‌نامه
          </h1>
          <p className="mt-2 text-fg-secondary">
            کد پیگیری: <span className="font-bold" dir="ltr">{number}</span>
          </p>
        </div>

        <div
          className={`rounded-2xl border p-6 sm:p-8 ${
            valid
              ? "border-emerald-200 bg-emerald-50/60"
              : "border-amber-200 bg-amber-50/60"
          }`}
        >
          {valid && certificate ? (
            <div className="flex flex-col gap-4">
              <div className="flex items-center gap-3">
                <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
                  <ShieldCheck className="size-7" />
                </span>
                <div>
                  <h2 className="text-xl font-bold text-emerald-800">
                    گواهی‌نامه معتبر است
                  </h2>
                  <p className="text-sm text-emerald-700/80">
                    این مدرک در سامانه آموزشگاه زبان بصیر ثبت شده و اصیل است.
                  </p>
                </div>
              </div>
              <dl className="grid grid-cols-1 gap-3 rounded-xl border border-emerald-200/60 bg-white/70 p-4 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-fg-muted">دارنده</dt>
                  <dd className="font-bold text-fg-primary">{certificate.user.name}</dd>
                </div>
                <div>
                  <dt className="text-fg-muted">دوره</dt>
                  <dd className="font-bold text-fg-primary">{certificate.course.title}</dd>
                </div>
                <div>
                  <dt className="text-fg-muted">شماره گواهی</dt>
                  <dd className="font-bold text-fg-primary" dir="ltr">
                    {certificate.certificateNumber}
                  </dd>
                </div>
                <div>
                  <dt className="text-fg-muted">تاریخ صدور</dt>
                  <dd className="font-bold text-fg-primary">
                    {formatDate(certificate.issueDate, "long")}
                  </dd>
                </div>
              </dl>
            </div>
          ) : (
            <div className="flex items-center gap-3">
              <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-amber-100 text-amber-700">
                <ShieldX className="size-7" />
              </span>
              <div>
                <h2 className="text-xl font-bold text-amber-800">
                  گواهی‌نامه یافت نشد
                </h2>
                <p className="text-sm text-amber-700/80">
                  از صحت کد واردشده مطمئن شوید؛ این شماره در سامانه ثبت نشده است.
                </p>
              </div>
            </div>
          )}
        </div>

        <div className="mt-6 text-center">
          <Link
            href="/courses"
            className="inline-flex items-center gap-2 rounded-xl bg-brand-gradient px-5 py-2.5 text-sm font-bold text-white"
          >
            مشاهده دوره‌های {siteConfig.name}
          </Link>
        </div>
      </Container>
    </main>
  );
}
