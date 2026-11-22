import { describe, it, expect, vi, beforeEach } from "vitest";

const findSafeUserById = vi.fn();
const findCourseById = vi.fn();
const createStudentReportRepo = vi.fn();
const findStudentReportById = vi.fn();
const softDeleteStudentReport = vi.fn();
const withdrawStudentReport = vi.fn();
const canAccessStudentCard = vi.fn();
const publish = vi.fn();

vi.mock("@/lib/db/repository", () => ({
  repository: {
    findSafeUserById: (id: string) => findSafeUserById(id),
    findCourseById: (id: string) => findCourseById(id),
    createStudentReport: (input: unknown) => createStudentReportRepo(input),
    findStudentReportById: (id: string) => findStudentReportById(id),
    softDeleteStudentReport: (id: string) => softDeleteStudentReport(id),
    withdrawStudentReport: (id: string) => withdrawStudentReport(id),
  },
}));
vi.mock("@/lib/useCases/reportCards/access", () => ({
  canAccessStudentCard: (actor: unknown, studentId: string) =>
    canAccessStudentCard(actor, studentId),
}));
vi.mock("@/lib/events", () => ({
  publish: (event: unknown) => publish(event),
}));

import {
  createStudentReport as createStudentReportUseCase,
  deleteStudentReport,
} from "../studentReport";

const input = {
  studentId: "s-1",
  title: "گزارش ترم",
  periodStart: "2026-09-01",
  periodEnd: "2026-10-01",
  summary: "پیشرفت خوبی داشت.",
};

describe("createStudentReport access (B-04)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    findSafeUserById.mockResolvedValue({
      id: "s-1",
      name: "دانش‌آموز",
      // NOT assigned via User.teacherId — the old check rejected this case.
      teacherId: null,
    });
    canAccessStudentCard.mockResolvedValue(true);
    createStudentReportRepo.mockResolvedValue({
      id: "r-1",
      studentId: "s-1",
      title: "گزارش ترم",
      status: "DRAFT",
    });
    publish.mockResolvedValue(undefined);
  });

  it("allows a teacher whose course the student is enrolled in", async () => {
    const result = await createStudentReportUseCase(input, { teacherId: "t-1" });
    expect(result.ok).toBe(true);
    expect(canAccessStudentCard).toHaveBeenCalledWith(
      { id: "t-1", role: "TEACHER" },
      "s-1",
    );
  });

  it("rejects a teacher outside the student's roster", async () => {
    canAccessStudentCard.mockResolvedValue(false);
    const result = await createStudentReportUseCase(input, { teacherId: "t-2" });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.status).toBe(403);
    expect(createStudentReportRepo).not.toHaveBeenCalled();
  });

  it("rejects a course that does not belong to the teacher", async () => {
    findCourseById.mockResolvedValue({ id: "c-9", mentorId: "someone-else" });
    const result = await createStudentReportUseCase(
      { ...input, courseId: "c-9" },
      { teacherId: "t-1" },
    );
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.status).toBe(403);
    expect(createStudentReportRepo).not.toHaveBeenCalled();
  });

  it("returns 404 for an unknown student before any write", async () => {
    findSafeUserById.mockResolvedValue(null);
    const result = await createStudentReportUseCase(input, { teacherId: "t-1" });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.status).toBe(404);
    expect(createStudentReportRepo).not.toHaveBeenCalled();
  });
});

describe("deleteStudentReport history (B-15)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    publish.mockResolvedValue(undefined);
    findStudentReportById.mockResolvedValue({
      id: "r-1",
      teacherId: "t-1",
      studentId: "s-1",
      title: "گزارش ترم",
      status: "DRAFT",
    });
    withdrawStudentReport.mockResolvedValue({
      id: "r-1",
      title: "گزارش ترم",
      status: "WITHDRAWN",
    });
  });

  it("soft-deletes a DRAFT", async () => {
    const result = await deleteStudentReport("r-1", { teacherId: "t-1" });
    expect(result.ok).toBe(true);
    expect(softDeleteStudentReport).toHaveBeenCalledWith("r-1");
    expect(withdrawStudentReport).not.toHaveBeenCalled();
  });

  it("withdraws a SENT report instead of deleting delivered history", async () => {
    findStudentReportById.mockResolvedValue({
      id: "r-1",
      teacherId: "t-1",
      studentId: "s-1",
      title: "گزارش ترم",
      status: "SENT",
    });

    const result = await deleteStudentReport("r-1", { teacherId: "t-1" });

    expect(result.ok).toBe(true);
    expect(softDeleteStudentReport).not.toHaveBeenCalled();
    expect(withdrawStudentReport).toHaveBeenCalledWith("r-1");
    expect(publish).toHaveBeenCalledWith(
      expect.objectContaining({ type: "report:withdrawn", reportId: "r-1" }),
    );
  });

  it("rejects deleting another teacher's report", async () => {
    const result = await deleteStudentReport("r-1", { teacherId: "other" });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.status).toBe(403);
    expect(softDeleteStudentReport).not.toHaveBeenCalled();
    expect(withdrawStudentReport).not.toHaveBeenCalled();
  });
});
