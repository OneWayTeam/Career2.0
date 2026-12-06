CREATE TYPE "course_delivery_format_enum" AS ENUM ('ONLINE', 'OFFLINE');
ALTER TABLE "courses" ADD COLUMN "delivery_format" "course_delivery_format_enum" NOT NULL DEFAULT 'ONLINE';
