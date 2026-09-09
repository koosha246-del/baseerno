/**
 * ─────────────────────────────────────────────────────────────
 *  داده‌های لندینگ‌پیج آموزشگاه زبان بصیر
 *  (پورت‌شده از نسخه Vite — تصاویر از public/images خوانده می‌شوند)
 * ─────────────────────────────────────────────────────────────
 */

export const site = {
  brand: "آموزشگاه زبان بصیر",
  brandEn: "Basir Language Academy",
  tagline: "آموزش زبان انگلیسی برای کودکان و نوجوانان",
  city: "همدان",
  /** شماره روی تابلو — پیش از انتشار تأیید شود */
  phone: "09367765484",
  phoneDisplay: "۰۹۳۶ ۷۷۶ ۵۴۸۴",
  instagram: "basir.language.academy",
  instagramUrl: "https://instagram.com/basir.language.academy",
} as const;

// منو: بخش‌های درون‌صفحه‌ای با انکر و صفحات واقعی با مسیر.
// «دوره‌ها»، «منابع» و «سؤالات» به صفحات واقعی لینک می‌شوند تا گراف
// لینک داخلی سایت کامل باشد (قبلاً همه انکر بودند و صفحات /courses،
// /library و /faq از منو غیرقابل دسترس بودند).
export const nav = [
  { label: "خانه", href: "#home" },
  { label: "دوره‌ها", href: "/courses" },
  { label: "مسیر یادگیری", href: "#journey" },
  { label: "منابع آموزشی", href: "/library" },
  { label: "درباره ما", href: "#about" },
  { label: "سؤالات", href: "/faq" },
  { label: "تماس", href: "#contact" },
] as const;

/**
 * آمار ساختاری مسیر آموزشی — فقط واقعیت‌های قابل‌استناد از همین صفحه،
 * نه ادعاهای بازاریابی. اعداد با CountUp در بخش «چرا بصیر» نمایش داده می‌شوند.
 */
export const stats = [
  { value: 5, label: "مرحله در مسیر یادگیری" },
  { value: 5, label: "منبع آموزشی استاندارد" },
  { value: 2, label: "گروه سنی؛ کودکان و نوجوانان" },
] as const;

/** سؤالات متداول لندینگ — هم در آکاردئون FAQ و هم برای FAQPage JSON-LD. */
export const landingFaqs = [
  {
    question: "دوره‌ها برای چه گروهی هستند؟",
    answer:
      "دوره‌های آموزشگاه برای کودکان و نوجوانان طراحی شده‌اند. هر زبان‌آموز بر اساس سن و سطح زبان در گروه مناسب قرار می‌گیرد.",
  },
  {
    question: "تعیین سطح چگونه انجام می‌شود؟",
    answer:
      "پیش از شروع، یک جلسه‌ی تعیین سطح برگزار می‌شود تا نقطه‌ی شروع مناسب در مسیر آموزشی مشخص شود. برای هماهنگی، کافی است با آموزشگاه تماس بگیرید.",
  },
  {
    question: "چه کتاب‌هایی تدریس می‌شوند؟",
    answer:
      "منابع آموزشی شامل مجموعه‌های Milestones، Smart English، Smart Plus، ACE it! و Genius هستند. کتاب هر زبان‌آموز بر اساس مرحله‌ای که در آن قرار دارد انتخاب می‌شود.",
  },
  {
    question: "مسیر یادگیری چگونه است؟",
    answer:
      "مسیر از مرحله‌ی «شروع» آغاز می‌شود و مرحله‌به‌مرحله تا سطح‌های بالاتر ادامه پیدا می‌کند. ارتقا به مرحله‌ی بعد بر اساس آمادگی زبان‌آموز انجام می‌شود.",
  },
  {
    question: "چگونه ثبت‌نام کنیم؟",
    answer:
      "برای ثبت‌نام، فرم «تعیین سطح و ثبت‌نام» در همین صفحه را تکمیل کنید یا با آموزشگاه تماس بگیرید تا زمان مشاوره و تعیین سطح هماهنگ شود.",
  },
] as const;

export const REGISTER_HREF = "#register";

export type Book = {
  id: string;
  /** نام دقیق روی جلد */
  title: string;
  /** اطلاعات چاپ‌شده روی جلد */
  format: string;
  /** سطح فقط در صورتی که روی جلد درج شده باشد */
  level?: string;
  /** مرحله‌ی این کتاب در مسیر یادگیری */
  stage: string;
  stageIndex: number;
  description: string;
  /** مسیر تصویر جلد در public/images */
  image: string;
  /** شناسه‌ی کتاب در /library برای لینک مستقیم به جزئیات (null = فاقد) */
  libraryId?: string;
  /** رنگ غالب جلد برای هماهنگی UI */
  accent: string;
};

export const books: Book[] = [
  {
    id: "milestones-a",
    title: "Milestones A",
    format: "Student Book with Workbook",
    stage: "شروع",
    stageIndex: 1,
    description:
      "اولین قدم‌های آشنایی با زبان؛ همراه با تصویر، صدا و فعالیت‌های کوتاه. برای کودکانی که تازه شروع می‌کنند و به محیط یادگیری عادت می‌کنند.",
    image: "/images/book-milestones-a.webp",
    libraryId: "milestones-a",
    accent: "#39b9dc",
  },
  {
    id: "smart-english-2",
    title: "Smart English 2",
    format: "Student Book with Workbook",
    stage: "پایه",
    stageIndex: 2,
    description:
      "ساخت پایه‌ی واژگان و جمله‌های ساده در موقعیت‌های روزمره. تمرکز روی شنیدن، تکرار و ساختن جمله‌های کوتاه با اعتمادبه‌نفس.",
    image: "/images/book-smart-english-2.webp",
    libraryId: "smart-english-2",
    accent: "#ee6aa7",
  },
  {
    id: "smart-plus",
    title: "Smart Plus",
    format: "3 in 1 · Student Book · Readers · Workbook",
    stage: "تقویت",
    stageIndex: 3,
    description:
      "تثبیت آموخته‌ها با خواندن، تمرین و مرور در قالب یک بسته‌ی سه‌بخشی. هر بخش (کتاب، داستان کوتاه و کاربرگ) به یک هدف آموزشی مشخص وصل است.",
    image: "/images/book-smart-plus.webp",
    libraryId: "smart-plus",
    accent: "#f26a3d",
  },
  {
    id: "ace-it-1",
    title: "ACE it! 1",
    format: "Student Book",
    stage: "پیشرفت",
    stageIndex: 4,
    description:
      "گام بعدی برای نوجوانان؛ تمرکز بر استفاده‌ی هدفمند از زبان. موضوع‌ها به دنیای نوجوان نزدیک است تا صحبت‌کردن به عادت روزمره تبدیل شود.",
    image: "/images/book-ace-it-1.webp",
    libraryId: "ace-it-1",
    accent: "#2c4a9a",
  },
  {
    id: "genius-1",
    title: "Genius 1",
    format: "3 in 1 · Student Book · Readers · Workbook",
    level: "A1",
    stage: "سطح بالاتر",
    stageIndex: 5,
    description:
      "ورود به سطح‌بندی استاندارد (CEFR) با محتوای گسترده‌تر و مهارت‌محور. مناسب زبان‌آموزانی که پایه را کامل کرده‌اند و به سطح بین‌المللی نزدیک می‌شوند.",
    image: "/images/book-genius-1.webp",
    libraryId: "genius-1",
    accent: "#1aa3c9",
  },
];
