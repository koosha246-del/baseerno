"use client";

import { Printer } from "lucide-react";

/** Print the public report-card page using the browser's print dialog. */
export function PrintReportCardButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="inline-flex items-center gap-2 rounded-xl border border-ink-900/10 bg-white px-4 py-2 text-sm font-bold text-ink-900 shadow-soft transition-colors hover:border-blue-500/40 hover:text-blue-700 print:hidden"
    >
      <Printer className="size-4" />
      چاپ / ذخیره PDF
    </button>
  );
}
