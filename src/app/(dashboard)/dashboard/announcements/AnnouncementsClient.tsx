"use client";

import { useState } from "react";
import { Megaphone, Pin, PinOff, Plus, Trash2, Loader2, CalendarDays } from "lucide-react";
import { cn } from "@/lib/utils";

type Announcement = {
  id: string;
  title: string;
  body: string;
  pinned: boolean;
  publishAt: string;
  expiresAt: string | null;
  author: { name: string };
  createdAt: string;
};

function faDate(d: string | null) {
  if (!d) return "—";
  return new Intl.DateTimeFormat("fa-IR", { dateStyle: "medium" }).format(new Date(d));
}
function isExpired(d: string | null) {
  return d ? new Date(d) < new Date() : false;
}

export function AnnouncementsClient({ initial }: { initial: Announcement[] }) {
  const [items, setItems] = useState(initial);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [pin, setPin] = useState(false);
  const [expiresAt, setExpiresAt] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  async function create() {
    setErr("");
    if (!title.trim() || !body.trim()) {
      setErr("عنوان و متن را وارد کنید.");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/announcements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          body,
          pinned: pin,
          expiresAt: expiresAt ? new Date(expiresAt).toISOString() : null,
        }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? "خطا");
      const { announcement } = await res.json();
      setItems([announcement, ...items]);
      setTitle("");
      setBody("");
      setPin(false);
      setExpiresAt("");
    } catch (e) {
      setErr(e instanceof Error ? e.message : "خطای نامشخص.");
    } finally {
      setBusy(false);
    }
  }

  async function togglePin(id: string) {
    const item = items.find((i) => i.id === id);
    if (!item) return;
    await fetch(`/api/announcements/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pinned: !item.pinned }),
    });
    setItems(items.map((i) => (i.id === id ? { ...i, pinned: !i.pinned } : i)));
  }

  async function remove(id: string) {
    await fetch(`/api/announcements/${id}`, { method: "DELETE" });
    setItems(items.filter((i) => i.id !== id));
  }

  const inputCls =
    "w-full rounded-xl border border-ink-900/10 bg-white p-3 text-sm text-ink-900 placeholder:text-ink-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20";

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-extrabold text-ink-900">اعلان‌های عمومی</h1>
        <p className="mt-1 text-sm text-ink-600">
          فقط مدیر می‌تواند اعلان بسازد و سنجاق کند. اعلان سنجاق‌شده در بالای داشبورد همه‌ی
          کاربران نمایش داده می‌شود.
        </p>
      </div>

      {/* create */}
      <div className="rounded-2xl border border-ink-900/10 bg-white p-5 shadow-soft">
        <h2 className="mb-3 flex items-center gap-2 text-base font-extrabold text-ink-900">
          <Plus className="size-4 text-blue-700" /> اعلان جدید
        </h2>
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="عنوان اعلان" className={inputCls} />
        <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={3} placeholder="متن اعلان…" className={cn(inputCls, "mt-3")} />
        <div className="mt-3 flex flex-wrap items-center gap-4">
          <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-bold text-ink-900">
            <input type="checkbox" checked={pin} onChange={(e) => setPin(e.target.checked)} className="size-4 rounded border-ink-900/20 text-blue-600 focus:ring-blue-500" />
            <Pin className="size-4 text-sun-500" /> سنجاق کردن
          </label>
          <label className="inline-flex items-center gap-2 text-sm text-ink-600">
            <CalendarDays className="size-4" />
            تاریخ انقضا (اختیاری)
            <input type="date" value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)} dir="ltr" className="rounded-lg border border-ink-900/10 bg-white p-1.5 text-sm" />
          </label>
        </div>
        {err ? <p className="mt-3 text-sm font-semibold text-red-600">{err}</p> : null}
        <button
          type="button"
          onClick={create}
          disabled={busy}
          className="mt-4 inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-blue-700 disabled:opacity-60"
        >
          {busy ? <Loader2 className="size-4 animate-spin" /> : <Megaphone className="size-4" />}
          انتشار اعلان
        </button>
      </div>

      {/* list */}
      {items.length === 0 ? (
        <p className="py-6 text-center text-sm text-ink-400">هنوز اعلانی ثبت نشده است.</p>
      ) : (
        <div className="flex flex-col gap-3">
          {items.map((a) => {
            const expired = isExpired(a.expiresAt);
            return (
              <article
                key={a.id}
                className={cn(
                  "rounded-2xl border bg-white p-4 shadow-soft",
                  a.pinned ? "border-sun-400/50" : "border-ink-900/10",
                )}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      {a.pinned ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-sun-400/20 px-2 py-0.5 text-[0.65rem] font-bold text-[#9a6a00]">
                          <Pin className="size-3" /> سنجاق‌شده
                        </span>
                      ) : null}
                      {expired ? (
                        <span className="rounded-full bg-red-500/10 px-2 py-0.5 text-[0.65rem] font-bold text-red-600">
                          منقضی‌شده
                        </span>
                      ) : null}
                      <h3 className="text-base font-extrabold text-ink-900">{a.title}</h3>
                    </div>
                    <p className="mt-1 text-sm leading-7 whitespace-pre-line text-ink-600">{a.body}</p>
                    <p className="mt-2 text-xs text-ink-400">
                      {a.author.name} · انتشار {faDate(a.publishAt)}
                      {a.expiresAt ? ` · انقضا ${faDate(a.expiresAt)}` : ""}
                    </p>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <button
                      type="button"
                      onClick={() => togglePin(a.id)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-ink-900/10 px-2.5 py-1.5 text-xs font-bold text-ink-600 hover:border-sun-500/50 hover:text-[#9a6a00]"
                    >
                      {a.pinned ? <PinOff className="size-3.5" /> : <Pin className="size-3.5" />}
                      {a.pinned ? "برداشتن سنجاق" : "سنجاق"}
                    </button>
                    <button
                      type="button"
                      onClick={() => remove(a.id)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-ink-900/10 px-2.5 py-1.5 text-xs font-bold text-ink-600 hover:border-red-500/40 hover:text-red-600"
                    >
                      <Trash2 className="size-3.5" /> حذف
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
