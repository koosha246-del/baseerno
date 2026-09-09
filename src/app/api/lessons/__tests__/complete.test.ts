import { describe, it, expect, vi, beforeEach } from "vitest";

// ─── Module mocks (must come before importing the route) ───────────────
const getCurrentUser = vi.fn();
const findLessonById = vi.fn();
const findEnrollment = vi.fn();
const markLessonComplete = vi.fn();
const recomputeEnrollmentProgress = vi.fn();
const findCourseById = vi.fn();
const isLessonLocked = vi.fn();
const findQuizByLessonId = vi.fn();
const hasPassedQuiz = vi.fn();
const issueCertificate = vi.fn();
const publish = vi.fn();
const isSameOriginRequest = vi.fn((_req?: Request) => true);
const checkRateLimit = vi.fn();
const getClientIdentifier = vi.fn(() => "client-1");

vi.mock("@/lib/auth/session", () => ({
  getCurrentUser: () => getCurrentUser(),
}));

vi.mock("@/lib/db/repository", () => ({
  repository: {
    findLessonById: (id: string) => findLessonById(id),
    findEnrollment: (userId: string, courseId: string) => findEnrollment(userId, courseId),
    markLessonComplete: (input: unknown) => markLessonComplete(input),
    recomputeEnrollmentProgress: (userId: string, courseId: string) =>
      recomputeEnrollmentProgress(userId, courseId),
    findCourseById: (id: string) => findCourseById(id),
    isLessonLocked: (input: unknown) => isLessonLocked(input),
    findQuizByLessonId: (id: string) => findQuizByLessonId(id),
    hasPassedQuiz: (quizId: string, userId: string) => hasPassedQuiz(quizId, userId),
    issueCertificate: (input: unknown) => issueCertificate(input),
  },
}));

vi.mock("@/lib/events", () => ({
  publish: (event: unknown) => publish(event),
}));

vi.mock("@/lib/csrf", () => ({
  isSameOriginRequest: (req: Request) => isSameOriginRequest(req),
  csrfRejectedResponse: () =>
    new Response(JSON.stringify({ error: "csrf" }), { status: 403 }),
}));

vi.mock("@/lib/rate-limit", () => ({
  checkRateLimit: (id: string, config?: unknown) => checkRateLimit(id, config),
  getClientIdentifier: () => getClientIdentifier(),
  RATE_LIMIT_PRESETS: {
    AUTH: { windowMs: 60_000, max: 5, burst: 2, burstWindowMs: 10_000 },
    API: { windowMs: 60_000, max: 20, burst: 5, burstWindowMs: 5_000 },
    READ: { windowMs: 60_000, max: 60, burst: 10, burstWindowMs: 2_000 },
    SENSITIVE: { windowMs: 120_000, max: 3, burst: 1, burstWindowMs: 30_000 },
  },
  tooManyRequestsResponse: (retryAfter: number) =>
    new Response(JSON.stringify({ error: "rate", retryAfter }), {
      status: 429,
      headers: { "Retry-After": String(retryAfter) },
    }),
}));

import { POST } from "../[id]/complete/route";

const student = { id: "u-1", name: "Ali", email: "a@b.com", role: "STUDENT" as const };

function makeReq(body: unknown, origin = "https://baseerno.ir") {
  return new Request("https://baseerno.ir/api/lessons/l-1/complete", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      origin,
      "x-forwarded-for": "127.0.0.1",
    },
    body: JSON.stringify(body),
  });
}

const ctx = { params: Promise.resolve({ id: "l-1" }) };

