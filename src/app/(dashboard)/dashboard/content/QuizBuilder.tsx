"use client";

import { useState } from "react";
import { Plus, Trash2, X, HelpCircle } from "lucide-react";

interface QuestionDraft {
  text: string;
  type: "multiple_choice" | "true_false" | "short_answer";
  options: string[];
  correctIndex: number;
  /** Reference answer for written questions — shown to the reviewer. */
  correctText: string;
  points: number;
}

interface Props {
  lessonId: string;
  lessonTitle: string;
}

function emptyQuestion(): QuestionDraft {
  return {
    text: "",
    type: "multiple_choice",
    options: ["", ""],
    correctIndex: 0,
    correctText: "",
    points: 1,
  };
}

/**
 * QuizBuilder — author a quiz for one lesson (MVP: one quiz per lesson).
 * The correct answer is stored server-side and never exposed to students.
 */
export function QuizBuilder({ lessonId, lessonTitle }: Props) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState(`آزمون: ${lessonTitle}`);
  const [passScore, setPassScore] = useState("70");
  const [maxAttempts, setMaxAttempts] = useState("3");
  const [timeLimit, setTimeLimit] = useState("");
  const [questions, setQuestions] = useState<QuestionDraft[]>([emptyQuestion()]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  function updateQuestion(idx: number, patch: Partial<QuestionDraft>) {
    setQuestions((prev) => prev.map((q, i) => (i === idx ? { ...q, ...patch } : q)));
  }

  function updateOption(qi: number, oi: number, value: string) {
    setQuestions((prev) =>
      prev.map((q, i) =>
        i === qi ? { ...q, options: q.options.map((o, j) => (j === oi ? value : o)) } : q,
      ),
    );
  }

  function addOption(qi: number) {
    setQuestions((prev) =>
      prev.map((q, i) => (i === qi ? { ...q, options: [...q.options, ""] } : q)),
    );
  }

  function removeOption(qi: number, oi: number) {
    setQuestions((prev) =>
      prev.map((q, i) => {
        if (i !== qi) return q;
        if (q.options.length <= 2) return q;
        const options = q.options.filter((_, j) => j !== oi);
        const correctIndex =
          q.correctIndex >= options.length ? options.length - 1 : q.correctIndex;
        return { ...q, options, correctIndex };
      }),
    );
  }

  async function submit() {
    if (busy) return;
    setMsg("");
    const cleaned = questions.filter((q) => q.text.trim());
    if (cleaned.length === 0) {
      setMsg("حداقل یک سؤال با متن وارد کنید.");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/quizzes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lessonId,
          title: title.trim() || "آزمون",
          timeLimitMinutes: timeLimit ? Number(timeLimit) : null,
          maxAttempts: Number(maxAttempts) || 3,
          passScore: Number(passScore) || 0,
          questions: cleaned.map((q) => ({
            text: q.text.trim(),
            type: q.type,
            options: q.type === "true_false" ? ["درست", "نادرست"] : q.options.map((o) => o.trim()),
            correctIndex: q.correctIndex,
            correctText: q.type === "short_answer" ? q.correctText.trim() || undefined : undefined,
            points: q.points,
          })),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setMsg("آزمون ساخته شد.");
        setTimeout(() => { setOpen(false); setMsg(""); }, 1000);
      } else {
        setMsg(data.error ?? "خطا در ساخت آزمون.");
      }
    } catch {
      setMsg("اتصال به سرور برقرار نشد.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="flex items-center gap-1 rounded-md bg-amber-500/10 px-2.5 py-1.5 text-xs font-bold text-[#9a6a00] hover:bg-amber-500/20"
      >
        <HelpCircle className="size-3.5" />
        افزودن آزمون
      </button>

      {open ? (
        <div className="fixed inset-0 z-[100] flex items-start justify-center overflow-y-auto p-4" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-black/50" onClick={() => setOpen(false)} />
          <div className="relative my-8 w-full max-w-2xl rounded-2xl border border-ink-900/10 bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-ink-900">ساخت آزمون برای «{lessonTitle}»</h2>
              <button onClick={() => setOpen(false)} className="text-fg-secondary hover:text-ink-900">
                <X className="size-5" />
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-fg-secondary">عنوان آزمون</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full rounded-lg border border-ink-900/10 bg-sand-100 px-3 py-2 text-sm focus:border-accent focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-fg-secondary">نمره قبولی (٪)</label>
                <input
                  type="number" min="0" max="100" value={passScore}
                  onChange={(e) => setPassScore(e.target.value)} dir="ltr"
                  className="w-full rounded-lg border border-ink-900/10 bg-sand-100 px-3 py-2 text-sm focus:border-accent focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-fg-secondary">حداکثر تلاش</label>
                <input
                  type="number" min="1" max="10" value={maxAttempts}
                  onChange={(e) => setMaxAttempts(e.target.value)} dir="ltr"
                  className="w-full rounded-lg border border-ink-900/10 bg-sand-100 px-3 py-2 text-sm focus:border-accent focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-fg-secondary">محدودیت زمان (دقیقه، اختیاری)</label>
                <input
                  type="number" min="1" max="180" value={timeLimit}
                  onChange={(e) => setTimeLimit(e.target.value)} dir="ltr" placeholder="بدون محدودیت"
                  className="w-full rounded-lg border border-ink-900/10 bg-sand-100 px-3 py-2 text-sm focus:border-accent focus:outline-none"
                />
              </div>
            </div>

            <div className="mt-4 flex flex-col gap-4">
              {questions.map((q, qi) => (
                <div key={qi} className="rounded-xl border border-ink-900/10 bg-sand-50 p-3">
                  <div className="mb-2 flex items-center gap-2">
                    <input
                      type="text"
                      value={q.text}
                      onChange={(e) => updateQuestion(qi, { text: e.target.value })}
                      placeholder={`متن سؤال ${qi + 1}`}
                      className="flex-1 rounded-lg border border-ink-900/10 bg-white px-3 py-2 text-sm focus:border-accent focus:outline-none"
                    />
                    <select
                      value={q.type}
                      onChange={(e) => {
                        const type = e.target.value as QuestionDraft["type"];
                        updateQuestion(qi, {
                          type,
                          options: type === "true_false" ? ["درست", "نادرست"] : type === "short_answer" ? [] : q.options.length >= 2 ? q.options : ["", ""],
                        });
                      }}
                      className="rounded-lg border border-ink-900/10 bg-white px-2 py-2 text-sm focus:border-accent focus:outline-none"
                    >
                      <option value="multiple_choice">چندگزینه‌ای</option>
                      <option value="true_false">درست/نادرست</option>
                      <option value="short_answer">تشریحی</option>
                    </select>
                    {questions.length > 1 ? (
                      <button
                        onClick={() => setQuestions((prev) => prev.filter((_, i) => i !== qi))}
                        className="text-fg-muted hover:text-red-500"
                        aria-label="حذف سؤال"
                      >
                        <Trash2 className="size-4" />
                      </button>
                    ) : null}
                  </div>

                  {q.type === "short_answer" ? (
                    <div className="flex flex-col gap-1">
                      <input
                        type="text"
                        value={q.correctText}
                        onChange={(e) => updateQuestion(qi, { correctText: e.target.value })}
                        placeholder="پاسخ نمونه (اختیاری — فقط برای تصحیح مدرس)"
                        className="w-full rounded-lg border border-ink-900/10 bg-white px-3 py-1.5 text-sm focus:border-accent focus:outline-none"
                      />
                      <p className="text-xs text-fg-muted">
                        تصحیح دستی — مدرس از پنل «آزمون‌های در انتظار تصحیح» نمره می‌دهد.
                      </p>
                    </div>
                  ) : (
                    <div className="flex flex-col gap-1.5">
                      {q.options.map((opt, oi) => (
                        <div key={oi} className="flex items-center gap-2">
                          <input
                            type="radio"
                            name={`correct-${qi}`}
                            checked={q.correctIndex === oi}
                            onChange={() => updateQuestion(qi, { correctIndex: oi })}
                            title="گزینه صحیح"
                            className="size-4 accent-emerald-600"
                          />
                          <input
                            type="text"
                            value={opt}
                            onChange={(e) => updateOption(qi, oi, e.target.value)}
                            placeholder={`گزینه ${oi + 1}`}
                            disabled={q.type === "true_false"}
                            className="flex-1 rounded-lg border border-ink-900/10 bg-white px-3 py-1.5 text-sm focus:border-accent focus:outline-none disabled:bg-sand-100 disabled:text-fg-secondary"
                          />
                          {q.type === "multiple_choice" && q.options.length > 2 ? (
                            <button
                              onClick={() => removeOption(qi, oi)}
                              className="text-fg-muted hover:text-red-500"
                              aria-label="حذف گزینه"
                            >
                              <Trash2 className="size-3.5" />
                            </button>
                          ) : null}
                        </div>
                      ))}
                      {q.type === "multiple_choice" && q.options.length < 6 ? (
                        <button
                          onClick={() => addOption(qi)}
                          className="flex items-center gap-1 self-start text-xs font-bold text-accent hover:underline"
                        >
                          <Plus className="size-3.5" />
                          گزینه جدید
                        </button>
                      ) : null}
                      <p className="text-[0.65rem] text-fg-muted">رادیو = گزینه صحیح</p>
                    </div>
                  )}
                </div>
              ))}
            </div>

            <button
              onClick={() => setQuestions((prev) => [...prev, emptyQuestion()])}
              className="mt-3 flex items-center gap-1 text-sm font-bold text-accent hover:underline"
            >
              <Plus className="size-4" />
              افزودن سؤال
            </button>

            {msg ? <p className="mt-3 text-sm text-red-500">{msg}</p> : null}

            <div className="mt-5 flex justify-end gap-2">
              <button
                onClick={() => setOpen(false)}
                className="rounded-lg border border-ink-900/10 bg-white px-4 py-2 text-sm font-bold text-ink-900 hover:bg-sand-100"
              >
                انصراف
              </button>
              <button
                onClick={() => void submit()}
                disabled={busy}
                className="rounded-lg bg-accent px-5 py-2 text-sm font-bold text-ink-900 hover:bg-accent-hover disabled:opacity-50"
              >
                {busy ? "در حال ثبت…" : "ذخیره آزمون"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
