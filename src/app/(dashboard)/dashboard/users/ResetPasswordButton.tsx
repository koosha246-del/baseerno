"use client";

import { useState } from "react";
import { KeyRound, Check } from "lucide-react";
import { toast } from "sonner";

/**
 * ResetPasswordButton — admin-only password re-issue for a single account
 * (spec §7). Calls the admin reset endpoint; the new plaintext password is
 * shown once in a toast + inline panel, mirroring the create flow.
 */
export function ResetPasswordButton({
  userId,
  userName,
}: {
  userId: string;
  userName: string;
}) {
  const [busy, setBusy] = useState(false);
  const [newPassword, setNewPassword] = useState<string | null>(null);

  async function handleReset() {
    if (
      newPassword == null &&
      !window.confirm(
        `رمز «${userName}» ریست شود؟ نشست‌های فعال این حساب بلافاصله باطل می‌شود.`,
      )
    ) {
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/admin/students/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        credentials?: { username: string; password: string };
        error?: string;
      };
      if (!res.ok || !data.credentials) {
        toast.error(data.error ?? "ریست رمز ناموفق بود.");
        return;
      }
      setNewPassword(data.credentials.password);
      toast.success("رمز جدید ساخته شد — فقط یک‌بار نمایش داده می‌شود.");
    } catch {
      toast.error("اتصال به سرور برقرار نشد.");
    } finally {
      setBusy(false);
    }
  }

  if (newPassword != null) {
    return (
      <div className="flex flex-col items-end gap-1 rounded-lg bg-amber-50 px-3 py-2">
        <span className="text-[0.65rem] font-bold text-amber-800">رمز جدید (یک‌بار نمایش)</span>
        <span className="font-mono text-xs font-bold text-ink-900" dir="ltr">
          {newPassword}
        </span>
        <button
          type="button"
          onClick={() => {
            void navigator.clipboard.writeText(newPassword).catch(() => {});
            setNewPassword(null);
            toast.success("کپی شد.");
          }}
          className="flex items-center gap-1 text-[0.65rem] font-bold text-accent hover:underline"
        >
          <Check className="size-3" /> کپی و بستن
        </button>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={() => void handleReset()}
      disabled={busy}
      className="flex items-center gap-1.5 rounded-lg border border-ink-900/10 bg-sand-100 px-3 py-1.5 text-xs font-bold text-fg-secondary transition-colors hover:text-ink-900 disabled:opacity-50"
      title="ریست رمز عبور (فقط مدیر)"
    >
      <KeyRound className="size-3.5" />
      {busy ? "در حال ریست..." : "ریست رمز"}
    </button>
  );
}
