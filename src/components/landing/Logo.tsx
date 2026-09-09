import { cn } from "@/lib/utils";
import { site } from "@/lib/landing-data";

type Props = { light?: boolean; className?: string; size?: "sm" | "md" };

/**
 * لوگوتایپ ساده: یک کاشی آبی با حرف «ب» و یک نقطه‌ی زرد.
 */
export function Logo({ light = false, className, size = "md" }: Props) {
  const big = size === "md";
  return (
    <span className={cn("flex items-center gap-2.5", className)}>
      <span
        className={cn(
          "relative grid shrink-0 place-items-center rounded-[10px] bg-blue-600 font-black text-white",
          big ? "h-10 w-10 text-xl" : "h-9 w-9 text-lg",
        )}
        aria-hidden="true"
      >
        <span className="-translate-y-px">ب</span>
        <span className="absolute -right-1 -top-1 h-3 w-3 rounded-full border-2 border-white bg-sun-400" />
      </span>
      <span className="flex flex-col leading-none">
        <span
          className={cn(
            "font-extrabold",
            big ? "text-[17px]" : "text-base",
            light ? "text-white" : "text-ink-900",
          )}
        >
          {site.brand}
        </span>
        <span
          className={cn(
            "mt-1 text-[11px] font-medium tracking-wide",
            light ? "text-white/70" : "text-ink-400",
          )}
        >
          {site.brandEn}
        </span>
      </span>
    </span>
  );
}
