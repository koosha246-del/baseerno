import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { repository } from "@/lib/db/repository";
import { AnnouncementsClient } from "./AnnouncementsClient";

export const metadata = { title: "اعلان‌های عمومی" };

/** /dashboard/announcements — ADMIN only: global pinned announcements. */
export default async function AnnouncementsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "ADMIN") redirect("/dashboard");

  const list = await repository.listAllAnnouncements();
  return <AnnouncementsClient initial={JSON.parse(JSON.stringify(list))} />;
}
