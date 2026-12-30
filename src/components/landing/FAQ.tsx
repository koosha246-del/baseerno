"use client";

import { useId, useState } from "react";
import { cn } from "@/lib/utils";
import { Reveal } from "./Reveal";
import { SectionHeading } from "./SectionHeading";

const faqs = [
  {
    q: "دوره‌ها برای چه گروهی هستند؟",
    a: "دوره‌های آموزشگاه برای کودکان و نوجوانان طراحی شده‌اند. هر زبان‌آموز بر اساس سن و سطح زبان در گروه مناسب قرار می‌گیرد.",
  },
  {
    q: "تعیین سطح چگونه انجام می‌شود؟",
    a: "پیش از شروع، یک جلسه‌ی تعیین سطح برگزار می‌شود تا نقطه‌ی شروع مناسب در مسیر آموزشی مشخص شود. برای هماهنگی، کافی است با آموزشگاه تماس بگیرید.",
  },
  {
    q: "چه کتاب‌هایی تدریس می‌شوند؟",
    a: "کتاب هر زبان‌آموز بر اساس سطح او انتخاب می‌شود: در قدم اول Milestones، در قدم دوم Smart، در قدم سوم Round Up، در قدم چهارم مجموعه Connect، در قدم پنجم Interchange و در قدم ششم Top Notch.",
  },
  {
    q: "مسیر یادگیری چگونه است؟",
    a: "مسیر از مرحله‌ی «شروع» آغاز می‌شود و مرحله‌به‌مرحله تا سطح‌های بالاتر ادامه پیدا می‌کند. ارتقا به مرحله‌ی بعد بر اساس آمادگی زبان‌آموز انجام می‌شود.",
  },
  {
    q: "چگونه ثبت‌نام کنیم؟",
    a: "برای ثبت‌نام، از طریق شماره‌ی تماس یا صفحه‌ی اینستاگرام آموزشگاه پیام بدهید تا زمان مشاوره و تعیین سطح هماهنگ شود.",
  },
];

export function FAQ() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);
  const baseId = useId();

  return (
    <section id="faq" className="bg-white py-20 sm:py-24 lg:py-28">
      <div className="container-x">
        <div className="grid gap-10 lg:grid-cols-12 lg:gap-16">
          <div className="lg:col-span-4">
            <SectionHeading chapter="سؤالات رایج" title="پرسش‌هایی که والدین معمولاً می‌پرسند" />
          </div>

          <Reveal className="lg:col-span-8">
            <ul className="divide-y divide-ink-900/10 border-y border-ink-900/10">
              {faqs.map((item, i) => {
                const open = openIndex === i;
                const panelId = `${baseId}-panel-${i}`;
                const btnId = `${baseId}-btn-${i}`;
                return (
                  <li key={item.q}>
                    <h3>
                      <button
                        id={btnId}
                        type="button"
                        aria-expanded={open}
                        aria-controls={panelId}
                        onClick={() => setOpenIndex(open ? null : i)}
                        className="flex w-full items-center justify-between gap-6 py-5 text-start transition-colors hover:text-blue-700 sm:py-6"
                      >
                        <span className="text-base font-bold sm:text-lg">{item.q}</span>
                        <span
                          className={cn(
                            "relative grid h-8 w-8 shrink-0 place-items-center rounded-full border border-ink-900/15 transition-[transform,background-color,border-color] duration-300",
                            open && "rotate-45 border-blue-600 bg-blue-600 text-white",
                          )}
                          aria-hidden="true"
                        >
                          <svg
                            viewBox="0 0 16 16"
                            className="h-3.5 w-3.5"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                          >
                            <path d="M8 2v12M2 8h12" />
                          </svg>
                        </span>
                      </button>
                    </h3>
                    <div
                      id={panelId}
                      role="region"
                      aria-labelledby={btnId}
                      className={cn(
                        "grid transition-[grid-template-rows] duration-300 ease-out",
                        open ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
                      )}
                    >
                      <div className="overflow-hidden">
                        <p className="max-w-2xl pb-6 text-pretty leading-8 text-ink-600">
                          {item.a}
                        </p>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
