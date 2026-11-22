"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Check,
  Copy,
  Link2,
  Loader2,
  Share2,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { formatDate, toPersianDigits } from "@/lib/format";

interface ShareRow {
  id: string;
  token: string;
  url: string;
  label: string | null;
  createdAt: string;
  expiresAt: string | null;
  viewCount: number;
  lastViewedAt: string | null;
}

interface Props {
  /** Omit for a student sharing their own card. */
  studentId?: string;
  studentName?: string;
  compact?: boolean;
}

/**
 * Mint and manage public report-card links (کارنامه اشتراکی).
 *
 * The token is a capability: anyone with the URL can read the card until
 * it is revoked or expires. Links are therefore shown with a revoke
 * action and a view counter.
 */
export function ReportCardShareButton({ studentId, studentName, compact }: Props) {
  const [open, setOpen] = useState(false);
  const [shares, setShares] = useState<ShareRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [label, setLabel] = useState("");
  const [expiresInDays, setExpiresInDays] = useState("30");
  const [error, setError] = useState("");

  const endpoint = studentId
    ? `/api/report-cards/share?studentId=${encodeURIComponent(studentId)}`
    : "/api/report-cards/share";

  const loadShares = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(endpoint, { headers: { Accept: "application/json" } });
      const data = (await res.json().catch(() => ({}))) as {
        shares?: ShareRow[];
        error?: string;
      };
      if (!res.ok) {
        setError(data.error ?? "دریافت لینک‌ها ناموفق بود.");
        return;
      }
      setShares(data.shares ?? []);
    } catch {
      setError("اتصال به سرور برقرار نشد.");
    } finally {
      setLoading(false);
    }
  }, [endpoint]);

  useEffect(() => {
    if (open) void loadShares();
  }, [open, loadShares]);

  async function copy(url: string, id: string) {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(id);
      toast.success("لینک کپی شد.");
      setTimeout(() => setCopiedId((current) => (current === id ? null : current)), 2000);
    } catch {
      toast.error("کپی خودکار ممکن نشد؛ لینک را دستی انتخاب کنید.");
    }
  }

  async function create() {
    if (creating) return;
    setCreating(true);
    setError("");
    try {
      const res = await fetch("/api/report-cards/share", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(studentId ? { studentId } : {}),
          label: label.trim() || undefined,
          expiresInDays: expiresInDays === "0" ? undefined : Number(expiresInDays),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        share?: {
          id: string;
          token: string;
          url: string;
          label: string | null;
          expiresAt: string | null;
        };
        error?: string;
      };
      if (!res.ok || !data.share) {
        setError(data.error ?? "ساخت لینک ناموفق بود.");
        return;
      }
      const created = data.share;
      const row: ShareRow = {
        id: created.id,
        token: created.token,
        url: created.url,
        label: created.label,
        createdAt: new Date().toISOString(),
        expiresAt: created.expiresAt,
        viewCount: 0,
        lastViewedAt: null,
      };
      setShares((prev) => [row, ...prev]);
      setLabel("");
      toast.success("لینک کارنامه ساخته شد.");
      void copy(row.url, row.id);
    } catch {
      setError("اتصال به سرور برقرار نشد.");
    } finally {
      setCreating(false);
    }
  }

  async function revoke(id: string) {
    if (revokingId) return;
    if (!window.confirm("این لینک باطل شود؟ بعد از ابطال دیگر باز نمی‌شود.")) return;
    setRevokingId(id);
    setError("");
    try {
      const res = await fetch(`/api/report-cards/share/${id}`, { method: "DELETE" });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "ابطال لینک ناموفق بود.");
        return;
      }
      setShares((prev) => prev.filter((share) => share.id !== id));
      toast.success("لینک باطل شد.");
    } catch {
      setError("اتصال به سرور برقرار نشد.");
    } finally {
      setRevokingId(null);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={
          compact
            ? "inline-flex items-center gap-1.5 rounded-lg border border-blue-500/20 bg-blue-500/5 px-2.5 py-1.5 text-xs font-bold text-blue-700 transition-colors hover:bg-blue-500/10"
            : "inline-flex items-center gap-1.5 rounded-xl border border-ink-900/10 bg-white px-3.5 py-2 text-sm font-bold text-ink-900 shadow-soft transition-colors hover:border-blue-500/40 hover:text-blue-700"
        }
      >
        <Share2 className="size-4" />
        {compact ? "اشتراک کارنامه" : "اشتراک‌گذاری کارنامه"}
      </button>

      {open ? (
        <div
          className="fixed inset-0 z-[100] flex items-start justify-center overflow-y-auto bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="اشتراک‌گذاری کارنامه"
        >
          <button
            type="button"
            className="absolute inset-0 cursor-default"
            aria-label="بستن"
            onClick={() => setOpen(false)}
          />
          <div className="relative my-8 w-full max-w-2xl rounded-2xl border border-ink-900/10 bg-white p-5 shadow-xl sm:p-6">
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-ink-900">
                  اشتراک‌گذاری کارنامه
                </h2>
                <p className="mt-1 text-xs leading-5 text-fg-secondary">
                  {studentName
                    ? `لینک عمومی کارنامه ${studentName} را بسازید و برای والدین یا خود دانش‌آموز بفرستید.`
                    : "یک لینک عمومی از کارنامه خود بسازید و برای والدین بفرستید."}{" "}
                  هر لینک را می‌توانید در هر زمان باطل کنید.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg p-1 text-fg-secondary hover:bg-sand-100 hover:text-ink-900"
                aria-label="بستن"
              >
                <X className="size-5" />
              </button>
            </div>

            <div className="rounded-xl border border-ink-900/10 bg-sand-50 p-4">
              <div className="grid gap-3 sm:grid-cols-[1fr_180px_auto] sm:items-end">
                <div>
                  <label className="mb-1 block text-xs font-medium text-fg-secondary">
                    برچسب (اختیاری)
                  </label>
                  <input
                    type="text"
                    value={label}
                    onChange={(event) => setLabel(event.target.value)}
                    placeholder="مثلاً: برای مادرم"
                    maxLength={80}
                    className="w-full rounded-lg border border-ink-900/10 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-fg-secondary">
                    اعتبار لینک
                  </label>
                  <select
                    value={expiresInDays}
                    onChange={(event) => setExpiresInDays(event.target.value)}
                    className="w-full rounded-lg border border-ink-900/10 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  >
                    <option value="7">۷ روز</option>
                    <option value="30">۳۰ روز</option>
                    <option value="90">۹۰ روز</option>
                    <option value="0">بدون انقضا</option>
                  </select>
                </div>
                <button
                  type="button"
                  onClick={() => void create()}
                  disabled={creating}
                  className="inline-flex h-[38px] items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-4 text-sm font-bold text-white transition-colors hover:bg-blue-700 disabled:opacity-50"
                >
                  {creating ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <Link2 className="size-4" />
                  )}
                  ساخت لینک
                </button>
              </div>
              {error ? (
                <p role="alert" className="mt-2 text-xs text-red-600">
                  {error}
                </p>
              ) : null}
            </div>

            <div className="mt-5">
              <h3 className="mb-2 text-sm font-bold text-ink-900">
                لینک‌های فعال
              </h3>
              {loading ? (
                <div className="flex items-center justify-center rounded-xl border border-ink-900/10 py-8 text-fg-secondary">
                  <Loader2 className="size-5 animate-spin" />
                </div>
              ) : shares.length === 0 ? (
                <p className="rounded-xl border border-dashed border-ink-900/15 px-4 py-6 text-center text-sm text-fg-secondary">
                  هنوز لینکی ساخته نشده است.
                </p>
              ) : (
                <ul className="flex flex-col gap-2">
                  {shares.map((share) => (
                    <li
                      key={share.id}
                      className="rounded-xl border border-ink-900/10 bg-white p-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-sm font-bold text-ink-900">
                            {share.label ?? "لینک بدون عنوان"}
                          </p>
                          <p className="mt-0.5 text-[0.7rem] text-fg-muted">
                            ساخته‌شده {formatDate(share.createdAt, "short")}
                            {share.expiresAt
                              ? ` · اعتبار تا ${formatDate(share.expiresAt, "short")}`
                              : " · بدون انقضا"}
                            {" · "}
                            {toPersianDigits(share.viewCount)} بازدید
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => void copy(share.url, share.id)}
                            className="inline-flex items-center gap-1 rounded-lg border border-ink-900/10 px-2.5 py-1.5 text-xs font-bold text-ink-900 hover:bg-sand-50"
                          >
                            {copiedId === share.id ? (
                              <Check className="size-3.5 text-emerald-600" />
                            ) : (
                              <Copy className="size-3.5" />
                            )}
                            کپی
                          </button>
                          <button
                            type="button"
                            onClick={() => void revoke(share.id)}
                            disabled={revokingId === share.id}
                            className="inline-flex items-center gap-1 rounded-lg border border-red-500/20 px-2.5 py-1.5 text-xs font-bold text-red-600 hover:bg-red-50 disabled:opacity-50"
                          >
                            {revokingId === share.id ? (
                              <Loader2 className="size-3.5 animate-spin" />
                            ) : (
                              <Trash2 className="size-3.5" />
                            )}
                            ابطال
                          </button>
                        </div>
                      </div>
                      <input
                        type="text"
                        readOnly
                        value={share.url}
                        dir="ltr"
                        onFocus={(event) => event.currentTarget.select()}
                        className="mt-2 w-full rounded-lg border border-ink-900/10 bg-sand-50 px-2.5 py-1.5 text-left text-[0.7rem] text-fg-secondary"
                      />
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
