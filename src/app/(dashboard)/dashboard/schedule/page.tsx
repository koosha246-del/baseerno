import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { repository } from "@/lib/db/repository";
import { ScheduleClient } from "./ScheduleClient";

export const metadata = { title: "برنامه هفتگی" };

const WEEKDAYS = ["شنبه", "یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه", "جمعه"];

export default async function SchedulePage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const slots = await repository.listSlotsForUser(user.id, user.role);
  const myCourses =
    user.role === "STUDENT"
      ? []
      : (await repository.listCourses({ mentorId: user.id })).map((c) => ({
          id: c.id,
          title: c.title,
        }));

  return (
    <ScheduleClient
      slots={JSON.parse(JSON.stringify(slots))}
      weekdays={WEEKDAYS}
      role={user.role}
      myCourses={myCourses}
    />
  );
}
