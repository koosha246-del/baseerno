import type { Metadata } from "next";
import Link from "next/link";
import { BookOpen, GraduationCap, Sparkles } from "lucide-react";
import { Container } from "@/components/shared/Container";
import { ScrollReveal } from "@/components/shared/ScrollReveal";
import { SectionHeading } from "@/components/shared/SectionHeading";
import { GradientText } from "@/components/shared/GradientText";
import { curriculum, curriculumOrder } from "@/lib/curriculum";
import { siteConfig } from "@/config/site";

export const metadata: Metadata = {
  title: "دوره‌ها",
  description: `دوره‌های آموزشگاه زبان بصیر بر اساس کتاب‌های ${curriculumOrder} — انتخاب کتاب بر اساس سطح زبان‌آموز.`,
  alternates: {
    canonical: "/courses",
  },
  openGraph: {
    type: "website",
    locale: siteConfig.locale,
    url: `${siteConfig.url}/courses`,
    siteName: siteConfig.name,
    title: "دوره‌های زبان انگلیسی | آموزشگاه زبان بصیر",
    description: `مسیر آموزشی آموزشگاه زبان بصیر از ${curriculumOrder} می‌گذرد؛ کتاب هر زبان‌آموز بر اساس سطح او انتخاب می‌شود.`,
  },
  twitter: {
    card: "summary_large_image",
    title: "دوره‌های زبان انگلیسی | آموزشگاه زبان بصیر",
    description: `مسیر آموزشی آموزشگاه زبان بصیر از ${curriculumOrder} می‌گذرد؛ کتاب هر زبان‌آموز بر اساس سطح او انتخاب می‌شود.`,
  },
};

export default function CoursesPage() {
  return (
    <main id="main-content" className="bg-background pb-20 pt-[calc(var(--header-h)+2rem)]">
      <Container width="page">
        {/* Hero */}
        <section className="public-page-hero mb-14 text-right">
          <span className="mb-4 inline-flex items-center gap-2 rounded-pill bg-kid-sky-100 px-4 py-1.5 text-sm font-bold text-kid-sky-600">
            <GraduationCap className="size-4" />
            دوره‌ها
          </span>
          <h1 className="font-display text-3xl font-extrabold tracking-tight text-fg-primary sm:text-5xl">
            مسیر کتاب‌های <GradientText>آموزشگاه</GradientText>
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-base leading-loose text-fg-secondary">
            کتاب هر زبان‌آموز بر اساس نتیجه‌ی تعیین سطح انتخاب می‌شود؛ مسیر
            آموزشی از {curriculumOrder} پیش می‌رود.
          </p>
        </section>

        {/* Curriculum steps */}
        <section>
          <ScrollReveal>
            <SectionHeading
              eyebrow="قدم‌های مسیر"
              title={
                <>
                  <GradientText>پنج قدم</GradientText> تا سطح بالاتر
                </>
              }
              description="هر قدم با یک کتاب مشخص گره خورده است؛ وابسته به سطح هر زبان‌آموز، مسیر از همان قدمی شروع می‌شود که مناسب اوست."
            />
          </ScrollReveal>

          <ol className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {curriculum.map((step) => (
              <li key={step.id}>
                <article className="flex h-full flex-col rounded-2xl border border-navy/10 bg-white p-6 shadow-sm transition-shadow hover:shadow-md">
                  <div className="flex items-center gap-3">
                    <span
                      aria-hidden="true"
                      className="grid size-10 shrink-0 place-items-center rounded-full bg-brand/10 text-base font-black text-brand"
                    >
                      {step.stepFa}
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-ink-soft">{step.stepLabel}</p>
                      <h2 dir="ltr" className="truncate text-lg font-extrabold text-navy">
                        {step.title}
                      </h2>
                    </div>
                  </div>

                  <span className="mt-4 inline-flex w-fit rounded-full bg-sun/20 px-2.5 py-1 text-[11px] font-extrabold text-[#9a6a00]">
                    {step.level}
                  </span>

                  <p className="mt-3 text-sm leading-7 text-ink-soft">{step.description}</p>
                </article>
              </li>
            ))}
          </ol>
        </section>

        {/* CTA */}
        <section className="mt-16 rounded-3xl bg-kid-sky-50 p-8 text-center sm:p-12">
          <ScrollReveal>
            <span className="mb-3 inline-flex items-center gap-2 rounded-pill bg-white px-4 py-1.5 text-sm font-bold text-kid-sky-600 shadow-sm dark:bg-surface">
              <Sparkles className="size-4" />
              انتخاب آگاهانه
            </span>
            <h2 className="font-display text-2xl font-extrabold text-fg-primary sm:text-3xl">
              نمی‌دانی از کدام کتاب شروع کنی؟
            </h2>
            <p className="mx-auto mt-3 max-w-md text-base leading-loose text-fg-secondary">
              تعیین سطح می‌کنیم و مشخص می‌شود فرزند شما دقیقا از کدام قدم باید
              شروع کند.
            </p>
            <div className="mt-6">
              <Link
                href="/#register"
                className="inline-flex items-center gap-2 rounded-pill bg-brand-gradient px-8 py-3 text-sm font-bold text-white shadow-glow transition-all hover:scale-105 hover:shadow-lg"
              >
                <BookOpen className="size-4" />
                تعیین سطح و ثبت‌نام
              </Link>
            </div>
          </ScrollReveal>
        </section>
      </Container>
    </main>
  );
}
