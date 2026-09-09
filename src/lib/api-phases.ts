import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { AUTH_COOKIE } from "@/lib/auth/constants";

/**
 * API phase gating (edge-safe, no imports from node-only modules).
 *
 * Maps API path prefixes to the minimum FEATURE_PHASE that enables them.
 * When disabled, mutating/reading those APIs returns 403 with a Persian
 * message so phase-1 builds never leak the existence of higher-tier data.
 *
 * Keep in sync with src/lib/phases.ts (server-side helper used by pages).
 */

const API_PHASE_GATE: Array<{ minPhase: number; prefixes: string[] }> = [
  {
    minPhase: 2,
    prefixes: [
      "/api/certificates",
      "/api/messages",
      "/api/notifications",
      "/api/checkout",
      "/api/admin",
      "/api/search",
    ],
  },
  {
    minPhase: 3,
    prefixes: [
      "/api/ai",
      "/api/ops",
      // phases.ts declares twoFactor:3 and liveNotifications:3 — the SSE
      // stream and the 2FA setup API belong to tier 3, not with the
      // non-live notifications list above.
      "/api/notifications/stream",
      "/api/user/2fa",
    ],
  },
];

/**
 * Endpoints that live under a gated prefix but are intentionally PUBLIC
 * (no auth, public data). They must be exempted so the `/api/search`
 * prefix gate doesn't kill the anonymous header autocomplete
 * (`/api/search/courses`). Without this, phase-1 builds 403 the public
 * search — a regression, not the intended tiering.
 */
const PUBLIC_EXEMPT: string[] = ["/api/search/courses"];

export function phaseDisabledApi(pathname: string): boolean {
  // Public endpoints are never phase-gated, even under a gated prefix.
  if (PUBLIC_EXEMPT.some((p) => pathname === p || pathname.startsWith(p + "/"))) {
    return false;
  }
  const phase = Number(process.env.NEXT_PUBLIC_FEATURE_PHASE ?? process.env.FEATURE_PHASE) || 3;
  for (const gate of API_PHASE_GATE) {
    if (phase >= gate.minPhase) continue;
    for (const p of gate.prefixes) {
      if (pathname === p || pathname.startsWith(p + "/")) return true;
    }
  }
  return false;
}

export function phaseDisabledResponse(req: NextRequest): NextResponse {
  return NextResponse.json(
    { error: "این قابلیت در پلن فعلی فعال نیست." },
    { status: 403 },
  );
}

