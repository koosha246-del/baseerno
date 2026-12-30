"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { Eye, EyeOff, LogIn, GraduationCap, MessageSquareText, KeyRound, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { siteConfig } from "@/config/site";

type ApiError = { error: string };

/**
 * Resolve ?callbackUrl= to a safe in-app path. The middleware sets this on
 * session-expiry redirects; honouring it returns users to the page they
 * were on. Anything that is not a same-origin absolute path — external URLs
 * and protocol-relative "//evil.com" forms — falls back to /dashboard, so
 * the login page can never be turned into an open redirect.
 */
function safeCallbackUrl(raw: string | null): string {
  const fallback = "/dashboard";
  if (!raw || !raw.startsWith("/") || raw.startsWith("//") || raw.startsWith("/\\")) {
    return fallback;
  }
  return raw;
}

type Tab = "password" | "sms";

/** Re-send cooldown for the OTP code (matches a generous server window). */
const RESEND_SECONDS = 30;

export default function LoginPage() {
  const [tab, setTab] = useState<Tab>("password");

  // ── password tab ────────────────────────────────────────────────
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [requiresTwoFactor, setRequiresTwoFactor] = useState(false);
  const [twoFactorCode, setTwoFactorCode] = useState("");

  // ── sms tab ─────────────────────────────────────────────────────
  const [phone, setPhone] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [otpLoading, setOtpLoading] = useState(false);
  const [otpError, setOtpError] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const cooldownTimer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (cooldown <= 0) {
      if (cooldownTimer.current) clearInterval(cooldownTimer.current);
      cooldownTimer.current = null;
      return;
    }
    cooldownTimer.current = setInterval(() => setCooldown((s) => Math.max(0, s - 1)), 1000);
    return () => {
      if (cooldownTimer.current) clearInterval(cooldownTimer.current);
    };
  }, [cooldown]);

  // Full page load (not a client-side RSC navigation): the RSC stream from
  // the server can close before the page payload arrives on the hosting
  // platform, which left users on the global error page after login.
  const goto = useCallback(() => {
    window.location.assign(
      safeCallbackUrl(new URLSearchParams(window.location.search).get("callbackUrl")),
    );
  }, []);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 20_000);

      // `username` accepts کد ملی / موبایل / ایمیل — the server decides
      // which (never trust a client-declared kind).
      const payload: Record<string, string> = { username, password };
      if (requiresTwoFactor) {
        payload.twoFactorCode = twoFactorCode;
      }

      let res: Response;
      try {
        res = await fetch("/api/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
          signal: controller.signal,
        });
      } finally {
        clearTimeout(timeout);
      }

      let data: { user?: unknown; requiresTwoFactor?: boolean } | ApiError = {};
      try {
        data = (await res.json()) as typeof data;
      } catch {
        data = {};
      }

      if (!res.ok) {
        if (res.status === 403 && "requiresTwoFactor" in data && data.requiresTwoFactor) {
          setRequiresTwoFactor(true);
          setError("");
          setLoading(false);
          return;
        }
        setError((data as ApiError).error ?? "خطایی رخ داد. لطفاً دوباره تلاش کنید.");
        return;
      }

      goto();
    } catch (err) {
      setError(
        err instanceof DOMException && err.name === "AbortError"
          ? "اتصال به سرور زمان‌بر شد. دوباره تلاش کنید."
          : "اتصال به سرور برقرار نشد. دوباره تلاش کنید.",
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleSendOtp(e?: FormEvent) {
    e?.preventDefault();
    setOtpError("");
    setOtpLoading(true);
    try {
      const res = await fetch("/api/auth/otp/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone }),
      });
      const data = (await res.json().catch(() => ({}))) as ApiError & { ok?: boolean };
      if (!res.ok) {
        setOtpError(data.error ?? "ارسال کد ناموفق بود.");
        return;
      }
      setOtpSent(true);
      setCooldown(RESEND_SECONDS);
    } catch {
      setOtpError("اتصال به سرور برقرار نشد. دوباره تلاش کنید.");
    } finally {
      setOtpLoading(false);
    }
  }

  async function handleVerifyOtp(e: FormEvent) {
    e.preventDefault();
    setOtpError("");
    setOtpLoading(true);
    try {
      const res = await fetch("/api/auth/otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone, code: otpCode }),
      });
      const data = (await res.json().catch(() => ({}))) as ApiError & { user?: unknown };
      if (!res.ok) {
        setOtpError(data.error ?? "کد تأیید نامعتبر است.");
        return;
      }
      goto();
    } catch {
      setOtpError("اتصال به سرور برقرار نشد. دوباره تلاش کنید.");
    } finally {
      setOtpLoading(false);
    }
  }

  function switchTab(next: Tab) {
    setTab(next);
    setError("");
    setOtpError("");
    setRequiresTwoFactor(false);
  }

  const inputCls =
    "w-full rounded-xl border border-app-border bg-surface px-4 py-3 text-sm text-fg-primary transition-colors duration-base ease-luxury placeholder:text-fg-muted focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20";

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      {/* Subtle brand aurora background */}
      <div
        className="pointer-events-none fixed inset-0 opacity-30"
        style={{ backgroundImage: "var(--aurora)", backgroundSize: "cover" }}
      />

      <div className="relative z-10 w-full max-w-md">
        {/* Brand */}
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex size-14 items-center justify-center rounded-2xl bg-brand-gradient text-xl">
            <GraduationCap className="size-7 text-white" />
          </div>
          <h1 className="font-display text-2xl font-extrabold text-fg-primary">
            {siteConfig.name}
          </h1>
          <p className="mt-1 text-sm text-fg-secondary">ورود به حساب</p>
        </div>

        {/* Tab switcher */}
        <div
          role="tablist"
          aria-label="روش ورود"
          className="mb-4 grid grid-cols-2 gap-1 rounded-xl border border-app-border-subtle bg-surface p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === "password"}
            onClick={() => switchTab("password")}
            className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-sm font-bold transition-colors ${
              tab === "password"
                ? "bg-accent text-ink-900"
                : "text-fg-secondary hover:bg-surface-muted hover:text-fg-primary"
            }`}
          >
            <KeyRound className="size-4" />
            ورود با رمز عبور
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "sms"}
            onClick={() => switchTab("sms")}
            className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-sm font-bold transition-colors ${
              tab === "sms"
                ? "bg-accent text-ink-900"
                : "text-fg-secondary hover:bg-surface-muted hover:text-fg-primary"
            }`}
          >
            <MessageSquareText className="size-4" />
            ورود با پیامک
          </button>
        </div>

        {tab === "password" ? (
          /* ── OPTION A — username + fixed password ── */
          <form
            onSubmit={handleSubmit}
            className="rounded-2xl border border-app-border-subtle bg-surface p-6 shadow-lg sm:p-8"
            noValidate
          >
            {error ? (
              <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                {error}
              </div>
            ) : null}

            <div className="mb-4">
              <label htmlFor="login-username" className="sr-only">
                نام کاربری
              </label>
              <input
                id="login-username"
                type="text"
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="کد ملی، شماره موبایل یا ایمیل *"
                className={inputCls}
                required
              />
            </div>

            <div className="mb-4">
              <label htmlFor="login-password" className="sr-only">
                رمز عبور
              </label>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPass ? "text" : "password"}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="رمز عبور *"
                  dir="ltr"
                  className={`${inputCls} pe-11`}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  className="absolute inset-y-0 left-3 flex items-center text-fg-muted hover:text-fg-primary"
                  aria-label={showPass ? "پنهان کردن رمز" : "نمایش رمز"}
                >
                  {showPass ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
            </div>

            {requiresTwoFactor ? (
              <div className="mb-6">
                <label htmlFor="login-2fa" className="sr-only">
                  کد تأیید دومرحله‌ای
                </label>
                <input
                  id="login-2fa"
                  type="text"
                  value={twoFactorCode}
                  onChange={(e) => setTwoFactorCode(e.target.value)}
                  placeholder="کد تأیید دومرحله‌ای (۶ رقمی) *"
                  dir="ltr"
                  maxLength={6}
                  className={inputCls}
                  required
                />
              </div>
            ) : (
              <div className="mb-6" />
            )}

            <Button
              type="submit"
              variant="brand"
              size="lg"
              className="w-full shadow-glow"
              disabled={loading}
            >
              {loading ? (
                "در حال ورود..."
              ) : (
                <>
                  <LogIn className="size-4" />
                  ورود
                </>
              )}
            </Button>

            <button
              type="button"
              onClick={() => switchTab("sms")}
              className="mt-3 block w-full text-center text-xs font-semibold text-accent hover:underline"
            >
              ورود با پیامک
            </button>
          </form>
        ) : (
          /* ── OPTION B — SMS OTP ── */
          <div className="rounded-2xl border border-app-border-subtle bg-surface p-6 shadow-lg sm:p-8">
            {otpError ? (
              <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                {otpError}
              </div>
            ) : null}

            {!otpSent ? (
              <form onSubmit={handleSendOtp} noValidate>
                <div className="mb-4">
                  <label htmlFor="otp-phone" className="sr-only">
                    شماره موبایل
                  </label>
                  <input
                    id="otp-phone"
                    type="tel"
                    autoComplete="tel"
                    dir="ltr"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="09121234567 *"
                    className={inputCls}
                    required
                  />
                </div>
                <Button
                  type="submit"
                  variant="brand"
                  size="lg"
                  className="w-full shadow-glow"
                  disabled={otpLoading || phone.trim().length < 10}
                >
                  {otpLoading ? "در حال ارسال..." : "دریافت کد تأیید"}
                </Button>
              </form>
            ) : (
              <form onSubmit={handleVerifyOtp} noValidate>
                <p className="mb-3 text-sm text-fg-secondary">
                  کد ۶ رقمی پیامک‌شده به{" "}
                  <span dir="ltr" className="font-mono font-bold text-fg-primary">
                    {phone}
                  </span>{" "}
                  را وارد کنید.
                </p>
                <div className="mb-4">
                  <label htmlFor="otp-code" className="sr-only">
                    کد تأیید پیامکی
                  </label>
                  <input
                    id="otp-code"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    dir="ltr"
                    maxLength={6}
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ""))}
                    placeholder="۶ رقم"
                    className={`${inputCls} text-center font-mono text-lg tracking-[0.4em]`}
                    required
                  />
                </div>
                <Button
                  type="submit"
                  variant="brand"
                  size="lg"
                  className="w-full shadow-glow"
                  disabled={otpLoading || otpCode.length !== 6}
                >
                  {otpLoading ? (
                    "در حال بررسی..."
                  ) : (
                    <>
                      <LogIn className="size-4" />
                      ورود
                    </>
                  )}
                </Button>
                <div className="mt-4 flex items-center justify-between text-sm">
                  <button
                    type="button"
                    disabled={cooldown > 0 || otpLoading}
                    onClick={() => void handleSendOtp()}
                    className="font-medium text-accent hover:underline disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {cooldown > 0 ? `ارسال مجدد کد (${cooldown})` : "ارسال مجدد کد"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setOtpSent(false);
                      setOtpCode("");
                      setOtpError("");
                    }}
                    className="text-xs text-fg-muted hover:text-fg-primary"
                  >
                    تغییر شماره
                  </button>
                </div>
              </form>
            )}
          </div>
        )}

        {/* Demo accounts hint — only shown during local development */}
        {process.env.NODE_ENV !== "production" ? (
          <div className="mt-5 rounded-xl border border-accent/20 bg-accent-soft p-3 text-center">
            <p className="text-xs font-semibold text-accent">
              حساب‌های آزمایشی (رمز: 123456) — فقط محیط توسعه
            </p>
            <div className="mt-2 flex flex-col gap-1 text-[0.7rem] text-fg-secondary" dir="ltr">
              <span>student@baseerno.ir</span>
              <span>teacher@baseerno.ir</span>
              <span>admin@baseerno.ir</span>
              <span title="کد ملی دانشجویی">0084579129 · 09120000001 (OTP)</span>
              <span className="text-fg-muted">OTP: کد در کنسول dev لاگ می‌شود</span>
            </div>
          </div>
        ) : null}

        <div className="mt-4 flex flex-col items-center gap-2 text-sm text-fg-secondary">
          <p className="flex items-center gap-1.5 text-center text-xs leading-relaxed">
            <ShieldAlert className="size-3.5 shrink-0" />
            رمز دانش‌آموزان ثابت است و فقط توسط مدیر بازیابی می‌شود.
          </p>
          <span className="flex items-center gap-2">
            <Link
              href="/forgot-password"
              className="text-xs font-medium text-accent hover:underline"
            >
              بازیابی رمز (معلم/مدیر)
            </Link>
            <span aria-hidden="true">·</span>
            <Link href="/register" className="text-xs font-semibold text-accent hover:underline">
              ثبت‌نام خودکار
            </Link>
          </span>
        </div>
      </div>
    </div>
  );
}
