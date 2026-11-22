import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../../prisma-client", () => ({
  prisma: {
    grade: { aggregate: vi.fn() },
    payment: { aggregate: vi.fn(), groupBy: vi.fn() },
    enrollment: { groupBy: vi.fn() },
    user: { groupBy: vi.fn() },
  },
}));

import { prisma as prismaTyped } from "../../prisma-client";
type MockFn = ReturnType<typeof vi.fn>;
const prisma = prismaTyped as unknown as {
  grade: { aggregate: MockFn };
  payment: { aggregate: MockFn; groupBy: MockFn };
  enrollment: { groupBy: MockFn };
  user: { groupBy: MockFn };
};

import { averageScoreForUser, countEnrollmentsByStatus } from "../enrollments.repo";
import { teacherRevenue, totalRevenue } from "../payments.repo";
import { countByRole } from "../users.repo";

describe("soft-delete-safe analytics (B-10)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    prisma.grade.aggregate.mockResolvedValue({ _avg: { score: 15.5 } });
    prisma.payment.aggregate.mockResolvedValue({ _sum: { amount: 1000 } });
    prisma.enrollment.groupBy.mockResolvedValue([
      { status: "ACTIVE", _count: { _all: 2 } },
      { status: "COMPLETED", _count: { _all: 1 } },
    ]);
    prisma.user.groupBy.mockResolvedValue([
      { role: "STUDENT", _count: 3 },
      { role: "TEACHER", _count: 1 },
    ]);
  });

  it("excludes deleted grades from the student average", async () => {
    expect(await averageScoreForUser("u-1")).toBe(15.5);
    expect(prisma.grade.aggregate).toHaveBeenCalledWith({
      where: { userId: "u-1", deletedAt: null },
      _avg: { score: true },
    });
  });

  it("excludes deleted payments from total and teacher revenue", async () => {
    await totalRevenue();
    expect(prisma.payment.aggregate).toHaveBeenCalledWith({
      where: { status: "PAID", deletedAt: null },
      _sum: { amount: true },
    });

    await teacherRevenue("t-1");
    expect(prisma.payment.aggregate).toHaveBeenLastCalledWith({
      where: { status: "PAID", course: { mentorId: "t-1" }, deletedAt: null },
      _sum: { amount: true },
    });
  });

  it("scopes enrollment status counts to the student and skips deleted rows (B-02)", async () => {
    const counts = await countEnrollmentsByStatus("u-1");
    expect(counts).toEqual({ ACTIVE: 2, COMPLETED: 1, DROPPED: 0 });
    expect(prisma.enrollment.groupBy).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { deletedAt: null, userId: "u-1" },
      }),
    );
  });

  it("keeps global counts global only when no user is given", async () => {
    await countEnrollmentsByStatus();
    expect(prisma.enrollment.groupBy).toHaveBeenCalledWith(
      expect.objectContaining({ where: { deletedAt: null } }),
    );
  });

  it("excludes deleted users from role counts", async () => {
    const counts = await countByRole();
    expect(counts.STUDENT).toBe(3);
    expect(prisma.user.groupBy).toHaveBeenCalledWith(
      expect.objectContaining({ where: { deletedAt: null } }),
    );
  });
});
