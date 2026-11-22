/**
 * UseCase: Login a user.
 *
 * Verifies credentials, sets the session cookie, and publishes the
 * `user:login` event.  The route handler stays thin: parse → validate →
 * call use case → respond.
 */

import { z } from "zod";
import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { repository } from "@/lib/db/repository";
import { verifyPassword } from "@/lib/auth/password";
import { setSession } from "@/lib/auth/session";
import { publish } from "@/lib/events";
import { verifyCode } from "@/lib/security/totp";
import { incr } from "@/lib/metrics";
import { env } from "@/lib/env";
import { parseIdentifier } from "@/lib/auth/identifiers";
import {
  checkLoginLock,
  clearLoginFailures,
  loginGuardKey,
  recordLoginFailure,
} from "@/lib/auth/login-guard";
import {
  findDemoAccount,
  findDemoAccountByLoginIdentifier,
  demoAccountToSafeUser,
} from "@/lib/auth/demo-users";

export const loginSchema = z
  .object({
    /** Email — legacy shape; kept so existing tests/clients keep working. */
    email: z.string().email("ایمیل معتبر نیست.").optional(),
    /** کد ملی / موبایل / ایمیل — the unified username field (spec §2-A). */
    username: z.string().min(1, "نام کاربری را وارد کنید.").optional(),
    password: z.string().min(1, "رمز عبور را وارد کنید."),
    /** 6-digit TOTP code — required when the user has 2FA enabled. */
    twoFactorCode: z.string().length(6).optional(),
  })
  .refine((v) => Boolean(v.email || v.username), {
    message: "نام کاربری یا ایمیل الزامی است.",
  });

export type LoginInput = z.infer<typeof loginSchema>;

export interface LoginResult {
  ok: true;
  user: {
    id: string;
    name: string;
    email: string;
    role: string;
  };
}

export interface LoginError {
  ok: false;
  error: string;
  status: number;
  /** Set on 429 — seconds until another attempt is allowed. */
  retryAfter?: number;
}

export interface LoginTwoFactorRequired {
  ok: false;
  requiresTwoFactor: true;
  status: 403;
}

export type LoginResponse = LoginResult | LoginError | LoginTwoFactorRequired;

type DbUser = Awaited<ReturnType<typeof repository.findUserByEmail>>;

/**
 * Bcrypt hash of a random string nobody knows. Unknown emails still run a
 * full bcrypt compare against this so the response time of "no such user"
 * matches "wrong password" — otherwise the identical Persian error message
 * is defeated by a stopwatch (account enumeration).
 */
const DUMMY_PASSWORD_HASH = "$2b$12$qaB6xA6T1QeycvOATepgbe4wd3V/EWFNuikplEHZks2euir74whaS";

/**
 * Resolve the login identifier — email (legacy field or @-containing
 * username) or nationalId/phone from the username box — to a user row.
 * All shapes are normalized server-side (parseIdentifier) before the
 * lookup, so ۰۰۸۴۵۷۹۱۲۹ / 0084-579-129 / 0084579129 hit the same row.
 */
async function resolveIdentifier(input: LoginInput): Promise<{
  user: DbUser;
  /** The normalized value, so demo fallback can search by the same key. */
  id: { kind: "email" | "phone" | "nationalId"; value: string } | null;
  error?: string;
}> {
  if (input.username && !input.username.includes("@")) {
    const parsed = parseIdentifier(input.username);
    if (parsed.error || !parsed.value) return { user: null, id: null, error: parsed.error };
    if (parsed.kind === "nationalId") {
      return { user: await repository.findUserByNationalId(parsed.value), id: parsed };
    }
    return { user: await repository.findUserByPhone(parsed.value), id: parsed };
  }
  const email = (input.username ?? input.email ?? "").trim().toLowerCase();
  return { user: await repository.findUserByEmail(email), id: { kind: "email", value: email } };
}

