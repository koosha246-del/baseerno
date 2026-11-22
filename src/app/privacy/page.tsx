import type { Metadata } from "next";
import { Container } from "@/components/shared/Container";
import { siteConfig } from "@/config/site";
import { buildPageMetadata, buildBreadcrumbLd, ldJson } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  title: "حریم خصوصی",
  description: `سیاست حفظ حریم خصوصی ${siteConfig.name}`,
  path: "/privacy",
});

const sections = [
  {
    title: "۱. اطلاعاتی که جمع‌آوری می‌کنیم",
    body: "حساب کاربری: نام، ایمیل، شماره موبایل، کد ملی (نام کاربری زبان‌آموزانی که حسابشان را آموزشگاه می‌سازد)، کلاس یا پایه و تصویر پروفایل (اختیاری). فرم ثبت‌نام و تعیین سطح: نام والد، نام زبان‌آموز، گروه سنی، شماره تماس و توضیحات. فرم تماس: نام، ایمیل و متن پیام. سوابق آموزشی: دوره‌ها، پیشرفت درس‌ها، نمرات، آزمون‌ها، تکالیف، یادداشت‌های مدرس و پیام‌ها. پرداخت: مبلغ، وضعیت و کد پیگیری تراکنش. اطلاعات فنی: نشانی IP و زمان رویدادهای امنیتی مانند ورود و تغییر رمز.",
  },
  {
    title: "۲. زبان‌آموزان زیر ۱۸ سال",
    body: "بیشتر زبان‌آموزان ما کودک و نوجوان هستند. ثبت‌نام و ارائهٔ اطلاعات آن‌ها باید توسط والد یا سرپرست قانونی یا با اطلاع او انجام شود. والدین می‌توانند هر زمان برای مشاهده، اصلاح یا حذف اطلاعات فرزندشان با آموزشگاه تماس بگیرند.",
  },
  {
    title: "۳. نحوه استفاده از اطلاعات",
    body: "از این اطلاعات فقط برای برگزاری کلاس‌ها و دوره‌ها، هماهنگی تعیین سطح و ثبت‌نام، ارتباط با زبان‌آموز و والدین، ثبت نمره و صدور گواهی‌نامه، پشتیبانی و حفظ امنیت حساب‌ها استفاده می‌کنیم. اطلاعات شما را نمی‌فروشیم و در اختیار تبلیغ‌کنندگان قرار نمی‌دهیم.",
  },
  {
    title: "۴. سرویس‌دهنده‌هایی که با آن‌ها کار می‌کنیم",
    body: "برای ارائهٔ خدمات، بخشی از اطلاعات فقط به اندازهٔ لازم با این سرویس‌ها پردازش می‌شود: میزبانی سایت و پایگاه داده، درگاه پرداخت زرین‌پال، سرویس ارسال ایمیل، سرویس پیامک برای کد ورود، سرویس نگهداری تصاویر بارگذاری‌شده و سرویس ثبت خطاهای فنی. اگر از دستیار هوشمند استفاده کنید، متن پرسش‌هایتان برای تولید پاسخ به سرویس‌دهندهٔ هوش مصنوعی ارسال می‌شود؛ پس اطلاعات شخصی یا حساس را در گفتگو وارد نکنید. اطلاعات کارت بانکی را فقط درگاه پرداخت دریافت می‌کند و به سایت ما نمی‌رسد.",
  },
  {
    title: "۵. امنیت اطلاعات",
    body: "رمزهای عبور به‌صورت هش‌شده (bcrypt) ذخیره می‌شوند و خود رمز روی سرور نگهداری نمی‌شود. ارتباط با سایت از طریق HTTPS رمزگذاری می‌شود و دسترسی به اطلاعات بر اساس نقش کاربر (زبان‌آموز، مدرس، مدیر) محدود است.",
  },
  {
    title: "۶. کوکی‌ها",
    body: "کوکی‌های ضروری برای ورود و حفظ نشست حساب کاربری استفاده می‌شوند و بدون آن‌ها ورود ممکن نیست. ابزار آمار بازدید (Google Analytics) فقط در صورتی فعال می‌شود که در پیام کوکی گزینهٔ «پذیرش همه» را انتخاب کنید. از کوکی‌های تبلیغاتی استفاده نمی‌کنیم.",
  },
  {
    title: "۷. مدت نگهداری اطلاعات",
    body: "اطلاعات را تا زمانی نگه می‌داریم که حساب شما فعال است یا برای سوابق آموزشی و مالی و تکالیف قانونی لازم باشد. با درخواست شما، حساب و اطلاعات شخصی حذف یا غیرفعال می‌شود، مگر بخشی که نگهداری آن طبق قانون الزامی است.",
  },
  {
    title: "۸. حقوق شما",
    body: "می‌توانید اطلاعات پروفایل خود را در داشبورد ببینید و ویرایش کنید. برای دریافت رونوشت اطلاعات، اصلاح موارد دیگر یا حذف حساب، از طریق راه‌های تماس زیر با آموزشگاه در ارتباط باشید.",
  },
  {
    title: "۹. تغییرات در این سیاست",
    body: "هر تغییری در این سیاست در همین صفحه منتشر و تاریخ به‌روزرسانی آن اصلاح می‌شود.",
  },
  {
    title: "۱۰. تماس با ما",
    body: `برای هر سؤال یا درخواست دربارهٔ حریم خصوصی: ${siteConfig.contact.email} — تلفن ${siteConfig.contact.phone}`,
  },
];

export default function PrivacyPage() {
  return (
    <main id="main-content" className="bg-background pb-20 pt-[calc(var(--header-h)+2rem)]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: ldJson(
            buildBreadcrumbLd([
              { name: "خانه", url: siteConfig.url },
              { name: "حریم خصوصی", url: `${siteConfig.url}/privacy` },
            ]),
          ),
        }}
      />
      <Container width="narrow">
        <header className="mb-10 text-center">
          <span className="mb-3 inline-flex items-center gap-2 rounded-pill bg-kid-sky-100 px-4 py-1.5 text-sm font-semibold text-kid-sky-600">
            سیاست حفظ حریم خصوصی
          </span>
          <h1 className="font-display text-3xl font-extrabold tracking-tight text-fg-primary sm:text-4xl">
            حریم خصوصی شما برای ما مهمه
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
          سوالی داری؟ <a href="/contact" className="text-accent hover:underline">تماس با ما</a>
        </p>
      </Container>
    </main>
  );
}
