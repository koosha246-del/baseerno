import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { repository } from "@/lib/db/repository";
import { env } from "@/lib/env";
import { DemoUnavailableCard } from "@/components/shared/DemoUnavailableCard";
import { StudentReportsClient } from "./StudentReportsClient";
import { TeacherReportsClient } from "./TeacherReportsClient";
import type { CourseOption, ReportRow, StudentOption } from "./types";

export const metadata = { title: "گزارش کار" };

/**
 * /dashboard/student-reports
 *
 * Teacher: authored termly progress reports (drafts + sent).
 * Student: only SENT reports addressed to them.
 */
export default async function StudentReportsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  if (env.demoMode) return <DemoUnavailableCard />;

  if (user.role === "STUDENT") {
    const reports = await repository.listSentReportsForStudent(user.id);
    return (
      <StudentReportsClient
        initialReports={JSON.parse(JSON.stringify(reports)) as ReportRow[]}
      />
    );
  }

  if (user.role !== "TEACHER") redirect("/dashboard/reports");

  const [reports, courses] = await Promise.all([
    repository.listStudentReportsByTeacher(user.id, { take: 200 }),
    repository.listCourses({ mentorId: user.id }),
  ]);

  // The roster is every student enrolled in one of the teacher's courses,
  // plus any student who already has a report (so old reports stay editable
  // even after an enrollment is dropped).
  const enrollments = (
    await Promise.all(
      courses.map((course) => repository.listEnrollmentsForCourse(course.id)),
    )
  ).flat();

  const studentIds = Array.from(
    new Set([
      ...enrollments.map((enrollment) => enrollment.userId),
      ...reports.map((report) => report.studentId),
    ]),
  );

  const students = await repository.listUsers({ ids: studentIds });

  const studentOptions: StudentOption[] = students
    .map((student) => ({ id: student.id, name: student.name }))
    .sort((a, b) => a.name.localeCompare(b.name, "fa"));

  const courseOptions: CourseOption[] = courses.map((course) => ({
    id: course.id,
    title: course.title,
  }));

  return (
    <TeacherReportsClient
      initialReports={JSON.parse(JSON.stringify(reports)) as ReportRow[]}
      students={studentOptions}
      courses={courseOptions}
    />
  );
}
