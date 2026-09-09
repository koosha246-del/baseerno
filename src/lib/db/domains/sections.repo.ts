/**
 * Sections domain — chapter grouping (فصل‌بندی) of lessons in a course.
 *
 * Lessons with `sectionId = null` predate sections and render under a
 * virtual "عمومی" group in the UI — no backfill required.
 */
import { prisma } from "../prisma-client";

/** Sections of a course in display order (live rows only). */
export async function listSections(courseId: string) {
  return prisma.section.findMany({
    where: { courseId },
    orderBy: { sortOrder: "asc" },
  });
}

/** Sections across many courses in ONE query — powers the content grid. */
export async function listSectionsForCourses(courseIds: string[]) {
  if (courseIds.length === 0) return [];
  return prisma.section.findMany({
    where: { courseId: { in: courseIds } },
    orderBy: { sortOrder: "asc" },
  });
}

export async function findSectionById(id: string) {
  return prisma.section.findFirst({ where: { id } });
}

export async function createSection(input: {
  courseId: string;
  title: string;
  sortOrder?: number;
}) {
  const count = await prisma.section.count({ where: { courseId: input.courseId } });
  return prisma.section.create({
    data: {
      courseId: input.courseId,
      title: input.title,
      sortOrder: input.sortOrder ?? count + 1,
    },
  });
}

export async function updateSection(
  id: string,
  patch: Partial<{ title: string; sortOrder: number }>,
) {
  return prisma.section.update({ where: { id }, data: patch });
}

/** Soft delete — lessons in the section keep their rows (sectionId nulled). */
export async function deleteSection(id: string) {
  const section = await prisma.section.findFirst({ where: { id } });
  if (!section) return null;
  await prisma.lesson.updateMany({
    where: { sectionId: id },
    data: { sectionId: null },
  });
  return prisma.section.update({
    where: { id },
    data: { deletedAt: new Date() },
  });
}
