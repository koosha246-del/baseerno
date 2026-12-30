"use client";

import { useEffect, useRef, useState } from "react";
import { Reveal } from "./Reveal";
import { SectionHeading } from "./SectionHeading";
import { stats } from "@/lib/landing-data";

const features = [
  {
    n: "۰۱",
    title: "یادگیری متناسب با سن",
    text: "آموزش متناسب با گروه سنی و سطح زبان؛ نه یک برنامه‌ی یکسان برای همه.",
    color: "bg-sun-100",
  },
  {
    n: "۰۲",
    title: "مسیر آموزشی مشخص",
    text: "حرکت مرحله‌به‌مرحله از Level مناسب، تا هر قدم روی قدم قبلی ساخته شود.",
    color: "bg-blue-100",
  },
  {
    n: "۰۳",
    title: "منابع آموزشی استاندارد",
    text: "استفاده از کتاب‌های مشخص برای هر مرحله‌ی مسیر آموزشی.",
    color: "bg-leaf-100",
  },
  {
    n: "۰۴",
    title: "محیط یادگیری پویا",
    text: "تمرکز روی مشارکت در کلاس و استفاده‌ی واقعی از زبان، نه فقط حفظ کردن.",
    color: "bg-tangerine-100",
  },
];

export function WhyBasir() {
  return (
    <section id="why" className="relative bg-white py-20 sm:py-24 lg:py-28">
      <div className="container-x">
        <div className="grid gap-10 lg:grid-cols-12 lg:gap-16">
          {/* ستون بیانیه */}
          <div className="lg:col-span-5">
            <SectionHeading
              chapter="۰۱ · کشف"
              title={
                <>
                  چرا مسیر یادگیری در بصیر <span className="text-blue-600">متفاوت</span> است؟
                </>
              }
              lead="در بصیر، یادگیری زبان یک مسیر است؛ نه چند جلسه‌ی پراکنده. هر زبان‌آموز از سطح خودش شروع می‌کند و قدم‌به‌قدم جلو می‌رود."
            />
            <Reveal delay={120} className="mt-8 hidden lg:block">
              <PathGlyph />
            </Reveal>
          </div>

          {/* ستون ویژگی‌ها: چهار کارت نرم */}
          <div className="lg:col-span-7">
            <ul className="grid gap-4 sm:grid-cols-2">
              {features.map((f, i) => (
                <Reveal
                  as="li"
                  key={f.n}
                  delay={i * 80}
                  className="group rounded-3xl border border-ink-900/10 bg-sand-50/70 p-6 transition-[transform,box-shadow,background-color] duration-300 hover:-translate-y-1 hover:bg-white hover:shadow-soft"
                >
                  <span
                    className={`grid size-11 place-items-center rounded-2xl text-ink-900 num-fa text-base font-black ${f.color}`}
                  >
                    {f.n}
                  </span>
                  <h3 className="mt-5 text-xl font-extrabold text-ink-900">{f.title}</h3>
                  <p className="mt-2 text-pretty text-[15px] leading-8 text-ink-600">{f.text}</p>
                </Reveal>
              ))}
            </ul>
          </div>
        </div>

        {/* نشان‌های قابل‌سنجش — پای نمودار مسیر، نه ادعای بازاریابی */}
        <Reveal className="mt-12">
          <dl className="grid gap-3 sm:grid-cols-3">
            {stats.map((s) => (
              <div
                key={s.label}
                className="rounded-3xl border border-ink-900/10 bg-white px-6 py-6 text-center shadow-soft"
              >
                <dd className="num-fa text-4xl font-black text-blue-600">
                  <CountUp to={s.value} />
                </dd>
                <dt className="mt-2 text-sm font-bold text-ink-600">{s.label}</dt>
              </div>
            ))}
          </dl>
        </Reveal>
      </div>
    </section>
  );
}

/**
 * شمارنده‌ی نرم: به‌جای انیمیشن پیچیده، عدد نهایی بلافاصله در SSR حاضر است
 * (سئو و بدون JS هم درست) و فقط در مرورگر یک‌بار به‌سرعت از ۰ شمرده می‌شود.
 * اگر prefers-reduced-motion باشد، اصلاً انیمیت نمی‌شود.
 */
function CountUp({ to }: { to: number }) {
  const [n, setN] = useState(to);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const duration = 900;
    const t0 = performance.now();
    setN(0);
    let raf = 0;
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setN(Math.round(eased * to));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [to]);

  return <>{n.toLocaleString("fa-IR")}</>;
}

/** یک نشانه‌ی خطی ساده از «مسیر»: پنج نقطه که با یک خط به هم وصل شده‌اند. */
function PathGlyph() {
  return (
    <svg
      viewBox="0 0 320 90"
      className="w-full max-w-[320px] text-ink-900/15"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M10 70 C 60 70, 70 20, 120 20 S 180 70, 230 70 S 290 20, 310 20"
        stroke="currentColor"
        strokeWidth="2"
        strokeDasharray="4 6"
        strokeLinecap="round"
      />
      <circle cx="10" cy="70" r="6" className="fill-sun-400" />
      <circle cx="120" cy="20" r="6" className="fill-blue-500" />
      <circle cx="230" cy="70" r="6" className="fill-leaf-500" />
      <circle cx="310" cy="20" r="6" className="fill-tangerine-500" />
    </svg>
  );
}
