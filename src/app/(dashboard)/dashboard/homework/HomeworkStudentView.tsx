"use client";

import { useState } from "react";
import {
  UploadCloud,
  CheckCircle2,
  Clock,
  AlertTriangle,
  FileText,
  Loader2,
  X,
  RotateCcw,
} from "lucide-react";
import { cn } from "@/lib/utils";

type Submission = {
  id: string;
  status: "SUBMITTED" | "REVIEWED" | "NEEDS_REVISION" | "LATE";
  submittedAt: string;
  teacherFeedback: string | null;
};

type HomeworkItem = {
  id: string;
  title: string;
  description: string;
  dueDate: string;
  course: { id: string; title: string; mentor: { id: string; name: string } };
  submissions: Submission[];
};

const STATUS: Record<
  Submission["status"],
  { label: string; cls: string; Icon: typeof CheckCircle2 }
> = {
  SUBMITTED: { label: "ارسال‌شده", cls: "bg-blue-500/10 text-blue-700", Icon: CheckCircle2 },
  REVIEWED: { label: "بررسی‌شده", cls: "bg-leaf-500/10 text-leaf-500", Icon: CheckCircle2 },
  NEEDS_REVISION: { label: "نیاز به اصلاح", cls: "bg-sun-400/25 text-[#9a6a00]", Icon: RotateCcw },
  LATE: { label: "با تأخیر", cls: "bg-red-500/10 text-red-600", Icon: AlertTriangle },
};

function faDate(d: string) {
  return new Intl.DateTimeFormat("fa-IR", { dateStyle: "medium" }).format(new Date(d));
}
function faDateTime(d: string) {
  return new Intl.DateTimeFormat("fa-IR", { dateStyle: "medium", timeStyle: "short" }).format(
    new Date(d),
  );
}

