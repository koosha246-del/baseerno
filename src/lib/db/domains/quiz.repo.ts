/**
 * Quiz domain — one quiz per lesson (MVP), server-side grading, attempt
 * limits, and manual review for written answers.
 *
 * Grading contract:
 *  - `multiple_choice` / `true_false` are auto-graded against `correctIndex`.
 *  - `short_answer` is NEVER auto-graded: a quiz containing one is submitted
 *    as PENDING_REVIEW and the stored score is provisional. A teacher awards
 *    points per question (reviewAttempt); only then is the final score and
 *    pass/fail written.
 *  - Final score = (auto points + manual points) / all question points.
 *    Short-answer points are therefore part of the denominator, which fixes
 *    the old bug where they were counted in the total but never earnable.
 *
 * Answers are stored per question in sortOrder: a number index for choice
 * questions (-1 = unanswered, e.g. auto-submit at timeout) or the written
 * string for short answers.
 */
import { prisma, prismaRaw } from "../prisma-client";

export type QuizAnswer = number | string;
export type ReviewStatus = "AUTO" | "PENDING_REVIEW" | "REVIEWED";

interface QuestionLike {
  id: string;
  type: string;
  options: string[];
  correctIndex: number;
  points: number;
}

function isManualQuestion(q: { type: string }): boolean {
  return q.type === "short_answer";
}

export interface QuizQuestionInput {
  text: string;
  type?: "multiple_choice" | "true_false" | "short_answer";
  options?: string[];
  correctIndex?: number;
  /** Sample/accepted answer for short_answer — shown to the reviewing teacher. */
  correctText?: string;
  points?: number;
}

/** Question reads must exclude soft-deleted rows explicitly: nested
 *  `include`s are not covered by the soft-delete extension. */
const ACTIVE_QUESTIONS = {
  where: { deletedAt: null },
  orderBy: { sortOrder: "asc" as const },
};

export async function findQuizById(id: string) {
  return prisma.quiz.findFirst({
    where: { id },
    include: { questions: ACTIVE_QUESTIONS },
  });
}

