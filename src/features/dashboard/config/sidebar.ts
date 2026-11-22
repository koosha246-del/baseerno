import {
  LayoutDashboard,
  BookOpen,
  BarChart3,
  Award,
  CreditCard,
  Users,
  FileText,
  Settings,
  MessageSquare,
  DollarSign,
  GraduationCap,
  ClipboardList,
  ClipboardCheck,
  StickyNote,
  Megaphone,
  CalendarDays,
  Bell,
  Activity,
  Archive,
  type LucideIcon,
} from "lucide-react";
import type { Role } from "@/lib/db/types";
import { featureEnabled } from "@/lib/phases";

export interface SidebarItem {
  id: string;
  label: string;
  icon: LucideIcon;
  href: string;
  /** Which roles can see this item. Omitted = visible to all roles. */
  roles?: Role[];
}

/**
 * Navigation map per role.
 *
 * Student:  داشبورد، دوره‌های من، نمرات، گواهی‌نامه‌ها، پرداخت‌ها، پیام‌ها، تنظیمات
 * Teacher:  داشبورد، کلاس‌های من، مدیریت نمرات، محتوا/درس‌ها، درآمد، پیام‌ها، تنظیمات
 * Admin:    داشبورد، مدیریت کاربران، مدیریت دوره‌ها، مالی/درآمد کل، گزارش‌ها، تنظیمات
 */
export const sidebarItems: SidebarItem[] = [
  {
    id: "dashboard",
    label: "داشبورد",
    icon: LayoutDashboard,
    href: "/dashboard",
    roles: ["STUDENT", "TEACHER", "ADMIN"],
  },
  {
    id: "courses",
    label: "دوره‌های من",
    icon: BookOpen,
    href: "/dashboard/courses",
    roles: ["STUDENT"],
  },
  {
    id: "classes",
    label: "کلاس‌های من",
    icon: GraduationCap,
    href: "/dashboard/courses",
    roles: ["TEACHER"],
  },
  {
    id: "grades",
    label: "نمرات",
    icon: BarChart3,
    href: "/dashboard/grades",
    roles: ["STUDENT"],
  },
  {
    id: "grade-management",
    label: "مدیریت نمرات",
    icon: ClipboardList,
    href: "/dashboard/grades",
    roles: ["TEACHER"],
  },
  {
    id: "certificates",
    label: "گواهی‌نامه‌ها",
    icon: Award,
    href: "/dashboard/certificates",
    roles: ["STUDENT"],
  },
  {
    id: "content",
    label: "محتوا و درس‌ها",
    icon: FileText,
    href: "/dashboard/content",
    roles: ["TEACHER"],
  },
  {
    id: "homework",
    label: "تکالیف",
    icon: ClipboardCheck,
    href: "/dashboard/homework",
    roles: ["STUDENT", "TEACHER"],
  },
  {
    id: "student-reports",
    label: "گزارش کار",
    icon: FileText,
    href: "/dashboard/student-reports",
    roles: ["STUDENT", "TEACHER"],
  },
  {
    id: "schedule",
    label: "برنامه هفتگی",
    icon: CalendarDays,
    href: "/dashboard/schedule",
  },
  {
    id: "calendar",
    label: "تقویم",
    icon: CalendarDays,
    href: "/dashboard/calendar",
  },
  {
    id: "notes",
    label: "یادداشت‌های خصوصی",
    icon: StickyNote,
    href: "/dashboard/notes",
    roles: ["TEACHER"],
  },
  {
    id: "announcements",
    label: "اعلان‌های عمومی",
    icon: Megaphone,
    href: "/dashboard/announcements",
    roles: ["ADMIN"],
  },
  {
    id: "payments",
    label: "پرداخت‌ها",
    icon: CreditCard,
    href: "/dashboard/finance",
    roles: ["STUDENT"],
  },
  {
    id: "income",
    label: "درآمد",
    icon: DollarSign,
    href: "/dashboard/finance",
    roles: ["TEACHER"],
  },
  {
    id: "users",
    label: "مدیریت کاربران",
    icon: Users,
    href: "/dashboard/users",
    roles: ["ADMIN"],
  },
  {
    id: "course-management",
    label: "مدیریت دوره‌ها",
    icon: BookOpen,
    href: "/dashboard/courses",
    roles: ["ADMIN"],
  },
  {
    id: "finance",
    label: "مالی و درآمد",
    icon: DollarSign,
    href: "/dashboard/finance",
    roles: ["ADMIN"],
  },
  {
    id: "reports",
    label: "گزارش‌ها",
    icon: FileText,
    href: "/dashboard/reports",
    roles: ["ADMIN"],
  },
  {
    id: "ops",
    label: "عملیات",
    icon: Activity,
    href: "/dashboard/ops",
    roles: ["ADMIN"],
  },
  {
    id: "ops-archive",
    label: "آرشیو Load Test",
    icon: Archive,
    href: "/dashboard/ops/archive",
    roles: ["ADMIN"],
  },
  {
    id: "messages",
    label: "پیام‌ها",
    icon: MessageSquare,
    href: "/dashboard/messages",
    roles: ["STUDENT", "TEACHER"],
  },
  {
    id: "notifications",
    label: "اعلامیه‌ها",
    icon: Bell,
    href: "/dashboard/notifications",
  },
  {
    id: "settings",
    label: "تنظیمات",
    icon: Settings,
    href: "/dashboard/settings",
    roles: ["STUDENT", "TEACHER", "ADMIN"],
  },
];

/** Get visible items for a given role. */
export function getSidebarForRole(role: Role): SidebarItem[] {
  return sidebarItems.filter(
    (item) =>
      (!item.roles || item.roles.includes(role)) &&
      sidebarItemEnabledByPhase(item.id),
  );
}

/**
 * فازها — آیتم‌هایی که به قابلیت غیرفعال تعلق دارند، از منو حذف می‌شوند.
 * (حذف آیتم منو = حس «ساده‌تر»، نه «شکسته».)
 */
function sidebarItemEnabledByPhase(id: string): boolean {
  switch (id) {
    case "content":
    case "grade-management":
      return featureEnabled("teacherContent");
    case "certificates":
      return featureEnabled("certificates");
    case "messages":
      return featureEnabled("messages");
    case "notifications":
      return featureEnabled("notifications");
    case "payments":
    case "income":
    case "finance":
      return featureEnabled("payments");
    case "users":
    case "course-management":
    case "reports":
      return featureEnabled("adminPanel");
    case "ops":
    case "ops-archive":
      return featureEnabled("opsPanel");
    default:
      return true;
  }
}
