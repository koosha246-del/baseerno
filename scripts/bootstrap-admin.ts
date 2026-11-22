import "dotenv/config";
import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { withUtcSession } from "../src/lib/db/conn";
import { generateFixedPassword, hashPassword } from "../src/lib/auth/password";

/**
 * Create the first production ADMIN without touching any other table.
 *
 *   BOOTSTRAP_ADMIN_EMAIL=info@example.com npm run db:bootstrap-admin
 *
 * Optional:
 *   BOOTSTRAP_ADMIN_NAME           default: "مدیر آموزشگاه"
 *   BOOTSTRAP_ADMIN_PASSWORD       if omitted, a 20-char password is generated
 *                                  and printed exactly once
 *   BOOTSTRAP_ALLOW_MULTIPLE_ADMINS=yes  allow adding a second admin
 *
 * The script is idempotent for the same email and never elevates an existing
 * non-admin account.
 */

function fail(message: string): never {
  console.error(`\nخطا: ${message}\n`);
  process.exit(1);
}

function targetLabel(databaseUrl: string): string {
  try {
    const url = new URL(databaseUrl);
    return `${url.hostname}${url.pathname}`;
  } catch {
    return "database";
  }
}

async function main(): Promise<void> {
  const email = process.env.BOOTSTRAP_ADMIN_EMAIL?.trim().toLowerCase();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    fail("BOOTSTRAP_ADMIN_EMAIL را با یک ایمیل معتبر تنظیم کنید.");
  }

  const name = process.env.BOOTSTRAP_ADMIN_NAME?.trim() || "مدیر آموزشگاه";
  if (name.length < 2) {
    fail("BOOTSTRAP_ADMIN_NAME باید حداقل ۲ کاراکتر باشد.");
  }

  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    fail("DATABASE_URL تنظیم نشده است.");
  }

  let password = process.env.BOOTSTRAP_ADMIN_PASSWORD ?? "";
  let generated = false;
  if (!password) {
    password = generateFixedPassword(20);
    generated = true;
  }
  if (password.length < 12) {
    fail("رمز ادمین باید حداقل ۱۲ کاراکتر باشد.");
  }

  console.log(`هدف: ${targetLabel(databaseUrl)}`);
  console.log(`ایمیل ادمین: ${email}`);

  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: withUtcSession(databaseUrl) }),
  });

  try {
    const existing = await prisma.user.findUnique({ where: { email } });

    if (existing) {
      if (existing.deletedAt) {
        fail("این ایمیل متعلق به یک حساب حذف‌شده است؛ ایمیل دیگری انتخاب کنید.");
      }
      if (existing.role !== "ADMIN") {
        fail(`این ایمیل قبلاً با نقش ${existing.role} ثبت شده و ارتقا داده نمی‌شود.`);
      }
      console.log("این ادمین از قبل وجود دارد؛ هیچ تغییری انجام نشد.");
      return;
    }

    const activeAdmins = await prisma.user.count({
      where: { role: "ADMIN", deletedAt: null },
    });
    if (activeAdmins > 0 && process.env.BOOTSTRAP_ALLOW_MULTIPLE_ADMINS !== "yes") {
      fail(
        `${activeAdmins} ادمین فعال از قبل وجود دارد. برای ساخت ادمین دیگر ` +
          "BOOTSTRAP_ALLOW_MULTIPLE_ADMINS=yes را تنظیم کنید.",
      );
    }

    const passwordHash = await hashPassword(password);
    const admin = await prisma.user.create({
      data: { name, email, passwordHash, role: "ADMIN" },
      select: { id: true, email: true, name: true },
    });

    console.log(`ادمین ساخته شد: ${admin.name} <${admin.email}>`);
    if (generated) {
      console.log("\n──────────────────────────────────────────────");
      console.log("رمز یک‌بارمصرف (فقط همین یک بار نمایش داده می‌شود):");
      console.log(`  ${password}`);
      console.log("──────────────────────────────────────────────");
      console.log("همین حالا آن را ذخیره کنید و پس از اولین ورود تغییر دهید.");
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error("ساخت ادمین ناموفق بود:", error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
