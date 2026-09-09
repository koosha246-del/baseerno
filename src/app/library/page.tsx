import type { Metadata } from "next";
import { libraryBooks } from "@/lib/library";
import { buildPageMetadata, buildBreadcrumbLd, ldJson } from "@/lib/seo";
import { siteConfig } from "@/config/site";
import { LibraryClient } from "./LibraryClient";

export const metadata: Metadata = buildPageMetadata({
  title: "کتابخانه",
  description:
    "کتاب‌های تدریس‌شده در آکادمی بصیر نو — منابع اصلی دوره‌های زبان انگلیسی برای دانلود.",
  path: "/library",
});

export default function LibraryPage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: ldJson(
            buildBreadcrumbLd([
              { name: "خانه", url: siteConfig.url },
              { name: "کتابخانه", url: `${siteConfig.url}/library` },
            ]),
          ),
        }}
      />
      <LibraryClient books={libraryBooks} />
    </>
  );
}
