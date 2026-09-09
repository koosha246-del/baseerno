/**
 * Schedule + calendar domain — weekly timetable slots and dated events.
 */
import { prisma } from "../prisma-client";

/* ─── Weekly schedule ─────────────────────────────────────────────── */

export interface NewSlot {
  courseId: string;
  weekday: number; // 0=شنبه … 6=جمعه
  startTime: string; // "HH:MM"
  endTime: string;
  room?: string;
}

export async function createSlot(input: NewSlot) {
  return prisma.scheduleSlot.create({
    data: {
      courseId: input.courseId,
      weekday: input.weekday,
      startTime: input.startTime,
      endTime: input.endTime,
      room: input.room ?? null,
    },
    include: { course: { select: { id: true, title: true } } },
  });
}

/** All slots of the courses a user is enrolled in or mentors. */
export async function listSlotsForUser(userId: string, role: string) {
  const relation =
    role === "TEACHER" || role === "ADMIN"
      ? { course: { mentorId: userId } }
      : { course: { enrollments: { some: { userId } } } };
  return prisma.scheduleSlot.findMany({
    where: relation,
    orderBy: [{ weekday: "asc" }, { startTime: "asc" }],
    include: {
      course: {
        select: {
          id: true,
          title: true,
          mentor: role === "STUDENT" ? { select: { name: true } } : undefined,
        },
      },
    },
  });
}

export async function findSlot(id: string) {
  return prisma.scheduleSlot.findUnique({
    where: { id },
    include: { course: { select: { mentorId: true, title: true } } },
  });
}

/** Ownership-scoped delete (teacher of the course, or admin). */
export async function deleteSlot(id: string, mentorId?: string) {
  const where = mentorId ? { id, course: { mentorId } } : { id };
  const res = await prisma.scheduleSlot.updateMany({ where, data: { deletedAt: new Date() } });
  return res.count > 0;
}

/* ─── Calendar events ─────────────────────────────────────────────── */

export interface NewEvent {
  title: string;
  type: string; // exam | deadline | event | holiday
  date: Date;
  courseId?: string | null;
}

export async function createEvent(input: NewEvent) {
  return prisma.calendarEvent.create({
    data: {
      title: input.title,
      type: input.type,
      date: input.date,
      courseId: input.courseId ?? null,
    },
    include: { course: { select: { title: true } } },
  });
}

/** Upcoming events visible to a user (their courses' events + global ones). */
export async function listUpcomingEvents(userId: string, role: string, limit = 20) {
  const now = new Date();
  const scope =
    role === "TEACHER" || role === "ADMIN"
      ? { OR: [{ courseId: null }, { course: { mentorId: userId } }] }
      : { OR: [{ courseId: null }, { course: { enrollments: { some: { userId } } } }] };
  return prisma.calendarEvent.findMany({
    where: { date: { gte: now }, ...scope },
    orderBy: { date: "asc" },
    take: limit,
    include: { course: { select: { title: true } } },
  });
}

export async function findEvent(id: string) {
  return prisma.calendarEvent.findUnique({
    where: { id },
    include: { course: { select: { mentorId: true, title: true } } },
  });
}

export async function deleteEvent(id: string, mentorId?: string) {
  const where = mentorId ? { id, course: { mentorId } } : { id };
  const res = await prisma.calendarEvent.updateMany({ where, data: { deletedAt: new Date() } });
  return res.count > 0;
}
