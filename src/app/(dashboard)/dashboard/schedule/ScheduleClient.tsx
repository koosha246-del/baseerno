"use client";

import { useState } from "react";
import { CalendarDays, Clock, MapPin, Plus, Trash2, Loader2, User } from "lucide-react";
import { cn } from "@/lib/utils";

type Slot = {
  id: string;
  courseId: string;
  weekday: number;
  startTime: string;
  endTime: string;
  room: string | null;
  course: { id: string; title: string; mentor?: { name: string } | null };
};

const WEEKDAYS = ["شنبه", "یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه", "جمعه"];

const SLOT_COLORS = [
  "bg-blue-500/10 border-blue-500/30 text-blue-700",
  "bg-leaf-500/10 border-leaf-500/30 text-leaf-500",
  "bg-sun-400/20 border-sun-400/40 text-[#9a6a00]",
  "bg-tangerine-500/10 border-tangerine-500/30 text-tangerine-500",
];

export function ScheduleClient({
  slots: initialSlots,
  weekdays,
  role,
  myCourses,
}: {
  slots: Slot[];
  weekdays: string[];
  role: string;
  myCourses: Array<{ id: string; title: string }>;
}) {
  const [slots, setSlots] = useState(initialSlots);
  const [showForm, setShowForm] = useState(false);
  const [courseId, setCourseId] = useState(myCourses[0]?.id ?? "");
  const [weekday, setWeekday] = useState(0);
  const [startTime, setStartTime] = useState("16:00");
  const [endTime, setEndTime] = useState("17:30");
  const [room, setRoom] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const canEdit = role === "TEACHER" || role === "ADMIN";

  async function addSlot() {
    setErr("");
    if (!courseId) return;
    setBusy(true);
    try {
      const res = await fetch("/api/schedule", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ courseId, weekday, startTime, endTime, room: room || undefined }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? "خطا");
      const { slot } = await res.json();
      setSlots((prev) => [...prev, slot].sort((a, b) => a.weekday - b.weekday || a.startTime.localeCompare(b.startTime)));
      setShowForm(false);
      setRoom("");
    } catch (e) {
      setErr(e instanceof Error ? e.message : "خطای نامشخص.");
    } finally {
      setBusy(false);
    }
  }

  async function removeSlot(id: string) {
    const res = await fetch(`/api/schedule/${id}`, { method: "DELETE" });
    if (res.ok) setSlots((prev) => prev.filter((s) => s.id !== id));
  }

  const inputCls =
    "w-full rounded-xl border border-ink-900/10 bg-white p-2.5 text-sm text-ink-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20";

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-ink-900">برنامه هفتگی</h1>
          <p className="mt-1 text-sm text-ink-600">
            کلاس‌های هفته — {slots.length.toLocaleString("fa-IR")} ساعت ثبت‌شده
          </p>
        </div>
        {canEdit && myCourses.length > 0 ? (
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-bold text-white shadow-soft hover:bg-blue-700"
          >
            <Plus className="size-4" />
            افزودن ساعت کلاس
          </button>
        ) : null}
      </div>

      {showForm && canEdit ? (
        <div className="rounded-2xl border border-ink-900/10 bg-white p-5 shadow-soft">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <div className="sm:col-span-2 lg:col-span-1">
              <label className="mb-1 block text-xs font-bold text-ink-600">دوره</label>
              <select value={courseId} onChange={(e) => setCourseId(e.target.value)} className={inputCls}>
                {myCourses.map((c) => (
                  <option key={c.id} value={c.id}>{c.title}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-ink-600">روز</label>
              <select value={weekday} onChange={(e) => setWeekday(Number(e.target.value))} className={inputCls}>
                {weekdays.map((d, i) => (
                  <option key={d} value={i}>{d}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-ink-600">شروع</label>
              <input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} className={inputCls} dir="ltr" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-ink-600">پایان</label>
              <input type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} className={inputCls} dir="ltr" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-ink-600">کلاس/اتاق (اختیاری)</label>
              <input value={room} onChange={(e) => setRoom(e.target.value)} placeholder="کلاس ۲۰۱" className={inputCls} />
            </div>
          </div>
          {err ? <p className="mt-2 text-sm font-semibold text-red-600">{err}</p> : null}
          <button
            type="button"
            onClick={addSlot}
            disabled={busy}
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-blue-700 disabled:opacity-60"
          >
            {busy ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />}
            ثبت در برنامه
          </button>
        </div>
      ) : null}

      {slots.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-ink-900/15 bg-white py-16 text-center">
          <CalendarDays className="size-10 text-ink-400" />
          <p className="font-bold text-ink-900">برنامه‌ای ثبت نشده است</p>
          <p className="text-sm text-ink-600">
            {canEdit ? "ساعت کلاس‌های خود را اضافه کنید." : "وقتی معلم برنامه را ثبت کند، اینجا می‌بینید."}
          </p>
        </div>
      ) : (
        <>
          {/* Desktop: weekly grid */}
          <div className="hidden overflow-hidden rounded-2xl border border-ink-900/10 bg-white shadow-soft lg:block">
            <div className="grid grid-cols-7 divide-x divide-x-reverse divide-ink-900/5">
              {WEEKDAYS.map((day, d) => {
                const daySlots = slots.filter((s) => s.weekday === d);
                return (
                  <div key={day} className={cn("min-h-[280px] p-2", d === 6 && "bg-sand-50")}>
                    <p className="mb-2 border-b border-ink-900/10 pb-2 text-center text-xs font-extrabold text-ink-900">
                      {day}
                    </p>
                    <div className="flex flex-col gap-1.5">
                      {daySlots.map((s) => {
                        const color = SLOT_COLORS[s.courseId.length % SLOT_COLORS.length]!;
                        return (
                          <div key={s.id} className={cn("rounded-lg border p-2 text-[0.7rem] leading-5", color)}>
                            <p className="font-bold">{s.course.title}</p>
                            <p className="inline-flex items-center gap-1" dir="ltr">
                              <Clock className="size-3" />
                              {s.startTime}–{s.endTime}
                            </p>
                            {s.room ? (
                              <p className="inline-flex items-center gap-1"><MapPin className="size-3" />{s.room}</p>
                            ) : null}
                            {canEdit ? (
                              <button
                                type="button"
                                onClick={() => removeSlot(s.id)}
                                className="mt-1 text-red-600/70 hover:text-red-600"
                                aria-label="حذف"
                              >
                                <Trash2 className="size-3" />
                              </button>
                            ) : null}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Mobile: day-grouped list */}
          <div className="flex flex-col gap-4 lg:hidden">
            {WEEKDAYS.map((day, d) => {
              const daySlots = slots.filter((s) => s.weekday === d);
              if (daySlots.length === 0) return null;
              return (
                <div key={day}>
                  <p className="mb-2 text-sm font-extrabold text-ink-900">{day}</p>
                  <div className="flex flex-col gap-2">
                    {daySlots.map((s) => (
                      <div key={s.id} className="rounded-xl border border-ink-900/10 bg-white p-3 shadow-soft">
                        <p className="text-sm font-bold text-ink-900">{s.course.title}</p>
                        <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-ink-600">
                          <span className="inline-flex items-center gap-1" dir="ltr">
                            <Clock className="size-3.5" />{s.startTime}–{s.endTime}
                          </span>
                          {s.room ? (
                            <span className="inline-flex items-center gap-1"><MapPin className="size-3.5" />{s.room}</span>
                          ) : null}
                          {s.course.mentor ? (
                            <span className="inline-flex items-center gap-1"><User className="size-3.5" />{s.course.mentor.name}</span>
                          ) : null}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
