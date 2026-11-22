import { getCurrentUser } from "@/lib/auth/session";
import { repository } from "@/lib/db/repository";
import { toPersianDigits } from "@/lib/format";
import { groupBy } from "@/lib/utils";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { EmptyState } from "@/components/shared/EmptyState";
import { Video, FileCheck, BookOpen, Shield, HelpCircle, FileText } from "lucide-react";
import { env } from "@/lib/env";
import { DemoUnavailableCard } from "@/components/shared/DemoUnavailableCard";
import { CourseForm } from "./CourseForm";
import { LessonForm } from "./LessonForm";
import { SectionManager } from "./SectionForm";
import { QuizBuilder } from "./QuizBuilder";
import { QuizReviewPanel, type QuizReviewItem } from "./QuizReviewPanel";

interface LessonRow {
  id: string;
  courseId: string;
  sectionId: string | null;
  title: string;
  type: string;
  durationMinutes: number;
  sortOrder: number;
  isFree: boolean;
  published: boolean;
}

/**
 * Content management page.
 *
 * Authorization:
 *   - ADMIN:  sees ALL courses (cross-teacher view)
 *   - TEACHER: sees only their own courses
 *   - STUDENT: forbidden — this page is for course owners
 *
 * Performance:
 *   - Lessons for all visible courses are fetched in a SINGLE query via
 *     `listLessonsForCourses` (was N+1 — one query per course).
 *   - Sections and quiz-bearing lesson ids are batched too, so the page
 *     does at most a handful of queries total regardless of course count.
 */
