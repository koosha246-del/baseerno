import Image from "next/image";
import { Reveal } from "./Reveal";
import { SectionHeading } from "./SectionHeading";

/**
 * گالری کلاس واقعی — تصاویر موجود در public/images. تصویر هیرو
 * (hero-classroom) عمداً در گالری تکرار نمی‌شود.
 */
const gallery = [
  {
    src: "/images/building.webp",
    alt: "نمای ساختمان آموزشگاه زبان بصیر",
    caption: "فضای آموزشگاه",
  },
  {
    src: "/images/book-smart-plus.webp",
    alt: "جلد کتاب Smart Plus — یکی از منابع تدریس‌شده در کلاس",
    caption: "منابع استاندارد",
  },
  {
    src: "/images/book-genius-1.webp",
    alt: "جلد کتاب Genius 1 — منبع سطح‌های بالاتر مسیر",
    caption: "تا سطح‌های بالاتر",
  },
];

const skills = [
  {
    en: "Speaking",
    fa: "حرف زدن",
    text: "از همان جلسه‌های اول، زبان در گفتگو استفاده می‌شود؛ نه فقط روی کاغذ.",
    color: "text-tangerine-500",
    bar: "bg-tangerine-500",
    span: "lg:col-span-7",
  },
  {
    en: "Listening",
    fa: "شنیدن",
    text: "شنیدن هدفمند با فایل‌های صوتی کتاب و تعامل در کلاس.",
    color: "text-blue-500",
    bar: "bg-blue-500",
    span: "lg:col-span-5",
  },
  {
    en: "Vocabulary",
    fa: "واژگان",
    text: "واژه‌ها در موقعیت واقعی یاد گرفته می‌شوند، نه به‌صورت لیست.",
    color: "text-leaf-500",
    bar: "bg-leaf-500",
    span: "lg:col-span-5",
  },
  {
    en: "Confidence",
    fa: "اعتمادبه‌نفس",
    text: "فضایی که در آن اشتباه کردن بخشی از یادگیری است و حرف زدن ترسناک نیست.",
    color: "text-sun-400",
    bar: "bg-sun-400",
    span: "lg:col-span-7",
  },
];

export function ClassExperience() {
  return (
    <section
      id="experience"
      className="relative overflow-hidden bg-navy-950 py-20 text-white sm:py-24 lg:py-28"
    >
      {/* هاله‌ی نور ملایم */}
      <div
        className="pointer-events-none absolute -top-32 right-1/4 h-96 w-96 rounded-full bg-blue-500/20 blur-3xl"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute bottom-0 -left-24 h-80 w-80 rounded-full bg-sun-400/10 blur-3xl"
        aria-hidden="true"
      />

      <div className="container-x relative">
        <div className="grid gap-10 lg:grid-cols-12 lg:gap-16">
          <div className="lg:col-span-4">
            <SectionHeading
              tone="dark"
              chapter="۰۳ · تمرین"
              title="کلاس فقط درس خواندن نیست."
              lead="زبان وقتی یاد گرفته می‌شود که استفاده شود. کلاس‌های بصیر حول چهار چیز شکل می‌گیرند."
            />
            <Reveal delay={150} className="mt-8 hidden lg:block">
              <div className="inline-flex items-center gap-3 rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white/70">
                <span className="h-2 w-2 rounded-full bg-leaf-500" />
                چهار مهارت، در هر مرحله‌ی مسیر
              </div>
            </Reveal>
          </div>

          <ul className="grid gap-4 sm:grid-cols-2 lg:col-span-8 lg:grid-cols-12">
            {skills.map((s, i) => (
              <Reveal
                as="li"
                key={s.en}
                delay={i * 80}
                className={`group relative overflow-hidden rounded-3xl border border-white/10 bg-white/[0.04] p-6 transition-colors duration-300 hover:bg-white/[0.07] sm:p-7 ${s.span}`}
              >
                <div className="flex items-baseline justify-between gap-4">
                  <span
                    className={`text-3xl font-black tracking-tight sm:text-4xl ${s.color}`}
                    dir="ltr"
                  >
                    {s.en}
                  </span>
                  <span className="text-sm font-semibold text-white/60">{s.fa}</span>
                </div>
                <p className="mt-5 max-w-sm text-pretty text-[15px] leading-8 text-white/75">
                  {s.text}
                </p>
                <span
                  className={`absolute bottom-0 right-0 h-1 w-16 rounded-tl-full transition-[width] duration-500 ease-out group-hover:w-full ${s.bar}`}
                  aria-hidden="true"
                />
              </Reveal>
            ))}
          </ul>
        </div>

        {/* گالری کلاس — تصاویر واقعی آموزشگاه */}
        <Reveal delay={120} className="mt-12 lg:mt-16">
          <ul className="grid gap-4 sm:grid-cols-3">
            {gallery.map((g) => (
              <li
                key={g.src}
                className="group relative overflow-hidden rounded-3xl border border-white/10"
              >
                <Image
                  src={g.src}
                  alt={g.alt}
                  width={640}
                  height={440}
                  sizes="(max-width: 640px) 100vw, 33vw"
                  className="aspect-[16/11] w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                />
                <span className="absolute bottom-3 right-3 rounded-lg bg-navy-950/80 px-3 py-1.5 text-xs font-bold text-white backdrop-blur-sm">
                  {g.caption}
                </span>
              </li>
            ))}
          </ul>
        </Reveal>
      </div>
    </section>
  );
}
