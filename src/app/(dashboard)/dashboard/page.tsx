import { Suspense } from "react";
import { getCurrentUser } from "@/lib/auth/session";
import { repository } from "@/lib/db/repository";
import { toPersianDigits } from "@/lib/format";
import { DashboardOverview } from "@/features/dashboard/components/DashboardOverview";
import { DashboardSkeleton } from "@/components/shared/Skeletons";
import { getCachedRoleCounts, getCachedCountCourses, getCachedCountEnrollments, getCachedTotalRevenue } from "@/lib/db/queries";
import { env } from "@/lib/env";
import { PinnedAnnouncementBanner } from "@/components/dashboard/PinnedAnnouncementBanner";
import { featureEnabled } from "@/lib/phases";

/**
 * Dashboard home — role-aware stats + recent activity.
 *
 * Performance:
 *   - All independent queries fire in parallel via Promise.all (no
 *     sequential awaits blocking the page).
 *   - Counts and aggregations route through the cached query layer
 *     (`unstable_cache`, 60s TTL) so the dashboard doesn't hammer
 *     the database on every page load.
 *   - The Suspense boundary streams the rendered HTML as soon as
 *     data is ready; the skeleton stays in place during the wait.
 */
type OverviewProps = React.ComponentProps<typeof DashboardOverview>;

