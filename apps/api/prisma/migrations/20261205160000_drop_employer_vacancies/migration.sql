-- DropForeignKey
ALTER TABLE "saved_vacancies" DROP CONSTRAINT "saved_vacancies_student_id_fkey";

-- DropForeignKey
ALTER TABLE "saved_vacancies" DROP CONSTRAINT "saved_vacancies_vacancy_id_fkey";

-- DropTable
DROP TABLE "saved_vacancies";

-- DropTable
DROP TABLE "vacancy_cache";

-- DropEnum
DROP TYPE "vacancy_employment_enum";

-- DropEnum
DROP TYPE "vacancy_format_enum";
