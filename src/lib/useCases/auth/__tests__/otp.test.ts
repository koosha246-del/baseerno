import { describe, it, expect, vi, beforeEach } from "vitest";

// ─── Module mocks ────────────────────────────────────────────────────
const findUserByPhone = vi.fn();
const createLoginOtp = vi.fn();
const findActiveLoginOtp = vi.fn();
const markLoginOtpUsed = vi.fn();
const bumpLoginOtpAttempts = vi.fn();
const invalidateUserLoginOtps = vi.fn();
const countRecentLoginOtps = vi.fn();
const setSession = vi.fn();
const sendSms = vi.fn();
const publish = vi.fn();

vi.mock("@/lib/db/repository", () => ({
  repository: {
    findUserByPhone: (p: string) => findUserByPhone(p),
    createLoginOtp: (a: unknown) => createLoginOtp(a),
    findActiveLoginOtp: (id: string) => findActiveLoginOtp(id),
    markLoginOtpUsed: (id: string) => markLoginOtpUsed(id),
    bumpLoginOtpAttempts: (id: string) => bumpLoginOtpAttempts(id),
    invalidateUserLoginOtps: (id: string) => invalidateUserLoginOtps(id),
    countRecentLoginOtps: (id: string, w: number) => countRecentLoginOtps(id, w),
  },
}));
vi.mock("@/lib/auth/session", () => ({ setSession: (u: unknown) => setSession(u) }));
vi.mock("@/lib/sms", () => ({ sendSms: (to: string, msg: string) => sendSms(to, msg) }));
vi.mock("@/lib/events", () => ({ publish: (e: unknown) => publish(e) }));

import { sendLoginOtp, verifyLoginOtp } from "../otp";
import crypto from "node:crypto";

const USER = {
  id: "u_student_1",
  name: "نیما",
  email: "student@baseerno.ir",
  role: "STUDENT",
  phone: "+989121234567",
};

/** Recompute the same SHA-256 the use case stores so tests can fake-match. */
const hashCode = (c: string) => crypto.createHash("sha256").update(c).digest("hex");

describe("sendLoginOtp", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    sendSms.mockResolvedValue({ ok: true, mocked: true });
    countRecentLoginOtps.mockResolvedValue(0);
    createLoginOtp.mockResolvedValue({ id: "otp-1" });
  });

  it("rejects an invalid phone with 422", async () => {
    const r = await sendLoginOtp("12345");
    expect(r).toMatchObject({ ok: false, status: 422 });
  });

  it("normalizes the phone for the lookup (Persian digits work)", async () => {
    findUserByPhone.mockResolvedValue(USER);
    const r = await sendLoginOtp("۰۹۱۲۱۲۳۴۵۶۷");
    expect(r).toEqual({ ok: true });
    expect(findUserByPhone).toHaveBeenCalledWith("+989121234567");
  });

  it("responds OK for UNKNOWN phones — no enumeration leak", async () => {
    findUserByPhone.mockResolvedValue(null);
    const r = await sendLoginOtp("+989121234567");
    expect(r).toEqual({ ok: true });
    // …and no OTP row is minted, no SMS goes out (nothing to send to).
    expect(createLoginOtp).not.toHaveBeenCalled();
    expect(sendSms).not.toHaveBeenCalled();
    // The response body never contains a code-shaped payload.
    expect(JSON.stringify(r)).not.toMatch(/\d{6}/);
  });

  it("stores only the hash and never returns the code over the API", async () => {
    findUserByPhone.mockResolvedValue(USER);
    const r = await sendLoginOtp("09121234567");
    expect(r).toEqual({ ok: true });
    const arg = createLoginOtp.mock.calls[0]![0] as { codeHash: string };
    expect(arg.codeHash).toMatch(/^[a-f0-9]{64}$/);
  });

  it("invalidates outstanding codes before minting a new one", async () => {
    findUserByPhone.mockResolvedValue(USER);
    await sendLoginOtp("09121234567");
    expect(invalidateUserLoginOtps).toHaveBeenCalledWith(USER.id);
  });

  it("enforces the per-account issue budget", async () => {
    findUserByPhone.mockResolvedValue(USER);
    countRecentLoginOtps.mockResolvedValue(3);
    const r = await sendLoginOtp("09121234567");
    expect(r).toMatchObject({ ok: false, status: 429 });
    expect(createLoginOtp).not.toHaveBeenCalled();
  });

  it("rolls back the minted code when SMS delivery fails", async () => {
    findUserByPhone.mockResolvedValue(USER);
    sendSms.mockResolvedValue({ ok: false, mocked: false });
    const r = await sendLoginOtp("09121234567");
    expect(r).toMatchObject({ ok: false, status: 502 });
    // Twice by design: once to clear stale codes before minting, once to
    // burn the freshly-minted one that could never be delivered.
    expect(invalidateUserLoginOtps).toHaveBeenCalledTimes(2);
  });
});

