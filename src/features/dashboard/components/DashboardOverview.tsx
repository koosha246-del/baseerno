"use client";

import Link from "next/link";
import {
  BookOpen,
  GraduationCap,
  BarChart3,
  Award,
  CreditCard,
  Users,
  DollarSign,
  TrendingUp,
  ClipboardList,
  MessageSquare,
  FileText,
  UserPlus,
  LayoutDashboard,
  ArrowLeft,
  type LucideIcon,
} from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { StatCard } from "./StatCard";

interface DashboardOverviewProps {
  stats: Array<{
    label: string;
    value: string | number;
    accent?: "brand" | "navy" | "green" | "blue" | "amber";
  }>;
  recentActivity: Array<{
    id: string;
    title: string;
    subtitle: string;
    status: string;
    statusColor: "green" | "blue" | "amber" | "red";
  }>;
  /** داده‌ی نمودار ساده — اختیاری؛ بدون آن بخش نمودار رندر نمی‌شود */
  chart?: {
    title: string;
    /** برچسب هر میله */
    data: Array<{ label: string; value: number }>;
  };
  /** دسترسی‌های سریع نقش‌محور */
  quickActions?: Array<{ label: string; href: string; icon: string }>;
  role: string;
}

const statusClasses = {
  green: "bg-leaf-500/10 text-leaf-500",
  blue: "bg-blue-500/10 text-blue-600",
  amber: "bg-sun-400/20 text-[#9a6a00]",
  red: "bg-red-500/10 text-red-600",
};

const actionIcons: Record<string, LucideIcon> = {
  BookOpen,
  GraduationCap,
  BarChart3,
  Award,
  CreditCard,
  Users,
  ClipboardList,
  MessageSquare,
  FileText,
  UserPlus,
  DollarSign,
  LayoutDashboard,
};

const ICON_NAMES = Object.keys(actionIcons);

export function DashboardOverview({
  stats,
  recentActivity,
  chart,
  quickActions = [],
  role,
}: DashboardOverviewProps) {
  return (
    <div className="flex flex-col gap-6">
      {/* Welcome */}
      <div>
        <h1 className="text-2xl font-extrabold text-ink-900">
          {role === "STUDENT"
            ? "داشبورد شما"
            : role === "TEACHER"
              ? "پنل مدرسی"
              : "پنل مدیریت"}
        </h1>
        <p className="mt-1 text-sm text-ink-600">خلاصه وضعیت حساب کاربری شما</p>
      </div>

      {/* Stat cards grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat, i) => {
          const icons: Array<LucideIcon> = [
            BookOpen,
            GraduationCap,
            BarChart3,
            DollarSign,
            Users,
            Award,
            CreditCard,
            TrendingUp,
          ];
          const Icon = icons[i % icons.length]!;
          return (
            <StatCard
              key={stat.label}
              label={stat.label}
              value={stat.value}
              icon={Icon}
              accent={stat.accent}
            />
          );
        })}
      </div>

      {/* Quick actions — کمترین کلیک تا هدف */}
      {quickActions.length > 0 ? (
        <div>
          <h2 className="mb-3 text-sm font-bold text-ink-600">دسترسی سریع</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {quickActions.map((action) => {
              const Icon = actionIcons[action.icon] ?? LayoutDashboard;
              return (
                <Link
                  key={action.href + action.label}
                  href={action.href}
                  className="group flex flex-col items-center gap-2.5 rounded-xl border border-ink-900/10 bg-white p-4 text-center shadow-soft transition-[transform,box-shadow,border-color] duration-200 ease-out hover:-translate-y-0.5 hover:border-blue-600/30 hover:shadow-md"
                >
                  <span className="grid size-10 place-items-center rounded-lg bg-blue-50 text-blue-700 transition-colors group-hover:bg-blue-600 group-hover:text-white">
                    <Icon className="size-5" />
                  </span>
                  <span className="text-[13px] font-semibold text-ink-900">{action.label}</span>
                </Link>
              );
            })}
          </div>
        </div>
      ) : null}

      {/* Chart + Recent activity */}
      <div className={chart ? "grid gap-6 xl:grid-cols-5" : ""}>
        {/* Simple readable chart */}
        {chart && chart.data.length > 0 ? (
          <div className="rounded-xl border border-ink-900/10 bg-white p-5 shadow-soft xl:col-span-3">
            <h2 className="mb-4 text-lg font-bold text-ink-900">{chart.title}</h2>
            <div className="h-56 w-full" dir="ltr">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chart.data} margin={{ top: 8, right: 8, bottom: 0, left: -16 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgb(11 27 58 / 0.08)" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 12, fill: "#7c8799" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 12, fill: "#7c8799" }}
                    axisLine={false}
                    tickLine={false}
                    width={56}
                  />
                  <Tooltip
                    cursor={{ fill: "rgb(27 98 230 / 0.06)" }}
                    contentStyle={{
                      borderRadius: 12,
                      border: "1px solid rgb(11 27 58 / 0.1)",
                      fontSize: 13,
                      fontFamily: "inherit",
                      direction: "rtl" as const,
                    }}
                  />
                  <Bar
                    dataKey="value"
                    name={chart.title}
                    fill="#1b62e6"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={44}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        ) : null}

        {/* Recent Activity */}
        <div
          className={`rounded-xl border border-ink-900/10 bg-white p-5 shadow-soft ${
            chart ? "xl:col-span-2" : ""
          }`}
        >
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-bold text-ink-900">فعالیت اخیر</h2>
            {role === "STUDENT" ? (
              <Link
                href="/dashboard/courses"
                className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 transition-colors hover:text-blue-500"
              >
                همه دوره‌ها
                <ArrowLeft className="size-3.5" />
              </Link>
            ) : null}
          </div>
          {recentActivity.length === 0 ? (
            <p className="py-8 text-center text-sm text-ink-400">فعالیتی یافت نشد.</p>
          ) : (
            <div role="list" className="flex flex-col gap-3">
              {recentActivity.map((item) => (
                <div
                  key={item.id}
                  role="listitem"
                  className="flex items-center justify-between gap-3 rounded-lg border border-ink-900/10 bg-sand-50 px-4 py-3 transition-colors hover:border-blue-600/25"
                >
                  <div className="flex min-w-0 flex-col">
                    <span className="truncate text-sm font-semibold text-ink-900">
                      {item.title}
                    </span>
                    <span className="truncate text-xs text-ink-600">{item.subtitle}</span>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-0.5 text-[0.65rem] font-bold ${
                      statusClasses[item.statusColor]
                    }`}
                  >
                    {item.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/** نام آیکون‌های مجاز برای دسترسی سریع — برای اعتبارسنجی در page.tsx */
export const allowedQuickActionIcons = ICON_NAMES;
