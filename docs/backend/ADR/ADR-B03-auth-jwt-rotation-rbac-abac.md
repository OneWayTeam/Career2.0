# ADR-B03: Аутентификация (JWT + Refresh Rotation), Пароли, RBAC и ABAC

- **Статус:** Accepted
- **Дата:** 2026-12-04
- **Контекст:** Платформа обрабатывает ПДн несовершеннолетних (152-ФЗ), юридические согласия родителей, мультитенантные данные учебных организаций (5 подролей) и привилегированный контур `PLATFORM_ADMIN`. Необходимо защитить систему от кражи refresh-токенов, перебора паролей/кодов, IDOR и обхода гейта вакансий (`ENROLLED`).

## Решение

1. **Короткоживущий JWT Access Token (15 минут) + ротируемый Refresh Token (30 дней):**
   - В таблице `sessions` хранится только SHA-256 хэш refresh-токена и `token_family_id`.
   - При каждом `POST /auth/refresh` старый токен помечается `ROTATED`, выпускается новый. Повторное предъявление уже ротированного/отозванного токена (reuse detection) немедленно отзывает всю семью `token_family_id` и пишет `CRITICAL` событие в `audit_logs`.
2. **Хэширование паролей:** `argon2id` (64 MiB, t=3, p=1) с fallback-совместимым модулем на нативный `node:crypto.scrypt` (`N=16384, r=8, p=1`, `timingSafeEqual`) для гарантированной работы на Windows/Linux без сбоев сборки нативных аддонов.
3. **Защита от перебора:** блокировка аккаунта на 15 минут после 5 неудачных попыток входа + Redis rate limiting (`@nestjs/throttler`) на auth, ввод кода родителя и AI-запросы.
4. **Операторский контур (`PLATFORM_ADMIN`):** отдельный `POST /auth/operator/login`, обязательный RFC 6238 TOTP 2FA (секрет зашифрован AES-256-GCM, anti-replay в Redis) и 30-минутный idle timeout.
5. **Строгие RBAC + ABAC Guards:**
   - 4 роли (`STUDENT`, `PARENT`, `ORG_MEMBER`, `PLATFORM_ADMIN`), запрет `EMPLOYER` и запрет самоназначения ролей.
   - Цепочка `JwtAuthGuard -> RolesGuard -> OrgMembershipGuard / ParentChildGuard / EnrolledStudentGuard`.
   - `EnrolledStudentGuard` проверяет актуальный `student_profiles.enrollment_status === 'ENROLLED'` в БД и возвращает `403 FORBIDDEN` на `/api/v1/career/vacancies*` для всех остальных статусов.

## Альтернативы и почему отклонены

- **Долгоживущие stateless JWT без таблицы `sessions`:** невозможность отозвать скомпрометированную сессию или обнаружить кражу токена.
- **Проверка `ENROLLED` только по claim в JWT:** задержка до 15 минут при подтверждении или отзыве статуса зачисления.

## Последствия

- Небольшой overhead 1 SQL/Redis-запроса на refresh и на защищённых ABAC-эндпоинтах, полностью оправданный требованиями безопасности и 152-ФЗ.
