# Документация серверной части, БД и ИИ-инфраструктуры — Career Navigator 2.0 (Карьерный навигатор ГУАП)

Добро пожаловать в полный комплект инженерной документации серверной платформы **Career Navigator 2.0 (`apps/api`)**. Все документы в этом разделе синхронизированы **1:1 с реально реализованным кодом** монорепозитория (`NestJS 11`, `PostgreSQL 16 + Prisma 6`, `Redis 7 + BullMQ 5`, `MinIO / S3`, мульти-провайдерный модуль ИИ «Нави» и интеграция `hh.ru`).

> 📄 **Сводный технический отчёт для защиты проекта:**
> - **Word DOCX:** [`docs/reports/Career_Navigator_2_Backend_Report.docx`](../reports/Career_Navigator_2_Backend_Report.docx)
> - **Исходная Markdown-версия отчёта:** [`docs/reports/Career_Navigator_2_Backend_Report.md`](../reports/Career_Navigator_2_Backend_Report.md)

---

## 1. Навигация по документам `docs/backend/`

### Архитектура и проектирование данных
| Документ | Содержание |
| --- | --- |
| [ARCHITECTURE.md](./ARCHITECTURE.md) | Общая архитектура модульного монолита NestJS (`apps/api`), мультиканальность Mobile + Web, матрица экранов ↔ API и журнал архитектурных решений по выравниванию контрактов. |
| [DATABASE_DESIGN.md](./DATABASE_DESIGN.md) | Принципы проектирования БД PostgreSQL 16 + Prisma, соглашения о типах, мягком удалении, мультитенантности и обзор 11 доменных групп (`A–K`). |
| [DATABASE_TABLES.md](./DATABASE_TABLES.md) | **Исчерпывающий справочник всех 65 таблиц PostgreSQL и 40 `ENUM`:** поля, точные SQL-типы, PK, FK, уникальности (включая частичные индексы), правила удаления, примеры записей и использующие модули. |
| [DATABASE_RELATIONS.md](./DATABASE_RELATIONS.md) | **Полная матрица всех 90 внешних ключей (`FOREIGN KEY`)** + программно верифицированная полная Mermaid `erDiagram` на все 65 таблиц. |

### Аутентификация, API и интеграция клиентов
| Документ | Содержание |
| --- | --- |
| [AUTH_AND_RBAC.md](./AUTH_AND_RBAC.md) | JWT Access + ротация Refresh-токенов с детекцией повторного использования (`Reuse Detection`), 4 верхнеуровневых роли, 5 подролей организации и цепочка RBAC/ABAC Guards. |
| [API_REFERENCE.md](./API_REFERENCE.md) | **Полный реестр всех 136 HTTP-операций по 113 маршрутам `/api/v1/*`** (1:1 со Swagger `/api/docs-json`): параметры, роли, ответы, коды ошибок, таблицы БД и проверки безопасности. |
| [FRONTEND_INTEGRATION.md](./FRONTEND_INTEGRATION.md) | Интеграция `apps/mobile` (`apiClient`, `SecureStore`, single-flight `401` refresh, идемпотентная `offlineQueue`, 10 `httpRepositories`, `IS_MOCK_MODE`) и подключение будущего `apps/web`. |

### Искусственный интеллект, очереди, хранилище и внешние сервисы
| Документ | Содержание |
| --- | --- |
| [AI_MODULE.md](./AI_MODULE.md) | Архитектура ИИ-навигатора «Нави» и оценивания по рубрикам: `LlmProvider`, адаптеры OpenAI / Gemini / GigaChat / Mock, очистка ПДн в `StudentContextBuilder`, память, 8 инструментов, SSE, защита от инъекций, квоты и честная матрица готовности. |
| [AI_PROMPTS.md](./AI_PROMPTS.md) | Версионированная система промптов (`ai_prompt_templates`), 6 канонических шаблонов `AiPromptService` и 3 сидируемых шаблона БД, регламент обновления/отката и защитные барьеры. |
| [INTEGRATIONS.md](./INTEGRATIONS.md) | Внешние интеграции: `HhAdapter` (публичный API `hh.ru`, rate-limit, срез PostgreSQL и разделение открытой аналитики vs закрытых `403` вакансий до `ENROLLED`), `EmailAdapter`, `TelegramAdapter`, Push-подписки. |
| [QUEUES_AND_WORKERS.md](./QUEUES_AND_WORKERS.md) | Redis 7 + BullMQ 5: все 6 очередей (`ai-grading`, `notifications`, `labor-market-sync`, `recommendations`, `certificates`, `file-processing`), ретраи, таймауты, идемпотентные `jobId`, `*-dlq`, `BackgroundJobLog` и `apps/api/src/worker.ts`. |
| [STORAGE.md](./STORAGE.md) | Объектное хранилище S3 / MinIO (`StorageModule`), метаданные `file_assets`, лимиты `5 МБ` / `20 МБ`, allowlist MIME, двухэтапная проверка magic bytes, Presigned PUT/GET URL и защита от IDOR. |

### Безопасность, тестирование и эксплуатация
| Документ | Содержание |
| --- | --- |
| [SECURITY.md](./SECURITY.md) | Карта защиты по OWASP API Security Top 10 (2023), защита от SQLi, IDOR, brute-force, mass assignment, prompt injection, редактирование секретов, технические механизмы 152-ФЗ (с правовым разграничением) и события `AuditLog`. |
| [TESTING.md](./TESTING.md) | Полное руководство по автотестам и подтверждённые результаты: `16` unit/integration наборов (`142` теста) + `2` Security & E2E набора (`15` тестов) = **`18 suites / 157 tests`**, плюс примечание по локальному статусу Docker Desktop. |
| [DEPLOYMENT.md](./DEPLOYMENT.md) | Развёртывание в Docker Compose (`dev` и защищённый `prod`), пошаговые команды для Windows PowerShell и Linux Bash, миграции Prisma, идемпотентный сидер (9 демо-аккаунтов) и скрипты `db-backup` / `db-restore`. |
| [ENVIRONMENT.md](./ENVIRONMENT.md) | Полный справочник всех переменных `.env.example`, правила Zod-валидации `env.config.ts` и генерация криптостойких ключей для production. |

---

## 2. Архитектурные решения — `docs/backend/ADR/`

| ADR | Заголовок и принятое решение |
| --- | --- |
| [ADR-B01](./ADR/ADR-B01-nestjs-modular-monolith.md) | Выбор модульного монолита на NestJS 11 + единого REST-контракта `/api/v1` для мобильного и веб-клиентов. |
| [ADR-B02](./ADR/ADR-B02-postgresql-prisma-schema.md) | Проектирование нормализованной схемы PostgreSQL 16 (65 таблиц, 40 `ENUM`, частичные уникальные индексы, UUID PK) на Prisma ORM. |
| [ADR-B03](./ADR/ADR-B03-auth-jwt-rotation-rbac-abac.md) | Модель сессионной безопасности: JWT Access (15 мин) + одноразовая ротация Refresh-токенов с обнаружением повторного использования + двухуровневый RBAC/ABAC. |
| [ADR-B04](./ADR/ADR-B04-multi-provider-ai-module.md) | Мульти-провайдерный слой ИИ (`OpenAI`, `Gemini`, `GigaChat`, `FallbackMock`) с обезличиванием ПДн, управляемой памятью и проверкой границ рубрик на сервере. |
| [ADR-B05](./ADR/ADR-B05-queues-storage-integrations.md) | Асинхронная инфраструктура на BullMQ + Redis 7, объектное хранилище MinIO/S3 по Presigned URL и кэширующая интеграция с `hh.ru`. |
