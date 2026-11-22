"use client";

import { useCallback, useEffect, useState } from "react";
import { Copy, Link2, Loader2, Share2, Trash2, X } from "lucide-react";

interface Share {
  id: string;
  token: string;
  url: string;
  label: string | null;
  expiresAt: string | null;
  createdAt: string;
}

function faDateTime(iso: string) {
  return new Intl.DateTimeFormat("fa-IR", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(iso));
}

/**
 * Report card share links (اشتراک‌گذاری کارنامه).
 *
 * Students mint a public, revocable URL to their own report card — the
 * same capability-URL pattern as certificate verification. The link is
 * shown with a copy button and can be revoked at any time.
 */
export function ReportCardShare({ studentId }: { studentId?: string }) {
  const [shares, setShares] = useState<Share[] | null>(null);
  const [open, setOpen] = useState(false);
  const [label, setLabel] = useState("");
  const [days, setDays] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [copied, setCopied] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/report-cards", { headers: { Accept: "application/json" } });
      const data = (await res.json().catch(() => ({}))) as { shares?: Share[] };
      setShares(res.ok ? data.shares ?? [] : []);
    } catch {
      setShares([]);
    }
  }, []);

  useEffect(() => {
    if (open && shares === null) void load();
  }, [open, shares, load]);

  async function create() {
    setErr("");
    setBusy(true);
    try {
      const res = await fetch("/api/report-cards", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(studentId ? { studentId } : {}),
          label: label.trim() || undefined,
          expiresInDays: days ? Number(days) : undefined,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? "ساخت لینک ناموفق بود.");
      setLabel("");
      setDays("");
      await load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "خطای نامشخص.");
    } finally {
      setBusy(false);
    }
  }

  async function revoke(id: string) {
    await fetch(`/api/report-cards/${id}`, { method: "DELETE" }).catch(() => undefined);
    await load();
  }

  async function copy(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(url);
      window.setTimeout(() => setCopied(null), 1800);
    } catch {
      // Clipboard may be blocked — the URL stays visible for manual copy.
    }
  }

  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex items-center gap-1.5 rounded-xl border border-ink-900/10 bg-white px-3.5 py-2 text-sm font-bold text-ink-900 shadow-soft transition-colors hover:border-blue-500/40 hover:text-blue-700"
      >
        <Share2 className="size-4" />
        اشتراک‌گذاری کارنامه
      </button>

      {open ? (
        <div className="mt-3 rounded-2xl border border-ink-900/10 bg-white p-5 shadow-soft">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-base font-extrabold text-ink-900">لینک‌های عمومی کارنامه</h3>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-lg p-1 text-ink-400 hover:bg-sand-100"
              aria-label="بستن"
            >
              <X className="size-4" />
            </button>
          </div>
          <CreateForm
            label={label}
            setLabel={setLabel}
            days={days}
            setDays={setDays}
            busy={busy}
            onCreate={create}
          />
          {err ? <p className="mt-2 text-sm font-semibold text-red-600">{err}</p> : null}
          <ShareList shares={shares} onCopy={copy} copied={copied} onRevoke={revoke} />
        </div>
      ) : null}
    </div>
  );
}

function CreateForm({
  label,
  setLabel,
  days,
  setDays,
  busy,
  onCreate,
}: {
  label: string;
  setLabel: (v: string) => void;
  days: string;
  setDays: (v: string) => void;
  busy: boolean;
  onCreate: () => void;
}) {
  return (
    <div className="flex flex-wrap items-end gap-2">
      <div className="flex-1 min-w-[160px]">
        <label className="mb-1 block text-xs font-bold text-ink-600">برچسب (اختیاری)</label>
        <input
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          placeholder="مثال: برای والدین"
          className="w-full rounded-xl border border-ink-900/10 bg-sand-50 p-2.5 text-sm text-ink-900 placeholder:text-ink-400 focus:border-blue-500 focus:outline-none"
        />
      </div>
      <div className="w-32">
        <label className="mb-1 block text-xs font-bold text-ink-600">انقضا (روز)</label>
        <input
          type="number"
          min={1}
          max={365}
          value={days}
          onChange={(e) => setDays(e.target.value)}
          placeholder="∞"
          dir="ltr"
          className="w-full rounded-xl border border-ink-900/10 bg-sand-50 p-2.5 text-sm text-ink-900 placeholder:text-ink-400 focus:border-blue-500 focus:outline-none"
        />
      </div>
      <button
        type="button"
        onClick={onCreate}
        disabled={busy}
        className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-blue-700 disabled:opacity-60"
      >
        {busy ? <Loader2 className="size-4 animate-spin" /> : <Link2 className="size-4" />}
        ساخت لینک
      </button>
    </div>
  );
}

function ShareList({
  shares,
  onCopy,
  copied,
  onRevoke,
}: {
  shares: Share[] | null;
  onCopy: (url: string) => void;
  copied: string | null;
  onRevoke: (id: string) => void;
}) {
  return (
    <div className="mt-4 flex flex-col gap-2">
      {shares === null ? (
        <p className="flex items-center gap-2 py-3 text-sm text-ink-600">
          <Loader2 className="size-4 animate-spin" /> در حال بارگذاری…
        </p>
      ) : shares.length === 0 ? (
        <p className="py-3 text-sm text-ink-400">هنوز لینکی نساخته‌اید.</p>
      ) : (
        shares.map((s) => (
          <div
            key={s.id}
            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-ink-900/10 bg-sand-50 p-3"
          >
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-ink-900" dir="ltr">
                {s.url}
              </p>
              <p className="mt-0.5 text-xs text-ink-400">
                {s.label ? `${s.label} · ` : ""}
                ساخته‌شده {faDateTime(s.createdAt)}
                {s.expiresAt ? ` · تا ${faDateTime(s.expiresAt)}` : " · بدون انقضا"}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onCopy(s.url)}
                className="inline-flex items-center gap-1 rounded-lg border border-ink-900/10 bg-white px-3 py-1.5 text-xs font-bold text-ink-900 hover:border-blue-500/40 hover:text-blue-700"
              >
                {copied === s.url ? "کپی شد!" : <><Copy className="size-3.5" /> کپی</>}
              </button>
              <button
                type="button"
                onClick={() => onRevoke(s.id)}
                className="inline-flex items-center gap-1 rounded-lg border border-ink-900/10 bg-white px-3 py-1.5 text-xs font-bold text-red-600 hover:border-red-300"
              >
                <Trash2 className="size-3.5" /> لغو
              </button>
            </div>
          </div>
        ))
      )}
    </div>
  );
}
