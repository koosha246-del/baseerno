import type { Metadata } from "next";
import { libraryBooks } from "@/lib/library";
import { buildPageMetadata, buildBreadcrumbLd, ldJson } from "@/lib/seo";
import { siteConfig } from "@/config/site";
import { LibraryCatalog } from "./LibraryCatalog";

export const metadata: Metadata = buildPageMetadata({
  title: "کتابخانه",
  description:
    "کتاب‌های تدریس‌شده در آموزشگاه زبان بصیر — منابع اصلی مسیر آموزشی برای هر مرحله.",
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
      <LibraryCatalog books={libraryBooks} />
    </>
  );
}
