import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { repository } from "@/lib/db/repository";
import { NotesClient } from "./NotesClient";

export const metadata = { title: "یادداشت‌های خصوصی" };

/**
 * /dashboard/notes — TEACHER: private, confidential notes about students
 * assigned to them. Students never reach this page (role-gated here and at
 * the API; and every query is scoped to teacherId = user.id).
 */
export default async function NotesPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "TEACHER" && user.role !== "ADMIN") redirect("/dashboard");

  // The teacher's assigned students = distinct users enrolled in their courses.
  const courses = await repository.listCourses({ mentorId: user.id });
  const enrollments = (
    await Promise.all(courses.map((c) => repository.listEnrollmentsForCourse(c.id)))
  ).flat();

  const byId = new Map<string, string>();
  for (const e of enrollments) byId.set(e.userId, "");
  const studentIds = [...byId.keys()];
  const students = await Promise.all(
    studentIds.map(async (id) => {
      const u = await repository.findSafeUserById(id);
      return u ? { id: u.id, name: u.name, email: u.email } : null;
    }),
  );

  return <NotesClient students={students.filter(Boolean) as { id: string; name: string; email: string }[]} />;
}
