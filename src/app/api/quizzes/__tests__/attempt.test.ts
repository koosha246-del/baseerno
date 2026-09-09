import { describe, it, expect, vi, beforeEach } from "vitest";

const getCurrentUser = vi.fn();
const findQuizById = vi.fn();
const findLessonById = vi.fn();
const findEnrollment = vi.fn();
const submitAttempt = vi.fn();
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
    submitAttempt: (input: unknown) => submitAttempt(input),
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

import { POST } from "../[id]/attempt/route";

const student = { id: "u-1", role: "STUDENT" as const };
const ctx = { params: Promise.resolve({ id: "quiz-1" }) };

function makeReq(body: unknown) {
  return new Request("https://baseerno.ir/api/quizzes/quiz-1/attempt", {
    method: "POST",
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
      attemptsUsed: 1,
      maxAttempts: 3,
    });
    const res = await POST(makeReq({ answers: [1, 0] }), ctx);
    expect(res.status).toBe(200);
    expect(markLessonComplete).not.toHaveBeenCalled();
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
});
