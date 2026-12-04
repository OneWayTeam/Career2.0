# ADR-B01: NestJS Modular Monolith в `apps/api`

- **Статус:** Accepted
- **Дата:** 2026-12-04
- **Контекст:** Career Navigator 2.0 (Карьерный навигатор ГУАП) развивается в монорепозитории `npm workspaces` (`apps/mobile`, `apps/web`, `packages/*`). Требуется production-grade бэкенд с общими TypeScript-контрактами, строгими границами модулей, OpenAPI-документацией и возможностью позже выделить тяжёлые воркеры (AI grading, hh.ru sync) в отдельные процессы без переписывания домена.

## Решение

Реализовать бэкенд в `apps/api` как **модульный монолит на NestJS 11 + TypeScript (`strict: true`)**:

1. **Единый процесс API + опциональный entrypoint воркера:** все 15 доменных модулей (`Auth`, `Users`, `Legal`, `Student`, `Diagnostics`, `Roadmap`, `Gamification`, `Education`, `Career`, `Ai`, `Parent`, `Organization`, `Notifications`, `Admin`, `Health`) изолированы через NestJS Module exports.
2. **Слоистость `Controller -> Service -> Repository/Prisma`:** запрет прямого доступа контроллеров к Prisma и запрет перекрёстных запросов к чужим таблицам в обход сервисного API модуля.
3. **Прямое переиспользование `@career-nav/*`:** `apps/api` импортирует `@career-nav/shared-types`, `@career-nav/shared-validation`, `@career-nav/api-contracts`, `@career-nav/domain`, гарантируя 100% паритет с `apps/mobile` и `apps/web`.
4. **Единые сквозные механизмы:** глобальный `CorrelationIdInterceptor`, `TransformResponseInterceptor` (`{ success, data, meta, correlationId }`), `GlobalExceptionFilter`, Pino logger с PII redaction, Swagger/OpenAPI на `/api/docs` (отключается в production по флагу).

## Альтернативы и почему отклонены

- **Микросервисы с первого дня:** преждевременная сложность (распределённые транзакции для регистрации/XP/зачисления, накладные расходы деплоя и CI для команды).
- **Чистый Express / Fastify без фреймворка:** отсутствие стандартного DI, декларативных Guards/Interceptors/Filters и OpenAPI-генерации приводит к росту шаблонного кода и риску обхода RBAC.

## Последствия

- Быстрая разработка в едином монорепозитории и атомарные PostgreSQL-транзакции между доменами (`Admission -> StudentProfile -> Notification -> AuditLog`).
- Чёткие границы модулей позволяют вынести `AiModule` или BullMQ-воркеры в отдельный контейнер в любой момент.
