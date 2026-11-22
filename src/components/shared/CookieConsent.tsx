"use client";

import { useEffect, useState } from "react";
import { Cookie } from "lucide-react";
import Link from "next/link";

export const CONSENT_STORAGE_KEY = "basir-cookie-consent";
export const CONSENT_EVENT = "basir:cookie-consent";

const ANALYTICS_ENABLED = Boolean(process.env.NEXT_PUBLIC_GA_ID);

type Consent = "accepted" | "rejected" | null;

export function CookieConsent() {
  const [consent, setConsent] = useState<Consent>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    const stored = localStorage.getItem(CONSENT_STORAGE_KEY) as Consent | null;
    setConsent(stored);
  }, []);

  // Only analytics needs consent; essential auth cookies don't.
  if (!ANALYTICS_ENABLED || !mounted || consent) return null;

  const decide = (value: Exclude<Consent, null>) => {
    localStorage.setItem(CONSENT_STORAGE_KEY, value);
    setConsent(value);
    window.dispatchEvent(new Event(CONSENT_EVENT));
  };

  return (
    <div
      role="dialog"
      aria-labelledby="cookie-title"
      className="fixed inset-x-0 bottom-0 z-50 mx-auto max-w-3xl p-4 sm:bottom-4 sm:left-4 sm:right-auto"
    >
      <div className="flex flex-col gap-3 rounded-2xl border border-app-border-subtle bg-surface/95 p-5 shadow-2xl backdrop-blur-md">
        <div className="flex items-start gap-3">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
            <Cookie className="size-5" />
          </div>
          <div className="flex-1">
            <h2 id="cookie-title" className="font-bold text-fg-primary">
              ما از کوکی استفاده می‌کنیم
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-fg-secondary">
              کوکی‌های ضروری برای ورود به حساب همیشه فعال‌اند. آمار بازدید
              (Google Analytics) فقط در صورت انتخاب «پذیرش همه» فعال می‌شود.{" "}
              <Link
                href="/privacy"
                className="font-bold text-accent underline-offset-2 hover:underline"
              >
                سیاست حریم خصوصی
              </Link>
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => decide("rejected")}
            className="rounded-lg border border-app-border bg-surface px-4 py-2 text-sm font-medium text-fg-secondary hover:bg-surface-muted"
          >
            فقط ضروری
          </button>
          <button
            type="button"
            onClick={() => decide("accepted")}
            className="inline-flex items-center gap-2 rounded-lg bg-brand-gradient px-4 py-2 text-sm font-bold text-white shadow-glow hover:opacity-90"
          >
            پذیرش همه
          </button>
        </div>
      </div>
    </div>
  );
}