export default async function DashboardPage() {
  const user = await getCurrentUser();
  if (!user) return null;

  const role = user.role;

  // Pinned announcement banner (best-effort: a DB blip must never blank the
  // dashboard). Rendered above every role's overview.
  let pinned: Awaited<ReturnType<typeof repository.findPinnedAnnouncement>> = null;
  try {
    pinned = await repository.findPinnedAnnouncement();
  } catch {
    pinned = null;
  }

  let stats: OverviewProps["stats"] = [];
  let recentActivity: OverviewProps["recentActivity"] = [];
  let chart: OverviewProps["chart"];
  let quickActions: OverviewProps["quickActions"] = [];

  // Demo mode (no DB): don't let a failing query crash the page — show
  // sample stats so the dashboard is still explorable.
  if (env.demoMode) {
    stats =
      role === "STUDENT"
        ? [
            { label: "دوره فعال", value: "۲", accent: "brand" as const },
            { label: "دوره تکمیل‌شده", value: "۱", accent: "green" as const },
            { label: "میانگین نمرات", value: "۱۷", accent: "blue" as const },
            { label: "گواهی‌نامه", value: "۱", accent: "amber" as const },
          ]
        : role === "TEACHER"
          ? [
              { label: "دوره من", value: "۴", accent: "brand" as const },
              { label: "دانشجویان", value: "۱۲۰", accent: "blue" as const },
              { label: "نمرات ثبت‌شده", value: "۸۶", accent: "amber" as const },
              { label: "درآمد (تومان)", value: "۴۸٬۰۰۰٬۰۰۰", accent: "green" as const },
            ]
          : [
              { label: "کل کاربران", value: "۱۸۶", accent: "brand" as const },
              { label: "دوره‌ها", value: "۹", accent: "blue" as const },
              { label: "ثبت‌نام‌ها", value: "۳۱۲", accent: "amber" as const },
              { label: "درآمد کل (تومان)", value: "۹۶٬۰۰۰٬۰۰۰", accent: "green" as const },
            ];
    chart = {
      title: role === "STUDENT" ? "پیشرفت شما در دوره‌ها" : "ثبت‌نام ۶ ماه اخیر",
      data:
        role === "STUDENT"
          ? [
              { label: "گرامر A1", value: 64 },
              { label: "مکالمه", value: 38 },
              { label: "واژگان", value: 82 },
            ]
          : [
              { label: "مهر", value: 18 },
              { label: "آبان", value: 26 },
              { label: "آذر", value: 31 },
              { label: "دی", value: 24 },
              { label: "بهمن", value: 41 },
              { label: "اسفند", value: 37 },
            ],
    };
    recentActivity = [
      {
        id: "demo-1",
        title: "دوره گرامر پایه A1",
        subtitle: "نمونه‌ی حالت دمو — دیتابیس وصل نشده است",
        status: "دمو",
        statusColor: "blue" as const,
      },
    ];
    quickActions = defaultQuickActions(role);
    return (
      <>
        <PinnedAnnouncementBanner announcement={pinned} />
        <Suspense fallback={<DashboardSkeleton />}>
          <DashboardOverview
            stats={stats}
            recentActivity={recentActivity}
            chart={chart}
            quickActions={quickActions}
            role={role}
          />
        </Suspense>
      </>
    );
  }

  if (role === "STUDENT") {
    // Student-scoped queries only: no platform-wide counts, no whole-catalog
    // fetch, and no unused grade list (B-02 / B-16).
    const [enrollments, certs, statusCounts, avgScore] = await Promise.all([
      // Enough rows to drive the "recent" list and the 5-course chart.
      repository.listEnrollments(user.id, { take: 20 }),
      repository.listCertificates(user.id),
      repository.countEnrollmentsByStatus(user.id),
      repository.averageScoreForUser(user.id),
    ]);

    // Only the courses this student is enrolled in — never the catalog.
    const courses = await repository.listCourses({
      ids: Array.from(new Set(enrollments.map((e) => e.courseId))),
    });

    const activeCount = statusCounts.ACTIVE ?? 0;
    const completedCount = statusCounts.COMPLETED ?? 0;

    stats = [
      { label: "دوره فعال", value: toPersianDigits(activeCount), accent: "brand" as const },
      { label: "دوره تکمیل‌شده", value: toPersianDigits(completedCount), accent: "green" as const },
      { label: "میانگین نمرات", value: toPersianDigits(avgScore), accent: "blue" as const },
      { label: "گواهی‌نامه", value: toPersianDigits(certs.length), accent: "amber" as const },
    ];

    const courseById = new Map(courses.map((c) => [c.id, c]));
    recentActivity = enrollments.slice(0, 5).map((e) => {
      const course = courseById.get(e.courseId);
      return {
        id: e.id,
        title: course?.title ?? "—",
        subtitle: `${toPersianDigits(e.progress)}% پیشرفت`,
        status: e.status === "COMPLETED" ? "تکمیل" : "فعال",
        statusColor: e.status === "COMPLETED" ? "green" : "blue",
      };
    });

    // نمودار پیشرفت: تا ۵ دوره‌ی اخیر
    chart = {
      title: "پیشرفت شما در دوره‌ها (٪)",
      data: enrollments
        .slice(0, 5)
        .map((e) => ({
          label: (courseById.get(e.courseId)?.title ?? "—").slice(0, 12),
          value: e.progress,
        })),
    };
    quickActions = defaultQuickActions(role);
  } else if (role === "TEACHER") {
    // 3 queries, all in parallel.
    const [courses, grades, totalRevenue] = await Promise.all([
      repository.listCourses({ mentorId: user.id }),
      repository.listGrades(undefined, user.id),
      repository.teacherRevenue(user.id),
    ]);
    // Resolve student count after we know the course ids.
    const studentCount = await repository.countUniqueStudentsForCourses(
      courses.map((c) => c.id),
    );

    stats = [
      { label: "دوره من", value: toPersianDigits(courses.length), accent: "brand" as const },
      { label: "دانشجویان", value: toPersianDigits(studentCount), accent: "blue" as const },
      { label: "نمرات ثبت‌شده", value: toPersianDigits(grades.length), accent: "amber" as const },
      { label: "درآمد (تومان)", value: toPersianDigits(totalRevenue.toLocaleString()), accent: "green" as const },
    ];

    // Recent activity is the teacher's courses (small list, no extra query).
    recentActivity = courses.slice(0, 5).map((c) => ({
      id: c.id,
      title: c.title,
      subtitle: c.published ? "منتشرشده" : "پیش‌نویس",
      status: c.published ? "منتشرشده" : "پیش‌نویس",
      statusColor: c.published ? "green" : "amber",
    }));
    quickActions = defaultQuickActions(role);
  } else {
    // ADMIN — 4 cached queries, all in parallel.
    const [roleCounts, courseCount, enrollmentCount, totalRevenue] = await Promise.all([
      getCachedRoleCounts(),
      getCachedCountCourses(),
      getCachedCountEnrollments(),
      getCachedTotalRevenue(),
    ]);
    // Recent activity: last 5 enrollments, then just those course rows
    // (B-16 — was fetching 200 courses to title five rows).
    const enrollments = await repository.listEnrollments(undefined, { take: 5 });
    const courses = await repository.listCourses({
      ids: Array.from(new Set(enrollments.map((e) => e.courseId))),
    });
    const courseById = new Map(courses.map((c) => [c.id, c]));

    stats = [
      {
        label: "کل کاربران",
        value: toPersianDigits(roleCounts.STUDENT + roleCounts.TEACHER + roleCounts.ADMIN),
        accent: "brand" as const,
      },
      { label: "دوره‌ها", value: toPersianDigits(courseCount), accent: "blue" as const },
      { label: "ثبت‌نام‌ها", value: toPersianDigits(enrollmentCount), accent: "amber" as const },
      {
        label: "درآمد کل (تومان)",
        value: toPersianDigits(totalRevenue.toLocaleString()),
        accent: "green" as const,
      },
    ];

    recentActivity = enrollments.map((e) => {
      const course = courseById.get(e.courseId);
      return {
        id: e.id,
        title: course?.title ?? "—",
        subtitle: `وضعیت: ${e.status === "ACTIVE" ? "فعال" : e.status === "COMPLETED" ? "تکمیل" : "ترک"}`,
        status: e.status === "ACTIVE" ? "فعال" : e.status === "COMPLETED" ? "تکمیل" : "ترک",
        statusColor: e.status === "COMPLETED" ? "green" : e.status === "ACTIVE" ? "blue" : "amber",
      };
    });

    // نمودار درآمد ۶ ماه اخیر (ادمین)
    try {
      const revenueByMonth = await repository.revenueByMonth();
      chart = {
        title: "درآمد ماهانه (تومان)",
        data: revenueByMonth.slice(-6).map((r) => ({
          label: r.month.slice(5),
          value: r.total,
        })),
      };
    } catch {
      // DB not reachable — skip the chart rather than crash the page.
    }
    quickActions = defaultQuickActions(role);
  }

  return (
    <>
      <PinnedAnnouncementBanner announcement={pinned} />
      <Suspense fallback={<DashboardSkeleton />}>
        <DashboardOverview
          stats={stats}
          recentActivity={recentActivity}
          chart={chart}
          quickActions={quickActions}
          role={role}
        />
      </Suspense>
    </>
  );
}

