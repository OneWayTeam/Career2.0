# Развёртывание, Docker Compose, миграции и резервное копирование — Career Navigator 2.0

> **Контейнерные манифесты:** [`docker-compose.yml`](../../docker-compose.yml), [`docker-compose.prod.yml`](../../docker-compose.prod.yml), [`apps/api/Dockerfile`](../../apps/api/Dockerfile)  
> **Скрипты БД:** [`scripts/db-backup.ps1`](../../scripts/db-backup.ps1), [`scripts/db-backup.sh`](../../scripts/db-backup.sh), [`scripts/db-restore.ps1`](../../scripts/db-restore.ps1), [`scripts/db-restore.sh`](../../scripts/db-restore.sh)  
> **Связанные документы:** [ENVIRONMENT.md](./ENVIRONMENT.md), [ARCHITECTURE.md](./ARCHITECTURE.md), [TESTING.md](./TESTING.md).

---

## 1. Многостадийный `apps/api/Dockerfile`

Образ [`apps/api/Dockerfile`](../../apps/api/Dockerfile) построен на базе `node:22-alpine` (`openssl`, `libc6-compat`) и содержит 6 изолированных стадий сборки:
1. `base` — системные библиотеки для Prisma Engine;
2. `deps` — установка зависимостей монорепозитория (`npm ci --workspace=@career-nav/api --include-workspace-root`);
3. `builder` — генерация Prisma Client (`npm run db:generate`) и компиляция TypeScript (`npm run build --workspace=@career-nav/api`);
4. `migrator` — одноразовый контейнер под непривилегированным пользователем `USER node` для контролируемого прогона `npx prisma migrate deploy`;
5. `api` (`target: api`) — production-образ REST API (`EXPOSE 3000`, `USER node`);
6. `worker` (`target: worker`) — production-образ фонового воркера BullMQ (`ENV WORKER_MODE=true`, `USER node`).

---

## 2. Топология Docker Compose (`dev` и `prod`)

### 2.1 Локальный стек разработки (`docker-compose.yml`)

Поднимает 6 сервисов в изолированной bridge-сети `career-nav-net` с healthcheck-пробами:
- `postgres` (`postgres:16-alpine`, том `postgres_data`, порт `5432`);
- `redis` (`redis:7-alpine`, AOF `--appendonly yes`, пароль `--requirepass`, том `redis_data`, порт `6379`);
- `minio` (`minio/minio:RELEASE.2025-02-28T09-55-16Z`, том `minio_data`, API `9000`, консоль `9001`);
- `minio-init` (`minio/mc`) — одноразовый инициализатор, создающий 3 бакета (`career-nav-uploads`, `career-nav-certificates`, `career-nav-legal`) и отключающий анонимный публичный доступ (`mc anonymous set none`);
- `api` — HTTP-сервер NestJS (`http://localhost:3000/api/v1`, Swagger `http://localhost:3000/api/docs`);
- `worker` — обработчик всех 6 очередей BullMQ.

### 2.2 Промышленный overlay (`docker-compose.prod.yml`)

Запускается поверх базового файла (`docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d`) и включает жёсткое усиление безопасности (hardening):
- **Закрытие внешних портов инфраструктуры:** директива `ports: !reset []` убирает проброс портов `postgres`, `redis` и `minio` на хост — доступ к ним возможен только из внутренней сети `career-nav-net`.
- **Обязательность секретов (`${VAR:?}`):** запуск прерывается с явной ошибкой, если не заданы `POSTGRES_PASSWORD`, `REDIS_PASSWORD`, `MINIO_ROOT_PASSWORD`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `MFA_ENCRYPTION_KEY` или `CORS_ORIGINS`.
- **Контролируемая миграция перед стартом (`migrate`):** сервисы `api` и `worker` ждут `migrate: condition: service_completed_successfully`.
- **Контейнерная защита:** `read_only: true` (корневая ФС только для чтения + `tmpfs: /tmp`), `security_opt: no-new-privileges:true`, `SWAGGER_ENABLED: 'false'`, политика памяти Redis `--maxmemory 512mb --maxmemory-policy noeviction` и ротация JSON-логов.

---

## 3. Пошаговый запуск «с нуля» (Zero-to-Run)

### 3.1 Windows (PowerShell 5.1+)

```powershell
# 1. Скопировать шаблон переменных окружения и при необходимости задать ключи
Copy-Item .env.example .env

# 2. Установить зависимости всех пакетов монорепозитория
npm ci

# 3. Запустить инфраструктуру (PostgreSQL 16, Redis 7, MinIO + инициализация бакетов)
docker compose up -d postgres redis minio minio-init

# 4. Сгенерировать Prisma Client, применить SQL-миграции и заполнить демо-данными ГУАП
npm run db:generate
npm run db:migrate
npm run db:seed

# 5a. Запустить API локально в режиме горячей перезагрузки (разработка):
npm run start:dev --workspace=@career-nav/api
# (Опционально во втором окне PowerShell — запустить процесс воркера BullMQ):
npx tsx --tsconfig apps/api/tsconfig.json apps/api/src/worker.ts

# 5b. Либо поднять весь стек целиком в контейнерах Docker:
docker compose up -d --build
```

