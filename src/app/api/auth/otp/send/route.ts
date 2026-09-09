import { NextResponse } from "next/server";
import {
  sendLoginOtp,
  sendOtpSchema,
  phoneThrottle,
} from "@/lib/useCases/auth/otp";
import { normalizePhone } from "@/lib/auth/identifiers";
import { isSameOriginRequest, csrfRejectedResponse } from "@/lib/csrf";
import { withRateLimit } from "@/lib/api-middleware";
import { RATE_LIMIT_PRESETS } from "@/lib/rate-limit";

/**
 * POST /api/auth/otp/send  { phone }
 *
 * Sends an SMS login code to the (normalized) phone. Always answers
 * { ok: true } on a well-formed request — including for phones that are
 * not registered — so it cannot be used to enumerate accounts (spec §3).
 *
 * Two throttles:
 *   - per IP via withRateLimit (AUTH preset),
 *   - per phone via phoneThrottle (3 issues / 15 min) inside the use case.
 */
async function sendHandler(req: Request) {
  if (!isSameOriginRequest(req)) {
    return csrfRejectedResponse();
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "بدنه درخواست نامعتبر است." }, { status: 400 });
  }

  const parsed = sendOtpSchema.safeParse(body);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return NextResponse.json({ error: first?.message ?? "ورودی نامعتبر." }, { status: 422 });
  }

  const norm = normalizePhone(parsed.data.phone);
  if (norm && !norm.error && norm.value) {
    const limit = await phoneThrottle(norm.value);
    if (!limit.success) {
      return NextResponse.json(
        { error: "درخواست کد بیش از حد مجاز. کمی بعد دوباره تلاش کنید." },
        { status: 429, headers: { "Retry-After": String(limit.retryAfter) } },
      );
    }
  }

  const result = await sendLoginOtp(parsed.data.phone);
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }
  // Non-revealing: never indicate whether the phone exists.
  return NextResponse.json({ ok: true });
}

/** AUTH: max=5, burst=2 per minute per IP. */
export const POST = withRateLimit(sendHandler, RATE_LIMIT_PRESETS.AUTH, {
  keyPrefix: "auth:otp-send",
});
