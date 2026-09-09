import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/session";
import { repository } from "@/lib/db/repository";
import { hashPassword, generateFixedPassword } from "@/lib/auth/password";
import {
  normalizeNationalId,
  normalizePhone,
  syntheticEmail,
} from "@/lib/auth/identifiers";
import { isSameOriginRequest, csrfRejectedResponse } from "@/lib/csrf";
import { withRateLimit } from "@/lib/api-middleware";
import { RATE_LIMIT_PRESETS } from "@/lib/rate-limit";

/**
 * Admin student provisioning (spec §1 + §6).
 *
 * The admin does NOT choose a username or password:
 *   - username  = the student's National ID (normalized server-side),
 *   - password  = a system-generated fixed secret (generateFixedPassword),
 *                 bcrypt-hashed at rest, returned to the admin exactly once.
 *
 * The plaintext password is never stored and never re-served: after this
 * response it can only be replaced via an admin reset (spec §7).
 *
 * Auth is double-layered (defense in depth): the edge middleware already
 * redirects non-ADMINs off /dashboard/users; this route re-checks the role
 * server-side because the API is directly reachable.
 */
const createStudentSchema = z.object({
  firstName: z.string().min(2, "نام را کامل وارد کنید.").max(50),
  lastName: z.string().min(2, "نام خانوادگی را کامل وارد کنید.").max(50),
  nationalId: z.string().min(10, "کد ملی باید ۱۰ رقم باشد."),
  phone: z.string().min(10, "شماره موبایل را وارد کنید."),
  email: z.string().email("ایمیل معتبر نیست.").optional().or(z.literal("")),
  className: z.string().max(50).optional(),
  teacherId: z.string().optional(),
});

async function createStudentHandler(req: Request) {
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

  const parsed = createStudentSchema.safeParse(body);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return NextResponse.json({ error: first?.message ?? "ورودی نامعتبر." }, { status: 422 });
  }
  const input = parsed.data;

  // Normalize the two identifiers the same way login will, so a student
  // created with Persian digits can log in typing Latin ones (and vice
  // versa) — the storage value is always the canonical form (spec §5).
  const nat = normalizeNationalId(input.nationalId);
  if (!nat || nat.error || !nat.value) {
    return NextResponse.json({ error: nat?.error ?? "کد ملی نامعتبر است." }, { status: 422 });
  }
  const phone = normalizePhone(input.phone);
  if (!phone || phone.error || !phone.value) {
    return NextResponse.json({ error: "شماره موبایل معتبر نیست." }, { status: 422 });
  }

  // Uniqueness pre-checks for friendly errors (the DB unique constraints are
  // the race-proof backstop below).
  if (await repository.findUserByNationalId(nat.value)) {
    return NextResponse.json({ error: "این کد ملی قبلاً ثبت شده است." }, { status: 409 });
  }
  if (await repository.findUserByPhone(phone.value)) {
    return NextResponse.json({ error: "این شماره موبایل قبلاً ثبت شده است." }, { status: 409 });
  }
  const emailTrimmed = input.email?.trim().toLowerCase();
  if (emailTrimmed && (await repository.findUserByEmail(emailTrimmed))) {
    return NextResponse.json({ error: "این ایمیل قبلاً ثبت شده است." }, { status: 409 });
  }

  // Optional assigned-teacher must exist and be a TEACHER — otherwise a
  // bad id becomes an FK violation (500) or a silent orphan link.
  let teacherId: string | null = null;
  if (input.teacherId) {
    const teacher = await repository.findUserById(input.teacherId);
    if (!teacher || teacher.role !== "TEACHER") {
      return NextResponse.json({ error: "معلم انتخابی نامعتبر است." }, { status: 422 });
    }
    teacherId = teacher.id;
  }

  const password = generateFixedPassword();
  const passwordHash = await hashPassword(password);
  // Email column is NOT NULL unique; a student with no email gets a
  // deterministic synthetic address derived from their unique nationalId.
  const email = emailTrimmed || syntheticEmail(nat.value);

  let student;
  try {
    student = await repository.createUser({
      name: `${input.firstName.trim()} ${input.lastName.trim()}`,
      email,
      passwordHash,
      role: "STUDENT",
      phone: phone.value,
      nationalId: nat.value,
      className: input.className?.trim() || null,
      teacherId,
    });
  } catch (err: unknown) {
    if (err && typeof err === "object" && "code" in err && err.code === "P2002") {
      return NextResponse.json(
        { error: "کد ملی، موبایل یا ایمیل تکراری است." },
        { status: 409 },
      );
    }
    throw err;
  }

  return NextResponse.json(
    {
      student: {
        id: student.id,
        name: student.name,
        nationalId: student.nationalId,
        phone: student.phone,
        className: student.className,
      },
      // Returned EXACTLY ONCE — this is the only time the plaintext ever
      // leaves the server (spec §6). The UI shows a non-copyable-once view.
      credentials: { username: nat.value, password },
    },
    { status: 201 },
  );
}

/** API preset: admin bulk action, not a hot path. */
export const POST = withRateLimit(createStudentHandler, RATE_LIMIT_PRESETS.API, {
  keyPrefix: "admin:create-student",
});
