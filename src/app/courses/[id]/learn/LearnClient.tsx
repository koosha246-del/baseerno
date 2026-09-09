"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Play,
  FileText,
  List,
  X,
  Check,
  CheckCircle2,
  Loader2,
  Trophy,
  HelpCircle,
  Lock,
  ChevronLeft,
} from "lucide-react";
import Link from "next/link";
import { ChatWidget } from "@/features/ai/ChatWidget";
import { VideoPlayer } from "@/components/shared/VideoPlayer";
import { QuizRunner } from "./QuizRunner";

/** Only allow http/https URLs for media src to prevent XSS. */
export function isSafeVideoUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export interface Lesson {
  id: string;
  title: string;
  type: string;
  videoUrl: string | null;
  durationMinutes: number;
  sortOrder: number;
  isFree: boolean;
  published: boolean;
  sectionId: string | null;
}

interface Section {
  id: string;
  title: string;
  sortOrder: number;
}

interface Props {
  course: { id: string; title: string; slug: string | null };
  lessons: Lesson[];
  sections: Section[];
  /** Lesson ids that have an attached quiz — drives the "📝" badge. */
  quizLessonIds: string[];
  /** When true, lessons unlock in order until the previous is complete. */
  requireSequential: boolean;
  /** Whether the viewer can access everything regardless of lock. */
  canBypassLock: boolean;
  initialLessonId: string | null;
  /** Lesson ids the student already completed (from the server). */
  completedLessonIds: string[];
}

/** Per-lesson resume position, stored locally (device, not account). */
const RESUME_PREFIX = "baseer-resume:";

