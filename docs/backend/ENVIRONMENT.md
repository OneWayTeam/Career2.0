# Справочник переменных окружения (`.env`) — Career Navigator 2.0

> **Шаблон конфигурации:** корневой [`.env.example`](../../.env.example)  
> **Валидация на старте:** [`apps/api/src/config/env.config.ts`](../../apps/api/src/config/env.config.ts) (`validateEnv` на базе `zod`)  
> **Связанные документы:** [DEPLOYMENT.md](./DEPLOYMENT.md), [SECURITY.md](./SECURITY.md), [AI_MODULE.md](./AI_MODULE.md), [FRONTEND_INTEGRATION.md](./FRONTEND_INTEGRATION.md).

---

## 1. Правила загрузки и валидации конфигурации

1. `ConfigModule.forRoot({ isGlobal: true, envFilePath: ['.env', '../../.env'], validate: validateEnv })` в [`app.module.ts`](../../apps/api/src/app.module.ts) проверяет окружение при старте процесса. При невалидном типе или нарушении ограничений приложение завершается сразу на этапе инициализации с подробным перечнем ошибочных полей.
2. **Строгий режим `NODE_ENV=production`:** в `env.config.ts` включена проверка `.superRefine()`, которая запрещает запуск в production без явно заданных `JWT_ACCESS_SECRET` и `JWT_REFRESH_SECRET` длиной **не менее 32 символов** (отключая локальные dev-заглушки). В `docker-compose.prod.yml` дополнительно проверяется наличие паролей PostgreSQL, Redis, MinIO, `MFA_ENCRYPTION_KEY` и `CORS_ORIGINS`.
3. **Запрет коммита секретов:** реальный файл `.env` добавлен в `.gitignore`; в репозиторий коммитится исключительно безопасный шаблон `.env.example`.

---

## 2. Полный реестр всех переменных `.env.example`

### 2.1 Runtime и HTTP-сервер

| Переменная | Значение в `.env.example` | Обяз. в Prod | Назначение |
| --- | --- | --- | --- |
| `NODE_ENV` | `development` | Да (`production`) | Режим запуска (`development \| test \| production`) |
| `APP_NAME` | `career-navigator-api` | Нет | Идентификатор сервиса в логах и метриках |
| `API_PORT` | `3000` | Нет | TCP-порт HTTP-сервера NestJS (`1..65535`) |
| `API_HOST` | `0.0.0.0` | Нет | Сетевой интерфейс прослушивания |
| `API_PREFIX` | `api/v1` | Нет | Глобальный префикс всех маршрутов REST API |
| `LOG_LEVEL` | `debug` | Нет (`info`) | Уровень логирования (`debug \| info \| warn \| error`) |
| `SWAGGER_ENABLED` | `true` | Да (`false`) | Включение интерактивной документации `/api/docs` |
| `CORS_ORIGINS` | `http://localhost:3000,http://localhost:3001,http://127.0.0.1:3001,http://localhost:8081,http://localhost:19006` | **Да** | Список разрешённых CORS-источников через запятую |

### 2.2 PostgreSQL 16 и Prisma ORM

| Переменная | Значение в `.env.example` | Обяз. в Prod | Назначение |
| --- | --- | --- | --- |
| `POSTGRES_USER` | `career_nav` | **Да** | Пользователь СУБД для контейнера `postgres` и скриптов бэкапа |
| `POSTGRES_PASSWORD` | `change_me_local_postgres_password` | **Да** | Пароль пользователя PostgreSQL |
| `POSTGRES_DB` | `career_nav_dev` | **Да** | Имя базы данных PostgreSQL |
| `POSTGRES_PORT` | `5432` | Нет | Порт PostgreSQL на хосте (в `dev`) |
| `DATABASE_URL` | `postgresql://career_nav:change_me_local_postgres_password@localhost:5432/career_nav_dev?schema=public` | **Да** | Строка подключения Prisma Client и `prisma migrate` |

### 2.3 Redis 7 (Кэш, Throttler, очереди BullMQ)

| Переменная | Значение в `.env.example` | Обяз. в Prod | Назначение |
| --- | --- | --- | --- |
| `REDIS_PASSWORD` | `change_me_local_redis_password` | **Да** | Пароль аутентификации `redis-server --requirepass` |
| `REDIS_PORT` | `6379` | Нет | Порт Redis на хосте (в `dev`) |
| `REDIS_URL` | `redis://:change_me_local_redis_password@localhost:6379/0` | **Да** | Полный URI подключения `CacheService`, `QueueService` и `worker.ts` |

### 2.4 Аутентификация, сессии и криптография

