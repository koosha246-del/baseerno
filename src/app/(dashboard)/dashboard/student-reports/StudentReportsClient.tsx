"use client";

import { useState } from "react";
import {
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  FileText,
  Loader2,
  Sparkles,
  Target,
} from "lucide-react";
import { formatDate, toPersianDigits } from "@/lib/format";
import { EmptyState } from "@/components/shared/EmptyState";
import type { ReportRow } from "./types";

interface Props {
  initialReports: ReportRow[];
}

/** Student inbox for teacher-authored progress reports (گزارش کار). */
export function StudentReportsClient({ initialReports }: Props) {
  const [reports, setReports] = useState(initialReports);
  const [openId, setOpenId] = useState<string | null>(null);
  const [markingId, setMarkingId] = useState<string | null>(null);

  const unseen = reports.filter((report) => !report.seenAt).length;

  async function toggle(report: ReportRow) {
    const next = openId === report.id ? null : report.id;
    setOpenId(next);
    if (!next || report.seenAt || markingId) return;

    setMarkingId(report.id);
    try {
      const res = await fetch(`/api/student-reports/${report.id}/seen`, {
        method: "PATCH",
      });
      if (res.ok) {
        setReports((prev) =>
          prev.map((row) =>
            row.id === report.id
              ? { ...row, seenAt: new Date().toISOString() }
              : row,
          ),
        );
      }
    } catch {
      // Marking as seen is best-effort; the report stays readable.
    } finally {
      setMarkingId(null);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-ink-900">گزارش کار من</h1>
          <p className="mt-1 text-sm text-fg-secondary">
            گزارش‌های دوره‌ای که معلم‌ها برای شما نوشته‌اند.
          </p>
        </div>
        {unseen > 0 ? (
          <span className="rounded-full bg-blue-600/10 px-3 py-1 text-xs font-bold text-blue-700">
            {toPersianDigits(unseen)} گزارش جدید
          </span>
        ) : null}
      </div>

      {reports.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="هنوز گزارشی دریافت نکرده‌اید"
          description="وقتی معلم گزارش کار دوره‌ای را برای شما ارسال کند، اینجا نمایش داده می‌شود."
        />
      ) : (
        <ul className="flex flex-col gap-3">
          {reports.map((report) => {
            const open = openId === report.id;
            return (
              <li
                key={report.id}
                className="overflow-hidden rounded-2xl border border-ink-900/10 bg-white shadow-soft"
              >
                <button
                  type="button"
                  onClick={() => void toggle(report)}
                  className="flex w-full items-center gap-3 px-5 py-4 text-right transition-colors hover:bg-sand-50"
                  aria-expanded={open}
                >
                  <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-blue-600/10 text-blue-700">
                    {markingId === report.id ? (
                      <Loader2 className="size-5 animate-spin" />
                    ) : (
                      <FileText className="size-5" />
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-ink-900">{report.title}</span>
                      {!report.seenAt ? (
                        <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-[0.65rem] font-bold text-emerald-700">
                          جدید
                        </span>
                      ) : null}
                    </span>
                    <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-fg-muted">
                      <span className="inline-flex items-center gap-1">
                        <CalendarDays className="size-3.5" />
                        {formatDate(report.periodStart, "short")} تا{" "}
                        {formatDate(report.periodEnd, "short")}
                      </span>
                      {report.teacher ? <span>معلم: {report.teacher.name}</span> : null}
                      {report.course ? <span>دوره: {report.course.title}</span> : null}
                    </span>
                  </span>
                  <ChevronDown
                    className={`size-5 shrink-0 text-fg-muted transition-transform ${
                      open ? "rotate-180" : ""
                    }`}
                  />
                </button>

                {open ? (
                  <div className="border-t border-ink-900/10 px-5 py-4">
                    <p className="whitespace-pre-line text-sm leading-7 text-ink-600">
                      {report.summary}
                    </p>

                    <div className="mt-4 grid gap-4 sm:grid-cols-2">
                      <ReportList
                        title="نقاط قوت"
                        icon={<Sparkles className="size-4 text-emerald-600" />}
                        items={report.strengths}
                        tone="emerald"
                      />
                      <ReportList
                        title="نقاط تمرکز"
                        icon={<Target className="size-4 text-amber-600" />}
                        items={report.focusAreas}
                        tone="amber"
                      />
                    </div>

                    <p className="mt-4 flex items-center gap-1.5 text-[0.7rem] text-fg-muted">
                      <CheckCircle2 className="size-3.5 text-emerald-600" />
                      {report.seenAt
                        ? `اولین بازدید: ${formatDate(report.seenAt, "datetime")}`
                        : "با باز کردن این گزارش، مشاهده‌شدن آن ثبت می‌شود."}
                    </p>
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function ReportList({
  title,
  icon,
  items,
  tone,
}: {
  title: string;
  icon: React.ReactNode;
  items: string[];
  tone: "emerald" | "amber";
}) {
  if (items.length === 0) return null;
  return (
    <div
      className={
        tone === "emerald"
          ? "rounded-xl border border-emerald-200 bg-emerald-50/50 p-3"
          : "rounded-xl border border-amber-200 bg-amber-50/50 p-3"
      }
    >
      <p className="mb-2 flex items-center gap-1.5 text-xs font-bold text-ink-900">
        {icon}
        {title}
      </p>
      <ul className="flex flex-col gap-1.5 text-sm text-ink-600">
        {items.map((item, index) => (
          <li key={index} className="flex items-start gap-1.5">
            <span className="mt-2 size-1.5 shrink-0 rounded-full bg-current opacity-50" />
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}
