/**
 * ─────────────────────────────────────────────────────────────
 *  سیستم فازها — کنترل امکانات پلتفرم با یک متغیر محیطی
 * ─────────────────────────────────────────────────────────────
 *
 *  FEATURE_PHASE=1  → پایه (لندینگ + حساب کاربری + داشبورد ساده)
 *  FEATURE_PHASE=2  → حرفه‌ای (+ مدیریت محتوا، گواهی‌نامه، پیام، اعلان، پرداخت، ادمین)
 *  FEATURE_PHASE=3  → کامل (+ 2FA، اعلان زنده SSE، پنل عملیات)
 *
 *  ظاهر سایت در هر سه فاز یکسان است؛ فقط امکانات و آیتم‌های منو
 *  بر اساس فاز فیلتر می‌شوند. ارتقای فاز = تغییر یک خط در .env
 *
 *  مقدار پیش‌فرض: 3 (همه چیز فعال — رفتار فعلی پروژه)
 */

export type Phase = 1 | 2 | 3;

function readPhase(): Phase {
  // NEXT_PUBLIC_ variant is inlined by Next.js into BOTH server and client
  // bundles, so the phase stays consistent after hydration. The plain
  // FEATURE_PHASE is honored server-side too (e.g. for programmatic starts).
  const raw = Number(
    process.env.NEXT_PUBLIC_FEATURE_PHASE ?? process.env.FEATURE_PHASE,
  );
  if (raw === 1 || raw === 2 || raw === 3) return raw;
  return 3;
}

export const PHASE: Phase = readPhase();

/** Whether a phase level is enabled (phase >= required). */
export function phaseAtLeast(required: Phase): boolean {
  return PHASE >= required;
}

/**
 * نگاشت قابلیت‌ها به حداقل فاز موردنیاز.
 * قابلیت‌های همیشگی (لندینگ، حساب، داشبورد، دوره‌ها، نمرات، تنظیمات)
 * اینجا نیامده‌اند چون همیشه فعال‌اند.
 */
export const FEATURE_PHASES = {
  teacherContent: 2 as Phase, // مدیریت محتوا و درس‌ها
  certificates: 2 as Phase, // گواهی‌نامه + PDF
  messages: 2 as Phase, // پیام‌رسانی داخلی
  notifications: 2 as Phase, // اعلامیه‌ها (غیر زنده)
  payments: 2 as Phase, // پرداخت‌ها و ثبت‌نام دوره
  adminPanel: 2 as Phase, // مدیریت کاربران/دوره‌ها/مالی/گزارش‌ها
  search: 2 as Phase, // جستجوی سراسری داشبورد
  twoFactor: 3 as Phase, // ورود دو مرحله‌ای
  liveNotifications: 3 as Phase, // اعلان زنده SSE
  opsPanel: 3 as Phase, // پنل عملیات + لاگ
} as const;

export function featureEnabled(feature: keyof typeof FEATURE_PHASES): boolean {
  return phaseAtLeast(FEATURE_PHASES[feature]);
}

/** لیبل فارسی فاز — برای نمایش در UI (مثلاً فوتر داشبورد) */
export const PHASE_LABEL: Record<Phase, string> = {
  1: "پایه",
  2: "حرفه‌ای",
  3: "کامل",
};
