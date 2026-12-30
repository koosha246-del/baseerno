/**
 * Shared Prisma client singleton + helpers.
 *
 * Two clients are exported:
 *   - `prisma`     — soft-delete aware. Every `find*` query transparently
 *                    filters `deletedAt: null` (via `$extends`), so the
 *                    application code can keep using `findMany`, `findFirst`,
 *                    `count` etc. without thinking about soft delete.
 *   - `prismaRaw`  — the unmodified client. Use it only for admin / data
 *                    repair / migrations / reports that need to see
 *                    soft-deleted rows. Never expose its results to
 *                    end users without an explicit re-filter.
 *
 * The soft-delete extension is exported as `extendWithSoftDelete` so the
 * read-replica client (see ./replica.ts) applies the exact same filtering.
 */
import { PrismaClient as NodePrismaClient } from "@/generated/prisma/client";
import { PrismaClient as WorkerdPrismaClient } from "@/generated/prisma-workerd/client";
import { type Role } from "@/generated/prisma/enums";

/**
 * Cloudflare Workers cannot compile WebAssembly at runtime, so Prisma's
 * default (Node) client fails there with "Wasm code generation disallowed by
 * embedder". The workerd variant imports the query-compiler `.wasm` module
 * statically (`?module`) and is generated from the `clientWorkerd` generator
 * in prisma/schema.prisma. Everywhere else (Node dev/build/Railway) keeps the
 * default client. Both variants share the same schema and types.
 */
const isCloudflareWorkers =
  typeof (globalThis as { WebSocketPair?: unknown }).WebSocketPair !== "undefined";

/** PrismaClient constructor for the current runtime. */
export const PrismaClientCtor = (
  isCloudflareWorkers ? WorkerdPrismaClient : NodePrismaClient
) as typeof NodePrismaClient;

type PrismaClient = NodePrismaClient;
import { PrismaPg } from "@prisma/adapter-pg";
import type { SafeUser } from "./types";
import { env } from "@/lib/env";
import { observe } from "@/lib/metrics";
import { withUtcSession } from "./conn";
import { SOFT_DELETE_MODELS, withSoftDeleteFilter } from "./soft-delete";

const databaseUrl = env.DATABASE_URL;

// During `next build` (e.g. Docker build on Railway), runtime env vars may not
// be available yet. Skip the hard throw so the build can complete — the real
// values are injected when the runner starts.
const argv: string[] = Array.isArray(process.argv) ? process.argv : [];
const isBuildTime =
  argv[1]?.includes("next") ||
  argv.some((a) => a.includes("next/dist/bin/next")) ||
  process.env.NEXT_PHASE === "phase-production-build";

if (!databaseUrl && !isBuildTime) {
  throw new Error(
    "DATABASE_URL environment variable is not set. Add it to .env or your deployment environment.",
  );
}

// Pin the session to UTC (see ./conn.ts): Prisma serializes DateTime params
// as naive UTC wall-clock strings, so a non-UTC session (e.g. Asia/Tehran)
// silently shifts every instant and breaks backoff + stuck-row recovery.
// Fail fast when Postgres is unreachable (e.g. local dev without a DB):
// without `connectionTimeoutMillis` the pg pool retries connections
// indefinitely and every awaited query hangs ~90s, leaving route-level
// `loading.tsx` skeletons stuck on screen forever.
const adapter = databaseUrl
  ? new PrismaPg({
      connectionString: withUtcSession(databaseUrl),
      connectionTimeoutMillis: 5_000,
      idleTimeoutMillis: 30_000,
    })
  : null;

/** The raw (un-extended) client. Reserved for admin / repair / migration work. */
const baseClient =
  globalThis as unknown as { __prismaBase: PrismaClient | undefined };

export const prismaRaw: PrismaClient =
  baseClient.__prismaBase ??
  (adapter
    ? new PrismaClientCtor({
        adapter,
        log:
          env.isDevelopment
            ? [
                { level: "warn", emit: "stdout" },
                { level: "error", emit: "stdout" },
              ]
            : ["error"],
      })
    : (null as unknown as PrismaClient));

if (!env.isProduction) {
  baseClient.__prismaBase = prismaRaw;
}

