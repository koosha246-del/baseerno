import { describe, it, expect, vi, beforeEach } from "vitest";

const getCurrentUser = vi.fn();
const findGradeById = vi.fn();
const findCourseById = vi.fn();
const updateGrade = vi.fn();
const softDeleteGrade = vi.fn();
const publish = vi.fn();
const isSameOriginRequest = vi.fn((_req?: Request) => true);
const checkRateLimit = vi.fn();
const policy = vi.hoisted(() => ({ adminPanel: true }));

vi.mock("@/lib/auth/session", () => ({ getCurrentUser: () => getCurrentUser() }));
vi.mock("@/lib/db/repository", () => ({
  repository: {
    findGradeById: (id: string) => findGradeById(id),
    findCourseById: (id: string) => findCourseById(id),
    updateGrade: (id: string, patch: unknown) => updateGrade(id, patch),
    softDeleteGrade: (id: string, teacherId?: string) => softDeleteGrade(id, teacherId),
  },
}));
vi.mock("@/lib/events", () => ({ publish: (e: unknown) => publish(e) }));
vi.mock("@/lib/phases", () => ({
  featureEnabled: () => policy.adminPanel,
}));
vi.mock("@/lib/csrf", () => ({
  isSameOriginRequest: (req: Request) => isSameOriginRequest(req),
  csrfRejectedResponse: () => new Response(JSON.stringify({ error: "csrf" }), { status: 403 }),
}));
vi.mock("@/lib/rate-limit", () => ({
  checkRateLimit: (id: string, config?: unknown) => checkRateLimit(id, config),
  getClientIdentifier: () => "client-1",
  RATE_LIMIT_PRESETS: {
    API: { windowMs: 60_000, max: 20, burst: 5, burstWindowMs: 5_000 },
    SENSITIVE: { windowMs: 120_000, max: 3, burst: 1, burstWindowMs: 30_000 },
  },
  tooManyRequestsResponse: (r: number) =>
    new Response(JSON.stringify({ error: "rate", retryAfter: r }), { status: 429 }),
}));

import { PATCH, DELETE } from "../[id]/route";

const ctx = { params: Promise.resolve({ id: "g-1" }) };
const grade = {
  id: "g-1",
  userId: "s-1",
  courseId: "c-1",
  score: 12,
  feedback: null,
  teacherId: "t-1",
};

function req(method: string, body?: unknown) {
  return new Request("https://baseerno.ir/api/grades/g-1", {
    method,
    headers: { "content-type": "application/json", origin: "https://baseerno.ir" },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
}

describe("/api/grades/[id]", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    policy.adminPanel = true;
    isSameOriginRequest.mockReturnValue(true);
    checkRateLimit.mockReturnValue({ success: true, remaining: 3, resetAt: Date.now() + 60_000 });
    getCurrentUser.mockResolvedValue({ id: "t-1", role: "TEACHER" });
    findGradeById.mockResolvedValue(grade);
    findCourseById.mockResolvedValue({ id: "c-1", title: "دوره", mentorId: "t-1" });
    updateGrade.mockResolvedValue({ ...grade, score: 17 });
    softDeleteGrade.mockResolvedValue(true);
    publish.mockResolvedValue(undefined);
  });

  it("rejects cross-origin mutations", async () => {
    isSameOriginRequest.mockReturnValue(false);
    expect((await PATCH(req("PATCH", { score: 17 }), ctx)).status).toBe(403);
    expect((await DELETE(req("DELETE"), ctx)).status).toBe(403);
  });

  it("rejects students", async () => {
    getCurrentUser.mockResolvedValue({ id: "s-1", role: "STUDENT" });
    expect((await PATCH(req("PATCH", { score: 17 }), ctx)).status).toBe(403);
  });

  it("updates a grade for its teacher", async () => {
    const res = await PATCH(req("PATCH", { score: 17, feedback: "خوب" }), ctx);
    expect(res.status).toBe(200);
    expect(updateGrade).toHaveBeenCalledWith("g-1", { score: 17, feedback: "خوب" });
    const body = await res.json();
    expect(body.grade.score).toBe(17);
  });

  it("returns 422 for an empty or invalid patch", async () => {
    expect((await PATCH(req("PATCH", {}), ctx)).status).toBe(422);
    expect((await PATCH(req("PATCH", { score: 25 }), ctx)).status).toBe(422);
  });

  it("returns 403 when another teacher edits", async () => {
    getCurrentUser.mockResolvedValue({ id: "t-2", role: "TEACHER" });
    expect((await PATCH(req("PATCH", { score: 17 }), ctx)).status).toBe(403);
  });

  it("respects the admin policy for delete", async () => {
    getCurrentUser.mockResolvedValue({ id: "admin-1", role: "ADMIN" });
    expect((await DELETE(req("DELETE"), ctx)).status).toBe(200);

    policy.adminPanel = false;
    findGradeById.mockResolvedValue(grade);
    expect((await DELETE(req("DELETE"), ctx)).status).toBe(403);
  });

  it("deletes for the owning teacher", async () => {
    const res = await DELETE(req("DELETE"), ctx);
    expect(res.status).toBe(200);
    expect(softDeleteGrade).toHaveBeenCalledWith("g-1", "t-1");
    expect(publish).toHaveBeenCalledWith(
      expect.objectContaining({ type: "grade:deleted" }),
    );
  });
});