/** دسترسی‌های سریع نقش‌محور — کمترین کلیک تا پرتکرارترین مقصدها.
 *  آیتم‌های متعلق به قابلیتِ خاموشِ فاز، حذف می‌شوند. */
function defaultQuickActions(role: string): OverviewProps["quickActions"] {
  if (role === "STUDENT") {
    const base = [
      { label: "دوره‌های من", href: "/dashboard/courses", icon: "BookOpen" },
      { label: "نمرات من", href: "/dashboard/grades", icon: "BarChart3" },
    ];
    const pro = [
      { label: "گواهی‌نامه‌ها", href: "/dashboard/certificates", icon: "Award" },
      { label: "پیام‌ها", href: "/dashboard/messages", icon: "MessageSquare" },
    ];
    return featureEnabled("certificates") ? [...base, ...pro] : base;
  }
  if (role === "TEACHER") {
    const base = [
      { label: "ثبت نمره", href: "/dashboard/grades", icon: "GraduationCap" },
    ];
    const pro = [
      { label: "افزودن درس", href: "/dashboard/content", icon: "ClipboardList" },
      { label: "درآمد", href: "/dashboard/finance", icon: "DollarSign" },
      { label: "پیام‌ها", href: "/dashboard/messages", icon: "MessageSquare" },
    ];
    return featureEnabled("teacherContent") ? [...base, ...pro] : base;
  }
  if (!featureEnabled("adminPanel")) {
    // فاز ۱ — ادمین فقط مانند یک کاربر عادی دید می‌کند
    return [
      { label: "دوره‌ها", href: "/dashboard/courses", icon: "BookOpen" },
      { label: "نمرات", href: "/dashboard/grades", icon: "BarChart3" },
    ];
  }
  return [
    { label: "مدیریت کاربران", href: "/dashboard/users", icon: "Users" },
    { label: "مدیریت دوره‌ها", href: "/dashboard/courses", icon: "BookOpen" },
    { label: "گزارش‌ها", href: "/dashboard/reports", icon: "FileText" },
    { label: "مالی", href: "/dashboard/finance", icon: "DollarSign" },
  ];
}
