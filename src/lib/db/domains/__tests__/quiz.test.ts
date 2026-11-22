import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../../prisma-client", () => ({
  prisma: {
    quiz: {
      findFirst: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    quizAttempt: {
      count: vi.fn(),
      findFirst: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    course: {
      findFirst: vi.fn(),
    },
    question: {
      updateMany: vi.fn(),
    },
  },
  prismaRaw: {
    quiz: {
      findFirst: vi.fn(),
    },
  },
}));

import { prisma as prismaTyped, prismaRaw as prismaRawTyped } from "../../prisma-client";
type MockFn = ReturnType<typeof vi.fn>;
const prisma = prismaTyped as unknown as {
  quiz: { findFirst: MockFn; findUnique: MockFn; create: MockFn; update: MockFn };
  quizAttempt: {
    count: MockFn;
    findFirst: MockFn;
    findMany: MockFn;
    create: MockFn;
    update: MockFn;
  };
  course: { findFirst: MockFn };
  question: { updateMany: MockFn };
};
const prismaRaw = prismaRawTyped as unknown as {
  quiz: { findFirst: MockFn };
};

import {
  submitAttempt,
  hasPassedQuiz,
  createQuiz,
  reviewAttempt,
  saveAttemptAnswers,
} from "../quiz.repo";