export function HomeworkStudentView({ homework }: { homework: HomeworkItem[] }) {
  const [active, setActive] = useState<HomeworkItem | null>(null);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-extrabold text-ink-900">تکالیف من</h1>
        <p className="mt-1 text-sm text-ink-600">
          تکالیف دوره‌هایی که در آن‌ها ثبت‌نام کرده‌اید. برای هر تکلیف فایل خود را بارگذاری کنید.
        </p>
      </div>

      {homework.length === 0 ? (
        <EmptyState />
      ) : (
        <div className="grid gap-4">
          {homework.map((hw) => {
            const sub = hw.submissions[0];
            const overdue = !sub && new Date(hw.dueDate) < new Date();
            return (
              <article
                key={hw.id}
                className="rounded-2xl border border-ink-900/10 bg-white p-5 shadow-soft"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <span className="text-xs font-bold text-blue-700">{hw.course.title}</span>
                    <h2 className="mt-0.5 text-lg font-extrabold text-ink-900">{hw.title}</h2>
                    <p className="mt-1 text-sm leading-7 text-ink-600">{hw.description}</p>
                    <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-ink-400">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="size-3.5" />
                        مهلت: {faDate(hw.dueDate)}
                      </span>
                      <span>معلم: {hw.course.mentor.name}</span>
                    </div>
                  </div>
                  <div className="shrink-0">
                    {sub ? (
                      <span
                        className={cn(
                          "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold",
                          STATUS[sub.status].cls,
                        )}
                      >
                        {(() => {
                          const { label, Icon } = STATUS[sub.status];
                          return (
                            <>
                              <Icon className="size-3.5" />
                              {label}
                            </>
                          );
                        })()}
                      </span>
                    ) : (
                      <span
                        className={cn(
                          "rounded-full px-3 py-1 text-xs font-bold",
                          overdue ? "bg-red-500/10 text-red-600" : "bg-sand-100 text-ink-600",
                        )}
                      >
                        {overdue ? "از مهلت گذشته" : "ارسال‌نشده"}
                      </span>
                    )}
                  </div>
                </div>

                {sub?.teacherFeedback ? (
                  <div className="mt-3 rounded-xl bg-sand-50 p-3 text-sm">
                    <span className="font-bold text-ink-900">بازخورد معلم: </span>
                    <span className="text-ink-600">{sub.teacherFeedback}</span>
                    <p className="mt-1 text-xs text-ink-400">
                      ارسال در {faDateTime(sub.submittedAt)}
                    </p>
                  </div>
                ) : null}

                <div className="mt-4">
                  <button
                    type="button"
                    onClick={() => setActive(hw)}
                    className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-bold text-white shadow-soft transition-colors hover:bg-blue-700 active:translate-y-px"
                  >
                    <UploadCloud className="size-4" />
                    {sub ? "جایگزینی فایل" : "بارگذاری و ارسال تکلیف"}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {active ? <UploadModal hw={active} onClose={() => setActive(null)} /> : null}
    </div>
  );
}

function EmptyState() {
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-ink-900/15 bg-white py-16 text-center">
      <FileText className="size-10 text-ink-400" />
      <p className="font-bold text-ink-900">هنوز تکلیفی برایتان ثبت نشده است</p>
      <p className="text-sm text-ink-600">
        وقتی معلم تکلیفی در دوره‌های شما تعریف کند، همین‌جا نمایش داده می‌شود.
      </p>
    </div>
  );
}

function UploadModal({ hw, onClose }: { hw: HomeworkItem; onClose: () => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  async function submit() {
    if (!file) {
      setErr("لطفاً یک فایل انتخاب کنید.");
      return;
    }
    setErr("");
    setBusy(true);
    try {
      // 1) upload file to Cloudinary (documents allowed under homework folder)
      const fd = new FormData();
      fd.set("file", file);
      fd.set("folder", "homework");
      const upRes = await fetch("/api/upload", { method: "POST", body: fd });
      if (!upRes.ok) {
        const e = await upRes.json().catch(() => ({}));
        throw new Error(e.error ?? "آپلود فایل ناموفق بود.");
      }
      const up = await upRes.json();

      // 2) register the submission against this homework
      const res = await fetch(`/api/homework/${hw.id}/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fileUrl: up.url,
          fileName: file.name,
          fileSize: file.size,
          fileType: file.type || "application/octet-stream",
          comment: comment.trim() || undefined,
        }),
      });
      if (!res.ok) {
        const e = await res.json().catch(() => ({}));
        throw new Error(e.error ?? "ثبت تکلیف ناموفق بود.");
      }
      window.location.reload();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "خطای نامشخص.");
      setBusy(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink-900/50 p-4 backdrop-blur-sm sm:items-center"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-ink-900/10 bg-white p-5 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-bold text-blue-700">{hw.course.title}</p>
            <h3 className="text-lg font-extrabold text-ink-900">{hw.title}</h3>
            <p className="mt-0.5 text-xs text-ink-400">مهلت: {faDate(hw.dueDate)}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-ink-400 hover:bg-sand-100 hover:text-ink-900"
            aria-label="بستن"
          >
            <X className="size-5" />
          </button>
        </div>

        <label className="mt-2 block text-xs font-bold text-ink-600">فایل تکلیف</label>
        <input
          type="file"
          accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.jpg,.jpeg,.png,.zip"
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          className="mt-1 w-full rounded-xl border border-ink-900/10 bg-sand-50 p-3 text-sm text-ink-900 file:ml-0 file:mr-3 file:rounded-lg file:border-0 file:bg-blue-50 file:px-3 file:py-1.5 file:text-sm file:font-bold file:text-blue-700"
        />
        <p className="mt-1 text-[0.7rem] text-ink-400">
          PDF، Word، PowerPoint، Excel، تصویر یا ZIP — حداکثر ۲۰ مگابایت
        </p>

        <label className="mt-3 block text-xs font-bold text-ink-600">توضیح (اختیاری)</label>
        <textarea
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          rows={3}
          placeholder="اگر نکته‌ای برای معلم دارید بنویسید…"
          className="mt-1 w-full rounded-xl border border-ink-900/10 bg-white p-3 text-sm text-ink-900 placeholder:text-ink-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
        />

        {err ? (
          <p className="mt-3 rounded-xl bg-red-500/10 px-3 py-2 text-sm font-semibold text-red-600">
            {err}
          </p>
        ) : null}

        <button
          type="button"
          onClick={submit}
          disabled={busy || !file}
          className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-3 text-sm font-bold text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {busy ? (
            <>
              <Loader2 className="size-4 animate-spin" />
              در حال ارسال…
            </>
          ) : (
            <>
              <UploadCloud className="size-4" />
              ثبت نهایی تکلیف
            </>
          )}
        </button>
      </div>
    </div>
  );
}
