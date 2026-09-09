/**
 * Next.js instrumentation — runs once per server (nodejs runtime) before
 * any request is served. Used here to install the global Persian Zod error
 * map (src/lib/i18n/zod-fa-error-map.ts) so route handlers that echo
 * `issues[0].message` never leak English built-ins to Persian UIs.
 *
 * Only the nodejs runtime is targeted: edge middleware never parses
 * request bodies with Zod.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    await import("@/lib/i18n/zod-fa-error-map");
  }
}
