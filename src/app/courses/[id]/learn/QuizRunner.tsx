"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { HelpCircle, Loader2, Send, Trophy, RotateCcw, Clock, ClipboardCheck, CloudUpload, Check } from "lucide-react";

interface Question {
  id: string;
  text: string;
  type: string;
  options: string[];
  points: number;
  sortOrder: number;
}

interface Quiz {
  id: string;
  title: string;
  timeLimitMinutes: number | null;
  maxAttempts: number;
  passScore: number;
  questions: Question[];
}

interface Props {
  lessonId: string;
  courseId: string;
  /** Fires with the lessonId when the student passes. */
  onPassed: (lessonId: string) => void;
}

type Answer = number | string;

type Result = {
  score: number;
  passed: boolean;
  /** Short answers await manual grading — the score is provisional. */
  pendingReview: boolean;
  attemptsUsed: number;
  attemptsLeft: number;
};

interface LastAttempt {
  score: number;
  passed: boolean;
  pendingReview: boolean;
  reviewStatus: string;
  submittedAt: string | null;
  reviewedAt: string | null;
}

function fmtTime(s: number) {
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return `${m}:${String(sec).padStart(2, "0")}`;
}

function emptyAnswer(q: Question): Answer {
  return q.type === "short_answer" ? "" : -1;
}

function isAnswered(q: Question, a: Answer | undefined): boolean {
  if (q.type === "short_answer") return typeof a === "string" && a.trim().length > 0;
  return typeof a === "number" && a >= 0;
}

