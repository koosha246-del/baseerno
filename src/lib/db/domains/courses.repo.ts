/**
 * Courses domain — courses + lessons CRUD.
 */
import { prisma } from "../prisma-client";

/* ─── Courses ──────────────────────────────────────────────────── */

export async function listCourses(opts?: {
  publishedOnly?: boolean;
  mentorId?: string;
  take?: number;
  skip?: number;
  includeMentor?: boolean;
  includeEnrollmentCount?: boolean;
  /** Restrict to specific course ids — avoids fetching the full catalog. */
  ids?: string[];
}) {
  return prisma.course.findMany({
    where: {
      ...(opts?.publishedOnly ? { published: true } : {}),
      ...(opts?.mentorId ? { mentorId: opts.mentorId } : {}),
      ...(opts?.ids ? { id: { in: opts.ids } } : {}),
    },
    orderBy: { createdAt: "desc" },
    take: opts?.take,
    skip: opts?.skip,
    include: {
      ...(opts?.includeMentor
        ? { mentor: { select: { id: true, name: true, avatar: true } } }
        : {}),
      ...(opts?.includeEnrollmentCount
        ? { _count: { select: { enrollments: true } } }
        : {}),
    },
  });
}

export async function findCourseById(id: string) {
  return prisma.course.findUnique({ where: { id } });
}

/**
 * Detail-page lookup: accepts either the SEO slug or a raw id, so old
 * bookmarked/searched `/courses/<id>` URLs keep working after slugs roll
 * out. findFirst (not findUnique) so the soft-delete extension filters
 * trashed rows for both branches.
 */
export async function findCourseBySlugOrId(slugOrId: string) {
  return prisma.course.findFirst({
    where: {
      OR: [{ slug: slugOrId }, { id: slugOrId }],
    },
  });
}

/** id+slug pairs of published courses — generateStaticParams/sitemap. */
export async function listPublicCourseParams(): Promise<
  Array<{ id: string; slug: string | null }>
> {
  return prisma.course.findMany({
    where: { published: true },
    select: { id: true, slug: true },
    orderBy: { createdAt: "asc" },
  });
}

export async function createCourse(input: {
  title: string;
  subtitle: string;
  description: string;
  price: number | null;
  originalPrice?: number | null;
  level: string;
  category: string;
  durationHours: number;
  lessons: number;
  glyph: string;
  accent: string;
  published: boolean;
  rating?: number;
  mentorId: string;
  requireSequential?: boolean;
  slug?: string | null;
  longDescription?: string | null;
  outcomes?: string[];
  requirements?: string[];
  reviews?: number;
  bestseller?: boolean;
}) {
  return prisma.course.create({
    data: {
      title: input.title,
      subtitle: input.subtitle,
      description: input.description,
      slug: input.slug ?? null,
      longDescription: input.longDescription ?? null,
      outcomes: input.outcomes ?? [],
      requirements: input.requirements ?? [],
      reviews: input.reviews ?? 0,
      bestseller: input.bestseller ?? false,
      price: input.price,
      originalPrice: input.originalPrice ?? null,
      level: input.level,
      category: input.category,
      durationHours: input.durationHours,
      lessons: input.lessons,
      glyph: input.glyph,
      accent: input.accent,
      published: input.published,
      rating: input.rating ?? 0,
      mentorId: input.mentorId,
      requireSequential: input.requireSequential ?? false,
    },
  });
}
export async function updateCourse(
  id: string,
  patch: Partial<{
    title: string;
    subtitle: string;
    description: string;
    slug: string | null;
    longDescription: string | null;
    outcomes: string[];
    requirements: string[];
    reviews: number;
    bestseller: boolean;
    price: number | null;
    originalPrice: number | null;
    level: string;
    category: string;
    durationHours: number;
    lessons: number;
    glyph: string;
    accent: string;
    published: boolean;
    requireSequential: boolean;
  }>,
) {
  return prisma.course.update({ where: { id }, data: patch });
}

export async function unpublishCourse(id: string) {
  return prisma.course.update({ where: { id }, data: { published: false } });
}

export async function countCourses(
  opts?: { publishedOnly?: boolean; mentorId?: string },
  db: typeof prisma = prisma,
): Promise<number> {
  return db.course.count({
    where: {
      ...(opts?.publishedOnly ? { published: true } : {}),
      ...(opts?.mentorId ? { mentorId: opts.mentorId } : {}),
    },
  });
}

/* ─── Lessons ─────────────────────────────────────────────────── */

export async function listLessons(courseId: string) {
  return prisma.lesson.findMany({
    where: { courseId, published: true },
    orderBy: { sortOrder: "asc" },
  });
}

/** Public preview lessons — published + isFree, WITH videoUrl.
 * Free means public: stripping the URL only broke the preview player
 * without adding any protection (the lesson is free by definition). */
export async function listFreeLessons(courseId: string) {
  const lessons = await prisma.lesson.findMany({
    where: { courseId, published: true, isFree: true },
    orderBy: { sortOrder: "asc" },
  });
  return lessons.map((l) => ({
    id: l.id,
    courseId: l.courseId,
    title: l.title,
    type: l.type,
    videoUrl: l.videoUrl,
    durationMinutes: l.durationMinutes,
    sortOrder: l.sortOrder,
    isFree: true,
    published: true,
  }));
}

export async function listAllLessons(courseId: string) {
  return prisma.lesson.findMany({
    where: { courseId },
    orderBy: { sortOrder: "asc" },
  });
}

export async function listLessonsForCourses(
  courseIds: string[],
): Promise<
  Array<{
    id: string;
    courseId: string;
    sectionId: string | null;
    title: string;
    type: string;
    durationMinutes: number;
    sortOrder: number;
    isFree: boolean;
    published: boolean;
    videoUrl: string | null;
  }>
> {
  if (courseIds.length === 0) return [];
  return prisma.lesson.findMany({
    where: { courseId: { in: courseIds } },
    orderBy: { sortOrder: "asc" },
  });
}

export async function findLessonById(id: string) {
  return prisma.lesson.findUnique({ where: { id } });
}

export async function createLesson(input: {
  courseId: string;
  sectionId?: string | null;
  title: string;
  type?: string;
  videoUrl?: string;
  durationMinutes: number;
  sortOrder?: number;
  isFree?: boolean;
  published?: boolean;
}) {
  return prisma.lesson.create({
    data: {
      courseId: input.courseId,
      sectionId: input.sectionId ?? null,
      title: input.title,
      type: input.type ?? "video",
      videoUrl: input.videoUrl ?? null,
      durationMinutes: input.durationMinutes,
      sortOrder: input.sortOrder ?? 0,
      isFree: input.isFree ?? false,
      // Honor the client's draft/published intent — previously the field
      // was validated but silently dropped, forcing every new lesson to
      // the DB default (published=true).
      published: input.published ?? true,
    },
  });
}

export async function updateLesson(
  id: string,
  patch: Partial<{
    sectionId: string | null;
    title: string;
    type: string;
    videoUrl: string | null;
    durationMinutes: number;
    sortOrder: number;
    isFree: boolean;
    published: boolean;
  }>,
) {
  return prisma.lesson.update({ where: { id }, data: patch });
}

export async function deleteLesson(id: string) {
  return prisma.lesson.update({
    where: { id },
    data: { deletedAt: new Date() },
  });
}

export async function countLessons(courseId: string): Promise<number> {
  return prisma.lesson.count({ where: { courseId, published: true } });
}
