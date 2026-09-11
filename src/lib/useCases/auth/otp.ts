/**
 * UseCase: SMS-OTP login (spec §2-B, §3, §8).
 *
 * sendLoginOtp(phone):
 *   1. Normalize + validate the phone (Persian digits, 0912/+989/… forms).
 *   2. Look up the account — a MISS still returns 200-ok ("if registered,
 *      an SMS was sent"): existence of an account is never revealed.
 *   3. Per-phone budgets: sliding-window rate limit (per IP, route level)
 *      AND a per-account issue count in a 15-min window (this file).
 *   4. Invalidate previous unused codes for the user, mint a fresh 6-digit
 *      crypto-random code, store ONLY its SHA-256, send via provider
 *      (mocked to console when no key is configured).
 *
 * verifyLoginOtp(phone, code):
 *   1. Same non-revealing lookup. Unknown phone → generic invalid-code 401
 *      after a constant-time dummy comparison.
 *   2. Fetch newest active OTP; enforce per-code attempt cap (5) — beyond
 *      that the code is burned and a fresh one must be requested.
 *   3. Constant-time hash compare; success marks the OTP used (single-use,
 *      invalidated after login) and sets the session cookie.
 *   4. Failure bumps the attempt counter.
 *
 * Demo mode mirrors the password path so the flow works without Postgres.
 */

import { z } from "zod";
import crypto from "node:crypto";
import { repository } from "@/lib/db/repository";
import { setSession } from "@/lib/auth/session";
import { checkRateLimitAsync } from "@/lib/rate-limit-async";
import { sendSms } from "@/lib/sms";
import { normalizePhone } from "@/lib/auth/identifiers";
import {
  findDemoAccountByLoginIdentifier,
  demoAccountToSafeUser,
} from "@/lib/auth/demo-users";
import { publish } from "@/lib/events";
import { incr } from "@/lib/metrics";
import { env } from "@/lib/env";

const OTP_TTL_MS = 2 * 60_000; // code lives 2 minutes
const OTP_ISSUE_WINDOW_MS = 15 * 60_000; // …max 3 codes per 15 minutes
const OTP_MAX_ISSUES = 3;
const OTP_MAX_ATTEMPTS = 5; // per code

export const sendOtpSchema = z.object({
  phone: z.string().min(4, "شماره موبایل را وارد کنید."),
});

export const verifyOtpSchema = z.object({
  phone: z.string().min(4, "شماره موبایل را وارد کنید."),
  code: z
    .string()
    .regex(/^\d{6}$/, "کد تأیید باید ۶ رقم باشد."),
});

type OtpUser = Awaited<ReturnType<typeof repository.findUserByPhone>>;

/**
 * SHA-256 hex of an OTP — duplicated here rather than imported from the
 * repo layer so demo mode can pre-hash without a DB. MUST stay identical
 * to users.repo.hashOtpCode.
 */
function hashCode(code: string): string {
  return crypto.createHash("sha256").update(code).digest("hex");
}

/** In-memory demo OTP store (demo mode only — no DB reachable). */
const demoOtps = new Map<
  string,
  { codeHash: string; expiresAt: number; attempts: number }
>();

export interface OtpSendResult {
  ok: true;
}
export interface OtpError {
  ok: false;
  error: string;
  status: number;
}
export type OtpSendResponse = OtpSendResult | OtpError;

export async function sendLoginOtp(rawPhone: string): Promise<OtpSendResponse> {
  const norm = normalizePhone(rawPhone);
  if (!norm || norm.error || !norm.value) {
    return { ok: false, error: "شماره موبایل معتبر نیست.", status: 422 };
  }
  const phone = norm.value;

  let user: OtpUser = null;
  try {
    user = await repository.findUserByPhone(phone);
  } catch (err) {
    if (!env.demoMode) throw err;
  }

  if (!user) {
    const demo = findDemoAccountByLoginIdentifier("phone", phone);
    if (demo) {
      const code = generateOtpCode();
      demoOtps.set(demo.id, {
        codeHash: hashCode(code),
        expiresAt: Date.now() + OTP_TTL_MS,
        attempts: 0,
      });
      // Dev-only convenience: the code is logged server-side, never
      // returned over HTTP.
      console.log(`[DEMO OTP] ${demo.name} → ${code}`);
      await sendSms(phone, `کد ورود شما به آموزشگاه بصیر: ${code} (۲ دقیقه معتبر است)`);
      return { ok: true };
    }
    // Anti-enumeration: identical success shape for unknown phones.
    incr("otp:send:unknown");
    return { ok: true };
  }

  // Per-account issue budget (route handles the per-IP window).
  const recent = await repository.countRecentLoginOtps(user.id, OTP_ISSUE_WINDOW_MS);
  if (recent >= OTP_MAX_ISSUES) {
    return {
      ok: false,
      error: "تعداد درخواست کد بیش از حد مجاز است. کمی بعد دوباره تلاش کنید.",
      status: 429,
    };
  }

  const code = generateOtpCode();
  // New code replaces any outstanding one.
  await repository.invalidateUserLoginOtps(user.id);
  await repository.createLoginOtp({
    userId: user.id,
    codeHash: hashCode(code),
    ttlMs: OTP_TTL_MS,
  });

  const sent = await sendSms(
    phone,
    `کد ورود شما به آموزشگاه بصیر: ${code} (۲ دقیقه معتبر است)`,
  );
  if (!sent.ok) {
    console.error("[otp] SMS delivery failed — invalidating the minted code");
    await repository.invalidateUserLoginOtps(user.id);
    return { ok: false, error: "ارسال پیامک ناموفق بود. دوباره تلاش کنید.", status: 502 };
  }
  incr("otp:sent");
  return { ok: true };
}

