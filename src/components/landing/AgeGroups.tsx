import { REGISTER_HREF } from "@/lib/landing-data";
import Link from "next/link";
import { Reveal } from "./Reveal";
import { SectionHeading } from "./SectionHeading";

const groups = [
  {
    key: "kids",
    label: "کودکان",
    en: "Kids",
    headline: "شروع یادگیری و ساخت پایه‌ی زبان",
    text: "آشنایی با زبان از طریق تصویر، صدا، بازی‌های کلاسی و جمله‌های کوتاه؛ طوری که یادگیری شبیه کشف کردن باشد.",
    bullets: ["اولین واژه‌ها و جمله‌ها", "شنیدن و تکرار", "فعالیت‌های مشارکتی"],
    bg: "bg-sun-400",
    text2: "text-ink-900",
    chip: "bg-ink-900/10 text-ink-900",
  },
  {
    key: "teens",
    label: "نوجوانان",
    en: "Teens",
    headline: "تقویت مهارت‌های زبانی و اعتمادبه‌نفس",
    text: "تمرکز روی گفتگو، خواندن متن‌های واقعی و استفاده از زبان در موقعیت‌هایی که برای نوجوان معنا دارد.",
    bullets: ["مکالمه‌ی هدفمند", "خواندن و واژگان گسترده‌تر", "حرکت به سطح‌های استاندارد"],
    bg: "bg-blue-600",
    text2: "text-white",
    chip: "bg-white/15 text-white",
  },
];

export function AgeGroups() {
  return (
    <section id="courses" className="bg-white py-20 sm:py-24 lg:py-32">
      <div className="container-x">
        <SectionHeading
          align="center"
          chapter="۰۴ · دوره‌ها"
          title="دوره‌ها برای چه کسانی هستند؟"
          lead="دو مسیر، متناسب با دو دنیای متفاوت."
        />

        <div className="mt-14 grid gap-5 lg:grid-cols-2 lg:gap-6">
          {groups.map((g, i) => (
            <Reveal key={g.key} delay={i * 100}>
              {/* کارت‌ها به فهرست واقعی دوره‌ها لینک می‌شوند (قبلاً همه به
                  #register می‌رفتند و صفحه /courses از این بخش بی‌مصرف بود). */}
              <Link
                href="/courses"
                className={`group relative flex h-full min-h-[340px] flex-col justify-between overflow-hidden rounded-3xl p-7 transition-transform duration-300 ease-out hover:-translate-y-1 sm:p-9 ${g.bg} ${g.text2}`}
              >
                {/* حروف بزرگ پس‌زمینه */}
                <span
                  className="pointer-events-none absolute -bottom-6 left-4 select-none text-[9rem] font-black leading-none opacity-[0.12] transition-transform duration-500 group-hover:-translate-y-2 sm:text-[11rem]"
                  dir="ltr"
                  aria-hidden="true"
                >
                  {g.en}
                </span>

                <div className="relative">
                  <span
                    className={`inline-block rounded-md px-2.5 py-1 text-xs font-bold ${g.chip}`}
                  >
                    {g.label}
                  </span>
                  <h3
                    className={`mt-5 text-balance text-2xl font-black leading-[1.3] sm:text-3xl ${g.text2}`}
                  >
                    {g.headline}
                  </h3>
                  <p className="mt-4 max-w-md text-pretty text-[15px] leading-8 opacity-85">
                    {g.text}
                  </p>
                </div>

                <div className="relative mt-8 flex flex-wrap items-end justify-between gap-4">
                  <ul className="flex flex-wrap gap-2">
                    {g.bullets.map((b) => (
                      <li
                        key={b}
                        className={`rounded-lg px-2.5 py-1 text-[13px] font-semibold ${g.chip}`}
                      >
                        {b}
                      </li>
                    ))}
                  </ul>
                  <span className="inline-flex items-center gap-2 text-sm font-bold">
                    مشاهده دوره‌ها
                    <svg
                      viewBox="0 0 20 20"
                      className="h-4 w-4 transition-transform duration-200 group-hover:-translate-x-1"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M16 10H4M9 5l-5 5 5 5" />
                    </svg>
                  </span>
                </div>
              </Link>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