export async function loginUser(input: LoginInput): Promise<LoginResponse> {
  // Per-account brute-force guard (B-09). Checked before any DB work so a
  // locked account cannot even burn a bcrypt compare.
  const guardKey = loginGuardKey(input);
  const lock = checkLoginLock(guardKey);
  if (lock.locked) {
    await publish({
      type: "user:login-failed",
      userId: null,
      identifierKind: "unknown",
      reason: "password",
      locked: true,
    });
    return {
      ok: false,
      error: "تعداد تلاش‌های ناموفق زیاد است. کمی بعد دوباره تلاش کنید.",
      status: 429,
      retryAfter: lock.retryAfter,
    };
  }

  let resolved: Awaited<ReturnType<typeof resolveIdentifier>>;
  try {
    resolved = await resolveIdentifier(input);
  } catch (err) {
    // DB unreachable. In demo mode we fall back to the built-in demo
    // accounts so the app can be explored without PostgreSQL; otherwise
    // rethrow so the middleware answers 503 "دیتابیس در دسترس نیست".
    if (!env.demoMode) throw err;
    // Derive the identifier locally (no DB round-trip) so the demo
    // fallback below can still match by email/phone/nationalId —
    // with id: null the fallback would never fire and demo login
    // would break exactly when the DB is down (its whole purpose).
    if (input.username && !input.username.includes("@")) {
      const parsed = parseIdentifier(input.username);
      resolved =
        parsed.error || !parsed.value
          ? { user: null, id: null }
          : { user: null, id: { kind: parsed.kind, value: parsed.value } };
    } else {
      const email = (input.username ?? input.email ?? "").trim().toLowerCase();
      resolved = { user: null, id: { kind: "email", value: email } };
    }
  }
  if (resolved.error) {
    return { ok: false, error: resolved.error, status: 422 };
  }
  const user = resolved.user;

  if (!user) {
    // Demo fallback (only reached when demoMode is on and the DB lookup
    // failed or found nothing). Matches email, nationalId, and phone.
    if (env.demoMode && resolved.id) {
      const demo =
        resolved.id.kind === "email"
          ? findDemoAccount(resolved.id.value)
          : findDemoAccountByLoginIdentifier(resolved.id.kind, resolved.id.value);
      if (demo) {
        const inputBuf = Buffer.from(input.password, "utf8");
        const demoBuf = Buffer.from(demo.password, "utf8");
        const passwordMatch = inputBuf.length === demoBuf.length && timingSafeEqual(inputBuf, demoBuf);
        if (passwordMatch) {
          clearLoginFailures(guardKey);
          const safeUser = demoAccountToSafeUser(demo);
          await setSession(safeUser);
          await publish({ type: "user:login", userId: demo.id, email: demo.email });
          return {
            ok: true,
            user: {
              id: demo.id,
              name: demo.name,
              email: demo.email,
              role: demo.role,
            },
          };
        }
      }
    }
    incr("auth:failed");
    // Burn the same bcrypt time as the real wrong-password path below.
    await verifyPassword(input.password, DUMMY_PASSWORD_HASH);
    const gate = recordLoginFailure(guardKey);
    await publish({
      type: "user:login-failed",
      userId: null,
      identifierKind: resolved.id?.kind ?? "unknown",
      reason: "unknown",
      locked: gate.locked,
    });
    return { ok: false, error: "نام کاربری یا رمز عبور اشتباه است.", status: 401 };
  }

  const ok = await verifyPassword(input.password, user.passwordHash);
  if (!ok) {
    incr("auth:failed");
    const gate = recordLoginFailure(guardKey);
    await publish({
      type: "user:login-failed",
      userId: user.id,
      identifierKind: resolved.id?.kind ?? "unknown",
      reason: "password",
      locked: gate.locked,
    });
    return { ok: false, error: "نام کاربری یا رمز عبور اشتباه است.", status: 401 };
  }

  // 2FA gate: when enabled, the TOTP code is mandatory before a session.
  const twoFactorEnabled =
    (user as { twoFactorEnabled?: boolean }).twoFactorEnabled ?? false;
  const twoFactorSecret =
    (user as { twoFactorSecret?: string | null }).twoFactorSecret ?? null;

  // Defensive fallback: `enabled && !secret` is an inconsistent row (only
  // reachable via a manual DB edit — the enable handler writes both
  // atomically). Treat it as "no 2FA" so the user is never locked out.
  if (twoFactorEnabled && twoFactorSecret) {
    if (!input.twoFactorCode) {
      return { ok: false, requiresTwoFactor: true, status: 403 };
    }
    if (!verifyCode(twoFactorSecret, input.twoFactorCode)) {
      incr("auth:failed");
      const gate = recordLoginFailure(guardKey);
      await publish({
        type: "user:login-failed",
        userId: user.id,
        identifierKind: resolved.id?.kind ?? "unknown",
        reason: "2fa",
        locked: gate.locked,
      });
      return { ok: false, error: "کد تأیید دومرحله‌ای اشتباه است.", status: 401 };
    }
  }

  // Successful authentication clears the failure budget.
  clearLoginFailures(guardKey);

  // Set session cookie
  await setSession(user);

  // Publish event — no built-in side effects yet, but extensible (e.g.
  // security audit log, login alerts).
  await publish({ type: "user:login", userId: user.id, email: user.email });

  // Whitelist the fields sent to the client — never spread the whole row
  // (that would leak passwordHash, twoFactorSecret, etc.).
  return {
    ok: true,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    },
  };
}

/** Convert a UseCase response to a NextResponse. */
export function buildUseCaseResponse(result: LoginResponse): NextResponse {
  if (result.ok) {
    return NextResponse.json({ user: result.user });
  }
  if ("requiresTwoFactor" in result) {
    return NextResponse.json(
      { error: "کد تأیید دومرحله‌ای الزامی است.", requiresTwoFactor: true },
      { status: 403 },
    );
  }
  return NextResponse.json(
    { error: result.error, ...(result.retryAfter ? { retryAfter: result.retryAfter } : {}) },
    {
      status: result.status,
      ...(result.retryAfter ? { headers: { "Retry-After": String(result.retryAfter) } } : {}),
    },
  );
}
