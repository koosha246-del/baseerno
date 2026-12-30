"use client";

import { usePathname } from "next/navigation";
import {
  PanelLeftClose,
  PanelLeftOpen,
  LogOut,
  GraduationCap,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { getSidebarForRole } from "../config/sidebar";
import type { Role } from "@/lib/db/types";

interface SidebarProps {
  role: string;
  userName: string;
  collapsed?: boolean;
  onToggle?: () => void;
}

export function Sidebar({ role, userName, collapsed = false, onToggle }: SidebarProps) {
  const pathname = usePathname();
  const items = getSidebarForRole(role as Role);

  async function handleLogout() {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {
      // Network failure — still leave the UI; the cookie/session check
      // on the next page load is the source of truth.
    }
    window.location.assign("/login");
  }

  return (
    <aside
      className={cn(
        "flex h-full flex-col border-l border-white/10 bg-navy-950 transition-all duration-300 ease-out",
        collapsed ? "w-[72px]" : "w-64"
      )}
    >
      {/* Brand — هماهنگ با لوگوی سایت */}
      <div className="flex h-16 items-center gap-3 border-b border-white/10 px-4">
        <div className="relative flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-blue-600 text-base font-black text-white">
          <span className="-translate-y-px">ب</span>
          <span className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full border-2 border-navy-950 bg-sun-400" />
        </div>
        {!collapsed ? (
          <div className="flex flex-col overflow-hidden">
            <span className="truncate text-sm font-bold text-white">آموزشگاه بصیر</span>
            <span className="truncate text-[0.65rem] text-white/60">
              {role === "STUDENT" ? "پنل زبان‌آموز" : role === "TEACHER" ? "پنل مدرس" : "پنل مدیریت"}
            </span>
          </div>
        ) : null}
      </div>

      {/* Nav items */}
      <nav className="flex-1 overflow-y-auto px-3 py-4">
        <ul className="flex flex-col gap-1">
          {items.map((item) => {
            const Icon = item.icon;
            const isActive =
              pathname === item.href ||
              (item.href !== "/dashboard" && pathname.startsWith(item.href));
            return (
              <li key={item.id + item.label}>
                {/* Plain anchor: dashboard links use a full page load so a
                    cut-off client navigation stream cannot break the page. */}
                <a
                  href={item.href}
                  className={cn(
                    "group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-200",
                    isActive
                      ? "bg-blue-600 font-semibold text-white shadow-[0_8px_20px_-10px_rgb(27_98_230/0.7)]"
                      : "text-white/70 hover:bg-white/5 hover:text-white",
                  )}
                  title={collapsed ? item.label : undefined}
                >
                  <Icon className="size-5 shrink-0" />
                  {!collapsed ? <span className="truncate">{item.label}</span> : null}
                </a>
              </li>
            );
          })}
        </ul>
      </nav>

      {/* User + Logout */}
      <div className="border-t border-white/10 p-3">
        {!collapsed ? (
          <div className="mb-2 flex items-center gap-3 px-3">
            <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-blue-600 text-xs font-bold text-white">
              {userName.charAt(0)}
            </div>
            <div className="flex flex-col overflow-hidden">
              <span className="truncate text-sm font-semibold text-white">{userName}</span>
              <span className="truncate text-[0.65rem] text-white/60">
                {role === "STUDENT" ? "دانش‌آموز" : role === "TEACHER" ? "معلم" : "مدیر"}
              </span>
            </div>
          </div>
        ) : null}
        <button
          onClick={handleLogout}
          className={cn(
            "flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-white/70 transition-colors hover:bg-red-500/10 hover:text-red-400",
            collapsed && "justify-center"
          )}
          title={collapsed ? "خروج" : undefined}
        >
          <LogOut className="size-5 shrink-0" />
          {!collapsed ? <span>خروج</span> : null}
        </button>
      </div>

      {/* Toggle collapse */}
      <button
        onClick={onToggle}
        className="absolute top-20 hidden -translate-x-1/2 rounded-full border border-white/10 bg-navy-800 p-1.5 text-white/70 transition-colors hover:text-white lg:block"
        style={
          collapsed
            ? { right: "-12px", left: "auto" }
            : { right: "auto", left: "0px" }
        }
        aria-label={collapsed ? "باز کردن سایدبار" : "بستن سایدبار"}
      >
        {collapsed ? (
          <PanelLeftOpen className="size-4" />
        ) : (
          <PanelLeftClose className="size-4" />
        )}
      </button>
    </aside>
  );
}
