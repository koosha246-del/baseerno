/**
 * Authorization helpers for report-card sharing.
 *
 * A student may always access their own card. A teacher may access the
 * card of a student either directly assigned to them (`User.teacherId`)
 * or enrolled in one of their courses — the same roster the grades page
 * and the private-notes page use. Admins may access any card.
 */

import { repository } from "@/lib/db/repository";
import type { Role } from "@/lib/db/types";

export interface CardActor {
  id: string;
  role: Role;
}

export async function canAccessStudentCard(
  actor: CardActor,
  studentId: string,
): Promise<boolean> {
  if (actor.role === "ADMIN") return true;
  if (actor.role === "STUDENT") return actor.id === studentId;
  if (actor.role !== "TEACHER") return false;

  const student = await repository.findSafeUserById(studentId);
  if (!student) return false;
  if (student.teacherId === actor.id) return true;

  // One EXISTS query instead of loading every course and then every
  // enrollment per course (the old N+1 — B-14).
  return repository.isStudentOnTeacherRoster(actor.id, studentId);
}
