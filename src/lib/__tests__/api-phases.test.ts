import { describe, it, expect, afterEach } from "vitest";
import { phaseDisabledApi } from "../api-phases";

/**
 * phaseDisabledApi is the edge gate that 403s higher-tier APIs on lower
 * phases. These tests lock the tiering matrix AND two regressions that were
 * shipping in production:
 *   - `/api/search/courses` (public header autocomplete) must NEVER be gated,
 *     even on phase 1 — it lives under the gated `/api/search` prefix but is
 *     public data. Gating it 403'd anonymous visitors' search.
 *   - the plain `/api/search` dashboard search stays gated on phase 1.
 */

describe("phaseDisabledApi", () => {
  const ORIGINAL = process.env.FEATURE_PHASE;
  const ORIGINAL_PUBLIC = process.env.NEXT_PUBLIC_FEATURE_PHASE;

  afterEach(() => {
    // Restore the real env so we don't leak phase state into other files.
    if (ORIGINAL === undefined) delete process.env.FEATURE_PHASE;
    else process.env.FEATURE_PHASE = ORIGINAL;
    if (ORIGINAL_PUBLIC === undefined) delete process.env.NEXT_PUBLIC_FEATURE_PHASE;
    else process.env.NEXT_PUBLIC_FEATURE_PHASE = ORIGINAL_PUBLIC;
  });

  function setPhase(p: string) {
    // NEXT_PUBLIC_ wins in readPhase(); clear it so FEATURE_PHASE is honored.
    delete process.env.NEXT_PUBLIC_FEATURE_PHASE;
    process.env.FEATURE_PHASE = p;
  }

  it("phase 1: gates tier-2 and tier-3 APIs", () => {
    setPhase("1");
    for (const p of [
      "/api/search",
      "/api/messages",
      "/api/notifications",
      "/api/notifications/stream",
      "/api/checkout",
      "/api/admin/courses",
      "/api/certificates",
      "/api/ai/conversations",
      "/api/ops/load-runs",
    ]) {
      expect(phaseDisabledApi(p), `${p} should be disabled on phase 1`).toBe(true);
    }
  });

  it("phase 1: public course autocomplete is EXEMPT (regression)", () => {
    setPhase("1");
    // Under the gated /api/search prefix, but public — must stay reachable.
    expect(phaseDisabledApi("/api/search/courses")).toBe(false);
    // A hypothetical subpath of the public endpoint is also exempt.
    expect(phaseDisabledApi("/api/search/courses/anything")).toBe(false);
  });

  it("phase 2: opens notifications/search/checkout but keeps SSE, 2FA, ai+ops gated", () => {
    setPhase("2");
    expect(phaseDisabledApi("/api/search")).toBe(false);
    expect(phaseDisabledApi("/api/notifications")).toBe(false);
    // SSE stream and the 2FA setup API are tier-3 (phases.ts matrix), even
    // though the non-live notifications list opens at tier 2.
    expect(phaseDisabledApi("/api/notifications/stream")).toBe(true);
    expect(phaseDisabledApi("/api/user/2fa")).toBe(true);
    expect(phaseDisabledApi("/api/checkout")).toBe(false);
    expect(phaseDisabledApi("/api/ai/conversations")).toBe(true);
    expect(phaseDisabledApi("/api/ops/load-runs")).toBe(true);
  });

  it("phase 3: nothing is phase-disabled", () => {
    setPhase("3");
    expect(phaseDisabledApi("/api/search")).toBe(false);
    expect(phaseDisabledApi("/api/search/courses")).toBe(false);
    expect(phaseDisabledApi("/api/ai/conversations")).toBe(false);
    expect(phaseDisabledApi("/api/ops/load-runs")).toBe(false);
  });

  it("defaults to 3 when FEATURE_PHASE is unset", () => {
    setPhase("3");
    delete process.env.FEATURE_PHASE;
    expect(phaseDisabledApi("/api/ai/conversations")).toBe(false);
  });
});
