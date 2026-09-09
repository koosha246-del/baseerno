import type { MetadataRoute } from "next";
import { siteConfig } from "@/config/site";

/**
 * sitemap — generated sitemap.xml.
 *
 * Two parts:
 *  1. Static public pages (deduplicated — the previous list repeated
 *     /courses, /library and /faq twice).
 *  2. Every PUBLISHED course detail page, at its canonical slug URL. The
 *     database is the single source of truth, so the catalog can only be
 *     built at request time here; a DB outage simply drops part 2 rather
 *     than failing the whole sitemap (graceful degradation contract).
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticPages: MetadataRoute.Sitemap = [
    { url: siteConfig.url, lastModified: new Date(), changeFrequency: "weekly", priority: 1 },
    { url: `${siteConfig.url}/courses`, lastModified: new Date(), changeFrequency: "weekly", priority: 0.9 },
    { url: `${siteConfig.url}/library`, lastModified: new Date(), changeFrequency: "monthly", priority: 0.8 },
    { url: `${siteConfig.url}/about`, lastModified: new Date(), changeFrequency: "monthly", priority: 0.8 },
    { url: `${siteConfig.url}/contact`, lastModified: new Date(), changeFrequency: "monthly", priority: 0.7 },
    { url: `${siteConfig.url}/faq`, lastModified: new Date(), changeFrequency: "monthly", priority: 0.6 },
    { url: `${siteConfig.url}/terms`, lastModified: new Date(), changeFrequency: "yearly", priority: 0.3 },
    { url: `${siteConfig.url}/privacy`, lastModified: new Date(), changeFrequency: "yearly", priority: 0.3 },
  ];

  let coursePages: MetadataRoute.Sitemap = [];
  try {
    const { repository } = await import("@/lib/db/repository");
    const courses = await repository.listPublicCourseParams();
    coursePages = courses.map((c) => ({
      url: `${siteConfig.url}/courses/${c.slug ?? c.id}`,
      lastModified: new Date(),
      changeFrequency: "weekly" as const,
      priority: 0.8,
    }));
  } catch {
    // DB unreachable — static pages still ship (never 500 the sitemap).
  }

  return [...staticPages, ...coursePages];
}