export function LearnClient({
  course,
  lessons,
  sections,
  quizLessonIds,
  requireSequential,
  canBypassLock,
  initialLessonId,
  completedLessonIds,
}: Props) {
  const [completed, setCompleted] = useState<Set<string>>(
    () => new Set(completedLessonIds),
  );
  const quizSet = useMemo(() => new Set(quizLessonIds), [quizLessonIds]);

  const publishedLessons = useMemo(
    () => lessons.filter((l) => l.published),
    [lessons],
  );

  /** Ordered first-open lesson: completed + quiz lessons still need a pass. */
  const firstOpen = useMemo(() => {
    return (
      publishedLessons.find(
        (l) => !completedLessonIds.includes(l.id),
      ) ?? null
    );
  }, [publishedLessons, completedLessonIds]);

  const [activeLessonId, setActiveLessonId] = useState<string | null>(
    () => firstOpen?.id ?? initialLessonId,
  );
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [celebrate, setCelebrate] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const contentRef = useRef<HTMLDivElement>(null);

  const activeLesson = publishedLessons.find((l) => l.id === activeLessonId);

  const completedCount = publishedLessons.filter((l) => completed.has(l.id)).length;
  const progressPercent =
    publishedLessons.length === 0
      ? 0
      : Math.round((completedCount / publishedLessons.length) * 100);
  const allDone =
    publishedLessons.length > 0 && completedCount === publishedLessons.length;
  const isLessonDone = activeLesson ? completed.has(activeLesson.id) : false;

  const activeIndex = publishedLessons.findIndex((l) => l.id === activeLessonId);
  const prevLesson = activeIndex > 0 ? publishedLessons[activeIndex - 1] : undefined;
  const nextLesson =
    activeIndex >= 0 ? publishedLessons[activeIndex + 1] : undefined;

  /** Is a lesson still locked (sequential mode, mentor/admin bypass)? */
  function isLocked(lesson: Lesson): boolean {
    if (canBypassLock || !requireSequential) return false;
    if (completed.has(lesson.id)) return false; // never lock what's done
    const idx = publishedLessons.findIndex((l) => l.id === lesson.id);
    if (idx <= 0) return false;
    const prev = publishedLessons[idx - 1];
    if (!prev) return false;
    return !completed.has(prev.id);
  }

  function selectLesson(id: string) {
    const lesson = publishedLessons.find((l) => l.id === id);
    if (lesson && isLocked(lesson)) {
      setError("ابتدا درس قبلی را کامل کنید.");
      return;
    }
    setError(null);
    setActiveLessonId(id);
    setMobileMenuOpen(false);
  }

  const markComplete = useCallback(
    async (lessonId: string, opts?: { silent?: boolean }) => {
      const lesson = lessons.find((l) => l.id === lessonId);
      if (!lesson || completed.has(lessonId) || saving) return;
      setSaving(true);
      setError(null);
      try {
        const res = await fetch(`/api/lessons/${lessonId}/complete`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ courseId: course.id }),
        });
        if (!res.ok) {
          const data = (await res.json().catch(() => ({}))) as {
            error?: string;
            quizId?: string;
          };
          // Quiz gate: point the student at the runner instead of a dead end.
          if (data.quizId && !opts?.silent) {
            setError(data.error ?? "ابتدا در آزمون این درس قبول شوید.");
          } else if (!opts?.silent) {
            setError(data.error ?? "ثبت پیشرفت انجام نشد.");
          }
          return;
        }
        const data = (await res.json().catch(() => ({}))) as {
          completed?: boolean;
        };
        setCompleted((prev) => new Set(prev).add(lessonId));
        if (data.completed) setCelebrate(true);
      } catch {
        if (!opts?.silent) setError("اتصال به سرور برقرار نشد.");
      } finally {
        setSaving(false);
      }
    },
    [course.id, completed, lessons, saving],
  );

  /** Quiz passed → auto-mark the owning lesson done without extra clicks. */
  function handleQuizPassed(lessonId: string) {
    void markComplete(lessonId, { silent: true });
  }

  // Scroll the lesson content into view on change (useful on mobile).
  useEffect(() => {
    contentRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [activeLessonId]);

  const lessonIcon = (lesson: Lesson) => {
    if (isLocked(lesson)) return <Lock className="size-4 shrink-0 text-slate-500" />;
    if (completed.has(lesson.id)) {
      return <CheckCircle2 className="size-4 shrink-0 text-emerald-400" />;
    }
    if (quizSet.has(lesson.id)) {
      return <HelpCircle className="size-4 shrink-0 text-amber-400" />;
    }
    if (lesson.type === "video") {
      return <Play className="size-4 shrink-0" />;
    }
    if (lesson.type === "text") {
      return <FileText className="size-4 shrink-0" />;
    }
    return <CheckCircle2 className="size-4 shrink-0" />;
  };

  /** Group lessons by section (null sectionId → «عمومی», rendered last). */
  const grouped = useMemo(() => {
    const bySection = new Map<string | null, Lesson[]>();
    for (const lesson of lessons) {
      const key = lesson.sectionId ?? null;
      const arr = bySection.get(key) ?? [];
      arr.push(lesson);
      bySection.set(key, arr);
    }
    const out: Array<{ title: string; lessons: Lesson[] }> = [];
    for (const section of [...sections].sort((a, b) => a.sortOrder - b.sortOrder)) {
      const items = bySection.get(section.id);
      if (items && items.length > 0) out.push({ title: section.title, lessons: items });
    }
    const orphans = bySection.get(null);
    if (orphans && orphans.length > 0) out.push({ title: "عمومی", lessons: orphans });
    return out;
  }, [lessons, sections]);

  const resumeKey = activeLesson
    ? `${RESUME_PREFIX}${course.id}:${activeLesson.id}`
    : null;

  const progressBar = (
    <div className="px-4 pb-3 pt-1">
      <div className="mb-1.5 flex items-center justify-between text-xs text-slate-400">
        <span>
          {completedCount} از {publishedLessons.length} درس
        </span>
        <span className="font-bold text-slate-300">{progressPercent}٪</span>
      </div>
      <div
        className="h-1.5 overflow-hidden rounded-full bg-white/10"
        role="progressbar"
        aria-valuenow={progressPercent}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="پیشرفت دوره"
      >
        <div
          className="h-full rounded-full bg-emerald-400 transition-all duration-500"
          style={{ width: `${progressPercent}%` }}
        />
      </div>
    </div>
  );

  const lessonRow = (lesson: Lesson) => {
    const locked = isLocked(lesson);
    return (
      <button
        key={lesson.id}
        onClick={() => selectLesson(lesson.id)}
        disabled={locked}
        aria-disabled={locked}
        className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors ${
          activeLessonId === lesson.id
            ? "bg-accent text-white"
            : locked
              ? "cursor-not-allowed text-slate-600"
              : "text-slate-300 hover:bg-white/5"
        }`}
      >
        {lessonIcon(lesson)}
        <span className="truncate">{lesson.title}</span>
        <span className="mr-auto text-xs text-slate-400">
          {lesson.durationMinutes} د
        </span>
      </button>
    );
  };

  const lessonList = (
    <>
      {grouped.map((group) => (
        <div key={group.title} className="mb-1">
          <div className="px-3 pb-1 pt-2 text-[0.7rem] font-bold uppercase tracking-wide text-slate-500">
            {group.title}
          </div>
          {group.lessons.map(lessonRow)}
        </div>
      ))}
    </>
  );

  const renderMedia = (lesson: Lesson) => {
    if (quizSet.has(lesson.id)) {
      return (
        <QuizRunner
          lessonId={lesson.id}
          courseId={course.id}
          onPassed={() => handleQuizPassed(lesson.id)}
        />
      );
    }
    if (lesson.type === "text") {
      return (
        <div className="flex aspect-video w-full max-w-4xl items-center justify-center rounded-xl bg-slate-800">
          <div className="flex flex-col items-center gap-4 px-8 text-center text-slate-400">
            <FileText className="size-16" />
            <p>محتوای متنی این درس به‌زودی افزوده می‌شود.</p>
          </div>
        </div>
      );
    }
    if (!lesson.videoUrl) {
      return (
        <div className="flex aspect-video w-full max-w-4xl items-center justify-center rounded-xl bg-slate-800">
          <div className="flex flex-col items-center gap-4 text-slate-400">
            <Play className="size-16" />
            <p className="text-lg">ویدیو در دسترس نیست</p>
          </div>
        </div>
      );
    }
    if (!isSafeVideoUrl(lesson.videoUrl)) {
      return (
        <div className="flex aspect-video w-full max-w-4xl items-center justify-center rounded-xl bg-slate-800 text-slate-400">
          <p>آدرس ویدیو نامعتبر است.</p>
        </div>
      );
    }
    return (
      <div className="w-full max-w-4xl">
        <VideoPlayer src={lesson.videoUrl} title={lesson.title} resumeKey={resumeKey ?? undefined} />
      </div>
    );
  };

  return (
    <div className="flex min-h-screen bg-slate-950" dir="rtl">
      {/* Desktop sidebar */}
      <aside className="hidden w-80 shrink-0 border-l border-white/10 bg-slate-900 lg:block">
        <div className="border-b border-white/10 p-4">
          <Link
            href={`/courses/${course.slug ?? course.id}`}
            className="text-sm text-slate-400 hover:text-white"
          >
            ← بازگشت
          </Link>
          <h2 className="mt-2 font-bold text-white">{course.title}</h2>
        </div>
        {progressBar}
        <nav className="flex max-h-[calc(100vh-14rem)] flex-col gap-1 overflow-y-auto p-2">
          {lessonList}
        </nav>
      </aside>

      {/* Mobile lesson drawer */}
      {mobileMenuOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="absolute inset-0 bg-black/60"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="absolute inset-y-0 right-0 flex w-72 flex-col bg-slate-900 shadow-xl">
            <div className="flex items-center justify-between border-b border-white/10 p-4">
              <h2 className="font-bold text-white">{course.title}</h2>
              <button
                onClick={() => setMobileMenuOpen(false)}
                className="text-slate-400 hover:text-white"
                aria-label="بستن منو"
              >
                <X className="size-5" />
              </button>
            </div>
            {progressBar}
            <nav className="flex flex-1 flex-col gap-1 overflow-y-auto p-2">
              {lessonList}
            </nav>
          </div>
        </div>
      ) : null}

      {/* AI tutor */}
      <ChatWidget courseId={course.id} lessonTitle={activeLesson?.title} />

      {/* Main content */}
      <main id="main-content" className="flex-1">
        <div ref={contentRef} />
        {activeLesson ? (
          <div className="flex flex-col items-center justify-center p-4 sm:p-8">
            {/* Mobile: lesson menu toggle */}
            <div className="mb-4 w-full max-w-4xl lg:hidden">
              <button
                onClick={() => setMobileMenuOpen(true)}
                className="flex w-full items-center gap-2 rounded-lg border border-white/10 bg-slate-800 px-4 py-2.5 text-sm text-white"
              >
                <List className="size-4" />
                <span className="truncate">{activeLesson.title}</span>
                <span className="mr-auto text-xs text-slate-400">
                  {completedCount}/{publishedLessons.length} · {progressPercent}٪
                </span>
              </button>
            </div>

            {(celebrate || allDone) ? (
              <div className="mb-4 flex w-full max-w-4xl flex-wrap items-center gap-3 rounded-xl border border-emerald-400/30 bg-emerald-400/10 px-4 py-3 text-emerald-200">
                <Trophy className="size-6 shrink-0" />
                <div className="flex-1">
                  <p className="font-bold">تبریک! دوره را کامل کردید 🎉</p>
                  <p className="text-sm text-emerald-200/80">
                    گواهی‌نامه به‌صورت خودکار صادر شد و در داشبورد قابل دریافت است.
                  </p>
                </div>
                <Link
                  href="/dashboard/certificates"
                  className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-bold text-white hover:bg-emerald-600"
                >
                  دریافت گواهی
                </Link>
              </div>
            ) : null}


            {error ? (
              <p
                role="alert"
                className="mb-4 w-full max-w-4xl rounded-lg border border-red-400/30 bg-red-400/10 px-4 py-2.5 text-sm text-red-300"
              >
                {error}
              </p>
            ) : null}

            {renderMedia(activeLesson)}

            <h1 className="mt-6 text-xl font-bold text-white sm:text-2xl">
              {activeLesson.title}
            </h1>
            <p className="mt-2 text-sm text-slate-400">
              {activeLesson.durationMinutes} دقیقه
              {quizSet.has(activeLesson.id)
                ? " · این درس دارای آزمون است"
                : ""}
            </p>

            {/* Completion controls */}
            <div className="mt-6 flex w-full max-w-4xl flex-wrap items-center justify-center gap-3">
              {prevLesson ? (
                <button
                  onClick={() => selectLesson(prevLesson.id)}
                  className="flex items-center gap-1 rounded-xl border border-white/15 bg-slate-800 px-4 py-2.5 text-sm font-bold text-slate-200 transition-colors hover:bg-slate-700"
                >
                  <ChevronLeft className="size-4" />
                  درس قبلی
                </button>
              ) : null}

              {!quizSet.has(activeLesson.id) ? (
                isLessonDone ? (
                  <span className="flex items-center gap-2 rounded-xl border border-emerald-400/40 bg-emerald-400/10 px-5 py-2.5 text-sm font-bold text-emerald-300">
                    <Check className="size-4" />
                    این درس تکمیل شده است
                  </span>
                ) : (
                  <button
                    onClick={() => markComplete(activeLesson.id)}
                    disabled={saving}
                    className="flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-emerald-600 disabled:opacity-60"
                  >
                    {saving ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <Check className="size-4" />
                    )}
                    تکمیل این درس
                  </button>
                )
              ) : isLessonDone ? (
                <span className="flex items-center gap-2 rounded-xl border border-emerald-400/40 bg-emerald-400/10 px-5 py-2.5 text-sm font-bold text-emerald-300">
                  <Check className="size-4" />
                  درس با قبولی در آزمون تکمیل شد
                </span>
              ) : null}

              {nextLesson ? (
                <button
                  onClick={() => selectLesson(nextLesson.id)}
                  disabled={isLocked(nextLesson)}
                  className="rounded-xl border border-white/15 bg-slate-800 px-4 py-2.5 text-sm font-bold text-slate-200 transition-colors hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  درس بعدی →
                </button>
              ) : null}
            </div>
          </div>
        ) : (
          <div className="flex h-full items-center justify-center">
            <p className="text-slate-400">درسی انتخاب نشده</p>
          </div>
        )}
      </main>
    </div>
  );
}
