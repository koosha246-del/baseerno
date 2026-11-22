import "dotenv/config";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { Client } from "pg";
import { withUtcSession } from "../src/lib/db/conn";

/**
 * Remove the demo dataset before launch. DESTRUCTIVE by design.
 *
 *   npm run db:reset-demo -- --dry-run   backup + report only
 *   npm run db:reset-demo -- --tx-test   truncate inside a transaction, then ROLLBACK
 *   DB_RESET_CONFIRM=ERASE_ALL_DATA npm run db:reset-demo
 *
 * Safety properties:
 *   - writes a full JSON backup (all public tables) before anything else
 *   - preserves _prisma_migrations
 *   - refuses to erase users/courses outside the known demo allowlist unless
 *     DB_RESET_ALLOW_REAL_USERS=yes is set
 *   - actual deletion requires DB_RESET_CONFIRM=ERASE_ALL_DATA
 *
 * The backup contains password hashes and personal data. It is written under
 * backups/ (gitignored) and must never be committed.
 */

const CONFIRM_TOKEN = "ERASE_ALL_DATA";

const DEMO_USER_EMAILS = new Set([
  "admin@baseerno.ir",
  "teacher@baseerno.ir",
  "student@baseerno.ir",
  "maryam@example.com",
  "reza@example.com",
  "ali@example.com",
]);

const DEMO_COURSE_IDS = new Set([
  "c_fundamentals",
  "c_presentation",
  "c_voice",
  "c_leadership",
]);

function fail(message: string): never {
  console.error(`\nخطا: ${message}\n`);
  process.exit(1);
}

function quoteIdent(name: string): string {
  return `"${name.replace(/"/g, '""')}"`;
}

function targetLabel(databaseUrl: string): string {
  try {
    const url = new URL(databaseUrl);
    return `${url.hostname}${url.pathname}`;
  } catch {
    return "database";
  }
}

async function listDataTables(client: Client): Promise<string[]> {
  const result = await client.query<{ table_name: string }>(
    `SELECT table_name
       FROM information_schema.tables
      WHERE table_schema = 'public'
        AND table_type = 'BASE TABLE'
        AND table_name <> '_prisma_migrations'
        AND table_name <> 'spatial_ref_sys'
      ORDER BY table_name`,
  );
  return result.rows.map((row) => row.table_name);
}

async function countRows(
  client: Client,
  tables: string[],
): Promise<Record<string, number>> {
  const counts: Record<string, number> = {};
  for (const table of tables) {
    const result = await client.query<{ n: number }>(
      `SELECT count(*)::int AS n FROM ${quoteIdent(table)}`,
    );
    counts[table] = result.rows[0]?.n ?? 0;
  }
  return counts;
}

function printNonEmpty(counts: Record<string, number>): void {
  const nonEmpty = Object.entries(counts).filter(([, count]) => count > 0);
  if (nonEmpty.length === 0) {
    console.log("  (همهٔ جدول‌ها خالی هستند)");
    return;
  }
  for (const [table, count] of nonEmpty) {
    console.log(`  ${table}: ${count}`);
  }
}

async function findUnexpectedData(
  client: Client,
): Promise<{ users: number; courses: number }> {
  const users = await client.query<{ email: string }>(`SELECT email FROM "User"`);
  const courses = await client.query<{ id: string }>(`SELECT id FROM "Course"`);
  return {
    users: users.rows.filter((row) => !DEMO_USER_EMAILS.has(row.email)).length,
    courses: courses.rows.filter((row) => !DEMO_COURSE_IDS.has(row.id)).length,
  };
}

function writeBackup(
  counts: Record<string, number>,
  rowsByTable: Map<string, unknown[]>,
  databaseUrl: string,
): string {
  const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
  const directory = join("backups", `pre-reset-${timestamp}`);
  mkdirSync(directory, { recursive: true, mode: 0o700 });

  for (const [table, rows] of rowsByTable) {
    const safeName = table.replace(/[^a-zA-Z0-9._-]/g, "_");
    writeFileSync(
      join(directory, `${safeName}.json`),
      JSON.stringify(
        rows,
        (_key, value: unknown) =>
          typeof value === "bigint" ? value.toString() : value,
        2,
      ),
      "utf8",
    );
  }

  writeFileSync(
    join(directory, "manifest.json"),
    JSON.stringify(
      {
        createdAt: new Date().toISOString(),
        target: targetLabel(databaseUrl),
        rowCounts: counts,
        note: "Pre-reset backup. Contains password hashes and personal data. Do not commit.",
      },
      null,
      2,
    ),
    "utf8",
  );

  return directory;
}

