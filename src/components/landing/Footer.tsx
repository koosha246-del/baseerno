import Link from "next/link";
import { nav, REGISTER_HREF, site } from "@/lib/landing-data";
import { Button } from "./Button";
import { Logo } from "./Logo";

const quick = [
  { label: "تعیین سطح", href: REGISTER_HREF },
  { label: "کتاب‌های آموزشی", href: "#books" },
  { label: "برای والدین", href: "#parents" },
  { label: "سؤالات رایج", href: "#faq" },
];

export function Footer() {
  return (
    <footer id="contact" className="bg-navy-950 text-white">
      <div className="container-x py-14 lg:py-16">
        <div className="grid gap-10 lg:grid-cols-12">
          {/* برند */}
          <div className="lg:col-span-5">
            <Logo light />
            <p className="mt-5 max-w-sm text-pretty text-[15px] leading-8 text-white/70">
              {site.tagline}؛ با تعیین سطح، مسیر آموزشی مشخص و منابع استاندارد.
            </p>
            <Button href={REGISTER_HREF} variant="sun" className="mt-6">
              ثبت‌نام
            </Button>
          </div>

          {/* لینک‌ها */}
          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 lg:col-span-7">
            <div>
              <h3 className="text-sm font-bold text-white">لینک‌های اصلی</h3>
              <ul className="mt-4 space-y-2.5">
                {nav.map((n) => (
                  <li key={n.href}>
                    <a
                      href={n.href}
                      className="text-[15px] text-white/70 transition-colors hover:text-sun-400"
                    >
                      {n.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="text-sm font-bold text-white">دسترسی سریع</h3>
              <ul className="mt-4 space-y-2.5">
                {quick.map((n) => (
                  <li key={n.href + n.label}>
                    <a
                      href={n.href}
                      className="text-[15px] text-white/70 transition-colors hover:text-sun-400"
                    >
                      {n.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
            <div className="col-span-2 sm:col-span-1">
              <h3 className="text-sm font-bold text-white">تماس</h3>
              <ul className="mt-4 space-y-2.5 text-[15px] text-white/70">
                <li>
                  <a
                    href={`tel:${site.phone}`}
                    className="num-fa transition-colors hover:text-sun-400"
                    dir="ltr"
                  >
                    {site.phoneDisplay}
                  </a>
                </li>
                <li>
                  <a
                    href={site.instagramUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 transition-colors hover:text-sun-400"
                  >
                    <svg
                      viewBox="0 0 24 24"
                      className="h-4 w-4"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <rect x="3" y="3" width="18" height="18" rx="5" />
                      <circle cx="12" cy="12" r="4" />
                      <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
                    </svg>
                    <span dir="ltr">{site.instagram}</span>
                  </a>
                </li>
                <li>{site.city}</li>
              </ul>
            </div>
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-3 border-t border-white/10 pt-6 text-[13px] text-white/60 sm:flex-row sm:items-center sm:justify-between">
          <p>© {site.brand}. کلیه حقوق محفوظ است.</p>
          {/* Legal + catalog pages were previously unreachable from the
              landing: every nav entry here is an on-page anchor and the
              only real route was /dashboard. Privacy/terms must be
              reachable on a payment-taking site; /courses and /faq are
              the deepest content pages. */}
          <nav
            aria-label="لینک‌های حقوقی و صفحه‌ای"
            className="flex flex-wrap items-center gap-x-5 gap-y-2"
          >
            <Link href="/about" className="transition-colors hover:text-sun-400">
              درباره ما
            </Link>
            <Link href="/contact" className="transition-colors hover:text-sun-400">
              تماس با ما
            </Link>
            <Link href="/courses" className="transition-colors hover:text-sun-400">
              دوره‌ها
            </Link>
            <Link href="/faq" className="transition-colors hover:text-sun-400">
              سؤالات متداول
            </Link>
            <Link href="/privacy" className="transition-colors hover:text-sun-400">
              حریم خصوصی
            </Link>
            <Link href="/terms" className="transition-colors hover:text-sun-400">
              شرایط و قوانین
            </Link>
          </nav>
          <p dir="ltr" className="sm:text-right">
            <a
              href="/sitemap.xml"
              className="font-semibold transition-colors hover:text-sun-400"
            >
              نقشه سایت
            </a>
            {" · "}
            {site.brandEn}
          </p>
        </div>
      </div>
    </footer>
  );
}
