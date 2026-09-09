"use client";

import { useMemo, useState } from "react";
import { Clock, Lock, Unlock, X, PlayCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { toPersianDigits } from "@/lib/format";
import { VideoPlayer } from "@/components/shared/VideoPlayer";
import type { CourseCurriculumItem } from "../types";

interface CourseCurriculumProps {
  curriculum: CourseCurriculumItem[];
  /** Needed to fetch the free preview video URL client-side. */
  courseId: string;
  className?: string;
}

interface FreeLesson {
  id: string;
  title: string;
  videoUrl: string | null;
}

/** Group curriculum items by their sectionTitle, preserving order. */
function groupBySection(
  curriculum: CourseCurriculumItem[],
): Array<{ title: string; lessons: CourseCurriculumItem[] }> {
  const groups: Array<{ title: string; lessons: CourseCurriculumItem[] }> = [];
  for (const lesson of curriculum) {
    const title = lesson.sectionTitle ?? "عمومی";
    const last = groups[groups.length - 1];
    if (last && last.title === title) {
      last.lessons.push(lesson);
    } else {
      groups.push({ title, lessons: [lesson] });
    }
  }
  return groups;
}

/**
 * CourseCurriculum — expandable, section-grouped lesson list on the detail
 * page. Free lessons open an inline preview player (fetched from the public
 * lessons endpoint), so visitors can actually watch before paying.
 */
export function CourseCurriculum({ curriculum, courseId, className }: CourseCurriculumProps) {
  const [preview, setPreview] = useState<FreeLesson | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);

  const totalMinutes = curriculum.reduce((s, l) => s + l.durationMinutes, 0);
  const groups = useMemo(() => groupBySection(curriculum), [curriculum]);

  async function openPreview(lesson: CourseCurriculumItem) {
    if (!lesson.free) return;
    setPreviewError(null);
    setLoadingPreview(true);
    setPreview({ id: lesson.id, title: lesson.title, videoUrl: null });
    try {
      const res = await fetch(`/api/lessons?courseId=${encodeURIComponent(courseId)}`, {
        headers: { Accept: "application/json" },
      });
      if (!res.ok) throw new Error("failed");
      const data = (await res.json().catch(() => ({}))) as { lessons?: FreeLesson[] };
      const found = (data.lessons ?? []).find((l) => l.id === lesson.id);
      setPreview({
        id: lesson.id,
        title: lesson.title,
        videoUrl: found?.videoUrl ?? null,
      });
    } catch {
      setPreviewError("پیش‌نمایش در دسترس نیست.");
      setPreview(null);
    } finally {
      setLoadingPreview(false);
    }
  }

  return (
    <div className={cn("flex flex-col gap-3", className)}>
      <div className="flex items-center justify-between">
        <h3 className="font-display text-lg font-bold text-fg-primary">سرفصل‌های دوره</h3>
        <span className="text-sm text-fg-secondary">
          {toPersianDigits(curriculum.length)} درس • {toPersianDigits(Math.round(totalMinutes / 60))} ساعت
        </span>
      </div>

      <div className="flex flex-col gap-3">
        {groups.map((group) => (
          <div
            key={group.title}
            className="overflow-hidden rounded-2xl border border-app-border-subtle bg-surface"
          >
            <div className="flex items-center justify-between border-b border-app-border-subtle bg-surface-subtle px-5 py-3">
              <h4 className="text-sm font-bold text-fg-primary">{group.title}</h4>
              <span className="text-xs text-fg-muted">
                {toPersianDigits(group.lessons.length)} درس
              </span>
            </div>
            <ul className="flex flex-col divide-y divide-app-border-subtle">
              {group.lessons.map((lesson, idx) => (
                <li
                  key={lesson.id}
                  className="flex items-center gap-3 px-5 py-4 transition-colors hover:bg-surface-subtle"
                >
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent">
                    {lesson.free ? (
                      <Unlock className="size-4" />
                    ) : (
                      <Lock className="size-4" />
                    )}
                  </span>
                  <div className="flex flex-1 flex-col gap-0.5">
                    <span className="flex items-center gap-2 text-sm font-semibold text-fg-primary">
                      {toPersianDigits(idx + 1)}. {lesson.title}
                      {lesson.free ? (
                        <span className="rounded-pill bg-green-50 px-2 py-0.5 text-[0.65rem] font-bold text-green-700">
                          پیش‌نمایش رایگان
                        </span>
                      ) : null}
                    </span>
                    <span className="flex items-center gap-1 text-xs text-fg-muted">
                      <Clock className="size-3" />
                      {toPersianDigits(lesson.durationMinutes)} دقیقه
                    </span>
                  </div>
                  {lesson.free ? (
                    <button
                      type="button"
                      onClick={() => void openPreview(lesson)}
                      aria-label={`پیش‌نمایش ${lesson.title}`}
                      className="flex items-center gap-1.5 rounded-lg border border-app-border-subtle bg-surface px-3 py-1.5 text-xs font-bold text-accent transition-colors hover:bg-accent-soft"
                    >
                      <PlayCircle className="size-4" />
                      پیش‌نمایش
                    </button>
                  ) : null}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      {preview ? (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="پیش‌نمایش درس">
          <div className="absolute inset-0 bg-black/70" onClick={() => setPreview(null)} />
          <div className="relative w-full max-w-3xl rounded-2xl bg-slate-900 p-4 shadow-xl">
            <div className="mb-3 flex items-center justify-between">
              <h5 className="font-bold text-white">{preview.title}</h5>
              <button
                onClick={() => setPreview(null)}
                aria-label="بستن"
                className="text-slate-400 hover:text-white"
              >
                <X className="size-5" />
              </button>
            </div>
            {loadingPreview ? (
              <div className="flex aspect-video items-center justify-center rounded-xl bg-black">
                <span className="text-sm text-slate-400">در حال بارگذاری…</span>
              </div>
            ) : preview.videoUrl ? (
              <VideoPlayer src={preview.videoUrl} title={preview.title} />
            ) : (
              <div className="flex aspect-video items-center justify-center rounded-xl bg-black">
                <p className="text-sm text-slate-400">
                  {previewError ?? "ویدیو پیش‌نمایش برای این درس ثبت نشده است."}
                </p>
              </div>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
