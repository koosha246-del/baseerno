/**
 * Messages domain — conversations CRUD + mark-as-read.
 */
import { prisma } from "../prisma-client";

export async function listMessages(
  userId: string,
  opts?: { take?: number; skip?: number },
) {
  return prisma.message.findMany({
    where: { OR: [{ receiverId: userId }, { senderId: userId }] },
    orderBy: { sentAt: "desc" },
    take: opts?.take,
    skip: opts?.skip,
  });
}

/**
 * Messaging ACL (B-08): a message is only allowed inside an existing
 * teaching relationship.
 *
 *   STUDENT → TEACHER  when that teacher is assigned to them or mentors a
 *                      course they are enrolled in
 *   TEACHER → STUDENT  when the student is on their roster
 *   ADMIN  ↔ anyone   (platform operators must be reachable)
 *
 * Everything else (student→student, teacher→teacher, self-messages) is
 * rejected server-side. The route used to accept any receiver id.
 */
export async function canUsersMessage(
  sender: { id: string; role: "STUDENT" | "TEACHER" | "ADMIN" },
  receiverId: string,
): Promise<boolean> {
  if (!sender.id || !receiverId || sender.id === receiverId) return false;

  const receiver = await prisma.user.findFirst({
    where: { id: receiverId },
    select: { id: true, role: true, teacherId: true },
  });
  if (!receiver) return false;

  if (sender.role === "ADMIN" || receiver.role === "ADMIN") return true;

  if (sender.role === "TEACHER" && receiver.role === "STUDENT") {
    if (receiver.teacherId === sender.id) return true;
    const enrolled = await prisma.enrollment.findFirst({
      where: { userId: receiverId, course: { mentorId: sender.id } },
      select: { id: true },
    });
    return Boolean(enrolled);
  }

  if (sender.role === "STUDENT" && receiver.role === "TEACHER") {
    const enrolled = await prisma.enrollment.findFirst({
      where: { userId: sender.id, course: { mentorId: receiverId } },
      select: { id: true },
    });
    if (enrolled) return true;
    const assigned = await prisma.user.findFirst({
      where: { id: sender.id, teacherId: receiverId },
      select: { id: true },
    });
    return Boolean(assigned);
  }

  return false;
}

export async function createMessage(input: {
  senderId: string;
  receiverId: string;
  body: string;
}) {
  return prisma.message.create({
    data: {
      senderId: input.senderId,
      receiverId: input.receiverId,
      body: input.body,
    },
  });
}

export async function markMessageRead(id: string) {
  return prisma.message.update({ where: { id }, data: { read: true } });
}

/**
 * Atomic mark-as-read with ownership check.
 * Only the message's sender or receiver can mark it as read.
 */
export async function markMessageReadForUser(messageId: string, userId: string) {
  try {
    return await prisma.message.update({
      where: {
        id: messageId,
        OR: [{ senderId: userId }, { receiverId: userId }],
      },
      data: { read: true },
    });
  } catch (err) {
    if (
      typeof err === "object" &&
      err !== null &&
      "code" in err &&
      (err as { code?: string }).code === "P2025"
    ) {
      return null;
    }
    throw err;
  }
}

export async function markAllMessagesRead(userId: string, senderId?: string) {
  return prisma.message.updateMany({
    where: {
      receiverId: userId,
      read: false,
      ...(senderId ? { senderId } : {}),
    },
    data: { read: true },
  });
}