describe("quiz.repo", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("submitAttempt (auto-grading)", () => {
    const quizWithQuestions = {
      id: "q-1",
      maxAttempts: 3,
      passScore: 70,
      questions: [
        { id: "qq1", type: "multiple_choice", options: ["a", "b", "c"], correctIndex: 1, points: 1, sortOrder: 1 },
        { id: "qq2", type: "true_false", options: ["درست", "نادرست"], correctIndex: 0, points: 1, sortOrder: 2 },
      ],
    };

    it("scores full marks when all choices match the key", async () => {
      prisma.quiz.findFirst.mockResolvedValue(quizWithQuestions);
      prisma.quizAttempt.count.mockResolvedValue(0);
      prisma.quizAttempt.create.mockResolvedValue({ id: "a-1" });
      const r = await submitAttempt({ quizId: "q-1", userId: "u-1", answers: [1, 0] });
      expect(r.score).toBe(100);
      expect(r.passed).toBe(true);
      expect(r.pendingReview).toBe(false);
      expect(r.attemptsUsed).toBe(1);
    });

    it("scores 0 when every answer is wrong", async () => {
      prisma.quiz.findFirst.mockResolvedValue(quizWithQuestions);
      prisma.quizAttempt.count.mockResolvedValue(1);
      prisma.quizAttempt.create.mockResolvedValue({ id: "a-2" });
      const r = await submitAttempt({ quizId: "q-1", userId: "u-1", answers: [0, 1] });
      expect(r.score).toBe(0);
      expect(r.passed).toBe(false);
    });

    it("weights points across questions (partial credit)", async () => {
      prisma.quiz.findFirst.mockResolvedValue({
        ...quizWithQuestions,
        questions: [
          { id: "qq1", type: "multiple_choice", options: ["a", "b"], correctIndex: 0, points: 8, sortOrder: 1 },
          { id: "qq2", type: "multiple_choice", options: ["a", "b"], correctIndex: 0, points: 2, sortOrder: 2 },
        ],
      });
      prisma.quizAttempt.count.mockResolvedValue(0);
      prisma.quizAttempt.create.mockResolvedValue({ id: "a-3" });
      const r = await submitAttempt({ quizId: "q-1", userId: "u-1", answers: [0, 1] });
      // 8 of 10 = 80%
      expect(r.score).toBe(80);
      expect(r.passed).toBe(true);
    });

    it("treats -1 (unanswered on timeout) as wrong instead of rejecting", async () => {
      prisma.quiz.findFirst.mockResolvedValue(quizWithQuestions);
      prisma.quizAttempt.count.mockResolvedValue(0);
      prisma.quizAttempt.create.mockResolvedValue({ id: "a-4" });
      const r = await submitAttempt({ quizId: "q-1", userId: "u-1", answers: [-1, 0] });
      expect(r.score).toBe(50);
      expect(r.passed).toBe(false);
    });

    it("puts short-answer quizzes in PENDING_REVIEW with a provisional score (B-01/B-03)", async () => {
      prisma.quiz.findFirst.mockResolvedValue({
        id: "q-1",
        maxAttempts: 3,
        passScore: 70,
        questions: [
          { id: "c1", type: "multiple_choice", options: ["a", "b"], correctIndex: 0, points: 1, sortOrder: 1 },
          { id: "s1", type: "short_answer", options: [], correctIndex: 0, points: 1, sortOrder: 2 },
        ],
      });
      prisma.quizAttempt.count.mockResolvedValue(0);
      prisma.quizAttempt.create.mockResolvedValue({ id: "a-5" });

      const r = await submitAttempt({
        quizId: "q-1",
        userId: "u-1",
        answers: [0, "پاسخ من"],
      });

      // 1 auto point out of 2 total = 50 provisional, never a pass.
      expect(r.score).toBe(50);
      expect(r.passed).toBe(false);
      expect(r.pendingReview).toBe(true);
      expect(prisma.quizAttempt.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ reviewStatus: "PENDING_REVIEW", passed: false }),
        }),
      );
    });

    it("rejects a written answer only when it is not a string", async () => {
      prisma.quiz.findFirst.mockResolvedValue({
        id: "q-1",
        maxAttempts: 3,
        passScore: 70,
        questions: [
          { id: "s1", type: "short_answer", options: [], correctIndex: 0, points: 1, sortOrder: 1 },
        ],
      });
      prisma.quizAttempt.count.mockResolvedValue(0);
      await expect(
        submitAttempt({ quizId: "q-1", userId: "u-1", answers: [3] }),
      ).rejects.toThrow("BAD_ANSWERS");
    });

    it("requires an open attempt for timed quizzes and enforces the deadline", async () => {
      prisma.quiz.findFirst.mockResolvedValue({ ...quizWithQuestions, timeLimitMinutes: 10 });
      prisma.quizAttempt.count.mockResolvedValue(0);

      await expect(
        submitAttempt({ quizId: "q-1", userId: "u-1", answers: [1, 0] }),
      ).rejects.toThrow("ATTEMPT_NOT_STARTED");

      await expect(
        submitAttempt({
          quizId: "q-1",
          userId: "u-1",
          answers: [1, 0],
          openAttempt: { id: "a-1", startedAt: new Date(Date.now() - 11 * 60_000) },
        }),
      ).rejects.toThrow("TIME_EXPIRED");
    });

    it("rejects when the attempt limit is reached", async () => {
      prisma.quiz.findFirst.mockResolvedValue(quizWithQuestions);
      prisma.quizAttempt.count.mockResolvedValue(3);
      await expect(
        submitAttempt({ quizId: "q-1", userId: "u-1", answers: [1, 0] }),
      ).rejects.toThrow("MAX_ATTEMPTS");
    });

    it("rejects mismatched answer length", async () => {
      prisma.quiz.findFirst.mockResolvedValue(quizWithQuestions);
      prisma.quizAttempt.count.mockResolvedValue(0);
      await expect(
        submitAttempt({ quizId: "q-1", userId: "u-1", answers: [1] }),
      ).rejects.toThrow("BAD_ANSWERS");
    });

    it("throws when the quiz does not exist", async () => {
      prisma.quiz.findFirst.mockResolvedValue(null);
      await expect(
        submitAttempt({ quizId: "nope", userId: "u-1", answers: [1] }),
      ).rejects.toThrow("QUIZ_NOT_FOUND");
    });
  });

  describe("reviewAttempt (manual grading)", () => {
    const pendingAttempt = {
      id: "att-1",
      userId: "u-1",
      answers: [0, "پاسخ دانش‌آموز"],
      reviewStatus: "PENDING_REVIEW",
      submittedAt: new Date(),
      quiz: {
        id: "q-1",
        courseId: "c-1",
        passScore: 70,
        questions: [
          { id: "c1", type: "multiple_choice", options: ["a", "b"], correctIndex: 0, points: 1, sortOrder: 1 },
          { id: "s1", type: "short_answer", options: [], correctIndex: 0, points: 1, sortOrder: 2 },
        ],
      },
    };

    beforeEach(() => {
      prisma.quizAttempt.findFirst.mockResolvedValue(pendingAttempt);
      prisma.course.findFirst.mockResolvedValue({ id: "c-1", title: "دوره", mentorId: "t-1" });
      prisma.quizAttempt.update.mockImplementation((args: { data: Record<string, unknown> }) =>
        Promise.resolve({ id: "att-1", ...args.data }),
      );
    });

    it("combines auto + manual points into the final score", async () => {
      const r = await reviewAttempt({
        attemptId: "att-1",
        reviewerId: "t-1",
        reviewerRole: "TEACHER",
        scores: [{ questionId: "s1", points: 1 }],
      });
      // (1 auto + 1 manual) / 2 = 100
      expect(r.score).toBe(100);
      expect(r.passed).toBe(true);
      expect(prisma.quizAttempt.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            reviewStatus: "REVIEWED",
            passed: true,
            manualPoints: { s1: 1 },
            reviewedById: "t-1",
          }),
        }),
      );
    });

    it("keeps the attempt failed when manual points are too low", async () => {
      const r = await reviewAttempt({
        attemptId: "att-1",
        reviewerId: "t-1",
        reviewerRole: "TEACHER",
        scores: [{ questionId: "s1", points: 0 }],
      });
      expect(r.score).toBe(50);
      expect(r.passed).toBe(false);
    });

    it("rejects a reviewer who does not own the course", async () => {
      await expect(
        reviewAttempt({
          attemptId: "att-1",
          reviewerId: "other-teacher",
          reviewerRole: "TEACHER",
          scores: [{ questionId: "s1", points: 1 }],
        }),
      ).rejects.toThrow("FORBIDDEN");
      expect(prisma.quizAttempt.update).not.toHaveBeenCalled();
    });

    it("rejects incomplete or out-of-range manual scores", async () => {
      await expect(
        reviewAttempt({
          attemptId: "att-1",
          reviewerId: "t-1",
          reviewerRole: "TEACHER",
          scores: [],
        }),
      ).rejects.toThrow("BAD_MANUAL_SCORES");

      await expect(
        reviewAttempt({
          attemptId: "att-1",
          reviewerId: "t-1",
          reviewerRole: "TEACHER",
          scores: [{ questionId: "s1", points: 5 }],
        }),
      ).rejects.toThrow("BAD_MANUAL_SCORES");
    });

    it("refuses to review an attempt that is not pending", async () => {
      prisma.quizAttempt.findFirst.mockResolvedValue({
        ...pendingAttempt,
        reviewStatus: "AUTO",
      });
      await expect(
        reviewAttempt({
          attemptId: "att-1",
          reviewerId: "t-1",
          reviewerRole: "TEACHER",
          scores: [{ questionId: "s1", points: 1 }],
        }),
      ).rejects.toThrow("NOT_PENDING_REVIEW");
    });

    it("lets an admin review any course", async () => {
      const r = await reviewAttempt({
        attemptId: "att-1",
        reviewerId: "admin-1",
        reviewerRole: "ADMIN",
        scores: [{ questionId: "s1", points: 1 }],
      });
      expect(r.score).toBe(100);
    });
  });

  describe("saveAttemptAnswers (draft persistence)", () => {
    it("writes the draft to the open attempt", async () => {
      prisma.quiz.findFirst.mockResolvedValue({
        id: "q-1",
        questions: [
          { id: "c1", type: "multiple_choice", options: ["a", "b"], correctIndex: 0, points: 1, sortOrder: 1 },
          { id: "s1", type: "short_answer", options: [], correctIndex: 0, points: 1, sortOrder: 2 },
        ],
      });
      prisma.quizAttempt.findFirst.mockResolvedValue({ id: "att-open" });
      prisma.quizAttempt.update.mockResolvedValue({ id: "att-open" });

      await saveAttemptAnswers({ quizId: "q-1", userId: "u-1", answers: [1, "نیمه‌کاره"] });

      expect(prisma.quizAttempt.update).toHaveBeenCalledWith({
        where: { id: "att-open" },
        data: { answers: [1, "نیمه‌کاره"] },
      });
    });

    it("refuses to save without an open attempt", async () => {
      prisma.quiz.findFirst.mockResolvedValue({
        id: "q-1",
        questions: [
          { id: "c1", type: "multiple_choice", options: ["a", "b"], correctIndex: 0, points: 1, sortOrder: 1 },
        ],
      });
      prisma.quizAttempt.findFirst.mockResolvedValue(null);
      await expect(
        saveAttemptAnswers({ quizId: "q-1", userId: "u-1", answers: [1] }),
      ).rejects.toThrow("NO_OPEN_ATTEMPT");
    });
  });

  describe("hasPassedQuiz", () => {
    it("true when a passing attempt exists", async () => {
      prisma.quizAttempt.findFirst.mockResolvedValue({ id: "a-1" });
      expect(await hasPassedQuiz("q-1", "u-1")).toBe(true);
    });
    it("false when none exists", async () => {
      prisma.quizAttempt.findFirst.mockResolvedValue(null);
      expect(await hasPassedQuiz("q-1", "u-1")).toBe(false);
    });
  });

  describe("createQuiz", () => {
    it("refuses a second quiz on the same lesson", async () => {
      prisma.quiz.findFirst.mockResolvedValue({ id: "q-1" });
      await expect(
        createQuiz({
          lessonId: "l-1",
          courseId: "c-1",
          title: "t",
          questions: [{ text: "q" }],
        }),
      ).rejects.toThrow("QUIZ_EXISTS");
    });

    it("revives a soft-deleted quiz instead of failing on the unique lesson (B-06)", async () => {
      prisma.quiz.findFirst.mockResolvedValue(null); // no active quiz
      prismaRaw.quiz.findFirst.mockResolvedValue({ id: "q-old", lessonId: "l-1" });
      prisma.quiz.update.mockResolvedValue({ id: "q-old", lessonId: "l-1", questions: [] });

      const result = await createQuiz({
        lessonId: "l-1",
        courseId: "c-1",
        title: "آزمون جدید",
        questions: [{ text: "سؤال", type: "multiple_choice", options: ["a", "b"], correctIndex: 1 }],
      });

      expect(result.id).toBe("q-old");
      expect(prisma.quiz.create).not.toHaveBeenCalled();
      expect(prisma.quiz.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: "q-old" },
          data: expect.objectContaining({
            deletedAt: null,
            title: "آزمون جدید",
            questions: expect.objectContaining({ create: expect.any(Array) }),
          }),
        }),
      );
    });
  });
});
