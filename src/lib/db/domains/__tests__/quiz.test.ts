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
    },
    question: {
      updateMany: vi.fn(),
    },
  },
}));

import { prisma as prismaTyped } from "../../prisma-client";
type MockFn = ReturnType<typeof vi.fn>;
const prisma = prismaTyped as unknown as {
  quiz: { findFirst: MockFn; findUnique: MockFn; create: MockFn; update: MockFn };
  quizAttempt: { count: MockFn; findFirst: MockFn; findMany: MockFn; create: MockFn };
  question: { updateMany: MockFn };
};

import { submitAttempt, hasPassedQuiz, createQuiz } from "../quiz.repo";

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
  });
});
