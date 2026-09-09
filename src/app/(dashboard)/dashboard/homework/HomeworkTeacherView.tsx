"use client";

import { useState, useEffect } from "react";
import {
  Plus,
  Inbox,
  ClipboardCheck,
  FileText,
  Download,
  Loader2,
  X,
  AlertCircle,
} from "lucide-react";
import { cn } from "@/lib/utils";

type CourseOption = { id: string; title: string };
type HomeworkItem = {
  id: string;
  title: string;
  description: string;
  dueDate: string;
  course: { id: string; title: string };
  _count?: { submissions: number };
};
type Submission = {
  id: string;
  status: "SUBMITTED" | "REVIEWED" | "NEEDS_REVISION" | "LATE";
  fileName: string;
  fileUrl: string;
  fileType: string;
  comment: string | null;
  teacherFeedback: string | null;
  submittedAt: string;
  student: { id: string; name: string; email: string };
};

const STATUS: Record<Submission["status"], { label: string; cls: string }> = {
  SUBMITTED: { label: "در انتظار بررسی", cls: "bg-blue-500/10 text-blue-700" },
  REVIEWED: { label: "بررسی‌شده", cls: "bg-leaf-500/10 text-leaf-500" },
  NEEDS_REVISION: { label: "نیاز به اصلاح", cls: "bg-sun-400/25 text-[#9a6a00]" },
  LATE: { label: "با تأخیر", cls: "bg-red-500/10 text-red-600" },
};

function faDateTime(d: string) {
  return new Intl.DateTimeFormat("fa-IR", { dateStyle: "medium", timeStyle: "short" }).format(
    new Date(d),
  );
}

export function HomeworkTeacherView({
  homework,
  courses,
}: {
  homework: HomeworkItem[];
  courses: CourseOption[];
}) {
  const [openForm, setOpenForm] = useState(false);
  const [reviewId, setReviewId] = useState<string | null>(null);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-ink-900">تکالیف</h1>
          <p className="mt-1 text-sm text-ink-600">
            تکلیف بسازید و ارسال‌های دانش‌آموزان خود را بررسی کنید.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setOpenForm((v) => !v)}
          className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-bold text-white shadow-soft hover:bg-blue-700"
        >
          <Plus className="size-4" />
          تکلیف جدید
        </button>
      </div>

      {openForm ? (
        <CreateHomeworkForm
          courses={courses}
          onCreated={() => {
            setOpenForm(false);
            window.location.reload();
          }}
        />
      ) : null}

      {homework.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-ink-900/15 bg-white py-16 text-center">
          <ClipboardCheck className="size-10 text-ink-400" />
          <p className="font-bold text-ink-900">هنوز تکلیفی نساخته‌اید</p>
          <p className="text-sm text-ink-600">با دکمه «تکلیف جدید» اولین تکلیف را بسازید.</p>
        </div>
      ) : (
        <div className="grid gap-4">
          {homework.map((hw) => (
            <article
              key={hw.id}
              className="rounded-2xl border border-ink-900/10 bg-white p-5 shadow-soft"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <span className="text-xs font-bold text-blue-700">{hw.course.title}</span>
                  <h2 className="mt-0.5 text-lg font-extrabold text-ink-900">{hw.title}</h2>
                  <p className="mt-1 line-clamp-2 text-sm text-ink-600">{hw.description}</p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-2">
                  <span className="rounded-full bg-sand-100 px-3 py-1 text-xs font-bold text-ink-600">
                    {hw._count ? `${toFa(hw._count.submissions)} ارسال` : "—"}
                  </span>
                  <button
                    type="button"
                    onClick={() => setReviewId(hw.id)}
                    className="inline-flex items-center gap-2 rounded-xl border border-ink-900/10 bg-white px-3 py-1.5 text-sm font-bold text-ink-900 hover:border-blue-500/40 hover:text-blue-700"
                  >
                    <Inbox className="size-4" />
                    بررسی ارسال‌ها
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {reviewId ? (
        <SubmissionsModal homeworkId={reviewId} onClose={() => setReviewId(null)} />
      ) : null}
    </div>
  );
}

function toFa(n: number) {
  return n.toLocaleString("fa-IR");
}

function CreateHomeworkForm({
  courses,
  onCreated,
}: {
  courses: CourseOption[];
  onCreated: () => void;
}) {
  const [courseId, setCourseId] = useState(courses[0]?.id ?? "");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  async function submit() {
    setErr("");
    if (!courseId || !title.trim() || !description.trim() || !dueDate) {
      setErr("همه فیلدها را پر کنید.");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/homework", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ courseId, title, description, dueDate: new Date(dueDate).toISOString() }),
      });
      if (!res.ok) {
        const e = await res.json().catch(() => ({}));
        throw new Error(e.error ?? "خطا در ثبت تکلیف.");
      }
      onCreated();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "خطای نامشخص.");
      setBusy(false);
    }
  }

  if (courses.length === 0) {
    return (
      <div className="rounded-2xl border border-sun-400/40 bg-sun-400/10 p-4 text-sm text-ink-900">
        برای ساخت تکلیف، حداقل یک دوره داشته باشید.
      </div>
    );
  }

  const inputCls =
    "w-full rounded-xl border border-ink-900/10 bg-white p-3 text-sm text-ink-900 placeholder:text-ink-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20";

  return (
    <div className="rounded-2xl border border-ink-900/10 bg-white p-5 shadow-soft">
      <h2 className="mb-4 text-base font-extrabold text-ink-900">تکلیف جدید</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label className="mb-1 block text-xs font-bold text-ink-600">دوره</label>
          <select value={courseId} onChange={(e) => setCourseId(e.target.value)} className={inputCls}>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>
        </div>
        <div className="sm:col-span-2">
          <label className="mb-1 block text-xs font-bold text-ink-600">عنوان</label>
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="مثال: تمرین(unit 3)" className={inputCls} />
        </div>
        <div>
          <label className="mb-1 block text-xs font-bold text-ink-600">مهلت ارسال</label>
          <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className={inputCls} dir="ltr" />
        </div>
        <div className="sm:col-span-2">
          <label className="mb-1 block text-xs font-bold text-ink-600">توضیحات</label>
          <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={3} className={inputCls} placeholder="دستورالکار تکلیف برای دانش‌آموز…" />
        </div>
      </div>
      {err ? <p className="mt-3 text-sm font-semibold text-red-600">{err}</p> : null}
      <div className="mt-4 flex gap-2">
        <button
          type="button"
          onClick={submit}
          disabled={busy}
          className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-blue-700 disabled:opacity-60"
        >
          {busy ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />}
          ثبت تکلیف
        </button>
      </div>
    </div>
  );
}

