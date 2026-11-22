import { describe, it, expect, vi, beforeEach } from "vitest";

const getCurrentUser = vi.fn();
const findQuizById = vi.fn();
const findLessonById = vi.fn();
const findEnrollment = vi.fn();
const findOpenAttempt = vi.fn();
const submitAttempt = vi.fn();
const saveAttemptAnswers = vi.fn();
const markLessonComplete = vi.fn();
const recomputeEnrollmentProgress = vi.fn();
const isSameOriginRequest = vi.fn((_req?: Request) => true);
const checkRateLimit = vi.fn();

vi.mock("@/lib/auth/session", () => ({ getCurrentUser: () => getCurrentUser() }));
vi.mock("@/lib/db/repository", () => ({
  repository: {
    findQuizById: (id: string) => findQuizById(id),
    findLessonById: (id: string) => findLessonById(id),
    findEnrollment: (u: string, c: string) => findEnrollment(u, c),
    findOpenAttempt: (q: string, u: string) => findOpenAttempt(q, u),
    submitAttempt: (input: unknown) => submitAttempt(input),
    saveAttemptAnswers: (input: unknown) => saveAttemptAnswers(input),
    markLessonComplete: (input: unknown) => markLessonComplete(input),
    recomputeEnrollmentProgress: (u: string, c: string) =>
      recomputeEnrollmentProgress(u, c),
  },
}));
vi.mock("@/lib/csrf", () => ({
  isSameOriginRequest: (req: Request) => isSameOriginRequest(req),
  csrfRejectedResponse: () => new Response(JSON.stringify({ error: "csrf" }), { status: 403 }),
}));
vi.mock("@/lib/rate-limit", () => ({
  checkRateLimit: (id: string, config?: unknown) => checkRateLimit(id, config),
  getClientIdentifier: () => "client-1",
  RATE_LIMIT_PRESETS: {
    AUTH: { windowMs: 60_000, max: 5, burst: 2, burstWindowMs: 10_000 },
    API: { windowMs: 60_000, max: 20, burst: 5, burstWindowMs: 5_000 },
    READ: { windowMs: 60_000, max: 60, burst: 10, burstWindowMs: 2_000 },
    SENSITIVE: { windowMs: 120_000, max: 3, burst: 1, burstWindowMs: 30_000 },
  },
  tooManyRequestsResponse: (r: number) =>
    new Response(JSON.stringify({ error: "rate", retryAfter: r }), { status: 429 }),
}));

import { POST, PATCH } from "../[id]/attempt/route";

const student = { id: "u-1", role: "STUDENT" as const };
const ctx = { params: Promise.resolve({ id: "quiz-1" }) };

function makeReq(body: unknown, method = "POST") {
  return new Request("https://baseerno.ir/api/quizzes/quiz-1/attempt", {
    method,
    headers: {
      "content-type": "application/json",
      origin: "https://baseerno.ir",
      "x-forwarded-for": "1.2.3.4",
    },
    body: JSON.stringify(body),
  });
}

