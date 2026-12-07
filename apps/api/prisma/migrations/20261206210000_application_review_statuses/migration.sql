ALTER TYPE "enrollment_request_status_enum" ADD VALUE 'IN_REVIEW';
ALTER TYPE "enrollment_request_status_enum" ADD VALUE 'RECOMMENDED';

ALTER TABLE "enrollment_requests" ADD COLUMN "certificate_gpa" DECIMAL(4, 2);
