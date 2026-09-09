"use client";

import { useState } from "react";
import { Layers, Plus, Trash2 } from "lucide-react";

interface Section {
  id: string;
  title: string;
  sortOrder: number;
}

interface Props {
  courseId: string;
  sections: Section[];
}

/**
 * SectionManager — create/rename/delete chapters (فصل‌بندی) for one course.
 * Deleting a section detaches its lessons (they fall back to «عمومی»).
 */
export function SectionManager({ courseId, sections }: Props) {
  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  async function addSection() {
    if (!title.trim() || busy) return;
    setBusy(true);
    setMsg("");
    try {
      const res = await fetch("/api/sections", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ courseId, title: title.trim() }),
      });
      if (res.ok) {
        setTitle("");
        setAdding(false);
        window.location.reload();
      } else {
        const data = await res.json().catch(() => ({}));
        setMsg(data.error ?? "خطا در افزودن فصل.");
      }
    } catch {
      setMsg("اتصال به سرور برقرار نشد.");
    } finally {
      setBusy(false);
    }
  }

  async function removeSection(id: string) {
    if (!confirm("این فصل حذف شود؟ درس‌های آن به بخش «عمومی» منتقل می‌شوند.")) return;
    if (busy) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/sections/${id}`, { method: "DELETE" });
      if (res.ok) window.location.reload();
      else {
        const data = await res.json().catch(() => ({}));
        setMsg(data.error ?? "خطا در حذف فصل.");
      }
    } catch {
      setMsg("اتصال به سرور برقرار نشد.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mb-3 rounded-lg border border-ink-900/5 bg-sand-50 p-3">
      <div className="mb-2 flex items-center justify-between">
        <span className="flex items-center gap-1.5 text-xs font-bold text-fg-secondary">
          <Layers className="size-3.5" />
          فصل‌ها ({sections.length})
        </span>
        <button
          onClick={() => setAdding((v) => !v)}
          className="flex items-center gap-1 text-xs font-bold text-accent hover:underline"
        >
          <Plus className="size-3.5" />
          فصل جدید
        </button>
      </div>

      {sections.length > 0 ? (
        <ul className="flex flex-wrap gap-1.5">
          {sections.map((s) => (
            <li
              key={s.id}
              className="flex items-center gap-1.5 rounded-md bg-white px-2.5 py-1 text-xs text-ink-900 shadow-sm"
            >
              {s.title}
              <button
                onClick={() => removeSection(s.id)}
                disabled={busy}
                aria-label={`حذف فصل ${s.title}`}
                className="text-fg-muted hover:text-red-500 disabled:opacity-40"
              >
                <Trash2 className="size-3" />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-xs text-fg-muted">
          هنوز فصلی ندارید — درس‌ها زیرمجموعه «عمومی» نمایش داده می‌شوند.
        </p>
      )}

      {adding ? (
        <div className="mt-2 flex gap-2">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="مثال: فصل اول — حروف الفبا"
            className="flex-1 rounded-lg border border-ink-900/10 bg-white px-3 py-2 text-sm text-ink-900 focus:border-accent focus:outline-none"
          />
          <button
            onClick={() => void addSection()}
            disabled={busy || !title.trim()}
            className="rounded-lg bg-accent px-3 py-2 text-sm font-bold text-ink-900 hover:bg-accent-hover disabled:opacity-50"
          >
            افزودن
          </button>
        </div>
      ) : null}
      {msg ? <p className="mt-2 text-xs text-red-500">{msg}</p> : null}
    </div>
  );
}
