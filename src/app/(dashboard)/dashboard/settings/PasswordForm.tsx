"use client";

import { useState } from "react";
import { KeyRound } from "lucide-react";

export function PasswordForm() {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState("");
  const [error, setError] = useState(false);

  async function handleChange() {
    setMsg("");
    setError(false);
    setLoading(true);
    try {
      const res = await fetch("/api/user/password", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setMsg("رمز عبور با موفقیت تغییر کرد.");
        setError(false);
        setCurrentPassword("");
        setNewPassword("");
      } else {
        setMsg(data.error ?? "خطایی رخ داد.");
        setError(true);
      }
    } catch {
      setMsg("اتصال به سرور برقرار نشد. دوباره تلاش کنید.");
      setError(true);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="rounded-xl border border-ink-900/10 bg-white p-6">
      <h2 className="mb-4 text-lg font-bold text-ink-900">تغییر رمز عبور</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-medium text-fg-secondary">رمز عبور فعلی</label>
          <input
            type="password"
            dir="ltr"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            placeholder="••••••"
            className="w-full rounded-lg border border-ink-900/10 bg-sand-100 px-4 py-2.5 text-sm text-ink-900 placeholder:text-fg-muted focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-fg-secondary">رمز عبور جدید</label>
          <input
            type="password"
            dir="ltr"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="حداقل ۶ کاراکتر"
            className="w-full rounded-lg border border-ink-900/10 bg-sand-100 px-4 py-2.5 text-sm text-ink-900 placeholder:text-fg-muted focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
          />
        </div>
      </div>
      {msg ? (
        <p className={`mt-3 text-sm ${error ? "text-red-600" : "text-status-success"}`}>{msg}</p>
      ) : null}
      <button
        onClick={handleChange}
        disabled={loading}
        className="mt-4 flex items-center gap-2 rounded-lg bg-white/10 px-6 py-2.5 text-sm font-bold text-ink-900 hover:bg-white/15 disabled:opacity-50"
      >
        <KeyRound className="size-4" />
        {loading ? "در حال به‌روزرسانی..." : "به‌روزرسانی رمز"}
      </button>
    </div>
  );
}
