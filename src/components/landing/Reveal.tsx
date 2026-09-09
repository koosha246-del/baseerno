"use client";

import * as React from "react";
import { useEffect, useRef, type CSSProperties, type ElementType, type ReactNode } from "react";
import { cn } from "@/lib/utils";

type RevealProps = {
  children: ReactNode;
  className?: string;
  /** تأخیر به میلی‌ثانیه برای ایجاد ریتم بین عناصر */
  delay?: number;
  as?: ElementType;
  id?: string;
};

/**
 * عنصر با ورود به viewport یک‌بار نمایان می‌شود.
 *
 * الگوی «فول‌بک امن»: markup اولیه (SSR و hydration) همیشه نمایان است؛
 * فقط بعد از mount با کلاس is-visible مسیر انیمیشن فعال می‌شود. اگر
 * observer در دسترس نباشد یا خطا بدهد، محتوا مخفی نمی‌ماند — کلاس
 * `reveal` بدون `is-visible` هم با فول‌بک CSS (دوره‌ی انیمیشن کوتاه)
 * نمایان می‌شود.
 */
export function Reveal({
  children,
  className,
  delay = 0,
  as: Tag = "div",
  id,
}: RevealProps) {
  const ref = useRef<HTMLElement | null>(null);
  // after first paint the observer takes over; before that, force-visible
  // so the element never depends on JS to become visible.
  const [hydrated, setHydrated] = React.useState(false);

  useEffect(() => {
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    const el = ref.current;
    if (!el) return;
    if (!("IntersectionObserver" in window)) {
      el.classList.add("is-visible");
      return;
    }
    let io: IntersectionObserver | null = null;
    try {
      io = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry.isIntersecting) {
              el.classList.add("is-visible");
              io?.unobserve(el);
            }
          }
        },
        { threshold: 0.15, rootMargin: "0px 0px -8% 0px" },
      );
      io.observe(el);
    } catch {
      el.classList.add("is-visible");
    }
    return () => io?.disconnect();
  }, [hydrated]);

  const style = { "--reveal-delay": `${delay}ms` } as CSSProperties;

  return (
    <Tag
      ref={ref}
      id={id}
      className={cn("reveal", !hydrated && "is-visible", className)}
      style={style}
    >
      {children}
    </Tag>
  );
}
