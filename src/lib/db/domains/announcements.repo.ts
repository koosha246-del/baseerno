/**
 * Global announcements — admin-authored site-wide notices.
 * Pinned + active ones surface at the top of every dashboard.
 * Only ADMIN creates/edits (enforced in the API); the read side is public to
 * authenticated users but only returns currently-active rows.
 */
import { prisma } from "../prisma-client";

export interface NewAnnouncement {
  authorId: string;
  title: string;
  body: string;
  pinned?: boolean;
  publishAt?: Date;
  expiresAt?: Date | null;
}

export async function createAnnouncement(input: NewAnnouncement) {
  return prisma.announcement.create({
    data: {
      authorId: input.authorId,
      title: input.title,
      body: input.body,
      pinned: input.pinned ?? false,
      publishAt: input.publishAt ?? new Date(),
      expiresAt: input.expiresAt ?? null,
    },
  });
}

/**
 * Active announcements for a dashboard feed: published, not expired,
 * ordered pinned-first then newest. Returned to students and teachers.
 */
export async function listActiveAnnouncements(limit = 8) {
  const now = new Date();
  return prisma.announcement.findMany({
    where: {
      publishAt: { lte: now },
      OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
    },
    orderBy: [{ pinned: "desc" }, { publishAt: "desc" }],
    take: limit,
    include: { author: { select: { name: true } } },
  });
}

/** The single pinned announcement to surface as a banner (null if none). */
export async function findPinnedAnnouncement() {
  const now = new Date();
  return prisma.announcement.findFirst({
    where: {
      pinned: true,
      publishAt: { lte: now },
      OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
    },
    orderBy: { publishAt: "desc" },
    include: { author: { select: { name: true } } },
  });
}

/** Admin list — everything, including drafts/expired (no active filter). */
export async function listAllAnnouncements() {
  return prisma.announcement.findMany({
    orderBy: [{ pinned: "desc" }, { publishAt: "desc" }],
    include: { author: { select: { name: true } } },
  });
}

export async function findAnnouncement(id: string) {
  return prisma.announcement.findUnique({
    where: { id },
    include: { author: { select: { name: true } } },
  });
}

/** Update fields; admin-only check is in the API. */
export async function updateAnnouncement(
  id: string,
  patch: Partial<{
    title: string;
    body: string;
    pinned: boolean;
    publishAt: Date;
    expiresAt: Date | null;
  }>,
) {
  return prisma.announcement.update({ where: { id }, data: patch });
}

export async function setPinned(id: string, pinned: boolean) {
  return prisma.announcement.update({ where: { id }, data: { pinned } });
}

/** Soft-delete. */
export async function deleteAnnouncement(id: string) {
  const res = await prisma.announcement.update({
    where: { id },
    data: { deletedAt: new Date() },
  });
  return Boolean(res);
}
