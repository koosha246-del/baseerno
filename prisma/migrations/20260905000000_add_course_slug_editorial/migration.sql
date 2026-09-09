-- Slug + editorial fields for the DB-as-catalog-source rollout.
-- All additive & nullable/defaulted: safe on an already-seeded staging DB.

-- AlterTable
ALTER TABLE "Course" ADD COLUMN     "slug" TEXT,
ADD COLUMN     "longDescription" TEXT,
ADD COLUMN     "outcomes" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "requirements" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "reviews" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "bestseller" BOOLEAN NOT NULL DEFAULT false;

-- CreateIndex
CREATE UNIQUE INDEX "Course_slug_key" ON "Course"("slug");