### 3.2 Linux / macOS (Bash)

```bash
# 1. Подготовить конфигурацию окружения
cp .env.example .env

# 2. Установить зависимости и сгенерировать Prisma Client
npm ci
npm run db:generate

# 3. Запустить инфраструктурные контейнеры
docker compose up -d postgres redis minio minio-init

# 4. Применить миграции и идемпотентный сид
npm run db:migrate
npm run db:seed

# 5. Запустить production-стек с overlay-конфигурацией (при заполненных секретах в .env):
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build
```

Проверка работоспособности после старта:
- Liveness / Readiness: `http://localhost:3000/api/v1/health/ready`
- Swagger UI (в `development`): `http://localhost:3000/api/docs`
- Консоль MinIO (в `development`): `http://localhost:9001`

---

## 4. Миграции БД и идемпотентный сидер (`prisma/seed.ts`)

| Команда | Действие | Где применять |
| --- | --- | --- |
| `npm run db:generate` | Генерация типизированного `@prisma/client` по `schema.prisma` | Локально / CI / Docker build |
| `npm run db:migrate` | `prisma migrate deploy` — безопасное применение закоммиченных SQL-миграций | Staging / Production / локальный старт |
| `npm run db:migrate:dev --workspace=@career-nav/api` | `prisma migrate dev` — создание новой миграции при изменении `schema.prisma` | Только при разработке схемы |
| `npm run db:seed` | `tsx prisma/seed.ts` — идемпотентное наполнение справочников и демо-аккаунтов (`upsert` + детерминированные UUID) | Локальная разработка и демо-стенд |
| `npm run db:studio` | Запуск графического инспектора таблиц Prisma Studio (`http://localhost:5555`) | Локальная отладка |
| `npm run db:reset` | **Деструктивный** полный сброс и пересоздание БД | Только локальная разработка |

### Демо-учётные записи сидера (`SEED_DEFAULT_PASSWORD=DemoPass123!`)

Сидер создаёт 2 верифицированные организации (ФГАОУ ВО «ГУАП» и демо-колледж СПб ИТК), **6 специальностей ГУАП**, **104 вопроса диагностики** и **9 демо-аккаунтов** по всем 4 ролям и 5 подролям организации:

| Email | Роль (`UserRole`) | Подроль (`OrgSubRole`) | Организация |
| --- | --- | --- | --- |
| `student@guap-demo.ru` | `STUDENT` | — | Абитуриент 11 кл. (привязан к родителю) |
| `parent@guap-demo.ru` | `PARENT` | — | Законный представитель студента |
| `admin@guap-demo.ru` | `PLATFORM_ADMIN` | — | Оператор платформы |
| `org.admin@guap-demo.ru` | `ORG_MEMBER` | `ORG_ADMIN` | ГУАП |
| `org.methodist@guap-demo.ru` | `ORG_MEMBER` | `METHODIST` | ГУАП |
| `org.reviewer@guap-demo.ru` | `ORG_MEMBER` | `TEACHER_REVIEWER` | ГУАП |
| `org.curator@guap-demo.ru` | `ORG_MEMBER` | `CURATOR` | ГУАП |
| `org.admissions@guap-demo.ru` | `ORG_MEMBER` | `ADMISSIONS_CAREER` | ГУАП |
| `org.admin@partner-demo.ru` | `ORG_MEMBER` | `ORG_ADMIN` | СПб ИТК (Демо) |

---

## 5. Резервное копирование и восстановление PostgreSQL (`scripts/db-*`)

Скрипты автоматически используют локальные утилиты `pg_dump` / `pg_restore` (если задан `DATABASE_URL` и установлен клиент PostgreSQL), либо прозрачно выполняют резервное копирование через контейнер `career-nav-postgres` в сжатом формате PostgreSQL Custom (`--format=custom --no-owner --no-acl`).

**Windows PowerShell:**
```powershell
# Создание дампа в каталог .\backups\career_nav_dev_YYYYMMDD_HHMMSS.dump
.\scripts\db-backup.ps1 -OutputDir ".\backups"

# Восстановление с интерактивным защитным подтверждением (ввод слова RESTORE)
.\scripts\db-restore.ps1 -BackupFile ".\backups\career_nav_dev_20261204_120000.dump"

# Неинтерактивное восстановление (для автоматизации)
.\scripts\db-restore.ps1 -BackupFile ".\backups\career_nav_dev_20261204_120000.dump" -Force
```

**Linux / macOS Bash:**
```bash
# Создание дампа
./scripts/db-backup.sh ./backups

# Интерактивное восстановление (запросит слово RESTORE)
./scripts/db-restore.sh ./backups/career_nav_dev_20261204_120000.dump

# Неинтерактивное восстановление
./scripts/db-restore.sh ./backups/career_nav_dev_20261204_120000.dump --yes
```
