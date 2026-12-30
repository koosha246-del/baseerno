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
    color: "bg-sun-400",
  },
  {
    n: "۰۲",
    title: "مسیر آموزشی مشخص",
    text: "حرکت مرحله‌به‌مرحله از Level مناسب، تا هر قدم روی قدم قبلی ساخته شود.",
    color: "bg-blue-500",
  },
  {
    n: "۰۳",
    title: "منابع آموزشی استاندارد",
    text: "استفاده از کتاب‌های مشخص برای هر مرحله‌ی مسیر آموزشی.",
    color: "bg-leaf-500",
  },
  {
    n: "۰۴",
    title: "محیط یادگیری پویا",
    text: "تمرکز روی مشارکت در کلاس و استفاده‌ی واقعی از زبان، نه فقط حفظ کردن.",
    color: "bg-tangerine-500",
  },
];

export function WhyBasir() {
  return (
    <section id="why" className="relative bg-white py-20 sm:py-24 lg:py-32">
      <div className="container-x">
        <div className="grid gap-12 lg:grid-cols-12 lg:gap-16 items-start">
          {/* ستون بیانیه */}
          <div className="lg:col-span-5">
            <div className="lg:sticky lg:top-28">
              <SectionHeading
                chapter="۰۱ · کشف"
                title={
                  <>
                    چرا مسیر یادگیری در بصیر <span className="text-blue-600">متفاوت</span> است؟
                  </>
                }
                lead="در بصیر، یادگیری زبان یک مسیر است؛ نه چند جلسه‌ی پراکنده. هر زبان‌آموز از سطح خودش شروع می‌کند و قدم‌به‌قدم جلو می‌رود."
              />
              <Reveal delay={120} className="mt-8">
                <PathGlyph />
              </Reveal>

              {/* نشان‌های قابل‌سنجش — پای نمودار مسیر، نه ادعای بازاریابی */}
              <Reveal delay={160} className="mt-6">
                <dl className="grid grid-cols-3 gap-2.5 sm:gap-3">
                  {stats.map((s) => (
                    <div
                      key={s.label}
                      className="rounded-2xl border border-ink-900/10 bg-sand-50 px-2 py-4 text-center"
                    >
                      <dd className="num-fa text-2xl font-black text-blue-600 sm:text-3xl">
                        <CountUp to={s.value} />
                      </dd>
                      <dt className="mt-1.5 text-[12px] font-semibold leading-5 text-ink-600">
                        {s.label}
                      </dt>
                    </div>
                  ))}
                </dl>
              </Reveal>
            </div>
          </div>

          {/* ستون ویژگی‌ها: لیست ادیتوریال با خط عمودی */}
          <div className="lg:col-span-7">
            <ol className="relative border-r border-ink-900/10">
              {features.map((f, i) => (
                <Reveal
                  as="li"
                  key={f.n}
                  delay={i * 80}
                  className="group relative pr-8 pb-10 last:pb-0 sm:pr-10"
                >
                  <span
                    className={`absolute -right-[5px] top-2.5 h-[9px] w-[9px] rounded-full ${f.color} ring-4 ring-white transition-transform duration-300 group-hover:scale-125`}
                    aria-hidden="true"
                  />
                  <div className="grid gap-3 sm:grid-cols-[64px_1fr] sm:gap-6">
                    <span className="num-fa text-sm font-bold text-ink-400 sm:pt-1">{f.n}</span>
                    <div>
                      <h3 className="text-xl font-extrabold text-ink-900 sm:text-2xl">{f.title}</h3>
                      <p className="mt-2 max-w-md text-pretty leading-8 text-ink-600">{f.text}</p>
                    </div>
                  </div>
                </Reveal>
              ))}
            </ol>
          </div>
        </div>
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
