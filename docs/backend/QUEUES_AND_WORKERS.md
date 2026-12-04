# Фоновые очереди и воркеры (Redis 7 + BullMQ 5) — Career Navigator 2.0

> **Реализация:** [`apps/api/src/queue/`](../../apps/api/src/queue/), [`apps/api/src/workers/`](../../apps/api/src/workers/) и отдельная точка входа [`apps/api/src/worker.ts`](../../apps/api/src/worker.ts)  
> **Инфраструктура:** Redis 7 (`ioredis ^5.6.0`) + BullMQ `^5.45.0`  
> **Связанные документы:** [ARCHITECTURE.md](./ARCHITECTURE.md), [AI_MODULE.md](./AI_MODULE.md), [INTEGRATIONS.md](./INTEGRATIONS.md), [STORAGE.md](./STORAGE.md), [ADR-B05](./ADR/ADR-B05-queues-storage-integrations.md).

---

## 1. Архитектура асинхронной обработки

Тяжёлые, сетевые и потенциально длительные операции (вызовы LLM при проверке рубрик, синхронизация вакансий `hh.ru`, внешняя рассылка Email/Telegram/Push, генерация PDF-сертификатов, проверка сигнатур загруженных в S3 объектов и пересчёт рекомендаций) вынесены из синхронного HTTP-цикла в **6 типизированных очередей BullMQ** с выделенными Dead Letter Queues (`*-dlq`).

```mermaid
flowchart LR
    API["NestJS HTTP API<br/>(QueueService.enqueue)"] -->|"Idempotent jobId<br/>attempts=3, exponential backoff"| Redis[("Redis 7<br/>6 BullMQ Queues")]
    Redis --> Worker["Standalone Worker Process<br/>(apps/api/src/worker.ts)"]
    Worker -->|"Success"| AuditOK[("PostgreSQL audit_logs<br/>targetType = BackgroundJobLog")]
    Worker -->|"3 exhausted attempts"| DLQ[("Redis DLQ<br/>&lt;queue&gt;-dlq")]
    DLQ --> AuditWarn[("PostgreSQL audit_logs<br/>BACKGROUND_JOB_MOVED_TO_DLQ")]
```

---

## 2. Конфигурация всех 6 очередей (`QUEUE_CONFIGS`)

Параметры всех очередей централизованно заданы в [`apps/api/src/queue/queue.constants.ts`](../../apps/api/src/queue/queue.constants.ts):

| # | Очередь (`QueueName`) | Dead Letter Queue (`dlqName`) | Ретраи (`attempts`) | Экспоненциальный Backoff (`backoffDelayMs`) | Таймаут задачи (`timeoutMs`) | Concurrency | Хранение завершённых / упавших | Процессор |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | `ai-grading` | `ai-grading-dlq` | `3` | `2000 мс` (`2s -> 4s -> 8s`) | `45 000 мс` | `4` | `500` / `1000` | [`AiGradingProcessor`](../../apps/api/src/workers/ai-grading.processor.ts) |
| 2 | `notifications` | `notifications-dlq` | `3` | `1500 мс` (`1.5s -> 3s -> 6s`) | `15 000 мс` | `10` | `1000` / `1000` | [`NotificationsProcessor`](../../apps/api/src/workers/notifications.processor.ts) |
| 3 | `labor-market-sync` | `labor-market-sync-dlq` | `3` | `5000 мс` (`5s -> 10s -> 20s`) | `60 000 мс` | `2` | `200` / `500` | [`LaborMarketProcessor`](../../apps/api/src/workers/labor-market.processor.ts) |
| 4 | `recommendations` | `recommendations-dlq` | `3` | `1500 мс` (`1.5s -> 3s -> 6s`) | `20 000 мс` | `6` | `500` / `500` | [`RecommendationsProcessor`](../../apps/api/src/workers/recommendations.processor.ts) |
| 5 | `certificates` | `certificates-dlq` | `3` | `2500 мс` (`2.5s -> 5s -> 10s`) | `30 000 мс` | `3` | `500` / `1000` | [`CertificatesProcessor`](../../apps/api/src/workers/certificates.processor.ts) |
| 6 | `file-processing` | `file-processing-dlq` | `3` | `1500 мс` (`1.5s -> 3s -> 6s`) | `25 000 мс` | `5` | `500` / `1000` | [`FileProcessingProcessor`](../../apps/api/src/workers/file-processing.processor.ts) |

---

## 3. Контракты полезных нагрузок (`QueuePayloadMap`) и бизнес-логика процессоров

### 3.1 `ai-grading` (`AiGradingJobPayload`)
- **Payload:** `{ submissionId, assignmentId, rubricId, studentId, attemptNumber?, correlationId? }`.
- **Логика `AiGradingProcessor`:** загружает работу и активную рубрику, обновляет `ai_grading_jobs (status = 'PROCESSING', attempts + 1)`, вычисляет и проверяет оценки по каждому критерию в границах `[0, maxScore]`, сохраняет `submission_rubric_scores (scored_by_type = 'AI')`, переводит работу в `AI_SCORED` и ставит уведомление студенту в очередь `notifications`.

### 3.2 `notifications` (`NotificationJobPayload`)
- **Payload:** `{ notificationId, userId, category, title, body, deepLink?, channels?, correlationId? }`.
- **Логика `NotificationsProcessor`:** делегирует `NotificationsService.deliverExternalChannels()` отправку в Email (`EmailAdapter`), Telegram (`TelegramAdapter`) и учёт Push-токенов согласно `notification_preferences`.

