"use client";

import { createContext, useContext, type ReactNode } from "react";

/**
 * Lightweight theme context.
 *
 * The UI is forced to the light theme for now (same behaviour the previous
 * next-themes setup had with `forcedTheme="light"`). next-themes injected a
 * pre-hydration inline script built from `Function.prototype.toString()`; the
 * production minifier broke that script ("s is not defined") and crashed the
 * app during hydration. This provider needs no inline script.
 */

export type Theme = "light" | "dark" | "system";

interface ThemeContextValue {
  theme: Theme;
  resolvedTheme: "light" | "dark";
  setTheme: (theme: Theme) => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: "light",
  resolvedTheme: "light",
  setTheme: () => {},
});

export function ThemeProvider({ children }: { children: ReactNode }) {
  return (
    <ThemeContext.Provider
      value={{ theme: "light", resolvedTheme: "light", setTheme: () => {} }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}