describe("POST /api/quizzes/[id]/attempt", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    isSameOriginRequest.mockReturnValue(true);
    checkRateLimit.mockReturnValue({ success: true, remaining: 2, resetAt: Date.now() + 60_000 });
    getCurrentUser.mockResolvedValue(student);
    findQuizById.mockResolvedValue({
      id: "quiz-1",
      lessonId: "l-1",
      courseId: "c-1",
      maxAttempts: 3,
    });
    findLessonById.mockResolvedValue({ id: "l-1", courseId: "c-1" });
    findEnrollment.mockResolvedValue({ id: "e-1", userId: "u-1", courseId: "c-1" });
    findOpenAttempt.mockResolvedValue({ id: "a-open", startedAt: new Date() });
    markLessonComplete.mockResolvedValue({ id: "p-1" });
    recomputeEnrollmentProgress.mockResolvedValue({ progress: 60, justCompleted: false });
  });

  it("returns 401 without a session", async () => {
    getCurrentUser.mockResolvedValue(null);
    const res = await POST(makeReq({ answers: [1, 0] }), ctx);
    expect(res.status).toBe(401);
  });

  it("returns 403 when not enrolled", async () => {
    findEnrollment.mockResolvedValue(null);
    const res = await POST(makeReq({ answers: [1, 0] }), ctx);
    expect(res.status).toBe(403);
  });

  it("auto-completes the lesson when the attempt passes", async () => {
    submitAttempt.mockResolvedValue({
      attempt: { id: "a-1" },
      score: 85,
      passed: true,
      pendingReview: false,
      attemptsUsed: 1,
      maxAttempts: 3,
    });
    const res = await POST(makeReq({ answers: [1, 0] }), ctx);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.passed).toBe(true);
    expect(markLessonComplete).toHaveBeenCalledWith({
      userId: "u-1",
      lessonId: "l-1",
      courseId: "c-1",
    });
  });

  it("does NOT complete the lesson when the attempt fails", async () => {
    submitAttempt.mockResolvedValue({
      attempt: { id: "a-1" },
      score: 40,
      passed: false,
      pendingReview: false,
      attemptsUsed: 1,
      maxAttempts: 3,
    });
    const res = await POST(makeReq({ answers: [1, 0] }), ctx);
    expect(res.status).toBe(200);
    expect(markLessonComplete).not.toHaveBeenCalled();
  });

  it("accepts written answers for short-answer questions (B-01)", async () => {
    submitAttempt.mockResolvedValue({
      attempt: { id: "a-1" },
      score: 50,
      passed: false,
      pendingReview: true,
      attemptsUsed: 1,
      maxAttempts: 3,
    });
    const res = await POST(makeReq({ answers: [1, "پاسخ تشریحی من"] }), ctx);
    expect(res.status).toBe(200);
    expect(submitAttempt).toHaveBeenCalledWith(
      expect.objectContaining({ answers: [1, "پاسخ تشریحی من"] }),
    );
    const body = await res.json();
    expect(body.pendingReview).toBe(true);
    // A pending review must never be treated as a pass.
    expect(markLessonComplete).not.toHaveBeenCalled();
  });

  it("passes the open attempt to the grader so the server clock applies", async () => {
    submitAttempt.mockResolvedValue({
      attempt: { id: "a-1" },
      score: 100,
      passed: true,
      pendingReview: false,
      attemptsUsed: 1,
      maxAttempts: 3,
    });
    await POST(makeReq({ answers: [1, 0] }), ctx);
    expect(submitAttempt).toHaveBeenCalledWith(
      expect.objectContaining({ openAttempt: { id: "a-open", startedAt: expect.any(Date) } }),
    );
  });

  it("maps MAX_ATTEMPTS to a 403", async () => {
    submitAttempt.mockRejectedValue(new Error("MAX_ATTEMPTS"));
    const res = await POST(makeReq({ answers: [1, 0] }), ctx);
    expect(res.status).toBe(403);
  });

  it("maps BAD_ANSWERS to a 422", async () => {
    submitAttempt.mockRejectedValue(new Error("BAD_ANSWERS"));
    const res = await POST(makeReq({ answers: [1, 0] }), ctx);
    expect(res.status).toBe(422);
  });

  it("maps ATTEMPT_NOT_STARTED / TIME_EXPIRED to 409", async () => {
    submitAttempt.mockRejectedValue(new Error("ATTEMPT_NOT_STARTED"));
    expect((await POST(makeReq({ answers: [1, 0] }), ctx)).status).toBe(409);

    submitAttempt.mockRejectedValue(new Error("TIME_EXPIRED"));
    expect((await POST(makeReq({ answers: [1, 0] }), ctx)).status).toBe(409);
  });
});

describe("PATCH /api/quizzes/[id]/attempt (draft autosave, B-11)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    isSameOriginRequest.mockReturnValue(true);
    checkRateLimit.mockReturnValue({ success: true, remaining: 5, resetAt: Date.now() + 60_000 });
    getCurrentUser.mockResolvedValue(student);
  });

  it("persists the current answers on the open attempt", async () => {
    saveAttemptAnswers.mockResolvedValue(true);
    const res = await PATCH(makeReq({ answers: [1, "", 0] }, "PATCH"), ctx);
    expect(res.status).toBe(200);
    expect(saveAttemptAnswers).toHaveBeenCalledWith({
      quizId: "quiz-1",
      userId: "u-1",
      answers: [1, "", 0],
    });
  });

  it("returns 409 when there is no open attempt", async () => {
    saveAttemptAnswers.mockRejectedValue(new Error("NO_OPEN_ATTEMPT"));
    const res = await PATCH(makeReq({ answers: [1] }, "PATCH"), ctx);
    expect(res.status).toBe(409);
  });

  it("rejects unauthenticated and cross-origin drafts", async () => {
    getCurrentUser.mockResolvedValue(null);
    expect((await PATCH(makeReq({ answers: [1] }, "PATCH"), ctx)).status).toBe(401);

    getCurrentUser.mockResolvedValue(student);
    isSameOriginRequest.mockReturnValue(false);
    expect((await PATCH(makeReq({ answers: [1] }, "PATCH"), ctx)).status).toBe(403);
  });
});