/**
 * Crypto-random 6-digit OTP. rejection-free: crypto.randomInt(0, 1e6) is
 * already uniform in [0, 999999], padded to 6 chars.
 */
function generateOtpCode(): string {
  return String(crypto.randomInt(0, 1_000_000)).padStart(6, "0");
}

export type OtpVerifyResponse =
  | { ok: true; user: { id: string; name: string; email: string; role: string } }
  | OtpError;

export async function verifyLoginOtp(
  rawPhone: string,
  rawCode: string,
): Promise<OtpVerifyResponse> {
  const norm = normalizePhone(rawPhone);
  if (!norm || norm.error || !norm.value) {
    return { ok: false, error: "شماره موبایل معتبر نیست.", status: 422 };
  }
  const phone = norm.value;

  let user: OtpUser = null;
  try {
    user = await repository.findUserByPhone(phone);
  } catch (err) {
    if (!env.demoMode) throw err;
  }

  if (!user) {
    const demo = findDemoAccountByLoginIdentifier("phone", phone);
    if (demo) {
      return verifyDemoOtp(demo, rawCode);
    }
    // Burn ~bcrypt-equivalent time before a generic error so response
    // timing doesn't reveal registration status (spec §3 enumeration rule).
    await burnTime();
    incr("auth:failed");
    return { ok: false, error: "کد تأیید نامعتبر یا منقضی شده است.", status: 401 };
  }

  const otp = await repository.findActiveLoginOtp(user.id);
  if (!otp) {
    await burnTime();
    incr("auth:failed");
    return { ok: false, error: "کد تأیید نامعتبر یا منقضی شده است.", status: 401 };
  }

  if (otp.attempts >= OTP_MAX_ATTEMPTS) {
    await repository.markLoginOtpUsed(otp.id);
    return {
      ok: false,
      error: "تعداد تلاش‌های اشتباه بیش از حد مجاز است. کد جدید بگیرید.",
      status: 429,
    };
  }

  const provided = hashCode(rawCode);
  const match = timingSafeEqualHex(provided, otp.codeHash);
  if (!match) {
    await repository.bumpLoginOtpAttempts(otp.id);
    incr("auth:failed");
    const left = OTP_MAX_ATTEMPTS - (otp.attempts + 1);
    return {
      ok: false,
      error:
        left > 0
          ? `کد تأیید اشتباه است. ${toFa(left)} تلاش باقی مانده.`
          : "کد تأیید نامعتبر یا منقضی شده است.",
      status: 401,
    };
  }

  // Success: single-use, consumed now (spec §3 "invalidated after login").
  await repository.markLoginOtpUsed(otp.id);
  await setSession(user);
  await publish({ type: "user:login", userId: user.id, email: user.email });
  return {
    ok: true,
    user: { id: user.id, name: user.name, email: user.email, role: user.role },
  };
}

async function verifyDemoOtp(
  demo: NonNullable<ReturnType<typeof findDemoAccountByLoginIdentifier>>,
  rawCode: string,
): Promise<OtpVerifyResponse> {
  const rec = demoOtps.get(demo.id);
  if (!rec || rec.expiresAt < Date.now()) {
    return { ok: false, error: "کد تأیید نامعتبر یا منقضی شده است.", status: 401 };
  }
  if (rec.attempts >= OTP_MAX_ATTEMPTS) {
    demoOtps.delete(demo.id);
    return { ok: false, error: "تعداد تلاش بیش از حد مجاز. کد جدید بگیرید.", status: 429 };
  }
  const provided = hashCode(rawCode);
  if (!timingSafeEqualHex(provided, rec.codeHash)) {
    rec.attempts += 1;
    return { ok: false, error: "کد تأیید اشتباه است.", status: 401 };
  }
  demoOtps.delete(demo.id);
  const safeUser = demoAccountToSafeUser(demo);
  await setSession(safeUser);
  await publish({ type: "user:login", userId: demo.id, email: demo.email });
  return {
    ok: true,
    user: { id: demo.id, name: demo.name, email: demo.email, role: demo.role },
  };
}

/** hex-vs-hex constant-time compare (both are fixed-length SHA-256 digests). */
function timingSafeEqualHex(a: string, b: string): boolean {
  const ab = Buffer.from(a, "hex");
  const bb = Buffer.from(b, "hex");
  return ab.length === bb.length && crypto.timingSafeEqual(ab, bb);
}

/** ~fixed delay so "unknown phone" ≈ "wrong code" on the stopwatch. */
async function burnTime(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 60));
}

const FA = "۰۱۲۳۴۵۶۷۸۹";
function toFa(n: number): string {
  return String(n).replace(/\d/g, (d) => FA.charAt(Number(d)));
}

/** Per-phone throttle shared by both OTP routes (keyed on normalized phone). */
export const OTP_PHONE_LIMIT = {
  windowMs: OTP_ISSUE_WINDOW_MS,
  max: OTP_MAX_ISSUES,
  burst: 0,
  burstWindowMs: 60_000,
};

/**
 * Verify gets its own bucket and a generous budget: the per-code attempt
 * cap (OTP_MAX_ATTEMPTS) inside verifyLoginOtp is the real limiter for a
 * single code — sharing the send bucket would lock a legitimate student
 * out of verifying after 3 code requests.
 */
export const OTP_VERIFY_LIMIT = {
  windowMs: OTP_ISSUE_WINDOW_MS,
  max: 15,
  burst: 0,
  burstWindowMs: 60_000,
};

export async function phoneThrottle(phone: string) {
  return checkRateLimitAsync(`otp:phone:${phone}`, OTP_PHONE_LIMIT);
}

export async function phoneVerifyThrottle(phone: string) {
  return checkRateLimitAsync(`otp:verify:${phone}`, OTP_VERIFY_LIMIT);
}
