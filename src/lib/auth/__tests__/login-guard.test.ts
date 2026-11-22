import { describe, it, expect, beforeEach } from "vitest";
import {
  LOGIN_LOCK_MS,
  MAX_LOGIN_FAILURES,
  checkLoginLock,
  clearLoginFailures,
  loginFailureCount,
  loginGuardKey,
  recordLoginFailure,
  resetLoginGuard,
} from "../login-guard";

describe("login guard (B-09)", () => {
  beforeEach(() => {
    resetLoginGuard();
  });

  it("normalizes the identifier so formatting variants share a budget", () => {
    expect(loginGuardKey({ username: " Ali@Example.COM " })).toBe("ali@example.com");
    expect(loginGuardKey({ username: "0084-579-129" })).toBe("0084579129");
    expect(loginGuardKey({ email: "a@b.c" })).toBe("a@b.c");
  });

  it("locks the account after MAX_LOGIN_FAILURES failures", () => {
    const key = "student@example.com";
    for (let i = 0; i < MAX_LOGIN_FAILURES - 1; i += 1) {
      expect(recordLoginFailure(key).locked).toBe(false);
    }
    const last = recordLoginFailure(key);
    expect(last.locked).toBe(true);
    expect(last.retryAfter).toBeGreaterThan(0);

    const lock = checkLoginLock(key);
    expect(lock.locked).toBe(true);
    if (lock.locked) expect(lock.retryAfter).toBe(LOGIN_LOCK_MS / 1000);
  });

  it("unlocks once the lock window has passed", () => {
    const key = "a@b.c";
    const now = Date.now();
    for (let i = 0; i < MAX_LOGIN_FAILURES; i += 1) recordLoginFailure(key, now);
    expect(checkLoginLock(key, now).locked).toBe(true);
    expect(checkLoginLock(key, now + LOGIN_LOCK_MS + 1).locked).toBe(false);
    expect(loginFailureCount(key)).toBe(0);
  });

  it("forgets failures older than the failure window", () => {
    const key = "a@b.c";
    const now = Date.now();
    recordLoginFailure(key, now);
    recordLoginFailure(key, now);
    // A failure long after the window starts a fresh budget.
    const later = now + 16 * 60_000;
    const result = recordLoginFailure(key, later);
    expect(result.failures).toBe(1);
    expect(result.locked).toBe(false);
  });

  it("clears the budget on a successful login", () => {
    const key = "a@b.c";
    recordLoginFailure(key);
    recordLoginFailure(key);
    clearLoginFailures(key);
    expect(loginFailureCount(key)).toBe(0);
    expect(checkLoginLock(key).locked).toBe(false);
  });
});
