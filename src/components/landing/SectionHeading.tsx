import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Reveal } from "./Reveal";

type Props = {
  /** شماره و نام فصل داستان صفحه، مثل «۰۲ · یادگیری» */
  chapter?: string;
  title: ReactNode;
  lead?: ReactNode;
  align?: "start" | "center";
  tone?: "light" | "dark";
  className?: string;
};

export function SectionHeading({
  chapter,
  title,
  lead,
  align = "start",
  tone = "light",
  className,
}: Props) {
  const dark = tone === "dark";
  return (
    <Reveal
      className={cn("max-w-2xl", align === "center" && "mx-auto text-center", className)}
    >
      {chapter && (
        <span className={cn("eyebrow num-fa mb-4", dark && "text-sun-400")}>{chapter}</span>
      )}
      <h2
        className={cn(
          "text-balance text-3xl font-extrabold leading-[1.25] sm:text-4xl lg:text-[2.75rem] lg:leading-[1.2]",
          dark ? "text-white" : "text-ink-900",
        )}
      >
        {title}
      </h2>
      {lead && (
        <p
          className={cn(
            "mt-4 text-pretty text-base leading-8 sm:text-lg",
            dark ? "text-white/80" : "text-ink-600",
          )}
        >
          {lead}
        </p>
      )}
    </Reveal>
  );
}
