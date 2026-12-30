/**
 * ─────────────────────────────────────────────────────────────
 *  مسیر کتاب‌های آموزشی آموزشگاه زبان بصیر
 *
 *  منبع واحد ترتیب کتاب‌ها. فهرست دقیقاً همان پنج کتابی است که
 *  آموزشگاه تدریس می‌کند و در /library و بخش «مسیر یادگیری»
 *  نمایش داده می‌شود؛ هیچ کتابی که تدریس نمی‌شود اینجا نیاید.
 *  (قبلاً این فایل شش کتاب خارجی را فهرست می‌کرد که با کتاب‌های
 *  واقعی و با آمار صفحه اصلی و صفحه کتابخانه ناسازگار بود.)
 *
 *  متن سؤالات متداول، توضیحات سئو و صفحه /courses از همین‌جا
 *  تغذیه می‌شوند تا هرگز واگرا نشوند.
 * ─────────────────────────────────────────────────────────────
 */

export interface CurriculumStep {
  id: string;
  /** شماره‌ی قدم (۱ تا ۵) */
  step: number;
  /** شماره به فارسی — برای نمایش داخل نشان قدم */
  stepFa: string;
  /** برچسب قدم: «قدم اول» … */
  stepLabel: string;
  /** نام کتاب — دقیقاً همان‌طور که روی جلد نوشته شده است */
  title: string;
  /** سطح زبان‌آموزانی که این کتاب برایشان انتخاب می‌شود */
  level: string;
  /** توضیح کوتاه نقش این کتاب در مسیر */
  description: string;
}

export const curriculum: CurriculumStep[] = [
  {
    id: "milestones-a",
    step: 1,
    stepFa: "۱",
    stepLabel: "قدم اول",
    title: "Milestones A",
    level: "مقدماتی — کودکان",
    description:
      "شروع مسیر با Milestones A؛ آشنایی با صداها، واژه‌های پایه و ساختن اولین جمله‌ها.",
  },
  {
    id: "smart-english-2",
    step: 2,
    stepFa: "۲",
    stepLabel: "قدم دوم",
    title: "Smart English 2",
    level: "مقدماتی",
    description:
      "ساخت پایه‌ی واژگان و ساختارهای ساده با Smart English 2؛ تمرکز روی شنیدن و جمله‌سازی.",
  },
  {
    id: "smart-plus",
    step: 3,
    stepFa: "۳",
    stepLabel: "قدم سوم",
    title: "Smart Plus",
    level: "متوسط",
    description:
      "تثبیت آموخته‌ها با Smart Plus؛ کتاب درس، کتاب‌خوان و دفتر تمرین در یک بسته.",
  },
  {
    id: "ace-it-1",
    step: 4,
    stepFa: "۴",
    stepLabel: "قدم چهارم",
    title: "ACE it! 1",
    level: "متوسط",
    description:
      "استفاده‌ی هدفمند از زبان با ACE it! 1؛ گفتگو، خواندن و نوشتن در موقعیت‌های واقعی.",
  },
  {
    id: "genius-1",
    step: 5,
    stepFa: "۵",
    stepLabel: "قدم پنجم",
    title: "Genius 1",
    level: "A1 (CEFR)",
    description:
      "ورود به سطح‌بندی استاندارد با Genius 1؛ جمع‌بندی مسیر و آماده‌شدن برای سطوح بالاتر.",
  },
];

/** ترتیب کتاب‌ها به‌صورت متن فارسی — برای پاسخ سؤالات متداول و سئو */
export const curriculumOrder =
  "Milestones A، Smart English 2، Smart Plus، ACE it! 1 و Genius 1";

/** تعداد قدم‌های مسیر — برای آمار و متن‌ها (همیشه با فهرست بالا هم‌خوان) */
export const curriculumCount = curriculum.length;
