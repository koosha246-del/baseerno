import { type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

interface StatCardProps {
  label: string;
  value: string | number;
  icon: LucideIcon;
  trend?: { value: string; positive: boolean };
  className?: string;
  accent?: "brand" | "navy" | "green" | "blue" | "amber";
}

/**
 * Accent only on the icon chip + start border — card body stays neutral
 * so a grid of stats doesn't look like a wall of solid color blocks.
 * Light theme matching the site identity (white card, sand page).
 */
const accentBorder: Record<NonNullable<StatCardProps["accent"]>, string> = {
  brand: "border-s-blue-600",
  navy: "border-s-navy-700",
  green: "border-s-leaf-500",
  blue: "border-s-blue-500",
  amber: "border-s-sun-400",
};

const accentIcon: Record<NonNullable<StatCardProps["accent"]>, string> = {
  brand: "bg-blue-600/10 text-blue-700",
  navy: "bg-navy-800/10 text-navy-800",
  green: "bg-leaf-500/10 text-leaf-500",
  blue: "bg-blue-500/10 text-blue-600",
  amber: "bg-sun-400/20 text-[#9a6a00]",
};

export function StatCard({
  label,
  value,
  icon: Icon,
  trend,
  className,
  accent = "brand",
}: StatCardProps) {
  return (
    <div
      aria-label={`${label}: ${value}`}
      className={cn(
        "relative overflow-hidden rounded-xl border border-ink-900/10 bg-white p-5 shadow-soft",
        "border-s-4 transition-[box-shadow,transform] duration-200 ease-out hover:-translate-y-0.5 hover:shadow-md",
        accentBorder[accent],
        className,
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <span className="text-sm font-medium text-ink-600">{label}</span>
          <span className="num-fa truncate text-2xl font-extrabold text-ink-900">{value}</span>
          {trend ? (
            <span
              className={cn(
                "mt-1 text-xs font-semibold",
                trend.positive ? "text-leaf-500" : "text-red-500",
              )}
            >
              {trend.positive ? "↑" : "↓"} {trend.value}
            </span>
          ) : null}
        </div>
        <div
          className={cn(
            "flex size-10 shrink-0 items-center justify-center rounded-lg",
            accentIcon[accent],
          )}
        >
          <Icon className="size-5" />
        </div>
      </div>
    </div>
  );
}
