import Image from "next/image";
import Link from "next/link";
import { books } from "@/lib/landing-data";
import { Reveal } from "./Reveal";
import { SectionHeading } from "./SectionHeading";
import { Button } from "./Button";
import { REGISTER_HREF } from "@/lib/landing-data";

const stageNotes: Record<number, string> = {
  1: "آشنایی با صداها، واژه‌ها و اولین جمله‌ها",
  2: "ساخت پایه‌ی واژگان و ساختارهای ساده",
  3: "تثبیت آموخته‌ها با خواندن و تمرین بیشتر",
  4: "استفاده‌ی هدفمند از زبان در موقعیت‌های واقعی",
  5: "ورود به سطح‌بندی استاندارد و محتوای گسترده‌تر",
};

const dotColors = [
  "bg-sun-400",
  "bg-tangerine-500",
  "bg-leaf-500",
  "bg-blue-500",
  "bg-navy-800",
];

export function LearningJourney() {
  return (
    <section
      id="journey"
      className="dot-grid relative overflow-hidden bg-blue-50 py-20 sm:py-24 lg:py-32"
    >
      <div className="container-x">
        <div className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
          <SectionHeading
            chapter="۰۲ · یادگیری"
            title={
              <>
                مسیر یادگیری؛ <span className="text-blue-600">قدم‌به‌قدم</span> تا سطح بالاتر
              </>
            }
            lead="هر زبان‌آموز بعد از تعیین سطح از مرحله‌ی مناسب خودش وارد مسیر می‌شود. در هر مرحله، یک منبع آموزشی مشخص همراه اوست."
          />
          <Reveal delay={100} className="shrink-0">
            <Button href={REGISTER_HREF} variant="secondary">
              سطح خودم را پیدا کنم
            </Button>
          </Reveal>
        </div>

        {/* ---------- Desktop: مسیر افقی ---------- */}
        <div className="relative mt-16 hidden lg:block">
          {/* خط مسیر (SVG) */}
          <svg
            viewBox="0 0 1200 220"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-x-0 top-[168px] h-[220px] w-full text-blue-600/25"
            fill="none"
            aria-hidden="true"
          >
            <path
              d="M1180 40 C 1080 40, 1040 160, 940 160 S 800 40, 700 40 S 560 160, 460 160 S 320 40, 220 40 S 80 160, 20 160"
              stroke="currentColor"
              strokeWidth="3"
              strokeDasharray="1 12"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
            />
          </svg>

          <ol className="relative grid grid-cols-5 gap-6">
            {books.map((b, i) => {
              const low = i % 2 === 1; // یکی در میان پایین‌تر
              return (
                <Reveal as="li" key={b.id} delay={i * 90} className={low ? "pt-[120px]" : ""}>
                  <StageCard index={i} book={b} />
                </Reveal>
              );
            })}
          </ol>
        </div>

        {/* ---------- Mobile / Tablet: مسیر عمودی ---------- */}
        <ol className="relative mt-12 space-y-8 border-r-2 border-dashed border-blue-600/25 pr-6 sm:pr-8 lg:hidden">
          {books.map((b, i) => (
            <Reveal as="li" key={b.id} delay={i * 60} className="relative">
              <span
                className={`absolute -right-[35px] top-6 h-5 w-5 rounded-full ${dotColors[i]} ring-4 ring-blue-50 sm:-right-[43px]`}
                aria-hidden="true"
              />
              <StageCard index={i} book={b} compact />
            </Reveal>
          ))}
        </ol>
      </div>
    </section>
  );
}

type StageCardProps = { index: number; book: (typeof books)[number]; compact?: boolean };

function StageCard({ index, book, compact = false }: StageCardProps) {
  return (
    <article className="group relative h-full rounded-2xl border border-ink-900/10 bg-white p-4 shadow-soft transition-[transform,box-shadow,border-color] duration-300 ease-out hover:-translate-y-1 hover:border-blue-500/30 hover:shadow-[0_24px_48px_-24px_rgb(11_27_58/0.3)] sm:p-5">
      <div className={compact ? "flex gap-4 sm:gap-5" : ""}>
        {/* جلد کتاب واقعی — لینک به جزئیات کتاب در /library */}
        <div className={compact ? "w-28 shrink-0 sm:w-36" : ""}>
          <div className="relative overflow-hidden rounded-xl bg-sand-100">
            <Image
              src={book.image}
              alt={`جلد کتاب ${book.title}`}
              width={480}
              height={480}
              sizes="(max-width: 640px) 40vw, 220px"
              className="aspect-square w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
            />
          </div>
        </div>
        {/* لینک کشیده‌شده روی کل کارت (stretched link) — کارت بدون لینک
            بود و گراف داخلی به /library قطع بود. */}
        {book.libraryId && (
          <Link
            href={`/library#${book.libraryId}`}
            aria-label={`جزئیات کتاب ${book.title} در کتابخانه`}
            className="absolute inset-0 z-10 rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
          />
        )}

        <div className={compact ? "min-w-0 flex-1" : "mt-4"}>
          <div className="flex items-center gap-2">
            <span
              className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg text-xs font-black ${dotColors[index]} ${
                index === 0 ? "text-ink-900" : "text-white"
              }`}
            >
              <span className="num-fa">{toFa(index + 1)}</span>
            </span>
            <h3 className="text-lg font-extrabold text-ink-900">{book.stage}</h3>
          </div>
          <p className="mt-2 text-[13px] leading-6 text-ink-600 sm:text-sm">
            {stageNotes[book.stageIndex]}
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span
              className="rounded-md bg-blue-50 px-2 py-1 text-xs font-bold text-blue-700"
              dir="ltr"
            >
              {book.title}
            </span>
            {book.level && (
              <span
                className="rounded-md bg-sun-100 px-2 py-1 text-xs font-bold text-ink-900"
                dir="ltr"
              >
                {book.level}
              </span>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}

function toFa(n: number) {
  const fa = "۰۱۲۳۴۵۶۷۸۹";
  return n.toString().replace(/\d/g, (d) => fa.charAt(Number(d)));
}
