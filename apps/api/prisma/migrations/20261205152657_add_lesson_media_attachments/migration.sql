-- AlterTable
ALTER TABLE "lessons" ADD COLUMN     "attachments_json" JSONB,
ADD COLUMN     "description" TEXT,
ADD COLUMN     "image_urls" TEXT[] DEFAULT ARRAY[]::TEXT[];
