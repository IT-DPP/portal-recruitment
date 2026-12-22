-- AlterTable
ALTER TABLE "JobOpening" ADD COLUMN "allowedEducations" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
