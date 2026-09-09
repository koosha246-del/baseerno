import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/session";
import { repository } from "@/lib/db/repository";
import { hashPassword, generateFixedPassword } from "@/lib/auth/password";
import { isSameOriginRequest, csrfRejectedResponse } from "@/lib/csrf";
import { withRateLimit } from "@/lib/api-middleware";
import { RATE_LIMIT_PRESETS } from "@/lib/rate-limit";

/**
 * Admin-triggered password reset (spec §7).
 *
 * The fixed student password only changes when an authorized admin does
 * THIS: mint a new system password, replace the hash, bump tokenVersion so
 * every existing JWT of that account dies immediately (the same revocation
 * path updatePassword uses), and consume any outstanding SMS OTPs.
 *
 * The new plaintext is returned exactly once for the admin to hand to the
 * student — same one-time rule as account creation.
 */
const schema = z.object({
  userId: z.string().min(1, "شناسه کاربر نامعتبر است."),
});

async function resetHandler(req: Request) {
  if (!isSameOriginRequest(req)) {
    return csrfRejectedResponse();
  }
  const admin = await getCurrentUser();
  if (!admin || admin.role !== "ADMIN") {
    return NextResponse.json({ error: "دسترسی غیرمجاز." }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "بدنه درخواست نامعتبر است." }, { status: 400 });
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return NextResponse.json({ error: first?.message ?? "ورودی نامعتبر." }, { status: 422 });
  }

  const target = await repository.findUserById(parsed.data.userId);
  if (!target) {
    return NextResponse.json({ error: "کاربر یافت نشد." }, { status: 404 });
  }
  // Admins rotate their own password via /api/user/password; resetting an
  // admin through this bulk endpoint is always a mistake or an attack.
  if (target.role === "ADMIN") {
    return NextResponse.json(
      { error: "رمز حساب‌های مدیر از این مسیر قابل ریست نیست." },
      { status: 403 },
    );
  }

  const password = generateFixedPassword();
  const ok = await repository.updatePassword(target.id, await hashPassword(password));
  if (!ok) {
    return NextResponse.json({ error: "ریست رمز با خطا مواجه شد." }, { status: 500 });
  }
  // updatePassword bumps tokenVersion (kills sessions); outstanding OTPs
  // must die too so a pending SMS code can't log in post-reset.
  await repository.invalidateUserLoginOtps(target.id);

  return NextResponse.json({
    ok: true,
    user: { id: target.id, name: target.name },
    credentials: {
      username: target.nationalId ?? target.email,
      password,
    },
  });
}

/** SENSITIVE preset — credential mutation, strictest budget. */
export const POST = withRateLimit(resetHandler, RATE_LIMIT_PRESETS.SENSITIVE, {
  keyPrefix: "admin:reset-password",
});
