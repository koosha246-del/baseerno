/**
 * Private teacher notes — a teacher's confidential observations about a
 * student they are assigned to. These are NEVER exposed to the student.
 * Access rules are enforced in the API layer; the query shape here always
 * filters by teacherId so an unauthorized read returns nothing.
 */
import { prisma } from "../prisma-client";

export async function createNote(input: {
  teacherId: string;
  studentId: string;
  content: string;
}) {
  return prisma.teacherNote.create({
    data: {
      teacherId: input.teacherId,
      studentId: input.studentId,
      content: input.content,
    },
  });
}

/** All notes a specific teacher wrote about a specific student. */
export async function listNotesFor(teacherId: string, studentId: string) {
  return prisma.teacherNote.findMany({
    where: { teacherId, studentId },
    orderBy: { updatedAt: "desc" },
  });
}

/** A note by id, scoped to its authoring teacher (so a mismatched read is null). */
export async function findNoteForTeacher(id: string, teacherId: string) {
  return prisma.teacherNote.findFirst({ where: { id, teacherId } });
}

/**
 * Update note content. The `teacherId` filter is the ownership guard — if the
 * caller is not the author, count === 0 and the API returns 404.
 */
export async function updateNote(input: {
  id: string;
  teacherId: string;
  content: string;
}) {
  const res = await prisma.teacherNote.updateMany({
    where: { id: input.id, teacherId: input.teacherId },
    data: { content: input.content },
  });
  return res.count > 0;
}

/** Soft-delete, author-scoped. */
export async function deleteNote(id: string, teacherId: string) {
  const res = await prisma.teacherNote.updateMany({
    where: { id, teacherId },
    data: { deletedAt: new Date() },
  });
  return res.count > 0;
}
