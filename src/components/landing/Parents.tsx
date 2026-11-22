import { parentsProgressLine, REGISTER_HREF, site } from "@/lib/landing-data";
import { Button } from "./Button";
import { Reveal } from "./Reveal";
import { SectionHeading } from "./SectionHeading";

const points = [
  {
    title: "مسیر آموزشی مشخص",
    text: "از ابتدا معلوم است فرزند شما در کدام مرحله است و مرحله‌ی بعد چیست.",
  },
  {
    title: "تعیین سطح پیش از شروع",
    text: "هیچ‌کس در کلاسی که برایش خیلی ساده یا خیلی سخت باشد، قرار نمی‌گیرد.",
  },
  {
    title: "منابع آموزشی مشخص",
    text: "کتاب هر مرحله معلوم است؛ شما هم می‌دانید در خانه چه چیزی مرور می‌شود.",
  },
  {
    title: "محیط آموزشی متمرکز",
    text: "کلاس‌هایی که برای کودکان و نوجوانان طراحی شده‌اند، نه نسخه‌ی کوچک‌شده‌ی کلاس بزرگسالان.",
  },
  {
    title: "پیشرفت مرحله‌به‌مرحله",
    text: "ارتقا به مرحله‌ی بعد بر اساس آمادگی زبان‌آموز انجام می‌شود، نه صرفاً گذر زمان.",
  },
];

export function Parents() {
  return (
    <section id="parents" className="relative bg-sand-50 py-20 sm:py-24 lg:py-32">
      <div className="container-x">
        <div className="grid gap-12 lg:grid-cols-12 lg:gap-16">
          <div className="lg:col-span-5">
            <div className="lg:sticky lg:top-28">
              <SectionHeading
                chapter="۰۴ · پیشرفت"
                title={
                  <>
                    برای والدین؛ <span className="text-blue-600">یک انتخاب مطمئن‌تر</span>
                  </>
                }
                lead="می‌دانیم انتخاب آموزشگاه برای فرزندتان تصمیم ساده‌ای نیست. این‌ها چیزهایی است که در بصیر برای شما شفاف نگه می‌داریم."
              />
              <Reveal delay={120} className="mt-8">
                <Button href={REGISTER_HREF} variant="primary" size="lg">
                  درخواست تعیین سطح
                </Button>
                {/* CTA مشاوره — تماس مستقیم و پیام اینستاگرام */}
                <div className="mt-4 flex flex-col gap-3">
                  <Button href={`tel:${site.phone}`} variant="secondary" size="md" icon={false}>
                    <svg
                      viewBox="0 0 20 20"
                      className="h-4 w-4 text-blue-600"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M4 3h3l2 5-2.5 1.5a9 9 0 0 0 4 4L12 11l5 2v3a1 1 0 0 1-1 1A13 13 0 0 1 3 4a1 1 0 0 1 1-1z" />
                    </svg>
                    گفتگو با مشاور
                  </Button>
                  <a
                    href={site.instagramUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-center text-sm font-semibold text-ink-400 transition-colors hover:text-blue-700"
                  >
                    یا در اینستاگرام پیام بدهید ←
                  </a>
                </div>
              </Reveal>
            </div>
          </div>

          <div className="lg:col-span-7">
            <ul className="grid gap-4 sm:grid-cols-2">
              {points.map((p, i) => (
                <Reveal
                  as="li"
                  key={p.title}
                  delay={i * 70}
                  className={`rounded-2xl border border-ink-900/10 bg-white p-6 transition-[border-color,transform] duration-300 hover:-translate-y-0.5 hover:border-blue-500/30 ${
                    i === points.length - 1 ? "sm:col-span-2" : ""
                  }`}
                >
                  <div className="flex items-start gap-4">
                    <span className="mt-1 grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-blue-50 text-blue-700">
                      <svg
                        viewBox="0 0 20 20"
                        className="h-4 w-4"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <path d="M4 10.5l4 4 8-9" />
                      </svg>
                    </span>
                    <div>
                      <h3 className="text-lg font-extrabold text-ink-900">{p.title}</h3>
                      <p className="mt-1.5 text-pretty text-[15px] leading-7 text-ink-600">
                        {p.text}
                      </p>
                      {/* پاسخ سؤال اصلی والدین — از منبع واحد داده (مطابق /faq) */}
                      {p.title === "پیشرفت مرحله‌به‌مرحله" && (
                        <p className="mt-2.5 rounded-xl bg-blue-50/70 px-3.5 py-2.5 text-[13.5px] leading-6 font-semibold text-blue-800">
                          {parentsProgressLine}
                        </p>
                      )}
                    </div>
                  </div>
                </Reveal>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
