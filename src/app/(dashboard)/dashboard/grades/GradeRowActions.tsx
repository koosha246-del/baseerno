"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Trash2, Check, X, Loader2 } from "lucide-react";

interface Props {
  grade: { id: string; score: number; feedback: string | null };
}

/**
 * Inline edit/delete for a posted grade (B-05).
 * Server enforces ownership and writes an AuditLog entry for every change.
 */
export function GradeRowActions({ grade }: Props) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [score, setScore] = useState(String(grade.score));
  const [feedback, setFeedback] = useState(grade.feedback ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function save() {
    const numeric = Number(score);
    if (!Number.isFinite(numeric) || numeric < 0 || numeric > 20) {
      setError("نمره باید بین ۰ تا ۲۰ باشد.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const res = await fetch(`/api/grades/${grade.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ score: numeric, feedback: feedback.trim() || null }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "ویرایش نمره انجام نشد.");
        return;
      }
      setEditing(false);
      router.refresh();
    } catch {
      setError("اتصال به سرور برقرار نشد.");
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!window.confirm("این نمره حذف شود؟ این کار قابل بازگشت از رابط کاربری نیست.")) {
      return;
    }
    setBusy(true);
    setError("");
    try {
      const res = await fetch(`/api/grades/${grade.id}`, { method: "DELETE" });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "حذف نمره انجام نشد.");
        return;
      }
      router.refresh();
    } catch {
      setError("اتصال به سرور برقرار نشد.");
    } finally {
      setBusy(false);
    }
  }

  if (!editing) {
    return (
      <div className="flex flex-col items-start gap-1">
        <div className="flex items-center gap-1">
          <button
            onClick={() => setEditing(true)}
            className="rounded-md p-1.5 text-fg-secondary hover:bg-sand-100 hover:text-ink-900"
            aria-label="ویرایش نمره"
          >
            <Pencil className="size-4" />
          </button>
          <button
            onClick={() => void remove()}
            disabled={busy}
            className="rounded-md p-1.5 text-fg-secondary hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
            aria-label="حذف نمره"
          >
            {busy ? <Loader2 className="size-4 animate-spin" /> : <Trash2 className="size-4" />}
          </button>
        </div>
        {error ? <span className="text-[0.65rem] text-red-600">{error}</span> : null}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center gap-1.5">
        <input
          type="number"
          min={0}
          max={20}
          step={0.25}
          value={score}
          onChange={(e) => setScore(e.target.value)}
          dir="ltr"
          className="w-16 rounded-md border border-ink-900/10 bg-white px-2 py-1 text-sm focus:border-accent focus:outline-none"
          aria-label="نمره جدید"
        />
        <button
          onClick={() => void save()}
          disabled={busy}
          className="rounded-md bg-leaf-500/10 p-1.5 text-green-700 hover:bg-leaf-500/20 disabled:opacity-50"
          aria-label="ذخیره"
        >
          {busy ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
        </button>
        <button
          onClick={() => {
            setEditing(false);
            setError("");
            setScore(String(grade.score));
            setFeedback(grade.feedback ?? "");
          }}
          className="rounded-md p-1.5 text-fg-secondary hover:bg-sand-100"
          aria-label="انصراف"
        >
          <X className="size-4" />
        </button>
      </div>
      <input
        type="text"
        value={feedback}
        onChange={(e) => setFeedback(e.target.value)}
        placeholder="بازخورد (اختیاری)"
        maxLength={500}
        className="w-full min-w-40 rounded-md border border-ink-900/10 bg-white px-2 py-1 text-xs focus:border-accent focus:outline-none"
      />
      {error ? <span className="text-[0.65rem] text-red-600">{error}</span> : null}
    </div>
  );
}
