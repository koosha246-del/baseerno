import type { Metadata } from "next";
import Link from "next/link";
import { Container } from "@/components/shared/Container";
import { ScrollReveal } from "@/components/shared/ScrollReveal";
import { GradientText } from "@/components/shared/GradientText";
import {
  Breadcrumb,
  BreadcrumbList,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbSeparator,
  BreadcrumbPage,
} from "@/components/ui/breadcrumb";
import {
  Accordion,
  AccordionItem,
  AccordionTrigger,
  AccordionContent,
} from "@/components/ui/accordion";
import { MessageCircleQuestion, Mail, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { buildBreadcrumbLd, buildFaqLd, ldJson } from "@/lib/seo";
import { siteConfig } from "@/config/site";

export const metadata: Metadata = {
  title: "سوالات متداول | آموزشگاه زبان بصیر",
  description:
    "پاسخ سوالات پرتکرار درباره آموزشگاه زبان بصیر — ثبت‌نام، تعیین سطح، کلاس‌های کودکان و نوجوانان، کتاب‌های تدریس‌شده و راه‌های ارتباطی.",
  alternates: {
    canonical: "/faq",
  },
};

/**
 * دسته‌بندی سوالات — با صدای آموزشگاه حضوری کودکان/نوجوانان (نه پلتفرم
 * آنلاین). همین داده به FAQPage JSON-LD پایین صفحه هم تغذیه می‌شود.
 */
const faqCategories = [
  {
    title: "ثبت‌نام و تعیین سطح",
    items: [
      {
        q: "چطور فرزندم را ثبت‌نام کنم؟",
        a: "فرم «تعیین سطح و ثبت‌نام» در صفحه اصلی را تکمیل کنید یا با آموزشگاه تماس بگیرید / در اینستاگرام پیام بدهید تا زمان جلسه تعیین سطح هماهنگ شود.",
        value: "reg-1",
      },
      {
        q: "تعیین سطح چگونه انجام می‌شود؟",
        a: "پیش از شروع، یک جلسه تعیین سطح برگزار می‌شود تا سن و سطح زبان زبان‌آموز سنجیده شود و نقطه شروع مناسب در مسیر آموزشی مشخص گردد.",
        value: "reg-2",
      },
      {
        q: "برای ثبت‌نام چه مدارکی لازم است؟",
        a: "برای شروع کافی است با ما تماس بگیرید؛ مدارک موردنیاز در جلسه تعیین سطح به شما اعلام می‌شود.",
        value: "reg-3",
      },
    ],
  },
  {
    title: "کلاس‌ها و آموزش",
    items: [
      {
        q: "کلاس‌ها برای چه گروه سنی است؟",
        a: "کلاس‌های آموزشگاه برای کودکان و نوجوانان طراحی شده‌اند. هر زبان‌آموز بر اساس سن و سطح زبان در گروه مناسب قرار می‌گیرد.",
        value: "class-1",
      },
      {
        q: "کلاس‌ها چگونه برگزار می‌شوند؟",
        a: "کلاس‌ها حضوری در آموزشگاه برگزار می‌شوند؛ با تمرکز بر گفتگو، مشارکت در فعالیت‌های کلاسی و استفاده واقعی از زبان، نه فقط حفظ کردن. کتاب هر مرحله از قبل مشخص است.",
        value: "class-2",
      },
      {
        q: "اگر سطح کلاس با سطح فرزندم هم‌خوان نبود؟",
        a: "تعیین سطح پیش از شروع انجام می‌شود تا این اتفاق کم‌افتد؛ در صورت نیاز، جابه‌جایی گروه با هماهنگی مدرس و مدیریت آموزشگاه امکان‌پذیر است.",
        value: "class-3",
      },
    ],
  },
  {
    title: "کتاب‌ها و منابع",
    items: [
      {
        q: "چه کتاب‌هایی تدریس می‌شود؟",
        a: "منابع آموزشی شامل مجموعه‌های Milestones، Smart English، Smart Plus، ACE it! و Genius هستند. مشخصات هر کتاب در صفحه کتابخانه آمده است و کتاب هر زبان‌آموز بر اساس مرحله‌ای که در آن قرار دارد انتخاب می‌شود.",
        value: "book-1",
      },
      {
        q: "آیا کتاب‌ها جداگانه قابل تهیه هستند؟",
        a: "کتاب‌های قابل تهیه و شیوه دسترسی به هرکدام در صفحه کتابخانه مشخص شده است.",
        value: "book-2",
      },
    ],
  },
  {
    title: "پشتیبانی و ارتباط",
    items: [
      {
        q: "چطور با آموزشگاه تماس بگیرم؟",
        a: "از شماره تماس یا صفحه اینستاگرام آموزشگاه استفاده کنید یا فرم صفحه «ارتباط با ما» را تکمیل کنید؛ ساعات پاسخگویی در همان صفحه نوشته شده است.",
        value: "support-1",
      },
      {
        q: "پیشرفت فرزندم چطور به ما گزارش می‌شود؟",
        a: "ارتقا به مرحله بعد بر اساس آمادگی زبان‌آموز انجام می‌شود، نه صرفاً گذر زمان. از ابتدا معلوم است فرزند شما در کدام مرحله است و مرحله بعد چیست.",
        value: "support-2",
      },
      {
        q: "جلسه مشاوره هم دارید؟",
        a: "بله؛ برای هماهنگی جلسه مشاوره و تعیین سطح، کافی است تماس بگیرید یا در اینستاگرام پیام بدهید.",
        value: "support-3",
      },
    ],
  },
] as const;

export default function FaqPage() {
  // FAQPage JSON-LD — از همان داده آکاردئون بالا تغذیه می‌شود.
  const allFaqs = faqCategories.flatMap((c) =>
    c.items.map((i) => ({ question: i.q, answer: i.a })),
  );

  return (
    <main id="main-content" className="bg-background pb-20 pt-[calc(var(--header-h)+2rem)]">
      {/* Breadcrumb JSON-LD (مایکرو‌داده همان بردکرامب بالای صفحه است) */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: ldJson(
            buildBreadcrumbLd([
              { name: "خانه", url: siteConfig.url },
              { name: "سوالات متداول", url: `${siteConfig.url}/faq` },
            ]),
          ),
        }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: ldJson(buildFaqLd(allFaqs)) }}
      />
      {/* Breadcrumb */}
      <Container width="page" className="mb-6">
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink href="/">خانه</BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>سوالات متداول</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
      </Container>

      {/* Hero */}
      <Container width="narrow">
        <section className="public-page-hero mb-16 text-right">
          <ScrollReveal>
            <span className="mb-4 inline-flex items-center gap-2 rounded-pill bg-kid-sky-100 px-4 py-1.5 text-sm font-bold text-kid-sky-700">
              <MessageCircleQuestion className="size-4" />
              راهنما
            </span>
            <h1 className="font-display text-3xl font-extrabold tracking-tight text-fg-primary sm:text-4xl">
              <GradientText>سوالات متداول</GradientText>
            </h1>
            <p className="mx-auto mt-4 max-w-2xl text-base leading-loose text-fg-secondary">
              پاسخ سوالات پرتکرار شما درباره آموزشگاه زبان بصیر؛ ثبت‌نام،
              تعیین سطح، کلاس‌های کودکان و نوجوانان، کتاب‌های تدریس‌شده و
              راه‌های ارتباطی.
            </p>
          </ScrollReveal>
        </section>

        {/* FAQ Categories */}
        <div className="flex flex-col gap-12">
          {faqCategories.map((category, ci) => (
            <section key={category.title}>
              <ScrollReveal delay={ci * 0.04}>
                <h2 className="mb-6 font-display text-xl font-bold text-fg-primary">
                  {category.title}
                </h2>
              </ScrollReveal>

              <Accordion type="single" collapsible className="space-y-2.5">
                {category.items.map((faq, fi) => (
                  <ScrollReveal key={faq.value} delay={(ci * 3 + fi) * 0.03}>
                    <AccordionItem
                      value={faq.value}
                      className="rounded-2xl border border-app-border-subtle bg-surface shadow-sm transition-all data-[state=open]:border-accent/40 data-[state=open]:shadow-md"
                    >
                      <AccordionTrigger className="px-5 sm:px-6">
                        {faq.q}
                      </AccordionTrigger>
                      <AccordionContent className="px-5 sm:px-6 leading-loose">
                        {faq.a}
                      </AccordionContent>
                    </AccordionItem>
                  </ScrollReveal>
                ))}
              </Accordion>
            </section>
          ))}
        </div>

        {/* Still have questions? */}
        <section className="mt-16 rounded-2xl border border-app-border bg-surface-muted/50 p-8 text-center sm:p-10">
          <ScrollReveal>
            <h2 className="font-display text-xl font-bold text-fg-primary">
              هنوز جواب سوالتان را پیدا نکرده‌اید؟
            </h2>
            <p className="mt-2 text-sm text-fg-secondary">
              با آموزشگاه تماس بگیرید یا از صفحه تماس پیام بدهید؛ خوشحال می‌شویم راهنمایی‌تان کنیم.
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
              <Button asChild variant="brand" size="md">
                <Link href="/contact">
                  <Mail className="size-4" />
                  ارتباط با ما
                </Link>
              </Button>
              <Button asChild variant="outline" size="md">
                <Link href="/#register">
                  <ArrowLeft className="size-4" />
                  ثبت‌نام در آموزشگاه
                </Link>
              </Button>
            </div>
          </ScrollReveal>
        </section>
      </Container>
    </main>
  );
}
