"use client";

import { useState } from "react";
import { ClipboardCheck, Loader2, ChevronDown } from "lucide-react";

export interface QuizReviewItem {
  attemptId: string;
  quizId: string;
  quizTitle: string;
  lessonTitle: string;
  studentName: string;
  submittedAt: string | null;
  provisionalScore: number;
  questions: Array<{
    id: string;
    text: string;
    points: number;
    answer: string;
    reference: string | null;
  }>;
}

/**
 * QuizReviewPanel — the teacher side of written-answer grading (B-01/B-03).
 * Each pending attempt lists the written answers; awarding points for every
 * question finalizes the score server-side.
 */
export function QuizReviewPanel({ items }: { items: QuizReviewItem[] }) {
  const [openId, setOpenId] = useState<string | null>(null);
  const [scores, setScores] = useState<Record<string, Record<string, number>>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [done, setDone] = useState<Set<string>>(() => new Set());

  if (items.length === 0) return null;

  async function submit(item: QuizReviewItem) {
    const row = scores[item.attemptId] ?? {};
    const missing = item.questions.some((q) => row[q.id] === undefined);
    if (missing) {
      setErrors((prev) => ({ ...prev, [item.attemptId]: "برای همه سؤال‌ها نمره وارد کنید." }));
      return;
    }
    setBusyId(item.attemptId);
    setErrors((prev) => ({ ...prev, [item.attemptId]: "" }));
    try {
      const res = await fetch(
        `/api/quizzes/${item.quizId}/attempts/${item.attemptId}/review`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            scores: item.questions.map((q) => ({
              questionId: q.id,
              points: Number(row[q.id]),
            })),
          }),
        },
      );
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setErrors((prev) => ({
          ...prev,
          [item.attemptId]: data.error ?? "ثبت نمره انجام نشد.",
        }));
        return;
      }
      setDone((prev) => new Set(prev).add(item.attemptId));
    } catch {
      setErrors((prev) => ({
        ...prev,
        [item.attemptId]: "اتصال به سرور برقرار نشد.",
      }));
    } finally {
      setBusyId(null);
    }
  }

  const pending = items.filter((item) => !done.has(item.attemptId));

  return (
    <div className="rounded-xl border border-amber-500/30 bg-amber-50/60 p-5">
      <div className="mb-3 flex items-center gap-2">
        <ClipboardCheck className="size-5 text-[#9a6a00]" />
        <h2 className="text-sm font-bold text-ink-900">
          آزمون‌های در انتظار تصحیح ({pending.length.toLocaleString("fa-IR")})
        </h2>
      </div>

      {pending.length === 0 ? (
        <p className="text-xs text-fg-secondary">همه پاسخ‌های تشریحی تصحیح شده‌اند.</p>
      ) : (
        <div className="flex flex-col gap-2">
          {pending.map((item) => {
            const open = openId === item.attemptId;
            const row = scores[item.attemptId] ?? {};
            return (
              <div key={item.attemptId} className="rounded-lg border border-ink-900/10 bg-white">
                <button
                  onClick={() => setOpenId(open ? null : item.attemptId)}
                  className="flex w-full items-center justify-between gap-3 px-4 py-3 text-right"
                >
                  <span className="text-sm font-medium text-ink-900">
                    {item.studentName} — {item.quizTitle}
                    <span className="mr-2 text-xs text-fg-secondary">
                      ({item.lessonTitle})
                    </span>
                  </span>
                  <ChevronDown
                    className={`size-4 shrink-0 text-fg-secondary transition-transform ${
                      open ? "rotate-180" : ""
                    }`}
                  />
                </button>

                {open ? (
                  <div className="flex flex-col gap-3 border-t border-ink-900/10 px-4 py-3">
                    {item.questions.map((q) => (
                      <div key={q.id} className="rounded-lg bg-sand-50 p-3">
                        <p className="text-sm font-medium text-ink-900">{q.text}</p>
                        <p className="mt-1 whitespace-pre-wrap text-sm text-ink-600">
                          پاسخ دانش‌آموز: {q.answer || "—"}
                        </p>
                        {q.reference ? (
                          <p className="mt-1 text-xs text-fg-muted">
                            پاسخ نمونه: {q.reference}
                          </p>
                        ) : null}
                        <label className="mt-2 flex items-center gap-2 text-xs text-fg-secondary">
                          نمره (از {q.points}):
                          <input
                            type="number"
                            min={0}
                            max={q.points}
                            value={row[q.id] ?? ""}
                            onChange={(e) => {
                              const value = Number(e.target.value);
                              setScores((prev) => ({
                                ...prev,
                                [item.attemptId]: {
                                  ...(prev[item.attemptId] ?? {}),
                                  [q.id]: Number.isFinite(value) ? value : 0,
                                },
                              }));
                            }}
                            dir="ltr"
                            className="w-20 rounded-lg border border-ink-900/10 bg-white px-2 py-1 text-sm focus:border-accent focus:outline-none"
                          />
                        </label>
                      </div>
                    ))}

                    {errors[item.attemptId] ? (
                      <p className="text-xs text-red-600">{errors[item.attemptId]}</p>
                    ) : null}

                    <div className="flex justify-end">
                      <button
                        onClick={() => void submit(item)}
                        disabled={busyId === item.attemptId}
                        className="flex items-center gap-2 rounded-lg bg-accent px-4 py-2 text-sm font-bold text-ink-900 hover:bg-accent-hover disabled:opacity-50"
                      >
                        {busyId === item.attemptId ? (
                          <Loader2 className="size-4 animate-spin" />
                        ) : null}
                        ثبت نمره نهایی
                      </button>
                    </div>
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
