import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { getCurrentUser } from "@/lib/auth/session";
import { repository } from "@/lib/db/repository";
import { LearnClient } from "./LearnClient";
import { siteConfig } from "@/config/site";

interface PageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  const course = await repository.findCourseBySlugOrId(id).catch(() => null);
  if (!course) return {};
  return {
    title: `${course.title} | ${siteConfig.name}`,
    description: course.subtitle,
    // Private, enrolled-only learning area — never index it.
    robots: {
      index: false,
      follow: false,
      googleBot: { index: false, follow: false },
    },
  };
}

export default async function LearnPage({ params }: PageProps) {
  const { id: courseIdOrSlug } = await params;
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  // Canonical/legacy both allowed in the URL (/courses/english-zero/learn or
  // /courses/c_fundamentals/learn); enrollment rows are keyed by the real
  // id, so resolve to the row first and key every lookup off course.id.
  const course = await repository.findCourseBySlugOrId(courseIdOrSlug);
  if (!course) notFound();
  const courseId = course.id;

  // Verify enrollment
  const enrollment = await repository.findEnrollment(user.id, courseId);
  if (!enrollment) {
    redirect(`/courses/${course.slug ?? courseId}`);
  }

  // Fetch lessons (mentors and admins see all; other teachers see published only)
  const isMentor = user.role === "TEACHER" && course.mentorId === user.id;
  const canBypassLock = user.role === "ADMIN" || isMentor;
  const lessons = canBypassLock
    ? await repository.listAllLessons(courseId)
    : await repository.listLessons(courseId);

  const [sections, quizLessonIds, completedLessonIds] = await Promise.all([
    repository.listSections(courseId).catch(() => []),
    repository
      .listQuizLessonIds(lessons.map((l) => l.id))
      .then((s) => Array.from(s))
      .catch(() => [] as string[]),
    canBypassLock
      ? Promise.resolve<string[]>([])
      : repository.listCompletedLessonIds(user.id, courseId).catch(() => []),
  ]);

  return (
    <LearnClient
      course={{
        id: course.id,
        title: course.title,
        slug: course.slug,
      }}
      lessons={lessons.map((l) => ({
        id: l.id,
        title: l.title,
        type: l.type,
        videoUrl: l.videoUrl,
        durationMinutes: l.durationMinutes,
        sortOrder: l.sortOrder,
        isFree: l.isFree,
        published: l.published,
        sectionId: l.sectionId,
      }))}
      sections={sections.map((s) => ({
        id: s.id,
        title: s.title,
        sortOrder: s.sortOrder,
      }))}
      quizLessonIds={quizLessonIds}
      requireSequential={course.requireSequential}
      canBypassLock={canBypassLock}
      initialLessonId={lessons[0]?.id ?? null}
      completedLessonIds={completedLessonIds}
    />
  );
}
