-- Report card sharing (اشتراک‌گذاری کارنامه) + termly progress reports
-- (گزارش کار دوره‌ای معلم به دانش‌آموز).
-- All statements are guarded (IF NOT EXISTS) because the database has
-- historically been managed with `db push`, so some objects may exist.

-- ── ReportCardShare ───────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS "ReportCardShare" (
  "id"           TEXT NOT NULL,
  "token"        TEXT NOT NULL,
  "studentId"    TEXT NOT NULL,
  "createdById"  TEXT NOT NULL,
  "label"        TEXT,
  "expiresAt"    TIMESTAMP(3),
  "revokedAt"    TIMESTAMP(3),
  "viewCount"    INTEGER NOT NULL DEFAULT 0,
  "lastViewedAt" TIMESTAMP(3),
  "createdAt"    TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"    TIMESTAMP(3) NOT NULL,
  "deletedAt"    TIMESTAMP(3),
  CONSTRAINT "ReportCardShare_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "ReportCardShare_token_key" ON "ReportCardShare"("token");
CREATE INDEX IF NOT EXISTS "ReportCardShare_studentId_createdAt_idx" ON "ReportCardShare"("studentId", "createdAt");
CREATE INDEX IF NOT EXISTS "ReportCardShare_deletedAt_idx" ON "ReportCardShare"("deletedAt");
DO $$ BEGIN
  ALTER TABLE "ReportCardShare" ADD CONSTRAINT "ReportCardShare_studentId_fkey"
    FOREIGN KEY ("studentId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE "ReportCardShare" ADD CONSTRAINT "ReportCardShare_createdById_fkey"
    FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- ── StudentReport ─────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS "StudentReport" (
  "id"          TEXT NOT NULL,
  "teacherId"   TEXT NOT NULL,
  "studentId"   TEXT NOT NULL,
  "courseId"    TEXT,
  "title"       TEXT NOT NULL,
  "periodStart" TIMESTAMP(3) NOT NULL,
  "periodEnd"   TIMESTAMP(3) NOT NULL,
  "summary"     TEXT NOT NULL,
  "strengths"   TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "focusAreas"  TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "status"      TEXT NOT NULL DEFAULT 'DRAFT',
  "sentAt"      TIMESTAMP(3),
  "seenAt"      TIMESTAMP(3),
  "createdAt"   TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"   TIMESTAMP(3) NOT NULL,
  "deletedAt"   TIMESTAMP(3),
  CONSTRAINT "StudentReport_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "StudentReport_teacherId_createdAt_idx" ON "StudentReport"("teacherId", "createdAt");
CREATE INDEX IF NOT EXISTS "StudentReport_studentId_status_createdAt_idx" ON "StudentReport"("studentId", "status", "createdAt");
CREATE INDEX IF NOT EXISTS "StudentReport_courseId_idx" ON "StudentReport"("courseId");
CREATE INDEX IF NOT EXISTS "StudentReport_deletedAt_idx" ON "StudentReport"("deletedAt");
DO $$ BEGIN
  ALTER TABLE "StudentReport" ADD CONSTRAINT "StudentReport_teacherId_fkey"
    FOREIGN KEY ("teacherId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE "StudentReport" ADD CONSTRAINT "StudentReport_studentId_fkey"
    FOREIGN KEY ("studentId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE "StudentReport" ADD CONSTRAINT "StudentReport_courseId_fkey"
    FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- ── Quiz: server-authoritative timer + optional course-level exam ──
-- startedAt lets the server enforce the time limit even if the client
-- refreshes the page (the countdown used to restart from zero).
ALTER TABLE "QuizAttempt" ADD COLUMN IF NOT EXISTS "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "QuizAttempt" ADD COLUMN IF NOT EXISTS "submittedAt" TIMESTAMP(3);
