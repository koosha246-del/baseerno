import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { repository } from "@/lib/db/repository";
import { CalendarClient } from "./CalendarClient";

export const metadata = { title: "تقویم" };

export default async function CalendarPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const events = await repository.listUpcomingEvents(user.id, user.role, 40);
  const myCourses =
    user.role === "STUDENT"
      ? []
      : (await repository.listCourses({ mentorId: user.id })).map((c) => ({
          id: c.id,
          title: c.title,
        }));

  return (
    <CalendarClient
      events={JSON.parse(JSON.stringify(events))}
      role={user.role}
      myCourses={myCourses}
    />
  );
}
