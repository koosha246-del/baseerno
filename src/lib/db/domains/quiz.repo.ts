/**
 * Quiz domain — one quiz per lesson (MVP), server-side auto-grading,
 * attempt limits, and pass/fail records.
 *
 * Grading rule: `multiple_choice` / `true_false` questions award full
 * points when the chosen index matches `correctIndex`. `short_answer`
 * questions are NOT auto-graded (0 points) — a teacher reviews them via
 * the gradebook flow in a later track.
 */
import { prisma } from "../prisma-client";

export interface QuizQuestionInput {
  text: string;
  type?: "multiple_choice" | "true_false" | "short_answer";
  options?: string[];
  correctIndex?: number;
  points?: number;
}

export async function findQuizById(id: string) {
  return prisma.quiz.findFirst({
    where: { id },
    include: { questions: { orderBy: { sortOrder: "asc" } } },
  });
}

/** Quiz attached to a lesson (with ordered questions), if any. */
export async function findQuizByLessonId(lessonId: string) {
  return prisma.quiz.findFirst({
    where: { lessonId },
    include: { questions: { orderBy: { sortOrder: "asc" } } },
  });
}

/** Quiz ids for a set of lessons — drives "has quiz" badges in lists. */
export async function listQuizLessonIds(lessonIds: string[]): Promise<Set<string>> {
  if (lessonIds.length === 0) return new Set();
  const rows = await prisma.quiz.findMany({
    where: { lessonId: { in: lessonIds } },
    select: { lessonId: true },
  });
  return new Set(rows.map((r) => r.lessonId));
}

/** All quiz-bearing lesson ids for a set of courses — ONE query. */
export async function listAllLessonIdsWithQuiz(courseIds: string[]): Promise<Set<string>> {
  if (courseIds.length === 0) return new Set();
  const rows = await prisma.quiz.findMany({
    where: { courseId: { in: courseIds } },
    select: { lessonId: true },
  });
  return new Set(rows.map((r) => r.lessonId));
}

export async function createQuiz(input: {
  lessonId: string;
  courseId: string;
  title: string;
  timeLimitMinutes?: number | null;
  maxAttempts?: number;
  passScore?: number;
  questions: QuizQuestionInput[];
}) {
  const existing = await prisma.quiz.findFirst({ where: { lessonId: input.lessonId } });
  if (existing) {
    throw new Error("QUIZ_EXISTS");
  }
  return prisma.quiz.create({
    data: {
      lessonId: input.lessonId,
      courseId: input.courseId,
      title: input.title,
      timeLimitMinutes: input.timeLimitMinutes ?? null,
      maxAttempts: input.maxAttempts ?? 3,
      passScore: input.passScore ?? 70,
      questions: {
        create: input.questions.map((q, i) => ({
          text: q.text,
          type: q.type ?? "multiple_choice",
          options: q.options ?? [],
          correctIndex: q.correctIndex ?? 0,
          points: q.points ?? 1,
          sortOrder: i + 1,
        })),
      },
    },
    include: { questions: { orderBy: { sortOrder: "asc" } } },
  });
}

export async function updateQuiz(
  id: string,
  patch: Partial<{
    title: string;
    timeLimitMinutes: number | null;
    maxAttempts: number;
    passScore: number;
  }>,
) {
  return prisma.quiz.update({ where: { id }, data: patch });
}

/** Soft delete a quiz and its questions (attempt history is kept). */
export async function deleteQuiz(id: string) {
  const now = new Date();
  await prisma.question.updateMany({ where: { quizId: id }, data: { deletedAt: now } });
  return prisma.quiz.update({ where: { id }, data: { deletedAt: now } });
}

export async function countAttempts(quizId: string, userId: string): Promise<number> {
  return prisma.quizAttempt.count({ where: { quizId, userId } });
}

export async function listAttempts(quizId: string, userId: string) {
  return prisma.quizAttempt.findMany({
    where: { quizId, userId },
    orderBy: { createdAt: "desc" },
  });
}

/** Whether the user has any passing attempt (drives lesson completion). */
export async function hasPassedQuiz(quizId: string, userId: string): Promise<boolean> {
  const hit = await prisma.quizAttempt.findFirst({
    where: { quizId, userId, passed: true },
    select: { id: true },
  });
  return hit !== null;
}

/**
 * Grade an attempt server-side and persist it.
 * Throws QUIZ_NOT_FOUND / MAX_ATTEMPTS / BAD_ANSWERS on rule violations.
 */
export async function submitAttempt(input: {
  quizId: string;
  userId: string;
  answers: number[];
}) {
  const quiz = await prisma.quiz.findFirst({
    where: { id: input.quizId },
    include: { questions: { orderBy: { sortOrder: "asc" } } },
  });
  if (!quiz) throw new Error("QUIZ_NOT_FOUND");

  const used = await prisma.quizAttempt.count({
    where: { quizId: quiz.id, userId: input.userId },
  });
  if (used >= quiz.maxAttempts) throw new Error("MAX_ATTEMPTS");

  if (
    !Array.isArray(input.answers) ||
    input.answers.length !== quiz.questions.length ||
    input.answers.some((a) => typeof a !== "number" || !Number.isInteger(a) || a < 0)
  ) {
    throw new Error("BAD_ANSWERS");
  }

  let earned = 0;
  let total = 0;
  quiz.questions.forEach((q, i) => {
    total += q.points;
    if (q.type === "short_answer") return; // manual review — no auto points
    const chosen = input.answers[i];
    const maxIndex = q.options.length > 0 ? q.options.length - 1 : q.correctIndex;
    if (chosen !== undefined && chosen <= maxIndex && chosen === q.correctIndex) {
      earned += q.points;
    }
  });

  const score = total === 0 ? 0 : Math.min(100, Math.round((earned / total) * 100));
  const passed = score >= quiz.passScore;

  const attempt = await prisma.quizAttempt.create({
    data: {
      quizId: quiz.id,
      userId: input.userId,
      score,
      passed,
      answers: input.answers,
    },
  });

  return {
    attempt,
    score,
    passed,
    attemptsUsed: used + 1,
    maxAttempts: quiz.maxAttempts,
  };
}
