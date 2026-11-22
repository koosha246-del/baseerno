import { Suspense } from "react";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth/session";
import { repository } from "@/lib/db/repository";
import { toPersianDigits, formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { EmptyState } from "@/components/shared/EmptyState";
import { CardSkeleton } from "@/components/shared/Skeletons";
import { ClipboardList, ArrowLeft } from "lucide-react";
import { env } from "@/lib/env";
import { DemoUnavailableCard } from "@/components/shared/DemoUnavailableCard";
import { GradeForm } from "./GradeForm";
import { CertificateButton } from "./CertificateButton";
import { ReportCardShare } from "./ReportCardShare";
import { ReportCardShareButton } from "./ReportCardShareButton";
import { GradeRowActions } from "./GradeRowActions";

export default async function GradesPage() {
  const user = await getCurrentUser();
  if (!user) return null;

  // Demo mode (no DB): show a friendly card instead of a hanging skeleton.
  if (env.demoMode) {
    return <DemoUnavailableCard />;
  }

  return (
    <Suspense fallback={<CardSkeleton />}>
      <GradesBody role={user.role} userId={user.id} />
    </Suspense>
  );
}

function GradesBody({ role, userId }: { role: string; userId: string }) {
  if (role === "STUDENT") return <StudentGrades userId={userId} />;
  return <TeacherGrades userId={userId} />;
}

/** میانگین کل نمرات — نمایش کارنامه */
function GradeAverage({ grades }: { grades: Array<{ score: number }> }) {
  if (grades.length === 0) return null;
  const avg = grades.reduce((s, g) => s + g.score, 0) / grades.length;
  return (
    <div className="flex items-center gap-4 rounded-2xl border border-ink-900/10 bg-white p-5 shadow-soft">
      <div className="grid size-16 shrink-0 place-items-center rounded-2xl bg-blue-600 text-white">
        <span className="font-display text-2xl font-extrabold">
          {toPersianDigits(Math.round(avg * 10) / 10)}
        </span>
      </div>
      <div>
        <p className="text-sm font-bold text-ink-900">میانگین کل</p>
        <p className="mt-0.5 text-xs text-ink-600">
          از {toPersianDigits(grades.length)} نمره ثبت‌شده — مقیاس ۲۰
        </p>
      </div>
    </div>
  );
}

async function StudentGrades({ userId }: { userId: string }) {
  const grades = await repository.listGrades(userId);
  const courses = await repository.listCourses({
    ids: [...new Set(grades.map((g) => g.courseId))],
  });
  const courseById = new Map(courses.map((c) => [c.id, c]));

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-ink-900">کارنامه من</h1>
          <p className="mt-1 text-sm text-fg-secondary">نمرات ثبت‌شده در دوره‌ها</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <ReportCardShareButton />
          <Link
            href="/dashboard/homework"
            className="inline-flex items-center gap-1.5 rounded-xl border border-ink-900/10 bg-white px-3.5 py-2 text-sm font-bold text-ink-900 shadow-soft transition-colors hover:border-blue-500/40 hover:text-blue-700"
          >
            تکالیف
            <ArrowLeft className="size-4" />
          </Link>
        </div>
      </div>

      <GradeAverage grades={grades} />

      {grades.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="هنوز نمره‌ای نیست"
          description="وقتی معلم نمره ثبت کند، اینجا می‌بینی."
        />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-ink-900/10 bg-white">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-ink-900/10 text-xs text-fg-secondary">
                <th className="px-4 py-3 text-right">دوره</th>
                <th className="px-4 py-3 text-right">بازخورد معلم</th>
                <th className="px-4 py-3 text-right">نمره</th>
                <th className="px-4 py-3 text-right">تاریخ</th>
              </tr>
            </thead>
            <tbody>
              {grades.map((g) => {
                const course = courseById.get(g.courseId);
                return (
                  <tr key={g.id} className="border-b border-ink-900/5 last:border-0 hover:bg-sand-50">
                    <td className="px-4 py-3">
                      <span className="mr-1">{course?.glyph ?? "📚"}</span>
                      <span className="font-semibold text-ink-900">{course?.title ?? "—"}</span>
                    </td>
                    <td className="max-w-[280px] px-4 py-3 text-ink-600">{g.feedback ?? "—"}</td>
                    <td className="px-4 py-3">
                      <span
                        className={cn(
                          "rounded-full px-3 py-1 text-sm font-extrabold",
                          g.score >= 16
                            ? "bg-leaf-500/10 text-leaf-500"
                            : g.score >= 12
                              ? "bg-sun-400/25 text-[#9a6a00]"
                              : "bg-red-500/10 text-red-600",
                        )}
                      >
                        {toPersianDigits(g.score)} / ۲۰
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-fg-muted">{formatDate(g.gradedAt)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

async function TeacherGrades({ userId }: { userId: string }) {
  // Grades + courses in parallel…
  const [grades, courses] = await Promise.all([
    repository.listGrades(undefined, userId),
    repository.listCourses({ mentorId: userId }),
  ]);

  // …then the ROSTER: every enrollment across the teacher's courses.
  // This is the source of truth for "who can be graded / certified" —
  // deriving students from existing grades created a chicken-and-egg
  // dead-end where a first grade could never be recorded.
  const roster = (
    await Promise.all(courses.map((c) => repository.listEnrollmentsForCourse(c.id)))
  ).flat();
  const rosterStudentIds = Array.from(new Set(roster.map((e) => e.userId)));

  const studentIds = Array.from(new Set([...rosterStudentIds, ...grades.map((g) => g.userId)]));
  const students =
    studentIds.length > 0 ? await repository.listUsers({ ids: studentIds }) : [];
  const studentById = new Map(students.map((u) => [u.id, u]));
  const courseById = new Map(courses.map((c) => [c.id, c]));

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-ink-900">مدیریت نمرات</h1>
          <p className="mt-1 text-sm text-fg-secondary">نمرات دانشجویان دوره‌های شما</p>
        </div>
        <GradeForm
          courses={courses.map((c) => ({ id: c.id, title: c.title }))}
          students={students.map((u) => ({ id: u.id, name: u.name }))}
        />
      </div>

      {/* رستر دانشجویان — ثبت نمره و صدور گواهی از همین‌جا */}
      {roster.length > 0 ? (
        <div className="overflow-x-auto rounded-xl border border-ink-900/10 bg-white">
          <div className="border-b border-ink-900/10 px-4 py-3">
            <h2 className="text-sm font-bold text-ink-900">
              دانشجویان دوره‌های شما ({roster.length.toLocaleString("fa-IR")})
            </h2>
          </div>
          <table className="w-full text-sm text-fg-secondary">
            <thead>
              <tr className="border-b border-ink-900/10 text-xs text-fg-secondary">
                <th className="px-4 py-3 text-right">دانشجو</th>
                <th className="px-4 py-3 text-right">دوره</th>
                <th className="px-4 py-3 text-right">پیشرفت</th>
                <th className="px-4 py-3 text-right">وضعیت</th>
                <th className="px-4 py-3 text-right">اقدامات</th>
              </tr>
            </thead>
            <tbody>
              {roster.map((e) => {
                const student = studentById.get(e.userId);
                const course = courseById.get(e.courseId);
                return (
                  <tr key={e.id} className="border-b border-ink-900/5 hover:bg-sand-50">
                    <td className="px-4 py-3 font-medium text-ink-900">
                      {student?.name ?? e.userId.slice(0, 8)}
                    </td>
                    <td className="px-4 py-3">{course?.title ?? "—"}</td>
                    <td className="px-4 py-3">{toPersianDigits(e.progress)}%</td>
                    <td className="px-4 py-3">
                      {e.status === "COMPLETED"
                        ? "تکمیل‌شده"
                        : e.status === "DROPPED"
                          ? "لغو شده"
                          : "فعال"}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <ReportCardShareButton
                          studentId={e.userId}
                          studentName={student?.name}
                          compact
                        />
                        <CertificateButton
                          userId={e.userId}
                          courseId={e.courseId}
                          enrollmentId={e.id}
                        />
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : null}

      {grades.length === 0 ? (
        <div className="rounded-xl border border-ink-900/10 bg-white p-12 text-center">
          <p className="text-fg-secondary">هنوز نمره‌ای ثبت نشده.</p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-ink-900/10 bg-white">
          <table className="w-full text-sm text-fg-secondary">
            <thead>
              <tr className="border-b border-ink-900/10 text-xs text-fg-secondary">
                <th className="px-4 py-3 text-right">دانشجو</th>
                <th className="px-4 py-3 text-right">دوره</th>
                <th className="px-4 py-3 text-right">نمره</th>
                <th className="px-4 py-3 text-right">بازخورد</th>
                <th className="px-4 py-3 text-right">تاریخ</th>
                <th className="px-4 py-3 text-right">اقدامات</th>
              </tr>
            </thead>
            <tbody>
              {grades.map((g) => {
                const course = courses.find((c) => c.id === g.courseId);
                const student = students.find((u) => u.id === g.userId);
                return (
                  <tr key={g.id} className="border-b border-ink-900/5 hover:bg-sand-50">
                    <td className="px-4 py-3 font-medium text-ink-900">{student?.name ?? g.userId.slice(0, 8)}</td>
                    <td className="px-4 py-3">{course?.title ?? "—"}</td>
                    <td className="px-4 py-3">
                      <span className={cn(
                        "font-bold",
                        g.score >= 16 ? "text-green-400" : g.score >= 12 ? "text-[#9a6a00]" : "text-red-600"
                      )}>
                        {toPersianDigits(g.score)}
                      </span>
                    </td>
                    <td className="px-4 py-3 max-w-[200px] truncate">{g.feedback ?? "—"}</td>
                    <td className="px-4 py-3 text-xs">{new Date(g.gradedAt).toLocaleDateString("fa-IR")}</td>
                    <td className="px-4 py-3">
                      <GradeRowActions
                        grade={{ id: g.id, score: g.score, feedback: g.feedback }}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
