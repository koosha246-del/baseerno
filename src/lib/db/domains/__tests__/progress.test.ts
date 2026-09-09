import { describe, it, expect, vi, beforeEach } from "vitest";

// ─── Module mocks ──────────────────────────────────────────────────────
// The factory is hoisted above the const declaration, so the mock object
// must be created inside it and recovered via vi.mocked() below.
vi.mock("../../prisma-client", () => ({
  prisma: {
    lessonProgress: {
      upsert: vi.fn(),
      findMany: vi.fn(),
      count: vi.fn(),
    },
    lesson: {
      count: vi.fn(),
    },
    enrollment: {
      findUnique: vi.fn(),
      update: vi.fn(),
    },
  },
}));

import { prisma as prismaTyped } from "../../prisma-client";

// The real Prisma types are far too strict for mock return values —
// re-shape the import as plain vi.fn() mocks.
type MockFn = ReturnType<typeof vi.fn>;
const prisma = prismaTyped as unknown as {
  lessonProgress: { upsert: MockFn; findMany: MockFn; count: MockFn };
  lesson: { count: MockFn };
  enrollment: { findUnique: MockFn; update: MockFn };
};

import {
  markLessonComplete,
  listCompletedLessonIds,
  recomputeEnrollmentProgress,
} from "../progress.repo";

describe("progress.repo", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("markLessonComplete", () => {
    it("upserts on the userId+lessonId key", async () => {
      vi.mocked(prisma.lessonProgress.upsert).mockResolvedValue({ id: "p-1" });
      await markLessonComplete({ userId: "u-1", lessonId: "l-1", courseId: "c-1" });
      expect(prisma.lessonProgress.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { userId_lessonId: { userId: "u-1", lessonId: "l-1" } },
        }),
      );
    });

    it("revives soft-deleted rows on re-completion", async () => {
      vi.mocked(prisma.lessonProgress.upsert).mockResolvedValue({ id: "p-1" });
      await markLessonComplete({ userId: "u-1", lessonId: "l-1", courseId: "c-1" });
      const arg = vi.mocked(prisma.lessonProgress.upsert).mock.calls[0]?.[0] as {
        update: { deletedAt: unknown };
      };
      expect(arg.update.deletedAt).toBeNull();
    });
  });

  describe("listCompletedLessonIds", () => {
    it("returns only lesson ids", async () => {
      vi.mocked(prisma.lessonProgress.findMany).mockResolvedValue([
        { lessonId: "l-1" },
        { lessonId: "l-2" },
      ]);
      const ids = await listCompletedLessonIds("u-1", "c-1");
      expect(ids).toEqual(["l-1", "l-2"]);
    });
  });

  describe("recomputeEnrollmentProgress", () => {
    const enrollment = {
      id: "e-1",
      userId: "u-1",
      courseId: "c-1",
      progress: 0,
      status: "ACTIVE",
      completedAt: null,
    };

    it("computes rounded percentage", async () => {
      vi.mocked(prisma.lesson.count).mockResolvedValue(4);
      vi.mocked(prisma.lessonProgress.count).mockResolvedValue(1);
      vi.mocked(prisma.enrollment.findUnique).mockResolvedValue(enrollment);
      const r = await recomputeEnrollmentProgress("u-1", "c-1");
      expect(r.progress).toBe(25);
      expect(r.justCompleted).toBe(false);
      expect(prisma.enrollment.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: "e-1" },
          data: expect.objectContaining({ progress: 25, status: "ACTIVE" }),
        }),
      );
    });

    it("flips to COMPLETED at 100% and reports justCompleted", async () => {
      vi.mocked(prisma.lesson.count).mockResolvedValue(2);
      vi.mocked(prisma.lessonProgress.count).mockResolvedValue(2);
      vi.mocked(prisma.enrollment.findUnique).mockResolvedValue(enrollment);
      vi.mocked(prisma.enrollment.update).mockResolvedValue(enrollment);
      const r = await recomputeEnrollmentProgress("u-1", "c-1");
      expect(r).toEqual({ progress: 100, justCompleted: true });
      const data = vi.mocked(prisma.enrollment.update).mock.calls[0]?.[0].data as {
        status: string;
        completedAt: Date;
      };
      expect(data.status).toBe("COMPLETED");
      expect(data.completedAt).toBeInstanceOf(Date);
    });

    it("does not re-fire justCompleted for an already-COMPLETED enrollment", async () => {
      vi.mocked(prisma.lesson.count).mockResolvedValue(2);
      vi.mocked(prisma.lessonProgress.count).mockResolvedValue(2);
      vi.mocked(prisma.enrollment.findUnique).mockResolvedValue({
        ...enrollment,
        progress: 100,
        status: "COMPLETED",
        completedAt: new Date("2026-01-01"),
      });
      const r = await recomputeEnrollmentProgress("u-1", "c-1");
      expect(r).toEqual({ progress: 100, justCompleted: false });
      // No update needed — nothing changed.
      expect(prisma.enrollment.update).not.toHaveBeenCalled();
    });

    it("keeps completedAt when re-computing a completed enrollment", async () => {
      const stamp = new Date("2026-01-01");
      vi.mocked(prisma.lesson.count).mockResolvedValue(2);
      vi.mocked(prisma.lessonProgress.count).mockResolvedValue(2);
      vi.mocked(prisma.enrollment.findUnique).mockResolvedValue({
        ...enrollment,
        progress: 50, // stale — needs the update
        status: "COMPLETED",
        completedAt: stamp,
      });
      vi.mocked(prisma.enrollment.update).mockResolvedValue(enrollment);
      await recomputeEnrollmentProgress("u-1", "c-1");
      const data = vi.mocked(prisma.enrollment.update).mock.calls[0]?.[0].data as {
        completedAt: Date;
      };
      expect(data.completedAt).toBe(stamp);
    });

    it("returns 0% when the enrollment is missing", async () => {
      vi.mocked(prisma.lesson.count).mockResolvedValue(2);
      vi.mocked(prisma.lessonProgress.count).mockResolvedValue(1);
      vi.mocked(prisma.enrollment.findUnique).mockResolvedValue(null);
      const r = await recomputeEnrollmentProgress("u-1", "c-1");
      expect(r).toEqual({ progress: 0, justCompleted: false });
    });

    it("returns 0% for a course with no published lessons", async () => {
      vi.mocked(prisma.lesson.count).mockResolvedValue(0);
      vi.mocked(prisma.lessonProgress.count).mockResolvedValue(0);
      vi.mocked(prisma.enrollment.findUnique).mockResolvedValue(enrollment);
      const r = await recomputeEnrollmentProgress("u-1", "c-1");
      expect(r.progress).toBe(0);
      expect(r.justCompleted).toBe(false);
    });
  });
});