export function QuizRunner({ lessonId, courseId, onPassed }: Props) {
  const [quiz, setQuiz] = useState<Quiz | null>(null);
  const [attemptsUsed, setAttemptsUsed] = useState(0);
  const [attemptsLeft, setAttemptsLeft] = useState(0);
  const [passed, setPassed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const [draftState, setDraftState] = useState<"idle" | "saving" | "saved">("idle");
  const submittedRef = useRef(false);
  const draftReadyRef = useRef(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    setResult(null);
    setDraftState("idle");
    submittedRef.current = false;
    draftReadyRef.current = false;
    try {
      const res = await fetch(`/api/lessons/${lessonId}/quiz`, {
        headers: { Accept: "application/json" },
      });
      const data = (await res.json().catch(() => ({}))) as {
        quiz?: Quiz | null;
        error?: string;
        attemptsUsed?: number;
        attemptsLeft?: number;
        passed?: boolean;
        secondsLeft?: number;
        draftAnswers?: Answer[] | null;
        lastAttempt?: LastAttempt | null;
      };
      if (!res.ok) {
        setError(data.error ?? "آزمون در دسترس نیست.");
        return;
      }
      if (!data.quiz) {
        setQuiz(null);
        return;
      }
      setQuiz(data.quiz);
      setAttemptsUsed(data.attemptsUsed ?? 0);
      setAttemptsLeft(data.attemptsLeft ?? data.quiz.maxAttempts);
      setPassed(data.passed ?? false);

      // Restore the saved draft (B-11) — a refresh must not erase answers.
      const draft =
        Array.isArray(data.draftAnswers) && data.draftAnswers.length === data.quiz.questions.length
          ? data.draftAnswers
          : null;
      const initial = data.quiz.questions.map((q, qi) => {
        const saved = draft?.[qi];
        if (q.type === "short_answer") {
          return typeof saved === "string" ? saved : "";
        }
        return typeof saved === "number" && saved >= 0 ? saved : -1;
      });
      setAnswers(initial);

      // Show the last result after a refresh when the student is waiting for
      // review or has already passed (B-12). Failed attempts stay retryable
      // and do not need a restored banner.
      const last = data.lastAttempt;
      if (last && (last.passed || last.pendingReview || last.reviewStatus === "REVIEWED")) {
        setResult({
          score: last.score,
          passed: last.passed,
          pendingReview: last.pendingReview,
          attemptsUsed: data.attemptsUsed ?? 0,
          attemptsLeft: data.attemptsLeft ?? 0,
        });
      }

      // Server-authoritative clock: resume from the server-computed
      // remaining seconds instead of restarting the full limit.
      if (typeof data.secondsLeft === "number" && !data.passed) {
        setSecondsLeft(data.secondsLeft);
      } else {
        setSecondsLeft(null);
      }

      draftReadyRef.current = true;
    } catch {
      setError("اتصال به سرور برقرار نشد.");
    } finally {
      setLoading(false);
    }
  }, [lessonId]);

  useEffect(() => {
    void load();
  }, [load]);

  // Countdown — auto-submits at zero.
  useEffect(() => {
    if (secondsLeft === null || secondsLeft <= 0) return;
    const t = setInterval(() => {
      setSecondsLeft((prev) => (prev === null ? null : prev - 1));
    }, 1000);
    return () => clearInterval(t);
  }, [secondsLeft]);

  const submit = useCallback(async () => {
    if (!quiz || submitting || submittedRef.current) return;
    if (attemptsLeft <= 0 && !passed) return;
    submittedRef.current = true;
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch(`/api/quizzes/${quiz.id}/attempt`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({ answers }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        score?: number;
        passed?: boolean;
        pendingReview?: boolean;
        attemptsUsed?: number;
        attemptsLeft?: number;
        error?: string;
      };
      if (!res.ok) {
        setError(data.error ?? "ثبت پاسخ‌ها انجام نشد.");
        submittedRef.current = false;
        return;
      }
      const used = data.attemptsUsed ?? attemptsUsed + 1;
      const next: Result = {
        score: data.score ?? 0,
        passed: data.passed ?? false,
        pendingReview: data.pendingReview ?? false,
        attemptsUsed: used,
        attemptsLeft: data.attemptsLeft ?? Math.max(0, quiz.maxAttempts - used),
      };
      setResult(next);
      setAttemptsUsed(next.attemptsUsed);
      setAttemptsLeft(next.attemptsLeft);
      setSecondsLeft(null);
      if (next.passed) {
        setPassed(true);
        onPassed(lessonId);
      }
    } catch {
      setError("اتصال به سرور برقرار نشد.");
      submittedRef.current = false;
    } finally {
      setSubmitting(false);
    }
  }, [answers, attemptsLeft, attemptsUsed, lessonId, onPassed, passed, quiz, submitting]);

  // Auto-submit when the timer expires. Unanswered choices are sent as -1
  // (graded wrong) so a timeout never loses the attempt.
  useEffect(() => {
    if (secondsLeft === 0 && quiz && !result && !submitting) {
      void submit();
    }
  }, [secondsLeft, quiz, result, submitting, submit]);

  // Draft autosave: debounced PATCH while the attempt is open.
  useEffect(() => {
    if (!quiz || !draftReadyRef.current || result || submitting) return;
    if (answers.length !== quiz.questions.length) return;
    const timer = setTimeout(() => {
      setDraftState("saving");
      void fetch(`/api/quizzes/${quiz.id}/attempt`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answers }),
      })
        .then((res) => setDraftState(res.ok ? "saved" : "idle"))
        .catch(() => setDraftState("idle"));
    }, 900);
    return () => clearTimeout(timer);
  }, [answers, quiz, result, submitting]);

  const allAnswered = useMemo(
    () =>
      quiz !== null &&
      answers.length === quiz.questions.length &&
      quiz.questions.every((q, i) => isAnswered(q, answers[i])),
    [answers, quiz],
  );

  const answeredCount = useMemo(
    () =>
      quiz ? quiz.questions.filter((q, i) => isAnswered(q, answers[i])).length : 0,
    [answers, quiz],
  );

  if (loading) {
    return (
      <div className="flex aspect-video w-full max-w-4xl items-center justify-center rounded-xl bg-slate-800">
        <Loader2 className="size-8 animate-spin text-slate-400" />
      </div>
    );
  }

  if (error && !quiz) {
    return (
      <div className="flex aspect-video w-full max-w-4xl items-center justify-center rounded-xl bg-slate-800 p-6 text-center">
        <p className="text-red-300">{error}</p>
      </div>
    );
  }

  if (!quiz) {
    return (
      <div className="flex aspect-video w-full max-w-4xl items-center justify-center rounded-xl bg-slate-800">
        <p className="text-slate-400">این درس آزمون ندارد.</p>
      </div>
    );
  }

  const canRetake = !passed && attemptsLeft > 0;
  const locked = !!result || (!canRetake && attemptsLeft === 0);

  return (
    <div className="flex w-full max-w-4xl flex-col gap-4 rounded-xl bg-slate-900 p-5 sm:p-6">
      <div className="flex items-center gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-amber-400/15 text-amber-300">
          <HelpCircle className="size-5" />
        </span>
        <div className="flex-1">
          <h2 className="font-bold text-white">{quiz.title}</h2>
          <p className="text-xs text-slate-400">
            نمره قبولی: {quiz.passScore}٪ · {quiz.questions.length} سؤال · تلاش
            باقی‌مانده: {attemptsLeft} از {quiz.maxAttempts}
          </p>
        </div>
        {secondsLeft !== null && !result ? (
          <span className="flex items-center gap-1.5 rounded-lg bg-white/5 px-3 py-1.5 text-sm font-bold tabular-nums text-amber-300">
            <Clock className="size-4" />
            {fmtTime(secondsLeft)}
          </span>
        ) : null}
      </div>

      {result ? (
        <div
          className={`flex items-center gap-3 rounded-xl border px-4 py-3 ${
            result.pendingReview
              ? "border-sky-400/30 bg-sky-400/10 text-sky-200"
              : result.passed
                ? "border-emerald-400/30 bg-emerald-400/10 text-emerald-200"
                : "border-amber-400/30 bg-amber-400/10 text-amber-200"
          }`}
        >
          {result.pendingReview ? (
            <ClipboardCheck className="size-6 shrink-0" />
          ) : result.passed ? (
            <Trophy className="size-6 shrink-0" />
          ) : (
            <RotateCcw className="size-6 shrink-0" />
          )}
          <div className="flex-1">
            {result.pendingReview ? (
              <>
                <p className="font-bold">پاسخ‌های شما ثبت شد — در انتظار تصحیح مدرس</p>
                <p className="text-sm opacity-80">
                  سؤال‌های تشریحی به‌صورت دستی بررسی می‌شوند؛ نمره نهایی و نتیجه
                  قبولی پس از تصحیح اعلام می‌شود.
                </p>
              </>
            ) : (
              <>
                <p className="font-bold">
                  نمره شما: {result.score} از ۱۰۰{" "}
                  {result.passed ? "— قبول شدید 🎉" : "— قبول نشدید"}
                </p>
                {result.passed ? (
                  <p className="text-sm opacity-80">این درس به‌طور خودکار تکمیل شد.</p>
                ) : result.attemptsLeft > 0 ? (
                  <p className="text-sm opacity-80">
                    {result.attemptsLeft} تلاش دیگر مجاز است.
                  </p>
                ) : (
                  <p className="text-sm opacity-80">سقف تلاش‌ها تمام شد.</p>
                )}
              </>
            )}
          </div>
          {canRetake && result.attemptsLeft > 0 ? (
            <button
              onClick={() => void load()}
              className="flex items-center gap-2 rounded-xl bg-white/10 px-4 py-2 text-sm font-bold text-white transition-colors hover:bg-white/20"
            >
              <RotateCcw className="size-4" />
              تلاش دوباره
            </button>
          ) : null}
        </div>
      ) : null}

      {error && result ? (
        <p role="alert" className="rounded-lg border border-red-400/30 bg-red-400/10 px-4 py-2 text-sm text-red-300">
          {error}
        </p>
      ) : null}

      <ol className="flex flex-col gap-5">
        {quiz.questions.map((q, qi) => (
          <li key={q.id} className="flex flex-col gap-2.5">
            <div className="flex items-baseline gap-2">
              <span className="text-sm font-bold text-amber-300">
                {qi + 1}.
              </span>
              <p className="flex-1 font-bold text-white">{q.text}</p>
              <span className="text-xs text-slate-500">{q.points} نمره</span>
            </div>

            {q.type === "short_answer" ? (
              <div className="flex flex-col gap-1.5">
                <textarea
                  value={typeof answers[qi] === "string" ? (answers[qi] as string) : ""}
                  disabled={locked}
                  onChange={(e) => {
                    setAnswers((prev) => {
                      const next = [...prev];
                      next[qi] = e.target.value;
                      return next;
                    });
                  }}
                  rows={3}
                  maxLength={4000}
                  placeholder="پاسخ خود را بنویسید…"
                  className="w-full resize-y rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none disabled:opacity-60"
                />
                <p className="text-xs text-slate-500">
                  این سؤال به‌صورت دستی توسط مدرس تصحیح می‌شود.
                </p>
              </div>
            ) : (
              <div className="flex flex-col gap-1.5">
                {q.options.map((opt, oi) => {
                  const chosen = answers[qi] === oi;
                  return (
                    <label
                      key={oi}
                      className={`flex cursor-pointer items-center gap-2.5 rounded-lg border px-3 py-2 text-sm transition-colors ${
                        chosen
                          ? "border-amber-400 bg-amber-400/10 text-white"
                          : "border-white/10 bg-white/[0.02] text-slate-300 hover:bg-white/5"
                      } ${locked ? "cursor-default" : ""}`}
                    >
                      <input
                        type="radio"
                        name={`q-${q.id}`}
                        disabled={locked}
                        checked={chosen}
                        onChange={() => {
                          setAnswers((prev) => {
                            const next = [...prev];
                            next[qi] = oi;
                            return next;
                          });
                        }}
                        className="size-4 accent-amber-400"
                      />
                      {opt}
                    </label>
                  );
                })}
              </div>
            )}
          </li>
        ))}
      </ol>

      {!result ? (
        <div className="flex flex-wrap items-center justify-end gap-3">
          <span className="flex items-center gap-1 text-xs text-slate-500">
            {draftState === "saving" ? (
              <>
                <CloudUpload className="size-3.5 animate-pulse" /> ذخیره پیش‌نویس…
              </>
            ) : draftState === "saved" ? (
              <>
                <Check className="size-3.5 text-emerald-400" /> پیش‌نویس ذخیره شد
              </>
            ) : null}
          </span>
          <span className="text-xs text-slate-500">
            {answeredCount} از {quiz.questions.length} پاسخ داده شد
          </span>
          <button
            onClick={() => void submit()}
            disabled={submitting || !allAnswered || attemptsLeft === 0}
            className="flex items-center gap-2 rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-bold text-slate-950 transition-colors hover:bg-amber-600 disabled:opacity-50"
          >
            {submitting ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Send className="size-4" />
            )}
            ثبت آزمون
          </button>
        </div>
      ) : null}

      {/* Keep the course id referenced for potential analytics hooks. */}
      <span className="sr-only">{courseId}</span>
    </div>
  );
}
