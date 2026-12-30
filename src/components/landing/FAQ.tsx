"use client";

import { useId, useState } from "react";
import { cn } from "@/lib/utils";
import { landingFaqs } from "@/lib/landing-data";
import { Reveal } from "./Reveal";
import { SectionHeading } from "./SectionHeading";

export function FAQ() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);
  const baseId = useId();

  return (
    <section id="faq" className="bg-blue-50/60 py-20 sm:py-24 lg:py-28">
      <div className="container-x">
        <div className="grid gap-10 lg:grid-cols-12 lg:gap-16">
          <div className="lg:col-span-4">
            <SectionHeading
              chapter="سؤالات رایج"
              title="پرسش‌هایی که والدین معمولاً می‌پرسند"
            />
          </div>

          <Reveal className="lg:col-span-8">
            <ul className="overflow-hidden rounded-3xl border border-ink-900/10 bg-white shadow-sm">
              {landingFaqs.map((item, i) => {
                const open = openIndex === i;
                const panelId = `${baseId}-panel-${i}`;
                const btnId = `${baseId}-btn-${i}`;
                return (
                  <li key={item.question} className="border-b border-ink-900/10 last:border-b-0">
                    <h3>
                      <button
                        id={btnId}
                        type="button"
                        aria-expanded={open}
                        aria-controls={panelId}
                        onClick={() => setOpenIndex(open ? null : i)}
                        className="flex w-full items-center justify-between gap-6 px-5 py-5 text-start transition-colors hover:text-blue-700 sm:px-7 sm:py-6"
                      >
                        <span className="text-base font-bold sm:text-lg">{item.question}</span>
                        <span
                          className={cn(
                            "relative grid size-8 shrink-0 place-items-center rounded-full border border-ink-900/15 transition-[transform,background-color,border-color] duration-300",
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
                        <p className="max-w-2xl px-5 pb-6 text-pretty leading-8 text-ink-600 sm:px-7">
                          {item.answer}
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
