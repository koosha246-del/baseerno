"use client";

import { useEffect, useState } from "react";
import { LayoutDashboard } from "lucide-react";
import { cn } from "@/lib/utils";
import { nav, site, REGISTER_HREF } from "@/lib/landing-data";
import { Button } from "./Button";
import { Logo } from "./Logo";

export function Header() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  // فقط برای کاربر واردشده نمایش داده می‌شود — بازدیدکننده ناشناس به‌جای
  // «داشبورد» «ورود» می‌بیند (قبلاً داشبورد برای همه رندر می‌شد و به
  // صفحه لاگین پرش می‌کرد).
  const [authed, setAuthed] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // تشخیص نشست — یک درخواست سبک، بدون حلقه و بدون پولینگ.
  useEffect(() => {
    let cancelled = false;
    fetch("/api/auth/me", { cache: "no-store" })
      .then((r) => {
        if (!cancelled) setAuthed(r.ok);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  // قفل اسکرول هنگام باز بودن منوی موبایل
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <header
      className={cn(
        "fixed inset-x-0 top-0 z-50 transition-[background-color,box-shadow,border-color] duration-300",
        scrolled || open
          ? "border-b border-ink-900/10 bg-white/95 shadow-[0_1px_0_rgb(11_27_58/0.04)] backdrop-blur-md"
          : "border-b border-transparent bg-transparent",
      )}
    >
      <div className="container-x flex h-16 items-center justify-between gap-4 lg:h-[72px]">
        <a href="#home" className="flex items-center gap-3" aria-label={site.brand}>
          <Logo light={!scrolled && !open} />
        </a>

        <nav aria-label="منوی اصلی" className="hidden lg:block">
          <ul className="flex items-center gap-1">
            {nav.map((item) => (
              <li key={item.href}>
                <a
                  href={item.href}
                  className={cn(
                    "relative rounded-lg px-3.5 py-2 text-[15px] font-medium transition-colors",
                    "after:absolute after:inset-x-3.5 after:-bottom-0.5 after:h-0.5 after:origin-right after:scale-x-0 after:rounded-full after:bg-sun-400 after:transition-transform after:duration-200 hover:after:scale-x-100",
                    scrolled || open
                      ? "text-ink-900 hover:text-blue-700"
                      : "text-white/90 hover:text-white",
                  )}
                >
                  {item.label}
                </a>
              </li>
            ))}
            {/* داشبورد/ورود — فقط کاربر واردشده داشبورد می‌بیند */}
            <li>
              <a
                href={authed ? "/dashboard" : "/login"}
                className={cn(
                  "relative mr-1 inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-[15px] font-semibold transition-colors",
                  scrolled || open
                    ? "border-blue-600/25 bg-blue-50 text-blue-700 hover:bg-blue-100"
                    : "border-white/25 bg-white/10 text-white hover:bg-white/20",
                )}
              >
                <LayoutDashboard className="size-4" aria-hidden="true" />
                {authed ? "داشبورد" : "ورود"}
              </a>
            </li>
          </ul>
        </nav>

        <div className="flex items-center gap-2">
          <Button
            href={REGISTER_HREF}
            variant={scrolled || open ? "primary" : "sun"}
            className="hidden sm:inline-flex"
          >
            ثبت‌نام
          </Button>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-controls="mobile-menu"
            aria-label={open ? "بستن منو" : "باز کردن منو"}
            className={cn(
              "inline-flex h-11 w-11 items-center justify-center rounded-xl transition-colors lg:hidden",
              scrolled || open ? "text-ink-900 hover:bg-ink-900/5" : "text-white hover:bg-white/10",
            )}
          >
            <span className="relative block h-4 w-6">
              <span
                className={cn(
                  "absolute inset-x-0 top-0 h-0.5 rounded bg-current transition-transform duration-300",
                  open && "translate-y-[7px] rotate-45",
                )}
              />
              <span
                className={cn(
                  "absolute inset-x-0 top-[7px] h-0.5 rounded bg-current transition-opacity duration-200",
                  open && "opacity-0",
                )}
              />
              <span
                className={cn(
                  "absolute inset-x-0 bottom-0 h-0.5 rounded bg-current transition-transform duration-300",
                  open && "-translate-y-[7px] -rotate-45",
                )}
              />
            </span>
          </button>
        </div>
      </div>

      {/* منوی موبایل */}
      <div
        id="mobile-menu"
        className={cn(
          "overflow-hidden border-t border-ink-900/10 bg-white transition-[max-height,opacity] duration-300 ease-out lg:hidden",
          open ? "max-h-[calc(100dvh-64px)] opacity-100" : "max-h-0 opacity-0",
        )}
        aria-hidden={!open}
      >
        <nav
          aria-label="منوی موبایل"
          className="container-x flex h-[calc(100dvh-64px)] flex-col justify-between pb-6 pt-4"
        >
          <ul className="divide-y divide-ink-900/10">
            {nav.map((item, i) => (
              <li key={item.href}>
                <a
                  href={item.href}
                  onClick={() => setOpen(false)}
                  tabIndex={open ? 0 : -1}
                  className="flex items-center justify-between py-4 text-lg font-semibold text-ink-900"
                >
                  <span>{item.label}</span>
                  <span className="num-fa text-sm font-medium text-ink-400">۰{i + 1}</span>
                </a>
              </li>
            ))}
            {/* داشبورد/ورود — هماهنگ با نسخه دسکتاپ */}
            <li>
              <a
                href={authed ? "/dashboard" : "/login"}
                onClick={() => setOpen(false)}
                tabIndex={open ? 0 : -1}
                className="mt-3 flex items-center gap-3 rounded-xl bg-blue-50 px-4 py-3.5 text-base font-bold text-blue-700 transition-colors hover:bg-blue-100"
              >
                <LayoutDashboard className="size-5" aria-hidden="true" />
                {authed ? "داشبورد" : "ورود"}
              </a>
            </li>
          </ul>
          <div className="space-y-3">
            <Button
              href={REGISTER_HREF}
              size="lg"
              className="w-full"
              onClick={() => setOpen(false)}
              tabIndex={open ? 0 : -1}
            >
              تعیین سطح و ثبت‌نام
            </Button>
            <p className="text-center text-sm text-ink-400">{site.tagline}</p>
          </div>
        </nav>
      </div>
    </header>
  );
}
