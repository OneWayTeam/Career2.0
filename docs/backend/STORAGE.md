# Файловое хранилище S3 / MinIO (`StorageModule`) — Career Navigator 2.0

> **Реализация:** [`apps/api/src/storage/storage.controller.ts`](../../apps/api/src/storage/storage.controller.ts), [`apps/api/src/storage/storage.service.ts`](../../apps/api/src/storage/storage.service.ts), [`apps/api/src/storage/storage.dto.ts`](../../apps/api/src/storage/storage.dto.ts), [`apps/api/src/workers/file-processing.processor.ts`](../../apps/api/src/workers/file-processing.processor.ts)  
> **Таблица PostgreSQL:** `file_assets` (модель Prisma `FileAsset`)  
> **Связанные документы:** [QUEUES_AND_WORKERS.md](./QUEUES_AND_WORKERS.md), [SECURITY.md](./SECURITY.md), [DEPLOYMENT.md](./DEPLOYMENT.md), [ADR-B05](./ADR/ADR-B05-queues-storage-integrations.md).

---

## 1. Архитектурный принцип: метаданные в PostgreSQL, байты в S3/MinIO

Бинарные файлы (`BYTEA` / `BLOB`) **никогда не сохраняются в PostgreSQL**. В СУБД хранится только карточка метаданных и прав доступа в таблице `file_assets`, а сами объекты размещаются в S3-совместимом хранилище (MinIO локально, любой S3-провайдер в production) в трёх изолированных приватных бакетах (`mc anonymous set none`):

| Назначение (`FilePurpose`) | Бакет по умолчанию (ENV) | Кто может загружать | Применение |
| --- | --- | --- | --- |
| `AVATAR` | `career-nav-uploads` (`S3_BUCKET_UPLOADS`) | Любая авторизованная роль | Аватар профиля пользователя (`users.avatar_file_id`) |
| `ASSIGNMENT_ATTACHMENT` | `career-nav-uploads` (`S3_BUCKET_UPLOADS`) | `STUDENT` | Файловые вложения к практическим заданиям (`assignment_submissions.attachment_file_ids`) |
| `ADMISSION_DOCUMENT` | `career-nav-uploads` (`S3_BUCKET_UPLOADS`) | `STUDENT`, `ORG_MEMBER` | Скан аттестата / подтверждающего документа (`enrollment_requests.document_file_id`) |
| `ORG_AUTHORITY_DOCUMENT` | `career-nav-uploads` (`S3_BUCKET_UPLOADS`) | `ORG_MEMBER` (`ORG_ADMIN`) | Доверенность / приказ для верификации организации (`organizations.authority_file_id`) |
| `CERTIFICATE` | `career-nav-certificates` (`S3_BUCKET_CERTIFICATES`) | Воркер `CertificatesProcessor` / система | Сгенерированные PDF-сертификаты профпроб (`certificates.pdf_file_id`) |
| `LEGAL_DOCUMENT` | `career-nav-legal` (`S3_BUCKET_LEGAL`) | **Только `PLATFORM_ADMIN`** | Подписанные PDF-редакции нормативных документов |
| `LESSON_MEDIA` | `career-nav-uploads` (`S3_BUCKET_UPLOADS`) | `ORG_MEMBER` (`METHODIST`, `ORG_ADMIN`), `PLATFORM_ADMIN` | Изображения и файловые вложения к урокам конструктора курсов |

Для корректной работы внутри Docker-сети `StorageService` инициализирует два экземпляра `S3Client`:
- `s3Internal` (`S3_ENDPOINT`, например `http://minio:9000`) — для серверных операций `PutObject`, `GetObject (Range)` и `DeleteObject`;
- `s3Signer` (`S3_PUBLIC_ENDPOINT`, например `http://localhost:9000` или внешний HTTPS-домен) — для генерации криптографически валидных Presigned URL, доступных с мобильного устройства или браузера клиента.

---

## 2. Лимиты размера, белый список MIME и инспекция Magic Bytes

### 2.1 Ограничения размера и типов (`storage.dto.ts`)

| Категория | Максимальный размер | Разрешённые MIME-типы (Allowlist) |
| --- | --- | --- |
| Аватары (`AVATAR`) | **5 МБ** (`5 242 880` байт, `MAX_AVATAR_SIZE_BYTES`) | `image/jpeg`, `image/png`, `image/webp` |
| Вложения и документы (остальные `FilePurpose`) | **20 МБ** (`20 971 520` байт, `MAX_ATTACHMENT_SIZE_BYTES`) | `application/pdf`, `image/jpeg`, `image/png`, `image/webp`, `text/plain`, `application/zip` |

Любые другие типы (`application/x-msdownload`, `text/html`, `image/svg+xml`, `application/javascript` и т.д.) отклоняются со статусом `400 Bad Request` ещё до выпуска ссылки на загрузку.

### 2.2 Двухэтапная проверка сигнатур заголовка (`validateFileMagicBytes`)