| Переменная | Значение в `.env.example` | Обяз. в Prod | Назначение |
| --- | --- | --- | --- |
| `JWT_ACCESS_SECRET` | `replace_with_min_32_char_random_access_secret_hex` | **Да (`≥32` симв.)** | Секрет подписи короткоживущих Access JWT |
| `JWT_ACCESS_TTL` | `15m` | Нет | Декларативный срок жизни Access-токена (числовой эквивалент `JWT_ACCESS_TTL_SECONDS=900`) |
| `JWT_REFRESH_SECRET` | `replace_with_min_32_char_random_refresh_secret_hex` | **Да (`≥32` симв.)** | Секрет контура Refresh-токенов |
| `JWT_REFRESH_TTL` | `30d` | Нет | Декларативный срок жизни Refresh-сессии (числовой эквивалент `JWT_REFRESH_TTL_DAYS=30`) |
| `MFA_ENCRYPTION_KEY` | `replace_with_64_hex_chars_32_byte_aes256_gcm_key` | **Да (64 hex)** | 32-байтовый ключ AES-256-GCM для шифрования `user_mfa_secrets` |
| `MFA_ISSUER` | `CareerNavigatorGUAP` | Нет | Имя издателя в QR/URI приложения-аутентификатора TOTP |
| `BCRYPT_OR_SCRYPT_PEPPER` | `replace_with_optional_password_pepper` | Рекомендуется | Дополнительный серверный секрет (pepper) для хэширования паролей |

*Дополнительные числовые параметры тонкой настройки в `env.config.ts` (имеют безопасные значения по умолчанию):* `JWT_ACCESS_TTL_SECONDS` (`900`), `JWT_REFRESH_TTL_DAYS` (`30`), `ADMIN_SESSION_TTL_MINUTES` (`30`), `LOGIN_MAX_FAILED_ATTEMPTS` (`5`), `LOGIN_LOCKOUT_MINUTES` (`15`).

### 2.5 Объектное хранилище S3 / MinIO

| Переменная | Значение в `.env.example` | Обяз. в Prod | Назначение |
| --- | --- | --- | --- |
| `S3_ENDPOINT` | `http://localhost:9000` | **Да** | Внутренний адрес S3/MinIO для серверного клиента `s3Internal` |
| `S3_PUBLIC_ENDPOINT` | `http://localhost:9000` | **Да** | Внешний адрес S3/MinIO для подписи клиентских Presigned URL (`s3Signer`) |
| `S3_REGION` | `us-east-1` | Нет | Регион S3-клиента |
| `S3_ACCESS_KEY` | `minioadmin` | **Да** | Ключ доступа к S3/MinIO |
| `S3_SECRET_KEY` | `change_me_local_minio_secret` | **Да** | Секретный ключ доступа к S3/MinIO |
| `S3_BUCKET_UPLOADS` | `career-nav-uploads` | Нет | Приватный бакет пользовательских вложений и аватаров |
| `S3_BUCKET_CERTIFICATES` | `career-nav-certificates` | Нет | Приватный бакет PDF-сертификатов |
| `S3_BUCKET_LEGAL` | `career-nav-legal` | Нет | Приватный бакет нормативных документов |
| `S3_FORCE_PATH_STYLE` | `true` | Нет (`true` для MinIO) | Использование path-style адресации бакетов |
| `MINIO_ROOT_USER` | `minioadmin` | **Да** | Root-логин контейнера MinIO |
| `MINIO_ROOT_PASSWORD` | `change_me_local_minio_secret` | **Да** | Root-пароль контейнера MinIO |
| `MINIO_API_PORT` | `9000` | Нет | Порт S3 API контейнера MinIO в `dev` |
| `MINIO_CONSOLE_PORT` | `9001` | Нет | Порт веб-консоли MinIO в `dev` |

### 2.6 Мульти-провайдерный модуль ИИ

