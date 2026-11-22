-- Short-answer auto-grading: store the accepted answer on the question.
-- Existing short_answer rows keep NULL and are treated as legacy/ungraded
-- (they no longer count toward the quiz total or the pass threshold).
ALTER TABLE "Question" ADD COLUMN IF NOT EXISTS "correctText" TEXT;
