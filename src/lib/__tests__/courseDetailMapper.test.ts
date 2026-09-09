import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock the repository module (single source of truth after the static
// editorial catalog was retired — see courseDetailMapper.ts).
vi.mock("@/lib/db/repository", () => ({
  repository: {
    findCourseBySlugOrId: vi.fn(),
    findSafeUserById: vi.fn(),
    countEnrollments: vi.fn(),
    listLessons: vi.fn(),
    listSections: vi.fn(),
  },
}));

import { mapDbCourseDetail } from "@/features/course-detail/courseDetailMapper";
import { repository } from "@/lib/db/repository";
import type { Mock } from "vitest";

const dbRow = (over: Record<string, unknown> = {}) => ({
  id: "c_1",
  slug: "english-zero",
  title: "انگلیسی از صفر",
  subtitle: "حروف الفبا و اولین جمله‌ها",
  description: "شرح کوتاه",
  longDescription: "شرح بلند از دیتابیس",
  outcomes: ["یادگیری الفبا"],
  requirements: ["بدون پیش‌نیاز"],
  reviews: 2148,
  bestseller: true,
  level: "مبتدی مطلق",
  category: "grammar",
  accent: "violet",
  glyph: "📘",
  mentorId: "mentor-1",
  price: 850_000,
  originalPrice: 1_200_000,
  rating: 4.9,
  durationHours: 18,
  lessons: 3,
  published: true,
  createdAt: new Date("2026-01-01"),
  updatedAt: new Date("2026-08-01"),
  ...over,
});

describe("mapDbCourseDetail (DB-only)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    (repository.findSafeUserById as Mock).mockResolvedValue({
      id: "mentor-1",
      name: "سارا محمدی",
      bio: "۱۲ سال تجربه",
    });
    (repository.countEnrollments as Mock).mockResolvedValue(42);
    (repository.listLessons as Mock).mockResolvedValue([
      { id: "l1", title: "الفبا", durationMinutes: 8, isFree: true },
      { id: "l2", title: "صداها", durationMinutes: 12, isFree: false },
    ]);
    (repository.listSections as Mock).mockResolvedValue([]);
  });

  it("resolves by slug or id — the row's own id/title/url win over the param", async () => {
    (repository.findCourseBySlugOrId as Mock).mockResolvedValue(dbRow());
    const result = await mapDbCourseDetail("english-zero");
    expect(repository.findCourseBySlugOrId).toHaveBeenCalledWith("english-zero");
    expect(result?.title).toBe("انگلیسی از صفر");
    expect(result?.slug).toBe("english-zero");
    expect(result?.url).toBe("/courses/english-zero");
  });

  it("returns null when the course does not exist", async () => {
    (repository.findCourseBySlugOrId as Mock).mockResolvedValue(null);
    expect(await mapDbCourseDetail("nope")).toBeNull();
  });

  it("propagates DB failures to the caller (page-level catch)", async () => {
    (repository.findCourseBySlugOrId as Mock).mockRejectedValue(new Error("DB down"));
    await expect(mapDbCourseDetail("english-zero")).rejects.toThrow("DB down");
  });

  it("maps editorial content from DB columns, not the former static dict", async () => {
    (repository.findCourseBySlugOrId as Mock).mockResolvedValue(dbRow());
    const result = await mapDbCourseDetail("c_1");
    expect(result?.longDescription).toBe("شرح بلند از دیتابیس");
    expect(result?.outcomes).toEqual([{ id: "o1", text: "یادگیری الفبا" }]);
    expect(result?.requirements).toEqual([{ id: "r1", text: "بدون پیش‌نیاز" }]);
    expect(result?.bestseller).toBe(true);
    expect(result?.reviews).toBe(2148);
  });

  it("falls back longDescription to the short description when null", async () => {
    (repository.findCourseBySlugOrId as Mock).mockResolvedValue(dbRow({ longDescription: null }));
    const result = await mapDbCourseDetail("c_1");
    expect(result?.longDescription).toBe("شرح کوتاه");
  });

  it("uses the row id in url when slug is null (pre-slug rows)", async () => {
    (repository.findCourseBySlugOrId as Mock).mockResolvedValue(dbRow({ slug: null }));
    const result = await mapDbCourseDetail("c_1");
    expect(result?.url).toBe("/courses/c_1");
  });

  it("counts enrolled students from DB and lessons from curriculum rows", async () => {
    (repository.findCourseBySlugOrId as Mock).mockResolvedValue(dbRow({ lessons: 64 }));
    const result = await mapDbCourseDetail("c_1");
    expect(result?.students).toBe(42);
    // Real published lessons (2) take precedence over the decorative count.
    expect(result?.lessons).toBe(2);
  });

  it("degrades auxiliary failures without losing the page", async () => {
    (repository.findCourseBySlugOrId as Mock).mockResolvedValue(dbRow());
    (repository.findSafeUserById as Mock).mockRejectedValue(new Error("boom"));
    (repository.countEnrollments as Mock).mockRejectedValue(new Error("boom"));
    (repository.listLessons as Mock).mockRejectedValue(new Error("boom"));
    const result = await mapDbCourseDetail("c_1");
    expect(result).not.toBeNull();
    expect(result?.mentor).toBe("مدرس");
    expect(result?.students).toBe(0);
    // curriculum empty → decorative lessons count from the row survives
    expect(result?.lessons).toBe(3);
    expect(result?.accent).toBe("violet");
  });

  it("unknown accent falls back to the safe default", async () => {
    (repository.findCourseBySlugOrId as Mock).mockResolvedValue(dbRow({ accent: "chartreuse" }));
    const result = await mapDbCourseDetail("c_1");
    expect(result?.accent).toBe("blue");
  });
});
