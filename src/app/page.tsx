import type { Metadata } from "next";
import { Header } from "@/components/landing/Header";
import { Hero } from "@/components/landing/Hero";
import { WhyBasir } from "@/components/landing/WhyBasir";
import { LearningJourney } from "@/components/landing/LearningJourney";
import { Books } from "@/components/landing/Books";
import { ClassExperience } from "@/components/landing/ClassExperience";
import { Parents } from "@/components/landing/Parents";
import { AgeGroups } from "@/components/landing/AgeGroups";
import { Academy } from "@/components/landing/Academy";
import { FinalCta } from "@/components/site/final-cta";
import { FAQ } from "@/components/landing/FAQ";
import { Footer } from "@/components/landing/Footer";
import { site, landingFaqs } from "@/lib/landing-data";
import { buildPageMetadata, buildFaqLd, ldJson } from "@/lib/seo";

/**
 * آموزشگاه زبان بصیر — لندینگ‌پیج اصلی
 *
 * ساختار صفحه به‌صورت یک داستان:
 * Discover (Hero, Why) → Learn (Journey, Books) → Practice (Class)
 * → Progress (Parents, Age groups) → Join (Academy, CTA, FAQ)
 *
 * کاملاً استاتیک رندر می‌شود (بدون وابستگی به دیتابیس).
 *
 * سئو: از buildPageMetadata استفاده می‌شود تا openGraph/twitter — و مهم‌تر
 * از همه og:image — با بقیه سایت یکسان بماند. تعریف دستی openGraph بدون
 * images باعث می‌شد og:image در صفحه اصلی حذف شود (چون متادیتای صفحه،
 * متادیتای layout را جایگزین می‌کند).
 */
export const metadata: Metadata = buildPageMetadata({
  // بدون پسوند برند — template خودش «| آموزشگاه زبان بصیر» می‌چسباند
  title: "آموزش زبان انگلیسی کودکان و نوجوانان",
  description: `${site.tagline}؛ با تعیین سطح، مسیر آموزشی مشخص و منابع استاندارد.`,
  path: "/",
});

export default function HomePage() {
  return (
    <>
      {/* No local skip-link here: the root layout already renders a global
          "skip to #main-content". The <main> id must therefore be
          main-content (it was id="main", so the global skip link pointed at
          nothing on the landing page). */}
      <Header />
      {/* FAQPage JSON-LD — از همان داده‌ی آکاردئون FAQ تغذیه می‌شود تا
          گوگل بتواند سؤالات را به‌صورت rich result نمایش دهد. */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: ldJson(buildFaqLd(landingFaqs)) }}
      />
      <main id="main-content">
        <Hero />
        <WhyBasir />
        <LearningJourney />
        <Books />
        <ClassExperience />
        <Parents />
        <AgeGroups />
        <Academy />
        {/* فرم واقعی ثبت‌نام (Zod + CSRF + rate-limit) — جایگزین پنل
            tel/اینستاگرام. خودش id="register" دارد. */}
        <FinalCta />
        <FAQ />
      </main>
      <Footer />
    </>
  );
}