### 3.3 `labor-market-sync` (`LaborMarketSyncJobPayload`)
- **Payload:** `{ region, specialtyCode?, dateBucket?, triggeredByUserId?, correlationId? }`.
- **Логика `LaborMarketProcessor`:** запускает `LaborMarketService.syncSpecialtyMarketData()`, опрашивает публичный API `hh.ru` через `HhAdapter` и обновляет `vacancy_cache` + `market_analytics_snapshots`.

### 3.4 `recommendations` (`RecommendationsJobPayload`)
- **Payload:** `{ studentId, triggerSource: 'DIAGNOSTIC_COMPLETED' | 'PROFILE_UPDATED' | 'TRIAL_COMPLETED' | 'MANUAL', sourceEntityId?, correlationId? }`.
- **Логика `RecommendationsProcessor`:** ранжирует активные специальности (`specialties`) и опубликованные профпробы (`courses`) по весам `student_skill_profiles.hardSkills` и кэширует топ-4 рекомендаций в Redis/Cache (`student:recommendations:<studentId>`, TTL `1800` сек).

### 3.5 `certificates` (`CertificateJobPayload`)
- **Payload:** `{ certificateId, enrollmentId, studentId, courseId, organizationId, correlationId? }`.
- **Логика `CertificatesProcessor`:** идемпотентно проверяет, не выпущен ли уже `certificate.pdfFileId`; формирует валидный PDF-документ (`%PDF-1.4`) с номером сертификата и датой выдачи, загружает его через `StorageService.uploadGeneratedDocument()` в бакет `career-nav-certificates`, привязывает `pdf_file_id` к записи `certificates` и уведомляет студента.

### 3.6 `file-processing` (`FileProcessingJobPayload`)
- **Payload:** `{ fileId, ownerUserId, bucket, objectKey, mimeType, expectedSha256?, correlationId? }`.
- **Логика `FileProcessingProcessor`:** скачивает первые 64 байта объекта из S3/MinIO (`Range: bytes=0-63`) и сверяет реальную сигнатуру файла через `validateFileMagicBytes()`. При обнаружении подделки MIME или исполняемого заголовка немедленно переводит `file_assets` в карантин (`status = 'DELETED'`, `deleted_at = now()`).

---

## 4. Детерминированный идемпотентный `jobId` и защита от дублей

В BullMQ v5 символ двоеточия `:` запрещён в кастомных `jobId`. Функция [`buildIdempotentJobId(queueName, payload)`](../../apps/api/src/queue/queue.constants.ts) строит безопасный детерминированный ключ вида `<queueName>__<sha256_24>` из естественного бизнес-ключа события:

- `ai-grading` → `sub-${submissionId}-rubric-${rubricId}-att-${attemptNumber ?? 1}`;
- `notifications` → `notif-${notificationId}-user-${userId}-ch-${sortedChannels}`;
- `labor-market-sync` → `market-${region}-${specialtyCode ?? 'all'}-${hourBucket}`;
- `recommendations` → `rec-${studentId}-${triggerSource}-${sourceEntityId ?? 'latest'}`;
- `certificates` → `cert-${certificateId}-enr-${enrollmentId}`;
- `file-processing` → `file-${fileId}-${bucket}-${objectKey}`.

Благодаря этому повторная отправка того же бизнес-события дедуплицируется как в BullMQ (по совпадающему `jobId`), так и в памяти `QueueService` (`status: 'DEDUPLICATED'`). Если Redis временно недоступен (например, при локальном запуске без контейнеров), `QueueService` перехватывает ошибку подключения (`lazyConnect: true`, `enableOfflineQueue: false`), переходит в режим `isOfflineFallback: true` и не роняет основной HTTP-запрос.

---

## 5. Dead Letter Queue (DLQ) и журнал `BackgroundJobLog`

1. **Перемещение в DLQ (`QueueService.moveToDlq`):** когда задача исчерпывает все `3` попытки (`job.attemptsMade >= maxAttempts`), обработчик `worker.on('failed')` упаковывает исходную нагрузку, число попыток, причину сбоя и метку времени в `DlqJobEnvelope` и помещает её в очередь `<queueName>-dlq` с `removeOnComplete: false, removeOnFail: false` для расследования и ручного перепрогона.
2. **Персистентный аудит `BackgroundJobLog`:** каждое изменение состояния задачи (`ENQUEUED`, `DEDUPLICATED`, `PROCESSING`, `COMPLETED`, `FAILED`, `MOVED_TO_DLQ`) сохраняется методом `QueueService.recordJobLifecycle()`:
   - в оперативный кольцевой буфер `lifecycleHistory` (последние 500 переходов);
   - в таблицу PostgreSQL **`audit_logs`** с полями `target_type = 'BackgroundJobLog'`, `action = 'BACKGROUND_JOB_<STATUS>'`, `target_id = jobId`, уровнем `WARNING` (для `FAILED` / `MOVED_TO_DLQ`) и полным JSON-контекстом очереди, попыток и ошибки в `metadata`.

---

## 6. Выделенный процесс воркера (`apps/api/src/worker.ts`)

Файл [`apps/api/src/worker.ts`](../../apps/api/src/worker.ts) поднимает облегчённый контекст NestJS `WorkerBootstrapModule` без HTTP-сервера (`NestFactory.createApplicationContext`), регистрирует `Worker` для всех 6 очередей с индивидуальным `concurrency`, оборачивает каждый вызов процессора в жёсткий таймер `withJobTimeout(promise, config.timeoutMs)` и корректно завершает активные задачи по сигналам `SIGINT` и `SIGTERM` (`worker.close()` + `appContext.close()`).

В `docker-compose.yml` и `docker-compose.prod.yml` воркер запускается отдельным сервисом `worker` (`target: worker` в `apps/api/Dockerfile`), что позволяет масштабировать фоновые обработчики независимо от реплик HTTP API.
