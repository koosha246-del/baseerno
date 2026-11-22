/**
 * Login brute-force guard (B-09).
 *
 * The route-level rate limiter is keyed by client IP and resets every minute;
 * it does not stop a slow, distributed, or IP-rotating attack against one
 * account. This module adds a per-account failure budget:
 *
 *   - 5 failed credential checks within 15 minutes → the account is locked
 *     for 15 minutes (429 with Retry-After).
 *   - A successful login clears the budget.
 *
 * In-memory is correct for the single-instance deployment this app targets
 * (the same assumption `rate-limit.ts` documents). For a multi-instance
 * deployment, back this with Redis using the same key shape.
 *
 * Key = normalized login identifier. It intentionally does NOT include the IP:
 * an attacker must not be able to reset their budget by changing networks.
 */

export const MAX_LOGIN_FAILURES = 5;
export const LOGIN_FAILURE_WINDOW_MS = 15 * 60_000;
export const LOGIN_LOCK_MS = 15 * 60_000;

interface Entry {
  failures: number;
  firstFailureAt: number;
  lockedUntil: number | null;
}

const store = new Map<string, Entry>();

/** Normalize the identifier a login attempt is checked against. */
export function loginGuardKey(input: {
  username?: string;
  email?: string;
}): string {
  const raw = (input.username ?? input.email ?? "").trim().toLowerCase();
  // Collapse whitespace/dashes so 0084-579-129 and 0084579129 share a budget.
  return raw.replace(/[\s-]/g, "");
}

/** Lock state for a key. `retryAfter` is in seconds. */
export function checkLoginLock(
  key: string,
  now: number = Date.now(),
): { locked: false } | { locked: true; retryAfter: number } {
  const entry = store.get(key);
  if (!entry?.lockedUntil) return { locked: false };
  if (entry.lockedUntil <= now) {
    store.delete(key);
    return { locked: false };
  }
  return { locked: true, retryAfter: Math.max(1, Math.ceil((entry.lockedUntil - now) / 1000)) };
}

/** Record a failed credential check and report whether it tripped the lock. */
export function recordLoginFailure(
  key: string,
  now: number = Date.now(),
): { locked: boolean; retryAfter: number; failures: number } {
  const current = store.get(key);
  const fresh =
    !current || now - current.firstFailureAt > LOGIN_FAILURE_WINDOW_MS
      ? { failures: 0, firstFailureAt: now, lockedUntil: null }
      : current;

  fresh.failures += 1;
  if (fresh.failures >= MAX_LOGIN_FAILURES) {
    fresh.lockedUntil = now + LOGIN_LOCK_MS;
  }
  store.set(key, fresh);

  const retryAfter = fresh.lockedUntil
    ? Math.max(1, Math.ceil((fresh.lockedUntil - now) / 1000))
    : 0;
  return { locked: Boolean(fresh.lockedUntil), retryAfter, failures: fresh.failures };
}

/** Clear the budget after a successful authentication. */
export function clearLoginFailures(key: string): void {
  store.delete(key);
}

/** Test helper. */
export function resetLoginGuard(): void {
  store.clear();
}

/** Diagnostics / tests. */
export function loginFailureCount(key: string): number {
  return store.get(key)?.failures ?? 0;
}
