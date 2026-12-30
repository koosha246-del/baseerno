import type { MetadataRoute } from "next";
import { siteConfig } from "@/config/site";

/**
 * robots — generated robots.txt.
 * Allows all crawlers, points to sitemap.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        // مسیرهای خصوصی/ابزاری نباید ایندکس شوند (داشبورد پشت ورود است،
        // صفحه‌های ورود و ثبت‌نام و پیش‌نمایش هم محتوای عمومی نیستند).
        disallow: [
          "/api/",
          "/_next/",
          "/dashboard",
          "/panel-preview",
          "/login",
          "/register",
          "/forgot-password",
          "/reset-password",
          "/verify",
        ],
      },
    ],
    sitemap: `${siteConfig.url}/sitemap.xml`,
    host: siteConfig.url,
  };
}