/** Quiz attached to a lesson (with ordered questions), if any. */
export async function findQuizByLessonId(lessonId: string) {
  return prisma.quiz.findFirst({
    where: { lessonId },
    include: { questions: ACTIVE_QUESTIONS },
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

function questionRows(input: QuizQuestionInput[]) {
  return input.map((q, i) => ({
    text: q.text,
    type: q.type ?? "multiple_choice",
    options: q.options ?? [],
    correctIndex: q.correctIndex ?? 0,
    correctText: q.correctText ?? null,
    points: q.points ?? 1,
    sortOrder: i + 1,
  }));
}

/**
 * Create a quiz for a lesson.
 *
 * `Quiz.lessonId` is unique at the DB level, but `deleteQuiz` is a SOFT
 * delete — so after deleting a quiz, creating a new one used to hit a
 * unique-constraint error (B-06). Instead we revive the trashed row and
 * attach a fresh question set; attempt history is preserved.
 */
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

  const data = {
    courseId: input.courseId,
    title: input.title,
    timeLimitMinutes: input.timeLimitMinutes ?? null,
    maxAttempts: input.maxAttempts ?? 3,
    passScore: input.passScore ?? 70,
  };

  // prismaRaw sees soft-deleted rows; the extended client deliberately hides them.
  const trashed = await prismaRaw.quiz.findFirst({
    where: { lessonId: input.lessonId, deletedAt: { not: null } },
    orderBy: { deletedAt: "desc" },
  });

  if (trashed) {
    return prisma.quiz.update({
      where: { id: trashed.id },
      data: {
        ...data,
        deletedAt: null,
        questions: { create: questionRows(input.questions) },
      },
      include: { questions: ACTIVE_QUESTIONS },
    });
  }

  return prisma.quiz.create({
    data: {
      lessonId: input.lessonId,
      ...data,
      questions: { create: questionRows(input.questions) },
    },
    include: { questions: ACTIVE_QUESTIONS },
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

/**
 * Number of *completed* attempts. Open (in-progress) attempts don't count
 * against the limit — otherwise merely loading the quiz would consume a try.
 */
export async function countAttempts(quizId: string, userId: string): Promise<number> {
  return prisma.quizAttempt.count({
    where: { quizId, userId, submittedAt: { not: null } },
  });
}

/**
 * Open (un-submitted) attempt for this quiz+user — the server-side clock.
 * Created on the first GET of the quiz payload so the time limit survives a
 * client refresh, and so draft answers have a place to live (B-11).
 */
export async function findOpenAttempt(quizId: string, userId: string) {
  return prisma.quizAttempt.findFirst({
    where: { quizId, userId, submittedAt: null },
    orderBy: { createdAt: "desc" },
  });
}

/** Open an attempt (lazily) — returns the authoritative startedAt. */
export async function openAttempt(quizId: string, userId: string) {
  const existing = await findOpenAttempt(quizId, userId);
  if (existing) return existing;
  return prisma.quizAttempt.create({
    data: {
      quizId,
      userId,
      score: 0,
      passed: false,
      answers: [],
      reviewStatus: "AUTO",
      startedAt: new Date(),
    },
  });
}

/**
 * Close an open attempt whose server deadline (plus the 10s submit grace)
 * has passed, so a student who abandons the tab cannot keep an attempt open
 * forever and is not blocked from a new try when attempts remain.
 */
export async function expireStaleAttempt(
  quizId: string,
  userId: string,
  timeLimitMinutes: number | null,
): Promise<boolean> {
  if (!timeLimitMinutes) return false;
  const open = await findOpenAttempt(quizId, userId);
  if (!open) return false;
  const deadline = open.startedAt.getTime() + timeLimitMinutes * 60_000;
  if (Date.now() <= deadline + 10_000) return false;
  await prisma.quizAttempt.update({
    where: { id: open.id },
    data: { submittedAt: new Date(), score: 0, passed: false },
  });
  return true;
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

function assertAnswers(questions: QuestionLike[], answers: unknown): asserts answers is QuizAnswer[] {
  if (!Array.isArray(answers) || answers.length !== questions.length) {
    throw new Error("BAD_ANSWERS");
  }
  questions.forEach((q, i) => {
    const a = answers[i];
    if (isManualQuestion(q)) {
      if (typeof a !== "string" || a.length > 4000) throw new Error("BAD_ANSWERS");
      return;
    }
    if (typeof a !== "number" || !Number.isInteger(a)) throw new Error("BAD_ANSWERS");
    // -1 is a legitimate "unanswered" value (auto-submit on timeout).
    if (a < -1 || (q.options.length > 0 && a >= q.options.length) || a > 50) {
      throw new Error("BAD_ANSWERS");
    }
  });
}

function gradeChoiceQuestions(questions: QuestionLike[], answers: QuizAnswer[]) {
  let earned = 0;
  let autoTotal = 0;
  let total = 0;
  questions.forEach((q, i) => {
    total += q.points;
    if (isManualQuestion(q)) return;
    autoTotal += q.points;
    if (answers[i] === q.correctIndex) earned += q.points;
  });
  return { earned, autoTotal, total };
}

/**
 * Grade an attempt server-side and persist it.
 *
 * Time-limit enforcement: for a timed quiz the caller must supply the open
 * attempt (created by GET /api/lessons/[id]/quiz). Elapsed time is measured
 * from the server-recorded startedAt. Submitting more than 10s past the
 * deadline is rejected with TIME_EXPIRED; a timed quiz with no open attempt
 * is rejected with ATTEMPT_NOT_STARTED (a direct POST cannot mint unlimited
 * time).
 *
 * Quizzes containing short answers are stored as PENDING_REVIEW with a
 * provisional score and passed=false (B-01/B-03).
 *
 * Throws QUIZ_NOT_FOUND / MAX_ATTEMPTS / BAD_ANSWERS / TIME_EXPIRED /
 * ATTEMPT_NOT_STARTED.
 */
export async function submitAttempt(input: {
  quizId: string;
  userId: string;
  answers: QuizAnswer[];
  /** The open attempt record (required when the quiz is timed). */
  openAttempt?: { id: string; startedAt: Date } | null;
}) {
  const quiz = await prisma.quiz.findFirst({
    where: { id: input.quizId },
    include: { questions: ACTIVE_QUESTIONS },
  });
  if (!quiz) throw new Error("QUIZ_NOT_FOUND");

  const used = await countAttempts(quiz.id, input.userId);
  if (used >= quiz.maxAttempts) throw new Error("MAX_ATTEMPTS");

  assertAnswers(quiz.questions, input.answers);

  if (quiz.timeLimitMinutes) {
    if (!input.openAttempt) throw new Error("ATTEMPT_NOT_STARTED");
    const deadline =
      input.openAttempt.startedAt.getTime() + quiz.timeLimitMinutes * 60_000;
    if (Date.now() > deadline + 10_000) throw new Error("TIME_EXPIRED");
  }

  const { earned, total } = gradeChoiceQuestions(quiz.questions, input.answers);
  const hasManual = quiz.questions.some(isManualQuestion);
  const score = total === 0 ? 0 : Math.min(100, Math.round((earned / total) * 100));
  // A pending review can never pass yet: the final score is not known.
  const passed = hasManual ? false : score >= quiz.passScore;
  const reviewStatus: ReviewStatus = hasManual ? "PENDING_REVIEW" : "AUTO";

  const attempt = input.openAttempt
    ? await prisma.quizAttempt.update({
        where: { id: input.openAttempt.id },
        data: {
          score,
          passed,
          answers: input.answers,
          reviewStatus,
          submittedAt: new Date(),
        },
      })
    : await prisma.quizAttempt.create({
        data: {
          quizId: quiz.id,
          userId: input.userId,
          score,
          passed,
          answers: input.answers,
          reviewStatus,
          startedAt: new Date(),
          submittedAt: new Date(),
        },
      });

  return {
    attempt,
    score,
    passed,
    pendingReview: hasManual,
    attemptsUsed: used + 1,
    maxAttempts: quiz.maxAttempts,
  };
}

/**
 * Persist draft answers on the open attempt (B-11).
 * Only the attempt's owner and only while it is still open.
 * Throws QUIZ_NOT_FOUND / NO_OPEN_ATTEMPT / BAD_ANSWERS.
 */
export async function saveAttemptAnswers(input: {
  quizId: string;
  userId: string;
  answers: QuizAnswer[];
}) {
  const quiz = await prisma.quiz.findFirst({
    where: { id: input.quizId },
    include: { questions: ACTIVE_QUESTIONS },
  });
  if (!quiz) throw new Error("QUIZ_NOT_FOUND");

  const open = await findOpenAttempt(quiz.id, input.userId);
  if (!open) throw new Error("NO_OPEN_ATTEMPT");

  assertAnswers(quiz.questions, input.answers);
  await prisma.quizAttempt.update({
    where: { id: open.id },
    data: { answers: input.answers },
  });
  return true;
}

/** Latest submitted attempt summary — drives the result view after refresh. */
export async function lastAttemptSummary(quizId: string, userId: string) {
  const attempt = await prisma.quizAttempt.findFirst({
    where: { quizId, userId, submittedAt: { not: null } },
    orderBy: { submittedAt: "desc" },
  });
  if (!attempt) return null;
  return {
    score: attempt.score,
    passed: attempt.passed,
    pendingReview: attempt.reviewStatus === "PENDING_REVIEW",
    reviewStatus: attempt.reviewStatus,
    submittedAt: attempt.submittedAt,
    reviewedAt: attempt.reviewedAt,
  };
}

/** Attempt + full quiz for the review screen. */
export async function findAttemptForReview(id: string) {
  return prisma.quizAttempt.findFirst({
    where: { id, submittedAt: { not: null } },
    include: {
      user: { select: { id: true, name: true } },
      quiz: {
        include: {
          questions: ACTIVE_QUESTIONS,
          lesson: { select: { id: true, title: true } },
        },
      },
    },
  });
}

/**
 * Award manual points and finalize a PENDING_REVIEW attempt.
 *
 * Authorization: the course mentor, or an admin (role passed by the route).
 * `scores` must cover every short-answer question exactly once.
 *
 * Throws ATTEMPT_NOT_FOUND / NOT_PENDING_REVIEW / FORBIDDEN /
 * BAD_MANUAL_SCORES / QUIZ_NOT_FOUND.
 */
export async function reviewAttempt(input: {
  attemptId: string;
  reviewerId: string;
  reviewerRole: "TEACHER" | "ADMIN";
  scores: Array<{ questionId: string; points: number }>;
}) {
  const attempt = await prisma.quizAttempt.findFirst({
    where: { id: input.attemptId, submittedAt: { not: null } },
    include: {
      quiz: { include: { questions: ACTIVE_QUESTIONS } },
    },
  });
  if (!attempt) throw new Error("ATTEMPT_NOT_FOUND");
  if (attempt.reviewStatus !== "PENDING_REVIEW") throw new Error("NOT_PENDING_REVIEW");

  const quiz = attempt.quiz;
  const course = await prisma.course.findFirst({
    where: { id: quiz.courseId },
    select: { id: true, title: true, mentorId: true },
  });
  if (!course) throw new Error("QUIZ_NOT_FOUND");
  if (input.reviewerRole !== "ADMIN" && course.mentorId !== input.reviewerId) {
    throw new Error("FORBIDDEN");
  }

  const manualQuestions = quiz.questions.filter(isManualQuestion);
  const byId = new Map(manualQuestions.map((q) => [q.id, q]));
  const seen = new Set<string>();
  const manualPoints: Record<string, number> = {};

  for (const row of input.scores) {
    const question = byId.get(row.questionId);
    if (!question || seen.has(row.questionId)) throw new Error("BAD_MANUAL_SCORES");
    if (
      typeof row.points !== "number" ||
      !Number.isInteger(row.points) ||
      row.points < 0 ||
      row.points > question.points
    ) {
      throw new Error("BAD_MANUAL_SCORES");
    }
    seen.add(row.questionId);
    manualPoints[row.questionId] = row.points;
  }
  if (seen.size !== manualQuestions.length) throw new Error("BAD_MANUAL_SCORES");

  const answers = Array.isArray(attempt.answers)
    ? (attempt.answers as QuizAnswer[])
    : [];
  const { earned, total } = gradeChoiceQuestions(quiz.questions, answers);
  const manualEarned = Object.values(manualPoints).reduce((sum, p) => sum + p, 0);
  const score =
    total === 0 ? 0 : Math.min(100, Math.round(((earned + manualEarned) / total) * 100));
  const passed = score >= quiz.passScore;

  const updated = await prisma.quizAttempt.update({
    where: { id: attempt.id },
    data: {
      score,
      passed,
      reviewStatus: "REVIEWED",
      manualPoints,
      reviewedAt: new Date(),
      reviewedById: input.reviewerId,
    },
  });

  return {
    attempt: updated,
    score,
    passed,
    quizId: quiz.id,
    courseId: course.id,
    courseTitle: course.title,
    userId: attempt.userId,
  };
}

/**
 * Attempts waiting for manual grading. Teachers see only their own courses;
 * an admin (no teacherId) sees every pending attempt.
 */
export async function listPendingReviewAttempts(teacherId?: string) {
  const where = teacherId
    ? {
        reviewStatus: "PENDING_REVIEW",
        submittedAt: { not: null },
        // Quiz has no direct Course relation — ownership flows through Lesson.
        quiz: { is: { lesson: { is: { course: { is: { mentorId: teacherId } } } } } },
      }
    : { reviewStatus: "PENDING_REVIEW", submittedAt: { not: null } };

  return prisma.quizAttempt.findMany({
    where,
    orderBy: { submittedAt: "desc" },
    take: 50,
    include: {
      user: { select: { id: true, name: true } },
      quiz: {
        include: {
          questions: ACTIVE_QUESTIONS,
          lesson: { select: { id: true, title: true } },
        },
      },
    },
  });
}
