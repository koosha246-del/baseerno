import type { AnchorHTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/utils";

type Variant = "primary" | "secondary" | "ghost" | "sun" | "outline-light";
type Size = "md" | "lg";

type ButtonProps = AnchorHTMLAttributes<HTMLAnchorElement> & {
  variant?: Variant;
  size?: Size;
  children: ReactNode;
  icon?: boolean;
};

const variants: Record<Variant, string> = {
  primary:
    "bg-blue-600 text-white hover:bg-blue-700 active:bg-blue-700 shadow-[0_8px_20px_-10px_rgb(27_98_230/0.6)]",
  secondary:
    "bg-white text-ink-900 border border-ink-900/10 hover:border-ink-900/30 hover:bg-sand-50",
  ghost: "bg-transparent text-ink-900 hover:bg-ink-900/5",
  sun: "bg-sun-400 text-ink-900 hover:bg-sun-500 shadow-[0_8px_20px_-10px_rgb(245_180_0/0.7)]",
  "outline-light":
    "bg-white/10 text-white border border-white/40 backdrop-blur-[2px] hover:bg-white/20",
};

const sizes: Record<Size, string> = {
  md: "h-11 px-5 text-[15px]",
  lg: "h-13 px-7 text-base sm:text-[17px]",
};

/** لینک با ظاهر دکمه؛ همه CTAها anchor هستند تا با smooth scroll و tel: کار کنند. */
export function Button({
  variant = "primary",
  size = "md",
  className,
  children,
  icon = true,
  ...rest
}: ButtonProps) {
  return (
    <a
      {...rest}
      className={cn(
        "group/btn inline-flex items-center justify-center gap-2 rounded-xl font-semibold whitespace-nowrap",
        "transition-[background-color,border-color,transform,box-shadow] duration-200 ease-out",
        "hover:-translate-y-px active:translate-y-0",
        variants[variant],
        sizes[size],
        className,
      )}
    >
      {children}
      {icon && (
        <svg
          aria-hidden="true"
          viewBox="0 0 20 20"
          className="h-4 w-4 shrink-0 transition-transform duration-200 group-hover/btn:-translate-x-0.5"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M16 10H4M9 5l-5 5 5 5" />
        </svg>
      )}
    </a>
  );
}
