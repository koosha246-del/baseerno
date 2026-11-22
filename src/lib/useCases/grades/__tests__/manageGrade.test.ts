import { describe, it, expect, vi, beforeEach } from "vitest";

const findGradeById = vi.fn();
const findCourseById = vi.fn();
const updateGrade = vi.fn();
const softDeleteGrade = vi.fn();
const publish = vi.fn();
const policy = vi.hoisted(() => ({ adminPanel: true }));

vi.mock("@/lib/db/repository", () => ({
  repository: {
    findGradeById: (id: string) => findGradeById(id),
    findCourseById: (id: string) => findCourseById(id),
    updateGrade: (id: string, patch: unknown) => updateGrade(id, patch),
    softDeleteGrade: (id: string, teacherId?: string) => softDeleteGrade(id, teacherId),
  },
}));
vi.mock("@/lib/events", () => ({
  publish: (event: unknown) => publish(event),
}));
vi.mock("@/lib/phases", () => ({
  featureEnabled: (feature: string) => (feature === "adminPanel" ? policy.adminPanel : true),
}));

import {
  deleteGrade,
  updateGrade as updateGradeUseCase,
  updateGradeSchema,
} from "../manageGrade";

const grade = {
  id: "g-1",
  userId: "s-1",
  courseId: "c-1",
  score: 12,
  feedback: null,
  teacherId: "t-1",
};

describe("manageGrade use case (B-05/B-13)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    policy.adminPanel = true;
    findGradeById.mockResolvedValue(grade);
    findCourseById.mockResolvedValue({ id: "c-1", title: "دوره", mentorId: "t-1" });
    updateGrade.mockResolvedValue({ ...grade, score: 18, feedback: "بهتر شد" });
    softDeleteGrade.mockResolvedValue(true);
    publish.mockResolvedValue(undefined);
  });

  it("lets the recording teacher edit the score and publishes before/after", async () => {
    const result = await updateGradeUseCase(
      "g-1",
      { score: 18 },
      { actorId: "t-1", actorRole: "TEACHER" },
    );

    expect(result.ok).toBe(true);
    expect(updateGrade).toHaveBeenCalledWith("g-1", { score: 18 });
    expect(publish).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "grade:updated",
        gradeId: "g-1",
        previousScore: 12,
        score: 18,
        actorId: "t-1",
      }),
    );
  });

  it("rejects another teacher", async () => {
    const result = await updateGradeUseCase(
      "g-1",
      { score: 20 },
      { actorId: "other", actorRole: "TEACHER" },
    );
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.status).toBe(403);
    expect(updateGrade).not.toHaveBeenCalled();
  });

  it("rejects a teacher who no longer mentors the course", async () => {
    findCourseById.mockResolvedValue({ id: "c-1", title: "دوره", mentorId: "new-teacher" });
    const result = await updateGradeUseCase(
      "g-1",
      { score: 20 },
      { actorId: "t-1", actorRole: "TEACHER" },
    );
    expect(result.ok).toBe(false);
    expect(updateGrade).not.toHaveBeenCalled();
  });

  it("allows an admin only while the admin panel policy is enabled", async () => {
    const allowed = await updateGradeUseCase(
      "g-1",
      { score: 18 },
      { actorId: "admin-1", actorRole: "ADMIN" },
    );
    expect(allowed.ok).toBe(true);

    policy.adminPanel = false;
    const denied = await updateGradeUseCase(
      "g-1",
      { score: 19 },
      { actorId: "admin-1", actorRole: "ADMIN" },
    );
    expect(denied.ok).toBe(false);
    if (!denied.ok) expect(denied.status).toBe(403);
  });

  it("deletes (soft) the grade and publishes an audit event", async () => {
    const result = await deleteGrade("g-1", { actorId: "t-1", actorRole: "TEACHER" });

    expect(result.ok).toBe(true);
    expect(softDeleteGrade).toHaveBeenCalledWith("g-1", "t-1");
    expect(publish).toHaveBeenCalledWith(
      expect.objectContaining({ type: "grade:deleted", gradeId: "g-1", score: 12 }),
    );
  });

  it("returns 404 when the scoped delete found nothing", async () => {
    softDeleteGrade.mockResolvedValue(false);
    const result = await deleteGrade("g-1", { actorId: "t-1", actorRole: "TEACHER" });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.status).toBe(404);
  });

  it("validates that an edit carries at least one field", () => {
    expect(updateGradeSchema.safeParse({}).success).toBe(false);
    expect(updateGradeSchema.safeParse({ score: 21 }).success).toBe(false);
    expect(updateGradeSchema.safeParse({ feedback: "خوب" }).success).toBe(true);
  });
});
