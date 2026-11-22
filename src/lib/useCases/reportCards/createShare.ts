/**
 * UseCase: Create / revoke a public report-card share link (کارنامه).
 *
 * Authorization: a student links their OWN card; a teacher may link a
 * card for one of their assigned students (User.teacherId). Admins may
 * link for anyone.
 */

import { z } from "zod";
import { NextResponse } from "next/server";
import { repository } from "@/lib/db/repository";
import { publish } from "@/lib/events";
import { canAccessStudentCard } from "./access";

export const createShareSchema = z.object({
  studentId: z.string().min(1).optional(),
  label: z.string().max(80).optional(),
  expiresInDays: z.number().int().min(1).max(365).optional(),
});

export type CreateShareInput = z.infer<typeof createShareSchema>;

export interface CreateShareContext {
  /** The authenticated user creating the link. */
  actorId: string;
  actorRole: "STUDENT" | "TEACHER" | "ADMIN";
}

export type CreateShareResponse =
  | {
      ok: true;
      share: {
        id: string;
        token: string;
        url: string;
        label: string | null;
        expiresAt: string | null;
      };
    }
  | { ok: false; error: string; status: number };

/**
 * Decide which student the actor may share for. Returns an error when the
 * actor is not allowed to touch the target student's card.
 */
function resolveTarget(
  input: CreateShareInput,
  ctx: CreateShareContext,
): { studentId: string } | { error: string; status: number } {
  if (ctx.actorRole === "STUDENT") {
    if (input.studentId && input.studentId !== ctx.actorId) {
      return { error: "شما فقط می‌توانید کارنامه خودتان را به اشتراک بگذارید.", status: 403 };
    }
    return { studentId: ctx.actorId };
  }
  // Teacher/Admin: must name a target student.
  if (!input.studentId) {
    return { error: "شناسه دانشجو الزامی است.", status: 422 };
  }
  return { studentId: input.studentId };
}

export async function createReportCardShare(
  input: CreateShareInput,
  ctx: CreateShareContext,
  opts?: {
    /** Base URL for the public link (injected for testability). */
    baseUrl?: string;
  },
): Promise<CreateShareResponse> {
  const target = resolveTarget(input, ctx);
  if ("error" in target) {
    return { ok: false, error: target.error, status: target.status };
  }

  // Teachers may only share cards of students on their roster.
  if (ctx.actorRole === "TEACHER" && input.studentId) {
    const allowed = await canAccessStudentCard(
      { id: ctx.actorId, role: "TEACHER" },
      input.studentId,
    );
    if (!allowed) {
      return {
        ok: false,
        error: "این دانشجو به شما اختصاص داده نشده است.",
        status: 403,
      };
    }
  }

  // Fail early with a clear 404 instead of a foreign-key error when the
  // target student does not exist (or was deleted).
  const targetStudent = await repository.findSafeUserById(target.studentId);
  if (!targetStudent) {
    return { ok: false, error: "دانشجو یافت نشد.", status: 404 };
  }

  const share = await repository.createReportCardShare({
    studentId: target.studentId,
    createdById: ctx.actorId,
    label: input.label,
    expiresInDays: input.expiresInDays ?? null,
  });

  const base = opts?.baseUrl ?? "";
  const url = `${base}/verify/card/${share.token}`;

  // Event bus: audit trail + notification to the student (a link to their
  // report card now exists — they should know).
  await publish({
    type: "report-card:shared",
    studentId: target.studentId,
    createdById: ctx.actorId,
  });

  return {
    ok: true,
    share: {
      id: share.id,
      token: share.token,
      url,
      label: share.label,
      expiresAt: share.expiresAt ? share.expiresAt.toISOString() : null,
    },
  };
}

/** Convert the use-case result to a NextResponse (201 on success). */
export function buildShareResponse(result: CreateShareResponse): NextResponse {
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }
  return NextResponse.json({ share: result.share }, { status: 201 });
}
