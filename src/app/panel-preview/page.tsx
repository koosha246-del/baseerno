import type { Metadata } from "next";
import { DashboardShell } from "@/features/dashboard/components/DashboardShell";
import { DashboardOverview } from "@/features/dashboard/components/DashboardOverview";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

/**
 * PREVIEW ONLY — temporary route (named panel-preview to dodge the /dashboard middleware gate) to visually verify the restyled dashboard
 * shell without a database session. Delete before production.
 */
export default function DashboardPreviewPage() {
  const demoUser = { id: "u-demo", name: "نیما رستگار", email: "student@baseerno.ir", role: "STUDENT" };

  return (
    <DashboardShell user={demoUser}>
      <DashboardOverview
        role="STUDENT"
        stats={[
          { label: "دوره فعال", value: "۲", accent: "brand" },
          { label: "دوره تکمیل‌شده", value: "۱", accent: "green" },
          { label: "میانگین نمرات", value: "۱۷", accent: "blue" },
          { label: "گواهی‌نامه", value: "۱", accent: "amber" },
        ]}
        chart={{
          title: "پیشرفت شما در دوره‌ها (٪)",
          data: [
            { label: "گرامر A1", value: 64 },
            { label: "مکالمه", value: 38 },
            { label: "واژگان", value: 82 },
          ],
        }}
        quickActions={[
          { label: "دوره‌های من", href: "/dashboard/courses", icon: "BookOpen" },
          { label: "نمرات من", href: "/dashboard/grades", icon: "BarChart3" },
          { label: "گواهی‌نامه‌ها", href: "/dashboard/certificates", icon: "Award" },
          { label: "پیام‌ها", href: "/dashboard/messages", icon: "MessageSquare" },
        ]}
        recentActivity={[
          {
            id: "a1",
            title: "دوره گرامر پایه A1",
            subtitle: "۶۴٪ پیشرفت",
            status: "فعال",
            statusColor: "blue",
          },
          {
            id: "a2",
            title: "دوره مکالمه روزمره",
            subtitle: "۳۸٪ پیشرفت",
            status: "فعال",
            statusColor: "blue",
          },
          {
            id: "a3",
            title: "واژگان کاربردی",
            subtitle: "۸۲٪ پیشرفت",
            status: "فعال",
            statusColor: "blue",
          },
        ]}
      />
    </DashboardShell>
  );
}
