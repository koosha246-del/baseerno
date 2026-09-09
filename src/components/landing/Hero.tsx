import Image from "next/image";
import type { CSSProperties } from "react";
import { REGISTER_HREF } from "@/lib/landing-data";
import { Button } from "./Button";

const trust = ["کودکان و نوجوانان", "تعیین سطح پیش از شروع", "منابع آموزشی مشخص"];

const d = (ms: number) => ({ "--d": `${ms}ms` }) as CSSProperties;

export function Hero() {
  return (
    <section
      id="home"
      className="relative isolate min-h-[100svh] overflow-hidden bg-navy-950 text-white"
    >
      {/* تصویر واقعی کلاس — Visual اصلی */}
      <div className="absolute inset-0 -z-20 overflow-hidden">
        <Image
          src="/images/hero-classroom.webp"
          alt="کلاس زبان انگلیسی آموزشگاه بصیر؛ دو زبان‌آموز در مقابل تخته"
          fill
          priority
          sizes="100vw"
          className="h-full w-full object-cover object-[38%_center] motion-safe:animate-[hero-zoom_12s_ease-out_both] lg:object-[30%_center]"
        />
      </div>

      {/* Overlay دسکتاپ: از راست (متن) به چپ (تصویر) */}
      <div
        className="absolute inset-0 -z-10 hidden bg-[linear-gradient(to_left,rgb(10_24_48/0.94)_0%,rgb(10_24_48/0.82)_30%,rgb(10_24_48/0.42)_58%,rgb(10_24_48/0.1)_100%)] lg:block"
        aria-hidden="true"
      />
      {/* Overlay موبایل/تبلت: از پایین به بالا */}
      <div
        className="absolute inset-0 -z-10 bg-[linear-gradient(to_top,rgb(10_24_48/0.96)_0%,rgb(10_24_48/0.86)_38%,rgb(10_24_48/0.45)_68%,rgb(10_24_48/0.2)_100%)] lg:hidden"
        aria-hidden="true"
      />

      <div className="container-x relative flex min-h-[100svh] flex-col justify-end pb-10 pt-28 sm:pb-14 lg:justify-center lg:pb-28 lg:pt-32">
        <div className="max-w-[660px]">
          <p
            className="fade-up mb-5 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3.5 py-1.5 text-[13px] font-medium text-white/90 backdrop-blur-[2px]"
            style={d(0)}
          >
            <span className="h-1.5 w-1.5 rounded-full bg-sun-400" />
            آموزش زبان انگلیسی برای کودکان و نوجوانان
          </p>

          <h1
            className="fade-up text-balance text-[2.5rem] font-black leading-[1.2] text-white sm:text-6xl sm:leading-[1.12] lg:text-[4.4rem]"
            style={d(80)}
          >
            انگلیسی را یاد بگیر؛
            <br />
            <BrushWord>دنیا را</BrushWord> تجربه کن.
          </h1>

          <p
            className="fade-up mt-6 max-w-[520px] text-pretty text-base leading-8 text-white/80 sm:text-lg sm:leading-9"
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
              variant="outline-light"
              size="lg"
              className="w-full sm:w-auto"
            >
              مشاهده دوره‌ها
            </Button>
          </div>
        </div>

        {/* Micro trust indicators */}
        <ul
          className="fade-up mt-12 flex flex-wrap gap-x-7 gap-y-3 text-sm text-white/70 lg:mt-20"
          style={d(320)}
        >
          {trust.map((t) => (
            <li key={t} className="flex items-center gap-2">
              <svg
                viewBox="0 0 16 16"
                className="h-4 w-4 text-sun-400"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M3 8.5l3 3 7-7" />
              </svg>
              {t}
            </li>
          ))}
        </ul>
      </div>

      {/* نشانگر ادامه‌ی مسیر */}
      <a
        href="#why"
        className="absolute bottom-6 left-1/2 hidden -translate-x-1/2 flex-col items-center gap-2 text-[11px] font-medium tracking-widest text-white/60 transition-colors hover:text-white lg:flex"
        aria-label="ادامه‌ی صفحه"
      >
        <span>مسیر را ببینید</span>
        <span className="block h-8 w-px bg-white/30">
          <span className="block h-3 w-px bg-sun-400 motion-safe:animate-[drip_1.8s_ease-in-out_infinite]" />
        </span>
      </a>

      <style>{`
        @keyframes hero-zoom { from { transform: scale(1.06); } to { transform: scale(1); } }
        @keyframes drip { 0% { transform: translateY(0); opacity: 0 } 30% { opacity: 1 } 100% { transform: translateY(20px); opacity: 0 } }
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
          className="animate-[draw_0.9s_var(--ease-out-quart)_0.6s_forwards]"
          style={{ strokeDashoffset: 220 }}
        />
      </svg>
    </span>
  );
}
