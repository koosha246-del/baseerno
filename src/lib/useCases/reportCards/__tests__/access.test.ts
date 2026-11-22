import { describe, it, expect, vi, beforeEach } from "vitest";

const findSafeUserById = vi.fn();
const isStudentOnTeacherRoster = vi.fn();
// These must never be called by canAccessStudentCard anymore (B-14).
const listCourses = vi.fn();
const listEnrollmentsForCourse = vi.fn();

vi.mock("@/lib/db/repository", () => ({
  repository: {
    findSafeUserById: (id: string) => findSafeUserById(id),
    isStudentOnTeacherRoster: (t: string, s: string) => isStudentOnTeacherRoster(t, s),
    listCourses: (opts: unknown) => listCourses(opts),
    listEnrollmentsForCourse: (id: string) => listEnrollmentsForCourse(id),
  },
}));

import { canAccessStudentCard } from "../access";

describe("canAccessStudentCard (B-14)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    findSafeUserById.mockResolvedValue({ id: "s-1", teacherId: null });
    isStudentOnTeacherRoster.mockResolvedValue(false);
  });

  it("lets a student read only their own card", async () => {
    expect(await canAccessStudentCard({ id: "s-1", role: "STUDENT" }, "s-1")).toBe(true);
    expect(await canAccessStudentCard({ id: "s-1", role: "STUDENT" }, "s-2")).toBe(false);
  });

  it("lets an admin read any card", async () => {
    expect(await canAccessStudentCard({ id: "a-1", role: "ADMIN" }, "s-9")).toBe(true);
  });

  it("accepts a directly assigned student", async () => {
    findSafeUserById.mockResolvedValue({ id: "s-1", teacherId: "t-1" });
    expect(await canAccessStudentCard({ id: "t-1", role: "TEACHER" }, "s-1")).toBe(true);
    expect(isStudentOnTeacherRoster).not.toHaveBeenCalled();
  });

  it("resolves course enrollment with ONE roster query, no course list fan-out", async () => {
    isStudentOnTeacherRoster.mockResolvedValue(true);

    expect(await canAccessStudentCard({ id: "t-1", role: "TEACHER" }, "s-1")).toBe(true);
    expect(isStudentOnTeacherRoster).toHaveBeenCalledWith("t-1", "s-1");
    expect(listCourses).not.toHaveBeenCalled();
    expect(listEnrollmentsForCourse).not.toHaveBeenCalled();
  });

  it("denies a teacher outside the roster", async () => {
    expect(await canAccessStudentCard({ id: "t-2", role: "TEACHER" }, "s-1")).toBe(false);
  });
});
