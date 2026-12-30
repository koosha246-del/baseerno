"use client";

import { useEffect, useState } from "react";
import { LayoutDashboard, Menu, X } from "lucide-react";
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
        scrolled
          ? "border-b border-ink-900/10 bg-white/90 shadow-soft backdrop-blur-xl"
          : "border-b border-ink-900/5 bg-white/70 backdrop-blur-md",
      )}
    >
      <div className="container-x flex h-16 items-center justify-between gap-3 lg:h-[72px]">
        <a href="#home" className="flex items-center gap-3" aria-label={site.brand}>
          <Logo />
        </a>

        <nav aria-label="منوی اصلی" className="hidden lg:block">
          <ul className="flex items-center gap-1">
            {nav.map((item) => (
              <li key={item.href}>
                <a
                  href={item.href}
                  className={cn(
                    "relative rounded-lg px-3.5 py-2 text-[15px] font-semibold text-ink-600 transition-colors",
                    "after:absolute after:inset-x-3.5 after:-bottom-0.5 after:h-0.5 after:origin-right after:scale-x-0 after:rounded-full after:bg-sun-400 after:transition-transform after:duration-200 hover:after:scale-x-100",
                    "hover:bg-ink-900/5 hover:text-ink-900",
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
                className="mr-1 inline-flex items-center gap-2 rounded-xl border border-ink-900/10 bg-white px-3.5 py-2 text-[15px] font-bold text-ink-900 transition-colors hover:border-blue-500/40 hover:text-blue-700"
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
            variant="sun"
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
            className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-ink-900 transition-colors hover:bg-ink-900/5 lg:hidden"
          >
            {open ? (
              <X className="size-6" aria-hidden="true" />
            ) : (
              <Menu className="size-6" aria-hidden="true" />
            )}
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
