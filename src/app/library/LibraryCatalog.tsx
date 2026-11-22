import Image from "next/image";
import Link from "next/link";
import { BookOpen, Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Breadcrumb,
  BreadcrumbList,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbSeparator,
  BreadcrumbPage,
} from "@/components/ui/breadcrumb";
import type { Book } from "@/lib/library";
import { getBookCover } from "@/lib/library";

interface Props {
  books: Book[];
}

export function LibraryCatalog({ books }: Props) {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
      <Breadcrumb className="mb-6">
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink href="/">خانه</BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbPage>کتابخانه</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      <header className="public-page-hero mb-14 flex flex-col items-start gap-3">
        <span className="inline-flex items-center gap-2 rounded-full border border-accent/20 bg-accent-soft px-3 py-1 text-xs font-bold text-accent">
          <BookOpen className="size-3.5" />
          منابع آموزشی
        </span>
        <h1 className="font-display text-3xl font-extrabold text-fg-primary sm:text-4xl">
          کتاب‌های تدریس‌شده در آموزشگاه
        </h1>
        <p className="max-w-2xl text-base leading-loose text-fg-secondary">
          فهرست منابع اصلی دوره‌های زبان انگلیسی. برای تهیه نسخه چاپی یا
          انتخاب کتاب مناسب سطح خود، با دفتر آموزشگاه در تماس باشید.
        </p>
        <Button asChild variant="brand" size="md" className="mt-2 shadow-glow">
          <Link href="/contact">
            <Phone className="size-4" />
            تماس با آموزشگاه
          </Link>
        </Button>
      </header>

      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {books.map((book) => (
          <article
            key={book.id}
            id={book.id}
            // scroll-mt تا لینک‌های #book-id (از لندینگ) بالای کارت را
            // زیر هدر ثابت پنهان نکنند.
            className="group flex scroll-mt-28 flex-col overflow-hidden rounded-[1.5rem_0.5rem_1.5rem_0.5rem] border border-app-border-strong bg-surface shadow-md transition-all hover:-translate-y-1 hover:shadow-lg"
          >
            <div className="relative aspect-[3/4] w-full overflow-hidden bg-gradient-to-br from-blue-50 to-amber-50">
              <Image
                src={getBookCover(book)}
                alt={`جلد کتاب ${book.title}`}
                fill
                sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
                className="object-cover transition-transform duration-500 group-hover:scale-105"
              />
              <span className="absolute right-3 top-3 rounded-full bg-white/90 px-2.5 py-1 text-[0.65rem] font-bold text-fg-primary shadow">
                {book.level}
              </span>
            </div>

            <div className="flex flex-1 flex-col gap-3 p-5">
              <div>
                <h2 className="font-display text-lg font-extrabold text-fg-primary">
                  <span lang="en" dir="ltr">
                    {book.title}
                  </span>
                </h2>
                {book.subtitle && (
                  <p className="mt-0.5 text-xs text-fg-secondary">
                    <span lang="en" dir="ltr">
                      {book.subtitle}
                    </span>
                  </p>
                )}
                {book.author && (
                  <p className="mt-1 text-xs text-fg-secondary">
                    نویسنده:{" "}
                    <span lang="en" dir="ltr">
                      {book.author}
                    </span>
                  </p>
                )}
              </div>

              <p className="line-clamp-3 text-sm leading-loose text-fg-secondary">
                {book.description}
              </p>

              {book.pages && (
                <p className="mt-auto pt-3 text-[0.7rem] text-fg-secondary">
                  {book.pages} صفحه
                </p>
              )}
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