describe("verifyLoginOtp", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    setSession.mockResolvedValue(undefined);
    publish.mockResolvedValue(undefined);
    markLoginOtpUsed.mockResolvedValue(undefined);
    bumpLoginOtpAttempts.mockResolvedValue(undefined);
  });

  it("rejects unknown phones generically — same shape as a wrong code", async () => {
    findUserByPhone.mockResolvedValue(null);
    const r = await verifyLoginOtp("09121234567", "123456");
    expect(r).toMatchObject({ ok: false, status: 401, error: "کد تأیید نامعتبر یا منقضی شده است." });
  });

  it("rejects when no active OTP exists (expired/never-sent)", async () => {
    findUserByPhone.mockResolvedValue(USER);
    findActiveLoginOtp.mockResolvedValue(null);
    const r = await verifyLoginOtp("09121234567", "123456");
    expect(r).toMatchObject({ ok: false, status: 401 });
  });

  it("bumps attempts on wrong code and reports remaining tries", async () => {
    findUserByPhone.mockResolvedValue(USER);
    findActiveLoginOtp.mockResolvedValue({
      id: "otp-1",
      userId: USER.id,
      codeHash: hashCode("654321"),
      expiresAt: new Date(Date.now() + 60_000),
      used: false,
      attempts: 0,
    });
    const r = await verifyLoginOtp("09121234567", "111111");
    expect(r).toMatchObject({ ok: false, status: 401 });
    expect(bumpLoginOtpAttempts).toHaveBeenCalledWith("otp-1");
    expect(JSON.stringify(r)).toContain("۴"); // Persian digit 4 remaining
  });

  it("burns the code after 5 failed attempts (brute-force stop)", async () => {
    findUserByPhone.mockResolvedValue(USER);
    findActiveLoginOtp.mockResolvedValue({
      id: "otp-1",
      userId: USER.id,
      codeHash: hashCode("654321"),
      expiresAt: new Date(Date.now() + 60_000),
      used: false,
      attempts: 5,
    });
    const r = await verifyLoginOtp("09121234567", "111111");
    expect(r).toMatchObject({ ok: false, status: 429 });
    expect(markLoginOtpUsed).toHaveBeenCalledWith("otp-1");
  });

  it("sets the session and consumes the OTP on success (single-use)", async () => {
    findUserByPhone.mockResolvedValue(USER);
    findActiveLoginOtp.mockResolvedValue({
      id: "otp-1",
      userId: USER.id,
      codeHash: hashCode("654321"),
      expiresAt: new Date(Date.now() + 60_000),
      used: false,
      attempts: 1,
    });
    const r = await verifyLoginOtp("09121234567", "654321");
    expect(r).toMatchObject({ ok: true, user: { id: USER.id, role: "STUDENT" } });
    expect(markLoginOtpUsed).toHaveBeenCalledWith("otp-1");
    expect(setSession).toHaveBeenCalledWith(USER);
  });
});
