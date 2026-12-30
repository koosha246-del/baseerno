import Image from "next/image";
import type { CSSProperties } from "react";
import { Check } from "lucide-react";
import { REGISTER_HREF } from "@/lib/landing-data";
import { Button } from "./Button";

const trust = ["کودکان و نوجوانان", "تعیین سطح پیش از شروع", "منابع آموزشی مشخص"];

const d = (ms: number) => ({ "--d": `${ms}ms` }) as CSSProperties;

export function Hero() {
  return (
    <section
      id="home"
      className="relative overflow-hidden bg-background pt-28 pb-16 sm:pt-32 lg:pt-40 lg:pb-24"
    >
      {/* نورهای ملایم و بافت نقطه‌ای — بدون تصویر پس‌زمینه، فقط فضای کاغذی */}
      <div
        className="pointer-events-none absolute inset-0 bg-dots opacity-70 [mask-image:radial-gradient(70%_60%_at_50%_0%,black,transparent)]"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -top-24 left-1/2 h-72 w-[42rem] -translate-x-1/2 rounded-full bg-sun-400/25 blur-3xl"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute top-48 -left-32 h-80 w-80 rounded-full bg-blue-500/10 blur-3xl"
        aria-hidden="true"
      />

      <div className="container-x relative">
        <div className="grid items-center gap-12 lg:grid-cols-12 lg:gap-16">
          {/* متن معرفی */}
          <div className="lg:col-span-7">
            <p
              className="fade-up inline-flex items-center gap-2 rounded-full border border-ink-900/10 bg-white px-4 py-1.5 text-[13px] font-bold text-ink-600 shadow-sm"
              style={d(0)}
            >
              <span className="size-2 rounded-full bg-sun-400" aria-hidden="true" />
              آموزش زبان انگلیسی برای کودکان و نوجوانان
            </p>

            <h1
              className="fade-up mt-6 text-balance text-[2.6rem] font-black leading-[1.18] text-ink-900 sm:text-6xl sm:leading-[1.12] lg:text-[4.2rem]"
              style={d(80)}
            >
              انگلیسی را یاد بگیر؛
              <br />
              <BrushWord>دنیا را</BrushWord> تجربه کن.
            </h1>

            <p
              className="fade-up mt-6 max-w-[540px] text-pretty text-base leading-8 text-ink-600 sm:text-lg sm:leading-9"
              style={d(160)}
            >
              آموزش زبان انگلیسی برای کودکان و نوجوانان، با مسیر آموزشی مشخص و منابع استاندارد.
            </p>

            <div
              className="fade-up mt-8 flex flex-col gap-3 sm:flex-row sm:items-center"
              style={d(240)}
            >
              <Button href={REGISTER_HREF} variant="sun" size="lg" className="w-full sm:w-auto">
                تعیین سطح و ثبت‌نام
              </Button>
              <Button
                href="/courses"
                variant="secondary"
                size="lg"
                className="w-full sm:w-auto"
              >
                مشاهده دوره‌ها
              </Button>
            </div>
          </div>

          {/* تصویر واقعی کلاس — کارت تصویری */}
          <div className="fade-up lg:col-span-5" style={d(200)}>
            <figure className="relative">
              <div
                className="absolute -inset-3 rounded-[2.5rem] bg-sun-400/20 blur-2xl"
                aria-hidden="true"
              />
              <div className="relative aspect-[4/3] overflow-hidden rounded-[2rem] border border-ink-900/10 bg-sand-100 shadow-book">
                <Image
                  src="/images/hero-classroom.webp"
                  alt="کلاس زبان انگلیسی آموزشگاه بصیر؛ دو زبان‌آموز در مقابل تخته"
                  fill
                  priority
                  sizes="(min-width: 1024px) 40vw, 100vw"
                  className="object-cover"
                />
                <span className="absolute bottom-4 right-4 rounded-xl bg-white/90 px-3.5 py-2 text-xs font-bold text-ink-900 shadow-sm backdrop-blur">
                  کلاس زبان انگلیسی آموزشگاه بصیر
                </span>
              </div>
            </figure>
          </div>
        </div>

        {/* نشان‌های اعتماد */}
        <ul
          className="fade-up mt-12 grid gap-3 sm:grid-cols-3"
          style={d(320)}
        >
          {trust.map((t) => (
            <li
              key={t}
              className="flex items-center gap-3 rounded-2xl border border-ink-900/10 bg-white px-4 py-3.5 shadow-sm"
            >
              <span
                className="grid size-8 shrink-0 place-items-center rounded-full bg-sun-100 text-sun-500"
                aria-hidden="true"
              >
                <Check className="size-4" strokeWidth={3} />
              </span>
              <span className="text-sm font-bold text-ink-900">{t}</span>
            </li>
          ))}
        </ul>
      </div>

      <style>{`
        @keyframes draw { to { stroke-dashoffset: 0; } }
      `}</style>
    </section>
  );
}

/** کلمه‌ی کلیدی با یک خط قلم‌مویی زرد زیر آن که هنگام ورود کشیده می‌شود. */
function BrushWord({ children }: { children: string }) {
  return (
    <span className="relative inline-block whitespace-nowrap">
      <span className="relative z-10">{children}</span>
      <svg
        viewBox="0 0 200 14"
        preserveAspectRatio="none"
        className="absolute -bottom-[0.06em] left-0 h-[0.22em] w-full text-sun-400"
        aria-hidden="true"
      >
        <path
          d="M3 10 C 40 4, 80 4, 118 8 S 170 11, 197 5"
          fill="none"
          stroke="currentColor"
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray="220"
          strokeDashoffset="220"
          className="animate-[draw_0.9s_cubic-bezier(0.25,1,0.5,1)_0.6s_forwards]"
          style={{ strokeDashoffset: 220 }}
        />
      </svg>
    </span>
  );
}