Чтобы исключить загрузку вредоносного ПО или XSS-скрипта под видом `.pdf` или `.png`, функция [`validateFileMagicBytes()`](../../apps/api/src/storage/storage.dto.ts) инспектирует фактические начальные байты файла:

1. **Безусловная блокировка исполняемых и активных сигнатур:**
   - `4D 5A` (`MZ`) — исполняемые файлы Windows PE/EXE/DLL;
   - `7F 45 4C 46` (`\x7FELF`) — бинарные файлы Linux ELF;
   - `FE ED FA CE` / `FE ED FA CF` / `CF FA ED FE` / `CE FA ED FE` — бинарные файлы macOS Mach-O;
   - `23 21` (`#!`) — исполняемые shell-скрипты;
   - ASCII-префиксы `<script`, `<!doctype html`, `<html`, `<svg` — активный HTML/SVG-контент (защита от Stored XSS).
2. **Строгая сверка сигнатуры с заявленным MIME-типом:**
   - `application/pdf` → `%PDF-` (`25 50 44 46 2D`);
   - `image/png` → `89 50 4E 47 0D 0A 1A 0A`;
   - `image/jpeg` → `FF D8 FF`;
   - `image/webp` → `RIFF` на смещении `0` + `WEBP` на смещении `8`;
   - `application/zip` → `50 4B 03 04` или `50 4B 05 06`;
   - `text/plain` → отсутствие бинарных нулевых байтов (`0x00`) в первых 512 байтах.

Инспекция выполняется **дважды**:
- синхронно при вызове `POST /storage/upload-url` и `POST /storage/files/:id/confirm` (если клиент передал `headerBytesBase64`);
- асинхронно воркером `FileProcessingProcessor` (очередь `file-processing`), который читает первые 64 байта напрямую из S3 (`Range: bytes=0-63`) и при расхождении немедленно переводит запись `file_assets` в карантин (`status = 'DELETED'`, `deleted_at = now()`).

---

## 3. Жизненный цикл Presigned PUT / Confirm / Presigned GET

```mermaid
sequenceDiagram
    participant C as Mobile / Web Client
    participant API as StorageController (/api/v1/storage)
    participant DB as PostgreSQL (file_assets)
    participant S3 as MinIO / S3
    participant W as FileProcessingProcessor

    C->>API: 1. POST /upload-url { filename, mimeType, sizeBytes, purpose }
    API->>DB: INSERT file_assets (status = PENDING)
    API-->>C: 201 { fileId, uploadUrl (TTL 600s) }
    C->>S3: 2. HTTP PUT <uploadUrl> (binary stream)
    S3-->>C: 200 OK
    C->>API: 3. POST /files/:id/confirm { sha256Checksum? }
    API->>DB: UPDATE file_assets SET status = UPLOADED
    API->>W: Enqueue file-processing job
    W->>S3: GET bytes=0-63 & validateFileMagicBytes()
    C->>API: 4. GET /files/:id/download-url
    API->>DB: Check ownership / org membership (IDOR guard)
    API-->>C: 200 { downloadUrl (TTL 300s, Content-Disposition: attachment) }
```

- **Санитизация имени и ключа объекта:** метод `sanitizeFilename()` отсекает любые директории (`/` и `\`), заменяет небезопасные символы на `_`, схлопывает `..` и формирует непредсказуемый ключ `<purpose>/<userId>/<fileUuid>-<safeFilename>` (`UNIQUE(bucket, storage_key)`).
- **Короткий TTL подписанных ссылок:** Presigned PUT действует **10 минут (`600` сек)**, Presigned GET — **5 минут (`300` сек)** с принудительным заголовком `ResponseContentDisposition: attachment; filename="..."`.

---

## 4. Защита от IDOR, мягкое удаление и аудит

- **Контроль доступа при скачивании (`assertCanReadFile`):** при запросе `GET /api/v1/storage/files/:id/download-url` доступ разрешается **только** если выполняется хотя бы одно из трёх условий:
  1. пользователь является владельцем файла (`asset.ownerUserId === user.id`);
  2. пользователь имеет роль `ORG_MEMBER` и активное членство (`status = 'ACTIVE'`) в организации `asset.organizationId` (позволяет ревьюеру или сотруднику приёмной комиссии проверить вложение своей организации, но блокирует другие организации);
  3. пользователь имеет роль `PLATFORM_ADMIN`.
  Во всех остальных случаях возвращается **`403 FORBIDDEN`** (`Access denied: you do not own this private file asset`, покрыто E2E-тестом №8 в `security.e2e-spec.ts`).
- **Удаление (`DELETE /api/v1/storage/files/:id`):** разрешено только владельцу файла или `PLATFORM_ADMIN`. Запись в `file_assets` помечается мягким удалением (`status = 'DELETED'`, `deleted_at = now()`), после чего отправляется `DeleteObjectCommand` в S3/MinIO.
- **Аудит:** операции выпуска ссылок и удаления записывают события `STORAGE_UPLOAD_URL_ISSUED`, `STORAGE_DOWNLOAD_URL_ISSUED` и `STORAGE_FILE_DELETED` в таблицу `audit_logs`.
