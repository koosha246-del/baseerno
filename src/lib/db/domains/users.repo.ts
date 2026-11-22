/**
 * Users domain — user CRUD, password resets, role counts, login-identifier
 * lookups (nationalId / phone / email) and SMS login OTP lifecycle.
 */
import { prisma, toSafe } from "../prisma-client";
import { type Role } from "@/generated/prisma/enums";
import crypto from "crypto";
import type { SafeUser } from "../types";

export async function findUserByEmail(email: string) {
  return prisma.user.findUnique({ where: { email: email.toLowerCase() } });
}

/** Full user row by normalized national ID (admin-created students). */
export async function findUserByNationalId(nationalId: string) {
  return prisma.user.findFirst({ where: { nationalId } });
}

/**
 * Full user row by phone. Stored phones are E.164 (+989…) but legacy seed
 * rows kept 0912… forms — match both so a formatting difference can never
 * produce a "not registered" answer for a real account (spec §5).
 */
export async function findUserByPhone(normalized: string) {
  const legacy = normalized.startsWith("+98") ? "0" + normalized.slice(3) : normalized;
  return prisma.user.findFirst({ where: { phone: { in: [normalized, legacy] } } });
}

export async function findUserById(id: string) {
  return prisma.user.findUnique({ where: { id } });
}

export async function findSafeUserById(id: string): Promise<SafeUser | null> {
  const u = await prisma.user.findUnique({ where: { id } });
  return u ? toSafe(u) : null;
}

export async function createUser(input: {
  name: string;
  email: string;
  passwordHash: string;
  role: Role;
  phone?: string | null;
  nationalId?: string | null;
  className?: string | null;
  teacherId?: string | null;
}): Promise<SafeUser> {
  const user = await prisma.user.create({
    data: {
      name: input.name,
      email: input.email.toLowerCase(),
      passwordHash: input.passwordHash,
      role: input.role,
      phone: input.phone ?? null,
      nationalId: input.nationalId ?? null,
      className: input.className ?? null,
      teacherId: input.teacherId ?? null,
    },
  });
  return toSafe(user);
}

/** First user matching ANY of the identifier fields (for login resolution). */
export async function findUserByAnyIdentifier(
  email?: string,
  nationalId?: string,
  phone?: string,
) {
  const or: Record<string, unknown>[] = [];
  if (email) or.push({ email: email.toLowerCase() });
  if (nationalId) or.push({ nationalId });
  if (phone) {
    const legacy = phone.startsWith("+98") ? "0" + phone.slice(3) : phone;
    or.push({ phone: { in: [phone, legacy] } });
  }
  if (!or.length) return null;
  return prisma.user.findFirst({ where: { OR: or } });
}

/* ─── SMS login OTP ─────────────────────────────────────────────── */

/** SHA-256 of the raw code — OTPs are never stored in plaintext. */
export function hashOtpCode(code: string): string {
  return crypto.createHash("sha256").update(code).digest("hex");
}

export interface LoginOtpRow {
  id: string;
  userId: string;
  codeHash: string;
  expiresAt: Date;
  used: boolean;
  attempts: number;
}

export async function createLoginOtp(input: {
  userId: string;
  codeHash: string;
  ttlMs: number;
}): Promise<LoginOtpRow> {
  return prisma.loginOtp.create({
    data: {
      userId: input.userId,
      codeHash: input.codeHash,
      expiresAt: new Date(Date.now() + input.ttlMs),
    },
    select: { id: true, userId: true, codeHash: true, expiresAt: true, used: true, attempts: true },
  });
}

/** Newest unused, unexpired OTP for a user (the one a verify must match). */
export async function findActiveLoginOtp(userId: string): Promise<LoginOtpRow | null> {
  return prisma.loginOtp.findFirst({
    where: { userId, used: false, expiresAt: { gt: new Date() } },
    orderBy: { createdAt: "desc" },
    select: { id: true, userId: true, codeHash: true, expiresAt: true, used: true, attempts: true },
  });
}

export async function markLoginOtpUsed(id: string): Promise<void> {
  await prisma.loginOtp.update({ where: { id }, data: { used: true } });
}

export async function bumpLoginOtpAttempts(id: string): Promise<void> {
  await prisma.loginOtp.update({ where: { id }, data: { attempts: { increment: 1 } } });
}

export async function invalidateUserLoginOtps(userId: string): Promise<void> {
  await prisma.loginOtp.updateMany({ where: { userId, used: false }, data: { used: true } });
}

/** Count of OTPs issued for a user in the last windowMs (per-phone budget). */
export async function countRecentLoginOtps(userId: string, windowMs: number): Promise<number> {
  return prisma.loginOtp.count({
    where: { userId, createdAt: { gt: new Date(Date.now() - windowMs) } },
  });
}

