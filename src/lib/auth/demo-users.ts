/**
 * Demo accounts — used ONLY when `DEMO_MODE=true` and PostgreSQL is
 * unreachable, so the app can be explored without a database.
 *
 * The credentials mirror the seeded dev users (password `123456`) so the
 * same accounts work whether the DB is up or down. Never enabled in
 * production (env.ts rejects it at startup).
 */
import type { SafeUser } from "@/lib/db/types";
import { normalizePhone, toLatinDigits } from "./identifiers";

export interface DemoAccount {
  id: string;
  name: string;
  email: string;
  role: SafeUser["role"];
  password: string;
  avatar: string | null;
  phone: string | null;
  /** کد ملی demo login — password path (valid checksum; student: 0084579129). */
  nationalId: string | null;
  className: string | null;
  teacherId: string | null;
  bio: string | null;
}

export const DEMO_ACCOUNTS: DemoAccount[] = [
  {
    id: "demo_student",
    name: "دانشجوی آزمایشی",
    email: "student@baseerno.ir",
    role: "STUDENT",
    password: "123456",
    avatar: null,
    phone: "+989120000001",
    nationalId: "0084579129",
    className: "کلاس آزمایشی الف",
    teacherId: "demo_teacher",
    bio: "حساب آزمایشی (حالت دمو — بدون دیتابیس).",
  },
  {
    id: "demo_teacher",
    name: "مدرس آزمایشی",
    email: "teacher@baseerno.ir",
    role: "TEACHER",
    password: "123456",
    avatar: null,
    phone: "+989120000002",
    nationalId: null,
    className: null,
    teacherId: null,
    bio: "حساب آزمایشی (حالت دمو — بدون دیتابیس).",
  },
  {
    id: "demo_admin",
    name: "مدیر آزمایشی",
    email: "admin@baseerno.ir",
    role: "ADMIN",
    password: "123456",
    avatar: null,
    phone: "+989120000003",
    nationalId: null,
    className: null,
    teacherId: null,
    bio: "حساب آزمایشی (حالت دمو — بدون دیتابیس).",
  },
];

/** Find a demo account by email (case-insensitive). */
export function findDemoAccount(email: string): DemoAccount | undefined {
  const normalized = email.trim().toLowerCase();
  return DEMO_ACCOUNTS.find((a) => a.email.toLowerCase() === normalized);
}

/** Find a demo account by id (used when resolving a session token). */
export function findDemoAccountById(id: string): DemoAccount | undefined {
  return DEMO_ACCOUNTS.find((a) => a.id === id);
}

/**
 * Find a demo account by national ID (username login) or normalized phone
 * (OTP login). Both compare against already-normalized stored values.
 */
export function findDemoAccountByLoginIdentifier(
  kind: "nationalId" | "phone",
  value: string,
): DemoAccount | undefined {
  if (kind === "nationalId") {
    const digits = toLatinDigits(value);
    return DEMO_ACCOUNTS.find((a) => a.nationalId === digits);
  }
  const norm = normalizePhone(value);
  if (!norm || norm.error) return undefined;
  return DEMO_ACCOUNTS.find((a) => a.phone === norm.value);
}

/** Convert a demo account to the public SafeUser shape. */
export function demoAccountToSafeUser(account: DemoAccount): SafeUser {
  const now = new Date().toISOString();
  return {
    id: account.id,
    name: account.name,
    email: account.email,
    role: account.role,
    avatar: account.avatar,
    phone: account.phone,
    nationalId: account.nationalId,
    className: account.className,
    teacherId: account.teacherId,
    bio: account.bio,
    tokenVersion: 0,
    createdAt: now,
    updatedAt: now,
  };
}