describe("POST /api/lessons/[id]/complete", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    isSameOriginRequest.mockReturnValue(true);
    checkRateLimit.mockReturnValue({
      success: true,
      remaining: 19,
      resetAt: Date.now() + 60_000,
    });
    getCurrentUser.mockResolvedValue(student);
    findLessonById.mockResolvedValue({ id: "l-1", courseId: "c-1", published: true });
    findEnrollment.mockResolvedValue({ id: "e-1", userId: "u-1", courseId: "c-1", progress: 0 });
    markLessonComplete.mockResolvedValue({ id: "p-1" });
    recomputeEnrollmentProgress.mockResolvedValue({ progress: 50, justCompleted: false });
    isLessonLocked.mockResolvedValue(false);
    findQuizByLessonId.mockResolvedValue(null);
    hasPassedQuiz.mockResolvedValue(false);
    issueCertificate.mockResolvedValue({ certificateNumber: "CERT-1-ABCDEF" });
    publish.mockResolvedValue(undefined);
  });

  it("returns 403 on cross-origin requests", async () => {
    isSameOriginRequest.mockReturnValue(false);
    const res = await POST(makeReq({ courseId: "c-1" }), ctx);
    expect(res.status).toBe(403);
  });

  it("returns 401 when not authenticated", async () => {
    getCurrentUser.mockResolvedValue(null);
    const res = await POST(makeReq({ courseId: "c-1" }), ctx);
    expect(res.status).toBe(401);
  });

  it("returns 400 on unparsable JSON body", async () => {
    const req = new Request("https://baseerno.ir/api/lessons/l-1/complete", {
      method: "POST",
      headers: { "content-type": "application/json", origin: "https://baseerno.ir" },
      body: "{bad",
    });
    const res = await POST(req, ctx);
    expect(res.status).toBe(400);
  });

  it("returns 422 when courseId is missing", async () => {
    const res = await POST(makeReq({}), ctx);
    expect(res.status).toBe(422);
  });

  it("returns 404 when the lesson does not exist", async () => {
    findLessonById.mockResolvedValue(null);
    const res = await POST(makeReq({ courseId: "c-1" }), ctx);
    expect(res.status).toBe(404);
    expect(markLessonComplete).not.toHaveBeenCalled();
  });

  it("returns 404 when the lesson belongs to a different course", async () => {
    const res = await POST(makeReq({ courseId: "c-other" }), ctx);
    expect(res.status).toBe(404);
    expect(markLessonComplete).not.toHaveBeenCalled();
  });

  it("returns 403 when the student is not enrolled", async () => {
    findEnrollment.mockResolvedValue(null);
    const res = await POST(makeReq({ courseId: "c-1" }), ctx);
    expect(res.status).toBe(403);
    expect(markLessonComplete).not.toHaveBeenCalled();
  });

  it("marks complete and returns the new progress", async () => {
    const res = await POST(makeReq({ courseId: "c-1" }), ctx);
    expect(res.status).toBe(200);
    expect(markLessonComplete).toHaveBeenCalledWith({
      userId: "u-1",
      lessonId: "l-1",
      courseId: "c-1",
    });
    const body = await res.json();
    expect(body).toEqual({
      ok: true,
      progress: 50,
      completed: false,
      certificateNumber: null,
    });
    expect(publish).not.toHaveBeenCalled();
  });

  it("publishes course:completed when the final lesson is done", async () => {
    recomputeEnrollmentProgress.mockResolvedValue({ progress: 100, justCompleted: true });
    findCourseById.mockResolvedValue({ id: "c-1", title: "دوره فن بیان" });
    const res = await POST(makeReq({ courseId: "c-1" }), ctx);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.completed).toBe(true);
    expect(publish).toHaveBeenCalledWith({
      type: "course:completed",
      userId: "u-1",
      courseId: "c-1",
      courseName: "دوره فن بیان",
    });
  });

  it("auto-issues the certificate and reports its number on completion", async () => {
    recomputeEnrollmentProgress.mockResolvedValue({ progress: 100, justCompleted: true });
    findCourseById.mockResolvedValue({ id: "c-1", title: "دوره فن بیان" });
    issueCertificate.mockResolvedValue({ certificateNumber: "CERT-42-ABCDE" });
    const res = await POST(makeReq({ courseId: "c-1" }), ctx);
    const body = await res.json();
    expect(body.certificateNumber).toBe("CERT-42-ABCDE");
    expect(issueCertificate).toHaveBeenCalledWith({
      userId: "u-1",
      courseId: "c-1",
      enrollmentId: "e-1",
    });
    expect(publish).toHaveBeenCalledWith(
      expect.objectContaining({ type: "certificate:issued" }),
    );
  });

  it("returns 403 when the lesson is sequentially locked", async () => {
    isLessonLocked.mockResolvedValue(true);
    const res = await POST(makeReq({ courseId: "c-1" }), ctx);
    expect(res.status).toBe(403);
    expect(markLessonComplete).not.toHaveBeenCalled();
  });

  it("returns 422 with quizId when the lesson has an unpassed quiz", async () => {
    findQuizByLessonId.mockResolvedValue({ id: "quiz-1" });
    hasPassedQuiz.mockResolvedValue(false);
    const res = await POST(makeReq({ courseId: "c-1" }), ctx);
    expect(res.status).toBe(422);
    const body = await res.json();
    expect(body.quizId).toBe("quiz-1");
    expect(markLessonComplete).not.toHaveBeenCalled();
  });

  it("marks a quiz lesson complete once the student has passed", async () => {
    findQuizByLessonId.mockResolvedValue({ id: "quiz-1" });
    hasPassedQuiz.mockResolvedValue(true);
    const res = await POST(makeReq({ courseId: "c-1" }), ctx);
    expect(res.status).toBe(200);
    expect(markLessonComplete).toHaveBeenCalled();
  });
});
