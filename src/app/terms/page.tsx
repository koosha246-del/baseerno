import type { Metadata } from "next";
import { Container } from "@/components/shared/Container";
import { siteConfig } from "@/config/site";
import { buildPageMetadata, buildBreadcrumbLd, ldJson } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  title: "شرایط و قوانین",
  description: `شرایط استفاده از خدمات ${siteConfig.name}`,
  path: "/terms",
});

const sections = [
  {
    title: "۱. پذیرش شرایط",
    body: `با ثبت‌نام و استفاده از خدمات ${siteConfig.name}، این شرایط را می‌پذیرید. برای زبان‌آموزان زیر ۱۸ سال، والد یا سرپرست قانونی این شرایط را از طرف زبان‌آموز می‌پذیرد. اگر با بخشی از آن موافق نیستید، لطفاً از خدمات استفاده نکنید.`,
  },
  {
    title: "۲. حساب کاربری",
    body: "حساب زبان‌آموزان کلاس‌ها را آموزشگاه می‌سازد و نام کاربری و رمز آن را در اختیار زبان‌آموز یا والد قرار می‌دهد؛ کاربران دیگر می‌توانند از طریق سایت ثبت‌نام کنند. حفظ محرمانگی رمز عبور بر عهدهٔ صاحب حساب است. اگر فعالیت مشکوکی در حساب خود دیدید، فوراً به آموزشگاه اطلاع دهید.",
  },
  {
    title: "۳. محتوا و مالکیت معنوی",
    body: "درس‌ها، تمرین‌ها و آزمون‌های سایت متعلق به آموزشگاه و مدرسان آن است و فقط برای استفادهٔ شخصی زبان‌آموز در اختیارش قرار می‌گیرد؛ کپی، انتشار مجدد یا فروش آن‌ها بدون اجازهٔ کتبی ممنوع است. حقوق کتاب‌های معرفی‌شده در کتابخانه متعلق به ناشران آن‌هاست.",
  },
  {
    title: "۴. شهریه و پرداخت",
    body: "شهریه و شرایط انصراف و بازگشت وجه هر دوره پیش از ثبت‌نام از طرف آموزشگاه اعلام می‌شود. پرداخت آنلاین فقط از طریق درگاه رسمی بانکی (زرین‌پال) انجام می‌شود و سایت هیچ‌گاه اطلاعات کارت بانکی شما را درخواست یا ذخیره نمی‌کند.",
  },
  {
    title: "۵. رفتار کاربران",
    body: "از همهٔ کاربران انتظار داریم به مدرسان و سایر زبان‌آموزان احترام بگذارند، محتوای آموزشی را بدون اجازه منتشر نکنند و برای دسترسی غیرمجاز یا اختلال در سایت تلاش نکنند. در صورت نقض این موارد، دسترسی حساب ممکن است محدود یا مسدود شود.",
  },
  {
    title: "۶. دسترس‌پذیری سایت",
    body: "تلاش می‌کنیم سایت همیشه در دسترس باشد، اما ممکن است برای نگهداری یا به دلیل مشکلات فنی برای مدتی در دسترس نباشد.",
  },
  {
    title: "۷. تغییرات در شرایط",
    body: "هر تغییری در این شرایط در همین صفحه منتشر و تاریخ به‌روزرسانی آن اصلاح می‌شود. ادامهٔ استفاده از خدمات پس از انتشار تغییرات به معنای پذیرش آن‌هاست.",
  },
  {
    title: "۸. غیرفعال‌سازی حساب",
    body: "می‌توانید هر زمان درخواست غیرفعال‌سازی یا حذف حساب خود را به آموزشگاه بدهید. آموزشگاه نیز در صورت نقض این شرایط می‌تواند حساب را غیرفعال کند.",
  },
  {
    title: "۹. محدودیت مسئولیت",
    body: "آموزشگاه مسئول خسارات غیرمستقیم یا وقفه‌های خارج از کنترل خود نیست. مسئولیت آموزشگاه در هر حال به مبلغی که برای خدمت مربوط پرداخت کرده‌اید محدود است.",
  },
  {
    title: "۱۰. قانون حاکم",
    body: "این شرایط طبق قوانین جمهوری اسلامی ایران تفسیر و اجرا می‌شود. اختلاف‌ها ابتدا از راه گفتگو و در غیر این صورت از طریق مراجع قضایی صالح حل‌وفصل می‌شود.",
  },
  {
    title: "۱۱. تماس با ما",
    body: `سؤالی دربارهٔ این شرایط دارید؟ ${siteConfig.contact.email} — تلفن ${siteConfig.contact.phone}`,
  },
];

export default function TermsPage() {
  return (
    <main id="main-content" className="bg-background pb-20 pt-[calc(var(--header-h)+2rem)]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: ldJson(
            buildBreadcrumbLd([
              { name: "خانه", url: siteConfig.url },
              { name: "شرایط و قوانین", url: `${siteConfig.url}/terms` },
            ]),
          ),
        }}
      />
      <Container width="narrow">
        <header className="mb-10 text-center">
          <span className="mb-3 inline-flex items-center gap-2 rounded-pill bg-kid-coral-100 px-4 py-1.5 text-sm font-semibold text-kid-coral-600">
            شرایط و قوانین استفاده
          </span>
          <h1 className="font-display text-3xl font-extrabold tracking-tight text-fg-primary sm:text-4xl">
            شرایط استفاده از خدمات
          </h1>
          <p className="mx-auto mt-3 max-w-xl text-base text-fg-secondary">
            آخرین به‌روزرسانی: آبان ۱۴۰۵
          </p>
        </header>

        <div className="rounded-3xl border border-app-border-subtle bg-surface p-6 sm:p-8">
          <div className="space-y-8">
            {sections.map((s) => (
              <section key={s.title}>
                <h2 className="font-display text-lg font-bold text-fg-primary">
                  {s.title}
                </h2>
                <p className="mt-3 text-sm leading-loose text-fg-secondary">
                  {s.body}
                </p>
              </section>
            ))}
          </div>
        </div>

        <p className="mt-8 text-center text-sm text-fg-muted">
          با ثبت‌نام، این شرایط رو می‌پذیری. سوالی داری؟{" "}
          <a href="/contact" className="text-accent hover:underline">تماس با ما</a>
        </p>
      </Container>
    </main>
  );
}
