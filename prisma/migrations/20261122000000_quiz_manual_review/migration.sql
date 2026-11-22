-- Short-answer manual review.
--
-- A quiz that contains at least one `short_answer` question can no longer be
-- auto-finalized: the attempt is stored as PENDING_REVIEW and the teacher
-- awards points per question. The final score is written once reviewed.
--
-- Backfill is safe: existing attempts were auto-graded, so AUTO is correct
-- for every row that predates this migration.
ALTER TABLE "QuizAttempt"
  ADD COLUMN IF NOT EXISTS "reviewStatus" TEXT NOT NULL DEFAULT 'AUTO',
  ADD COLUMN IF NOT EXISTS "manualPoints" JSONB,
  ADD COLUMN IF NOT EXISTS "reviewedAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "reviewedById" TEXT;

CREATE INDEX IF NOT EXISTS "QuizAttempt_reviewStatus_submittedAt_idx"
  ON "QuizAttempt" ("reviewStatus", "submittedAt");