async function main(): Promise<void> {
  const args = new Set(process.argv.slice(2));
  const dryRun = args.has("--dry-run");
  const txTest = args.has("--tx-test");

  for (const arg of args) {
    if (arg !== "--dry-run" && arg !== "--tx-test") {
      fail(`آرگومان ناشناخته: ${arg}`);
    }
  }
  if (dryRun && txTest) {
    fail("--dry-run و --tx-test را هم‌زمان استفاده نکنید.");
  }

  if (
    !dryRun &&
    !txTest &&
    process.env.DB_RESET_CONFIRM !== CONFIRM_TOKEN
  ) {
    fail(
      "این عملیات همهٔ داده‌ها را پاک می‌کند.\n" +
        "برای اجرا: DB_RESET_CONFIRM=ERASE_ALL_DATA npm run db:reset-demo\n" +
        "برای دیدن گزارش بدون حذف: npm run db:reset-demo -- --dry-run",
    );
  }

  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    fail("DATABASE_URL تنظیم نشده است.");
  }

  const client = new Client({ connectionString: withUtcSession(databaseUrl) });
  await client.connect();

  try {
    const tables = await listDataTables(client);
    if (tables.length === 0) {
      fail("هیچ جدول کاربردی در schema عمومی پیدا نشد.");
    }

    console.log(`هدف: ${targetLabel(databaseUrl)}`);
    console.log(`حالت: ${dryRun ? "dry-run (بدون حذف)" : txTest ? "tx-test (با rollback)" : "اجرای واقعی"}`);
    console.log(`تعداد جدول‌های کاربردی: ${tables.length}\n`);

    const before = await countRows(client, tables);
    console.log("داده‌های فعلی:");
    printNonEmpty(before);

    const rowsByTable = new Map<string, unknown[]>();
    for (const table of tables) {
      const result = await client.query(`SELECT * FROM ${quoteIdent(table)}`);
      rowsByTable.set(table, result.rows);
    }
    const backupDirectory = writeBackup(before, rowsByTable, databaseUrl);
    console.log(`\nبکاپ کامل نوشته شد: ${backupDirectory}`);
    console.log("این پوشه شامل دادهٔ حساس است و در gitignore قرار دارد.\n");

    if (dryRun) {
      console.log("dry-run تمام شد؛ هیچ ردیفی حذف نشد.");
      return;
    }

    const migrationCountBefore = await client.query<{ n: number }>(
      `SELECT count(*)::int AS n FROM "_prisma_migrations"`,
    );

    if (!txTest) {
      const unexpected = await findUnexpectedData(client);
      if (
        (unexpected.users > 0 || unexpected.courses > 0) &&
        process.env.DB_RESET_ALLOW_REAL_USERS !== "yes"
      ) {
        fail(
          `دادهٔ خارج از لیست دمو پیدا شد (کاربر: ${unexpected.users}، دوره: ${unexpected.courses}).\n` +
            "اگر مطمئن هستید این دیتابیس باید کامل پاک شود، " +
            "DB_RESET_ALLOW_REAL_USERS=yes را تنظیم کنید.",
        );
      }
    }

    const truncateSql = `TRUNCATE TABLE ${tables
      .map(quoteIdent)
      .join(", ")} RESTART IDENTITY CASCADE`;

    await client.query("BEGIN");
    try {
      await client.query(truncateSql);
      const inside = await countRows(client, tables);

      if (txTest) {
        await client.query("ROLLBACK");
        const restored = await countRows(client, tables);
        const restoredOk =
          JSON.stringify(restored) === JSON.stringify(before);
        console.log("tx-test: TRUNCATE داخل تراکنش اجرا و rollback شد.");
        console.log(
          restoredOk
            ? "بازیابی ردیف‌ها تأیید شد؛ هیچ داده‌ای حذف نشده است."
            : "هشدار: شمارش پس از rollback با قبل یکسان نیست (نوشتن هم‌زمان؟).",
        );
        return;
      }

      await client.query("COMMIT");
      console.log("همهٔ جدول‌های کاربردی خالی شدند.");
      console.log("شمارش پس از پاک‌سازی:");
      printNonEmpty(inside);
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    }

    const migrationCountAfter = await client.query<{ n: number }>(
      `SELECT count(*)::int AS n FROM "_prisma_migrations"`,
    );
    const migrationsBefore = migrationCountBefore.rows[0]?.n ?? 0;
    const migrationsAfter = migrationCountAfter.rows[0]?.n ?? 0;
    console.log(
      `\nجدول migrations دست‌نخورده ماند: ${migrationsBefore} → ${migrationsAfter}`,
    );
    if (migrationsBefore !== migrationsAfter) {
      fail("تعداد migrations پس از ریست تغییر کرده است؛ وضعیت را بررسی کنید.");
    }

    console.log("\nمرحله بعد: npm run db:bootstrap-admin");
  } finally {
    await client.end();
  }
}

main().catch((error: unknown) => {
  console.error(
    "ریست دیتابیس ناموفق بود:",
    error instanceof Error ? error.message : error,
  );
  process.exitCode = 1;
});
