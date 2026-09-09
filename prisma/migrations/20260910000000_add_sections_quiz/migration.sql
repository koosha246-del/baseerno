-- Learning track: course sections (فصل‌بندی), sequential-lock flag,
-- lesson quizzes + attempts, and the LoginOtp table for SMS login.
-- All statements are guarded (IF NOT EXISTS) because the database was
-- historically managed with `db push`, so some columns may already exist.

-- ── Course.requireSequential ──────────────────────────────────────
ALTER TABLE "Course" ADD COLUMN IF NOT EXISTS "requireSequential" BOOLEAN NOT NULL DEFAULT false;

-- ── Prior uncommitted User additions (kept, guarded) ──────────────
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "nationalId" TEXT;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "className" TEXT;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "teacherId" TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS "User_phone_key" ON "User"("phone");
CREATE UNIQUE INDEX IF NOT EXISTS "User_nationalId_key" ON "User"("nationalId");
CREATE INDEX IF NOT EXISTS "User_teacherId_idx" ON "User"("teacherId");
DO $$ BEGIN
  ALTER TABLE "User" ADD CONSTRAINT "User_teacherId_fkey"
    FOREIGN KEY ("teacherId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- ── LoginOtp ──────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS "LoginOtp" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "codeHash" TEXT NOT NULL,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "used" BOOLEAN NOT NULL DEFAULT false,
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "LoginOtp_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "LoginOtp_userId_createdAt_idx" ON "LoginOtp"("userId", "createdAt");
DO $$ BEGIN
  ALTER TABLE "LoginOtp" ADD CONSTRAINT "LoginOtp_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- ── Section ───────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS "Section" (
  "id" TEXT NOT NULL,
  "courseId" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  "deletedAt" TIMESTAMP(3),
  CONSTRAINT "Section_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "Section_courseId_sortOrder_idx" ON "Section"("courseId", "sortOrder");
CREATE INDEX IF NOT EXISTS "Section_deletedAt_idx" ON "Section"("deletedAt");
DO $$ BEGIN
  ALTER TABLE "Section" ADD CONSTRAINT "Section_courseId_fkey"
    FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- ── Lesson.sectionId ──────────────────────────────────────────────
ALTER TABLE "Lesson" ADD COLUMN IF NOT EXISTS "sectionId" TEXT;
CREATE INDEX IF NOT EXISTS "Lesson_courseId_sectionId_sortOrder_idx" ON "Lesson"("courseId", "sectionId", "sortOrder");
DO $$ BEGIN
  ALTER TABLE "Lesson" ADD CONSTRAINT "Lesson_sectionId_fkey"
    FOREIGN KEY ("sectionId") REFERENCES "Section"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- ── Quiz ──────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS "Quiz" (
  "id" TEXT NOT NULL,
  "lessonId" TEXT NOT NULL,
  "courseId" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "timeLimitMinutes" INTEGER,
  "maxAttempts" INTEGER NOT NULL DEFAULT 3,
  "passScore" INTEGER NOT NULL DEFAULT 70,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  "deletedAt" TIMESTAMP(3),
  CONSTRAINT "Quiz_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "Quiz_lessonId_key" ON "Quiz"("lessonId");
CREATE INDEX IF NOT EXISTS "Quiz_courseId_idx" ON "Quiz"("courseId");
CREATE INDEX IF NOT EXISTS "Quiz_deletedAt_idx" ON "Quiz"("deletedAt");
DO $$ BEGIN
  ALTER TABLE "Quiz" ADD CONSTRAINT "Quiz_lessonId_fkey"
    FOREIGN KEY ("lessonId") REFERENCES "Lesson"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- ── Question ──────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS "Question" (
  "id" TEXT NOT NULL,
  "quizId" TEXT NOT NULL,
  "text" TEXT NOT NULL,
  "type" TEXT NOT NULL DEFAULT 'multiple_choice',
  "options" TEXT[] DEFAULT ARRAY[]::TEXT[],
  "correctIndex" INTEGER NOT NULL DEFAULT 0,
  "points" INTEGER NOT NULL DEFAULT 1,
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  "deletedAt" TIMESTAMP(3),
  CONSTRAINT "Question_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "Question_quizId_sortOrder_idx" ON "Question"("quizId", "sortOrder");
CREATE INDEX IF NOT EXISTS "Question_deletedAt_idx" ON "Question"("deletedAt");
DO $$ BEGIN
  ALTER TABLE "Question" ADD CONSTRAINT "Question_quizId_fkey"
    FOREIGN KEY ("quizId") REFERENCES "Quiz"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- ── QuizAttempt ───────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS "QuizAttempt" (
  "id" TEXT NOT NULL,
  "quizId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "score" INTEGER NOT NULL,
  "passed" BOOLEAN NOT NULL DEFAULT false,
  "answers" JSONB NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "QuizAttempt_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "QuizAttempt_quizId_userId_createdAt_idx" ON "QuizAttempt"("quizId", "userId", "createdAt");
CREATE INDEX IF NOT EXISTS "QuizAttempt_userId_idx" ON "QuizAttempt"("userId");
DO $$ BEGIN
  ALTER TABLE "QuizAttempt" ADD CONSTRAINT "QuizAttempt_quizId_fkey"
    FOREIGN KEY ("quizId") REFERENCES "Quiz"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE "QuizAttempt" ADD CONSTRAINT "QuizAttempt_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
