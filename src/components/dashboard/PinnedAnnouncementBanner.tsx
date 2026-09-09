import { Pin } from "lucide-react";
import type { Repository } from "@/lib/db/repository";

type ActiveAnnouncement = Awaited<ReturnType<Repository["listActiveAnnouncements"]>>[number];

/**
 * Pinned announcement banner — shown at the very top of a dashboard when an
 * active pinned announcement exists. Visually stands out (sun accent) without
 * being loud; mirrors a pinned message in chat apps (see the spec).
 */
export function PinnedAnnouncementBanner({
  announcement,
}: {
  announcement: ActiveAnnouncement | null;
}) {
  if (!announcement) return null;
  return (
    <div
      role="region"
      aria-label="اعلان مهم سنجاق‌شده"
      className="flex items-start gap-3 rounded-2xl border border-sun-400/50 bg-sun-400/15 p-4 sm:p-5"
    >
      <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-xl bg-sun-400 text-ink-900">
        <Pin className="size-5" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[0.7rem] font-bold uppercase tracking-wide text-[#9a6a00]">
          اعلان مهم
        </p>
        <h2 className="mt-0.5 text-base font-extrabold text-ink-900 sm:text-lg">
          {announcement.title}
        </h2>
        <p className="mt-1 text-sm leading-7 whitespace-pre-line text-ink-600">
          {announcement.body}
        </p>
        <p className="mt-2 text-xs text-ink-400">
          منتشرشده توسط {announcement.author.name} ·{" "}
          {new Intl.DateTimeFormat("fa-IR", { dateStyle: "medium" }).format(
            new Date(announcement.publishAt),
          )}
        </p>
      </div>
    </div>
  );
}
