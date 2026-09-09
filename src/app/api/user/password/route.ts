import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser, clearSession } from "@/lib/auth/session";
import { repository } from "@/lib/db/repository";
import { verifyPassword, hashPassword } from "@/lib/auth/password";
import { isSameOriginRequest, csrfRejectedResponse } from "@/lib/csrf";
import { withRateLimit } from "@/lib/api-middleware";
import { RATE_LIMIT_PRESETS } from "@/lib/rate-limit";

const schema = z.object({
  currentPassword: z.string().min(1, "رمز عبور فعلی را وارد کنید."),
  newPassword: z.string().min(6, "رمز عبور جدید باید حداقل ۶ کاراکتر باشد."),
});

async function changePasswordHandler(req: Request) {
  // CSRF: password change mutates the authenticated user's credentials.
  if (!isSameOriginRequest(req)) {
    return csrfRejectedResponse();
  }

  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "احراز هویت نشده." }, { status: 401 });
  }

  // Product rule (spec §7): admin-provisioned students (identified by a
  // nationalId) hold a FIXED system-generated password — rotation must go
  // through the audited admin reset (which re-displays the new one-time
  // secret). Self-registered students (no nationalId, password chosen at
  // signup) keep normal self-service rotation.
  if (user.role === "STUDENT" && user.nationalId) {
    return NextResponse.json(
      { error: "رمز حساب دانش‌آموز فقط توسط مدیر قابل تغییر است." },
      { status: 403 },
    );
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

  const fullUser = await repository.findUserById(user.id);
  if (!fullUser) {
    return NextResponse.json({ error: "کاربر یافت نشد." }, { status: 404 });
  }

  const ok = await verifyPassword(parsed.data.currentPassword, fullUser.passwordHash);
  if (!ok) {
    return NextResponse.json({ error: "رمز عبور فعلی اشتباه است." }, { status: 400 });
  }

  const newHash = await hashPassword(parsed.data.newPassword);
  await repository.updatePassword(user.id, newHash);

  // Invalidate the current session (tokenVersion bumped above) so the
  // password change takes effect immediately and the old cookie can't
  // be replayed with the previous credentials.
  await clearSession();

  return NextResponse.json({ ok: true });
}

/** SENSITIVE: max=5, burst=2 per minute — critical for password security. */
export const PATCH = withRateLimit(changePasswordHandler, RATE_LIMIT_PRESETS.AUTH, {
  keyPrefix: "auth:change-password",
});