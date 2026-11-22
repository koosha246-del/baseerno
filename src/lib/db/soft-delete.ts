/**
 * Soft-delete metadata used by the Prisma extension in `prisma-client.ts`.
 *
 * Kept in its own module so the list and the `where` merge can be unit
 * tested without constructing a Prisma client or needing a database.
 *
 * Coverage reminder: the extension applies this filter to findFirst /
 * findFirstOrThrow / findMany / count. `aggregate` and `groupBy` are NOT
 * covered — their queries must filter `deletedAt: null` themselves.
 */

export const SOFT_DELETE_MODELS = new Set([
  "User",
  "Course",
  "Enrollment",
  "Grade",
  "Certificate",
  "Payment",
  "Message",
  "PasswordReset",
  "Notification",
  "Lesson",
  "LessonProgress",
  "Conversation",
  "ChatMessage",
  "Section",
  "Quiz",
  "Question",
  // These have a `deletedAt` column but were missing from the set, so
  // trashed rows leaked into lists (B-07).
  "Homework",
  "HomeworkSubmission",
  "StudentReport",
  "ReportCardShare",
]);

/**
 * Add `deletedAt: null` to a where clause unless the caller already
 * mentioned `deletedAt` (an admin/restore flow expresses its own intent).
 */
export function withSoftDeleteFilter<T extends object>(where: T | undefined): T {
  if (!where) return { deletedAt: null } as unknown as T;
  if (Object.prototype.hasOwnProperty.call(where, "deletedAt")) return where;
  return { ...where, deletedAt: null } as T;
}
