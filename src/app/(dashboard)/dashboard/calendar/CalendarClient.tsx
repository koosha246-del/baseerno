"use client";

import { useMemo, useState } from "react";
import {
  CalendarDays,
  GraduationCap,
  AlarmClock,
  PartyPopper,
  Sparkles,
  Plus,
  Trash2,
  Loader2,
} from "lucide-react";
import { cn } from "@/lib/utils";

type Ev = {
  id: string;
  title: string;
  type: "exam" | "deadline" | "event" | "holiday";
  date: string;
  courseId: string | null;
  course: { title: string } | null;
};

const TYPE_META: Record<Ev["type"], { label: string; Icon: typeof GraduationCap; cls: string }> = {
  exam: { label: "امتحان", Icon: GraduationCap, cls: "bg-red-500/10 text-red-600 border-red-500/25" },
  deadline: { label: "مهلت", Icon: AlarmClock, cls: "bg-sun-400/20 text-[#9a6a00] border-sun-400/40" },
  holiday: { label: "تعطیلات", Icon: PartyPopper, cls: "bg-leaf-500/10 text-leaf-500 border-leaf-500/25" },
  event: { label: "رویداد", Icon: Sparkles, cls: "bg-blue-500/10 text-blue-700 border-blue-500/25" },
};

function faDate(d: string) {
  return new Intl.DateTimeFormat("fa-IR", { dateStyle: "full" }).format(new Date(d));
}
function faDay(d: string) {
  return new Intl.DateTimeFormat("fa-IR", { day: "numeric", month: "long" }).format(new Date(d));
}
function faWeekday(d: string) {
  return new Intl.DateTimeFormat("fa-IR", { weekday: "long" }).format(new Date(d));
}

export function CalendarClient({
  events: initial,
  role,
  myCourses,
}: {
  events: Ev[];
  role: string;
  myCourses: Array<{ id: string; title: string }>;
}) {
  const [events, setEvents] = useState(initial);
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState("");
  const [type, setType] = useState<Ev["type"]>("event");
  const [date, setDate] = useState("");
  const [courseId, setCourseId] = useState<string>("__global__");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const canCreate = role === "TEACHER" || role === "ADMIN";

  // گروه‌بندی بر اساس تاریخ (روز)
  const grouped = useMemo(() => {
    const map = new Map<string, Ev[]>();
    for (const e of events) {
      const key = new Date(e.date).toISOString().slice(0, 10);
      const arr = map.get(key) ?? [];
      arr.push(e);
      map.set(key, arr);
    }
    return [...map.entries()];
  }, [events]);

  async function create() {
    setErr("");
    if (!title.trim() || !date) {
      setErr("عنوان و تاریخ را وارد کنید.");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/calendar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          type,
          date: new Date(date).toISOString(),
          courseId: courseId === "__global__" ? null : courseId,
        }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? "خطا");
      const { event } = await res.json();
      setEvents((prev) => [...prev, event].sort((a, b) => +new Date(a.date) - +new Date(b.date)));
      setTitle("");
      setShowForm(false);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "خطای نامشخص.");
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    const res = await fetch(`/api/calendar/${id}`, { method: "DELETE" });
    if (res.ok) setEvents((prev) => prev.filter((e) => e.id !== id));
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-ink-900">تقویم</h1>
          <p className="mt-1 text-sm text-ink-600">
            امتحان‌ها، مهلت‌ها و رویدادهای پیش‌رو — {events.length.toLocaleString("fa-IR")} مورد
          </p>
        </div>
        {canCreate ? (
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-bold text-white shadow-soft hover:bg-blue-700"
          >
            <Plus className="size-4" />
            رویداد جدید
          </button>
        ) : null}
      </div>

      {showForm && canCreate ? (
        <div className="rounded-2xl border border-ink-900/10 bg-white p-5 shadow-soft">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-bold text-ink-600">عنوان</label>
              <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="مثال: امتحان میان‌ترم" className="w-full rounded-xl border border-ink-900/10 bg-white p-2.5 text-sm text-ink-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-ink-600">نوع</label>
              <select value={type} onChange={(e) => setType(e.target.value as Ev["type"])} className="w-full rounded-xl border border-ink-900/10 bg-white p-2.5 text-sm text-ink-900 focus:border-blue-500 focus:outline-none">
                {Object.entries(TYPE_META).map(([k, m]) => (
                  <option key={k} value={k}>{m.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-ink-600">تاریخ</label>
              <input type="date" value={date} onChange={(e) => setDate(e.target.value)} dir="ltr" className="w-full rounded-xl border border-ink-900/10 bg-white p-2.5 text-sm text-ink-900 focus:border-blue-500 focus:outline-none" />
            </div>
            {myCourses.length > 0 ? (
              <div className="sm:col-span-2 lg:col-span-4">
                <label className="mb-1 block text-xs font-bold text-ink-600">دوره (خالی = سراسری، فقط ادمین)</label>
                <select value={courseId} onChange={(e) => setCourseId(e.target.value)} className="w-full rounded-xl border border-ink-900/10 bg-white p-2.5 text-sm text-ink-900 focus:border-blue-500 focus:outline-none">
                  <option value="__global__">سراسری (همه)</option>
                  {myCourses.map((c) => (
                    <option key={c.id} value={c.id}>{c.title}</option>
                  ))}
                </select>
              </div>
            ) : null}
          </div>
          {err ? <p className="mt-2 text-sm font-semibold text-red-600">{err}</p> : null}
          <button
            type="button"
            onClick={create}
            disabled={busy}
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-blue-700 disabled:opacity-60"
          >
            {busy ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />}
            ثبت رویداد
          </button>
        </div>
      ) : null}

      {grouped.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-ink-900/15 bg-white py-16 text-center">
          <CalendarDays className="size-10 text-ink-400" />
          <p className="font-bold text-ink-900">رویداد پیش‌رویی وجود ندارد</p>
          <p className="text-sm text-ink-600">امتحان‌ها و مهلت‌های جدید اینجا نمایش داده می‌شوند.</p>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {grouped.map(([day, dayEvents]) => (
            <div key={day} className="rounded-2xl border border-ink-900/10 bg-white p-4 shadow-soft">
              <p className="mb-3 text-sm font-extrabold text-ink-900">
                {faWeekday(dayEvents[0]!.date)} — {faDay(dayEvents[0]!.date)}
              </p>
              <div className="flex flex-col gap-2">
                {dayEvents.map((e) => {
                  const meta = TYPE_META[e.type] ?? TYPE_META.event;
                  return (
                    <div key={e.id} className={cn("flex items-center gap-3 rounded-xl border p-3", meta.cls)}>
                      <meta.Icon className="size-5 shrink-0" />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-bold text-ink-900">{e.title}</p>
                        <p className="text-xs opacity-80">
                          {meta.label}
                          {e.course ? ` · ${e.course.title}` : " · سراسری"}
                        </p>
                      </div>
                      {canCreate ? (
                        <button
                          type="button"
                          onClick={() => remove(e.id)}
                          className="rounded-lg p-1.5 text-ink-400 hover:bg-white/60 hover:text-red-600"
                          aria-label="حذف رویداد"
                        >
                          <Trash2 className="size-4" />
                        </button>
                      ) : null}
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