/**
 * Prisma `$extends` plugin that injects `deletedAt: null` into every
 * `find*` and `count` read on models that have a `deletedAt` column.
 *
 * Coverage:
 *   - findFirst / findFirstOrThrow / findUnique / findUniqueOrThrow
 *   - findMany
 *   - count
 *
 * NOT covered (do not rely on this plugin for them):
 *   - aggregate / groupBy — their `where` is passed through untouched, so
 *     soft-deleted rows ARE counted. Repos that aggregate must filter
 *     `deletedAt` explicitly.
 *   - nested relation counts (`_count`) and `include`d relations — the
 *     filter applies to the top-level model only.
 *   - findUnique with a `select` that omits `deletedAt` — the post-query
 *     check can't see the column; avoid `select` on findUnique for
 *     soft-delete models.
 *
 * Models without a `deletedAt` column (EmailOutbox, CourseSearch) are
 * passed through untouched.
 */
/**
 * Wrap a raw Prisma client with the soft-delete extension. Used for both
 * the primary client (`prisma`) and the optional read-replica client so
 * every read path behaves identically.
 */
export function extendWithSoftDelete(base: PrismaClient): PrismaClient {
  return base.$extends({
    name: "soft-delete",
    query: {
      $allModels: {
        async findFirst({ model, args, query }) {
          const start = performance.now();
          if (SOFT_DELETE_MODELS.has(model)) {
            args = { ...args, where: withSoftDeleteFilter(args.where as Record<string, unknown>) };
          }
          const result = await query(args);
          observe(`prisma:${model}.findFirst`, performance.now() - start);
          return result;
        },
        async findFirstOrThrow({ model, args, query }) {
          const start = performance.now();
          if (SOFT_DELETE_MODELS.has(model)) {
            args = { ...args, where: withSoftDeleteFilter(args.where as Record<string, unknown>) };
          }
          const result = await query(args);
          observe(`prisma:${model}.findFirstOrThrow`, performance.now() - start);
          return result;
        },
        async findUnique({ model, args, query }) {
          const start = performance.now();
          if (SOFT_DELETE_MODELS.has(model)) {
            // `findUnique` requires a unique selector (id/email/etc), not a
            // generic `where`; we can't auto-merge `deletedAt: null` here.
            // Callers that need soft-delete-aware unique lookups should use
            // `findFirst` with a unique key instead. The result is filtered
            // client-side below.
            const result = await query(args);
            if (result && (result as { deletedAt?: Date | null }).deletedAt != null) {
              return null;
            }
            observe(`prisma:${model}.findUnique`, performance.now() - start);
            return result;
          }
          const result = await query(args);
          observe(`prisma:${model}.findUnique`, performance.now() - start);
          return result;
        },
        async findUniqueOrThrow({ model, args, query }) {
          const start = performance.now();
          if (SOFT_DELETE_MODELS.has(model)) {
            const result = await query(args);
            if (result && (result as { deletedAt?: Date | null }).deletedAt != null) {
              throw new Error(`No ${model} found`);
            }
            observe(`prisma:${model}.findUniqueOrThrow`, performance.now() - start);
            return result;
          }
          const result = await query(args);
          observe(`prisma:${model}.findUniqueOrThrow`, performance.now() - start);
          return result;
        },
        async findMany({ model, args, query }) {
          const start = performance.now();
          if (SOFT_DELETE_MODELS.has(model)) {
            args = { ...args, where: withSoftDeleteFilter(args.where as Record<string, unknown>) };
          }
          const result = await query(args);
          observe(`prisma:${model}.findMany`, performance.now() - start);
          return result;
        },
        async count({ model, args, query }) {
          const start = performance.now();
          if (SOFT_DELETE_MODELS.has(model)) {
            args = { ...args, where: withSoftDeleteFilter(args.where as Record<string, unknown>) };
          }
          const result = await query(args);
          observe(`prisma:${model}.count`, performance.now() - start);
          return result;
        },
      },
    },
  }) as unknown as PrismaClient;
}

export const prisma: PrismaClient =
  prismaRaw ? extendWithSoftDelete(prismaRaw) : (null as unknown as PrismaClient);

/** Strip password hash for client-safe user shape. */
export function toSafe(user: {
  id: string;
  name: string;
  email: string;
  role: Role;
  avatar: string | null;
  phone: string | null;
  nationalId: string | null;
  className: string | null;
  teacherId: string | null;
  bio: string | null;
  tokenVersion: number;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}): SafeUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role as SafeUser["role"],
    avatar: user.avatar,
    phone: user.phone,
    nationalId: user.nationalId,
    className: user.className,
    teacherId: user.teacherId,
    bio: user.bio,
    tokenVersion: user.tokenVersion,
    createdAt: user.createdAt.toISOString(),
    updatedAt: user.updatedAt.toISOString(),
  };
}
