"use client";

import { useState } from "react";
import { Plus, X } from "lucide-react";

interface Section {
  id: string;
  title: string;
}

interface Props {
  courseId: string;
  sections: Section[];
}

export function LessonForm({ courseId, sections }: Props) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [type, setType] = useState("video");
  const [videoUrl, setVideoUrl] = useState("");
  const [sectionId, setSectionId] = useState("");
  const [duration, setDuration] = useState("");
  const [isFree, setIsFree] = useState(false);
  const [published, setPublished] = useState(true);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState("");

  async function handleSubmit() {
    setMsg("");
    setLoading(true);
    try {
      const res = await fetch("/api/lessons", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          courseId,
          sectionId: sectionId || null,
          title,
          type,
          videoUrl: videoUrl || null,
          durationMinutes: Number(duration),
          isFree,
          published,
        }),
      });
      if (res.ok) {
        setMsg("درس با موفقیت اضافه شد.");
        setTitle("");
        setDuration("");
        setVideoUrl("");
        setTimeout(() => { setOpen(false); setMsg(""); window.location.reload(); }, 1000);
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

  const inputCls =
    "w-full rounded-lg border border-ink-900/10 bg-sand-100 px-4 py-2.5 text-sm text-ink-900 placeholder:text-fg-muted focus:border-accent focus:outline-none";
  const labelCls = "mb-1 block text-xs font-medium text-fg-secondary";

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="flex items-center gap-2 rounded-lg bg-accent px-4 py-2.5 text-sm font-bold text-ink-900 hover:bg-accent-hover"
      >
        <Plus className="size-4" />
        افزودن درس
      </button>
    );
  }

  return (
    <div className="rounded-xl border border-ink-900/10 bg-white p-6">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-lg font-bold text-ink-900">افزودن درس جدید</h2>
        <button onClick={() => setOpen(false)} className="text-fg-secondary hover:text-ink-900">
          <X className="size-5" />
        </button>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label className={labelCls}>عنوان درس</label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="مثال: مقدمه دوره"
            className={inputCls}
          />
        </div>
        <div>
          <label className={labelCls}>فصل</label>
          <select
            value={sectionId}
            onChange={(e) => setSectionId(e.target.value)}
            className={inputCls}
          >
            <option value="">عمومی (بی‌فصل)</option>
            {sections.map((s) => (
              <option key={s.id} value={s.id}>
                {s.title}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className={labelCls}>نوع</label>
          <select
            value={type}
            onChange={(e) => setType(e.target.value)}
            className={inputCls}
          >
            <option value="video">ویدیو</option>
            <option value="text">متنی</option>
            <option value="quiz">آزمون (کوییز)</option>
            <option value="assignment">تکلیف</option>
          </select>
        </div>
        {type === "video" ? (
          <div className="sm:col-span-2">
            <label className={labelCls}>آدرس ویدیو (mp4/webm یا YouTube/Vimeo)</label>
            <input
              type="url"
              value={videoUrl}
              onChange={(e) => setVideoUrl(e.target.value)}
              dir="ltr"
              placeholder="https://…"
              className={inputCls}
            />
          </div>
        ) : null}
        <div>
          <label className={labelCls}>مدت (دقیقه)</label>
          <input
            type="number"
            min="1"
            value={duration}
            onChange={(e) => setDuration(e.target.value)}
            dir="ltr"
            placeholder="مثال: 15"
            className={inputCls}
          />
        </div>
        <div className="flex items-center gap-6">
          <label className="flex items-center gap-2 text-sm text-fg-secondary">
            <input
              type="checkbox"
              checked={isFree}
              onChange={(e) => setIsFree(e.target.checked)}
              className="size-4 rounded border-ink-900/10 bg-sand-100"
            />
            رایگان
          </label>
          <label className="flex items-center gap-2 text-sm text-fg-secondary">
            <input
              type="checkbox"
              checked={published}
              onChange={(e) => setPublished(e.target.checked)}
              className="size-4 rounded border-ink-900/10 bg-sand-100"
            />
            منتشرشده
          </label>
        </div>
      </div>
      {type === "quiz" ? (
        <p className="mt-3 text-xs text-[#9a6a00]">
          پس از ساخت درس، با دکمه «افزودن آزمون» سؤال‌ها را تعریف کنید.
        </p>
      ) : null}
      {msg ? <p className="mt-3 text-sm text-status-success">{msg}</p> : null}
      <button
        onClick={handleSubmit}
        disabled={loading || !title || !duration}
        className="mt-4 flex items-center gap-2 rounded-lg bg-accent px-6 py-2.5 text-sm font-bold text-ink-900 hover:bg-accent-hover disabled:opacity-50"
      >
        {loading ? "در حال ثبت..." : "افزودن درس"}
      </button>
    </div>
  );
}
