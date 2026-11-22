/**
 * Library catalog — the coursebooks taught at the institute.
 *
 * The site does not distribute book files; the catalog is informational and
 * directs visitors to the front desk for printed copies.
 */

import { cldImage } from "./image";

export interface Book {
  id: string;
  title: string;
  subtitle?: string;
  author: string;
  level: string;
  description: string;
  price: number; // Tomans
  cover: string; // Cloudinary public ID (e.g. "library/milestones-a")
  localCover: string; // public fallback used when Cloudinary is not configured
  pages?: number;
}

export const libraryBooks: Book[] = [
  {
    id: "milestones-a",
    title: "Milestones A",
    subtitle: "Student Book with Workbook",
    author: "Fereshteh Torkaman & Masoud Bahrami",
    level: "مقدماتی",
    description:
      "کتاب پایه مجموعه Milestones برای شروع یادگیری زبان انگلیسی. شامل تمرین‌ها و تکالیف تعاملی برای تثبیت مفاهیم پایه.",
    price: 250_000,
    cover: "library/milestones-a",
    localCover: "/library/milestones-a.jpg",
    pages: 120,
  },
  {
    id: "genius-1",
    title: "Genius 1",
    subtitle: "Student Book • Readers • Workbook",
    author: "Masoud Bahrami, Fereshteh Torkaman & Maryam Azarakhshi",
    level: "A1",
    description:
      "کتاب اول مجموعه Genius در سطح A1. شامل Student Book، کتابخوان (Readers) و کتاب تمرین برای یادگیری جامع زبان.",
    price: 280_000,
    cover: "library/genius-1",
    localCover: "/library/genius-1.jpg",
    pages: 152,
  },
  {
    id: "ace-it-1",
    title: "Ace it! 1",
    subtitle: "Student Book",
    author: "Masoud Bahrami, Fereshteh Torkaman & Maryam Azarakhshi",
    level: "A1 – A2",
    description:
      "کتاب اول مجموعه Ace it! برای تقویت مهارت‌های چهارگانه زبان انگلیسی با رویکرد عملی و کاربردی.",
    price: 260_000,
    cover: "library/ace-it-1",
    localCover: "/library/ace-it-1.jpg",
    pages: 140,
  },
  {
    id: "smart-english-2",
    title: "Smart English 2",
    subtitle: "Student Book with Workbook",
    author: "Fereshteh Torkaman & Masoud Bahrami",
    level: "A1 – A2",
    description:
      "کتاب دوم مجموعه Smart English با تمرکز بر مکالمه روزمره و واژگان کاربردی در موقعیت‌های واقعی.",
    price: 270_000,
    cover: "library/smart-english-2",
    localCover: "/library/smart-english-2.jpg",
    pages: 148,
  },
  {
    id: "smart-plus",
    title: "Smart plus",
    subtitle: "Student Book • Readers • Notebook",
    author: "Masoud Bahrami, Fereshteh Torkaman & Maryam Azarakhshi",
    level: "A2 – B1",
    description:
      "مجموعه جامع Smart plus شامل کتاب درسی، کتابخوان و دفتر تمرین. مناسب زبان‌آموزان سطح متوسط برای تقویت هر چهار مهارت.",
    price: 300_000,
    cover: "library/smart-plus",
    localCover: "/library/smart-plus.jpg",
    pages: 180,
  },
];

/** Get a book's cover image URL (Cloudinary CDN or local fallback). */
export function getBookCover(book: Book): string {
  // When Cloudinary is not configured, use the local JPG directly
  // instead of the SVG placeholder path that cldImage() generates.
  if (!process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME) {
    return book.localCover;
  }
  return cldImage(book.cover, { width: 400, height: 600, crop: "fit", quality: 80 });
}

export function findBook(id: string): Book | undefined {
  return libraryBooks.find((b) => b.id === id);
}

export function formatToman(amount: number): string {
  return amount.toLocaleString("fa-IR") + " تومان";
}
