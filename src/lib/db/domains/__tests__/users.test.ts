import { describe, it, expect, vi, beforeEach } from "vitest";

// ─── Module mocks ──────────────────────────────────────────────────────
// Same pattern as progress.test.ts: mock prisma-client and recover the
// mock functions via a re-typed import. toSafe is passed through so the
// returned shape equals what prisma.user.update resolved with.
vi.mock("../../prisma-client", () => ({
  prisma: {
    user: { update: vi.fn() },
  },
  toSafe: (u: Record<string, unknown>) => u,
}));

import { prisma as prismaTyped } from "../../prisma-client";

type MockFn = ReturnType<typeof vi.fn>;
const prisma = prismaTyped as unknown as { user: { update: MockFn } };

import { updateTwoFactor } from "../users.repo";

describe("users.repo — updateTwoFactor (session revocation)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("bumps tokenVersion atomically with the 2FA write", async () => {
    prisma.user.update.mockResolvedValue({ id: "u-1", tokenVersion: 1 });

    const result = await updateTwoFactor("u-1", {
      twoFactorSecret: "SECRETABC",
      twoFactorEnabled: true,
    });

    expect(prisma.user.update).toHaveBeenCalledWith({
      where: { id: "u-1" },
      data: {
        twoFactorSecret: "SECRETABC",
        twoFactorEnabled: true,
        tokenVersion: { increment: 1 },
      },
    });
    expect(result).toMatchObject({ id: "u-1", tokenVersion: 1 });
  });

  it("returns null when the write fails (route surfaces this as a 500)", async () => {
    prisma.user.update.mockRejectedValue(new Error("db down"));

    await expect(
      updateTwoFactor("u-1", { twoFactorSecret: null, twoFactorEnabled: false }),
    ).resolves.toBeNull();
  });
});
