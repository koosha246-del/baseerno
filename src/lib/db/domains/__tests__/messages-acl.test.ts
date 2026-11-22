import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../../prisma-client", () => ({
  prisma: {
    user: { findFirst: vi.fn() },
    enrollment: { findFirst: vi.fn() },
  },
}));

import { prisma as prismaTyped } from "../../prisma-client";
type MockFn = ReturnType<typeof vi.fn>;
const prisma = prismaTyped as unknown as {
  user: { findFirst: MockFn };
  enrollment: { findFirst: MockFn };
};

import { canUsersMessage } from "../messages.repo";

describe("canUsersMessage (B-08)", () => {
  beforeEach(() => {
    // resetAllMocks also drops queued mockResolvedValueOnce values, which
    // would otherwise leak between cases.
    vi.resetAllMocks();
  });

  it("rejects self-messages", async () => {
    expect(
      await canUsersMessage({ id: "u-1", role: "STUDENT" }, "u-1"),
    ).toBe(false);
  });

  it("rejects an unknown receiver", async () => {
    prisma.user.findFirst.mockResolvedValue(null);
    expect(
      await canUsersMessage({ id: "u-1", role: "STUDENT" }, "ghost"),
    ).toBe(false);
  });

  it("allows a student to message their assigned teacher", async () => {
    prisma.user.findFirst
      .mockResolvedValueOnce({ id: "t-1", role: "TEACHER", teacherId: null })
      .mockResolvedValueOnce({ id: "u-1" }); // assigned teacher relation
    expect(await canUsersMessage({ id: "u-1", role: "STUDENT" }, "t-1")).toBe(true);
  });

  it("allows a student to message a teacher whose course they take", async () => {
    prisma.user.findFirst
      .mockResolvedValueOnce({ id: "t-1", role: "TEACHER", teacherId: null })
      .mockResolvedValueOnce(null);
    prisma.enrollment.findFirst.mockResolvedValue({ id: "e-1" });
    expect(await canUsersMessage({ id: "u-1", role: "STUDENT" }, "t-1")).toBe(true);
  });

  it("rejects a student messaging an unrelated teacher", async () => {
    prisma.user.findFirst
      .mockResolvedValueOnce({ id: "t-2", role: "TEACHER", teacherId: null })
      .mockResolvedValueOnce(null);
    prisma.enrollment.findFirst.mockResolvedValue(null);
    expect(await canUsersMessage({ id: "u-1", role: "STUDENT" }, "t-2")).toBe(false);
  });

  it("rejects student-to-student messages", async () => {
    prisma.user.findFirst.mockResolvedValueOnce({ id: "u-2", role: "STUDENT", teacherId: null });
    expect(await canUsersMessage({ id: "u-1", role: "STUDENT" }, "u-2")).toBe(false);
  });

  it("allows a teacher to message a student on their roster", async () => {
    prisma.user.findFirst.mockResolvedValueOnce({
      id: "s-1",
      role: "STUDENT",
      teacherId: "t-1",
    });
    expect(await canUsersMessage({ id: "t-1", role: "TEACHER" }, "s-1")).toBe(true);
  });

  it("rejects a teacher messaging a student outside their courses", async () => {
    prisma.user.findFirst.mockResolvedValueOnce({
      id: "s-2",
      role: "STUDENT",
      teacherId: null,
    });
    prisma.enrollment.findFirst.mockResolvedValue(null);
    expect(await canUsersMessage({ id: "t-1", role: "TEACHER" }, "s-2")).toBe(false);
  });

  it("lets admins reach anyone", async () => {
    prisma.user.findFirst.mockResolvedValueOnce({ id: "u-9", role: "STUDENT", teacherId: null });
    expect(await canUsersMessage({ id: "admin-1", role: "ADMIN" }, "u-9")).toBe(true);
  });
});
