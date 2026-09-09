/**
 * SMS gateway — Kavenegar (Iranian provider) with a zero-config MOCK fallback.
 *
 * Mirrors the email.ts philosophy: an unconfigured system must never hard-
 * fail a user flow. When KAVENEGAR_API_KEY is unset, sendSms() logs the
 * message to the server console (dev only — production logs are masked)
 * and reports success, so the OTP login flow can be exercised end-to-end
 * locally without an SMS contract. The HTTP layer NEVER receives the code
 * back — only a developer reading the server stdout.
 *
 * Kavenegar's plain-text send API:
 *   POST https://api.kavenegar.com/v1/<key>/sms/send.json
 *   form-encoded: receptor, sender, message
 */
import { env } from "./env";

export interface SendSmsResult {
  ok: boolean;
  /** True when no API key is configured and the SMS was only logged. */
  mocked: boolean;
}

export async function sendSms(to: string, message: string): Promise<SendSmsResult> {
  const key = env.KAVENEGAR_API_KEY;

  if (!key) {
    if (env.isDevelopment || env.isTest) {
      // Dev/test: print the full message so the OTP flow is testable.
      console.log(`[SMS MOCK] To: ${to} | ${message}`);
    } else {
      console.log(`[SMS] no provider configured for: ${maskPhone(to)}`);
    }
    return { ok: true, mocked: true };
  }

  try {
    const body = new URLSearchParams({
      receptor: to,
      sender: env.SMS_FROM ?? "",
      message,
    });
    const res = await fetch(`https://api.kavenegar.com/v1/${key}/sms/send.json`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
      signal: AbortSignal.timeout(8000),
    });
    // Kavenegar returns { return: { status, ... } } — a 200 alone is not
    // enough; check the nested status code (1 = success/queued).
    const data = (await res.json().catch(() => null)) as
      | { return?: { status?: number } }
      | null;
    const status = data?.return?.status;
    if (!res.ok || !status || status >= 300) {
      console.error(`[sms] Kavenegar rejected send (http=${res.status}, status=${status ?? "?"})`);
      return { ok: false, mocked: false };
    }
    return { ok: true, mocked: false };
  } catch (err) {
    console.error("[sms] Kavenegar request failed:", (err as Error).message);
    return { ok: false, mocked: false };
  }
}

/** Mask an Iranian mobile to +98912***4567 shape for safe logging. */
export function maskPhone(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 6) return "***";
  return `${digits.slice(0, 5)}***${digits.slice(-4)}`;
}
