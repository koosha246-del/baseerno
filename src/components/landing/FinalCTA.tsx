import { site } from "@/lib/landing-data";
import { Button } from "./Button";
import { Reveal } from "./Reveal";

export function FinalCTA() {
  return (
    <section id="register" className="relative bg-white px-0 py-6 sm:py-10">
      <div className="container-x">
        <Reveal className="relative overflow-hidden rounded-3xl bg-blue-600 px-6 py-14 text-white sm:px-12 sm:py-20 lg:px-20 lg:py-24">
          {/* الگوی ظریف نقطه‌ای */}
          <div
            className="pointer-events-none absolute inset-0 opacity-[0.14] [background-image:radial-gradient(#fff_1px,transparent_1px)] [background-size:18px_18px]"
            aria-hidden="true"
          />
          {/* نوار زرد نشانه‌ی مسیر */}
          <div
            className="pointer-events-none absolute -left-16 top-1/2 hidden h-[140%] w-32 -translate-y-1/2 rotate-12 bg-sun-400/90 lg:block"
            aria-hidden="true"
          />

          <div className="relative mx-auto max-w-2xl text-center">
            <span className="inline-block rounded-full border border-white/25 bg-white/10 px-3 py-1 text-xs font-semibold text-white/85">
              قدم اول
            </span>
            <h2 className="mt-5 text-balance text-3xl font-black leading-[1.25] text-white sm:text-5xl sm:leading-[1.18]">
              مسیر یادگیری زبان از همین‌جا شروع می‌شود.
            </h2>
            <p className="mt-5 text-pretty text-base leading-8 text-white/85 sm:text-lg">
              سطح مناسب را پیدا کنید و اولین قدم را بردارید.
            </p>

            <div className="mt-9 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center">
              <Button
                href={`tel:${site.phone}`}
                variant="sun"
                size="lg"
                className="w-full sm:w-auto"
                icon={false}
              >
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
                  <path d="M4 3h3l2 5-2.5 1.5a9 9 0 0 0 4 4L12 11l5 2v3a1 1 0 0 1-1 1A13 13 0 0 1 3 4a1 1 0 0 1 1-1z" />
                </svg>
                تعیین سطح و ثبت‌نام
              </Button>
              <Button
                href={site.instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                variant="outline-light"
                size="lg"
                className="w-full sm:w-auto"
                icon={false}
              >
                پیام در اینستاگرام
              </Button>
            </div>

            <p className="num-fa mt-6 text-sm text-white/70" dir="ltr">
              {site.phoneDisplay}
            </p>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
