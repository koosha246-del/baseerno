/**
 * UseCase: Edit or delete a posted grade (B-05).
 *
 * Authorization is the same policy as posting:
 *   - the recording teacher, when they still mentor the course
 *   - an ADMIN only while the admin panel is enabled (`adminPanel` phase) —
 *     the system's own feature policy gates administrative grade changes.
 *
 * Every change publishes an event that invalidates grade caches (so the
 * average is recomputed from the live rows) and writes an AuditLog row with
 * the before/after values.
 */

import { z } from "zod";
import { NextResponse } from "next/server";
import { repository } from "@/lib/db/repository";
import { publish } from "@/lib/events";
import { featureEnabled } from "@/lib/phases";

export const updateGradeSchema = z
  .object({
    score: z.number().min(0).max(20).optional(),
    feedback: z.string().max(500).nullable().optional(),
  })
  .refine((v) => v.score !== undefined || v.feedback !== undefined, {
    message: "هیچ تغییری ارسال نشده است.",
  });

export type UpdateGradeInput = z.infer<typeof updateGradeSchema>;

export interface ManageGradeContext {
  actorId: string;
  actorRole: "TEACHER" | "ADMIN";
}

type ManageError = { ok: false; error: string; status: number };

export type ManageGradeResponse =
  | {
      ok: true;
      grade: { id: string; score: number; feedback: string | null; userId: string; courseId: string };
    }
  | ManageError;

async function authorize(gradeId: string, ctx: ManageGradeContext) {
  const grade = await repository.findGradeById(gradeId);
  if (!grade) {
    return { error: { ok: false as const, error: "نمره یافت نشد.", status: 404 } };
  }
  const course = await repository.findCourseById(grade.courseId);
  if (!course) {
    return { error: { ok: false as const, error: "دوره یافت نشد.", status: 404 } };
  }

  if (ctx.actorRole === "ADMIN") {
    if (!featureEnabled("adminPanel")) {
      return {
        error: {
          ok: false as const,
          error: "سیاست سامانه اجازه تغییر نمره توسط مدیر را نمی‌دهد.",
          status: 403,
        },
      };
    }
    return { grade, course };
  }

  if (grade.teacherId !== ctx.actorId || course.mentorId !== ctx.actorId) {
    return {
      error: { ok: false as const, error: "شما مجاز به تغییر این نمره نیستید.", status: 403 },
    };
  }
  return { grade, course };
}

export async function updateGrade(
  gradeId: string,
  input: UpdateGradeInput,
  ctx: ManageGradeContext,
): Promise<ManageGradeResponse> {
  const auth = await authorize(gradeId, ctx);
  if (auth.error) return auth.error;
  const { grade, course } = auth;

  const patch: { score?: number; feedback?: string | null } = {};
  if (input.score !== undefined) patch.score = input.score;
  if (input.feedback !== undefined) patch.feedback = input.feedback;

  const updated = await repository.updateGrade(gradeId, patch);

  await publish({
    type: "grade:updated",
    gradeId: updated.id,
    userId: updated.userId,
    courseId: updated.courseId,
    courseName: course.title,
    score: updated.score,
    previousScore: grade.score,
    actorId: ctx.actorId,
  });

  return {
    ok: true,
    grade: {
      id: updated.id,
      score: updated.score,
      feedback: updated.feedback,
      userId: updated.userId,
      courseId: updated.courseId,
    },
  };
}

export async function deleteGrade(
  gradeId: string,
  ctx: ManageGradeContext,
): Promise<ManageGradeResponse> {
  const auth = await authorize(gradeId, ctx);
  if (auth.error) return auth.error;
  const { grade, course } = auth;

  // The teacher-scoped updateMany double-checks ownership at the query level.
  const removed = await repository.softDeleteGrade(
    gradeId,
    ctx.actorRole === "TEACHER" ? ctx.actorId : undefined,
  );
  if (!removed) {
    return { ok: false, error: "نمره یافت نشد یا مجاز نیستید.", status: 404 };
  }

  await publish({
    type: "grade:deleted",
    gradeId: grade.id,
    userId: grade.userId,
    courseId: grade.courseId,
    courseName: course.title,
    score: grade.score,
    actorId: ctx.actorId,
  });

  return {
    ok: true,
    grade: {
      id: grade.id,
      score: grade.score,
      feedback: grade.feedback,
      userId: grade.userId,
      courseId: grade.courseId,
    },
  };
}

export function buildManageGradeResponse(result: ManageGradeResponse): NextResponse {
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }
  return NextResponse.json({ grade: result.grade });
}