export async function listUsers(opts?: {
  role?: Role;
  take?: number;
  skip?: number;
  ids?: string[];
  orderBy?: "createdAt" | "name";
}): Promise<SafeUser[]> {
  const users = await prisma.user.findMany({
    where: {
      ...(opts?.role ? { role: opts.role } : {}),
      ...(opts?.ids ? { id: { in: opts.ids } } : {}),
    },
    orderBy: opts?.orderBy === "name" ? { name: "asc" } : { createdAt: "desc" },
    take: opts?.take,
    skip: opts?.skip,
  });
  return users.map(toSafe);
}

/**
 * Authorization primitive: is `studentId` on this teacher's roster?
 *
 * "Roster" = directly assigned (User.teacherId) OR enrolled in one of the
 * teacher's courses. One query for the enrollment half (instead of loading
 * every course + every enrollment, the old N+1 in report-card access).
 */
export async function isStudentOnTeacherRoster(
  teacherId: string,
  studentId: string,
): Promise<boolean> {
  const enrolled = await prisma.enrollment.findFirst({
    where: { userId: studentId, course: { mentorId: teacherId } },
    select: { id: true },
  });
  if (enrolled) return true;

  const assigned = await prisma.user.findFirst({
    where: { id: studentId, teacherId },
    select: { id: true },
  });
  return Boolean(assigned);
}

export async function countUsers(
  opts?: { role?: Role },
  db: typeof prisma = prisma,
): Promise<number> {
  return db.user.count({ where: opts?.role ? { role: opts.role } : undefined });
}

export async function updateUser(
  id: string,
  patch: Partial<{
    name: string;
    phone: string;
    bio: string;
    // `null` clears the avatar — the profile route's Zod schema accepts a
    // nullable avatar so users can remove their photo.
    avatar: string | null;
    twoFactorSecret: string | null;
    twoFactorEnabled: boolean;
  }>,
): Promise<SafeUser | null> {
  try {
    const user = await prisma.user.update({ where: { id }, data: patch });
    return toSafe(user);
  } catch {
    return null;
  }
}

export async function updateTwoFactor(
  id: string,
  patch: { twoFactorSecret: string | null; twoFactorEnabled: boolean },
): Promise<SafeUser | null> {
  try {
    const user = await prisma.user.update({
      where: { id },
      data: {
        ...patch,
        // Same revocation pattern as updatePassword: a 2FA config change
        // invalidates every token issued before it. The route handler
        // re-issues the current device's cookie with the returned
        // tokenVersion, so only OTHER sessions get revoked.
        tokenVersion: { increment: 1 },
      },
    });
    return toSafe(user);
  } catch {
    return null;
  }
}

export async function countByRole(db: typeof prisma = prisma): Promise<Record<Role, number>> {
  // groupBy is not soft-delete aware; deleted accounts must not inflate the
  // admin dashboard's user counts.
  const groups = await db.user.groupBy({
    by: ["role"],
    where: { deletedAt: null },
    _count: true,
  });
  const counts: Record<string, number> = { STUDENT: 0, TEACHER: 0, ADMIN: 0 };
  for (const g of groups) counts[g.role] = g._count;
  return counts as Record<Role, number>;
}

export async function updatePassword(id: string, passwordHash: string): Promise<boolean> {
  try {
    // Bump tokenVersion so every existing JWT for this user becomes
    // invalid (session revocation on password change/reset).
    await prisma.user.update({
      where: { id },
      data: { passwordHash, tokenVersion: { increment: 1 } },
    });
    return true;
  } catch {
    return false;
  }
}

/* ─── Password Resets ─────────────────────────────────────────── */

/**
 * Reset tokens are high-entropy (256-bit) single-use secrets, but storing
 * them in PLAINTEXT means a DB read/dump hands over live account-takeover
 * links. We persist a SHA-256 digest instead; the raw token is returned
 * ONCE (for the email link) and never stored. Lookup/claim hash the
 * presented token and compare — same pattern as a password hash.
 *
 * Column type is unchanged (a 64-char hex digest fits the existing
 * String @unique), so this needs no schema migration; pre-existing
 * plaintext rows are single-use and expire within the hour anyway.
 */
export function hashResetToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export async function createPasswordReset(userId: string): Promise<{ token: string }> {
  const token = crypto.randomBytes(32).toString("hex");
  await prisma.passwordReset.create({
    data: {
      userId,
      token: hashResetToken(token),
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    },
  });
  // Return the RAW token — it is the only copy that ever leaves this
  // function, and it belongs in the emailed reset link / dev log.
  return { token };
}

export async function findValidResetToken(rawToken: string) {
  return prisma.passwordReset.findFirst({
    where: {
      token: hashResetToken(rawToken),
      used: false,
      expiresAt: { gt: new Date() },
    },
  });
}

export async function markResetTokenUsed(rawToken: string): Promise<void> {
  await prisma.passwordReset.updateMany({
    where: { token: hashResetToken(rawToken) },
    data: { used: true },
  });
}
