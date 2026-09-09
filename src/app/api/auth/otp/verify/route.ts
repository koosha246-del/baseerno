import { NextResponse } from "next/server";
import { verifyLoginOtp, verifyOtpSchema, phoneVerifyThrottle } from "@/lib/useCases/auth/otp";
import { normalizePhone } from "@/lib/auth/identifiers";
import { isSameOriginRequest, csrfRejectedResponse } from "@/lib/csrf";
import { withRateLimit } from "@/lib/api-middleware";
import { RATE_LIMIT_PRESETS } from "@/lib/rate-limit";

/**
 * POST /api/auth/otp/verify  { phone, code }
 *
 * Verifies an SMS login code and, on success, sets the session cookie.
 * Per-IP AUTH preset rate-limit plus a per-phone verify budget separate
 * from the send bucket (phoneVerifyThrottle) — the per-code attempt cap
 * in the use case is the second layer against guessing.
 */
async function verifyHandler(req: Request) {
  if (!isSameOriginRequest(req)) {
    return csrfRejectedResponse();
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "بدنه درخواست نامعتبر است." }, { status: 400 });
  }

  const parsed = verifyOtpSchema.safeParse(body);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return NextResponse.json({ error: first?.message ?? "ورودی نامعتبر." }, { status: 422 });
  }

  const norm = normalizePhone(parsed.data.phone);
  if (norm && !norm.error && norm.value) {
    const limit = await phoneVerifyThrottle(norm.value);
    if (!limit.success) {
      return NextResponse.json(
        { error: "تعداد تلاش بیش از حد مجاز. کمی بعد دوباره تلاش کنید." },
        { status: 429, headers: { "Retry-After": String(limit.retryAfter) } },
      );
    }
  }

  const result = await verifyLoginOtp(parsed.data.phone, parsed.data.code);
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }
  return NextResponse.json({ user: result.user });
}

/** AUTH: max=5, burst=2 per minute per IP. */
export const POST = withRateLimit(verifyHandler, RATE_LIMIT_PRESETS.AUTH, {
  keyPrefix: "auth:otp-verify",
});
