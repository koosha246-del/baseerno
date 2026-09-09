"use client";

import { useState, useEffect, useRef } from "react";
import { Menu, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SearchResults } from "./SearchResults";
import { NotificationDropdown } from "./NotificationDropdown";
import { featureEnabled } from "@/lib/phases";

interface SearchResult {
  type: "course" | "message" | "user";
  id: string;
  title: string;
  subtitle: string;
  link: string;
}

interface TopBarProps {
  onMenuToggle: () => void;
  userName: string;
  role: string;
  userId: string;
}

export function TopBar({ onMenuToggle, userName, role, userId }: TopBarProps) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const roleLabel =
    role === "STUDENT"
      ? "دانش‌آموز"
      : role === "TEACHER"
        ? "معلم"
        : "مدیر";

  useEffect(() => {
    if (query.length < 2) {
      setResults([]);
      setOpen(false);
      setLoading(false);
      return;
    }

    // Abort the in-flight request on every keystroke so two overlapping
    // fetches can't resolve out of order and paint stale results.
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(query)}`, {
          signal: controller.signal,
        });
        const data = await res.json();
        setResults(data.results ?? []);
        setOpen(true);
      } catch {
        if (!controller.signal.aborted) setResults([]);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 300);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Escape") {
      setOpen(false);
      inputRef.current?.blur();
    }
  }

  return (
    <header className="flex h-16 shrink-0 items-center justify-between gap-4 border-b border-ink-900/10 bg-white px-4 lg:px-6">
      <div className="flex items-center gap-3">
        <Button
          variant="ghost"
          size="icon"
          className="text-ink-600 hover:bg-sand-100 hover:text-ink-900 lg:hidden"
          onClick={onMenuToggle}
        >
          <Menu className="size-5" />
        </Button>

        {/* Phase gate: dashboard search (search:2) is a tier-2 feature —
            rendering its box on phase 1 would show a dead input that only
            ever 403s (the API is gated in api-phases). Same as the sidebar
            item filtering. */}
        {featureEnabled("search") && (
        <div ref={wrapperRef} className="relative hidden sm:block">
          <div className="flex items-center gap-2 rounded-lg border border-ink-900/10 bg-sand-100 px-3 py-2 text-sm transition-colors focus-within:border-blue-600/40 focus-within:bg-white">
            <Search className="size-4 text-ink-400" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onFocus={() => results.length > 0 && setOpen(true)}
              onKeyDown={handleKeyDown}
              placeholder="جستجوی دوره، پیام، کاربر..."
              className="w-48 bg-transparent text-sm text-ink-900 placeholder:text-ink-400 focus:outline-none lg:w-64"
              dir="rtl"
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setResults([]);
                  setOpen(false);
                }}
                className="text-ink-400 hover:text-ink-900"
                aria-label="پاک کردن جستجو"
              >
                <X className="size-3.5" />
              </button>
            )}
          </div>

          {open && (
            <div className="absolute left-0 top-full z-50 mt-1 w-80 overflow-hidden rounded-lg border border-ink-900/10 bg-white shadow-xl">
              {loading ? (
                <div className="px-4 py-6 text-center text-sm text-ink-400">
                  در حال جستجو...
                </div>
              ) : (
                <SearchResults results={results} onSelect={() => setOpen(false)} />
              )}
            </div>
          )}
        </div>
        )}
      </div>

      <div className="flex items-center gap-3">
        <span className="rounded-full bg-blue-600 px-3 py-1 text-[0.7rem] font-bold text-white">
          {roleLabel}
        </span>

        {/* Phase gate: notifications is tier-2; without this the bell
            renders on phase 1 and fires 403s at /api/notifications on
            every dashboard load (sidebar already hides its item). */}
        {featureEnabled("notifications") && (
          <NotificationDropdown userId={userId} />
        )}

        <div className="flex items-center gap-2">
          <div className="flex size-8 items-center justify-center rounded-full bg-blue-600 text-xs font-bold text-white">
            {userName.charAt(0)}
          </div>
          <span className="hidden text-sm font-medium text-ink-900 sm:block">
            {userName}
          </span>
        </div>
      </div>
    </header>
  );
}