| Переменная | Значение в `.env.example` | Обяз. в Prod | Назначение |
| --- | --- | --- | --- |
| `LLM_PROVIDER` | `mock` | Нет | Активный адаптер (`mock \| openai \| gemini \| gigachat`) |
| `LLM_FALLBACK_PROVIDER` | `mock` | Нет | Резервный адаптер при недоступности основного |
| `LLM_TIMEOUT_MS` | `25000` | Нет | Таймаут HTTP-вызова к LLM (мс) |
| `LLM_MAX_RETRIES` | `2` | Нет | Число повторных попыток при `408/429/5xx` |
| `AI_DAILY_USER_TOKEN_LIMIT` | `50000` | Нет | Ориентир суточной пользовательской квоты токенов (в `AiSafetyService` также поддерживаются `AI_DAILY_REQUEST_LIMIT=100` и `AI_DAILY_TOKEN_LIMIT=120000`) |
| `OPENAI_API_KEY` | *(пусто)* | При `LLM_PROVIDER=openai` | API-ключ OpenAI / совместимого шлюза |
| `OPENAI_MODEL` | `gpt-4o-mini` | Нет | Модель OpenAI по умолчанию |
| `OPENAI_BASE_URL` | `https://api.openai.com/v1` | Нет | Базовый URL OpenAI-совместимого API |
| `GEMINI_API_KEY` | *(пусто)* | При `LLM_PROVIDER=gemini` | API-ключ Google Gemini |
| `GEMINI_MODEL` | `gemini-2.0-flash` | Нет | Модель Gemini по умолчанию |
| `GIGACHAT_CLIENT_ID` | *(пусто)* | При `LLM_PROVIDER=gigachat` | Client ID OAuth2 GigaChat |
| `GIGACHAT_CLIENT_SECRET` | *(пусто)* | При `LLM_PROVIDER=gigachat` | Client Secret OAuth2 GigaChat |
| `GIGACHAT_AUTH_KEY` | *(пусто)* | Опционально | Предкодированный ключ авторизации GigaChat |
| `GIGACHAT_SCOPE` | `GIGACHAT_API_PERS` | Нет | OAuth-область доступа GigaChat |
| `GIGACHAT_MODEL` | `GigaChat` | Нет | Модель GigaChat по умолчанию |

### 2.7 Рынок труда (`hh.ru`), уведомления и сидер

| Переменная | Значение в `.env.example` | Обяз. в Prod | Назначение |
| --- | --- | --- | --- |
| `HH_API_BASE_URL` | `https://api.hh.ru` | Нет | Базовый URL официального публичного API HeadHunter |
| `HH_API_USER_AGENT` | `CareerNavigatorGUAP/2.0 (career-nav@example.org)` | **Да** | Обязательный заголовок `User-Agent` / `HH-User-Agent` |
| `HH_SYNC_ENABLED` | `true` | Нет | Флаг фоновой синхронизации аналитики рынка труда |
| `HH_SYNC_CRON` | `0 */6 * * *` | Нет | Расписание периодического обновления срезов (каждые 6 часов) |
| `TELEGRAM_BOT_TOKEN` | *(пусто)* | Опционально | Токен Telegram-бота уведомлений (`noop-fallback`, если пуст) |
| `SMTP_HOST` | `localhost` | Опционально | Хост SMTP-сервера (`console-fallback`, если не настроен) |
| `SMTP_PORT` | `1025` | Нет | Порт SMTP-сервера |
| `SMTP_SECURE` | `false` | Нет | Признак TLS для SMTP |
| `SMTP_USER` | *(пусто)* | Опционально | Логин учётной записи SMTP |
| `SMTP_PASSWORD` | *(пусто)* | Опционально | Пароль учётной записи SMTP |
| `SMTP_FROM` | `Career Navigator GUAP <noreply@example.org>` | Нет | Заголовок отправителя `From:` |
| `EXPO_PUSH_ACCESS_TOKEN` | *(пусто)* | Опционально | Токен доступа Expo Push Service |
| `SEED_DEFAULT_PASSWORD` | `DemoPass123!` | Не использовать в Prod | Пароль демо-аккаунтов при запуске `npm run db:seed` |

### 2.8 Переменные мобильного клиента (`apps/mobile`)

| Переменная | Пример значения | Назначение |
| --- | --- | --- |
| `EXPO_PUBLIC_API_URL` | `http://localhost:3000/api/v1` | Адрес живого бэкенда; при установке автоматически переключает `apps/mobile` с моков на `httpRepositories` |
| `EXPO_PUBLIC_DATA_SOURCE` | `api` или `mock` | Явный выбор режима источника данных клиента |
| `EXPO_PUBLIC_USE_MOCKS` | `true` / `false` | Принудительное включение локальных in-memory моков |

---

## 3. Генерация криптостойких секретов для Production

```powershell
# Генерация 32-байтовых (64 hex символа) ключей на Windows / Linux с помощью Node.js:
node -e "const c=require('crypto'); console.log('JWT_ACCESS_SECRET='+c.randomBytes(32).toString('hex')); console.log('JWT_REFRESH_SECRET='+c.randomBytes(32).toString('hex')); console.log('MFA_ENCRYPTION_KEY='+c.randomBytes(32).toString('hex'));"
```
