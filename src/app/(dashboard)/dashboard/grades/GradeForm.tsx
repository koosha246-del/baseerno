"use client";

import { useState } from "react";
import { Plus, CheckCircle } from "lucide-react";

interface Course {
  id: string;
  title: string;
}

interface Student {
  id: string;
  name: string;
}

interface Props {
  courses: Course[];
  students: Student[];
}

export function GradeForm({ courses, students }: Props) {
  const [open, setOpen] = useState(false);
  const [courseId, setCourseId] = useState("");
  const [userId, setUserId] = useState("");
  const [score, setScore] = useState("");
  const [feedback, setFeedback] = useState("");
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState("");

  async function handleSubmit() {
    setMsg("");
    setLoading(true);
    try {
      const res = await fetch("/api/grades", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId,
          courseId,
          score: Number(score),
          feedback: feedback || undefined,
        }),
      });
      if (res.ok) {
        setMsg("نمره با موفقیت ثبت شد.");
        setScore("");
        setFeedback("");
      } else {
        const data = await res.json().catch(() => ({}));
        setMsg(data.error ?? "خطایی رخ داد.");
      }
    } catch {
      setMsg("اتصال به سرور برقرار نشد. دوباره تلاش کنید.");
    } finally {
      setLoading(false);
    }
  }

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="flex items-center gap-2 rounded-lg bg-accent px-4 py-2.5 text-sm font-bold text-ink-900 hover:bg-accent-hover"
      >
        <Plus className="size-4" />
        ثبت نمره جدید
      </button>
    );
  }

  return (
    <div className="rounded-xl border border-ink-900/10 bg-white p-6">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-lg font-bold text-ink-900">ثبت نمره جدید</h2>
        <button onClick={() => setOpen(false)} className="text-sm text-fg-secondary hover:text-ink-900">
          بستن
        </button>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-medium text-fg-secondary">دوره</label>
          <select
            value={courseId}
            onChange={(e) => setCourseId(e.target.value)}
            className="w-full rounded-lg border border-ink-900/10 bg-sand-100 px-4 py-2.5 text-sm text-ink-900 focus:border-accent focus:outline-none"
          >
            <option value="">انتخاب دوره...</option>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>{c.title}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-fg-secondary">دانشجو</label>
          <select
            value={userId}
            onChange={(e) => setUserId(e.target.value)}
            className="w-full rounded-lg border border-ink-900/10 bg-sand-100 px-4 py-2.5 text-sm text-ink-900 focus:border-accent focus:outline-none"
          >
            <option value="">انتخاب دانشجو...</option>
            {students.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-fg-secondary">نمره (۰-۲۰)</label>
          <input
            type="number"
            min="0"
            max="20"
            step="0.5"
            value={score}
            onChange={(e) => setScore(e.target.value)}
            dir="ltr"
            placeholder="مثال: 18"
            className="w-full rounded-lg border border-ink-900/10 bg-sand-100 px-4 py-2.5 text-sm text-ink-900 placeholder:text-fg-muted focus:border-accent focus:outline-none"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-fg-secondary">بازخورد (اختیاری)</label>
          <input
            type="text"
            value={feedback}
            onChange={(e) => setFeedback(e.target.value)}
            placeholder="نظر استاد..."
            className="w-full rounded-lg border border-ink-900/10 bg-sand-100 px-4 py-2.5 text-sm text-ink-900 placeholder:text-fg-muted focus:border-accent focus:outline-none"
          />
        </div>
      </div>
      {msg ? <p className="mt-3 text-sm text-status-success">{msg}</p> : null}
      <button
        onClick={handleSubmit}
        disabled={loading || !courseId || !userId || !score}
        className="mt-4 flex items-center gap-2 rounded-lg bg-accent px-6 py-2.5 text-sm font-bold text-ink-900 hover:bg-accent-hover disabled:opacity-50"
      >
        <CheckCircle className="size-4" />
        {loading ? "در حال ثبت..." : "ثبت نمره"}
      </button>
    </div>
  );
}
