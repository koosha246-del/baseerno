/**
 * Course detail mapper — DB is the single source of truth.
 *
 * Previously this merged a DB row with a static "editorial" fallback so the
 * site could render course pages without a database. That second source of
 * truth was retired: the catalog (title, price, level, lessons, long-form
 * copy, outcomes, requirements) now lives entirely in Postgres and is owned
 * by the DB / admin flow. The detail page and checkout therefore can never
 * disagree about what a course is or costs.
 *
 * Returns `null` when the course isn't found by slug or id — callers render
 * the standard notFound()/empty-state.
 */
import { repository } from "@/lib/db/repository";
import type {
  CourseDetail,
  CourseCurriculumItem,
  CourseLearningOutcome,
  CourseRequirement,
} from "./types";

/** Valid accent values accepted by the visual layer. */
const ACCENTS = new Set<CourseDetail["accent"]>([
  "violet",
  "pink",
  "orchid",
  "amber",
  "blue",
]);

/** Persian calendar month names for the "آخرین به‌روزرسانی" stamp. */
const FA_MONTHS = [
  "فروردین",
  "اردیبهشت",
  "خرداد",
  "تیر",
  "مرداد",
  "شهریور",
  "مهر",
  "آبان",
  "آذر",
  "دی",
  "بهمن",
  "اسفند",
];

function toFaDigits(n: number | string): string {
  const fa = "۰۱۲۳۴۵۶۷۸۹";
  return String(n).replace(/\d/g, (d) => fa.charAt(Number(d)));
}

/** Format an ISO/Date as a short Persian "month year" (e.g. "شهریور ۱۴۰۴"). */
function persianMonthYear(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  try {
    const parts = new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
      year: "numeric",
      month: "long",
    }).formatToParts(d);
    const year = parts.find((p) => p.type === "year")?.value ?? "";
    const month = parts.find((p) => p.type === "month")?.value ?? "";
    return `${month} ${toFaDigits(year)}`.trim();
  } catch {
    return "";
  }
}

/**
 * Load a course detail row (by slug or id) with its mentor, enrollment
 * count and published lessons. Every auxiliary query is independent, so
 * they run in parallel; a mentor/count failure degrades to safe defaults
 * instead of failing the page.
 */
export async function mapDbCourseDetail(
  slugOrId: string,
): Promise<CourseDetail | null> {
  // Slug first, id fallback — so /courses/english-zero and legacy
  // /courses/c_fundamentals both resolve. DB errors propagate to the
  // caller's try/catch (the page renders the not-found/empty view).
  const dbRow = await repository.findCourseBySlugOrId(slugOrId);
  if (!dbRow) return null;

  const mentorRes = repository
    .findSafeUserById(dbRow.mentorId)
    .catch(() => null);
  const countRes = repository.countEnrollments({ courseId: dbRow.id }).catch(() => 0);
  const lessonsRes = repository.listLessons(dbRow.id).catch(() => []);
  const sectionsRes = repository.listSections(dbRow.id).catch(() => []);
  const [mentor, enrolledCount, lessons, sections] = await Promise.all([
    mentorRes,
    countRes,
    lessonsRes,
    sectionsRes,
  ]);

  const sectionTitles = new Map(sections.map((s) => [s.id, s.title]));

  const mentorName = mentor?.name ?? "مدرس";
  const accent = ACCENTS.has(dbRow.accent as CourseDetail["accent"])
    ? (dbRow.accent as CourseDetail["accent"])
    : "blue";

  // Order: sections in their sortOrder, then each section's lessons in
  // their sortOrder; lessons without a section form a trailing «عمومی» group.
  type LessonRow = Awaited<ReturnType<typeof repository.listLessons>>[number];
  const lessonsBySection = new Map<string | null, LessonRow[]>();
  for (const lesson of lessons) {
    const key = lesson.sectionId ?? null;
    const arr = lessonsBySection.get(key) ?? [];
    arr.push(lesson);
    lessonsBySection.set(key, arr);
  }
  const orderedLessons: LessonRow[] = [];
  for (const section of [...sections].sort((a, b) => a.sortOrder - b.sortOrder)) {
    const items = lessonsBySection.get(section.id);
    if (items) orderedLessons.push(...items);
  }
  const orphans = lessonsBySection.get(null);
  if (orphans) orderedLessons.push(...orphans);

  const curriculum: CourseCurriculumItem[] = orderedLessons.map((l) => ({
    id: l.id,
    title: l.title,
    durationMinutes: l.durationMinutes,
    free: l.isFree,
    sectionTitle: l.sectionId ? (sectionTitles.get(l.sectionId) ?? null) : null,
  }));

  const outcomes: CourseLearningOutcome[] = dbRow.outcomes.map((text, i) => ({
    id: `o${i + 1}`,
    text,
  }));
  const requirements: CourseRequirement[] = dbRow.requirements.map((text, i) => ({
    id: `r${i + 1}`,
    text,
  }));

  return {
    id: dbRow.id,
    slug: dbRow.slug,
    url: `/courses/${dbRow.slug ?? dbRow.id}`,
    published: dbRow.published,
    title: dbRow.title,
    subtitle: dbRow.subtitle,
    longDescription: dbRow.longDescription ?? dbRow.description,
    level: dbRow.level,
    category: dbRow.category,
    mentor: mentorName,
    mentorBio: mentor?.bio ?? "",
    mentorInitial: mentorName.charAt(0) || "؟",
    rating: dbRow.rating,
    reviews: dbRow.reviews,
    students: enrolledCount,
    durationHours: dbRow.durationHours,
    lessons: lessons.length || dbRow.lessons,
    language: "فارسی + انگلیسی",
    lastUpdated: persianMonthYear(dbRow.updatedAt),
    price: dbRow.price,
    originalPrice: dbRow.originalPrice ?? undefined,
    bestseller: dbRow.bestseller,
    accent,
    glyph: dbRow.glyph,
    outcomes,
    requirements,
    curriculum,
  };
}
