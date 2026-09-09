/**
 * Course details for the detail/checkout page.
 * Extends the catalog course with long-form copy only shown on the page.
 */
export interface CourseCurriculumItem {
  id: string;
  title: string;
  durationMinutes: number;
  /** Whether the lesson is free to preview. */
  free?: boolean;
  /** Section/chapter title this lesson belongs to (null = «عمومی»). */
  sectionTitle?: string | null;
}

export interface CourseLearningOutcome {
  id: string;
  text: string;
}

export interface CourseRequirement {
  id: string;
  text: string;
}

export interface CourseDetail {
  /** Matches the catalog Course.id. */
  id: string;
  /** SEO url fragment ("/courses/<slug>"); null on pre-slug rows (id URL). */
  slug: string | null;
  /** Canonical detail path: /courses/<slug ?? id>. */
  url: string;
  /** Draft rows are hidden from the public detail page (404). */
  published: boolean;
  title: string;
  subtitle: string;
  longDescription: string;
  level: string;
  category: string;
  mentor: string;
  mentorBio: string;
  mentorInitial: string;
  rating: number;
  reviews: number;
  students: number;
  durationHours: number;
  lessons: number;
  language: string;
  lastUpdated: string;
  price: number | null;
  originalPrice?: number;
  bestseller?: boolean;
  /**
   * Whether this course exists in the store database and can actually be
   * purchased/enrolled. Static editorial catalog entries set `false` so the
   * UI shows an honest notice instead of a payment form that would 404.
   * Defaults to true when omitted.
   */
  purchasable?: boolean;
  accent: "violet" | "pink" | "orchid" | "amber" | "blue";
  glyph: string;
  outcomes: CourseLearningOutcome[];
  requirements: CourseRequirement[];
  curriculum: CourseCurriculumItem[];
}
