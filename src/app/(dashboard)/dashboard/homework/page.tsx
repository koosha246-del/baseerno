import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { repository } from "@/lib/db/repository";
import { HomeworkStudentView } from "./HomeworkStudentView";
import { HomeworkTeacherView } from "./HomeworkTeacherView";

export const metadata = { title: "تکالیف" };

/**
 * /dashboard/homework — role-aware:
 *  STUDENT → list of assigned homework + submit/upload flow
 *  TEACHER → create homework + review submissions
 */
export default async function HomeworkPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  if (user.role === "STUDENT") {
    const homework = await repository.listHomeworkForStudent(user.id);
    return <HomeworkStudentView homework={JSON.parse(JSON.stringify(homework))} />;
  }

  if (user.role === "TEACHER" || user.role === "ADMIN") {
    const [homework, courses] = await Promise.all([
      repository.listHomeworkForTeacher(user.id),
      repository.listCourses({ mentorId: user.id }),
    ]);
    return (
      <HomeworkTeacherView
        homework={JSON.parse(JSON.stringify(homework))}
        courses={courses.map((c) => ({ id: c.id, title: c.title }))}
      />
    );
  }

  redirect("/dashboard");
}
