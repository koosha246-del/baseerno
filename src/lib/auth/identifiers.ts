/**
 * Login identifier normalization & classification.
 *
 * The login "username" field accepts three shapes and the backend decides
 * which it got (never trust a client-declared kind):
 *   - کد ملی (national ID): 10 digits, classic IR pattern (last digit not 0)
 *   - شماره موبایل (phone): 09xxxxxxxxx / +989xxxxxxxxx / 9xxxxxxxxx
 *   - ایمیل: anything containing @ (kept as the legacy path for
 *     teachers/admins and pre-nationalId students)
 *
 * Persian/Arabic digits are folded to Latin FIRST — users paste Persian
 * digits from SMS apps constantly. Formatting differences must never
 * create a second account or a failed lookup (§5 of the spec).
 */

const FA_DIGITS = "۰۱۲۳۴۵۶۷۸۹";
const AR_DIGITS = "٠١٢٣٤٥٦٧٨٩";

/** Convert Persian/Arabic numerals to Latin and trim spaces/ZWNJ. */
export function toLatinDigits(input: string): string {
  return input
    .replace(/[۰-۹]/g, (d) => String(FA_DIGITS.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String(AR_DIGITS.indexOf(d)))
    // Drop zero-width/bidi format controls (ZWNJ U+200C, ZWSP U+200B,
    // LRM/RLM U+200E/F … — the ones Persian copy-paste actually injects
    // and .trim() keeps), then collapse exotic spaces to plain ones.
    .replace(/[\u200B-\u200F\u2060\uFEFF]/g, "")
    .replace(/[\u00A0\u2000-\u200A\u202F\u205F\u3000]/g, " ")
    .trim();
}

export type IdentifierKind = "email" | "phone" | "nationalId";

export interface Identifier {
  kind: IdentifierKind;
  /** Normalized, storage-comparable value. */
  value: string;
  /** Validation error in Persian; value is unusable when set. */
  error?: string;
}

/**
 * Validate + normalize an Iranian national ID.
 * Format: 10 digits, repeated-identical-digit strings rejected, checksum
 * (mod-11 with the 10th digit as check) — the classic documented algorithm.
 */
export function normalizeNationalId(raw: string): Identifier | null {
  const digits = toLatinDigits(raw).replace(/[-\s]/g, "");
  if (!/^\d{10}$/.test(digits)) {
    return {
      kind: "nationalId",
      value: "",
      error: "کد ملی باید ۱۰ رقم باشد.",
    };
  }
  if (/^(\d)\1{9}$/.test(digits)) {
    return { kind: "nationalId", value: "", error: "کد ملی واردشده نامعتبر است." };
  }
  const check = Number(digits[9]);
  let sum = 0;
  for (let i = 0; i < 9; i++) sum += Number(digits[i]) * (10 - i);
  const rem = sum % 11;
  const valid = rem < 2 ? check === rem : check === 11 - rem;
  if (!valid) {
    return { kind: "nationalId", value: "", error: "کد ملی واردشده نامعتبر است." };
  }
  return { kind: "nationalId", value: digits };
}

/**
 * Normalize an Iranian mobile to E.164-ish `+98XXXXXXXXXX`.
 * Accepts: 09121234567, +989121234567, 989121234567, 9121234567,
 * 00989121234567 — all canonicalize identically so stored vs entered
 * values match regardless of how the admin typed the phone.
 */
export function normalizePhone(raw: string): Identifier | null {
  let digits = toLatinDigits(raw).replace(/[^\d+]/g, "");
  if (digits.startsWith("0098")) digits = "+98" + digits.slice(4);
  else if (digits.startsWith("+98")) digits = "+98" + digits.slice(3);
  else if (digits.startsWith("98") && digits.length === 12) digits = "+98" + digits.slice(2);
  else if (digits.startsWith("0")) digits = "+98" + digits.slice(1);
  else if (/^\d{10}$/.test(digits)) digits = "+98" + digits;
  if (!/^\+989\d{9}$/.test(digits)) {
    return { kind: "phone", value: "", error: "شماره موبایل معتبر نیست." };
  }
  return { kind: "phone", value: digits };
}

/**
 * Classify + normalize whatever the user typed into the username/phone box.
 * `email` is intentionally NOT validated with full RFC strictness here —
 * it just needs to be recognizable; auth queries by exact stored value.
 */
export function parseIdentifier(raw: string): Identifier {
  const trimmed = toLatinDigits(raw);
  if (trimmed.includes("@")) {
    const value = trimmed.toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
      return { kind: "email", value: "", error: "ایمیل معتبر نیست." };
    }
    return { kind: "email", value };
  }
  // ORDER MATTERS: national IDs frequently start with 0 (e.g. 0084579129)
  // and an Iranian mobile in local form is 0 + 10 digits (11 total). So a
  // bare 10-digit run can only ever be a national ID — classify it as such
  // BEFORE the phone-starts-with-0 branch, or every zero-leading کد ملی
  // would be normalized to "+980…" and mis-routed to the phone lookup.
  if (/^\d{10}$/.test(trimmed) && !trimmed.includes("+")) {
    return normalizeNationalId(trimmed) ?? { kind: "nationalId", value: "", error: "کد ملی واردشده نامعتبر است." };
  }
  if (trimmed.includes("+") || trimmed.startsWith("0")) {
    return normalizePhone(trimmed) ?? { kind: "phone", value: "", error: "شماره موبایل معتبر نیست." };
  }
  return {
    kind: "phone",
    value: "",
    error: "نام کاربری باید کد ملی، شماره موبایل یا ایمیل باشد.",
  };
}

/** Synthetic-email domain for admin-created students without a real email. */
export const NO_EMAIL_DOMAIN = "no-email.invalid";

/**
 * Deterministic synthetic email derived from the (unique) national ID —
 * admin-created students may arrive without an email, but Prisma's
 * non-null unique column needs *something* that never collides and is
 * never deliverable. nationalId is @unique, so `${nationalId}@…invalid`
 * inherits that guarantee without a create→update dance.
 */
export function syntheticEmail(nationalId: string): string {
  return `${nationalId}@${NO_EMAIL_DOMAIN}`;
}
