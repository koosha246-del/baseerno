"use client";

import { useState, useEffect, useCallback } from "react";
import { Lock, Plus, Trash2, Loader2, Users, Pencil } from "lucide-react";
import { cn } from "@/lib/utils";

type Student = { id: string; name: string; email: string };
type Note = { id: string; content: string; createdAt: string; updatedAt: string };

function faDateTime(d: string) {
  return new Intl.DateTimeFormat("fa-IR", { dateStyle: "medium", timeStyle: "short" }).format(
    new Date(d),
  );
}

export function NotesClient({ students }: { students: Student[] }) {
  const [selected, setSelected] = useState<Student | null>(students[0] ?? null);
  const [notes, setNotes] = useState<Note[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [editing, setEditing] = useState<Note | null>(null);

  const load = useCallback(async (studentId: string) => {
    setLoading(true);
    setErr("");
    try {
      const res = await fetch(`/api/notes?studentId=${studentId}`);
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? "خطا");
      const data = await res.json();
      setNotes(data.notes ?? []);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "خطا.");
      setNotes([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (selected) load(selected.id);
  }, [selected, load]);

  async function addNote() {
    if (!selected || !draft.trim()) return;
    setBusy(true);
    setErr("");
    const res = await fetch("/api/notes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ studentId: selected.id, content: draft.trim() }),
    });
    setBusy(false);
    if (!res.ok) {
      setErr((await res.json().catch(() => ({}))).error ?? "خطا در ثبت یادداشت.");
      return;
    }
    setDraft("");
    load(selected.id);
  }

  async function removeNote(id: string) {
    await fetch(`/api/notes/${id}`, { method: "DELETE" });
    if (selected) load(selected.id);
  }

  async function saveEdit() {
    if (!editing || !editing.content.trim()) return;
    setBusy(true);
    const res = await fetch(`/api/notes/${editing.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content: editing.content }),
    });
    setBusy(false);
    if (res.ok) {
      setEditing(null);
      if (selected) load(selected.id);
    }
  }

  if (students.length === 0) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-ink-900/15 bg-white py-16 text-center">
        <Users className="size-10 text-ink-400" />
        <p className="font-bold text-ink-900">هنوز دانش‌آموزی به شما اختصاص نیافته است</p>
        <p className="text-sm text-ink-600">با ثبت‌نام دانش‌آموز در دوره‌های شما، این‌جا ظاهر می‌شوند.</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-ink-900/5 text-ink-600">
          <Lock className="size-5" />
        </span>
        <div>
          <h1 className="text-2xl font-extrabold text-ink-900">یادداشت‌های خصوصی معلم</h1>
          <p className="mt-1 text-sm text-ink-600">
            این یادداشت‌ها محرمانه‌اند و فقط توسط شما و مدیر قابل مشاهده‌اند — دانش‌آموز هرگز
            آن‌ها را نمی‌بیند.
          </p>
        </div>
      </div>

      {/* student chips */}
      <div className="flex flex-wrap gap-2">
        {students.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => { setSelected(s); setNotes(null); }}
            className={cn(
              "rounded-xl px-4 py-2 text-sm font-bold transition-colors",
              selected?.id === s.id
                ? "bg-blue-600 text-white shadow-soft"
                : "border border-ink-900/10 bg-white text-ink-900 hover:border-blue-500/40",
            )}
          >
            {s.name}
          </button>
        ))}
      </div>

      {selected ? (
        <div className="rounded-2xl border border-ink-900/10 bg-white p-5 shadow-soft">
          <h2 className="text-sm text-ink-600">
            یادداشت‌ها درباره‌ی <span className="font-bold text-ink-900">{selected.name}</span>
          </h2>

          {/* add box */}
          <div className="mt-4">
            <textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              rows={3}
              placeholder="نکته‌ای درباره عملکرد، نیاز یا پیشنهاد تمرینی…"
              className="w-full rounded-xl border border-ink-900/10 bg-sand-50 p-3 text-sm text-ink-900 placeholder:text-ink-400 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            />
            {err ? <p className="mt-2 text-sm font-semibold text-red-600">{err}</p> : null}
            <button
              type="button"
              onClick={addNote}
              disabled={busy || !draft.trim()}
              className="mt-3 inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-blue-700 disabled:opacity-60"
            >
              <Plus className="size-4" />
              افزودن یادداشت
            </button>
          </div>

          {/* list */}
          <div className="mt-5 flex flex-col gap-3">
            {loading ? (
              <p className="flex items-center gap-2 py-4 text-sm text-ink-600"><Loader2 className="size-4 animate-spin" /> در حال بارگذاری…</p>
            ) : !notes || notes.length === 0 ? (
              <p className="py-4 text-sm text-ink-400">هنوز یادداشتی ثبت نکرده‌اید.</p>
            ) : (
              notes.map((n) => (
                <div key={n.id} className="rounded-xl border border-ink-900/10 bg-sand-50 p-4">
                  {editing?.id === n.id ? (
                    <div>
                      <textarea
                        value={editing.content}
                        onChange={(e) => setEditing({ ...editing, content: e.target.value })}
                        rows={3}
                        className="w-full rounded-lg border border-ink-900/10 bg-white p-2 text-sm text-ink-900 focus:border-blue-500 focus:outline-none"
                      />
                      <div className="mt-2 flex gap-2">
                        <button type="button" onClick={saveEdit} disabled={busy} className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-60">ذخیره</button>
                        <button type="button" onClick={() => setEditing(null)} className="rounded-lg border border-ink-900/10 px-3 py-1.5 text-xs font-bold text-ink-600">انصراف</button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <p className="text-sm leading-7 whitespace-pre-line text-ink-900">{n.content}</p>
                      <div className="mt-2 flex items-center justify-between">
                        <span className="text-xs text-ink-400">آخرین ویرایش: {faDateTime(n.updatedAt)}</span>
                        <div className="flex gap-1">
                          <button type="button" onClick={() => setEditing({ ...n })} className="rounded-lg p-1.5 text-ink-400 hover:bg-blue-50 hover:text-blue-700" aria-label="ویرایش">
                            <Pencil className="size-4" />
                          </button>
                          <button type="button" onClick={() => removeNote(n.id)} className="rounded-lg p-1.5 text-ink-400 hover:bg-red-50 hover:text-red-600" aria-label="حذف">
                            <Trash2 className="size-4" />
                          </button>
                        </div>
                      </div>
                    </>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
