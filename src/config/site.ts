/**
 * Central site configuration — typed, editable, the single place to change
 * brand identity, contact info, and navigation.
 *
 * Focus: ONLY English language learning (grammar, vocabulary, reading,
 * listening, writing, IELTS). No rhetoric / communication / فن بیان.
 * Audience: Persian-speaking learners — kids, teens, adults.
 */
export const siteConfig = {
  name: "آموزشگاه زبان بصیر",
  nameEn: "Basir Language Academy",
  shortName: "بصیر",
  tagline: "آموزش زبان انگلیسی برای کودکان و نوجوانان",
  description:
    "آموزشگاه زبان بصیر — آموزش حضوری زبان انگلیسی برای کودکان و نوجوانان؛ از تعیین سطح تا مسیر قدم‌به‌قدم با کتاب‌های استاندارد تدریس‌شده (Milestones A، Smart English 2، Smart Plus، ACE it! 1 و Genius 1).",
  url: "https://baseerno.ir",
  locale: "fa_IR",
  lang: "fa",
  dir: "rtl" as const,
  foundedYear: 1398,
  contact: {
    email: "info@baseerno.ir",
    /** شماره روی تابلوی آموزشگاه — از داده‌های لندینگ (landing-data.ts) */
    phone: "۰۹۳۰ ۷۷۲ ۵۴۸۴",
    phoneHref: "+989307725484",
    /** آدرس دقیق عمداً خالی است تا زمانی که آموزشگاه تأییدش کند */
    address: "",
  },
  social: {
    /** فقط کانال‌های واقعی و تأییدشده — لینک‌های جعلی حذف شدند */
    instagram: "https://instagram.com/basir.language.academy",
    telegram: "",
    youtube: "",
    linkedin: "",
    aparat: "",
  },
} as const;

export type SiteConfig = typeof siteConfig;
