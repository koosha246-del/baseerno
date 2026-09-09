import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { AUTH_COOKIE } from "@/lib/auth/constants";
import { publicPageCacheControl } from "@/lib/cache-control";
import { phaseDisabledApi, phaseDisabledResponse } from "@/lib/api-phases";
import { verifyTokenEdge } from "@/lib/auth/jwt-edge";

/**
 * Edge middleware — two responsibilities:
 *
 * 1. Authentication + basic role gate for /dashboard/*.
 *
 * 2. Cache-Control for public marketing pages (see src/lib/cache-control.ts).
 *
 * Content-Security-Policy is NOT set here anymore — it is applied as a
 * static header in next.config.mjs. The previous per-request nonce CSP
 * (`script-src 'nonce-<n>' 'strict-dynamic'`) was incompatible with ISR:
 * cached HTML keeps the nonce baked in at render time while every request
 * got a fresh nonce on the CSP header, so cache hits silently blocked ALL
 * scripts. Per-request nonces require dynamic rendering, which would
 * defeat ISR. See the comment in next.config.mjs for the trade-off.
 */

/** Routes that only ADMIN users can access. */
const ADMIN_ROUTES = ["/dashboard/users", "/dashboard/reports"];

/** Routes that only TEACHER users can access. */
const TEACHER_ROUTES = ["/dashboard/content"];

/**
 * Feature-phase gating — dashboard paths disabled in the current phase.
 * Phase 1: only courses/grades/settings (+ the dashboard home) are open;
 * every tier-2 path below — including /dashboard/notifications — redirects
 * out. (The previous comment claimed notifications was a phase-1 page;
 * that contradicted both this list and sidebar.ts's phase filter.)
 * Phase 3: ops unlocks; nothing else changes.
 * (FEATURE_PHASE is read from process.env — available in middleware at build
 * time for the standalone output and at runtime in dev.)
 */
const PHASE_GATE: Array<{ minPhase: number; paths: string[] }> = [
  {
    minPhase: 2,
    paths: [
      "/dashboard/certificates",
      "/dashboard/content",
      "/dashboard/finance",
      "/dashboard/messages",
      "/dashboard/notifications",
      "/dashboard/users",
      "/dashboard/reports",
    ],
  },
  {
    minPhase: 3,
    paths: ["/dashboard/ops"],
  },
];

function phaseDisabledPath(pathname: string): boolean {
  const phase = Number(process.env.NEXT_PUBLIC_FEATURE_PHASE ?? process.env.FEATURE_PHASE) || 3;
  for (const gate of PHASE_GATE) {
    if (phase >= gate.minPhase) continue;
    for (const p of gate.paths) {
      if (pathname === p || pathname.startsWith(p + "/")) return true;
    }
  }
  return false;
}

/**
 * Build the response with the cache-control policy for the path.
 * Auth-gated and API paths are left untouched by the policy helper.
 */
function securityResponse(req: NextRequest): NextResponse {
  const response = NextResponse.next();

  // Edge caching: public marketing pages get a CDN-friendly Cache-Control;
  // dashboard/auth/API/lesson-player paths are left untouched (or private
  // for logged-in users). See src/lib/cache-control.ts for the policy.
  const cacheControl = publicPageCacheControl(
    req.nextUrl.pathname,
    req.method,
    Boolean(req.cookies.get(AUTH_COOKIE)?.value),
  );
  if (cacheControl) {
    response.headers.set("Cache-Control", cacheControl);
  }

  return response;
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // ── فازها: API های قابلیتِ خاموش → 403 ──
  if (pathname.startsWith("/api/") && phaseDisabledApi(pathname)) {
    return phaseDisabledResponse(req);
  }

  if (!pathname.startsWith("/dashboard")) {
    return securityResponse(req);
  }

  const token = req.cookies.get(AUTH_COOKIE)?.value;
  if (!token) {
    const loginUrl = new URL("/login", req.url);
    loginUrl.searchParams.set("callbackUrl", pathname);
    return NextResponse.redirect(loginUrl);
  }

  // Role-based route guarding — the token's HMAC signature and expiry are
  // verified at the edge (Web Crypto), so a forged `{"role":"ADMIN"}`
  // payload can no longer pass the gate. Pages re-check roles server-side
  // as defense in depth.
  const payload = await verifyTokenEdge(token);
  if (!payload) {
    // Invalid/expired/forged token — bounce to login.
    const loginUrl = new URL("/login", req.url);
    loginUrl.searchParams.set("callbackUrl", pathname);
    return NextResponse.redirect(loginUrl);
  }

  const role = payload.role;

  for (const route of ADMIN_ROUTES) {
    if (pathname.startsWith(route) && role !== "ADMIN") {
      return NextResponse.redirect(new URL("/dashboard", req.url));
    }
  }
  for (const route of TEACHER_ROUTES) {
    if (pathname.startsWith(route) && role !== "TEACHER" && role !== "ADMIN") {
      return NextResponse.redirect(new URL("/dashboard", req.url));
    }
  }

  // فازها — صفحه‌ی قابلیتِ خاموش → داشبورد با پارامتر اطلاع‌رسانی
  if (phaseDisabledPath(pathname)) {
    return NextResponse.redirect(new URL("/dashboard?phase=off", req.url));
  }

  return securityResponse(req);
}

export const config = {
  // Run on everything except static assets — including API routes so
  // API responses also carry the security headers.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg|sw.js).*)"],
};