export default async function ContentPage() {
  const user = await getCurrentUser();
  if (!user) return null;

  // Role check: students don't have courses to manage.
  if (user.role === "STUDENT") {
    return (
      <div className="flex flex-col items-center gap-3 py-20 text-center">
        <Shield className="size-12 text-fg-muted" />
        <h1 className="text-xl font-bold text-ink-900">دسترسی محدود</h1>
        <p className="max-w-md text-sm text-fg-secondary">
          این صفحه فقط برای معلمان و مدیران در دسترسه. دانش‌آموزان می‌تونن از
          بخش «دوره‌های من» دوره‌هاشون رو ببینن.
        </p>
      </div>
    );
  }

  // Demo mode (no DB): show a friendly card instead of a hanging skeleton.
  if (env.demoMode) {
    return <DemoUnavailableCard />;
  }

  // ADMIN sees the full catalog; TEACHER sees only their own.
  const isAdmin = user.role === "ADMIN";
  const courses = isAdmin
    ? await repository.listCourses({})
    : await repository.listCourses({ mentorId: user.id });

  const courseIds = courses.map((c) => c.id);
  const [allLessons, allSections, quizLessonIds] = await Promise.all([
    courses.length > 0
      ? repository.listLessonsForCourses(courseIds)
      : Promise.resolve([]),
    courses.length > 0 ? repository.listSectionsForCourses(courseIds) : Promise.resolve([]),
    courses.length > 0 ? repository.listAllLessonIdsWithQuiz(courseIds) : Promise.resolve(new Set<string>()),
  ]);

  const lessonsByCourse = groupBy(
    allLessons.map(({ videoUrl: _, ...rest }) => rest),
    (l) => l.courseId,
  );
  const sectionsByCourse = groupBy(allSections, (s) => s.courseId);

  // Attempts whose written answers await grading (teachers: own courses).
  const pendingReviews = await repository.listPendingReviewAttempts(
    isAdmin ? undefined : user.id,
  );
  const reviewItems: QuizReviewItem[] = pendingReviews.map((attempt) => {
    const questions = attempt.quiz.questions;
    const answers = Array.isArray(attempt.answers)
      ? (attempt.answers as Array<number | string>)
      : [];
    return {
      attemptId: attempt.id,
      quizId: attempt.quiz.id,
      quizTitle: attempt.quiz.title,
      lessonTitle: attempt.quiz.lesson.title,
      studentName: attempt.user.name,
      submittedAt: attempt.submittedAt ? attempt.submittedAt.toISOString() : null,
      provisionalScore: attempt.score,
      questions: questions
        .map((q, index) => ({ q, index }))
        .filter(({ q }) => q.type === "short_answer")
        .map(({ q, index }) => {
          const answer = answers[index];
          return {
            id: q.id,
            text: q.text,
            points: q.points,
            answer: typeof answer === "string" ? answer : "",
            reference: q.correctText ?? null,
          };
        }),
    };
  });

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-ink-900">محتوا و درس‌ها</h1>
          <p className="mt-1 text-sm text-fg-secondary">
            {isAdmin
              ? "مدیریت تمام دوره‌های پلتفرم"
              : "مدیریت دوره‌های خودت"}
          </p>
        </div>
        <CourseForm />
      </div>

      <QuizReviewPanel items={reviewItems} />

      {courses.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title="هنوز دوره‌ای نداری"
          description="اولین دوره انگلیسی‌ات را بساز تا بتوانی درس اضافه کنی."
          action={<CourseForm />}
        />
      ) : (
        <div className="flex flex-col gap-6">
          {courses.map((course) => (
            <CourseLessons
              key={course.id}
              course={course}
              lessons={lessonsByCourse.get(course.id) ?? []}
              sections={sectionsByCourse.get(course.id) ?? []}
              quizLessonIds={quizLessonIds}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function CourseLessons({
  course,
  lessons,
  sections,
  quizLessonIds,
}: {
  course: { id: string; title: string; published: boolean };
  lessons: LessonRow[];
  sections: Array<{ id: string; title: string; sortOrder: number }>;
  quizLessonIds: Set<string>;
}) {
  // Group lessons by section, sections in their own sortOrder; orphans last.
  const orderedSections = [...sections].sort((a, b) => a.sortOrder - b.sortOrder);
  const lessonsBySection = new Map<string | null, LessonRow[]>();
  for (const lesson of lessons) {
    const key = lesson.sectionId ?? null;
    const arr = lessonsBySection.get(key) ?? [];
    arr.push(lesson);
    lessonsBySection.set(key, arr);
  }
  const groups: Array<{ id: string | null; title: string; lessons: LessonRow[] }> = [];
  for (const section of orderedSections) {
    const items = lessonsBySection.get(section.id);
    if (items && items.length > 0) {
      groups.push({ id: section.id, title: section.title, lessons: items });
    }
  }
  const orphans = lessonsBySection.get(null);
  if (orphans && orphans.length > 0) {
    groups.push({ id: null, title: "عمومی", lessons: orphans });
  }

  const lessonTypeMeta = (type: string, hasQuiz: boolean) => {
    if (hasQuiz) {
      return { icon: <HelpCircle className="size-4 text-amber-600" />, label: "آزمون" };
    }
    switch (type) {
      case "video":
        return { icon: <Video className="size-4 text-blue-700" />, label: "ویدیو" };
      case "text":
        return { icon: <FileText className="size-4 text-slate-600" />, label: "متنی" };
      case "assignment":
        return { icon: <FileCheck className="size-4 text-[#9a6a00]" />, label: "تکلیف" };
      default:
        return { icon: <FileCheck className="size-4 text-[#9a6a00]" />, label: type };
    }
  };

  return (
    <div className="rounded-xl border border-ink-900/10 bg-white p-5">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-ink-900">{course.title}</h2>
          <span className="flex items-center gap-2 text-xs text-fg-secondary">
            <StatusBadge status={course.published ? "PUBLISHED" : "DRAFT"}>
              {course.published ? "منتشرشده" : "پیش‌نویس"}
            </StatusBadge>
            <span>{toPersianDigits(lessons.length)} درس</span>
          </span>
        </div>
        <LessonForm
          courseId={course.id}
          sections={sections.map((s) => ({ id: s.id, title: s.title }))}
        />
      </div>

      <SectionManager courseId={course.id} sections={sections} />

      {lessons.length === 0 ? (
        <EmptyState
          size="sm"
          icon={FileCheck}
          title="هنوز درسی نیست"
          description="با دکمه «افزودن درس» اولین درس را اضافه کن."
          className="border-ink-900/5 bg-white/[0.02] py-8"
        />
      ) : (
        <div className="flex flex-col gap-4">
          {groups.map((group) => (
            <div key={group.id ?? "general"}>
              <div className="mb-1.5 text-xs font-bold uppercase tracking-wide text-fg-secondary">
                {group.title}
              </div>
              <div className="flex flex-col gap-2">
                {group.lessons.map((l) => {
                  const meta = lessonTypeMeta(l.type, quizLessonIds.has(l.id));
                  return (
                    <div
                      key={l.id}
                      className="flex items-center justify-between rounded-lg border border-ink-900/5 bg-sand-50 px-4 py-3 transition-colors hover:border-ink-900/10 hover:bg-white/[0.06]"
                    >
                      <div className="flex items-center gap-3">
                        {meta.icon}
                        <div className="flex flex-col">
                          <span className="text-sm font-medium text-ink-900">{l.title}</span>
                          <span className="text-xs text-fg-secondary">
                            {toPersianDigits(l.durationMinutes)} دقیقه · {meta.label}
                            {l.isFree ? " · رایگان" : ""}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <StatusBadge status={l.published ? "PUBLISHED" : "DRAFT"}>
                          {l.published ? "منتشر" : "پیش‌نویس"}
                        </StatusBadge>
                        {!quizLessonIds.has(l.id) ? (
                          <QuizBuilder lessonId={l.id} lessonTitle={l.title} />
                        ) : null}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
