import Image from "next/image";
import Link from "next/link";
import { books, type Book } from "@/lib/landing-data";
import { cn } from "@/lib/utils";
import { Reveal } from "./Reveal";
import { SectionHeading } from "./SectionHeading";

const tilts = ["lg:-rotate-2", "lg:rotate-1", "lg:-rotate-1", "lg:rotate-2", "lg:-rotate-1"];
const offsets = ["lg:mt-0", "lg:mt-10", "lg:mt-3", "lg:mt-12", "lg:mt-5"];

export function Books() {
  return (
    <section
      id="books"
      className="relative overflow-hidden bg-white py-20 sm:py-24 lg:py-32"
    >
      <div className="container-x">
        <SectionHeading
          chapter="۰۲ · منابع"
          align="center"
          title="چه چیزی در کلاس یاد می‌گیریم؟"
          lead="مسیر یادگیری با منابع آموزشی مشخص و متناسب با سطح زبان طراحی شده است."
        />

        {/* Desktop / Tablet: گالری با چینش زنده */}
        <ul className="mt-14 hidden gap-5 sm:grid sm:grid-cols-3 lg:grid-cols-5 lg:gap-6">
          {books.map((b, i) => (
            <Reveal as="li" key={b.id} delay={i * 70} className={cn(offsets[i])}>
              <BookCard book={b} className={tilts[i]} />
            </Reveal>
          ))}
        </ul>

        {/* Mobile: اسکرول افقی */}
        <div className="-mx-5 mt-10 sm:hidden">
          <ul className="scroll-x px-5" aria-label="کتاب‌های آموزشی">
            {books.map((b) => (
              <li key={b.id} className="w-[72vw] max-w-[300px]">
                <BookCard book={b} />
              </li>
            ))}
          </ul>
          <p className="mt-3 px-5 text-center text-xs text-ink-400">
            برای دیدن بقیه‌ی کتاب‌ها به چپ بکشید
          </p>
        </div>

        <Reveal className="mx-auto mt-12 max-w-xl text-center text-sm leading-7 text-ink-400">
          نام کتاب‌ها دقیقاً مطابق جلد آورده شده است. ترتیب استفاده از منابع بر اساس نتیجه‌ی تعیین
          سطح هر زبان‌آموز مشخص می‌شود.
        </Reveal>
      </div>
    </section>
  );
}

function BookCard({ book, className }: { book: Book; className?: string }) {
  return (
    <article
      className={cn(
        "group relative h-full rounded-2xl border border-ink-900/10 bg-white p-3 transition-[transform,box-shadow,border-color] duration-300 ease-out",
        "hover:-translate-y-1.5 hover:border-ink-900/15 hover:shadow-book lg:hover:rotate-0 lg:focus-within:rotate-0",
        className,
      )}
    >
      <div className="relative overflow-hidden rounded-xl bg-sand-100">
        <Image
          src={book.image}
          alt={`جلد کتاب ${book.title} — ${book.format}`}
          width={480}
          height={480}
          sizes="(max-width: 640px) 72vw, 220px"
          className="aspect-square w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.05]"
        />
        {/* برچسب مرحله */}
        <span className="absolute right-2.5 top-2.5 rounded-md bg-white/90 px-2 py-1 text-[11px] font-bold text-ink-900 shadow-sm backdrop-blur-[2px]">
          مرحله‌ی {book.stage}
        </span>
      </div>

      <div className="px-1.5 pb-1.5 pt-4">
        <div className="flex items-start justify-between gap-2">
          <h3 className="text-lg font-extrabold text-ink-900" dir="ltr">
            {book.title}
          </h3>
          {book.level && (
            <span
              className="shrink-0 rounded-md bg-sun-400 px-1.5 py-0.5 text-[11px] font-black text-ink-900"
              dir="ltr"
            >
              {book.level}
            </span>
          )}
        </div>
        <p className="mt-1 text-[11px] font-medium tracking-wide text-ink-400" dir="ltr">
          {book.format}
        </p>
        <p className="mt-3 text-[13px] leading-6 text-ink-600">{book.description}</p>
        {book.libraryId && (
          <Link
            href={`/library#${book.libraryId}`}
            className="mt-4 inline-flex items-center gap-1.5 text-[13px] font-bold text-blue-700 transition-colors hover:text-blue-800"
          >
            مشاهده جزئیات
            <svg
              viewBox="0 0 20 20"
              className="h-3.5 w-3.5 transition-transform duration-200 group-hover:-translate-x-0.5"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M16 10H4M9 5l-5 5 5 5" />
            </svg>
          </Link>
        )}
      </div>

      {/* خط رنگی هماهنگ با جلد */}
      <span
        className="absolute inset-x-6 bottom-0 h-[3px] origin-center scale-x-0 rounded-t-full transition-transform duration-300 group-hover:scale-x-100"
        style={{ backgroundColor: book.accent }}
        aria-hidden="true"
      />
    </article>
  );
}
