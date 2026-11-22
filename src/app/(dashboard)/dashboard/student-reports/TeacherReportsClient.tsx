"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  CalendarDays,
  CheckCheck,
  ChevronDown,
  FileText,
  Loader2,
  Pencil,
  Plus,
  Send,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { formatDate, toPersianDigits } from "@/lib/format";
import { EmptyState } from "@/components/shared/EmptyState";
import type { CourseOption, ReportRow, StudentOption } from "./types";

interface Props {
  initialReports: ReportRow[];
  students: StudentOption[];
  courses: CourseOption[];
}

interface FormState {
  studentId: string;
  courseId: string;
  title: string;
  periodStart: string;
  periodEnd: string;
  summary: string;
  strengths: string;
  focusAreas: string;
}

function todayInput(): string {
  return new Date().toISOString().slice(0, 10);
}

function daysAgoInput(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return date.toISOString().slice(0, 10);
}

function emptyForm(studentId: string): FormState {
  return {
    studentId,
    courseId: "",
    title: "",
    periodStart: daysAgoInput(30),
    periodEnd: todayInput(),
    summary: "",
    strengths: "",
    focusAreas: "",
  };
}

function splitLines(value: string): string[] {
  return value
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, 10);
}

/** Teacher workspace for writing and sending termly progress reports. */
export function TeacherReportsClient({ initialReports, students, courses }: Props) {
  const router = useRouter();
  const [reports, setReports] = useState(initialReports);
  const [openForm, setOpenForm] = useState(false);
  const [editing, setEditing] = useState<ReportRow | null>(null);
  const [form, setForm] = useState<FormState>(() => emptyForm(students[0]?.id ?? ""));
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [error, setError] = useState("");

  // Keep the list in sync after router.refresh() re-runs the server page.
  useEffect(() => {
    setReports(initialReports);
  }, [initialReports]);

  const drafts = reports.filter((report) => report.status === "DRAFT").length;
  const sent = reports.length - drafts;

  function openCreate() {
    setEditing(null);
    setForm(emptyForm(students[0]?.id ?? ""));
    setError("");
    setOpenForm(true);
  }

  function openEdit(report: ReportRow) {
    setEditing(report);
    setForm({
      studentId: report.studentId,
      courseId: report.courseId ?? "",
      title: report.title,
      periodStart: report.periodStart.slice(0, 10),
      periodEnd: report.periodEnd.slice(0, 10),
      summary: report.summary,
      strengths: report.strengths.join("\n"),
      focusAreas: report.focusAreas.join("\n"),
    });
    setError("");
    setOpenForm(true);
  }

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function save() {
    if (saving) return;
    setError("");

    if (!form.studentId) {
      setError("دانش‌آموز را انتخاب کنید.");
      return;
    }
    if (!form.title.trim()) {
      setError("عنوان گزارش را وارد کنید.");
      return;
    }
    if (form.summary.trim().length < 10) {
      setError("متن گزارش باید حداقل ۱۰ نویسه باشد.");
      return;
    }
    if (
      form.periodStart &&
      form.periodEnd &&
      new Date(form.periodEnd).getTime() < new Date(form.periodStart).getTime()
    ) {
      setError("پایان بازه نباید قبل از شروع آن باشد.");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        title: form.title.trim(),
        courseId: form.courseId || null,
        periodStart: form.periodStart,
        periodEnd: form.periodEnd,
        summary: form.summary.trim(),
        strengths: splitLines(form.strengths),
        focusAreas: splitLines(form.focusAreas),
      };

      const res = await fetch(
        editing ? `/api/student-reports/${editing.id}` : "/api/student-reports",
        {
          method: editing ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(
            editing ? payload : { ...payload, studentId: form.studentId },
          ),
        },
      );
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "ذخیره گزارش ناموفق بود.");
        return;
      }

      setOpenForm(false);
      setEditing(null);
      toast.success(editing ? "گزارش ویرایش شد." : "پیش‌نویس گزارش ساخته شد.");
      router.refresh();
    } catch {
      setError("اتصال به سرور برقرار نشد.");
    } finally {
      setSaving(false);
    }
  }

  async function send(report: ReportRow) {
    if (busyId) return;
    if (!window.confirm("این گزارش برای دانش‌آموز ارسال شود؟ بعد از ارسال قابل ویرایش نیست.")) {
      return;
    }
    setBusyId(report.id);
    try {
      const res = await fetch(`/api/student-reports/${report.id}/send`, {
        method: "POST",
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        toast.error(data.error ?? "ارسال گزارش ناموفق بود.");
        return;
      }
      toast.success("گزارش برای دانش‌آموز ارسال شد.");
      router.refresh();
    } catch {
      toast.error("اتصال به سرور برقرار نشد.");
    } finally {
      setBusyId(null);
    }
  }

  async function remove(report: ReportRow) {
    if (busyId) return;
    if (!window.confirm("این گزارش حذف شود؟")) return;
    setBusyId(report.id);
    try {
      const res = await fetch(`/api/student-reports/${report.id}`, {
        method: "DELETE",
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        toast.error(data.error ?? "حذف گزارش ناموفق بود.");
        return;
      }
      toast.success("گزارش حذف شد.");
      router.refresh();
    } catch {
      toast.error("اتصال به سرور برقرار نشد.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-ink-900">گزارش کار</h1>
          <p className="mt-1 text-sm text-fg-secondary">
            گزارش دوره‌ای برای دانش‌آموزان بنویسید و پس از بازبینی ارسال کنید.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          disabled={students.length === 0}
          className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-sm font-bold text-white shadow-soft transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Plus className="size-4" />
          گزارش جدید
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-ink-900/10 bg-white p-4 shadow-soft">
          <p className="text-xs text-fg-secondary">کل گزارش‌ها</p>
          <p className="mt-1 font-display text-2xl font-extrabold text-ink-900">
            {toPersianDigits(reports.length)}
          </p>
        </div>
        <div className="rounded-2xl border border-ink-900/10 bg-white p-4 shadow-soft">
          <p className="text-xs text-fg-secondary">پیش‌نویس</p>
          <p className="mt-1 font-display text-2xl font-extrabold text-amber-600">
            {toPersianDigits(drafts)}
          </p>
        </div>
        <div className="rounded-2xl border border-ink-900/10 bg-white p-4 shadow-soft">
          <p className="text-xs text-fg-secondary">ارسال‌شده</p>
          <p className="mt-1 font-display text-2xl font-extrabold text-emerald-600">
            {toPersianDigits(sent)}
          </p>
        </div>
      </div>

      {students.length === 0 ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50/60 px-4 py-3 text-sm text-amber-800">
          هنوز دانش‌آموزی به دوره‌های شما متصل نشده است. بعد از ثبت‌نام دانش‌آموز
          می‌توانید گزارش کار بنویسید.
        </div>
      ) : null}

      {reports.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="هنوز گزارشی نوشته نشده"
          description="با دکمه «گزارش جدید» اولین گزارش دوره‌ای را بسازید."
        />
      ) : (
        <ul className="flex flex-col gap-3">
          {reports.map((report) => {
            const open = openId === report.id;
            const isSent = report.status === "SENT";
            return (
              <li
                key={report.id}
                className="overflow-hidden rounded-2xl border border-ink-900/10 bg-white shadow-soft"
              >
                <div className="flex flex-wrap items-start gap-3 px-5 py-4">
                  <span
                    className={
                      isSent
                        ? "grid size-11 shrink-0 place-items-center rounded-xl bg-emerald-500/10 text-emerald-700"
                        : "grid size-11 shrink-0 place-items-center rounded-xl bg-amber-400/20 text-[#9a6a00]"
                    }
                  >
                    <FileText className="size-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-bold text-ink-900">{report.title}</h2>
                      <span
                        className={
                          isSent
                            ? "rounded-full bg-emerald-500/10 px-2 py-0.5 text-[0.65rem] font-bold text-emerald-700"
                            : "rounded-full bg-amber-400/25 px-2 py-0.5 text-[0.65rem] font-bold text-[#9a6a00]"
                        }
                      >
                        {isSent ? "ارسال‌شده" : "پیش‌نویس"}
                      </span>
                      {isSent && report.seenAt ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-blue-500/10 px-2 py-0.5 text-[0.65rem] font-bold text-blue-700">
                          <CheckCheck className="size-3" />
                          دیده‌شده
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-fg-muted">
                      <span className="inline-flex items-center gap-1">
                        <Users className="size-3.5" />
                        {report.student?.name ?? report.studentId.slice(0, 8)}
                      </span>
                      {report.course ? <span>دوره: {report.course.title}</span> : null}
                      <span className="inline-flex items-center gap-1">
                        <CalendarDays className="size-3.5" />
                        {formatDate(report.periodStart, "short")} تا{" "}
                        {formatDate(report.periodEnd, "short")}
                      </span>
                      {report.sentAt ? (
                        <span>ارسال: {formatDate(report.sentAt, "short")}</span>
                      ) : null}
                    </p>
                    {!open ? (
                      <p className="mt-2 line-clamp-2 text-sm text-fg-secondary">
                        {report.summary}
                      </p>
                    ) : null}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setOpenId(open ? null : report.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-ink-900/10 px-2.5 py-1.5 text-xs font-bold text-ink-900 hover:bg-sand-50"
                    >
                      <ChevronDown
                        className={`size-3.5 transition-transform ${open ? "rotate-180" : ""}`}
                      />
                      {open ? "بستن" : "مشاهده"}
                    </button>
                    {!isSent ? (
                      <button
                        type="button"
                        onClick={() => openEdit(report)}
                        className="inline-flex items-center gap-1 rounded-lg border border-ink-900/10 px-2.5 py-1.5 text-xs font-bold text-ink-900 hover:bg-sand-50"
                      >
                        <Pencil className="size-3.5" />
                        ویرایش
                      </button>
                    ) : null}
                    {!isSent ? (
                      <button
                        type="button"
                        onClick={() => void send(report)}
                        disabled={busyId === report.id}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                      >
                        {busyId === report.id ? (
                          <Loader2 className="size-3.5 animate-spin" />
                        ) : (
                          <Send className="size-3.5" />
                        )}
                        ارسال
                      </button>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => void remove(report)}
                      disabled={busyId === report.id}
                      className="inline-flex items-center gap-1 rounded-lg border border-red-500/20 px-2.5 py-1.5 text-xs font-bold text-red-600 hover:bg-red-50 disabled:opacity-50"
                    >
                      <Trash2 className="size-3.5" />
                      حذف
                    </button>
                  </div>
                </div>

                {open ? (
                  <div className="border-t border-ink-900/10 px-5 py-4">
                    <p className="whitespace-pre-line text-sm leading-7 text-ink-600">
                      {report.summary}
                    </p>
                    <div className="mt-4 grid gap-4 sm:grid-cols-2">
                      <ReportList title="نقاط قوت" items={report.strengths} tone="emerald" />
                      <ReportList title="نقاط تمرکز" items={report.focusAreas} tone="amber" />
                    </div>
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}

      {openForm ? (
        <div
          className="fixed inset-0 z-[100] flex items-start justify-center overflow-y-auto bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={editing ? "ویرایش گزارش کار" : "گزارش کار جدید"}
        >
          <button
            type="button"
            className="absolute inset-0 cursor-default"
            aria-label="بستن"
            onClick={() => setOpenForm(false)}
          />
          <div className="relative my-8 w-full max-w-2xl rounded-2xl border border-ink-900/10 bg-white p-5 shadow-xl sm:p-6">
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-ink-900">
                  {editing ? "ویرایش گزارش کار" : "گزارش کار جدید"}
                </h2>
                <p className="mt-1 text-xs text-fg-secondary">
                  گزارش فقط بعد از «ارسال» برای دانش‌آموز قابل مشاهده می‌شود.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpenForm(false)}
                className="rounded-lg p-1 text-fg-secondary hover:bg-sand-100 hover:text-ink-900"
                aria-label="بستن"
              >
                <X className="size-5" />
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-fg-secondary">
                  دانش‌آموز
                </label>
                <select
                  value={form.studentId}
                  onChange={(event) => update("studentId", event.target.value)}
                  disabled={!!editing}
                  className="w-full rounded-lg border border-ink-900/10 bg-sand-100 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none disabled:opacity-70"
                >
                  {students.map((student) => (
                    <option key={student.id} value={student.id}>
                      {student.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-fg-secondary">
                  دوره (اختیاری)
                </label>
                <select
                  value={form.courseId}
                  onChange={(event) => update("courseId", event.target.value)}
                  className="w-full rounded-lg border border-ink-900/10 bg-sand-100 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                >
                  <option value="">همه دوره‌ها</option>
                  {courses.map((course) => (
                    <option key={course.id} value={course.id}>
                      {course.title}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-fg-secondary">
                  عنوان گزارش
                </label>
                <input
                  type="text"
                  value={form.title}
                  onChange={(event) => update("title", event.target.value)}
                  maxLength={160}
                  placeholder="مثلاً: گزارش نیم‌ترم پاییز"
                  className="w-full rounded-lg border border-ink-900/10 bg-sand-100 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-fg-secondary">
                  شروع بازه
                </label>
                <input
                  type="date"
                  value={form.periodStart}
                  onChange={(event) => update("periodStart", event.target.value)}
                  dir="ltr"
                  className="w-full rounded-lg border border-ink-900/10 bg-sand-100 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-fg-secondary">
                  پایان بازه
                </label>
                <input
                  type="date"
                  value={form.periodEnd}
                  onChange={(event) => update("periodEnd", event.target.value)}
                  dir="ltr"
                  className="w-full rounded-lg border border-ink-900/10 bg-sand-100 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-fg-secondary">
                  متن گزارش
                </label>
                <textarea
                  value={form.summary}
                  onChange={(event) => update("summary", event.target.value)}
                  rows={5}
                  maxLength={5000}
                  placeholder="وضعیت کلی دانش‌آموز در این بازه، پیشرفت‌ها و توصیه‌ها…"
                  className="w-full rounded-lg border border-ink-900/10 bg-sand-100 px-3 py-2 text-sm leading-7 focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-fg-secondary">
                  نقاط قوت (هر مورد در یک خط)
                </label>
                <textarea
                  value={form.strengths}
                  onChange={(event) => update("strengths", event.target.value)}
                  rows={3}
                  placeholder={"تلفظ روان\nمشارکت فعال در کلاس"}
                  className="w-full rounded-lg border border-ink-900/10 bg-sand-100 px-3 py-2 text-sm leading-7 focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-fg-secondary">
                  نقاط تمرکز (هر مورد در یک خط)
                </label>
                <textarea
                  value={form.focusAreas}
                  onChange={(event) => update("focusAreas", event.target.value)}
                  rows={3}
                  placeholder={"تمرین نوشتاری\nافزایش دایره واژگان"}
                  className="w-full rounded-lg border border-ink-900/10 bg-sand-100 px-3 py-2 text-sm leading-7 focus:border-blue-500 focus:outline-none"
                />
              </div>
            </div>

            {error ? (
              <p role="alert" className="mt-3 text-sm text-red-600">
                {error}
              </p>
            ) : null}

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setOpenForm(false)}
                className="rounded-lg border border-ink-900/10 bg-white px-4 py-2 text-sm font-bold text-ink-900 hover:bg-sand-100"
              >
                انصراف
              </button>
              <button
                type="button"
                onClick={() => void save()}
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-5 py-2 text-sm font-bold text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {saving ? <Loader2 className="size-4 animate-spin" /> : null}
                {editing ? "ذخیره تغییرات" : "ساخت پیش‌نویس"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function ReportList({
  title,
  items,
  tone,
}: {
  title: string;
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
      <p className="mb-2 text-xs font-bold text-ink-900">{title}</p>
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
