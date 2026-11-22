import { describe, it, expect } from "vitest";
import { SOFT_DELETE_MODELS, withSoftDeleteFilter } from "../soft-delete";

describe("soft-delete filter (B-07)", () => {
  it("covers the models that were leaking trashed rows", () => {
    for (const model of [
      "Homework",
      "HomeworkSubmission",
      "StudentReport",
      "ReportCardShare",
    ]) {
      expect(SOFT_DELETE_MODELS.has(model)).toBe(true);
    }
  });

  it("still covers the original set", () => {
    expect(SOFT_DELETE_MODELS.has("User")).toBe(true);
    expect(SOFT_DELETE_MODELS.has("Grade")).toBe(true);
    expect(SOFT_DELETE_MODELS.has("Quiz")).toBe(true);
  });

  it("injects deletedAt: null into an empty where", () => {
    expect(withSoftDeleteFilter(undefined)).toEqual({ deletedAt: null });
    expect(withSoftDeleteFilter({})).toEqual({ deletedAt: null });
  });

  it("keeps unrelated filters and adds the soft-delete clause", () => {
    expect(withSoftDeleteFilter({ courseId: "c-1" })).toEqual({
      courseId: "c-1",
      deletedAt: null,
    });
  });

  it("does not override an explicit deletedAt choice", () => {
    expect(withSoftDeleteFilter({ deletedAt: { not: null } })).toEqual({
      deletedAt: { not: null },
    });
  });
});