function SubmissionsModal({ homeworkId, onClose }: { homeworkId: string; onClose: () => void }) {
  const [items, setItems] = useState<Submission[] | null>(null);
  const [err, setErr] = useState("");
  const [reviewing, setReviewing] = useState<Submission | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch(`/api/homework/${homeworkId}/submissions`);
        if (!res.ok) throw new Error("خطا در دریافت ارسال‌ها.");
        const data = await res.json();
        setItems(data.submissions ?? []);
      } catch (e) {
        setErr(e instanceof Error ? e.message : "خطا.");
      }
    })();
  }, [homeworkId]);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink-900/50 p-4 backdrop-blur-sm sm:items-center" onClick={onClose}>
      <div className="w-full max-w-2xl rounded-2xl border border-ink-900/10 bg-white p-5 shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-extrabold text-ink-900">ارسال‌های این تکلیف</h3>
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-ink-400 hover:bg-sand-100" aria-label="بستن">
            <X className="size-5" />
          </button>
        </div>

        {err ? (
          <p className="text-sm text-red-600">{err}</p>
        ) : !items ? (
          <p className="flex items-center gap-2 py-6 text-sm text-ink-600"><Loader2 className="size-4 animate-spin" /> در حال بارگذاری…</p>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-8 text-center text-ink-600">
            <Inbox className="size-8 text-ink-400" />
            هنوز کسی تکلیف را ارسال نکرده است.
          </div>
        ) : (
          <div className="flex max-h-[60vh] flex-col gap-3 overflow-y-auto pl-1">
            {items.map((s) => (
              <div key={s.id} className="rounded-xl border border-ink-900/10 bg-sand-50 p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-bold text-ink-900">{s.student.name}</p>
                    <p className="text-xs text-ink-400" dir="ltr">{s.student.email}</p>
                    <p className="mt-1 text-xs text-ink-400">ارسال: {faDateTime(s.submittedAt)}</p>
                  </div>
                  <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-bold", STATUS[s.status].cls)}>
                    {STATUS[s.status].label}
                  </span>
                </div>

                {s.comment ? <p className="mt-2 text-sm text-ink-600">«{s.comment}»</p> : null}

                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <a
                    href={s.fileUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-ink-900/10 bg-white px-3 py-1.5 text-xs font-bold text-ink-900 hover:border-blue-500/40 hover:text-blue-700"
                  >
                    <FileText className="size-3.5" />
                    <span className="max-w-[160px] truncate">{s.fileName}</span>
                  </a>
                  <a
                    href={s.fileUrl}
                    download={s.fileName}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-ink-900/10 bg-white px-3 py-1.5 text-xs font-bold text-ink-900 hover:border-blue-500/40 hover:text-blue-700"
                  >
                    <Download className="size-3.5" />
                    دریافت
                  </a>
                  {s.status !== "REVIEWED" ? (
                    <button
                      type="button"
                      onClick={() => setReviewing(s)}
                      className="mr-auto inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-blue-700"
                    >
                      <ClipboardCheck className="size-3.5" />
                      ثبت بازخورد
                    </button>
                  ) : (
                    s.teacherFeedback ? (
                      <p className="mr-auto text-xs text-leaf-500">✓ بازخورد ثبت شد</p>
                    ) : null
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {reviewing ? (
        <ReviewForm
          submission={reviewing}
          homeworkId={homeworkId}
          onDone={() => {
            setReviewing(null);
            window.location.reload();
          }}
          onClose={() => setReviewing(null)}
        />
      ) : null}
    </div>
  );
}

function ReviewForm({
  submission,
  homeworkId,
  onDone,
  onClose,
}: {
  submission: Submission;
  homeworkId: string;
  onDone: () => void;
  onClose: () => void;
}) {
  const [status, setStatus] = useState<"REVIEWED" | "NEEDS_REVISION">("REVIEWED");
  const [feedback, setFeedback] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  async function save() {
    setErr("");
    if (!feedback.trim()) {
      setErr("بازخورد را وارد کنید.");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch(`/api/homework/${homeworkId}/submissions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ submissionId: submission.id, status, feedback }),
      });
      if (!res.ok) {
        const e = await res.json().catch(() => ({}));
        throw new Error(e.error ?? "خطا در ثبت بازخورد.");
      }
      onDone();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "خطای نامشخص.");
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-ink-900/60 p-4 backdrop-blur-sm sm:items-center" onClick={onClose}>
      <div className="w-full max-w-sm rounded-2xl border border-ink-900/10 bg-white p-5 shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-base font-extrabold text-ink-900">بازخورد — {submission.student.name}</h3>
          <button type="button" onClick={onClose} className="rounded-lg p-1 text-ink-400 hover:bg-sand-100" aria-label="بستن">
            <X className="size-5" />
          </button>
        </div>
        <div className="mb-3 flex gap-2">
          {(["REVIEWED", "NEEDS_REVISION"] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setStatus(s)}
              className={cn(
                "flex-1 rounded-xl border px-3 py-2 text-sm font-bold transition-colors",
                status === s ? "border-blue-600 bg-blue-600 text-white" : "border-ink-900/10 bg-white text-ink-600 hover:border-blue-500/40",
              )}
            >
              {s === "REVIEWED" ? "بررسی‌شده" : "نیاز به اصلاح"}
            </button>
          ))}
        </div>
        <textarea
          value={feedback}
          onChange={(e) => setFeedback(e.target.value)}
          rows={4}
          placeholder="بازخورد شما برای دانش‌آموز…"
          className="w-full rounded-xl border border-ink-900/10 bg-white p-3 text-sm text-ink-900 placeholder:text-ink-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
        />
        {err ? (
          <p className="mt-2 flex items-center gap-1 text-sm font-semibold text-red-600">
            <AlertCircle className="size-4" /> {err}
          </p>
        ) : null}
        <button
          type="button"
          onClick={save}
          disabled={busy}
          className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-blue-700 disabled:opacity-60"
        >
          {busy ? <Loader2 className="size-4 animate-spin" /> : <ClipboardCheck className="size-4" />}
          ثبت بازخورد
        </button>
      </div>
    </div>
  );
}
